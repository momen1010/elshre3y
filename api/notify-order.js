/**
 * POST /api/notify-order { orderId } → a Telegram alert to the restaurant owner.
 *
 * The body carries an order id and nothing else. The order itself is read back
 * from Firestore, so an alert can only be sent for an order that really exists,
 * and the text the owner reads is the text the customer's browser saved.
 * A marker document makes sure one order never rings twice.
 */
import { fsGet, fsCreate, fsDelete, json, rateLimited } from './_lib.js'

const ORDER_ID_RE = /^[A-Za-z0-9]{10,32}$/
const FALLBACK_HOST = 'elshre3y.vercel.app'

const esc = (v) =>
  String(v ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]))
const money = (n) => Number(n || 0).toLocaleString('ar-EG')

/** The alert the owner gets on Telegram. Exported so it can be tested alone. */
export function formatMessage(order, host) {
  const lines = (order.lines || [])
    .map((l) => `• ${esc(l.name)} ×${l.qty} = ${money(l.price * l.qty)} ج.م`)
    .join('\n')
  const c = order.customer || {}
  const pickup = order.mode === 'pickup'

  return [
    '🍽 <b>طلب جديد — مطعم الشريعي</b>',
    '',
    lines,
    '',
    `المجموع: ${money(order.subtotal)} ج.م`,
    pickup ? null : `التوصيل: ${money(order.deliveryFee)} ج.م`,
    `<b>الإجمالي: ${money(order.total)} ج.م</b>`,
    `الاستلام: ${pickup ? 'من الفرع' : 'توصيل'}${c.branch ? ` — ${esc(c.branch)}` : ''}`,
    '',
    `👤 ${esc(c.name)}`,
    `📞 ${esc(c.phone)}`,
    !pickup && c.address ? `📍 ${esc(c.address)}` : null,
    c.notes ? `📝 ${esc(c.notes)}` : null,
    '',
    `رقم المتابعة: <code>${esc(order.trackCode)}</code>`,
    `https://${host}/admin`,
  ]
    .filter((line) => line !== null)
    .join('\n')
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'method' })

  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'anon'
  if (rateLimited('ord:' + ip, 10, 10 * 60_000)) return json(res, 429, { error: 'too_many' })

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const orderId = String(body.orderId || '').trim()
  if (!ORDER_ID_RE.test(orderId)) return json(res, 400, { error: 'bad_input' })

  const bot = process.env.TELEGRAM_BOT_TOKEN
  const chat = process.env.TELEGRAM_CHAT_ID
  if (!bot || !chat) return json(res, 503, { error: 'not_configured' })

  try {
    const order = await fsGet(`orders/${orderId}`)
    if (!order) return json(res, 404, { error: 'not_found' })

    // the marker is created once: a second call for the same order is a no-op
    const mark = await fsCreate('orderNotifications', orderId, { orderId })
    if (mark.status === 409) return json(res, 200, { ok: true, duplicate: true })
    if (!mark.ok) throw new Error('mark_failed')

    const host = req.headers['x-forwarded-host'] || req.headers.host || FALLBACK_HOST
    const tg = await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chat,
        text: formatMessage(order, host),
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    })

    if (!tg.ok) {
      // let the next attempt try again instead of staying silent for ever
      await fsDelete(`orderNotifications/${orderId}`).catch(() => {})
      throw new Error(`telegram_${tg.status}`)
    }

    const sent = await tg.json().catch(() => null)
    return json(res, 200, { ok: true, messageId: sent?.result?.message_id ?? null })
  } catch {
    return json(res, 502, { ok: false })
  }
}
