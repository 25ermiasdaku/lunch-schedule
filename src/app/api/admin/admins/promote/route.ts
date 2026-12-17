import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, generatePassword, isSuperAdmin } from '@/lib/auth'

// POST /api/admin/admins/promote
// Promote an existing Member to an Admin account.
//
// Permission: SUPER admins only.
// Regular admins cannot promote members.
//
// Body: { memberId, password?, name?, email? }
//  - memberId: the Member to promote (required)
//  - password: optional. If provided (>=8 chars), used as the new admin password. If omitted, a secure temp password is generated and returned.
//  - name/email: optional overrides (default to the member's name/email)
//
// The promoted admin is created with adminRole=ADMIN (never SUPER).
// The original Member record is preserved (NOT deleted) — the member can still log in as a member with their existing credentials.
// They get a NEW admin account with the username they had as a member (or a derived unique username if taken).
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can promote members to admin.' },
      { status: 403 }
    )
  }
  const superSession = session

  try {
    const { memberId, password, name, email } = await req.json()

    if (!memberId) {
      return NextResponse.json({ error: 'memberId is required' }, { status: 400 })
    }

    const member = await db.member.findUnique({ where: { id: memberId } })
    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    // Determine the new admin's username — prefer the member's existing username.
    let newUsername = member.username
    // If username is taken by an admin already, derive a unique one.
    const existingAdmin = await db.admin.findUnique({ where: { username: newUsername } })
    if (existingAdmin) {
      let suffix = 1
      while (true) {
        const candidate = `${newUsername}${suffix}`
        const exists = await db.admin.findUnique({ where: { username: candidate } })
        if (!exists) {
          newUsername = candidate
          break
        }
        suffix++
      }
    }

    // Email: prefer override, else member's email, else null.
    let finalEmail = email?.trim().toLowerCase() || member.email || null
    if (finalEmail) {
      const existingEmail = await db.admin.findUnique({ where: { email: finalEmail } })
      if (existingEmail) {
        finalEmail = null // collision — admin can set later
      }
    }

    // Password: prefer provided (must be >=8 chars), else auto-generate
    const passwordProvided = typeof password === 'string' && password.length >= 8
    const finalPassword = passwordProvided ? password : generatePassword(12)

    const newAdmin = await db.admin.create({
      data: {
        username: newUsername,
        passwordHash: hashPassword(finalPassword),
        name: name?.trim() || member.name,
        email: finalEmail,
        adminRole: 'ADMIN',
      },
    })

    // Notify by email if available
    let delivered = false
    if (finalEmail) {
      try {
        const { sendEmail } = await import('@/lib/mailer')
        const result = await sendEmail({
          to: finalEmail,
          subject: 'You are now an administrator',
          body:
            `Hello ${newAdmin.name},\n\n` +
            `You have been promoted to an administrator of the Lunch Schedule For Viditure Teams by ${superSession.name || superSession.username}.\n\n` +
            `You can now log in to the admin dashboard using:\n\n` +
            `Username: ${newUsername}\n` +
            (passwordProvided
              ? `Password: (the password provided by the super admin)\n`
              : `Temporary Password: ${finalPassword}\n`) +
            `\nPlease change your password after first login.\n\n` +
            `Note: As a regular admin, you can manage members, groups, schedule, chat, and payments, but you cannot create or manage other admin accounts. Only Super Admins can do that.\n\n` +
            `Best regards,\n` +
            `Lunch Schedule For Viditure Teams`,
          type: 'CREDENTIALS',
        })
        delivered = result.delivered
      } catch (e) {
        console.error('Failed to send promotion email:', e)
      }
    }

    return NextResponse.json({
      ok: true,
      message: `${member.name} has been promoted to admin. They can now log in with username "${newUsername}"${passwordProvided ? ' and the password you set' : ' and a temporary password'}.`,
      admin: {
        id: newAdmin.id,
        username: newAdmin.username,
        name: newAdmin.name,
        email: newAdmin.email,
        adminRole: newAdmin.adminRole,
        createdAt: newAdmin.createdAt,
      },
      // Only return the auto-generated password (so admin can share with member).
      // If admin provided their own password, don't echo it back.
      generatedPassword: passwordProvided ? null : finalPassword,
      delivered,
      email: finalEmail,
    })
  } catch (e: any) {
    console.error('Promote member error:', e)
    return NextResponse.json({ error: 'Failed to promote member: ' + e.message }, { status: 500 })
  }
}
