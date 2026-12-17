import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/member/chat/messages?withId=xxx
// Returns the conversation between the current member and another member.
// Also marks all incoming messages from that member as read.
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const withId = url.searchParams.get('withId')

  if (!withId) {
    return NextResponse.json({ error: 'withId query parameter is required' }, { status: 400 })
  }

  // Verify the other member exists
  const other = await db.member.findUnique({
    where: { id: withId },
    include: { group: true },
  })
  if (!other) {
    return NextResponse.json({ error: 'Member not found' }, { status: 404 })
  }

  const messages = await db.chatMessage.findMany({
    where: {
      OR: [
        { fromMemberId: session.id, toMemberId: withId },
        { fromMemberId: withId, toMemberId: session.id },
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: 200, // limit
  })

  // Mark messages from the other member as read
  await db.chatMessage.updateMany({
    where: { fromMemberId: withId, toMemberId: session.id, read: false },
    data: { read: true },
  })

  return NextResponse.json({
    other: {
      id: other.id,
      name: other.name,
      username: other.username,
      avatar: other.avatar,
      group: other.group,
    },
    messages: messages.map((m) => ({
      id: m.id,
      content: m.content,
      fromMe: m.fromMemberId === session.id,
      read: m.read,
      createdAt: m.createdAt,
    })),
  })
}
