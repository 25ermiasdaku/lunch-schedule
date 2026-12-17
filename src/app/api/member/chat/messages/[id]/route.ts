import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// PUT /api/member/chat/messages/[id] — edit a message
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params
    const { content } = await req.json()

    if (!content?.trim()) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    }

    // Find the message
    const message = await db.chatMessage.findUnique({ where: { id } })
    if (!message) return NextResponse.json({ error: 'Message not found' }, { status: 404 })

    // Check ownership — either the member who sent it, or admin via shadow member
    let canEdit = false
    if (session.role === 'member' && message.fromMemberId === session.id) {
      canEdit = true
    } else if (session.role === 'admin') {
      const adminMember = await db.member.findFirst({ where: { username: `admin:${session.id}` } })
      if (adminMember && message.fromMemberId === adminMember.id) canEdit = true
    }

    if (!canEdit) {
      return NextResponse.json({ error: 'You can only edit your own messages' }, { status: 403 })
    }

    const updated = await db.chatMessage.update({
      where: { id },
      data: { content: content.trim().slice(0, 2000) },
    })

    return NextResponse.json({
      message: {
        id: updated.id, content: updated.content,
        fromMe: true, read: updated.read, createdAt: updated.createdAt,
      },
    })
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to edit message' }, { status: 500 })
  }
}

// DELETE /api/member/chat/messages/[id] — delete a message
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const { id } = await params

    const message = await db.chatMessage.findUnique({ where: { id } })
    if (!message) return NextResponse.json({ error: 'Message not found' }, { status: 404 })

    // Check ownership
    let canDelete = false
    if (session.role === 'member' && message.fromMemberId === session.id) {
      canDelete = true
    } else if (session.role === 'admin') {
      const adminMember = await db.member.findFirst({ where: { username: `admin:${session.id}` } })
      if (adminMember && message.fromMemberId === adminMember.id) canDelete = true
    }

    if (!canDelete) {
      return NextResponse.json({ error: 'You can only delete your own messages' }, { status: 403 })
    }

    await db.chatMessage.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e: any) {
    return NextResponse.json({ error: 'Failed to delete message' }, { status: 500 })
  }
}
