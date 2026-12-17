import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, generatePassword } from '@/lib/auth'
import { sendEmail } from '@/lib/mailer'

// POST /api/admin/members/[id]/send-credentials
// Generates a new temporary password, updates the member, and emails the
// credentials to the member's email address.
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const member = await db.member.findUnique({ where: { id } })

    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    if (!member.email) {
      return NextResponse.json({ error: 'This member has no email address on file' }, { status: 400 })
    }

    // Generate a new temporary password
    const tempPassword = generatePassword(8)
    await db.member.update({
      where: { id },
      data: { passwordHash: hashPassword(tempPassword) },
    })

    // Email the credentials (real SMTP if configured, else simulated inbox)
    const result = await sendEmail({
      to: member.email,
      subject: 'Your Lunch Schedule Account Credentials',
      body: `Hello ${member.name},\n\nThe administrator has generated new credentials for your Lunch Schedule For Viditure Teams account.\n\nUsername: ${member.username}\nTemporary Password: ${tempPassword}\n\nPlease log in and change your password after first login.\n\nBest regards,\nLunch Schedule For Viditure Teams Admin`,
      type: 'CREDENTIALS',
      memberId: member.id,
    })

    return NextResponse.json({
      ok: true,
      message: `Credentials have been sent to ${member.email}`,
      email: member.email,
      delivered: result.delivered,
    })
  } catch (e) {
    console.error('Send credentials error:', e)
    return NextResponse.json({ error: 'Failed to send credentials' }, { status: 500 })
  }
}
