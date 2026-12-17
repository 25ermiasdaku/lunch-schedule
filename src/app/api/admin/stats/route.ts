import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/admin/stats - dashboard stats
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [totalMembers, totalGroups, totalInvitations, pendingInvitations, confirmedInvitations, completedInvitations, declinedInvitations, totalMessages, unreadMessages, activeMembers, pendingMembers, suspendedMembers, rejectedMembers] = await Promise.all([
    db.member.count(),
    db.group.count(),
    db.invitation.count(),
    db.invitation.count({ where: { status: 'PENDING' } }),
    db.invitation.count({ where: { status: 'CONFIRMED' } }),
    db.invitation.count({ where: { status: 'COMPLETED' } }),
    db.invitation.count({ where: { status: 'DECLINED' } }),
    db.message.count(),
    db.message.count({ where: { read: false } }),
    db.member.count({ where: { status: 'APPROVED' } }),
    db.member.count({ where: { status: 'PENDING' } }),
    db.member.count({ where: { status: 'SUSPENDED' } }),
    db.member.count({ where: { status: 'REJECTED' } }),
  ])

  // Group distribution
  const groups = await db.group.findMany({
    include: { _count: { select: { members: true } } },
    orderBy: { createdAt: 'asc' },
  })

  // Confirmation stats (last 5 weeks)
  const fiveWeeksAgo = new Date()
  fiveWeeksAgo.setDate(fiveWeeksAgo.getDate() - 35)

  const recentInvitations = await db.invitation.findMany({
    where: { date: { gte: fiveWeeksAgo } },
    include: { group: true, confirmations: true },
    orderBy: { date: 'asc' },
  })

  // Weekly summary
  const weeklyData: { week: string; confirmed: number; pending: number; total: number }[] = []
  const weekMap = new Map<string, { confirmed: number; pending: number; total: number }>()
  for (const inv of recentInvitations) {
    const weekKey = inv.weekStart.toISOString().slice(0, 10)
    if (!weekMap.has(weekKey)) {
      weekMap.set(weekKey, { confirmed: 0, pending: 0, total: 0 })
    }
    const data = weekMap.get(weekKey)!
    data.total++
    if (inv.status === 'CONFIRMED' || inv.status === 'COMPLETED') data.confirmed++
    if (inv.status === 'PENDING') data.pending++
  }
  for (const [week, data] of weekMap.entries()) {
    weeklyData.push({ week, ...data })
  }

  return NextResponse.json({
    totalMembers,
    totalGroups,
    totalInvitations,
    pendingInvitations,
    confirmedInvitations,
    declinedInvitations,
    completedInvitations,
    totalMessages,
    unreadMessages,
    activeMembers,
    pendingMembers,
    suspendedMembers,
    rejectedMembers,
    groupDistribution: groups.map((g) => ({ name: g.name, color: g.color, count: g._count.members })),
    weeklyData,
  })
}
