import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// PUT /api/admin/groups/[id]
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
    const { name, color } = await req.json()

    const existing = await db.group.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 })
    }

    if (name && name !== existing.name) {
      const dup = await db.group.findUnique({ where: { name } })
      if (dup) {
        return NextResponse.json({ error: 'Group name already exists' }, { status: 409 })
      }
    }

    const group = await db.group.update({
      where: { id },
      data: {
        name: name ?? existing.name,
        color: color ?? existing.color,
      },
      include: { _count: { select: { members: true } }, schedules: true },
    })

    return NextResponse.json({ group })
  } catch (e) {
    console.error('Update group error:', e)
    return NextResponse.json({ error: 'Failed to update group' }, { status: 500 })
  }
}

// DELETE /api/admin/groups/[id]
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
    await db.group.delete({ where: { id } })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error('Delete group error:', e)
    return NextResponse.json({ error: 'Failed to delete group' }, { status: 500 })
  }
}
