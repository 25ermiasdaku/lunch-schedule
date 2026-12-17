import { NextResponse } from 'next/server'
import { isFirebaseConfigured } from '@/lib/firebase'

// GET /api/firebase/status
// Public endpoint — returns whether Firebase Auth is configured and active.
export async function GET() {
  const configured = isFirebaseConfigured()
  return NextResponse.json({
    configured,
    mode: configured ? 'firebase' : 'custom',
    message: configured
      ? 'Firebase Auth is active — registrations and logins use Firebase Authentication.'
      : 'Firebase Auth not configured — using built-in custom auth. Set NEXT_PUBLIC_FIREBASE_* env vars to enable Firebase.',
  })
}
