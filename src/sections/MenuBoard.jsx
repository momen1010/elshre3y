import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import MenuItemCard from '@/design/components/MenuItemCard.jsx'
import DishSheet from '@/design/components/DishSheet.jsx'
import CategoryNav from '@/design/components/CategoryNav.jsx'
import Button from '@/design/components/Button.jsx'
import { categories } from '@/data/menu.js'
import { useMenu } from '@/lib/useMenu.js'
import { num } from '@/lib/format.js'

/** A row of greyed blocks while the menu loads — the same height as a real card. */
function Skeleton({ rows = 3 }) {
  return (
    <div className="space-y-2" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-[104px] animate-pulse rounded-lg bg-surface" />
      ))}
    </div>
  )
}

/**
 * MenuBoard — the menu itself: a search field, sticky section chips, then one
 * block per section with a heading a screen reader can jump between.
 *
 * Phones get the compact row card, wider screens the image-first grid; both
 * open the same dish sheet.
 */
export default function MenuBoard() {
  const { items } = useMenu()
  const [term, setTerm] = useState('')
  const [sheet, setSheet] = useState(null)
  const [announce, setAnnounce] = useState('')
  const resultsRef = useRef(null)
  const { hash } = useLocation()

  const sections = useMemo(() => {
    const q = term.trim()
    return categories
      .map((c) => ({
        ...c,
        products: items.filter((i) => i.cat === c.id && (!q || i.name.includes(q))),
      }))
      .filter((s) => s.products.length > 0)
  }, [items, term])

  const total = sections.reduce((n, s) => n + s.products.length, 0)

  /**
   * Enter or the magnifier: say the count and stay where he is. Moving focus
   * into the results would carry a screen reader straight into the first
   * product, which is not what pressing "search" should do.
   */
  const runSearch = (e) => {
    e.preventDefault()
    const q = term.trim()
    const line = q ? `نتايج البحث عن «${q}»: ${num(total)} صنف` : `${num(total)} صنف في المنيو`
    setAnnounce('')                                   // clear first, so a repeat submit is spoken again
    window.setTimeout(() => setAnnounce(line), 80)
  }

  /** The deliberate way in: focus the first section heading. */
  const goToResults = () => {
    const first = resultsRef.current?.querySelector('h2')
    ;(first || resultsRef.current)?.focus()
  }
  const counts = useMemo(
    () => Object.fromEntries(categories.map((c) => [c.id, items.filter((i) => i.cat === c.id).length])),
    [items],
  )
  const chips = useMemo(() => categories.filter((c) => counts[c.id] > 0).map((c) => ({ ...c, count: counts[c.id] })), [counts])

  // deep link from a chip on the home page or the footer: /menu#pizza
  useEffect(() => {
    if (!hash || !items.length) return
    const el = document.getElementById(hash.slice(1))
    if (el) el.scrollIntoView({ block: 'start' })
  }, [hash, items.length])

  return (
    <>
      <div className="container-page pt-8 pb-6 sm:pt-10">
        <p className="eyebrow">المنيو</p>
        <h1 className="mt-2 text-d1 font-bold text-ink">منيو الشريعي كامل</h1>
        <p className="mt-2 max-w-prose text-b1 text-ink-dim">
          {num(items.length)} صنف على {num(categories.length)} قسم، بالأسعار اللي على المنيو.
          اختار قسمك من الشريط تحت، أو دوّر على صنف بالاسم.
        </p>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <form role="search" onSubmit={runSearch} className="relative w-full sm:max-w-sm">
            <label htmlFor="menu-search" className="sr-only">ابحث في المنيو</label>
            <input
              id="menu-search"
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder="ابحث في المنيو…"
              className="min-h-[48px] w-full rounded-pill border border-line bg-surface px-4 ps-12 pe-12 text-b1 text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
            {/* a real submit button, so the magnifier answers a tap, Enter and a screen reader alike */}
            <button
              type="submit"
              aria-label="ابحث"
              className="absolute inset-y-0 start-1.5 my-auto grid h-9 w-9 place-items-center rounded-pill text-ink-mute transition-colors duration-1 hover:bg-surface-soft hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
            </button>
            {term && (
              <button
                type="button"
                aria-label="مسح البحث"
                onClick={() => setTerm('')}
                className="absolute inset-y-0 end-1.5 my-auto grid h-9 w-9 place-items-center rounded-pill text-ink-mute transition-colors duration-1 hover:bg-surface-soft hover:text-ink"
              >
                ✕
              </button>
            )}
          </form>
          <p className="text-b2 text-ink-mute" role="status" aria-live="polite">
            {term ? <>نتايج البحث: <span className="num font-bold text-ink">{num(total)}</span> صنف</> : <><span className="num font-bold text-ink">{num(total)}</span> صنف في المنيو</>}
          </p>
          {term.trim() && total > 0 && (
            <button
              type="button"
              onClick={goToResults}
              className="shrink-0 self-start rounded-pill border border-line px-4 py-2 text-b2 font-bold text-ink transition-colors hover:bg-surface-soft focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              روح للنتايج
            </button>
          )}
          {/* said on submit, so the count is heard without moving him anywhere */}
          <p className="sr-only" role="status" aria-live="polite">{announce}</p>
        </div>
      </div>

      {items.length === 0 && (
        <div className="container-page pb-12"><Skeleton rows={4} /></div>
      )}

      {items.length > 0 && sections.length === 0 && (
        <div className="container-page pb-16">
          <div className="rounded-lg border border-dashed border-line bg-surface p-8 text-center">
            <p className="font-display text-h2 font-bold text-ink">مفيش نتايج لـ «{term}»</p>
            <p className="mt-2 text-b1 text-ink-dim">جرّب كلمة تانية، أو شوف المنيو كله.</p>
            <div className="mt-5 flex justify-center">
              <Button size="sm" onClick={() => setTerm('')}>امسح البحث</Button>
            </div>
          </div>
        </div>
      )}

      {sections.length > 0 && (
        <>
          <CategoryNav categories={chips} />
          <div
            ref={resultsRef}
            tabIndex={-1}
            role="region"
            aria-label="المنيو والنتايج"
            className="container-page space-y-10 py-8 focus:outline-none sm:space-y-14 sm:py-10"
          >
            {sections.map((s, si) => (
              <section key={s.id} id={s.id} aria-labelledby={`h-${s.id}`} className="scroll-mt-[calc(var(--sh-header-h)+3.5rem)]">
                <div className="mb-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-s-2 border-accent ps-3">
                  <h2 id={`h-${s.id}`} tabIndex={-1} className="text-d2 font-bold text-ink focus:outline-none">{s.name}</h2>
                  <span className="shrink-0 rounded-pill border border-line px-2.5 py-1 text-cap text-ink-mute">
                    <span className="num">{num(s.products.length)}</span> صنف
                  </span>
                </div>

                {/* rows on a phone, image-first cards from sm up */}
                <div className="space-y-2 sm:hidden">
                  {s.products.map((p, i) => (
                    <MenuItemCard key={p.id} item={p} layout="row" onOpen={setSheet} query={term} priority={si === 0 && i < 4} />
                  ))}
                </div>
                <div className="hidden gap-5 sm:grid sm:grid-cols-2 lg:grid-cols-3">
                  {s.products.map((p, i) => (
                    <MenuItemCard key={p.id} item={p} layout="card" onOpen={setSheet} query={term} priority={si === 0 && i < 3} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      <DishSheet item={sheet} menu={items} onClose={() => setSheet(null)} />
    </>
  )
}
