import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'

// POST /api/auth/reset-password
// Body: { token: string, newPassword: string }
export async function POST(req: NextRequest) {
  try {
    const { token, newPassword } = await req.json()

    if (!token || !newPassword) {
      return NextResponse.json({ error: 'Token and new password are required' }, { status: 400 })
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 })
    }

    const reset = await db.passwordReset.findUnique({
      where: { token },
    })

    if (!reset) {
      return NextResponse.json({ error: 'Invalid reset token' }, { status: 400 })
    }

    if (reset.used) {
      return NextResponse.json({ error: 'This reset token has already been used' }, { status: 400 })
    }

    if (reset.expiresAt < new Date()) {
      return NextResponse.json({ error: 'This reset token has expired. Please request a new one.' }, { status: 400 })
    }

    // Update the password and mark token as used
    await db.member.update({
      where: { id: reset.memberId },
      data: { passwordHash: hashPassword(newPassword) },
    })

    await db.passwordReset.update({
      where: { id: reset.id },
      data: { used: true },
    })

    return NextResponse.json({ ok: true, message: 'Password has been reset successfully. You can now log in.' })
  } catch (e) {
    console.error('Reset password error:', e)
    return NextResponse.json({ error: 'Failed to reset password' }, { status: 500 })
  }
}
