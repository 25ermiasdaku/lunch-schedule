import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// GET /api/admin/chat/contacts
// SUPER admins only — Regular Admins cannot chat with members (only with Super Admins via /api/admin/admin-chat/*).
// Admin participates in chat using a shadow Member record (auto-created).
export async function GET() {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can chat with members. Regular Admins use Admin Chat to communicate with Super Admins.' },
      { status: 403 }
    )
  }

  // Ensure admin has a shadow Member record for chat
  let adminMember = await db.member.findFirst({
    where: { username: `admin:${session.id}` },
  })
  if (!adminMember) {
    adminMember = await db.member.create({
      data: {
        name: session.name || 'Administrator',
        username: `admin:${session.id}`,
        email: `admin-${session.id}@lunch.internal`,
        passwordHash: 'admin-shadow-no-login',
        status: 'APPROVED',
      },
    })
  }

  const allMembers = await db.member.findMany({
    where: {
      AND: [
        { status: 'APPROVED' },
        { username: { not: { startsWith: 'admin:' } } },
        { id: { not: adminMember.id } },
      ],
    },
    include: { group: true },
    orderBy: { name: 'asc' },
  })

  // Get chat messages involving admin
  const myMessages = await db.chatMessage.findMany({
    where: {
      OR: [{ fromMemberId: adminMember.id }, { toMemberId: adminMember.id }],
    },
    orderBy: { createdAt: 'desc' },
  })

  const contactMap = new Map<string, { lastMessage: any; unreadCount: number; lastActivityAt: Date }>()
  for (const msg of myMessages) {
    const otherId = msg.fromMemberId === adminMember.id ? msg.toMemberId : msg.fromMemberId
    if (!contactMap.has(otherId)) {
      contactMap.set(otherId, { lastMessage: msg, unreadCount: 0, lastActivityAt: msg.createdAt })
    }
    const entry = contactMap.get(otherId)!
    if (msg.toMemberId === adminMember.id && !msg.read) entry.unreadCount++
  }

  const formatContact = (m: typeof allMembers[number]) => {
    const entry = contactMap.get(m.id)
    return {
      id: m.id,
      name: m.name,
      username: m.username,
      avatar: m.avatar,
      group: m.group,
      isMyGroup: false,
      lastMessage: entry?.lastMessage
        ? {
            content: entry.lastMessage.content,
            fromMe: entry.lastMessage.fromMemberId === adminMember.id,
            createdAt: entry.lastMessage.createdAt,
          }
        : null,
      unreadCount: entry?.unreadCount || 0,
      lastActivityAt: entry?.lastActivityAt?.toISOString() || null,
    }
  }

  const sortByActivity = (a: any, b: any) => {
    const aTime = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0
    const bTime = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0
    if (aTime !== bTime) return bTime - aTime
    return a.name.localeCompare(b.name)
  }

  const contacts = allMembers.map(formatContact).sort(sortByActivity)

  return NextResponse.json({
    contacts: { myGroup: [], others: contacts },
    totalUnread: [...contactMap.values()].reduce((sum, e) => sum + e.unreadCount, 0),
    adminMemberId: adminMember.id,
  })
}
