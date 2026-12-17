import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// POST /api/admin/chat/send
// SUPER admins only — Regular Admins cannot send messages to members.
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can send messages to members.' },
      { status: 403 }
    )
  }

  try {
    const { toMemberId, content } = await req.json()
    if (!toMemberId || !content?.trim()) {
      return NextResponse.json({ error: 'Recipient and content required' }, { status: 400 })
    }

    // Get admin's shadow member record
    let adminMember = await db.member.findFirst({ where: { username: `admin:${session.id}` } })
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

    const message = await db.chatMessage.create({
      data: {
        fromMemberId: adminMember.id,
        toMemberId,
        content: content.trim().slice(0, 2000),
      },
    })

    return NextResponse.json({
      message: {
        id: message.id, content: message.content, fromMe: true,
        read: message.read, createdAt: message.createdAt,
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}
