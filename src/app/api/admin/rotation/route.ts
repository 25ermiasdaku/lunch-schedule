import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { buildRotationMatrix, getWeekInCycle, getRotationStartMonday, getGroupForDate, WEEKDAYS, WEEKDAY_LABELS } from '@/lib/rotation'

// GET /api/admin/rotation
// Returns the 5-week rotation matrix starting from the current week.
// Query params:
//   ?weeks=5     — number of weeks to show (default 5)
//   ?startDate=YYYY-MM-DD — override reference date
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const weeksParam = parseInt(url.searchParams.get('weeks') || '5', 10)
  const numWeeks = Math.min(Math.max(weeksParam, 1), 10)
  const startDateParam = url.searchParams.get('startDate')
  const referenceDate = startDateParam ? new Date(startDateParam) : new Date()

  const groups = await db.group.findMany({ orderBy: { createdAt: 'asc' } })

  if (groups.length < 5) {
    return NextResponse.json({
      error: `Need at least 5 groups configured for rotation. Currently have ${groups.length}.`,
      groups: groups.map((g) => ({ id: g.id, name: g.name, color: g.color })),
    }, { status: 400 })
  }

  const currentWeekInCycle = getWeekInCycle(referenceDate)
  const matrix = buildRotationMatrix({
    startWeekInCycle: currentWeekInCycle,
    numWeeks,
    referenceDate,
    groups: groups.map((g) => ({ id: g.id, name: g.name, color: g.color })),
  })

  return NextResponse.json({
    rotationStartMonday: getRotationStartMonday(referenceDate),
    currentWeekInCycle,
    referenceDate,
    groups: groups.map((g, i) => ({ ...g, position: i + 1 })),
    matrix: matrix.map((week) => ({
      weekInCycle: week.weekInCycle,
      weekStart: week.weekStart,
      days: week.days.map((d) => ({
        date: d.date,
        dayOfWeek: d.dayOfWeek,
        dayLabel: d.dayLabel,
        groupIndex: d.groupIndex,
        group: d.group,
      })),
    })),
  })
}
