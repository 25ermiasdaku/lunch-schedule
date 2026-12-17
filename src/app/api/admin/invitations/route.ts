import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { DayOfWeek } from '@prisma/client'

// GET /api/admin/invitations - list all invitations
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const weekStart = url.searchParams.get('weekStart')

  const where: Record<string, unknown> = {}
  if (weekStart) {
    where.weekStart = new Date(weekStart)
  }

  const invitations = await db.invitation.findMany({
    where,
    include: {
      group: {
        include: {
          members: true,
        },
      },
      confirmations: { include: { member: true } },
      messages: true,
    },
    orderBy: { date: 'asc' },
  })

  return NextResponse.json({ invitations })
}

// POST /api/admin/invitations - create invitations for a week
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { weekStartDate } = await req.json()
    // weekStartDate: 'YYYY-MM-DD' (Monday)

    if (!weekStartDate) {
      return NextResponse.json({ error: 'weekStartDate is required' }, { status: 400 })
    }

    const monday = new Date(weekStartDate)
    monday.setHours(0, 0, 0, 0)

    // Validate it's a Monday (1)
    if (monday.getDay() !== 1) {
      // Adjust to nearest Monday
      const offset = monday.getDay() === 0 ? -6 : 1 - monday.getDay()
      monday.setDate(monday.getDate() + offset)
    }

    const days = [DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY]

    // Get the schedule
    const schedules = await db.scheduleConfig.findMany()
    if (schedules.length === 0) {
      return NextResponse.json({ error: 'No schedule configured. Please set up the weekly schedule first.' }, { status: 400 })
    }

    const created = []
    for (let i = 0; i < days.length; i++) {
      const date = new Date(monday)
      date.setDate(monday.getDate() + i)
      const schedule = schedules.find((s) => s.dayOfWeek === days[i])
      if (!schedule) continue

      // Check if invitation already exists
      const existing = await db.invitation.findUnique({
        where: { groupId_date: { groupId: schedule.groupId, date } },
      })

      if (existing) {
        created.push({ invitation: existing, status: 'exists' })
        continue
      }

      const invitation = await db.invitation.create({
        data: {
          groupId: schedule.groupId,
          dayOfWeek: days[i],
          date,
          weekStart: monday,
          status: 'PENDING',
        },
        include: { group: { include: { members: true } } },
      })

      // Send invitation messages to each member of the group
      const group = invitation.group
      for (const member of group.members) {
        await db.message.create({
          data: {
            memberId: member.id,
            invitationId: invitation.id,
            type: 'INVITATION',
            title: `Lunch Invitation - ${days[i].charAt(0) + days[i].slice(1).toLowerCase()}, ${date.toDateString()}`,
            content: `Hello ${member.name}, you are invited to lunch on ${days[i].charAt(0) + days[i].slice(1).toLowerCase()}, ${date.toDateString()} as part of ${group.name}. Please Confirm or Decline.`,
          },
        })
      }

      created.push({ invitation, status: 'created' })
    }

    return NextResponse.json({ invitations: created })
  } catch (e) {
    console.error('Create invitations error:', e)
    return NextResponse.json({ error: 'Failed to create invitations' }, { status: 500 })
  }
}
