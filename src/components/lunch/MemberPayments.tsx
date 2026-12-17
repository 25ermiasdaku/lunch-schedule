'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CreditCard, Loader2, CheckCircle2, Clock, XCircle, Plus, Copy, Check,
  Smartphone, Building2, AlertCircle, Upload, X as XIcon,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useToast } from '@/hooks/use-toast'
import { api } from '@/lib/api'
import { PAYMENT_PROVIDERS, PAYMENT_TYPES } from '@/lib/payment-providers'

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
  initiatedAt: string
  completedAt: string | null
  expiresAt: string | null
  adminNote: string | null
}

export function MemberPayments() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [providerRef, setProviderRef] = useState('')
  const [screenshot, setScreenshot] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // Form state
  const [amount, setAmount] = useState('')
  const [type, setType] = useState('LUNCH_FEE')
  const [method, setMethod] = useState('TELEBIRR')
  const [payerPhone, setPayerPhone] = useState('')
  const [payerAccount, setPayerAccount] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  const load = useCallback(async () => {
    try {
      const data = await api.getMemberPayments()
      setPayments(data.payments)
    } catch {
      // silent
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  async function handleCreate() {
    const amt = parseFloat(amount)
    if (!amt || amt <= 0) {
      toast({ title: 'Invalid amount', description: 'Please enter a valid amount in ETB.', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      await api.createPayment({
        amount: amt, type, method,
        payerPhone: payerPhone || undefined,
        payerAccount: payerAccount || undefined,
        description: description || undefined,
      })
      toast({ title: 'Payment initiated', description: 'Follow the instructions to complete your payment.' })
      setShowForm(false)
      setAmount(''); setDescription(''); setPayerPhone(''); setPayerAccount('')
      await load()
    } catch (e: any) {
      toast({ title: 'Failed', description: e.message, variant: 'destructive' })
    } finally { setSaving(false) }
  }

  function handleScreenshotChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file', description: 'Please select an image file.', variant: 'destructive' })
      return
    }
    if (file.size > 2_000_000) {
      toast({ title: 'Image too large', description: 'Please use an image under 2MB.', variant: 'destructive' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setScreenshot(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  async function handleConfirm() {
    if (!confirmingId || !providerRef.trim()) return
    setSaving(true)
    try {
      const result = await api.confirmPayment(confirmingId, providerRef.trim(), screenshot || undefined)
      toast({ title: 'Reference submitted', description: result.message })
      setConfirmingId(null); setProviderRef(''); setScreenshot(null)
      await load()
    } catch (e: any) {
      toast({ title: 'Failed', description: e.message, variant: 'destructive' })
    } finally { setSaving(false) }
  }

  function copyRef(ref: string) {
    navigator.clipboard.writeText(ref)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const provider = PAYMENT_PROVIDERS[method]

  const statusConfig: Record<string, { label: string; className: string; icon: any }> = {
    PENDING: { label: 'Pending', className: 'bg-amber-100 text-amber-700 border-amber-300', icon: Clock },
    COMPLETED: { label: 'Completed', className: 'bg-emerald-100 text-emerald-700 border-emerald-300', icon: CheckCircle2 },
    FAILED: { label: 'Failed', className: 'bg-rose-100 text-rose-700 border-rose-300', icon: XCircle },
    CANCELLED: { label: 'Cancelled', className: 'bg-gray-200 text-gray-700 border-gray-400', icon: XCircle },
    REFUNDED: { label: 'Refunded', className: 'bg-sky-100 text-sky-700 border-sky-300', icon: AlertCircle },
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Payments</h3>
          <p className="text-sm text-muted-foreground">{payments.length} payment(s)</p>
        </div>
        <Button onClick={() => setShowForm(true)} className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white">
          <Plus className="w-4 h-4 mr-1.5" /> New Payment
        </Button>
      </div>

      {loading ? (
        <div className="text-center py-8"><Loader2 className="w-6 h-6 animate-spin text-amber-500 mx-auto" /></div>
      ) : payments.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center">
            <CreditCard className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No payments yet</p>
            <p className="text-xs text-muted-foreground/70 mt-1">Click "New Payment" to pay via Telebirr, CBE, or other Ethiopian banks.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          <AnimatePresence>
            {payments.map((p, i) => {
              const cfg = statusConfig[p.status] || statusConfig.PENDING
              const Icon = cfg.icon
              const prov = PAYMENT_PROVIDERS[p.method]
              return (
                <motion.div key={p.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <Card className="border-border/60">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex items-start gap-3">
                          <div className="p-2.5 rounded-xl" style={{ backgroundColor: prov?.color + '20' }}>
                            {p.method === 'TELEBIRR' ? <Smartphone className="w-5 h-5" style={{ color: prov?.color }} /> : <Building2 className="w-5 h-5" style={{ color: prov?.color }} />}
                          </div>
                          <div>
                            <p className="font-semibold text-sm">{p.amount} ETB</p>
                            <p className="text-xs text-muted-foreground">{prov?.name || p.method}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">Ref: {p.reference}</p>
                            {p.providerRef && <p className="text-[10px] text-muted-foreground">Txn: {p.providerRef}</p>}
                            {p.description && <p className="text-xs text-muted-foreground mt-0.5">{p.description}</p>}
                            <p className="text-[10px] text-muted-foreground/70 mt-1">{new Date(p.initiatedAt).toLocaleString()}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <Badge className={cfg.className} variant="outline">
                            <Icon className="w-3 h-3 mr-1" />{cfg.label}
                          </Badge>
                          {p.status === 'PENDING' && !p.providerRef && (
                            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setConfirmingId(p.id)}>
                              <Check className="w-3 h-3 mr-1" /> Submit Txn Ref
                            </Button>
                          )}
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

      {/* New Payment Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CreditCard className="w-5 h-5 text-amber-500" />New Payment</DialogTitle>
            <DialogDescription>Pay via Telebirr, CBE, or other Ethiopian banks.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>Payment Type</Label>
              <Select value={type} onValueChange={(v) => {
                setType(v)
                const pt = PAYMENT_TYPES.find(t => t.id === v)
                if (pt && pt.defaultAmount > 0) setAmount(String(pt.defaultAmount))
              }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_TYPES.map(t => <SelectItem key={t.id} value={t.id}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-amount">Amount (ETB) *</Label>
              <Input id="p-amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Method</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.values(PAYMENT_PROVIDERS).map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.color }} />
                        {p.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Provider instructions */}
            {provider && (
              <div className="rounded-lg border p-3 bg-muted/30" style={{ borderColor: provider.color + '40' }}>
                <p className="text-xs font-semibold mb-2" style={{ color: provider.color }}>{provider.name} — Payment Instructions</p>
                <ol className="text-xs text-muted-foreground space-y-1 list-decimal list-inside">
                  {provider.instructions.map((step, idx) => <li key={idx}>{step}</li>)}
                </ol>
                {provider.ussdCode && (
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant="outline" className="font-mono">{provider.ussdCode}</Badge>
                    <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => copyRef(provider.ussdCode!)}>
                      {copied ? <Check className="w-3 h-3 mr-1" /> : <Copy className="w-3 h-3 mr-1" />}Copy USSD
                    </Button>
                  </div>
                )}
              </div>
            )}

            {method === 'TELEBIRR' && (
              <div className="space-y-1.5">
                <Label htmlFor="p-phone">Telebirr Phone Number</Label>
                <Input id="p-phone" value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} placeholder="0912345678" />
              </div>
            )}
            {method !== 'TELEBIRR' && (
              <div className="space-y-1.5">
                <Label htmlFor="p-account">Bank Account (optional)</Label>
                <Input id="p-account" value={payerAccount} onChange={(e) => setPayerAccount(e.target.value)} placeholder="Your account number" />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="p-desc">Description (optional)</Label>
              <Textarea id="p-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional note" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={saving} className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white">
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CreditCard className="w-4 h-4 mr-1.5" />}
              Initiate Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Payment Dialog */}
      <Dialog open={!!confirmingId} onOpenChange={(o) => !o && setConfirmingId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-emerald-500" />Confirm Payment</DialogTitle>
            <DialogDescription>
              Enter the transaction reference you received from your payment provider (e.g. Telebirr transaction ID, bank receipt number).
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="txn-ref">Transaction Reference *</Label>
              <Input id="txn-ref" value={providerRef} onChange={(e) => setProviderRef(e.target.value)} placeholder="e.g. TXN123456789" autoFocus />
            </div>
            <div className="space-y-1.5">
              <Label>Payment Screenshot (optional)</Label>
              {screenshot ? (
                <div className="relative">
                  <img src={screenshot} alt="Payment screenshot" className="w-full max-h-48 object-contain rounded-lg border border-border" />
                  <Button size="sm" variant="ghost" className="absolute top-1 right-1 h-7 w-7 p-0 bg-white/80 rounded-full" onClick={() => setScreenshot(null)}>
                    <XIcon className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ) : (
                <div>
                  <input type="file" accept="image/*" onChange={handleScreenshotChange} className="hidden" id="screenshot-upload" />
                  <Label htmlFor="screenshot-upload" className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-amber-300 hover:bg-amber-50/30 transition-all">
                    <Upload className="w-5 h-5 text-muted-foreground mb-1" />
                    <span className="text-xs text-muted-foreground">Click to upload screenshot</span>
                    <span className="text-[10px] text-muted-foreground/70">PNG, JPG up to 2MB</span>
                  </Label>
                </div>
              )}
            </div>
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 p-2.5 text-[11px] text-amber-700 dark:text-amber-400">
              <AlertCircle className="w-3.5 h-3.5 inline mr-1" />
              Your payment will be verified by the administrator. You will receive a notification once confirmed.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setConfirmingId(null); setProviderRef(''); setScreenshot(null) }}>Cancel</Button>
            <Button onClick={handleConfirm} disabled={saving || !providerRef.trim()} className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white">
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
              Submit Reference
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
