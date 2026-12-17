import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// GET /api/admin/chat/messages?withId=xxx
// SUPER admins only — Regular Admins cannot access member chat.
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!isSuperAdmin(session)) {
    return NextResponse.json(
      { error: 'Only Super Admins can chat with members.' },
      { status: 403 }
    )
  }

  const withId = req.nextUrl.searchParams.get('withId')
  if (!withId) return NextResponse.json({ error: 'withId is required' }, { status: 400 })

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

  const other = await db.member.findUnique({
    where: { id: withId },
    include: { group: true },
  })
  if (!other) return NextResponse.json({ error: 'Member not found' }, { status: 404 })

  const messages = await db.chatMessage.findMany({
    where: {
      OR: [
        { fromMemberId: adminMember.id, toMemberId: withId },
        { fromMemberId: withId, toMemberId: adminMember.id },
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: 200,
  })

  // Mark messages from the other member as read
  await db.chatMessage.updateMany({
    where: { fromMemberId: withId, toMemberId: adminMember.id, read: false },
    data: { read: true },
  })

  return NextResponse.json({
    other: {
      id: other.id, name: other.name, username: other.username,
      avatar: other.avatar, group: other.group,
    },
    messages: messages.map((m) => ({
      id: m.id, content: m.content, fromMe: m.fromMemberId === adminMember.id,
      read: m.read, createdAt: m.createdAt,
    })),
  })
}
