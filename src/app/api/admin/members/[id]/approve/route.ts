import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// POST /api/admin/members/[id]/approve
// Approves a member who self-registered (status=PENDING).
//
// The member already chose their own username + password during registration,
// so we do NOT regenerate credentials here. We simply flip status to APPROVED
// and notify them by email that they can now log in with their chosen credentials.
//
// Optionally assign the member to a group via { groupId } in the body.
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
    const { groupId } = body

    const member = await db.member.findUnique({ where: { id } })
    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }
    if (member.status === 'APPROVED') {
      return NextResponse.json({ error: 'Member is already approved (Active).' }, { status: 400 })
    }

    // Validate group if provided
    let validatedGroupId = member.groupId
    if (groupId) {
      const group = await db.group.findUnique({ where: { id: groupId } })
      if (!group) return NextResponse.json({ error: 'Group not found' }, { status: 404 })
      validatedGroupId = groupId
    }

    // Just flip status — keep the member's chosen username + password.
    await db.member.update({
      where: { id },
      data: {
        status: 'APPROVED',
        approvedAt: new Date(),
        approvedById: session.id,
        rejectionReason: null,
        groupId: validatedGroupId,
      },
    })

    // Notify the member by email that their account is approved.
    // We do NOT include credentials in this email — the member already chose
    // their own username + password during registration.
    let delivered = false
    if (member.email) {
      const { sendEmail } = await import('@/lib/mailer')
      const result = await sendEmail({
        to: member.email,
        subject: 'Your account is approved — you can now log in',
        body:
          `Hello ${member.name},\n\n` +
          `Good news! Your registration for the Lunch Schedule For Viditure Teams has been approved by the administrator.\n\n` +
          `You can now log in using the username and password you chose during registration.\n\n` +
          `If you have forgotten your password, you can reset it from the login page by clicking "Forgot password?".\n\n` +
          `Best regards,\n` +
          `Lunch Schedule For Viditure Teams Admin`,
        type: 'NOTIFICATION',
        memberId: member.id,
      })
      delivered = result.delivered
    }

    return NextResponse.json({
      ok: true,
      message: `${member.name} has been approved. They can now log in with the credentials they chose during registration.${delivered ? ' A notification has been emailed to ' + member.email + '.' : ''}`,
      delivered,
      email: member.email,
    })
  } catch (e: any) {
    console.error('Approve error:', e)
    return NextResponse.json({ error: 'Failed to approve member: ' + e.message }, { status: 500 })
  }
}
