import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, verifyPassword } from '@/lib/auth'
import { recordAudit, AUDIT_ACTIONS } from '@/lib/audit'

// POST /api/auth/change-credentials
// Used by the default admin on first login to permanently change their
// username and password. After this change, the original default credentials
// are permanently disabled (isDefaultAdmin stays true, but mustChangeCredentials
// becomes false, and the username/passwordHash are updated).
//
// Body: {
//   currentPassword: string,   // the default password (for verification)
//   newUsername: string,       // must be different from the default username
//   newPassword: string,
//   newName?: string,
//   newEmail?: string,
// }
export async function POST(req: NextRequest) {
  try {
    const session = await getSessionUser()
    if (!session || session.role !== 'admin') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { currentPassword, newUsername, newPassword, newName, newEmail } = await req.json()

    // Validate required fields
    if (!currentPassword || !newUsername || !newPassword) {
      return NextResponse.json({ error: 'Current password, new username, and new password are all required' }, { status: 400 })
    }

    const admin = await db.admin.findUnique({ where: { id: session.id } })
    if (!admin) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 })
    }

    if (!admin.mustChangeCredentials) {
      return NextResponse.json({ error: 'Credential change is not required for this account' }, { status: 400 })
    }

    // Verify current password
    if (!verifyPassword(currentPassword, admin.passwordHash)) {
      return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 })
    }

    // Validate new username format
    const trimmedUsername = newUsername.trim()
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUsername)) {
      return NextResponse.json({
        error: 'Username must be 3-30 characters: letters, numbers, dots, underscores, hyphens only.',
      }, { status: 400 })
    }

    // New username must be DIFFERENT from the default username
    if (trimmedUsername.toLowerCase() === admin.username.toLowerCase()) {
      return NextResponse.json({
        error: 'You must choose a different username. The default username is being permanently disabled.',
      }, { status: 400 })
    }

    // Check new username uniqueness (across both admins and members)
    const existingAdmin = await db.admin.findUnique({ where: { username: trimmedUsername } })
    if (existingAdmin) {
      return NextResponse.json({ error: 'This username is already taken' }, { status: 409 })
    }
    const existingMember = await db.member.findUnique({ where: { username: trimmedUsername } })
    if (existingMember) {
      return NextResponse.json({ error: 'This username is already taken' }, { status: 409 })
    }

    // Validate new password
    if (newPassword.length < 8) {
      return NextResponse.json({ error: 'New password must be at least 8 characters long' }, { status: 400 })
    }

    // New password must be different from the current (default) password
    if (verifyPassword(newPassword, admin.passwordHash)) {
      return NextResponse.json({
        error: 'You must choose a different password. The default password is being permanently disabled.',
      }, { status: 400 })
    }

    // Validate email uniqueness if provided
    const trimmedEmail = newEmail?.trim().toLowerCase() || null
    if (trimmedEmail) {
      const existingEmail = await db.admin.findUnique({ where: { email: trimmedEmail } })
      if (existingEmail && existingEmail.id !== admin.id) {
        return NextResponse.json({ error: 'Email already in use' }, { status: 409 })
      }
    }

    // Apply the change
    const updated = await db.admin.update({
      where: { id: admin.id },
      data: {
        username: trimmedUsername,
        passwordHash: hashPassword(newPassword),
        name: newName?.trim() || admin.name,
        email: trimmedEmail,
        mustChangeCredentials: false,
        // isDefaultAdmin stays true — this flag is used to permanently block
        // the ORIGINAL default credentials from being re-created or used.
      },
    })

    // Record in audit log
    await recordAudit({
      userId: updated.id,
      userRole: 'admin',
      username: updated.username,
      action: AUDIT_ACTIONS.CREDENTIAL_CHANGE,
      details: {
        oldUsername: admin.username,
        newUsername: trimmedUsername,
        message: 'Default admin credentials permanently changed',
      },
      ipAddress: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'localhost',
      userAgent: req.headers.get('user-agent'),
    })

    // Return a NEW session cookie with the updated username
    const { createSessionCookie } = await import('@/lib/auth')
    const newSession: SessionUser = {
      role: 'admin',
      id: updated.id,
      username: updated.username,
      name: updated.name,
    }
    const res = NextResponse.json({
      ok: true,
      message: 'Credentials changed successfully! The default username and password are now permanently disabled.',
      admin: {
        id: updated.id,
        username: updated.username,
        name: updated.name,
        email: updated.email,
      },
    })
    res.cookies.set('lunch-session', createSessionCookie(newSession), {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    })

    return res
  } catch (e: any) {
    console.error('Change credentials error:', e)
    return NextResponse.json({ error: 'Failed to change credentials: ' + e.message }, { status: 500 })
  }
}
