'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  UtensilsCrossed, ShieldCheck, Loader2, Eye, EyeOff, CheckCircle2, AlertCircle, Lock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { api } from '@/lib/api'

interface ForcedCredentialChangeProps {
  defaultUsername: string
  onSuccess: () => void
}

export function ForcedCredentialChange({ defaultUsername, onSuccess }: ForcedCredentialChangeProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newUsername, setNewUsername] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    if (!currentPassword || !newUsername.trim() || !newPassword) {
      toast({ title: 'Missing fields', description: 'All fields marked with * are required.', variant: 'destructive' })
      return
    }

    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(newUsername.trim())) {
      toast({
        title: 'Invalid username',
        description: 'Username must be 3-30 characters: letters, numbers, dots, underscores, hyphens only.',
        variant: 'destructive',
      })
      return
    }

    if (newUsername.trim().toLowerCase() === defaultUsername.toLowerCase()) {
      toast({
        title: 'Username must be different',
        description: 'You cannot reuse the default username. It is being permanently disabled.',
        variant: 'destructive',
      })
      return
    }

    if (newPassword.length < 8) {
      toast({ title: 'Password too short', description: 'New password must be at least 8 characters.', variant: 'destructive' })
      return
    }

    if (newPassword === currentPassword) {
      toast({
        title: 'Password must be different',
        description: 'You cannot reuse the default password. It is being permanently disabled.',
        variant: 'destructive',
      })
      return
    }

    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', description: 'Please re-enter the same password.', variant: 'destructive' })
      return
    }

    setLoading(true)
    try {
      const result = await api.changeCredentials({
        currentPassword,
        newUsername: newUsername.trim(),
        newPassword,
        newName: newName.trim() || undefined,
        newEmail: newEmail.trim() || undefined,
      })
      toast({
        title: 'Credentials changed!',
        description: 'The default username and password are now permanently disabled.',
      })
      onSuccess()
    } catch (err: any) {
      toast({ title: 'Change failed', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-lunch-gradient">
      <div className="flex-1 flex items-center justify-center p-3 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="w-full max-w-lg"
        >
          {/* Header */}
          <div className="text-center mb-6">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', duration: 0.6, delay: 0.1 }}
              className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-orange-500/30 mb-4"
            >
              <ShieldCheck className="w-8 h-8 sm:w-10 sm:h-10 text-white" />
            </motion.div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-amber-700 dark:text-amber-400">
              Change Default Credentials
            </h1>
            <p className="text-sm text-muted-foreground mt-1.5 px-2">
              This is your first login with the default administrator account.
              You must change your username and password before accessing the dashboard.
            </p>
          </div>

          {/* Warning card */}
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 p-3 sm:p-4 mb-4 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm text-amber-800 dark:text-amber-300">
              <p className="font-semibold mb-1">Important — read carefully:</p>
              <ul className="list-disc list-inside space-y-0.5 ml-1">
                <li>The default username <code className="font-mono bg-amber-100 dark:bg-amber-900 px-1 rounded">{defaultUsername}</code> and password will be <strong>permanently disabled</strong> after this change.</li>
                <li>You cannot reuse the default username or password.</li>
                <li>Choose a strong, unique username and password you'll remember.</li>
                <li>This action cannot be undone.</li>
              </ul>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="bg-card/80 backdrop-blur-sm rounded-2xl shadow-xl border border-border/60 p-5 sm:p-6 space-y-4">
            {/* Current password */}
            <div className="space-y-1.5">
              <Label htmlFor="cur-pwd" className="flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" />
                Current (Default) Password *
              </Label>
              <div className="relative">
                <Input
                  id="cur-pwd"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter the default password"
                  className="pr-10"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Divider */}
            <div className="flex items-center gap-2 py-1">
              <div className="flex-1 h-px bg-border" />
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">New Credentials</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            {/* New username */}
            <div className="space-y-1.5">
              <Label htmlFor="new-username">New Username *</Label>
              <Input
                id="new-username"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="e.g. your.name"
                autoComplete="off"
              />
              <p className="text-[10px] text-muted-foreground">
                3-30 characters. Must be different from "{defaultUsername}".
              </p>
            </div>

            {/* New password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-pwd">New Password *</Label>
                <div className="relative">
                  <Input
                    id="new-pwd"
                    type={showNew ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="conf-pwd">Confirm Password *</Label>
                <div className="relative">
                  <Input
                    id="conf-pwd"
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>
            {confirmPassword && newPassword !== confirmPassword && (
              <p className="text-[11px] text-rose-600 -mt-2">✗ Passwords do not match</p>
            )}
            {confirmPassword && newPassword === confirmPassword && newPassword.length >= 8 && (
              <p className="text-[11px] text-emerald-600 -mt-2">✓ Passwords match</p>
            )}

            {/* Optional name + email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="new-name">Full Name (optional)</Label>
                <Input
                  id="new-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Jane Admin"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new-email">Email (optional)</Label>
                <Input
                  id="new-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="jane@example.com"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-orange-500/20"
              size="lg"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              )}
              {loading ? 'Changing credentials...' : 'Change Credentials & Continue'}
            </Button>
          </form>
        </motion.div>
      </div>
    </div>
  )
}
