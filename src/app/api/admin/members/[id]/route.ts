import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// PUT /api/admin/members/[id] - update member (admin can change status, group, etc.)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const body = await req.json()
    const { name, username, email, phone, groupId, status } = body

    const existing = await db.member.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Member not found' }, { status: 404 })
    }

    if (username && username !== existing.username) {
      const dup = await db.member.findUnique({ where: { username } })
      if (dup) {
        return NextResponse.json({ error: 'Username already exists' }, { status: 409 })
      }
    }

    const updates: any = {
      name: name ?? existing.name,
      username: username ?? existing.username,
      email: email ?? existing.email,
      phone: phone ?? existing.phone,
      groupId: groupId === '' ? null : (groupId ?? existing.groupId),
    }

    // Admin can change member status
    if (status) {
      if (!['APPROVED', 'PENDING', 'SUSPENDED', 'REJECTED'].includes(status)) {
        return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
      }
      updates.status = status
    }

    const member = await db.member.update({
      where: { id },
      data: updates,
      include: { group: true },
    })

    return NextResponse.json({
      member: {
        id: member.id,
        name: member.name,
        username: member.username,
        email: member.email,
        phone: member.phone,
        avatar: member.avatar,
        status: member.status,
        approvedAt: member.approvedAt,
        approvedById: member.approvedById,
        rejectionReason: member.rejectionReason,
        groupId: member.groupId,
        group: member.group,
        createdAt: member.createdAt,
        updatedAt: member.updatedAt,
      },
    })
  } catch (e) {
    console.error('Update member error:', e)
    return NextResponse.json({ error: 'Failed to update member' }, { status: 500 })
  }
}

// DELETE /api/admin/members/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    await db.member.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Delete member error:', e)
    return NextResponse.json({ error: 'Failed to delete member' }, { status: 500 })
  }
}
