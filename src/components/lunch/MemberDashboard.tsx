'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  UtensilsCrossed, LogOut, Bell, Calendar, CheckCircle2, XCircle, Mail, MailOpen,
  Heart, Clock, MessageSquare, User as UserIcon, Loader2, Sparkles, Inbox,
  ArrowLeft, KeyRound, RefreshCw, CreditCard,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import {
  api, type Invitation, type Message, type EmailLog,
  getGroupColorClasses, DAY_LABELS, STATUS_LABELS, STATUS_COLORS,
} from '@/lib/api'
import { MemberChat } from './MemberChat'
import { MemberPayments } from './MemberPayments'
import { MemberAccount } from './MemberAccount'

interface MemberDashboardProps {
  onLogout: () => void
}

interface DashboardData {
  member: {
    id: string
    name: string
    username: string
    email: string | null
    phone: string | null
    avatar?: string | null
    group: { id: string; name: string; color: string } | null
  }
  stats: {
    totalMessages: number
    unreadMessages: number
    upcomingInvitations: number
    confirmedInvitations: number
    pendingInvitations: number
  }
  todayInvitation: Invitation | null
  recentMessages: Message[]
}

export function MemberDashboard({ onLogout }: MemberDashboardProps) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [tab, setTab] = useState('home')
  const [confirming, setConfirming] = useState<Invitation | null>(null)
  const [confirmAction, setConfirmAction] = useState<'CONFIRMED' | 'DECLINED'>('CONFIRMED')
  const [confirmNote, setConfirmNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showMailbox, setShowMailbox] = useState(false)
  const [showAccount, setShowAccount] = useState(false)
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null)
  const { toast } = useToast()

  const loadAll = useCallback(async () => {
    try {
      const [dash, invs, msgs] = await Promise.all([
        api.getMemberDashboard(),
        api.getMemberInvitations(),
        api.getMemberMessages(),
      ])
      setData(dash)
      setInvitations(invs.invitations)
      setMessages(msgs.messages)
    } catch (err: any) {
      toast({ title: 'Failed to load data', description: err.message, variant: 'destructive' })
    }
  }, [toast])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  async function markAllRead() {
    const unreadIds = messages.filter(m => !m.read).map(m => m.id)
    if (unreadIds.length === 0) return
    try {
      await api.markMessagesRead(unreadIds)
      await loadAll()
      toast({ title: 'All messages marked as read' })
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    }
  }

  async function handleMessageClick(m: Message) {
    // Mark as read if unread
    if (!m.read) {
      try {
        await api.markMessagesRead([m.id])
      } catch { /* ignore */ }
    }
    // Open the message detail
    setSelectedMessage(m)
  }

  async function handleConfirm() {
    if (!confirming) return
    setSubmitting(true)
    try {
      await api.confirmInvitation(confirming.id, confirmAction, confirmNote)
      if (confirmAction === 'CONFIRMED') {
        toast({
          title: 'Invitation confirmed!',
          description: 'A thank you message has been sent to your group.',
        })
      } else {
        toast({
          title: 'Invitation declined',
          description: 'Your response has been recorded.',
        })
      }
      setConfirming(null)
      setConfirmNote('')
      await loadAll()
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleLogout() {
    try {
      await api.logout()
    } catch (e) {}
    onLogout()
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-lunch-gradient">
        <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
      </div>
    )
  }

  const colors = data.member.group ? getGroupColorClasses(data.member.group.color) : null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Upcoming invitations
  const upcoming = invitations.filter(i => new Date(i.date) >= today)
  const past = invitations.filter(i => new Date(i.date) < today).reverse()

  return (
    <div className="min-h-screen flex flex-col bg-lunch-gradient">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/60 bg-card/80 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 shadow-md shadow-orange-500/30">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight">Hello, {data.member.name.split(' ')[0]}!</h1>
              <p className="text-xs text-muted-foreground leading-tight">
                {data.member.group ? (
                  <>
                    <span className={`inline-block w-2 h-2 rounded-full ${colors?.badge.split(' ')[0]} mr-1.5 align-middle`} />
                    {data.member.group.name}
                  </>
                ) : 'No group assigned'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={loadAll} title="Refresh">
              <RefreshCw className="w-4 h-4" />
              <span className="hidden sm:inline ml-1">Refresh</span>
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="w-4 h-4 mr-1" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
            <Avatar className="w-9 h-9 cursor-pointer ring-2 ring-border hover:ring-amber-400 transition-all" onClick={() => setShowAccount(true)} title="View profile & account">
              {data.member.avatar ? (
                <img src={data.member.avatar} alt={data.member.name} className="w-full h-full object-cover" />
              ) : (
                <AvatarFallback className={`bg-gradient-to-br ${colors?.gradient || 'from-amber-400 to-orange-500'} text-white text-xs`}>
                  {data.member.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              )}
            </Avatar>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-6">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="grid w-full grid-cols-5 mb-6 bg-muted/40 h-auto">
            <TabsTrigger value="home" className="py-2 text-[10px] sm:text-sm">
              <Sparkles className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Home</span>
              <span className="sm:hidden">Home</span>
            </TabsTrigger>
            <TabsTrigger value="invitations" className="py-2 text-[10px] sm:text-sm">
              <Calendar className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Invitations</span>
              <span className="sm:hidden">Invite</span>
              {data.stats.pendingInvitations > 0 && (
                <Badge className="ml-1 text-[9px] px-1 py-0 sm:ml-1.5 sm:text-[10px] sm:px-1.5 bg-amber-500 text-white">{data.stats.pendingInvitations}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="messages" className="py-2 text-[10px] sm:text-sm">
              <Mail className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Messages</span>
              <span className="sm:hidden">Msgs</span>
              {data.stats.unreadMessages > 0 && (
                <Badge className="ml-1 text-[9px] px-1 py-0 sm:ml-1.5 sm:text-[10px] sm:px-1.5 bg-rose-500 text-white">{data.stats.unreadMessages}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="chat" className="py-2 text-[10px] sm:text-sm">
              <MessageSquare className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Chat</span>
              <span className="sm:hidden">Chat</span>
            </TabsTrigger>
            <TabsTrigger value="payments" className="py-2 text-[10px] sm:text-sm">
              <CreditCard className="w-4 h-4 sm:mr-1.5" />
              <span className="hidden sm:inline">Payments</span>
              <span className="sm:hidden">Pay</span>
            </TabsTrigger>
          </TabsList>

          {/* HOME TAB */}
          <TabsContent value="home" className="mt-0 space-y-6">
            {/* Welcome card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card className={`overflow-hidden border-0 ${colors ? '' : ''}`}>
                <div className={`bg-gradient-to-r ${colors?.gradient || 'from-amber-400 to-orange-500'} p-6 text-white`}>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm opacity-90">Welcome back,</p>
                      <h2 className="text-2xl font-bold">{data.member.name}</h2>
                      <p className="text-xs opacity-80 mt-1">
                        {data.member.group ? `${data.member.group.name} · ` : ''}
                        {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                      </p>
                    </div>
                    <UtensilsCrossed className="w-12 h-12 opacity-30" />
                  </div>
                </div>
              </Card>
            </motion.div>

            {/* Today's invitation */}
            {data.todayInvitation ? (
              <TodayInvitationCard
                invitation={data.todayInvitation}
                onConfirm={(action) => {
                  setConfirming(data.todayInvitation)
                  setConfirmAction(action)
                  setConfirmNote('')
                }}
              />
            ) : (
              <Card className="border-dashed border-border/60">
                <CardContent className="py-8 text-center">
                  <UtensilsCrossed className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No lunch invitation scheduled for today.</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">Check the Invitations tab to see upcoming dates.</p>
                </CardContent>
              </Card>
            )}

            {/* Stats */}
            <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
              <StatCard
                icon={Calendar}
                label="Upcoming"
                value={data.stats.upcomingInvitations}
                color="from-amber-500 to-orange-500"
              />
              <StatCard
                icon={CheckCircle2}
                label="Confirmed"
                value={data.stats.confirmedInvitations}
                color="from-emerald-500 to-teal-500"
              />
              <StatCard
                icon={Clock}
                label="Pending"
                value={data.stats.pendingInvitations}
                color="from-rose-500 to-pink-500"
              />
              <StatCard
                icon={Mail}
                label="Unread"
                value={data.stats.unreadMessages}
                color="from-violet-500 to-purple-500"
              />
            </div>

            {/* Recent messages */}
            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <MessageSquare className="w-4 h-4 text-amber-500" />
                  Recent Messages
                </CardTitle>
              </CardHeader>
              <CardContent>
                {data.recentMessages.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">No messages yet.</p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto scrollbar-custom">
                    {data.recentMessages.map((m) => (
                      <MessageRow key={m.id} message={m} onClick={() => handleMessageClick(m)} />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Profile */}
            <Card className="border-border/60">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <UserIcon className="w-4 h-4 text-amber-500" />
                  My Profile
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="flex justify-between p-2.5 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Name</span>
                    <span className="font-medium">{data.member.name}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Username</span>
                    <code className="font-mono text-xs">{data.member.username}</code>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Email</span>
                    <span className="font-medium text-xs">{data.member.email || '—'}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Phone</span>
                    <span className="font-medium text-xs">{data.member.phone || '—'}</span>
                  </div>
                  <div className="flex justify-between p-2.5 rounded-lg bg-muted/30">
                    <span className="text-muted-foreground">Group</span>
                    {data.member.group ? (
                      <Badge className={colors?.badge}>{data.member.group.name}</Badge>
                    ) : (
                      <span className="text-muted-foreground">Unassigned</span>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* INVITATIONS TAB */}
          <TabsContent value="invitations" className="mt-0 space-y-4">
            <div>
              <h3 className="text-base font-semibold mb-3 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-500" />
                Upcoming Invitations
              </h3>
              {upcoming.length === 0 ? (
                <Card className="border-dashed border-border/60">
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    No upcoming invitations.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {upcoming.map((inv) => (
                    <InvitationRow
                      key={inv.id}
                      invitation={inv}
                      onConfirm={(action) => {
                        setConfirming(inv)
                        setConfirmAction(action)
                        setConfirmNote('')
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {past.length > 0 && (
              <div>
                <h3 className="text-base font-semibold mb-3 mt-6 flex items-center gap-2 text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  Past Invitations
                </h3>
                <div className="space-y-3">
                  {past.map((inv) => (
                    <InvitationRow key={inv.id} invitation={inv} />
                  ))}
                </div>
              </div>
            )}
          </TabsContent>

          {/* MESSAGES TAB */}
          <TabsContent value="messages" className="mt-0 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <Mail className="w-4 h-4 text-amber-500" />
                All Messages
              </h3>
              {messages.some(m => !m.read) && (
                <Button variant="outline" size="sm" onClick={markAllRead}>
                  <MailOpen className="w-3.5 h-3.5 mr-1" />
                  Mark all as read
                </Button>
              )}
            </div>
            {messages.length === 0 ? (
              <Card className="border-dashed border-border/60">
                <CardContent className="py-12 text-center">
                  <Mail className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No messages yet.</p>
                  <p className="text-xs text-muted-foreground/70 mt-1">
                    Invitation alerts and thank-you notes will appear here.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-2">
                {messages.map((m) => (
                  <MessageRow key={m.id} message={m} onClick={() => handleMessageClick(m)} />
                ))}
              </div>
            )}
          </TabsContent>

          {/* CHAT TAB */}
          <TabsContent value="chat" className="mt-0">
            <MemberChat
              myId={data.member.id}
              myName={data.member.name}
              myAvatar={data.member.avatar}
            />
          </TabsContent>

          {/* PAYMENTS TAB */}
          <TabsContent value="payments" className="mt-0">
            <MemberPayments />
          </TabsContent>
        </Tabs>
      </main>

      {/* Mailbox Modal */}
      <MailboxModal
        open={showMailbox}
        onClose={() => setShowMailbox(false)}
        prefillEmail={data.member.email || ''}
      />

      {/* Account Modal — opens when clicking avatar */}
      <Dialog open={showAccount} onOpenChange={setShowAccount}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto scrollbar-custom">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserIcon className="w-5 h-5 text-amber-500" />
              My Account
            </DialogTitle>
          </DialogHeader>
          <MemberAccount
            member={data.member as any}
            onUpdated={loadAll}
            onLogout={handleLogout}
            onOpenMailbox={() => { setShowAccount(false); setShowMailbox(true) }}
          />
        </DialogContent>
      </Dialog>

      {/* Message Detail Dialog */}
      <Dialog open={!!selectedMessage} onOpenChange={(o) => { if (!o) setSelectedMessage(null); loadAll() }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedMessage && (() => {
                const cfg = {
                  INVITATION: { icon: Bell, color: 'text-amber-500' },
                  REMINDER: { icon: Clock, color: 'text-orange-500' },
                  THANK_YOU: { icon: Heart, color: 'text-rose-500' },
                  ANNOUNCEMENT: { icon: MessageSquare, color: 'text-violet-500' },
                }[selectedMessage.type] || { icon: Mail, color: 'text-amber-500' }
                const Icon = cfg.icon
                return <Icon className={`w-5 h-5 ${cfg.color}`} />
              })()}
              {selectedMessage?.title}
            </DialogTitle>
            <DialogDescription>
              {new Date(selectedMessage?.createdAt || '').toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{selectedMessage?.content}</p>
          </div>
          <DialogFooter>
            <Button onClick={() => { setSelectedMessage(null); loadAll() }}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Dialog */}
      <Dialog open={!!confirming} onOpenChange={(o) => !o && setConfirming(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === 'CONFIRMED' ? 'Confirm' : 'Decline'}
            </DialogTitle>
            <DialogDescription>
              {confirming && (
                <>
                  {DAY_LABELS[confirming.dayOfWeek]}, {new Date(confirming.date).toDateString()}
                  {confirming.group && ` · ${confirming.group.name}`}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="note">Note (optional)</Label>
              <Textarea
                id="note"
                value={confirmNote}
                onChange={(e) => setConfirmNote(e.target.value)}
                placeholder={confirmAction === 'CONFIRMED' ? 'Looking forward to lunch!' : 'Reason for declining...'}
                rows={3}
              />
            </div>
            {confirmAction === 'CONFIRMED' && (
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 p-3 text-xs text-emerald-700 dark:text-emerald-400">
                <Heart className="w-3.5 h-3.5 inline mr-1" />
                A thank-you message will be sent automatically once your group confirms.
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(null)}>Cancel</Button>
            <Button
              onClick={handleConfirm}
              disabled={submitting}
              className={
                confirmAction === 'CONFIRMED'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white'
                  : 'bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white'
              }
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : confirmAction === 'CONFIRMED' ? (
                <CheckCircle2 className="w-4 h-4 mr-1" />
              ) : (
                <XCircle className="w-4 h-4 mr-1" />
              )}
              {confirmAction === 'CONFIRMED' ? 'Confirm' : 'Decline'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <Card className="border-border/60 hover:shadow-md transition-shadow">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-muted-foreground uppercase tracking-wide">{label}</p>
              <p className="text-2xl font-bold mt-0.5">{value}</p>
            </div>
            <div className={`p-2 rounded-xl bg-gradient-to-br ${color} shadow-sm`}>
              <Icon className="w-4 h-4 text-white" />
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  )
}

function TodayInvitationCard({
  invitation,
  onConfirm,
}: {
  invitation: Invitation
  onConfirm: (action: 'CONFIRMED' | 'DECLINED') => void
}) {
  const colors = invitation.group ? getGroupColorClasses(invitation.group.color) : null
  const alreadyConfirmed = !!invitation.myConfirmation

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
    >
      <Card className={`overflow-hidden border-2 ${colors?.border || 'border-amber-300'}`}>
        <div className={`bg-gradient-to-r ${colors?.gradient || 'from-amber-400 to-orange-500'} p-4 text-white`}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs opacity-90 uppercase tracking-wider">Today's Lunch</p>
              <h3 className="text-lg font-bold">{DAY_LABELS[invitation.dayOfWeek]}, {new Date(invitation.date).toDateString()}</h3>
              {invitation.group && <p className="text-xs opacity-90">{invitation.group.name}</p>}
            </div>
            <UtensilsCrossed className="w-8 h-8 opacity-50" />
          </div>
        </div>
        <CardContent className="p-4">
          {alreadyConfirmed ? (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/30">
              {invitation.myConfirmation?.status === 'CONFIRMED' ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <div>
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">You confirmed</p>
                    <p className="text-xs text-muted-foreground">See you at lunch!</p>
                  </div>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-rose-500" />
                  <div>
                    <p className="text-sm font-medium text-rose-700 dark:text-rose-400">You declined this invitation</p>
                    <p className="text-xs text-muted-foreground">Response recorded.</p>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => onConfirm('CONFIRMED')}
                className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white flex-1"
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                Confirm
              </Button>
              <Button
                onClick={() => onConfirm('DECLINED')}
                variant="outline"
                className="text-rose-600 border-rose-300 hover:bg-rose-50 flex-1"
              >
                <XCircle className="w-4 h-4 mr-1.5" />
                Decline
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

function InvitationRow({
  invitation,
  onConfirm,
}: {
  invitation: Invitation
  onConfirm?: (action: 'CONFIRMED' | 'DECLINED') => void
}) {
  const colors = invitation.group ? getGroupColorClasses(invitation.group.color) : null
  const date = new Date(invitation.date)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const isPast = date < today
  const isToday = date.toDateString() === today.toDateString()
  const alreadyConfirmed = !!invitation.myConfirmation

  return (
    <Card className={`overflow-hidden border-border/60 ${isToday ? 'border-amber-300' : ''}`}>
      <div className="flex">
        <div className={`bg-gradient-to-b ${colors?.gradient || 'from-amber-400 to-orange-500'} w-16 flex flex-col items-center justify-center text-white py-3`}>
          <p className="text-[10px] uppercase tracking-wider opacity-90">{DAY_LABELS[invitation.dayOfWeek].slice(0, 3)}</p>
          <p className="text-xl font-bold leading-none">{date.getDate()}</p>
          <p className="text-[10px] opacity-90">{date.toLocaleDateString('en-US', { month: 'short' })}</p>
        </div>
        <CardContent className="flex-1 p-3 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-medium text-sm">{DAY_LABELS[invitation.dayOfWeek]}, {date.toDateString()}</p>
              {isToday && <Badge className="bg-amber-500 text-white text-[10px] px-1.5 py-0">Today</Badge>}
              {isPast && <Badge variant="outline" className="text-[10px] px-1.5 py-0">Past</Badge>}
            </div>
            {invitation.group && (
              <p className="text-xs text-muted-foreground mt-0.5">
                <span className={`inline-block w-2 h-2 rounded-full ${colors?.badge.split(' ')[0]} mr-1 align-middle`} />
                {invitation.group.name}
              </p>
            )}
            {alreadyConfirmed && (
              <Badge
                className={`mt-1 text-[10px] ${
                  invitation.myConfirmation?.status === 'CONFIRMED'
                    ? 'bg-emerald-100 text-emerald-700'
                    : 'bg-rose-100 text-rose-700'
                }`}
                variant="outline"
              >
                {invitation.myConfirmation?.status === 'CONFIRMED' ? '✓ Confirmed' : '✗ Declined'}
              </Badge>
            )}
          </div>
          {!alreadyConfirmed && onConfirm && !isPast && (
            <div className="flex flex-col gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                onClick={() => onConfirm('CONFIRMED')}
              >
                Confirm
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs border-rose-300 text-rose-700 hover:bg-rose-50"
                onClick={() => onConfirm('DECLINED')}
              >
                Decline
              </Button>
            </div>
          )}
        </CardContent>
      </div>
    </Card>
  )
}

function MessageRow({ message, onClick }: { message: Message; onClick?: () => void }) {
  const typeConfig = {
    INVITATION: { icon: Bell, color: 'text-amber-500', bg: 'bg-amber-100 dark:bg-amber-900/40' },
    REMINDER: { icon: Clock, color: 'text-orange-500', bg: 'bg-orange-100 dark:bg-orange-900/40' },
    THANK_YOU: { icon: Heart, color: 'text-rose-500', bg: 'bg-rose-100 dark:bg-rose-900/40' },
    ANNOUNCEMENT: { icon: MessageSquare, color: 'text-violet-500', bg: 'bg-violet-100 dark:bg-violet-900/40' },
  }
  const cfg = typeConfig[message.type]
  const Icon = cfg.icon

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      onClick={onClick}
      className={`flex gap-3 p-4 rounded-lg border cursor-pointer transition-all ${
        message.read
          ? 'border-border/60 bg-white dark:bg-card hover:border-amber-300 hover:shadow-md'
          : 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 hover:shadow-md'
      }`}
    >
      <div className={`p-2.5 rounded-lg ${cfg.bg} shrink-0`}>
        <Icon className={`w-5 h-5 ${cfg.color}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={`text-sm truncate ${message.read ? 'font-medium' : 'font-bold'}`}>{message.title}</p>
          {!message.read && (
            <span className="flex items-center gap-1 shrink-0">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider">New</span>
            </span>
          )}
        </div>
        <p className={`text-xs mt-1 ${message.read ? 'text-muted-foreground' : 'text-foreground/80 font-medium'}`}>{message.content}</p>
        <p className="text-[10px] text-muted-foreground mt-1.5">
          {new Date(message.createdAt).toLocaleString()}
        </p>
      </div>
    </motion.div>
  )
}

// ----- Mailbox Modal (for member to view their own inbox) -----
function MailboxModal({
  open,
  onClose,
  prefillEmail,
}: {
  open: boolean
  onClose: () => void
  prefillEmail?: string
}) {
  const [email, setEmail] = useState(prefillEmail || '')
  const [loading, setLoading] = useState(false)
  const [emails, setEmails] = useState<EmailLog[] | null>(null)
  const [viewedEmail, setViewedEmail] = useState<EmailLog | null>(null)
  const { toast } = useToast()

  useEffect(() => {
    if (open && prefillEmail && !emails) {
      // Auto-load when opening with prefilled email
      checkInbox(prefillEmail)
    }
  }, [open, prefillEmail])

  async function checkInbox(emailToCheck?: string) {
    const targetEmail = (emailToCheck || email).trim()
    if (!targetEmail) {
      toast({ title: 'Email required', variant: 'destructive' })
      return
    }
    setLoading(true)
    setViewedEmail(null)
    try {
      const data = await api.getMailbox(targetEmail)
      setEmails(data.emails)
      setEmail(targetEmail)
      if (data.emails.length === 0) {
        toast({ title: 'No emails', description: 'This inbox is empty.' })
      }
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  function handleClose() {
    onClose()
    setViewedEmail(null)
  }

  const typeConfig = {
    CREDENTIALS: { icon: KeyRound, color: 'text-amber-500', bg: 'bg-amber-100 dark:bg-amber-950/30' },
    PASSWORD_RESET: { icon: KeyRound, color: 'text-rose-500', bg: 'bg-rose-100 dark:bg-rose-950/30' },
    NOTIFICATION: { icon: Mail, color: 'text-violet-500', bg: 'bg-violet-100 dark:bg-violet-950/30' },
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Inbox className="w-5 h-5 text-amber-500" />
            My Email Inbox
          </DialogTitle>
          <DialogDescription>
            View credentials and notifications sent by the admin to your registered email.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex gap-2 mb-3">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.email@lunch.app"
              onKeyDown={(e) => e.key === 'Enter' && checkInbox()}
            />
            <Button
              onClick={() => checkInbox()}
              disabled={loading}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4 mr-1.5" />}
              Refresh
            </Button>
          </div>

          {emails !== null && (
            <div className="flex-1 overflow-hidden">
              {viewedEmail ? (
                <div className="space-y-3 border rounded-lg p-4 bg-muted/30 max-h-[55vh] overflow-y-auto scrollbar-custom">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mb-1 h-7"
                    onClick={() => setViewedEmail(null)}
                  >
                    <ArrowLeft className="w-3.5 h-3.5 mr-1" />
                    Back to inbox
                  </Button>
                  <div>
                    <h3 className="font-semibold text-base">{viewedEmail.subject}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(viewedEmail.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="border-t pt-3">
                    <pre className="whitespace-pre-wrap text-sm font-sans leading-relaxed">{viewedEmail.body}</pre>
                  </div>
                </div>
              ) : emails.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Inbox className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">This inbox is empty.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[55vh] overflow-y-auto scrollbar-custom pr-1">
                  <p className="text-xs text-muted-foreground">{emails.length} email(s) in inbox</p>
                  {emails.map((e) => {
                    const cfg = typeConfig[e.type]
                    const Icon = cfg.icon
                    return (
                      <button
                        key={e.id}
                        onClick={() => setViewedEmail(e)}
                        className={`w-full text-left p-4 rounded-lg border cursor-pointer transition-all ${e.read ? 'border-border/60 bg-white dark:bg-card hover:border-amber-300 hover:shadow-md' : 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/60 hover:shadow-md'} flex items-start gap-3`}
                      >
                        <div className={`p-2.5 rounded-lg ${cfg.bg} shrink-0`}>
                          <Icon className={`w-5 h-5 ${cfg.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-sm truncate ${e.read ? 'font-medium' : 'font-bold'}`}>{e.subject}</p>
                            {!e.read && (
                              <span className="flex items-center gap-1 shrink-0">
                                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                                <span className="text-[10px] font-semibold text-amber-600 uppercase tracking-wider">New</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">
                            {e.body.split('\n').slice(0, 2).join(' ')}
                          </p>
                          <p className="text-[10px] text-muted-foreground/70 mt-1">
                            {new Date(e.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
