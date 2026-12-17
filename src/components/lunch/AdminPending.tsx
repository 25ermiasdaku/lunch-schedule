'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check, X, Loader2, Mail, Clock, UserCheck } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { api, type Group, getGroupColorClasses } from '@/lib/api'

interface AdminPendingProps {
  groups: Group[]
  onRefresh: () => void
}

interface PendingMember {
  id: string
  name: string
  email: string | null
  phone: string | null
  createdAt: string
}

export function AdminPending({ groups, onRefresh }: AdminPendingProps) {
  const [pending, setPending] = useState<PendingMember[]>([])
  const [loading, setLoading] = useState(true)
  const [approving, setApproving] = useState<PendingMember | null>(null)
  const [rejecting, setRejecting] = useState<PendingMember | null>(null)
  const [rejectReason, setRejectReason] = useState('')
  const [approveGroupId, setApproveGroupId] = useState('none')
  const [submitting, setSubmitting] = useState(false)
  const [approveResult, setApproveResult] = useState<{ message: string; delivered: boolean; email: string | null } | null>(null)
  const { toast } = useToast()

  async function loadPending() {
    try {
      const data = await api.listPending()
      setPending(data.pending)
    } catch (err: any) {
      toast({ title: 'Failed to load pending', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  // Load on mount
  useState(() => {
    loadPending()
  })

  async function handleApprove() {
    if (!approving) return
    setSubmitting(true)
    try {
      const result = await api.approveMember(approving.id, approveGroupId === 'none' ? undefined : approveGroupId)
      setApproveResult({
        message: result.message,
        delivered: result.delivered,
        email: result.email,
      })
      toast({ title: 'Member approved', description: result.message })
      await loadPending()
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Approval failed', description: err.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleReject() {
    if (!rejecting) return
    setSubmitting(true)
    try {
      const result = await api.rejectMember(rejecting.id, rejectReason.trim() || undefined)
      toast({ title: 'Member set to Inactive', description: result.message })
      setRejecting(null)
      setRejectReason('')
      await loadPending()
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Rejection failed', description: err.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Pending Registrations</h3>
          <p className="text-sm text-muted-foreground">
            {pending.length} member{pending.length !== 1 ? 's' : ''} awaiting approval · approved members can log in with the credentials they chose at sign-up
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadPending} disabled={loading}>
          {loading ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Clock className="w-4 h-4 mr-1" />}
          Refresh
        </Button>
      </div>

      {pending.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground">
            <UserCheck className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">No pending registrations</p>
            <p className="text-xs mt-1">New member sign-ups will appear here for your review.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          <AnimatePresence>
            {pending.map((m, i) => (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ delay: i * 0.05 }}
              >
                <Card className="border-border/60">
                  <CardContent className="p-4 flex items-center gap-3 flex-wrap">
                    <div className="flex-1 min-w-[200px]">
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{m.name}</p>
                        <Badge className="bg-amber-100 text-amber-700 border-amber-300" variant="outline">
                          Pending
                        </Badge>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        {m.email && (
                          <span className="flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            {m.email}
                          </span>
                        )}
                        {m.phone && <span>{m.phone}</span>}
                        <span>{new Date(m.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white"
                        onClick={() => {
                          setApproving(m)
                          setApproveGroupId('none')
                          setApproveResult(null)
                        }}
                      >
                        <Check className="w-4 h-4 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-rose-600 border-rose-300 hover:bg-rose-50"
                        onClick={() => {
                          setRejecting(m)
                          setRejectReason('')
                        }}
                      >
                        <X className="w-4 h-4 mr-1" />
                        Reject
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Approve dialog */}
      <Dialog open={!!approving} onOpenChange={(o) => !o && setApproving(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-emerald-500" />
              Approve Registration
            </DialogTitle>
            <DialogDescription>
              Approving <strong>{approving?.name}</strong> will activate their account. They can then log in with the username and password they chose during sign-up. A notification will be emailed to <strong>{approving?.email}</strong>.
            </DialogDescription>
          </DialogHeader>

          {approveResult ? (
            <div className="space-y-3 py-2">
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 p-3">
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Member approved</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">{approveResult.message}</p>
              </div>
              <p className="text-xs text-muted-foreground">
                {approveResult.delivered
                  ? `A notification email was sent to ${approveResult.email}.`
                  : `Email delivery not confirmed (SMTP not configured). The member will see the approval the next time they try to log in.`}
              </p>
              <Button className="w-full" onClick={() => setApproving(null)}>Done</Button>
            </div>
          ) : (
            <>
              <div className="space-y-3 py-2">
                <div className="space-y-1.5">
                  <Label>Assign to Group (optional)</Label>
                  <Select value={approveGroupId} onValueChange={setApproveGroupId}>
                    <SelectTrigger>
                      <SelectValue placeholder="No group — assign later" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No group (assign later)</SelectItem>
                      {groups.map((g) => {
                        const colors = getGroupColorClasses(g.color)
                        return (
                          <SelectItem key={g.id} value={g.id}>
                            <span className={`inline-block w-2 h-2 rounded-full ${colors.badge.split(' ')[0]} mr-2`} />
                            {g.name}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                  <p className="text-[10px] text-muted-foreground">
                    You can assign the member to a group now or do it later from the Members tab.
                  </p>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setApproving(null)}>Cancel</Button>
                <Button
                  onClick={handleApprove}
                  disabled={submitting}
                  className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white"
                >
                  {submitting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Check className="w-4 h-4 mr-1" />}
                  Approve & Notify
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={!!rejecting} onOpenChange={(o) => !o && setRejecting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <X className="w-5 h-5 text-rose-500" />
              Reject Registration
            </DialogTitle>
            <DialogDescription>
              Rejecting <strong>{rejecting?.name}</strong> will mark their registration as Inactive. They will not be able to log in. The member's chosen credentials are preserved so you can reactivate them later. They will be notified by email.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="reject-reason">Reason (optional)</Label>
              <Textarea
                id="reject-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Duplicate account, invalid email, etc."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
            <Button
              onClick={handleReject}
              disabled={submitting}
              className="bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white"
            >
              {submitting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <X className="w-4 h-4 mr-1" />}
              Mark as Inactive
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
