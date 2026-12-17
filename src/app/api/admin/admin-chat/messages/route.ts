import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// GET /api/admin/admin-chat/messages?withId=xxx
//
// Returns the conversation thread between the current admin and another admin.
// Permission:
//  - SUPER admin can chat with any Regular Admin.
//  - Regular ADMIN can chat only with SUPER admins.
// Messages from the other admin are marked as read on retrieval.
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const withId = req.nextUrl.searchParams.get('withId')
  if (!withId) return NextResponse.json({ error: 'withId is required' }, { status: 400 })

  // Look up the other admin and verify permission
  const other = await db.admin.findUnique({ where: { id: withId } })
  if (!other) return NextResponse.json({ error: 'Admin not found' }, { status: 404 })

  const isSuper = isSuperAdmin(session)
  // Permission: super ↔ regular only. Super cannot chat with another super (manage them instead).
  // Regular can only chat with super.
  if (isSuper && other.adminRole !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Super Admins can only chat with Regular Admins. To manage other Super Admins, use the Admins tab.' },
      { status: 403 }
    )
  }
  if (!isSuper && other.adminRole !== 'SUPER') {
    return NextResponse.json(
      { error: 'Regular Admins can only chat with Super Admins.' },
      { status: 403 }
    )
  }

  // Fetch the conversation
  const messages = await db.adminChatMessage.findMany({
    where: {
      OR: [
        { fromAdminId: session.id, toAdminId: withId },
        { fromAdminId: withId, toAdminId: session.id },
      ],
    },
    orderBy: { createdAt: 'asc' },
    take: 200,
  })

  // Mark messages from the other admin as read
  await db.adminChatMessage.updateMany({
    where: { fromAdminId: withId, toAdminId: session.id, read: false },
    data: { read: true },
  })

  return NextResponse.json({
    other: {
      id: other.id,
      name: other.name || other.username,
      username: other.username,
      email: other.email,
      adminRole: other.adminRole,
      avatar: null,
      group: null, // admins don't belong to a group
    },
    messages: messages.map((m) => ({
      id: m.id,
      content: m.content,
      fromMe: m.fromAdminId === session.id,
      read: m.read,
      createdAt: m.createdAt,
    })),
  })
}
