'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CreditCard, Loader2, CheckCircle2, Clock, XCircle, AlertCircle,
  Smartphone, Building2, TrendingUp,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { api } from '@/lib/api'
import { PAYMENT_PROVIDERS } from '@/lib/payment-providers'

interface Payment {
  id: string
  amount: number
  type: string
  method: string
  status: string
  reference: string
  providerRef: string | null
  payerPhone: string | null
  payerAccount: string | null
  description: string | null
  screenshot: string | null
  initiatedAt: string
  completedAt: string | null
  adminNote: string | null
  member: { id: string; name: string; username: string; email: string | null; phone: string | null }
}

interface PaymentStats {
  total: number; pending: number; completed: number; failed: number; cancelled: number; refunded: number
  totalCollected: number; byMethod: Record<string, number>
}

export function AdminPayments() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [stats, setStats] = useState<PaymentStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [filterStatus, setFilterStatus] = useState<string>('all')
  const [verifying, setVerifying] = useState<Payment | null>(null)
  const [adminNote, setAdminNote] = useState('')
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    try {
      const [paymentsData, statsData] = await Promise.all([
        api.getAdminPayments(filterStatus === 'all' ? undefined : filterStatus),
        api.getPaymentStats(),
      ])
      setPayments(paymentsData.payments)
      setStats(statsData)
    } catch { /* silent */ } finally { setLoading(false) }
  }, [filterStatus])

  useEffect(() => { load() }, [load])

  async function handleVerify(status: string) {
    if (!verifying) return
    setSaving(true)
    try {
      await api.updatePaymentStatus(verifying.id, { status, adminNote: adminNote.trim() || undefined })
      toast({ title: `Payment ${status.toLowerCase()}`, description: `Payment ${verifying.reference} has been ${status.toLowerCase()}.` })
      setVerifying(null); setAdminNote('')
      await load()
    } catch (e: any) {
      toast({ title: 'Failed', description: e.message, variant: 'destructive' })
    } finally { setSaving(false) }
  }

  const statusConfig: Record<string, { label: string; className: string }> = {
    PENDING: { label: 'Pending', className: 'bg-amber-100 text-amber-700 border-amber-300' },
    COMPLETED: { label: 'Completed', className: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
    FAILED: { label: 'Failed', className: 'bg-rose-100 text-rose-700 border-rose-300' },
    CANCELLED: { label: 'Cancelled', className: 'bg-gray-200 text-gray-700 border-gray-400' },
    REFUNDED: { label: 'Refunded', className: 'bg-sky-100 text-sky-700 border-sky-300' },
  }

  return (
    <div className="space-y-4">
      {/* Stats */}
      {stats && (
        <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
          <Card className="border-border/60">
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Total</p>
              <p className="text-xl font-bold">{stats.total}</p>
            </CardContent>
          </Card>
          <Card className="border-amber-200">
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Pending</p>
              <p className="text-xl font-bold text-amber-600">{stats.pending}</p>
            </CardContent>
          </Card>
          <Card className="border-emerald-200">
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Completed</p>
              <p className="text-xl font-bold text-emerald-600">{stats.completed}</p>
            </CardContent>
          </Card>
          <Card className="border-rose-200">
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Failed</p>
              <p className="text-xl font-bold text-rose-600">{stats.failed}</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Cancelled</p>
              <p className="text-xl font-bold text-gray-600">{stats.cancelled}</p>
            </CardContent>
          </Card>
          <Card className="border-sky-200">
            <CardContent className="p-3 text-center">
              <p className="text-xs text-muted-foreground">Collected (ETB)</p>
              <p className="text-xl font-bold text-sky-600">{stats.totalCollected.toLocaleString()}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Payments</SelectItem>
            <SelectItem value="PENDING">Pending</SelectItem>
            <SelectItem value="COMPLETED">Completed</SelectItem>
            <SelectItem value="FAILED">Failed</SelectItem>
            <SelectItem value="CANCELLED">Cancelled</SelectItem>
            <SelectItem value="REFUNDED">Refunded</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">{payments.length} payment(s)</p>
      </div>

      {/* Payments list */}
      {loading ? (
        <div className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin text-amber-500 mx-auto" /></div>
      ) : payments.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <CreditCard className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No payments found</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {payments.map((p, i) => {
              const cfg = statusConfig[p.status] || statusConfig.PENDING
              const prov = PAYMENT_PROVIDERS[p.method]
              return (
                <motion.div key={p.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
                  <Card className="border-border/60">
                    <CardContent className="p-4 flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-start gap-3">
                        <div className="p-2.5 rounded-xl" style={{ backgroundColor: prov?.color + '20' }}>
                          {p.method === 'TELEBIRR' ? <Smartphone className="w-5 h-5" style={{ color: prov?.color }} /> : <Building2 className="w-5 h-5" style={{ color: prov?.color }} />}
                        </div>
                        <div>
                          <p className="font-semibold text-sm">{p.amount} ETB</p>
                          <p className="text-xs text-muted-foreground">{p.member?.name} (@{p.member?.username})</p>
                          <p className="text-xs text-muted-foreground">{prov?.name || p.method} · {p.type.replace('_', ' ')}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">Ref: {p.reference}</p>
                          {p.providerRef && <p className="text-[10px] text-muted-foreground">Txn: {p.providerRef}</p>}
                          <p className="text-[10px] text-muted-foreground/70 mt-0.5">{new Date(p.initiatedAt).toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <Badge className={cfg.className} variant="outline">{cfg.label}</Badge>
                        {p.status === 'PENDING' && p.providerRef && (
                          <Button size="sm" variant="outline" className="h-7 text-xs border-amber-300 text-amber-700 hover:bg-amber-50" onClick={() => { setVerifying(p); setAdminNote('') }}>
                            Verify
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Verify Dialog */}
      <Dialog open={!!verifying} onOpenChange={(o) => !o && setVerifying(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-amber-500" />Verify Payment</DialogTitle>
            <DialogDescription>
              Review and verify the payment from {verifying?.member?.name}.
            </DialogDescription>
          </DialogHeader>
          {verifying && (
            <div className="space-y-3 py-2">
              <div className="rounded-lg border p-3 bg-muted/30 space-y-1 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Amount:</span><span className="font-bold">{verifying.amount} ETB</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Method:</span><span>{PAYMENT_PROVIDERS[verifying.method]?.name || verifying.method}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Reference:</span><code className="text-xs">{verifying.reference}</code></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Txn Ref:</span><code className="text-xs font-bold">{verifying.providerRef}</code></div>
                {verifying.payerPhone && <div className="flex justify-between"><span className="text-muted-foreground">Phone:</span><span>{verifying.payerPhone}</span></div>}
              </div>
              {verifying.screenshot && (
                <div className="space-y-1.5">
                  <Label>Payment Screenshot</Label>
                  <div className="relative rounded-lg border border-border overflow-hidden">
                    <img src={verifying.screenshot} alt="Payment screenshot" className="w-full max-h-64 object-contain" />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="admin-note">Admin Note (optional)</Label>
                <Textarea id="admin-note" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Note about this verification..." rows={2} />
              </div>
            </div>
          )}
          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button variant="outline" className="text-rose-600 border-rose-300 hover:bg-rose-50 flex-1" onClick={() => handleVerify('FAILED')} disabled={saving}>
              <XCircle className="w-4 h-4 mr-1.5" />Mark Failed
            </Button>
            <Button className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white flex-1" onClick={() => handleVerify('COMPLETED')} disabled={saving}>
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
              Confirm Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
