'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  UtensilsCrossed, LayoutDashboard, Users, Users2, CalendarDays, LogOut, RefreshCw,
  MessageSquare, CreditCard, ShieldCheck, Hourglass, Crown, FileText,
  Menu, X, User, ChevronRight,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetClose,
} from '@/components/ui/sheet'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'
import {
  api, type Member, type Group, type AdminStats, type AdminRole,
} from '@/lib/api'
import { AdminOverview } from './AdminOverview'
import { AdminMembers } from './AdminMembers'
import { AdminGroups } from './AdminGroups'
import { AdminSchedule } from './AdminSchedule'
import { AdminChat } from './AdminChat'
import { AdminAdminChat } from './AdminAdminChat'
import { AdminReports } from './AdminReports'
import { AdminPayments } from './AdminPayments'
import { AdminAccount } from './AdminAccount'
import { AdminPending } from './AdminPending'
import { AdminAdmins } from './AdminAdmins'

interface AdminDashboardProps {
  onLogout: () => void
}

interface NavItem {
  value: string
  label: string
  icon: any
  badge?: number
  badgeVariant?: 'default' | 'secondary' | 'pulse'
  superOnly?: boolean
  section: 'main' | 'communication' | 'management' | 'system'
}

export function AdminDashboard({ onLogout }: AdminDashboardProps) {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [members, setMembers] = useState<Member[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [currentAdminId, setCurrentAdminId] = useState('')
  const [currentAdminRole, setCurrentAdminRole] = useState<AdminRole>('ADMIN')
  const [currentAdminName, setCurrentAdminName] = useState<string>('')
  const [adminsCount, setAdminsCount] = useState(0)
  const [tab, setTab] = useState('overview')
  const [refreshing, setRefreshing] = useState(false)
  const [showAccount, setShowAccount] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const { toast } = useToast()

  const loadAll = useCallback(async (showToast = false) => {
    if (showToast) setRefreshing(true)
    try {
      const [statsData, membersData, groupsData, meData, adminsData] = await Promise.all([
        api.getStats().catch(() => null),
        api.listMembers().catch(() => ({ members: [] as Member[] })),
        api.listGroups().catch(() => ({ groups: [] as Group[] })),
        api.me().catch(() => ({ user: null })),
        api.listAdmins().catch(() => ({ admins: [], canManage: false, currentRole: 'ADMIN' as const })),
      ])
      setStats(statsData)
      setMembers(membersData?.members ?? [])
      setGroups(groupsData?.groups ?? [])
      if (meData?.user?.id) {
        setCurrentAdminId(meData.user.id)
        setCurrentAdminName(meData.user.name || meData.user.username)
        setCurrentAdminRole((meData.user as any).adminRole === 'SUPER' ? 'SUPER' : 'ADMIN')
      }
      setAdminsCount(adminsData?.admins?.length || 0)
      if (showToast) toast({ title: 'Refreshed', description: 'Data is up to date.' })
    } catch (err: any) {
      toast({ title: 'Failed to load data', description: err.message, variant: 'destructive' })
    } finally {
      if (showToast) setRefreshing(false)
    }
  }, [toast])

  useEffect(() => {
    loadAll(false)
  }, [loadAll])

  async function refreshAll() {
    await loadAll(true)
  }

  async function handleLogout() {
    try {
      await api.logout()
    } catch (e) {
      // ignore
    }
    onLogout()
  }

  // Derived: count of pending members for the Pending tab badge
  const pendingCount = (members || []).filter((m) => (m as any).status === 'PENDING').length
  // Derived: is the current admin a SUPER admin?
  const isSuper = currentAdminRole === 'SUPER'

  // Safety: if the active tab is restricted to SUPER admins, reset to overview
  useEffect(() => {
    if (!isSuper && tab === 'chat') {
      setTab('overview')
    }
  }, [isSuper, tab])

  // Build nav items, filtered by role
  const allNavItems: NavItem[] = [
    { value: 'overview', label: 'Overview', icon: LayoutDashboard, section: 'main' },
    {
      value: 'pending', label: 'Pending', icon: Hourglass, section: 'main',
      badge: pendingCount || undefined, badgeVariant: 'pulse',
    },
    {
      value: 'members', label: 'Members', icon: Users, section: 'management',
      badge: members.length || undefined, badgeVariant: 'secondary',
    },
    {
      value: 'groups', label: 'Groups', icon: Users2, section: 'management',
      badge: groups.length || undefined, badgeVariant: 'secondary',
    },
    { value: 'schedule', label: 'Schedule', icon: CalendarDays, section: 'management' },
    // Member Chat — Super Admins only
    { value: 'chat', label: 'Member Chat', icon: MessageSquare, superOnly: true, section: 'communication' },
    // Admin Chat — both Super and Regular Admins
    { value: 'admin-chat', label: 'Admin Chat', icon: ShieldCheck, section: 'communication' },
    // Reports
    { value: 'reports', label: 'Reports', icon: FileText, section: 'communication' },
    { value: 'payments', label: 'Payments', icon: CreditCard, section: 'system' },
    { value: 'admins', label: 'Admins', icon: isSuper ? Crown : ShieldCheck, section: 'system', badge: adminsCount || undefined, badgeVariant: 'secondary' },
  ]
  const navItems = allNavItems.filter(item => !item.superOnly || isSuper)

  // Group nav items by section for sidebar display
  const sectionLabels: Record<NavItem['section'], string> = {
    main: 'Dashboard',
    communication: 'Communication',
    management: 'Management',
    system: 'System',
  }
  const groupedNav = (['main', 'communication', 'management', 'system'] as const).map(section => ({
    section,
    label: sectionLabels[section],
    items: navItems.filter(item => item.section === section),
  })).filter(g => g.items.length > 0)

  // Find current page metadata for the top bar
  const currentItem = navItems.find(i => i.value === tab) || navItems[0]

  function renderNavItem(item: NavItem) {
    const isActive = tab === item.value
    const Icon = item.icon
    return (
      <button
        key={item.value}
        onClick={() => {
          setTab(item.value)
          setMobileNavOpen(false) // close mobile nav when item selected
        }}
        className={cn(
          'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all group relative',
          isActive
            ? (isSuper
                ? 'bg-gradient-to-r from-amber-500/15 to-orange-500/10 text-amber-700 dark:text-amber-300 font-medium ring-1 ring-amber-300/60'
                : 'bg-gradient-to-r from-violet-500/15 to-purple-500/10 text-violet-700 dark:text-violet-300 font-medium ring-1 ring-violet-300/60')
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
        )}
      >
        {/* Active indicator bar on the left */}
        {isActive && (
          <span
            className={cn(
              'absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 rounded-r-full',
              isSuper ? 'bg-gradient-to-b from-amber-500 to-orange-500' : 'bg-gradient-to-b from-violet-500 to-purple-500'
            )}
          />
        )}
        <Icon className={cn(
          'w-4 h-4 shrink-0',
          isActive
            ? (isSuper ? 'text-amber-600 dark:text-amber-400' : 'text-violet-600 dark:text-violet-400')
            : 'text-muted-foreground group-hover:text-foreground'
        )} />
        <span className="flex-1 text-left truncate">{item.label}</span>
        {item.badge && item.badgeVariant === 'pulse' && (
          <Badge className="text-[10px] px-1.5 py-0 bg-amber-500 text-white border-0 animate-pulse">
            {item.badge}
          </Badge>
        )}
        {item.badge && item.badgeVariant === 'secondary' && (
          <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
            {item.badge}
          </Badge>
        )}
      </button>
    )
  }

  function renderSidebar() {
    return (
      <div className="flex flex-col h-full bg-card/80 backdrop-blur-md">
        {/* Logo / Brand */}
        <div className="p-5 border-b border-border/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 shadow-md shadow-orange-500/30">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold leading-tight truncate">Lunch Schedule</h1>
              <p className="text-[11px] text-muted-foreground leading-tight truncate">Viditure Teams</p>
            </div>
          </div>
        </div>

        {/* Role badge */}
        <div className="px-4 py-3 border-b border-border/60">
          {isSuper ? (
            <div className="rounded-lg bg-gradient-to-r from-amber-500/10 to-orange-500/10 border border-amber-300/60 p-2.5 flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-300 truncate">Super Admin</p>
                <p className="text-[10px] text-muted-foreground truncate">{currentAdminName || 'Administrator'}</p>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-gradient-to-r from-violet-500/10 to-purple-500/10 border border-violet-300/60 p-2.5 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-violet-700 dark:text-violet-300 truncate">Regular Admin</p>
                <p className="text-[10px] text-muted-foreground truncate">{currentAdminName || 'Administrator'}</p>
              </div>
            </div>
          )}
        </div>

        {/* Nav items — scrollable */}
        <nav className="flex-1 overflow-y-auto scrollbar-custom p-3 space-y-4 min-h-0">
          {groupedNav.map(group => (
            <div key={group.section} className="space-y-1">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-3 py-1">
                {group.label}
              </p>
              {group.items.map(renderNavItem)}
            </div>
          ))}
        </nav>

        {/* Footer actions */}
        <div className="p-3 border-t border-border/60 space-y-1">
          <button
            onClick={refreshAll}
            disabled={refreshing}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all disabled:opacity-50"
          >
            <RefreshCw className={cn('w-4 h-4 shrink-0', refreshing && 'animate-spin')} />
            <span className="flex-1 text-left">Refresh Data</span>
          </button>
          <button
            onClick={() => setShowAccount(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all"
          >
            <User className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left">My Account</span>
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-all"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left">Logout</span>
          </button>
        </div>
      </div>
    )
  }

  function renderContent() {
    return (
      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === 'overview' && <AdminOverview stats={stats} />}
        {tab === 'pending' && <AdminPending groups={groups} onRefresh={() => loadAll(false)} />}
        {tab === 'members' && <AdminMembers members={members} groups={groups} onRefresh={() => loadAll(false)} isSuperAdmin={isSuper} />}
        {tab === 'groups' && <AdminGroups groups={groups} onRefresh={() => loadAll(false)} />}
        {tab === 'schedule' && <AdminSchedule groups={groups} />}
        {isSuper && tab === 'chat' && <AdminChat adminId={currentAdminId} />}
        {tab === 'admin-chat' && <AdminAdminChat myRole={currentAdminRole} />}
        {tab === 'reports' && <AdminReports myRole={currentAdminRole} />}
        {tab === 'payments' && <AdminPayments />}
        {tab === 'admins' && <AdminAdmins currentAdminId={currentAdminId} onRefresh={() => loadAll(false)} />}
      </motion.div>
    )
  }

  return (
    <div className="min-h-screen bg-lunch-gradient flex">
      {/* Desktop sidebar — fixed width on md+ */}
      <aside className="hidden md:flex md:w-64 lg:w-72 shrink-0 border-r border-border/60 sticky top-0 h-screen">
        {renderSidebar()}
      </aside>

      {/* Mobile sidebar — Sheet that slides in from left */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
          </SheetHeader>
          {/* Close button overlay */}
          <SheetClose className="absolute right-3 top-3 z-10 rounded-md p-1 opacity-70 hover:opacity-100 transition-opacity">
            <X className="w-4 h-4" />
          </SheetClose>
          <div className="h-full">{renderSidebar()}</div>
        </SheetContent>
      </Sheet>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-border/60 bg-card/80 backdrop-blur-md">
          <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Mobile menu button */}
              <Button
                variant="ghost"
                size="sm"
                className="md:hidden h-9 w-9 p-0"
                onClick={() => setMobileNavOpen(true)}
              >
                <Menu className="w-5 h-5" />
              </Button>
              {/* Current page title + breadcrumb-style icon */}
              <div className="flex items-center gap-2 min-w-0">
                <div className={cn(
                  'p-1.5 rounded-lg shrink-0',
                  isSuper
                    ? 'bg-gradient-to-br from-amber-500/15 to-orange-500/10 text-amber-600'
                    : 'bg-gradient-to-br from-violet-500/15 to-purple-500/10 text-violet-600'
                )}>
                  <currentItem.icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-semibold leading-tight truncate">{currentItem.label}</h2>
                  <p className="text-[11px] text-muted-foreground leading-tight truncate hidden sm:block">
                    {isSuper ? 'Super Admin Dashboard' : 'Regular Admin Dashboard'} · Viditure Teams
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Refresh icon button */}
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-9 p-0"
                onClick={refreshAll}
                disabled={refreshing}
                title="Refresh"
              >
                <RefreshCw className={cn('w-4 h-4', refreshing && 'animate-spin')} />
              </Button>

              {/* Account avatar */}
              <button
                onClick={() => setShowAccount(true)}
                className={cn(
                  'w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold cursor-pointer ring-2 ring-border hover:ring-2 transition-all shrink-0',
                  isSuper
                    ? 'bg-gradient-to-br from-amber-500 to-orange-500 hover:ring-amber-400'
                    : 'bg-gradient-to-br from-violet-500 to-purple-500 hover:ring-violet-400'
                )}
                title="My Account"
              >
                {isSuper ? <Crown className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          {renderContent()}
        </main>

        {/* Footer hint for mobile users */}
        <div className="md:hidden px-4 py-3 border-t border-border/60 bg-card/50 text-center">
          <p className="text-[10px] text-muted-foreground">
            Tap the menu icon to navigate · Logged in as {isSuper ? 'Super Admin' : 'Regular Admin'}
          </p>
        </div>
      </div>

      {/* Admin Account Modal */}
      <Dialog open={showAccount} onOpenChange={setShowAccount}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto scrollbar-custom">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {isSuper ? (
                <Crown className="w-5 h-5 text-amber-500" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-violet-500" />
              )}
              My Account
              <Badge
                className={cn(
                  'ml-1 text-[10px] px-1.5 py-0 border-0',
                  isSuper
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white'
                    : 'bg-gradient-to-r from-violet-500 to-purple-500 text-white'
                )}
              >
                {isSuper ? 'Super Admin' : 'Regular Admin'}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          <AdminAccount adminId={currentAdminId} onLogout={handleLogout} />
        </DialogContent>
      </Dialog>
    </div>
  )
}
