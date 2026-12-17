// Client-side Firebase Auth helpers
// Falls back to custom auth when Firebase is not configured.

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  updatePassword as firebaseUpdatePassword,
  type User as FirebaseUser,
} from 'firebase/auth'
import { getFirebaseAuth, isFirebaseConfigured } from './firebase'
import { api } from './api'

export function isFirebaseAuthAvailable(): boolean {
  return isFirebaseConfigured()
}

export async function firebaseRegister(data: {
  name: string
  email: string
  username: string
  password: string
  phone?: string
}) {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase is not configured')

  const cred = await createUserWithEmailAndPassword(auth, data.email, data.password)
  const idToken = await cred.user.getIdToken()

  const result = await api.register({
    ...data,
    firebaseUid: cred.user.uid,
    firebaseToken: idToken,
  } as any)

  return result
}

export async function firebaseLogin(email: string, password: string) {
  const auth = getFirebaseAuth()
  if (!auth) throw new Error('Firebase is not configured')

  const cred = await signInWithEmailAndPassword(auth, email, password)
  const idToken = await cred.user.getIdToken()

  return { user: cred.user, idToken }
}

export async function firebaseLogout() {
  const auth = getFirebaseAuth()
  if (!auth) return
  await firebaseSignOut(auth)
}

export function onFirebaseAuthChange(callback: (user: FirebaseUser | null) => void) {
  const auth = getFirebaseAuth()
  if (!auth) return () => {}
  return onAuthStateChanged(auth, callback)
}

export async function firebaseUpdateUserPassword(newPassword: string) {
  const auth = getFirebaseAuth()
  if (!auth || !auth.currentUser) throw new Error('No authenticated user')
  await firebaseUpdatePassword(auth.currentUser, newPassword)
}
