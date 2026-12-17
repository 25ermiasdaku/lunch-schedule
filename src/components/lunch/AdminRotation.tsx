'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays, RefreshCw, Loader2, Send, ChevronLeft, ChevronRight, Info } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { api, type Group, getGroupColorClasses, STATUS_COLORS, STATUS_LABELS } from '@/lib/api'

interface AdminRotationProps {
  groups: Group[]
  onRefresh: () => void
}

interface RotationDay {
  date: string
  dayOfWeek: string
  dayLabel: string
  groupIndex: number
  group: { id: string; name: string; color: string } | null
}

interface RotationWeek {
  weekInCycle: number
  weekStart: string
  days: RotationDay[]
}

export function AdminRotation({ groups, onRefresh }: AdminRotationProps) {
  const [matrix, setMatrix] = useState<RotationWeek[]>([])
  const [currentWeekInCycle, setCurrentWeekInCycle] = useState(1)
  const [rotationStartMonday, setRotationStartMonday] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState<string | null>(null)
  const [generatingWeek, setGeneratingWeek] = useState<string | null>(null)
  const [weekOffset, setWeekOffset] = useState(0)
  const [weekInvitations, setWeekInvitations] = useState<Record<string, any[]>>({})
  const { toast } = useToast()

  const loadRotation = useCallback(async () => {
    try {
      const data = await api.getRotation(5)
      setMatrix(data.matrix)
      setCurrentWeekInCycle(data.currentWeekInCycle)
      setRotationStartMonday(data.rotationStartMonday)
    } catch (err: any) {
      toast({ title: 'Failed to load rotation', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  const loadInvitations = useCallback(async (weekStart: string) => {
    try {
      const data = await api.listInvitations(weekStart)
      setWeekInvitations((prev) => ({ ...prev, [weekStart]: data.invitations }))
    } catch (err) {
      // silent
    }
  }, [])

  useEffect(() => {
    loadRotation()
  }, [loadRotation])

  useEffect(() => {
    if (matrix.length > 0) {
      matrix.forEach((w) => loadInvitations(w.weekStart.slice(0, 10)))
    }
  }, [matrix, loadInvitations])

  async function handleSendInvites(weekStart: string, day: string, date: string) {
    setSending(`${weekStart}-${day}`)
    try {
      const result = await api.sendDayInvitations({ date })
      toast({
        title: 'Invitations sent',
        description: `${result.messagesSent} invitation alert(s) sent to ${result.invitation.group.name}.`,
      })
      await loadInvitations(weekStart.slice(0, 10))
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Send failed', description: err.message, variant: 'destructive' })
    } finally {
      setSending(null)
    }
  }

  async function handleGenerateWeek(weekStart: string) {
    setGeneratingWeek(weekStart)
    try {
      const result = await api.createWeekInvitations(weekStart)
      toast({
        title: 'Week processed',
        description: result.message,
      })
      await loadInvitations(weekStart.slice(0, 10))
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    } finally {
      setGeneratingWeek(null)
    }
  }

  if (loading) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Loader2 className="w-6 h-6 animate-spin mx-auto" />
        <p className="text-sm mt-2">Loading rotation schedule...</p>
      </div>
    )
  }

  if (groups.length < 5) {
    return (
      <Card className="border-dashed border-amber-300 bg-amber-50/30 dark:bg-amber-950/10">
        <CardContent className="py-8 text-center">
          <Info className="w-10 h-10 mx-auto mb-2 text-amber-500" />
          <p className="text-sm font-medium">Need 5 groups for the rotation</p>
          <p className="text-xs text-muted-foreground mt-1">
            You currently have {groups.length} group{groups.length !== 1 ? 's' : ''}. Create at least {5 - groups.length} more in the Groups tab to enable the 5-week rotation.
          </p>
        </CardContent>
      </Card>
    )
  }

  const visibleWeeks = matrix.slice(weekOffset, weekOffset + 1)

  return (
    <div className="space-y-6">
      {/* Rotation explanation */}
      <Card className="border-border/60 bg-muted/30">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-950/30">
              <Info className="w-4 h-4 text-amber-600" />
            </div>
            <div className="text-sm">
              <p className="font-medium">5-Week Rotation Cycle</p>
              <p className="text-xs text-muted-foreground mt-1">
                Groups rotate through Mon-Fri over a 5-week cycle. Week 1: G1,G2,G3,G4,G5 → Week 2: G5,G1,G2,G3,G4 → Week 3: G4,G5,G1,G2,G3 → Week 4: G3,G4,G5,G1,G2 → Week 5: G2,G3,G4,G5,G1 → repeats.
                {rotationStartMonday && (
                  <span className="block mt-1">Cycle start (Week 1 Monday): {new Date(rotationStartMonday).toDateString()}</span>
                )}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Week navigator */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setWeekOffset(Math.max(0, weekOffset - 1))}
          disabled={weekOffset === 0}
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Previous Week
        </Button>
        <div className="text-center">
          <p className="font-semibold">
            Week {visibleWeeks[0]?.weekInCycle} of 5
            {visibleWeeks[0]?.weekInCycle === currentWeekInCycle && (
              <Badge className="ml-2 bg-amber-500 text-white">Current</Badge>
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {visibleWeeks[0] && `${new Date(visibleWeeks[0].weekStart).toDateString()}`}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setWeekOffset(Math.min(matrix.length - 1, weekOffset + 1))}
          disabled={weekOffset >= matrix.length - 1}
        >
          Next Week
          <ChevronRight className="w-4 h-4 ml-1" />
        </Button>
      </div>

      {/* Week grid */}
      {visibleWeeks.map((week) => {
        const weekStartStr = week.weekStart.slice(0, 10)
        const invitations = weekInvitations[weekStartStr] || []
        return (
          <motion.div
            key={week.weekStart}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Card className="border-border/60">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarDays className="w-4 h-4 text-amber-500" />
                    Week {week.weekInCycle} Schedule
                  </CardTitle>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleGenerateWeek(weekStartStr)}
                    disabled={!!generatingWeek}
                    className="border-amber-300 text-amber-700 hover:bg-amber-50"
                  >
                    {generatingWeek === weekStartStr ? (
                      <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 mr-1" />
                    )}
                    Generate Week Invitations
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
                  {week.days.map((d, i) => {
                    const colors = d.group ? getGroupColorClasses(d.group.color) : null
                    const date = new Date(d.date)
                    const today = new Date()
                    today.setHours(0, 0, 0, 0)
                    const isToday = date.toDateString() === today.toDateString()
                    const isPast = date < today && !isToday
                    const invitation = invitations.find((inv: any) => inv.dayOfWeek === d.dayOfWeek)
                    return (
                      <div
                        key={d.dayOfWeek}
                        className={`rounded-xl border-2 ${isToday ? 'border-amber-400 bg-amber-50/30' : 'border-border/60 bg-card'} overflow-hidden`}
                      >
                        <div className={`bg-gradient-to-r ${colors?.gradient || 'from-gray-300 to-gray-400'} px-3 py-2`}>
                          <div className="flex items-center justify-between">
                            <p className="text-sm font-semibold text-white">{d.dayLabel.slice(0, 3)}</p>
                            <p className="text-xs text-white/90">{date.getDate()}/{date.getMonth() + 1}</p>
                          </div>
                        </div>
                        <div className="p-3 space-y-2">
                          {d.group && (
                            <>
                              <p className="text-xs font-medium truncate">{d.group.name}</p>
                              <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground">
                                Group #{d.groupIndex}
                              </Badge>
                              {invitation ? (
                                <>
                                  <Badge className={`text-[10px] px-1.5 py-0 ${STATUS_COLORS[invitation.status] || 'bg-muted'}`} variant="outline">
                                    {STATUS_LABELS[invitation.status] || invitation.status}
                                  </Badge>
                                  <div className="text-[10px] text-muted-foreground pt-1">
                                    {invitation.confirmations?.filter((c: any) => c.status === 'CONFIRMED').length || 0}/{d.group ? '2' : 0} confirmed
                                  </div>
                                </>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="w-full h-7 text-xs"
                                  disabled={!!sending || isPast}
                                  onClick={() => handleSendInvites(weekStartStr, d.dayOfWeek, d.date.slice(0, 10))}
                                >
                                  {sending === `${weekStartStr}-${d.dayOfWeek}` ? (
                                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                  ) : (
                                    <Send className="w-3 h-3 mr-1" />
                                  )}
                                  Send
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
                <p className="text-xs text-muted-foreground mt-3">
                  Tip: Click "Generate Week Invitations" to auto-create invitation records for all 5 days based on the rotation. Use "Send" to dispatch alert messages to the assigned group for that day.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        )
      })}
    </div>
  )
}
