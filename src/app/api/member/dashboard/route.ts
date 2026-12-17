import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/member/dashboard - get dashboard data for the current member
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

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Total messages and unread
  const totalMessages = await db.message.count({ where: { memberId: session.id } })
  const unreadMessages = await db.message.count({ where: { memberId: session.id, read: false } })

  // Invitations for this member's group
  let upcomingInvitations = 0
  let confirmedInvitations = 0
  let pendingInvitations = 0

  if (member.groupId) {
    const invitations = await db.invitation.findMany({
      where: { groupId: member.groupId },
      include: { confirmations: { where: { memberId: session.id } } },
    })

    for (const inv of invitations) {
      if (inv.date >= today) upcomingInvitations++
      if (inv.confirmations.length > 0) {
        if (inv.confirmations[0].status === 'CONFIRMED') confirmedInvitations++
      } else {
        pendingInvitations++
      }
    }
  }

  // Today's invitation (if any)
  let todayInvitation = null
  if (member.groupId) {
    const inv = await db.invitation.findFirst({
      where: { groupId: member.groupId, date: today },
      include: {
        group: true,
        confirmations: { where: { memberId: session.id } },
      },
    })
    if (inv) {
      todayInvitation = {
        id: inv.id,
        date: inv.date,
        dayOfWeek: inv.dayOfWeek,
        status: inv.status,
        group: inv.group,
        myConfirmation: inv.confirmations[0] || null,
      }
    }
  }

  // Recent messages (last 5)
  const recentMessages = await db.message.findMany({
    where: { memberId: session.id },
    include: { invitation: { include: { group: true } } },
    orderBy: { createdAt: 'desc' },
    take: 5,
  })

  return NextResponse.json({
    member: {
      id: member.id,
      name: member.name,
      username: member.username,
      email: member.email,
      phone: member.phone,
      avatar: member.avatar,
      group: member.group,
    },
    stats: {
      totalMessages,
      unreadMessages,
      upcomingInvitations,
      confirmedInvitations,
      pendingInvitations,
    },
    todayInvitation,
    recentMessages,
  })
}
