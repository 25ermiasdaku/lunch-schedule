import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, verifyPassword } from '@/lib/auth'

// PUT /api/member/profile
// Body: { name?, username?, currentPassword?, newPassword?, avatar? }
export async function PUT(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { name, username, currentPassword, newPassword, avatar } = body

    const member = await db.member.findUnique({ where: { id: session.id } })
    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    const updates: {
      name?: string
      username?: string
      passwordHash?: string
      avatar?: string | null
    } = {}

    // Update name
    if (name !== undefined && name.trim() && name !== member.name) {
      updates.name = name.trim()
    }

    // Update username (with uniqueness check)
    if (username !== undefined && username.trim() && username !== member.username) {
      const existing = await db.member.findUnique({ where: { username: username.trim() } })
      if (existing) {
        return NextResponse.json({ error: 'Username already taken' }, { status: 409 })
      }
      updates.username = username.trim()
    }

    // Change password (require current password)
    if (newPassword) {
      if (!currentPassword) {
        return NextResponse.json({ error: 'Current password is required to change password' }, { status: 400 })
      }
      if (!verifyPassword(currentPassword, member.passwordHash)) {
        return NextResponse.json({ error: 'Current password is incorrect' }, { status: 400 })
      }
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'New password must be at least 6 characters long' }, { status: 400 })
      }
      updates.passwordHash = hashPassword(newPassword)
    }

    // Update avatar (base64 data URL or null to remove)
    if (avatar !== undefined) {
      // Validate size: limit to ~1.5MB base64 string
      if (avatar && avatar.length > 2_000_000) {
        return NextResponse.json({ error: 'Image is too large. Please use an image under 1.5MB.' }, { status: 400 })
      }
      updates.avatar = avatar || null
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ ok: true, message: 'No changes to save', member })
    }

    const updated = await db.member.update({
      where: { id: session.id },
      data: updates,
      include: { group: true },
    })

    return NextResponse.json({
      ok: true,
      member: {
        id: updated.id,
        name: updated.name,
        username: updated.username,
        email: updated.email,
        phone: updated.phone,
        avatar: updated.avatar,
        group: updated.group,
      },
    })
  } catch (e) {
    console.error('Update profile error:', e)
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 })
  }
}

// DELETE /api/member/profile
//
// Self-service account deletion for members.
// A member can permanently delete their own account. This is a "Danger Zone" action:
//   - Requires the member's current password for verification (prevents accidental or hijacked deletions)
//   - Cascades to delete all related data: messages, confirmations, chat messages, password resets, email logs
//   - The action is IRREVERSIBLE — once deleted, the account cannot be recovered
//   - The member is logged out automatically after deletion (session cookie cleared)
//
// Body: { password: string, confirm: string }
//   - password: the member's current password (required for verification)
//   - confirm: must equal "DELETE" as a final confirmation gate
export async function DELETE(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json().catch(() => ({} as any))
    const { password, confirm } = body

    // 1. Require current password
    if (!password) {
      return NextResponse.json(
        { error: 'Your current password is required to delete your account.' },
        { status: 400 }
      )
    }

    // 2. Require explicit confirmation string
    if (confirm !== 'DELETE') {
      return NextResponse.json(
        { error: 'Please type DELETE to confirm account deletion.' },
        { status: 400 }
      )
    }

    // 3. Verify the password matches
    const member = await db.member.findUnique({ where: { id: session.id } })
    if (!member) {
      // Already gone — treat as success to avoid leaking existence
      return NextResponse.json({ ok: true, message: 'Account already removed.' })
    }
    if (!verifyPassword(password, member.passwordHash)) {
      return NextResponse.json(
        { error: 'Incorrect password. Account deletion cancelled for your safety.' },
        { status: 403 }
      )
    }

    // 4. Capture email before delete so we can send a confirmation email
    const memberEmail = member.email
    const memberName = member.name

    // 5. Cascade delete — Prisma's onDelete: Cascade handles all related records automatically:
    //    - Message, Confirmation, ChatMessage (fromMember + toMember), PasswordReset, EmailLog, Payment
    //    - Invitation is NOT deleted (group invitations persist; only the member's confirmations are removed)
    await db.member.delete({ where: { id: session.id } })

    // 6. Send a confirmation email (best effort — don't fail the request if email fails)
    if (memberEmail) {
      try {
        const { sendEmail } = await import('@/lib/mailer')
        await sendEmail({
          to: memberEmail,
          subject: 'Your account has been deleted',
          body:
            `Hello ${memberName},\n\n` +
            `Your Lunch Schedule For Viditure Teams account has been permanently deleted as per your request.\n\n` +
            `All your data — including messages, chat history, confirmations, and profile information — has been removed from our system.\n\n` +
            `If you did not initiate this action, please contact the administrator immediately.\n\n` +
            `If you change your mind, you can register a new account at any time from the login page (subject to admin approval).\n\n` +
            `Best regards,\n` +
            `Lunch Schedule For Viditure Teams`,
          type: 'NOTIFICATION',
          // No memberId — the member no longer exists
        })
      } catch (e) {
        console.error('Failed to send deletion confirmation email:', e)
        // Don't fail the request — the deletion itself succeeded
      }
    }

    // 7. Clear the session cookie (log the user out)
    const res = NextResponse.json({
      ok: true,
      message: 'Your account has been permanently deleted. You will be logged out shortly.',
    })
    res.cookies.set('lunch-session', '', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 0, // immediately expire
    })
    return res
  } catch (e: any) {
    console.error('Delete account error:', e)
    return NextResponse.json(
      { error: 'Failed to delete account: ' + e.message },
      { status: 500 }
    )
  }
}
