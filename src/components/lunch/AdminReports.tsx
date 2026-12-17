'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  FileText, Send, Loader2, CheckCircle2, Clock, Archive, Plus, X,
  MessageSquare, Crown, ShieldCheck,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { api, type AdminReport, type ReportStatus, type AdminRole } from '@/lib/api'

interface AdminReportsProps {
  myRole: AdminRole
}

const STATUS_CONFIG: Record<ReportStatus, { label: string; icon: any; className: string }> = {
  SUBMITTED: { label: 'Submitted', icon: Clock, className: 'bg-amber-100 text-amber-700 border-amber-300' },
  REVIEWED: { label: 'Reviewed', icon: CheckCircle2, className: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
  ARCHIVED: { label: 'Archived', icon: Archive, className: 'bg-gray-100 text-gray-700 border-gray-300' },
}

export function AdminReports({ myRole }: AdminReportsProps) {
  const [reports, setReports] = useState<AdminReport[]>([])
  const [canReview, setCanReview] = useState(false)
  const [canSubmit, setCanSubmit] = useState(false)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | ReportStatus>('all')
  const [showForm, setShowForm] = useState(false)
  const [viewing, setViewing] = useState<AdminReport | null>(null)
  const [reviewNote, setReviewNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reviewing, setReviewing] = useState(false)
  // New report form
  const [fTitle, setFTitle] = useState('')
  const [fBody, setFBody] = useState('')
  const { toast } = useToast()

  const load = useCallback(async () => {
    try {
      const data = await api.listReports()
      setReports(data.reports)
      setCanReview(data.canReview)
      setCanSubmit(data.canSubmit)
    } catch (err: any) {
      toast({ title: 'Failed to load reports', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  async function handleSubmit() {
    if (!fTitle.trim() || !fBody.trim()) {
      toast({ title: 'Missing fields', description: 'Title and body are required.', variant: 'destructive' })
      return
    }
    if (fTitle.length > 200) {
      toast({ title: 'Title too long', description: 'Title must be 200 characters or fewer.', variant: 'destructive' })
      return
    }
    if (fBody.length > 10000) {
      toast({ title: 'Body too long', description: 'Body must be 10,000 characters or fewer.', variant: 'destructive' })
      return
    }
    setSubmitting(true)
    try {
      await api.submitReport({ title: fTitle.trim(), body: fBody.trim() })
      toast({ title: 'Report submitted', description: 'Your report has been sent to Super Admins for review.' })
      setFTitle(''); setFBody('')
      setShowForm(false)
      await load()
    } catch (err: any) {
      toast({ title: 'Submit failed', description: err.message, variant: 'destructive' })
    } finally {
      setSubmitting(false)
    }
  }

  async function handleReview(action: 'REVIEWED' | 'ARCHIVED') {
    if (!viewing) return
    setReviewing(true)
    try {
      await api.updateReport(viewing.id, { status: action, reviewerNote: reviewNote.trim() || undefined })
      toast({
        title: `Report ${action === 'REVIEWED' ? 'marked as reviewed' : 'archived'}`,
        description: 'The report status has been updated.',
      })
      setViewing(null)
      setReviewNote('')
      await load()
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' })
    } finally {
      setReviewing(false)
    }
  }

  const filtered = filter === 'all' ? reports : reports.filter(r => r.status === filter)
  const counts = {
    all: reports.length,
    SUBMITTED: reports.filter(r => r.status === 'SUBMITTED').length,
    REVIEWED: reports.filter(r => r.status === 'REVIEWED').length,
    ARCHIVED: reports.filter(r => r.status === 'ARCHIVED').length,
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-500" />
            Reports
            {canSubmit && (
              <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-300">
                <ShieldCheck className="w-3 h-3 mr-1" />
                Submit to Super Admin
              </Badge>
            )}
            {canReview && (
              <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                <Crown className="w-3 h-3 mr-1" />
                Review Reports
              </Badge>
            )}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            {canSubmit && 'Submit reports to Super Admins for review.'}
            {canReview && 'Review reports submitted by Regular Admins.'}
          </p>
        </div>
        {canSubmit && (
          <Button
            onClick={() => setShowForm(true)}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            New Report
          </Button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {(['all', 'SUBMITTED', 'REVIEWED', 'ARCHIVED'] as const).map((f) => (
          <Button
            key={f}
            variant={filter === f ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(f)}
            className={filter === f ? 'bg-amber-500 hover:bg-amber-600 text-white' : ''}
          >
            {f === 'all' ? 'All' : STATUS_CONFIG[f].label}
            <Badge variant="secondary" className="ml-1.5 text-[10px] px-1.5 py-0">{counts[f]}</Badge>
          </Button>
        ))}
      </div>

      {/* Reports list */}
      {loading ? (
        <Card><CardContent className="py-12 text-center">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-muted-foreground" />
        </CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-muted-foreground">
            <FileText className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm">
              {canSubmit
                ? 'You have not submitted any reports yet.'
                : 'No reports submitted by Regular Admins yet.'}
            </p>
            {canSubmit && <p className="text-xs mt-1">Click "New Report" to send a report to Super Admins.</p>}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          <AnimatePresence>
            {filtered.map((r, i) => {
              const statusCfg = STATUS_CONFIG[r.status]
              const StatusIcon = statusCfg.icon
              return (
                <motion.div
                  key={r.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ delay: i * 0.04 }}
                >
                  <Card className="border-border/60 hover:shadow-md transition-shadow cursor-pointer" onClick={() => { setViewing(r); setReviewNote(r.reviewerNote || '') }}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1.5">
                            <p className="font-medium text-sm truncate">{r.title}</p>
                            <Badge className={statusCfg.className} variant="outline">
                              <StatusIcon className="w-3 h-3 mr-1" />
                              {statusCfg.label}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-2">{r.body}</p>
                          <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                            {canReview && (
                              <span className="flex items-center gap-1">
                                <ShieldCheck className="w-3 h-3" />
                                From: {r.fromAdmin.name || r.fromAdmin.username}
                              </span>
                            )}
                            <span>{new Date(r.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            {r.reviewedBy && (
                              <span className="flex items-center gap-1 text-emerald-600">
                                <CheckCircle2 className="w-3 h-3" />
                                Reviewed by {r.reviewedBy.name || r.reviewedBy.username}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {/* New Report Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-amber-500" />
              Submit New Report
            </DialogTitle>
            <DialogDescription>
              Submit a report to Super Admins. They will be notified and can review it. You will see the review status here.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="r-title">Title *</Label>
              <Input
                id="r-title"
                value={fTitle}
                onChange={(e) => setFTitle(e.target.value)}
                placeholder="Brief summary of the issue or update"
                maxLength={200}
              />
              <p className="text-[10px] text-muted-foreground">{fTitle.length}/200 characters</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="r-body">Body *</Label>
              <Textarea
                id="r-body"
                value={fBody}
                onChange={(e) => setFBody(e.target.value)}
                placeholder="Provide details, context, or any information the Super Admin should know..."
                rows={6}
                maxLength={10000}
              />
              <p className="text-[10px] text-muted-foreground">{fBody.length}/10000 characters</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
            >
              {submitting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Send className="w-4 h-4 mr-1" />}
              Submit Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Report Dialog */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto scrollbar-custom">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 pr-6">
              <FileText className="w-5 h-5 text-amber-500 shrink-0" />
              <span className="truncate">{viewing?.title}</span>
            </DialogTitle>
            <DialogDescription>
              Submitted {viewing && new Date(viewing.createdAt).toLocaleString()}
            </DialogDescription>
          </DialogHeader>
          {viewing && (
            <div className="space-y-3 py-2">
              <div className="flex items-center gap-2 flex-wrap">
                {(() => {
                  const cfg = STATUS_CONFIG[viewing.status]
                  const Icon = cfg.icon
                  return (
                    <Badge className={cfg.className} variant="outline">
                      <Icon className="w-3 h-3 mr-1" />
                      {cfg.label}
                    </Badge>
                  )
                })()}
                <Badge variant="outline" className="bg-muted text-muted-foreground">
                  <ShieldCheck className="w-3 h-3 mr-1" />
                  From: {viewing.fromAdmin.name || viewing.fromAdmin.username}
                </Badge>
                {viewing.reviewedBy && (
                  <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300">
                    <CheckCircle2 className="w-3 h-3 mr-1" />
                    Reviewed by {viewing.reviewedBy.name || viewing.reviewedBy.username}
                  </Badge>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Body</p>
                <div className="rounded-lg border border-border/60 bg-muted/30 p-3 text-sm whitespace-pre-wrap">
                  {viewing.body}
                </div>
              </div>
              {viewing.reviewerNote && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground mb-1">Reviewer Note</p>
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-sm">
                    {viewing.reviewerNote}
                  </div>
                </div>
              )}

              {/* Super Admin review panel */}
              {canReview && viewing.status === 'SUBMITTED' && (
                <div className="pt-3 border-t space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="review-note">Add Review Note (optional)</Label>
                    <Textarea
                      id="review-note"
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Optional feedback for the admin who submitted this report..."
                      rows={3}
                      maxLength={1000}
                    />
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      onClick={() => handleReview('REVIEWED')}
                      disabled={reviewing}
                      className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white"
                    >
                      {reviewing ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1" />}
                      Mark as Reviewed
                    </Button>
                    <Button
                      onClick={() => handleReview('ARCHIVED')}
                      disabled={reviewing}
                      variant="outline"
                    >
                      <Archive className="w-4 h-4 mr-1" />
                      Archive
                    </Button>
                  </div>
                </div>
              )}

              {/* Reviewer info for already-reviewed reports */}
              {viewing.status !== 'SUBMITTED' && viewing.reviewedBy && (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 p-3 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Reviewed by <strong>{viewing.reviewedBy.name || viewing.reviewedBy.username}</strong>
                    {viewing.reviewedAt && ` on ${new Date(viewing.reviewedAt).toLocaleString()}`}
                  </span>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewing(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
