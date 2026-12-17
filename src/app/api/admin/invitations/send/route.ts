import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { DayOfWeek } from '@prisma/client'

// POST /api/admin/invitations/send - send (or resend) invitation alerts for a specific day
// Body: { date: 'YYYY-MM-DD' }  OR  { dayOfWeek: 'MONDAY' }
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json()
    let { date, dayOfWeek } = body

    let targetDate: Date
    if (date) {
      targetDate = new Date(date)
      targetDate.setHours(0, 0, 0, 0)
      const jsDay = targetDate.getDay()
      const dayMap: Record<number, DayOfWeek> = {
        1: DayOfWeek.MONDAY,
        2: DayOfWeek.TUESDAY,
        3: DayOfWeek.WEDNESDAY,
        4: DayOfWeek.THURSDAY,
        5: DayOfWeek.FRIDAY,
      }
      dayOfWeek = dayMap[jsDay]
      if (!dayOfWeek) {
        return NextResponse.json({ error: 'Lunch is only scheduled Monday-Friday' }, { status: 400 })
      }
    } else if (dayOfWeek) {
      // Find the next occurrence of the given day
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const dayIndex = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'].indexOf(dayOfWeek)
      const diff = (dayIndex - today.getDay() + 7) % 7
      targetDate = new Date(today)
      targetDate.setDate(today.getDate() + diff)
    } else {
      return NextResponse.json({ error: 'Either date or dayOfWeek is required' }, { status: 400 })
    }

    // Get schedule for that day
    const schedule = await db.scheduleConfig.findUnique({
      where: { dayOfWeek: dayOfWeek as DayOfWeek },
      include: { group: { include: { members: true } } },
    })

    if (!schedule) {
      return NextResponse.json({ error: `No schedule configured for ${dayOfWeek}` }, { status: 400 })
    }

    // Find or create the invitation
    let invitation = await db.invitation.findUnique({
      where: { groupId_date: { groupId: schedule.groupId, date: targetDate } },
      include: { group: { include: { members: true } } },
    })

    if (!invitation) {
      // Compute weekStart (Monday)
      const weekStart = new Date(targetDate)
      const offset = targetDate.getDay() === 0 ? -6 : 1 - targetDate.getDay()
      weekStart.setDate(targetDate.getDate() + offset)

      invitation = await db.invitation.create({
        data: {
          groupId: schedule.groupId,
          dayOfWeek: dayOfWeek as DayOfWeek,
          date: targetDate,
          weekStart,
          status: 'PENDING',
        },
        include: { group: { include: { members: true } } },
      })
    }

    // Send alert messages to each member
    const group = invitation.group
    let messagesCreated = 0
    for (const member of group.members) {
      await db.message.create({
        data: {
          memberId: member.id,
          invitationId: invitation.id,
          type: 'INVITATION',
          title: `Lunch Invitation - ${dayOfWeek.charAt(0) + dayOfWeek.slice(1).toLowerCase()}, ${targetDate.toDateString()}`,
          content: `Hello ${member.name}, you are invited to lunch on ${dayOfWeek.charAt(0) + dayOfWeek.slice(1).toLowerCase()}, ${targetDate.toDateString()} as part of ${group.name}. Please Confirm or Decline.`,
        },
      })
      messagesCreated++
    }

    return NextResponse.json({
      ok: true,
      invitation,
      messagesSent: messagesCreated,
    })
  } catch (e) {
    console.error('Send invitation error:', e)
    return NextResponse.json({ error: 'Failed to send invitations' }, { status: 500 })
  }
}
