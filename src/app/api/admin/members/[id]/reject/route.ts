import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// POST /api/admin/members/[id]/reject
// Marks a member as Inactive (status=REJECTED). Optionally stores a reason.
//
// IMPORTANT: we do NOT wipe the member's username or password hash.
// This way the admin can later reactivate the member (set status back to APPROVED)
// without forcing them to re-register or reset their password.
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const body = await req.json().catch(() => ({} as any))
    const { reason } = body

    const member = await db.member.findUnique({ where: { id } })
    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    await db.member.update({
      where: { id },
      data: {
        status: 'REJECTED',
        rejectionReason: reason || null,
        // Intentionally NOT touching username/passwordHash so admin can reactivate later.
      },
    })

    // Notify the member if they have an email
    if (member.email) {
      const { sendEmail } = await import('@/lib/mailer')
      await sendEmail({
        to: member.email,
        subject: 'Update on your Lunch Schedule registration',
        body:
          `Hello ${member.name},\n\n` +
          `We're sorry to inform you that your registration for the Lunch Schedule For Viditure Teams has been declined` +
          (reason ? ` for the following reason: ${reason}` : '') +
          `.\n\n` +
          `If you believe this is an error, please contact the administrator.\n\n` +
          `Best regards,\n` +
          `Lunch Schedule For Viditure Teams`,
        type: 'NOTIFICATION',
        memberId: member.id,
      })
    }

    return NextResponse.json({
      ok: true,
      message: `${member.name} has been marked as Inactive.`,
    })
  } catch (e: any) {
    console.error('Reject error:', e)
    return NextResponse.json({ error: 'Failed to reject member: ' + e.message }, { status: 500 })
  }
}
