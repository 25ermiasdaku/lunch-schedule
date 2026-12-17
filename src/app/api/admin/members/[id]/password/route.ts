import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, generatePassword } from '@/lib/auth'
import { sendEmail } from '@/lib/mailer'

// POST /api/admin/members/[id]/password - regenerate password
// Also emails the new password to the member's inbox.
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

    const newPassword = generatePassword(8)
    await db.member.update({
      where: { id },
      data: { passwordHash: hashPassword(newPassword) },
    })

    // If the member has an email, send the new password to their inbox
    let emailed = false
    let delivered = false
    if (member.email) {
      const result = await sendEmail({
        to: member.email,
        subject: 'Your Lunch Schedule Account Credentials',
        body: `Hello ${member.name},\n\nThe administrator has generated new credentials for your Lunch Schedule For Viditure Teams account.\n\nUsername: ${member.username}\nTemporary Password: ${newPassword}\n\nPlease log in and change your password after first login.\n\nBest regards,\nLunch Schedule For Viditure Teams Admin`,
        type: 'CREDENTIALS',
        memberId: member.id,
      })
      emailed = true
      delivered = result.delivered
    }

    return NextResponse.json({ password: newPassword, emailed, delivered, email: member.email })
  } catch (e) {
    console.error('Regenerate password error:', e)
    return NextResponse.json({ error: 'Failed to regenerate password' }, { status: 500 })
  }
}
