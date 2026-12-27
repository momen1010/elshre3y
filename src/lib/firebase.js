/**
 * Firebase bootstrap — reads config from VITE_FB_* env vars.
 * Exports null db/auth when not configured: the site then runs fully on bundled data.
 */
import { initializeApp } from 'firebase/app'
import { getFirestore } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'

/**
 * These six values identify the project to Google; they are public by design and
 * ship inside the browser bundle either way, so they are kept here as defaults
 * and the site works with no setup. Every one of them can be overridden with a
 * VITE_FB_* environment variable (Vercel, or .env.local for local work).
 * The secrets are elsewhere: the serverless keys and the notifier account.
 */
const cfg = {
  apiKey: import.meta.env.VITE_FB_API_KEY || 'AIzaSyBs7YHi3RSUejKX8XcxXEzlJH3rR5x1Ji8',
  authDomain: import.meta.env.VITE_FB_AUTH_DOMAIN || 'checkin-momen.firebaseapp.com',
  projectId: import.meta.env.VITE_FB_PROJECT_ID || 'checkin-momen',
  storageBucket: import.meta.env.VITE_FB_STORAGE_BUCKET || 'checkin-momen.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FB_SENDER_ID || '698812169870',
  appId: import.meta.env.VITE_FB_APP_ID || '1:698812169870:web:23f7dff5937b754b6853df',
}

export const firebaseConfig = cfg

export const isFirebaseConfigured = Boolean(cfg.apiKey && cfg.projectId && cfg.appId)

export const app = isFirebaseConfigured ? initializeApp(cfg) : null
export const db = app ? getFirestore(app) : null
export const auth = app ? getAuth(app) : null
