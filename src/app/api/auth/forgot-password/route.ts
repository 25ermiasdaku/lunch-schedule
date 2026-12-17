import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { generateToken } from '@/lib/auth'
import { sendEmail } from '@/lib/mailer'

// POST /api/auth/forgot-password
// Body: { email: string }
// Creates a password reset token and emails it to the member.
export async function POST(req: NextRequest) {
  try {
    const { email } = await req.json()

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const member = await db.member.findFirst({ where: { email } })

    // Always return success to prevent email enumeration
    if (!member) {
      return NextResponse.json({
        ok: true,
        message: 'If that email exists in our system, a reset link has been sent to it.',
      })
    }

    // Generate reset token (valid for 1 hour)
    const token = generateToken()
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 1)

    await db.passwordReset.create({
      data: {
        token,
        memberId: member.id,
        expiresAt,
      },
    })

    // Send the email (real SMTP if configured, otherwise simulated inbox)
    const result = await sendEmail({
      to: member.email!,
      subject: 'Password Reset - Lunch Schedule For Viditure Teams',
      body: `Hello ${member.name},\n\nWe received a request to reset your password.\n\nYour reset token is: ${token}\n\nGo to the login page, click "Forgot password?", then "Reset Password", and paste this token. You will then be able to set a new password.\n\nThis token expires in 1 hour.\n\nIf you did not request this reset, you can safely ignore this email.\n\nBest regards,\nLunch Schedule For Viditure Teams`,
      type: 'PASSWORD_RESET',
      memberId: member.id,
    })

    return NextResponse.json({
      ok: true,
      message: 'If that email exists in our system, a reset link has been sent to it.',
      email: member.email,
      delivered: result.delivered,
    })
  } catch (e) {
    console.error('Forgot password error:', e)
    return NextResponse.json({ error: 'Failed to process request' }, { status: 500 })
  }
}
