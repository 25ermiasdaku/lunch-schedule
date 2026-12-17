import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/member/chat/contacts
// Returns all members (excluding the current user), grouped by "your group" vs "others".
// Contacts are sorted by most recent message first (modern chat behavior),
// with no-message contacts falling to the bottom in alphabetical order.
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const me = await db.member.findUnique({
    where: { id: session.id },
    include: { group: true },
  })

  if (!me) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  const allMembers = await db.member.findMany({
    where: { id: { not: me.id } },
    include: { group: true },
    orderBy: { name: 'asc' },
  })

  // Get all chat messages where I'm involved, ordered newest first
  const myMessages = await db.chatMessage.findMany({
    where: {
      OR: [{ fromMemberId: me.id }, { toMemberId: me.id }],
    },
    orderBy: { createdAt: 'desc' },
  })

  // Build a map of contactId -> { lastMessage, unreadCount, lastActivityAt }
  const contactMap = new Map<string, { lastMessage: any; unreadCount: number; lastActivityAt: Date }>()
  for (const msg of myMessages) {
    const otherId = msg.fromMemberId === me.id ? msg.toMemberId : msg.fromMemberId
    if (!contactMap.has(otherId)) {
      contactMap.set(otherId, {
        lastMessage: msg,
        unreadCount: 0,
        lastActivityAt: msg.createdAt,
      })
    }
    const entry = contactMap.get(otherId)!
    // Unread = messages sent TO me that I haven't read
    if (msg.toMemberId === me.id && !msg.read) {
      entry.unreadCount++
    }
  }

  const formatContact = (m: typeof allMembers[number]) => {
    const entry = contactMap.get(m.id)
    return {
      id: m.id,
      name: m.name,
      username: m.username,
      avatar: m.avatar,
      group: m.group,
      isMyGroup: m.groupId === me.groupId,
      lastMessage: entry?.lastMessage
        ? {
            content: entry.lastMessage.content,
            fromMe: entry.lastMessage.fromMemberId === me.id,
            createdAt: entry.lastMessage.createdAt,
          }
        : null,
      unreadCount: entry?.unreadCount || 0,
      lastActivityAt: entry?.lastActivityAt?.toISOString() || null,
    }
  }

  // Sort: contacts with messages first (by most recent activity), then no-message contacts alphabetically
  const sortByActivity = (a: ReturnType<typeof formatContact>, b: ReturnType<typeof formatContact>) => {
    const aTime = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0
    const bTime = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0
    if (aTime !== bTime) return bTime - aTime
    return a.name.localeCompare(b.name)
  }

  const myGroup = allMembers
    .filter((m) => m.groupId === me.groupId)
    .map(formatContact)
    .sort(sortByActivity)

  const others = allMembers
    .filter((m) => m.groupId !== me.groupId)
    .map(formatContact)
    .sort(sortByActivity)

  return NextResponse.json({
    contacts: { myGroup, others },
    totalUnread: [...contactMap.values()].reduce((sum, e) => sum + e.unreadCount, 0),
  })
}
