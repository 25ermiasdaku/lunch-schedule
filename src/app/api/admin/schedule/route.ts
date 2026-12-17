import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { DayOfWeek } from '@prisma/client'

// GET /api/admin/schedule - get the weekly schedule
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const schedules = await db.scheduleConfig.findMany({
    include: { group: { include: { _count: { select: { members: true } } } } },
    orderBy: { dayOfWeek: 'asc' },
  })

  return NextResponse.json({ schedules })
}

// PUT /api/admin/schedule - update the schedule for a specific day
export async function PUT(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { dayOfWeek, groupId } = await req.json()

    if (!Object.values(DayOfWeek).includes(dayOfWeek)) {
      return NextResponse.json({ error: 'Invalid day of week' }, { status: 400 })
    }

    const group = await db.group.findUnique({ where: { id: groupId } })
    if (!group) {
      return NextResponse.json({ error: 'Group not found' }, { status: 404 })
    }

    const existing = await db.scheduleConfig.findUnique({
      where: { dayOfWeek },
    })

    let schedule
    if (existing) {
      schedule = await db.scheduleConfig.update({
        where: { dayOfWeek },
        data: { groupId },
        include: { group: { include: { _count: { select: { members: true } } } } },
      })
    } else {
      schedule = await db.scheduleConfig.create({
        data: { dayOfWeek, groupId },
        include: { group: { include: { _count: { select: { members: true } } } } },
      })
    }

    return NextResponse.json({ schedule })
  } catch (e) {
    console.error('Update schedule error:', e)
    return NextResponse.json({ error: 'Failed to update schedule' }, { status: 500 })
  }
}
