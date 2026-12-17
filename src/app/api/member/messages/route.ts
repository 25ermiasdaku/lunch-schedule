import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/member/messages - get all messages for the current member
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const unreadOnly = url.searchParams.get('unreadOnly') === 'true'

  const messages = await db.message.findMany({
    where: {
      memberId: session.id,
      ...(unreadOnly ? { read: false } : {}),
    },
    include: { invitation: { include: { group: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ messages })
}

// PATCH /api/member/messages - mark messages as read
export async function PATCH(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { messageIds } = await req.json()
    if (!Array.isArray(messageIds)) {
      return NextResponse.json({ error: 'messageIds must be an array' }, { status: 400 })
    }

    await db.message.updateMany({
      where: { id: { in: messageIds }, memberId: session.id },
      data: { read: true },
    })

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Mark messages read error:', e)
    return NextResponse.json({ error: 'Failed to mark messages as read' }, { status: 500 })
  }
}
