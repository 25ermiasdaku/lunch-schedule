// 5-week rotation algorithm for Lunch Schedule For Viditure Teams
//
// 5 groups (G1..G5) rotate through Mon-Fri over a 5-week cycle:
//   Week 1: G1, G2, G3, G4, G5  (Mon..Fri)
//   Week 2: G5, G1, G2, G3, G4
//   Week 3: G4, G5, G1, G2, G3
//   Week 4: G3, G4, G5, G1, G2
//   Week 5: G2, G3, G4, G5, G1
//   Week 6 = Week 1 (cycle repeats)
//
// Formula (1-indexed day d=1..5, 1-indexed week w=1..5):
//   groupIndex = ((d - w + 25) % 5) + 1
//
// The "current week number" is computed relative to a reference Monday
// (week 1 start), configurable via ROTATION_START_WEEK1 env var (ISO date).
// Default: first Monday of the current month.

import { DayOfWeek } from '@prisma/client'

export const WEEKDAYS: DayOfWeek[] = [
  DayOfWeek.MONDAY,
  DayOfWeek.TUESDAY,
  DayOfWeek.WEDNESDAY,
  DayOfWeek.THURSDAY,
  DayOfWeek.FRIDAY,
]

export const WEEKDAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
}

/**
 * Get the Monday that begins week 1 of the rotation cycle.
 * Reads ROTATION_START_WEEK1 env var (ISO date string).
 * Defaults to the first Monday of the current month.
 */
export function getRotationStartMonday(referenceDate: Date = new Date()): Date {
  const envVal = process.env.ROTATION_START_WEEK1
  if (envVal) {
    const d = new Date(envVal)
    if (!isNaN(d.getTime())) {
      d.setHours(0, 0, 0, 0)
      // Snap to Monday
      const day = d.getDay()
      const offset = day === 0 ? -6 : 1 - day
      d.setDate(d.getDate() + offset)
      return d
    }
  }
  // Default: first Monday of current month
  const d = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const offset = day === 0 ? -6 : 1 - day
  if (offset < 0) {
    // First day of month is Monday (offset=0) — keep it
  } else if (offset > 0) {
    // First day of month is after Monday — go forward to first Monday
    // (offset would be negative for going back, so flip)
  }
  // Actually simpler: find first Monday on or after day 1
  const firstDay = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1)
  firstDay.setHours(0, 0, 0, 0)
  const firstDayWeekday = firstDay.getDay() // 0=Sun, 1=Mon, ...
  const daysToAdd = firstDayWeekday === 0 ? 1 : (8 - firstDayWeekday) % 7
  // If today is Monday, daysToAdd=0; if Sunday, daysToAdd=1; if Tuesday, daysToAdd=6→ but we want next Monday so 6 days
  // Actually: if firstDayWeekday is 1 (Mon), daysToAdd=0; if 2 (Tue), 6 days to next Monday; etc.
  // (8 - firstDayWeekday) % 7 gives: Mon(1)=7%7=0, Tue(2)=6, Wed(3)=5, Thu(4)=4, Fri(5)=3, Sat(6)=2, Sun(0)=1
  // For Sunday (0): (8-0)%7 = 8%7 = 1 ✓
  const result = new Date(firstDay)
  result.setDate(firstDay.getDate() + ((8 - firstDayWeekday) % 7))
  return result
}

/**
 * Returns the Monday of the week containing the given date.
 */
export function getWeekStart(date: Date = new Date()): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const offset = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + offset)
  return d
}

/**
 * Compute the 1-indexed week-in-cycle (1..5) for the given date.
 * Week 1 starts on getRotationStartMonday().
 */
export function getWeekInCycle(date: Date = new Date(), referenceDate: Date = new Date()): number {
  const startMonday = getRotationStartMonday(referenceDate)
  const targetMonday = getWeekStart(date)
  const diffMs = targetMonday.getTime() - startMonday.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
  const diffWeeks = Math.floor(diffDays / 7)
  // Handle negative weeks (before the cycle start)
  const weekNumber = diffWeeks + 1
  if (weekNumber <= 0) {
    // Before cycle start — wrap backwards
    return ((weekNumber - 1) % 5 + 5) % 5 + 1
  }
  return ((weekNumber - 1) % 5) + 1
}

/**
 * Get the 1-indexed group number (1..5) assigned to a given day/week.
 * dayOfWeek: 1=Mon, 5=Fri (1-indexed).
 * weekInCycle: 1..5
 */
export function getGroupIndexForDay(dayOfWeek: number, weekInCycle: number): number {
  // groupIndex = ((d - w + 25) % 5) + 1
  return ((dayOfWeek - weekInCycle + 25) % 5) + 1
}

/**
 * For a given date, return the 1-indexed group number scheduled.
 * Returns null if the date is a weekend.
 */
export function getGroupForDate(date: Date, referenceDate: Date = new Date()): { groupIndex: number; weekInCycle: number; dayOfWeek: DayOfWeek } | null {
  const jsDay = date.getDay() // 0=Sun, 1=Mon, ..., 6=Sat
  if (jsDay === 0 || jsDay === 6) return null
  const dayOfWeek1 = jsDay // 1=Mon, ..., 5=Fri
  const weekInCycle = getWeekInCycle(date, referenceDate)
  const groupIndex = getGroupIndexForDay(dayOfWeek1, weekInCycle)
  return {
    groupIndex,
    weekInCycle,
    dayOfWeek: WEEKDAYS[dayOfWeek1 - 1],
  }
}

/**
 * Build the full 5-week rotation matrix for display.
 * Returns an array of 5 weeks, each with 5 day-entries (Mon..Fri).
 * Each entry: { date, dayOfWeek, groupIndex }
 * `startWeek` = which week-in-cycle to start displaying from (1..5).
 */
export function buildRotationMatrix(opts: {
  startWeekInCycle?: number
  numWeeks?: number
  referenceDate?: Date
  groups: { id: string; name: string; color: string }[]
}): Array<{
  weekInCycle: number
  weekStart: Date
  days: Array<{ date: Date; dayOfWeek: DayOfWeek; dayLabel: string; groupIndex: number; group: { id: string; name: string; color: string } | null }>
}> {
  const { startWeekInCycle = 1, numWeeks = 5, referenceDate = new Date(), groups } = opts
  const currentWeekStart = getWeekStart(referenceDate)
  const result = []

  for (let w = 0; w < numWeeks; w++) {
    const weekInCycle = ((startWeekInCycle - 1 + w) % 5) + 1
    const weekStart = new Date(currentWeekStart)
    weekStart.setDate(currentWeekStart.getDate() + w * 7)
    weekStart.setHours(0, 0, 0, 0)

    const days = []
    for (let d = 1; d <= 5; d++) {
      const date = new Date(weekStart)
      date.setDate(weekStart.getDate() + (d - 1))
      const groupIndex = getGroupIndexForDay(d, weekInCycle)
      const group = groups[groupIndex - 1] || null
      days.push({
        date,
        dayOfWeek: WEEKDAYS[d - 1],
        dayLabel: WEEKDAY_LABELS[WEEKDAYS[d - 1]],
        groupIndex,
        group,
      })
    }
    result.push({ weekInCycle, weekStart, days })
  }
  return result
}

/**
 * Generate a unique username from a member's name.
 * Format: firstname.lastname, firstname.lastname2, firstname.lastname3, etc.
 */
export function generateUsername(name: string, existingUsernames: string[]): string {
  const parts = name.toLowerCase().trim().split(/\s+/)
  const first = parts[0] ? parts[0].replace(/[^a-z0-9]/g, '') : 'user'
  const last = parts[1] ? parts[1].replace(/[^a-z0-9]/g, '') : ''
  const base = last ? `${first}.${last}` : first
  let candidate = base
  let counter = 2
  const existingSet = new Set(existingUsernames.map(u => u.toLowerCase()))
  while (existingSet.has(candidate.toLowerCase())) {
    candidate = `${base}${counter}`
    counter++
  }
  return candidate
}
