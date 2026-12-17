'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  UtensilsCrossed, Loader2, Eye, EyeOff, Sparkles,
  KeyRound, Mail, Inbox, ArrowLeft, CheckCircle2, Copy, UserPlus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { api, type EmailLog } from '@/lib/api'

interface LoginPageProps {
  onSuccess: (role: 'admin' | 'member') => void
}

type ModalView = 'forgot' | 'reset' | 'mailbox' | 'register' | null

const APP_NAME = 'Lunch Schedule'
const APP_FULL_NAME = 'Lunch Schedule For Viditure Teams'

export function LoginPage({ onSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [modal, setModal] = useState<ModalView>(null)
  const { toast } = useToast()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!username || !password) {
      toast({
        title: 'Missing credentials',
        description: 'Please enter both username and password.',
        variant: 'destructive',
      })
      return
    }
    setLoading(true)
    try {
      const result = await api.login(username, password)
      toast({
        title: 'Welcome back!',
        description: `Logged in as ${result.name || result.username}`,
      })
      onSuccess(result.role)
    } catch (err: any) {
      toast({
        title: 'Login failed',
        description: err.message || 'Invalid credentials',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-lunch-gradient">
      <div className="flex-1 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-md"
        >
          {/* Logo & Title */}
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', duration: 0.8, delay: 0.1 }}
              className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-orange-500/30 mb-4"
            >
              <UtensilsCrossed className="w-10 h-10 text-white" />
            </motion.div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-amber-600 to-orange-600 bg-clip-text text-transparent leading-tight">
              {APP_FULL_NAME}
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              Weekly group lunch scheduling made simple
            </p>
          </div>

          {/* Login Card — single unified form */}
          <div className="bg-card/80 backdrop-blur-sm rounded-2xl shadow-xl border border-border/60 p-6">

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-sm font-medium">
                  Username
                </Label>
                <Input
                  id="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  className="bg-background/60"
                  autoComplete="username"
                  autoFocus
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-sm font-medium">
                    Password
                  </Label>
                  <button
                    type="button"
                    onClick={() => setModal('forgot')}
                    className="text-xs text-amber-600 hover:text-amber-700 hover:underline font-medium"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="bg-background/60 pr-10"
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                  >
                    {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-orange-500/20 transition-all"
                size="lg"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 mr-2" />
                )}
                {loading ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-4 pt-4 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => setModal('register')}
              >
                <UserPlus className="w-3.5 h-3.5 mr-1.5 text-emerald-500" />
                Don't have an account? Sign up
              </Button>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Modals */}
      <ForgotPasswordModal open={modal === 'forgot'} onClose={() => setModal(null)} onShowReset={() => setModal('reset')} />
      <ResetPasswordModal open={modal === 'reset'} onClose={() => setModal(null)} />
      <MailboxModal open={modal === 'mailbox'} onClose={() => setModal(null)} onShowReset={() => setModal('reset')} />
      <RegisterModal open={modal === 'register'} onClose={() => setModal(null)} />
    </div>
  )
}

// ----- Forgot Password Modal -----
function ForgotPasswordModal({
  open,
  onClose,
  onShowReset,
}: {
  open: boolean
  onClose: () => void
  onShowReset: () => void
}) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [delivered, setDelivered] = useState(false)
  const { toast } = useToast()

  async function handleSubmit() {
    if (!email.trim()) {
      toast({ title: 'Email required', description: 'Please enter your email address.', variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      const result = await api.forgotPassword(email.trim())
      setSent(true)
      setDelivered(!!result.delivered)
      toast({
        title: 'Reset link sent',
        description: result.message,
      })
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  function handleClose() {
    onClose()
    setTimeout(() => {
      setSent(false)
      setEmail('')
      setDelivered(false)
    }, 300)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-500" />
            Forgot Password
          </DialogTitle>
          <DialogDescription>
            Enter your registered email and we'll send a reset token.
          </DialogDescription>
        </DialogHeader>
        {sent ? (
          <div className="space-y-3 py-2">
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 p-3 flex items-start gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="text-sm text-emerald-700 dark:text-emerald-400">
                <p className="font-medium">Reset token sent!</p>
                <p className="text-xs mt-1">
                  {delivered
                    ? 'Check your real email inbox for the reset token.'
                    : 'Open your email inbox (button on login page) to view the reset token.'}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => { handleClose(); setTimeout(onShowReset, 100) }}
              >
                <KeyRound className="w-4 h-4 mr-1.5" />
                Enter reset token
              </Button>
              <Button
                variant="ghost"
                className="flex-1"
                onClick={() => { handleClose(); }}
              >
                Close
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label htmlFor="fp-email">Email Address</Label>
                <Input
                  id="fp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button
                onClick={handleSubmit}
                disabled={loading}
                className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
              >
                {loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Mail className="w-4 h-4 mr-1.5" />}
                Send reset link
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ----- Reset Password Modal -----
function ResetPasswordModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [token, setToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  async function handleSubmit() {
    if (!token.trim() || !newPassword || !confirm) {
      toast({ title: 'All fields required', variant: 'destructive' })
      return
    }
    if (newPassword !== confirm) {
      toast({ title: 'Passwords do not match', variant: 'destructive' })
      return
    }
    if (newPassword.length < 6) {
      toast({ title: 'Password too short', description: 'Minimum 6 characters.', variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      await api.resetPassword(token.trim(), newPassword)
      toast({ title: 'Password reset!', description: 'You can now log in with your new password.' })
      handleClose()
    } catch (err: any) {
      toast({ title: 'Reset failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  function handleClose() {
    onClose()
    setTimeout(() => {
      setToken('')
      setNewPassword('')
      setConfirm('')
    }, 300)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-amber-500" />
            Reset Password
          </DialogTitle>
          <DialogDescription>
            Paste the reset token from your email and choose a new password.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="rp-token">Reset Token</Label>
            <Textarea
              id="rp-token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste the token from your email"
              rows={2}
              className="font-mono text-xs"
            />
          </div>
          <div className="grid grid-cols-1 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="rp-new">New Password</Label>
              <Input
                id="rp-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="rp-confirm">Confirm Password</Label>
              <Input
                id="rp-confirm"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handleClose}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={loading}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
          >
            {loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-1.5" />}
            Reset password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// ----- Mailbox Modal -----
function MailboxModal({
  open,
  onClose,
  onShowReset,
}: {
  open: boolean
  onClose: () => void
  onShowReset: () => void
}) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [emails, setEmails] = useState<EmailLog[] | null>(null)
  const [viewedEmail, setViewedEmail] = useState<EmailLog | null>(null)
  const [copied, setCopied] = useState(false)
  const { toast } = useToast()

  async function handleCheck() {
    if (!email.trim()) {
      toast({ title: 'Email required', variant: 'destructive' })
      return
    }
    setLoading(true)
    try {
      const data = await api.getMailbox(email.trim())
      setEmails(data.emails)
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
    setTimeout(() => {
      setEmail('')
      setEmails(null)
      setViewedEmail(null)
    }, 300)
  }

  function copyToken() {
    if (!viewedEmail) return
    const match = viewedEmail.body.match(/token is:\s*([a-f0-9]+)/i)
    if (match) {
      navigator.clipboard.writeText(match[1])
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      toast({ title: 'Token copied' })
    } else {
      navigator.clipboard.writeText(viewedEmail.body)
      toast({ title: 'Email content copied' })
    }
  }

  const typeIcon = {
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
            Email Inbox
          </DialogTitle>
          <DialogDescription>
            All credentials and password-reset emails sent by the admin appear here.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col">
          <div className="flex gap-2 mb-3">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your.email@example.com"
              onKeyDown={(e) => e.key === 'Enter' && handleCheck()}
            />
            <Button
              onClick={handleCheck}
              disabled={loading}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Mail className="w-4 h-4 mr-1.5" />}
              Check inbox
            </Button>
          </div>

          {emails !== null && (
            <div className="flex-1 overflow-hidden">
              {viewedEmail ? (
                <div className="space-y-3 border rounded-lg p-4 bg-muted/30">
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
                  <div className="flex gap-2 pt-2 border-t">
                    <Button variant="outline" size="sm" onClick={copyToken}>
                      <Copy className="w-3.5 h-3.5 mr-1.5" />
                      {copied ? 'Copied!' : 'Copy content'}
                    </Button>
                    {viewedEmail.type === 'PASSWORD_RESET' && (
                      <Button
                        size="sm"
                        className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
                        onClick={() => { handleClose(); setTimeout(onShowReset, 100) }}
                      >
                        <KeyRound className="w-3.5 h-3.5 mr-1.5" />
                        Reset password now
                      </Button>
                    )}
                  </div>
                </div>
              ) : emails.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <Inbox className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p className="text-sm">This inbox is empty.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[50vh] overflow-y-auto scrollbar-custom pr-1">
                  <p className="text-xs text-muted-foreground">{emails.length} email(s) in inbox</p>
                  {emails.map((e) => {
                    const cfg = typeIcon[e.type]
                    const Icon = cfg.icon
                    return (
                      <button
                        key={e.id}
                        onClick={() => setViewedEmail(e)}
                        className={`w-full text-left p-3 rounded-lg border ${e.read ? 'border-border/40 bg-card/30' : 'border-amber-200 bg-amber-50/40 dark:bg-amber-950/10'} hover:shadow-sm transition-all flex items-start gap-3`}
                      >
                        <div className={`p-2 rounded-lg ${cfg.bg} shrink-0`}>
                          <Icon className={`w-4 h-4 ${cfg.color}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-medium text-sm truncate">{e.subject}</p>
                            {!e.read && <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />}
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

// ----- Register Modal -----
function RegisterModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [showConfirmPwd, setShowConfirmPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [countdown, setCountdown] = useState(3)
  const { toast } = useToast()

  // 3-second countdown then auto-close to return to login
  useEffect(() => {
    if (!success) return
    setCountdown(3)
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          handleClose()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [success])

  async function handleSubmit() {
    if (!name.trim() || !email.trim() || !username.trim() || !password) {
      toast({ title: 'Missing fields', description: 'All fields marked with * are required.', variant: 'destructive' })
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast({ title: 'Invalid email', description: 'Please enter a valid email address.', variant: 'destructive' })
      return
    }
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username.trim())) {
      toast({ title: 'Invalid username', description: 'Username must be 3-30 characters: letters, numbers, dots, underscores, hyphens only.', variant: 'destructive' })
      return
    }
    if (password.length < 6) {
      toast({ title: 'Password too short', description: 'Password must be at least 6 characters.', variant: 'destructive' })
      return
    }
    if (password !== confirmPassword) {
      toast({ title: 'Passwords do not match', description: 'Please re-enter the same password.', variant: 'destructive' })
      return
    }

    setLoading(true)
    try {
      await api.register({ name: name.trim(), email: email.trim(), username: username.trim(), password, phone: phone.trim() || undefined })
      setSuccess(true)
      toast({ title: 'Registration submitted!', description: 'Your account is pending admin approval. You will be notified by email once approved.' })
    } catch (err: any) {
      toast({ title: 'Registration failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  function handleClose() {
    onClose()
    setTimeout(() => {
      setName(''); setEmail(''); setUsername(''); setPassword(''); setConfirmPassword(''); setPhone(''); setSuccess(false)
    }, 300)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !success && handleClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><UserPlus className="w-5 h-5 text-emerald-500" />Member Sign Up</DialogTitle>
          <DialogDescription>Create your account. Choose your own username and password. After sign-up, your account will be <strong>pending admin approval</strong> — you'll be notified by email once approved, then you can log in.</DialogDescription>
        </DialogHeader>
        {success ? (
          <div className="py-6">
            <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 p-5 flex flex-col items-center text-center">
              <CheckCircle2 className="w-12 h-12 text-amber-500 mb-3" />
              <p className="text-lg font-semibold text-amber-700 dark:text-amber-400">Registration Submitted!</p>
              <p className="text-sm text-amber-700 dark:text-amber-400 mt-1.5 max-w-xs">
                Your account is now <strong>pending administrator approval</strong>. You will be notified by email once approved, after which you can log in with the username and password you just chose.
              </p>
              <p className="text-xs text-amber-600 mt-3">Returning to login in <span className="font-bold">{countdown}</span> seconds...</p>
              <div className="w-full bg-amber-200 dark:bg-amber-900 rounded-full h-1.5 mt-3 overflow-hidden">
                <div className="bg-amber-500 h-full transition-all duration-1000 ease-linear" style={{ width: `${((3 - countdown) / 3) * 100}%` }} />
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-3 py-2 max-h-[60vh] overflow-y-auto scrollbar-custom pr-1">
              <div className="space-y-1.5"><Label htmlFor="r-name">Full Name *</Label><Input id="r-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" /></div>
              <div className="space-y-1.5"><Label htmlFor="r-email">Email Address *</Label><Input id="r-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@gmail.com" /></div>
              <div className="space-y-1.5"><Label htmlFor="r-username">Username *</Label><Input id="r-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="jane.doe" /><p className="text-[10px] text-muted-foreground">3-30 chars: letters, numbers, dots, underscores, hyphens.</p></div>
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1.5"><Label htmlFor="r-password">Password *</Label><div className="relative"><Input id="r-password" type={showPwd ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 6 characters" className="pr-10" /><button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">{showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div></div>
                <div className="space-y-1.5"><Label htmlFor="r-confirm">Confirm Password *</Label><div className="relative"><Input id="r-confirm" type={showConfirmPwd ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" className="pr-10" /><button type="button" onClick={() => setShowConfirmPwd(!showConfirmPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">{showConfirmPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button></div>{confirmPassword && password !== confirmPassword && <p className="text-[10px] text-rose-600">Passwords do not match</p>}{confirmPassword && password === confirmPassword && <p className="text-[10px] text-emerald-600">Passwords match</p>}</div>
              </div>
              <div className="space-y-1.5"><Label htmlFor="r-phone">Phone (optional)</Label><Input id="r-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1-555-0100" /></div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={loading} className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white">{loading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <UserPlus className="w-4 h-4 mr-1.5" />}Create Account</Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
