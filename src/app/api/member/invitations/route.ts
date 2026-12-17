import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/member/invitations - get the current member's invitations
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const member = await db.member.findUnique({
    where: { id: session.id },
    include: { group: true },
  })

  if (!member) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  // If member is in a group, get invitations for that group
  if (!member.groupId) {
    return NextResponse.json({ invitations: [], message: 'You are not assigned to a group yet.' })
  }

  const invitations = await db.invitation.findMany({
    where: { groupId: member.groupId },
    include: {
      group: true,
      confirmations: { where: { memberId: member.id } },
    },
    orderBy: { date: 'asc' },
  })

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const result = invitations.map((inv) => ({
    id: inv.id,
    date: inv.date,
    dayOfWeek: inv.dayOfWeek,
    status: inv.status,
    group: inv.group,
    myConfirmation: inv.confirmations[0] || null,
    isToday: inv.date.toDateString() === today.toDateString(),
    isUpcoming: inv.date >= today,
  }))

  // Today's invitation (if any)
  const todayInvitation = result.find((i) => i.isToday)

  // Next upcoming invitation
  const nextInvitation = result.find((i) => i.isUpcoming && !i.isToday)

  return NextResponse.json({
    invitations: result,
    todayInvitation,
    nextInvitation,
  })
}
