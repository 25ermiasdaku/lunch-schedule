import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// POST /api/member/invitations/[id]/confirm
// Body: { status: 'CONFIRMED' | 'DECLINED', note?: string }
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const { status, note } = await req.json()

    if (status !== 'CONFIRMED' && status !== 'DECLINED') {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    // Verify the invitation belongs to the member's group
    const member = await db.member.findUnique({
      where: { id: session.id },
    })
    if (!member) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    const invitation = await db.invitation.findUnique({
      where: { id },
      include: { group: true },
    })

    if (!invitation) {
      return NextResponse.json({ error: 'Invitation not found' }, { status: 404 })
    }

    if (invitation.groupId !== member.groupId) {
      return NextResponse.json({ error: 'This invitation is not for your group' }, { status: 403 })
    }

    // Check if already confirmed
    const existing = await db.confirmation.findFirst({
      where: { invitationId: id, memberId: session.id },
    })

    if (existing) {
      return NextResponse.json({ error: 'You have already responded to this invitation' }, { status: 400 })
    }

    // Create confirmation
    const confirmation = await db.confirmation.create({
      data: {
        invitationId: id,
        memberId: session.id,
        status,
        note: note || null,
      },
    })

    // Update invitation status based on confirmations
    const allConfirmations = await db.confirmation.findMany({
      where: { invitationId: id },
    })

    const groupMembers = await db.member.count({
      where: { groupId: invitation.groupId },
    })

    const confirmedCount = allConfirmations.filter((c) => c.status === 'CONFIRMED').length
    const declinedCount = allConfirmations.filter((c) => c.status === 'DECLINED').length

    let newStatus: 'PENDING' | 'CONFIRMED' | 'DECLINED' = 'PENDING'
    if (confirmedCount === groupMembers) {
      newStatus = 'CONFIRMED'
    } else if (declinedCount === groupMembers) {
      newStatus = 'DECLINED'
    } else if (confirmedCount + declinedCount === groupMembers) {
      // All responded, mixed - mark as confirmed if majority confirmed
      newStatus = confirmedCount >= declinedCount ? 'CONFIRMED' : 'DECLINED'
    }

    await db.invitation.update({
      where: { id },
      data: { status: newStatus },
    })

    // If status is CONFIRMED, auto-send thank you messages to all members of the group
    if (newStatus === 'CONFIRMED') {
      const groupMembersList = await db.member.findMany({
        where: { groupId: invitation.groupId },
      })

      const dayName = invitation.dayOfWeek.charAt(0) + invitation.dayOfWeek.slice(1).toLowerCase()
      const dateStr = invitation.date.toDateString()

      for (const gm of groupMembersList) {
        await db.message.create({
          data: {
            memberId: gm.id,
            invitationId: invitation.id,
            type: 'THANK_YOU',
            title: `Thank You - ${dayName}, ${dateStr}`,
            content: `Dear ${gm.name}, thank you for Confirming for lunch on ${dayName}, ${dateStr} with ${invitation.group.name}. We look forward to seeing you there!`,
          },
        })
      }
    }

    return NextResponse.json({
      confirmation,
      invitationStatus: newStatus,
    })
  } catch (e) {
    console.error('Confirm invitation error:', e)
    return NextResponse.json({ error: 'Failed to confirm invitation' }, { status: 500 })
  }
}
