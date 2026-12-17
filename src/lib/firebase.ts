// Firebase client-side configuration
// To enable Firebase Auth, set these env vars in your .env file:
//   NEXT_PUBLIC_FIREBASE_API_KEY=your-api-key
//   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
//   NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
//   NEXT_PUBLIC_FIREBASE_APP_ID=your-app-id

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app'
import { getAuth, type Auth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'placeholder-api-key',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'placeholder.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'placeholder-project-id',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || 'placeholder-app-id',
}

export function isFirebaseConfigured(): boolean {
  return !!(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY !== 'placeholder-api-key' &&
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN &&
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID
  )
}

let _app: FirebaseApp | null = null
let _auth: Auth | null = null

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured()) return null
  if (!_app) {
    _app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
  }
  return _app
}

export function getFirebaseAuth(): Auth | null {
  if (!isFirebaseConfigured()) return null
  const app = getFirebaseApp()
  if (!app) return null
  if (!_auth) {
    _auth = getAuth(app)
  }
  return _auth
}
