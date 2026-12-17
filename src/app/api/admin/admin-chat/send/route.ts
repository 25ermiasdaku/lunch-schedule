import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// POST /api/admin/admin-chat/send
//
// Sends an admin-to-admin message.
// Body: { toAdminId, content }
//
// Permission:
//  - SUPER admin can send to any Regular Admin.
//  - Regular ADMIN can send only to SUPER admins.
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { toAdminId, content } = await req.json()
    if (!toAdminId || !content?.trim()) {
      return NextResponse.json({ error: 'Recipient and content are required' }, { status: 400 })
    }

    // Verify recipient exists
    const recipient = await db.admin.findUnique({ where: { id: toAdminId } })
    if (!recipient) {
      return NextResponse.json({ error: 'Recipient admin not found' }, { status: 404 })
    }

    // Permission check: super ↔ regular only
    const isSuper = isSuperAdmin(session)
    if (isSuper && recipient.adminRole !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Super Admins can only message Regular Admins.' },
        { status: 403 }
      )
    }
    if (!isSuper && recipient.adminRole !== 'SUPER') {
      return NextResponse.json(
        { error: 'Regular Admins can only message Super Admins.' },
        { status: 403 }
      )
    }

    const message = await db.adminChatMessage.create({
      data: {
        fromAdminId: session.id,
        toAdminId,
        content: content.trim().slice(0, 2000),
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
  } catch (e: any) {
    console.error('Admin chat send error:', e)
    return NextResponse.json({ error: 'Failed to send message' }, { status: 500 })
  }
}
