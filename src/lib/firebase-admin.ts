// Firebase Admin SDK (server-side) — used to verify Firebase ID tokens
// To enable: set FIREBASE_SERVICE_ACCOUNT env var to your service account JSON

import admin, { type App as AdminApp } from 'firebase-admin/app'
import { getAuth as getAdminAuth, type Auth as AdminAuth } from 'firebase-admin/auth'

let _adminApp: AdminApp | null = null
let _adminAuth: AdminAuth | null = null

export function isFirebaseAdminConfigured(): boolean {
  return !!process.env.FIREBASE_SERVICE_ACCOUNT
}

export function getFirebaseAdminApp(): AdminApp | null {
  if (!isFirebaseAdminConfigured()) return null
  if (!_adminApp) {
    try {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT!)
      _adminApp = admin.initializeApp({
        credential: admin.cert(serviceAccount),
      })
      console.log('[firebase-admin] Initialized successfully')
    } catch (e) {
      console.error('[firebase-admin] Failed to initialize:', e)
      return null
    }
  }
  return _adminApp
}

export function getFirebaseAdminAuth(): AdminAuth | null {
  if (!isFirebaseAdminConfigured()) return null
  const app = getFirebaseAdminApp()
  if (!app) return null
  if (!_adminAuth) {
    _adminAuth = getAdminAuth(app)
  }
  return _adminAuth
}

export async function verifyFirebaseToken(idToken: string) {
  const adminAuth = getFirebaseAdminAuth()
  if (!adminAuth) return null
  try {
    const decoded = await adminAuth.verifyIdToken(idToken)
    return decoded
  } catch (e) {
    console.error('[firebase-admin] Token verification failed:', e)
    return null
  }
}
