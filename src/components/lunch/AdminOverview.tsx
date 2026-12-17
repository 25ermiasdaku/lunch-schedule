'use client'

import { motion } from 'framer-motion'
import { Users, UserCheck, CalendarDays, Bell, TrendingUp, Circle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  PieChart, Pie, Cell,
} from 'recharts'
import type { AdminStats } from '@/lib/api'

interface AdminOverviewProps {
  stats: AdminStats | null
}

// Solid hex colors per group — single source of truth
const GROUP_COLORS: Record<string, string> = {
  amber: '#f59e0b',
  rose: '#f43f5e',
  emerald: '#10b981',
  violet: '#8b5cf6',
  sky: '#0ea5e9',
  orange: '#f97316',
  teal: '#14b8a6',
  pink: '#ec4899',
}

export function AdminOverview({ stats }: AdminOverviewProps) {
  if (!stats) {
    return <div className="text-center text-muted-foreground py-12">Loading stats...</div>
  }

  const cards = [
    { label: 'Total Members', value: stats.totalMembers, icon: Users, color: 'from-amber-500 to-orange-500', sub: `${stats.activeMembers || 0} active · ${stats.pendingMembers || 0} pending · ${stats.suspendedMembers || 0} suspended` },
    { label: 'Groups', value: stats.totalGroups, icon: UserCheck, color: 'from-emerald-500 to-teal-500', sub: 'Active lunch groups' },
    { label: 'Total Invitations', value: stats.totalInvitations, icon: CalendarDays, color: 'from-violet-500 to-purple-500', sub: `${stats.pendingInvitations} pending` },
    { label: 'Unread Messages', value: stats.unreadMessages, icon: Bell, color: 'from-rose-500 to-pink-500', sub: `${stats.totalMessages} total sent` },
  ]

  const confirmationRate = stats.totalInvitations > 0
    ? Math.round(((stats.confirmedInvitations + stats.completedInvitations) / stats.totalInvitations) * 100)
    : 0

  // Donut chart data — clean, no inline labels (avoids overlap when slices are equal-sized)
  const totalMembers = stats.groupDistribution.reduce((sum, g) => sum + g.count, 0)
  const pieData = stats.groupDistribution.map((g) => ({
    name: g.name,
    value: g.count,
    color: GROUP_COLORS[g.color] || '#f59e0b',
    percentage: totalMembers > 0 ? Math.round((g.count / totalMembers) * 100) : 0,
  }))

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card className="relative overflow-hidden border-border/60 hover:shadow-lg transition-shadow">
              <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${card.color}`} />
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{card.label}</p>
                    <p className="text-3xl font-bold mt-1">{card.value}</p>
                    <p className="text-xs text-muted-foreground mt-1">{card.sub}</p>
                  </div>
                  <div className={`p-2.5 rounded-xl bg-gradient-to-br ${card.color} shadow-md`}>
                    <card.icon className="w-5 h-5 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Confirmation progress + weekly chart */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
        <Card className="lg:col-span-1 border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="w-4 h-4 text-amber-500" />
              Confirmation Rate
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Confirmed</span>
                <span className="font-semibold">{confirmationRate}%</span>
              </div>
              <Progress value={confirmationRate} className="h-2.5" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center pt-2">
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 p-2.5">
                <p className="text-xs text-muted-foreground">Pending</p>
                <p className="text-xl font-bold text-amber-600">{stats.pendingInvitations}</p>
              </div>
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 p-2.5">
                <p className="text-xs text-muted-foreground">Confirmed</p>
                <p className="text-xl font-bold text-emerald-600">{stats.confirmedInvitations}</p>
              </div>
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/30 p-2.5">
                <p className="text-xs text-muted-foreground">Declined</p>
                <p className="text-xl font-bold text-rose-600">{stats.declinedInvitations || 0}</p>
              </div>
              <div className="rounded-lg bg-sky-50 dark:bg-sky-950/30 p-2.5">
                <p className="text-xs text-muted-foreground">Done</p>
                <p className="text-xl font-bold text-sky-600">{stats.completedInvitations}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 border-border/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarDays className="w-4 h-4 text-amber-500" />
              Weekly Invitation Trends (Last 5 Weeks)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {stats.weeklyData.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No weekly data yet</p>
            ) : (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={stats.weeklyData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }} barGap={2} barCategoryGap="25%">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} vertical={false} />
                  <XAxis
                    dataKey="week"
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => {
                      const d = new Date(v)
                      return `${d.getMonth() + 1}/${d.getDate()}`
                    }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }}
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                    labelFormatter={(v) => `Week of ${new Date(v).toDateString()}`}
                  />
                  <Bar dataKey="confirmed" name="Confirmed" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} maxBarSize={48} />
                  <Bar dataKey="pending" name="Pending" stackId="a" fill="#f59e0b" radius={[4, 4, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Group distribution — fixed: donut chart with center total + side legend (no overlapping labels) */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserCheck className="w-4 h-4 text-amber-500" />
            Group Member Distribution
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-6 grid-cols-1 md:grid-cols-2 items-center">
            {/* Donut chart with center total — no per-slice labels to avoid overlap */}
            <div className="relative">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    innerRadius={60}
                    paddingAngle={3}
                    stroke="hsl(var(--card))"
                    strokeWidth={2}
                  >
                    {pieData.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }}
                    formatter={(value: any, name: any) => {
                      const entry = pieData.find((p) => p.name === name)
                      const pct = entry ? entry.percentage : 0
                      return [`${value} member${value !== 1 ? 's' : ''} (${pct}%)`, name]
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Center label overlay */}
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <p className="text-3xl font-bold leading-none">{totalMembers}</p>
                <p className="text-[10px] text-muted-foreground uppercase tracking-wider mt-1">Total</p>
              </div>
            </div>

            {/* Side legend — single, definitive list with both count AND percentage */}
            <div className="space-y-2">
              {pieData.map((g) => (
                <div
                  key={g.name}
                  className="flex items-center justify-between p-3 rounded-lg border border-border/60 bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: g.color }}
                    />
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{g.name}</p>
                      <p className="text-[10px] text-muted-foreground">{g.percentage}% of total</p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="font-mono shrink-0">
                    {g.value} {g.value === 1 ? 'member' : 'members'}
                  </Badge>
                </div>
              ))}
              {pieData.length === 0 && (
                <p className="text-center text-sm text-muted-foreground py-6">No groups configured</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
