import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/admin/groups
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const groups = await db.group.findMany({
    include: {
      _count: { select: { members: true } },
      schedules: true,
    },
    orderBy: { createdAt: 'asc' },
  })

  return NextResponse.json({ groups })
}

// POST /api/admin/groups
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { name, color } = await req.json()
    if (!name) {
      return NextResponse.json({ error: 'Name is required' }, { status: 400 })
    }

    const existing = await db.group.findUnique({ where: { name } })
    if (existing) {
      return NextResponse.json({ error: 'Group name already exists' }, { status: 409 })
    }

    const group = await db.group.create({
      data: { name, color: color || 'amber' },
      include: { _count: { select: { members: true } }, schedules: true },
    })

    return NextResponse.json({ group })
  } catch (e) {
    console.error('Create group error:', e)
    return NextResponse.json({ error: 'Failed to create group' }, { status: 500 })
  }
}
