'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  ShieldCheck, Loader2, Eye, EyeOff, Check, Mail, KeyRound, User as UserIcon, LogOut,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/hooks/use-toast'
import { api } from '@/lib/api'

interface AdminAccountProps {
  adminId: string
  onLogout: () => void
}

export function AdminAccount({ adminId, onLogout }: AdminAccountProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const { toast } = useToast()

  // Load admin profile on mount
  useState(() => {
    loadAdmin()
  })

  async function loadAdmin() {
    try {
      const data = await api.listAdmins()
      const me = data.admins.find((a) => a.id === adminId)
      if (me) {
        setName(me.name || '')
        setEmail(me.email || '')
        setUsername(me.username)
      }
    } catch (e: any) {
      toast({ title: 'Failed to load', description: e.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveProfile() {
    setSavingProfile(true)
    try {
      await api.updateAdmin(adminId, { name, email, username })
      toast({ title: 'Profile updated', description: 'Your changes have been saved.' })
      await loadAdmin()
    } catch (e: any) {
      toast({ title: 'Update failed', description: e.message, variant: 'destructive' })
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({ title: 'All fields required', variant: 'destructive' })
      return
    }
    if (newPassword !== confirmPassword) {
      toast({ title: 'Passwords do not match', variant: 'destructive' })
      return
    }
    if (newPassword.length < 8) {
      toast({ title: 'Password too short', description: 'Min 8 characters', variant: 'destructive' })
      return
    }
    setSavingPassword(true)
    try {
      await api.updateAdmin(adminId, { currentPassword, newPassword })
      toast({ title: 'Password changed', description: 'Your password has been updated.' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (e: any) {
      toast({ title: 'Change failed', description: e.message, variant: 'destructive' })
    } finally {
      setSavingPassword(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
      </div>
    )
  }

  return (
    <div className="space-y-4 max-w-2xl mx-auto">
      {/* Profile Header */}
      <Card className="overflow-hidden border-border/60">
        <div className="bg-gradient-to-r from-violet-500 to-purple-500 h-20" />
        <CardContent className="p-6 -mt-12">
          <div className="flex items-end gap-4">
            <div className="w-20 h-20 rounded-full border-4 border-card bg-gradient-to-br from-violet-500 to-purple-500 shadow-md flex items-center justify-center">
              <ShieldCheck className="w-10 h-10 text-white" />
            </div>
            <div className="flex-1 pb-1">
              <h2 className="text-xl font-bold">{name || username}</h2>
              <div className="flex items-center gap-2 flex-wrap mt-1">
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded">@{username}</code>
                <Badge className="bg-violet-100 text-violet-700 border-violet-300" variant="outline">
                  Administrator
                </Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile Info */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserIcon className="w-4 h-4 text-amber-500" />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="a-name">Full Name</Label>
            <Input id="a-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Admin Name" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-username">Username</Label>
            <Input id="a-username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="admin.username" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="a-email">Email Address</Label>
            <Input id="a-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@example.com" />
            <p className="text-[10px] text-muted-foreground">Used for notifications and password resets.</p>
          </div>
          <Button
            onClick={handleSaveProfile}
            disabled={savingProfile}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Check className="w-4 h-4 mr-1.5" />}
            Save Profile
          </Button>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="w-4 h-4 text-amber-500" />
            Change Password
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="a-cur">Current Password</Label>
            <div className="relative">
              <Input
                id="a-cur"
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="pr-10"
              />
              <button type="button" onClick={() => setShowCurrent(!showCurrent)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="a-new">New Password</Label>
              <div className="relative">
                <Input
                  id="a-new"
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowNew(!showNew)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="a-conf">Confirm Password</Label>
              <Input
                id="a-conf"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
              />
            </div>
          </div>
          {confirmPassword && newPassword !== confirmPassword && (
            <p className="text-[11px] text-rose-600">✗ Passwords do not match</p>
          )}
          {confirmPassword && newPassword === confirmPassword && newPassword.length >= 8 && (
            <p className="text-[11px] text-emerald-600">✓ Passwords match</p>
          )}
          <Button
            onClick={handleChangePassword}
            disabled={savingPassword}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
          >
            {savingPassword ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <KeyRound className="w-4 h-4 mr-1.5" />}
            Change Password
          </Button>
        </CardContent>
      </Card>

      {/* Logout */}
      <Card className="border-rose-200 dark:border-rose-900">
        <CardContent className="p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">Sign out</p>
            <p className="text-xs text-muted-foreground">You'll need to log in again.</p>
          </div>
          <Button variant="outline" className="text-rose-600 border-rose-300 hover:bg-rose-50" onClick={onLogout}>
            <LogOut className="w-4 h-4 mr-1.5" />
            Logout
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
