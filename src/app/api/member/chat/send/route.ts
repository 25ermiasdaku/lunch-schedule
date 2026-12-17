import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// POST /api/member/chat/send
// Body: { toMemberId, content }
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { toMemberId, content } = await req.json()

    if (!toMemberId || !content || !content.trim()) {
      return NextResponse.json({ error: 'Recipient and message content are required' }, { status: 400 })
    }

    if (toMemberId === session.id) {
      return NextResponse.json({ error: 'You cannot send a message to yourself' }, { status: 400 })
    }

    // Verify recipient exists
    const recipient = await db.member.findUnique({ where: { id: toMemberId } })
    if (!recipient) {
      return NextResponse.json({ error: 'Recipient not found' }, { status: 404 })
    }

    const message = await db.chatMessage.create({
      data: {
        fromMemberId: session.id,
        toMemberId,
        content: content.trim().slice(0, 2000), // limit length
      },
    })

    return NextResponse.json({
      message: {
        id: message.id,
        content: message.content,
        fromMe: true,
        read: message.read,
        createdAt: message.createdAt,
      },
    })
  } catch (e) {
    console.error('Send chat error:', e)
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}
