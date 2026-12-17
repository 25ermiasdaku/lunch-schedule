import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, isSuperAdmin } from '@/lib/auth'

// GET /api/admin/admins - list all admins
//
// Permission rules:
//  - SUPER admin sees ALL admins (full list, can manage them).
//  - Regular ADMIN sees ONLY their own entry. They cannot see the Super Admin or any other admin.
//    This is by design — Regular Admins only know about themselves; they chat with Super Admins
//    via the admin-chat feature, which surfaces Super Admins as chat contacts without revealing
//    other admin account details.
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Regular admins: return only their own entry
  if (!isSuperAdmin(session)) {
    const me = await db.admin.findUnique({ where: { id: session.id } })
    if (!me) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 })
    }
    return NextResponse.json({
      admins: [{
        id: me.id,
        username: me.username,
        email: me.email,
        name: me.name,
        adminRole: me.adminRole,
        isDefaultAdmin: me.isDefaultAdmin,
        createdAt: me.createdAt,
        isSelf: true,
      }],
      canManage: false,
      currentRole: session.adminRole,
    })
  }

  // Super admins: return all admins
  const admins = await db.admin.findMany({ orderBy: { createdAt: 'asc' } })
  return NextResponse.json({
    admins: admins.map((a) => ({
      id: a.id,
      username: a.username,
      email: a.email,
      name: a.name,
      adminRole: a.adminRole,
      isDefaultAdmin: a.isDefaultAdmin,
      createdAt: a.createdAt,
      isSelf: a.id === session.id,
    })),
    // Tell the client whether the current admin can manage other admins.
    canManage: isSuperAdmin(session),
    currentRole: session.adminRole,
  })
}

// POST /api/admin/admins - create a new admin account
// ONLY SUPER admins can create new admins. Created admins are always role=ADMIN.
// Body: { username, password, name?, email? }
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can create new admin accounts.' },
      { status: 403 }
    )
  }
  // After the guard above, session is the SUPER admin variant.
  const superSession = session

  try {
    const { username, password, name, email } = await req.json()

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 })
    }
    if (password.length < 8) {
      return NextResponse.json({ error: 'Admin password must be at least 8 characters' }, { status: 400 })
    }

    const existing = await db.admin.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 })
    }

    const trimmedEmail = email?.trim().toLowerCase() || null
    if (trimmedEmail) {
      const existingEmail = await db.admin.findUnique({ where: { email: trimmedEmail } })
      if (existingEmail) {
        return NextResponse.json({ error: 'Email already in use' }, { status: 409 })
      }
    }

    // New admins created by SUPER are always role=ADMIN (not SUPER).
    // Only the seeded default admin (or migration script) grants SUPER role.
    const admin = await db.admin.create({
      data: {
        username,
        passwordHash: hashPassword(password),
        name: name?.trim() || null,
        email: trimmedEmail,
        adminRole: 'ADMIN',
      },
    })

    return NextResponse.json({
      admin: {
        id: admin.id,
        username: admin.username,
        email: admin.email,
        name: admin.name,
        adminRole: admin.adminRole,
        createdAt: admin.createdAt,
        isSelf: admin.id === superSession.id,
      },
    })
  } catch (e: any) {
    console.error('Create admin error:', e)
    return NextResponse.json({ error: 'Failed to create admin: ' + e.message }, { status: 500 })
  }
}
