import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'

// POST /api/bootstrap
// Creates the ONE default admin account from environment variables, but ONLY if
// no admin exists yet. The default admin must change their username and password
// on first login (mustChangeCredentials = true).
//
// Env vars read:
//   INITIAL_ADMIN_USERNAME (default: admin)
//   INITIAL_ADMIN_PASSWORD (required — must be set in .env)
//   INITIAL_ADMIN_NAME      (default: System Administrator)
//   INITIAL_ADMIN_EMAIL     (optional)
export async function POST(req: NextRequest) {
  try {
    const adminCount = await db.admin.count()
    if (adminCount > 0) {
      return NextResponse.json({ ok: true, message: 'Admins already exist — nothing to bootstrap', skipped: true })
    }

    const username = process.env.INITIAL_ADMIN_USERNAME || 'admin'
    const password = process.env.INITIAL_ADMIN_PASSWORD
    const name = process.env.INITIAL_ADMIN_NAME || 'System Administrator'
    const email = process.env.INITIAL_ADMIN_EMAIL || null

    if (!password) {
      return NextResponse.json({
        error: 'Cannot bootstrap initial admin: INITIAL_ADMIN_PASSWORD env var is not set.',
      }, { status: 500 })
    }

    const existing = await db.admin.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json({ ok: true, message: 'Admin already exists', skipped: true })
    }

    // Create the default admin — must change credentials on first login
    const admin = await db.admin.create({
      data: {
        username,
        passwordHash: hashPassword(password),
        name,
        email,
        mustChangeCredentials: true,
        isDefaultAdmin: true,
      },
    })

    // Record in audit log
    const { recordAudit } = await import('@/lib/audit')
    await recordAudit({
      userId: admin.id,
      userRole: 'admin',
      username: admin.username,
      action: 'SYSTEM_BOOTSTRAP',
      details: { message: 'Default admin account created during initial installation' },
      ipAddress: req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip') || 'localhost',
      userAgent: req.headers.get('user-agent'),
    })

    return NextResponse.json({
      ok: true,
      message: `Default admin created: ${admin.username}. This account must change credentials on first login.`,
      admin: { id: admin.id, username: admin.username, name: admin.name },
    })
  } catch (e: any) {
    console.error('Bootstrap error:', e)
    return NextResponse.json({ error: 'Bootstrap failed: ' + e.message }, { status: 500 })
  }
}

// GET — same as POST but easier to trigger from a browser on first deploy
export async function GET(req: NextRequest) {
  return POST(req)
}
