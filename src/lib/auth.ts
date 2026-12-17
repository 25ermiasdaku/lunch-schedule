// Authentication utilities for Lunch Management System

import { randomBytes, scryptSync } from 'crypto'

/**
 * Hash a password using scrypt with a salt.
 * Returns "salt:hash" format.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

/**
 * Verify a password against a stored hash.
 */
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const testHash = scryptSync(password, salt, 64).toString('hex')
  return testHash === hash
}

/**
 * Generate a random alphanumeric password (avoiding ambiguous chars).
 */
export function generatePassword(length: number = 8): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  let pwd = ''
  for (let i = 0; i < length; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return pwd
}

/**
 * Generate a random session token.
 */
export function generateToken(): string {
  return randomBytes(32).toString('hex')
}

export type AdminRole = 'SUPER' | 'ADMIN'

export type SessionUser =
  | { role: 'admin'; id: string; username: string; name: string | null; adminRole: AdminRole }
  | { role: 'member'; id: string; username: string; name: string; groupId: string | null }

/**
 * Get the current session user from cookies (server-side only).
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const { cookies } = await import('next/headers')
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get('lunch-session')

  if (!sessionCookie?.value) return null

  try {
    const decoded = JSON.parse(Buffer.from(sessionCookie.value, 'base64').toString('utf-8'))
    if (!decoded.role || !decoded.id || !decoded.username) return null
    if (decoded.role !== 'admin' && decoded.role !== 'member') return null
    // For legacy admin sessions without adminRole, treat them as ADMIN (least privilege).
    if (decoded.role === 'admin' && decoded.adminRole !== 'SUPER' && decoded.adminRole !== 'ADMIN') {
      decoded.adminRole = 'ADMIN'
    }
    return decoded as SessionUser
  } catch {
    return null
  }
}

/**
 * Returns true if the session user is a Super Admin (system admin).
 * Use this to gate admin-management endpoints (create/edit/delete admins, promote members).
 */
export function isSuperAdmin(session: SessionUser | null): session is SessionUser & { role: 'admin'; adminRole: 'SUPER' } {
  return !!session && session.role === 'admin' && session.adminRole === 'SUPER'
}

/**
 * Create the encoded session cookie value.
 */
export function createSessionCookie(user: SessionUser): string {
  return Buffer.from(JSON.stringify(user)).toString('base64')
}
