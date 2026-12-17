import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, verifyPassword, isSuperAdmin } from '@/lib/auth'

// PUT /api/admin/admins/[id] - update admin profile (name, email, password, username)
//
// Permission rules:
//  - SUPER admin can update ANY admin (including other SUPERs).
//  - Regular ADMIN can update ONLY THEIR OWN profile (name, email, username, password).
//    They cannot change their own role, and cannot touch other admins.
//
// Body: { name?, email?, currentPassword?, newPassword?, username? }
// To change password, currentPassword is required.
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const isSuper = isSuperAdmin(session)

  try {
    const { id } = await params
    const { name, email, currentPassword, newPassword, username } = await req.json()

    // Regular admins can only edit their own profile
    if (!isSuper && id !== session.id) {
      return NextResponse.json(
        { error: 'You can only edit your own profile. Only Super Admins can edit other admins.' },
        { status: 403 }
      )
    }

    const target = await db.admin.findUnique({ where: { id } })
    if (!target) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 })
    }

    const updates: any = {}

    if (name !== undefined) updates.name = name?.trim() || null

    if (username !== undefined && username.trim() && username !== target.username) {
      const dup = await db.admin.findUnique({ where: { username: username.trim() } })
      if (dup) return NextResponse.json({ error: 'Username already taken' }, { status: 409 })
      updates.username = username.trim()
    }

    if (email !== undefined) {
      const trimmedEmail = email?.trim().toLowerCase() || null
      if (trimmedEmail) {
        const dup = await db.admin.findUnique({ where: { email: trimmedEmail } })
        if (dup && dup.id !== id) return NextResponse.json({ error: 'Email already in use' }, { status: 409 })
      }
      updates.email = trimmedEmail
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        return NextResponse.json({ error: 'New password must be at least 8 characters' }, { status: 400 })
      }
      // Require current password verification when changing password
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current password is required to change password' }, { status: 400 })
      }
      if (!verifyPassword(currentPassword, target.passwordHash)) {
        return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 })
      }
      updates.passwordHash = hashPassword(newPassword)
    }

    // NOTE: adminRole is intentionally NOT editable via this endpoint.
    // Only the seed/migration script grants SUPER role.

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ ok: true, message: 'No changes' })
    }

    const updated = await db.admin.update({ where: { id }, data: updates })

    return NextResponse.json({
      admin: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        name: updated.name,
        adminRole: updated.adminRole,
        createdAt: updated.createdAt,
        isSelf: updated.id === session.id,
      },
    })
  } catch (e: any) {
    console.error('Update admin error:', e)
    return NextResponse.json({ error: 'Failed to update admin: ' + e.message }, { status: 500 })
  }
}

// DELETE /api/admin/admins/[id]
//
// Permission rules:
//  - ONLY SUPER admins can delete other admins.
//  - A SUPER admin cannot delete their own account (safety: prevents locking yourself out).
//  - Cannot delete the last remaining admin.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can delete admin accounts.' },
      { status: 403 }
    )
  }
  const superSession = session

  try {
    const { id } = await params

    if (id === superSession.id) {
      return NextResponse.json({ error: 'You cannot delete your own admin account' }, { status: 400 })
    }

    const count = await db.admin.count()
    if (count <= 1) {
      return NextResponse.json({ error: 'Cannot delete the last remaining admin account' }, { status: 400 })
    }

    // Don't allow deleting the last SUPER admin (would lock the system)
    const superCount = await db.admin.count({ where: { adminRole: 'SUPER' } })
    const target = await db.admin.findUnique({ where: { id }, select: { adminRole: true } })
    if (!target) {
      return NextResponse.json({ error: 'Admin not found' }, { status: 404 })
    }
    if (target.adminRole === 'SUPER' && superCount <= 1) {
      return NextResponse.json(
        { error: 'Cannot delete the last Super Admin. Promote another admin to Super first.' },
        { status: 400 }
      )
    }

    await db.admin.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    console.error('Delete admin error:', e)
    return NextResponse.json({ error: 'Failed to delete admin: ' + e.message }, { status: 500 })
  }
}
