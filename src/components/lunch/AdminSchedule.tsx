'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays, Send, Loader2, Bell, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import {
  api, type Group, type Invitation,
  getGroupColorClasses, DAY_LABELS, DAY_SHORT, STATUS_LABELS, STATUS_COLORS,
} from '@/lib/api'

interface AdminScheduleProps {
  groups: Group[]
}

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY']

interface ScheduleEntry {
  id: string
  dayOfWeek: string
  groupId: string
  group: Group & { _count?: { members: number } }
}

function getWeekStart(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  const day = d.getDay()
  const offset = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + offset)
  return d
}

function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10)
}

export function AdminSchedule({ groups }: AdminScheduleProps) {
  const [schedule, setSchedule] = useState<ScheduleEntry[]>([])
  const [weekStart, setWeekStart] = useState(getWeekStart(new Date()))
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState<string | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    loadSchedule()
  }, [])

  useEffect(() => {
    loadInvitations()
  }, [weekStart])

  async function loadSchedule() {
    setLoading(true)
    try {
      const data = await api.listSchedule()
      setSchedule(data.schedules)
    } catch (err: any) {
      if (!err.message?.includes('Unauthorized')) {
        toast({ title: 'Failed to load schedule', description: err.message, variant: 'destructive' })
      }
    } finally {
      setLoading(false)
    }
  }

  async function loadInvitations() {
    try {
      const data = await api.listInvitations(formatDate(weekStart))
      setInvitations(data.invitations)
    } catch (err: any) {
      // Silently ignore — session may not be ready yet
    }
  }

  async function handleScheduleChange(dayOfWeek: string, groupId: string) {
    try {
      await api.updateSchedule(dayOfWeek, groupId)
      await loadSchedule()
      toast({ title: 'Schedule updated', description: `${DAY_LABELS[dayOfWeek]} now assigned to selected group.` })
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' })
    }
  }

  async function handleSendInvites(day: string) {
    setSending(day)
    try {
      const date = new Date(weekStart)
      const dayIndex = DAYS.indexOf(day)
      date.setDate(weekStart.getDate() + dayIndex)
      const result = await api.sendDayInvitations({ date: formatDate(date) })
      toast({
        title: 'Invitations sent',
        description: `${result.messagesSent} invitation alert(s) sent to ${result.invitation.group.name}.`,
      })
      await loadInvitations()
    } catch (err: any) {
      toast({ title: 'Send failed', description: err.message, variant: 'destructive' })
    } finally {
      setSending(null)
    }
  }

  async function handleGenerateWeek() {
    try {
      const result = await api.createWeekInvitations(formatDate(weekStart))
      const created = result.invitations.filter((i: any) => i.status === 'created').length
      const existing = result.invitations.filter((i: any) => i.status === 'exists').length
      toast({
        title: 'Week processed',
        description: `${created} new invitation(s) created, ${existing} already existed.`,
      })
      await loadInvitations()
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    }
  }

  function changeWeek(delta: number) {
    const newWeek = new Date(weekStart)
    newWeek.setDate(weekStart.getDate() + delta * 7)
    setWeekStart(newWeek)
  }

  function getInvitationForDay(day: string): Invitation | undefined {
    return invitations.find((inv) => inv.dayOfWeek === day)
  }

  function getScheduleForDay(day: string): ScheduleEntry | undefined {
    return schedule.find((s) => s.dayOfWeek === day)
  }

  const weekEnd = new Date(weekStart)
  weekEnd.setDate(weekStart.getDate() + 4)

  return (
    <div className="space-y-6">
      {/* Weekly schedule configuration */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="w-4 h-4 text-amber-500" />
            Weekly Lunch Schedule
          </CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Assign a group to each weekday. This schedule repeats every week.
          </p>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading schedule...</div>
          ) : (
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
              {DAYS.map((day, i) => {
                const entry = getScheduleForDay(day)
                const group = entry?.group || groups[0]
                const colors = group ? getGroupColorClasses(group.color) : null
                return (
                  <motion.div
                    key={day}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`rounded-xl border-2 ${colors?.border || 'border-border'} overflow-hidden bg-card`}
                  >
                    <div className={`bg-gradient-to-r ${colors?.gradient || 'from-amber-400 to-orange-500'} px-3 py-2`}>
                      <p className="text-sm font-semibold text-white">{DAY_LABELS[day]}</p>
                    </div>
                    <div className="p-3 space-y-2">
                      <Select
                        value={entry?.groupId || ''}
                        onValueChange={(v) => handleScheduleChange(day, v)}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="Select group" />
                        </SelectTrigger>
                        <SelectContent>
                          {groups.map((g) => (
                            <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {entry?.group && (
                        <p className="text-xs text-muted-foreground">
                          {entry.group._count?.members || 0} members
                        </p>
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Week navigator + invitations */}
      <Card className="border-border/60">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="w-4 h-4 text-amber-500" />
              Weekly Invitations
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => changeWeek(-1)}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm font-medium min-w-[180px] text-center">
                {weekStart.toDateString()} — {weekEnd.toDateString()}
              </span>
              <Button variant="outline" size="sm" onClick={() => changeWeek(1)}>
                <ChevronRight className="w-4 h-4" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={handleGenerateWeek}
                className="border-amber-300 text-amber-700 hover:bg-amber-50"
              >
                <CalendarDays className="w-3.5 h-3.5 mr-1" />
                Generate Week
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
            {DAYS.map((day, i) => {
              const entry = getScheduleForDay(day)
              const invitation = getInvitationForDay(day)
              const date = new Date(weekStart)
              date.setDate(weekStart.getDate() + i)
              const group = entry?.group
              const colors = group ? getGroupColorClasses(group.color) : null
              const isToday = new Date().toDateString() === date.toDateString()
              const isPast = date < new Date() && !isToday

              return (
                <div
                  key={day}
                  className={`rounded-xl border-2 ${isToday ? 'border-amber-400 bg-amber-50/30' : 'border-border/60 bg-card'} overflow-hidden`}
                >
                  <div className={`bg-gradient-to-r ${colors?.gradient || 'from-gray-300 to-gray-400'} px-3 py-2`}>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-white">{DAY_SHORT[day]}</p>
                      <p className="text-xs text-white/90">{date.getDate()}</p>
                    </div>
                  </div>
                  <div className="p-3 space-y-2">
                    {group ? (
                      <>
                        <p className="text-xs font-medium truncate">{group.name}</p>
                        {invitation ? (
                          <>
                            <Badge className={`text-[10px] px-1.5 py-0 ${STATUS_COLORS[invitation.status]}`} variant="outline">
                              {STATUS_LABELS[invitation.status]}
                            </Badge>
                            <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-1">
                              <span>
                                {invitation.confirmations?.filter(c => c.status === 'CONFIRMED').length || 0}/{group._count?.members || 0} confirmed
                              </span>
                              {invitation.status === 'CONFIRMED' && (
                                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                              )}
                            </div>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="w-full h-7 text-xs"
                            disabled={!!sending || isPast}
                            onClick={() => handleSendInvites(day)}
                          >
                            {sending === day ? (
                              <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            ) : (
                              <Send className="w-3 h-3 mr-1" />
                            )}
                            Send
                          </Button>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-muted-foreground text-center py-2">No group</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            Tip: Click "Generate Week" to auto-create invitation records for all 5 days of the selected week based on the schedule above. Use "Send" to dispatch alert messages to the assigned group.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
