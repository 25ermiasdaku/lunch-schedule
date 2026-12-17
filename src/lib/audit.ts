// Audit logging utility — records all auth-related actions for security.
import { db } from './db'

export interface AuditLogEntry {
  userId?: string | null
  userRole?: 'admin' | 'member' | null
  username?: string | null
  action: string
  success?: boolean
  ipAddress?: string | null
  userAgent?: string | null
  details?: Record<string, unknown> | null
}

export async function recordAudit(entry: AuditLogEntry): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        userId: entry.userId || null,
        userRole: entry.userRole || null,
        username: entry.username || null,
        action: entry.action,
        success: entry.success ?? true,
        ipAddress: entry.ipAddress || null,
        userAgent: entry.userAgent || null,
        details: entry.details ? JSON.stringify(entry.details) : null,
      },
    })
  } catch (e) {
    // Audit logging should never break the main flow
    console.error('[audit] Failed to record:', e)
  }
}

// Common action constants
export const AUDIT_ACTIONS = {
  LOGIN_SUCCESS: 'LOGIN_SUCCESS',
  LOGIN_FAILED: 'LOGIN_FAILED',
  LOGIN_BLOCKED_PENDING: 'LOGIN_BLOCKED_PENDING',
  LOGIN_BLOCKED_DEFAULT: 'LOGIN_BLOCKED_DEFAULT', // Default credentials blocked after change
  LOGOUT: 'LOGOUT',
  REGISTER: 'REGISTER',
  PASSWORD_CHANGE: 'PASSWORD_CHANGE',
  CREDENTIAL_CHANGE: 'CREDENTIAL_CHANGE', // Admin's first-time forced change
  MEMBER_APPROVED: 'MEMBER_APPROVED',
  MEMBER_REJECTED: 'MEMBER_REJECTED',
  MEMBER_SUSPENDED: 'MEMBER_SUSPENDED',
  MEMBER_ACTIVATED: 'MEMBER_ACTIVATED',
  ADMIN_CREATED: 'ADMIN_CREATED',
  ADMIN_DELETED: 'ADMIN_DELETED',
  FORGOT_PASSWORD: 'FORGOT_PASSWORD',
  RESET_PASSWORD: 'RESET_PASSWORD',
} as const
