'use client'

import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  User as UserIcon, Camera, Save, KeyRound, Mail, Phone, Trash2,
  Loader2, CheckCircle2, AlertCircle, Inbox, Eye, EyeOff,
  AlertTriangle, ShieldAlert, X,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import { api, type Member, getGroupColorClasses } from '@/lib/api'

interface MemberAccountProps {
  member: Member
  onUpdated: () => void
  onLogout: () => void
  onOpenMailbox: () => void
}

export function MemberAccount({ member, onUpdated, onLogout, onOpenMailbox }: MemberAccountProps) {
  const [name, setName] = useState(member.name)
  const [username, setUsername] = useState(member.username)
  const [email, setEmail] = useState(member.email || '')
  const [phone, setPhone] = useState(member.phone || '')
  const [avatar, setAvatar] = useState<string | null>(member.avatar || null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)

  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()

  const colors = member.group ? getGroupColorClasses(member.group.color) : null

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file', description: 'Please select an image file.', variant: 'destructive' })
      return
    }
    if (file.size > 1_500_000) {
      toast({ title: 'Image too large', description: 'Please use an image under 1.5MB.', variant: 'destructive' })
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setAvatar(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  async function handleSaveProfile() {
    setSavingProfile(true)
    try {
      await api.updateProfile({
        name,
        username,
        avatar,
      })
      toast({ title: 'Profile updated', description: 'Your changes have been saved.' })
      onUpdated()
    } catch (err: any) {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' })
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
    if (newPassword.length < 6) {
      toast({ title: 'Password too short', description: 'Minimum 6 characters.', variant: 'destructive' })
      return
    }
    setSavingPassword(true)
    try {
      await api.updateProfile({
        currentPassword,
        newPassword,
      })
      toast({ title: 'Password changed', description: 'Your password has been updated. Please use the new password next time you log in.' })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      onUpdated()
    } catch (err: any) {
      toast({ title: 'Change failed', description: err.message, variant: 'destructive' })
    } finally {
      setSavingPassword(false)
    }
  }

  async function handleRemoveAvatar() {
    setAvatar(null)
    setSavingProfile(true)
    try {
      await api.updateProfile({ avatar: null })
      toast({ title: 'Photo removed' })
      onUpdated()
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    } finally {
      setSavingProfile(false)
    }
  }

  // ===== Danger Zone: self-service account deletion =====
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [showDeletePwd, setShowDeletePwd] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function openDeleteDialog() {
    setDeletePassword('')
    setDeleteConfirm('')
    setShowDeletePwd(false)
    setShowDeleteDialog(true)
  }

  async function handleDeleteAccount() {
    if (!deletePassword) {
      toast({ title: 'Password required', description: 'Enter your current password to confirm.', variant: 'destructive' })
      return
    }
    if (deleteConfirm !== 'DELETE') {
      toast({ title: 'Confirmation required', description: 'Please type DELETE in the confirmation field.', variant: 'destructive' })
      return
    }
    setDeleting(true)
    try {
      const result = await api.deleteOwnAccount(deletePassword, deleteConfirm)
      toast({ title: 'Account deleted', description: result.message })
      setShowDeleteDialog(false)
      // Brief delay so the toast can render before we log out
      setTimeout(() => {
        onLogout()
      }, 1200)
    } catch (err: any) {
      toast({ title: 'Deletion failed', description: err.message, variant: 'destructive' })
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Profile Header Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card className={`overflow-hidden border-border/60`}>
          <div className={`bg-gradient-to-r ${colors?.gradient || 'from-amber-400 to-orange-500'} h-20`} />
          <CardContent className="p-6 -mt-12">
            <div className="flex items-end gap-4">
              <div className="relative">
                <div className="w-24 h-24 rounded-full border-4 border-card bg-muted overflow-hidden flex items-center justify-center shadow-md">
                  {avatar ? (
                    <img src={avatar} alt={member.name} className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon className="w-10 h-10 text-muted-foreground" />
                  )}
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full p-0 shadow-md"
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload photo"
                >
                  <Camera className="w-3.5 h-3.5" />
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </div>
              <div className="flex-1 pb-1">
                <h2 className="text-xl font-bold">{member.name}</h2>
                <div className="flex items-center gap-2 flex-wrap mt-1">
                  {member.group && colors && (
                    <Badge className={colors.badge}>{member.group.name}</Badge>
                  )}
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded">@{member.username}</code>
                  <Badge className="bg-emerald-100 text-emerald-700 border-emerald-300" variant="outline">
                    Active
                  </Badge>
                </div>
              </div>
              {avatar && (
                <Button variant="ghost" size="sm" onClick={handleRemoveAvatar} className="text-rose-600 hover:text-rose-700 hover:bg-rose-50">
                  <Trash2 className="w-3.5 h-3.5 mr-1" />
                  Remove photo
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Profile Info */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserIcon className="w-4 h-4 text-amber-500" />
            Profile Information
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="p-name">Full Name</Label>
              <Input id="p-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-username">Username</Label>
              <Input id="p-username" value={username} onChange={(e) => setUsername(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-email">Email (read-only)</Label>
              <Input id="p-email" value={email} disabled className="bg-muted/50" />
              <p className="text-[10px] text-muted-foreground">Email is managed by admin.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="p-phone">Phone (read-only)</Label>
              <Input id="p-phone" value={phone} disabled className="bg-muted/50" />
              <p className="text-[10px] text-muted-foreground">Phone is managed by admin.</p>
            </div>
          </div>
          <Button
            onClick={handleSaveProfile}
            disabled={savingProfile}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
          >
            {savingProfile ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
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
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="cp-current">Current Password</Label>
              <div className="relative">
                <Input
                  id="cp-current"
                  type={showCurrentPwd ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="cp-new">New Password</Label>
                <div className="relative">
                  <Input
                    id="cp-new"
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPwd(!showNewPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="cp-confirm">Confirm New Password</Label>
                <Input
                  id="cp-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>
            </div>
          </div>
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

      {/* Email Inbox Access */}
      <Card className="border-border/60">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Inbox className="w-4 h-4 text-amber-500" />
            Email Inbox
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <p className="text-sm">
                Your registered email: <code className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{email || '—'}</code>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Open your inbox to view credentials, password resets, and notifications sent by admin.
              </p>
            </div>
            <Button variant="outline" onClick={onOpenMailbox}>
              <Inbox className="w-4 h-4 mr-1.5" />
              Open inbox
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ===== DANGER ZONE — Self-service account deletion ===== */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="border-rose-300 dark:border-rose-900/60">
          <CardHeader className="border-b border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20">
            <CardTitle className="flex items-center gap-2 text-base text-rose-700 dark:text-rose-400">
              <AlertTriangle className="w-4 h-4" />
              Danger Zone
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <div className="flex items-start gap-3 mb-4">
              <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-rose-700 dark:text-rose-400">Delete Account Permanently</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Permanently delete your account and all associated data — including your profile, messages, chat history, lunch confirmations, and email inbox. <strong>This action is irreversible</strong> and cannot be undone.
                </p>
                <ul className="text-[11px] text-muted-foreground mt-2 space-y-1 list-disc pl-4">
                  <li>Your username and email will be freed up for re-registration.</li>
                  <li>Group lunch invitations you were part of will remain (only your confirmations are removed).</li>
                  <li>A confirmation email will be sent to your registered email address.</li>
                  <li>You will be logged out immediately after deletion.</li>
                </ul>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={openDeleteDialog}
              className="border-rose-400 text-rose-700 hover:bg-rose-50 hover:text-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40 dark:border-rose-800"
            >
              <Trash2 className="w-4 h-4 mr-1.5" />
              Delete my account
            </Button>
          </CardContent>
        </Card>
      </motion.div>

      {/* Delete Account Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={(o) => !o && !deleting && setShowDeleteDialog(o)}>
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-rose-700 dark:text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              Delete account permanently?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will <strong>permanently delete</strong> your account and all data associated with it. This action <strong>cannot be undone</strong>. To confirm, please enter your current password and type <code className="font-mono bg-rose-100 dark:bg-rose-950/40 px-1 py-0.5 rounded text-rose-700 dark:text-rose-300">DELETE</code> below.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="del-pwd" className="text-rose-700 dark:text-rose-400">Current Password *</Label>
              <div className="relative">
                <Input
                  id="del-pwd"
                  type={showDeletePwd ? 'text' : 'password'}
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="pr-10 border-rose-300 dark:border-rose-900/60 focus-visible:ring-rose-400"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowDeletePwd(!showDeletePwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showDeletePwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[10px] text-muted-foreground">We require your password to verify it's really you.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="del-confirm" className="text-rose-700 dark:text-rose-400">Type DELETE to confirm *</Label>
              <Input
                id="del-confirm"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
                className="font-mono border-rose-300 dark:border-rose-900/60 focus-visible:ring-rose-400"
              />
              <p className="text-[10px] text-muted-foreground">
                {deleteConfirm === 'DELETE'
                  ? <span className="text-rose-600 font-medium">Ready to delete — click the button below to proceed.</span>
                  : <>Type the word <code className="font-mono">DELETE</code> exactly as shown to enable the button.</>
                }
              </p>
            </div>
          </div>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={deleting || !deletePassword || deleteConfirm !== 'DELETE'}
              className="bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {deleting
                ? <><Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> Deleting...</>
                : <><Trash2 className="w-4 h-4 mr-1.5" /> Delete my account permanently</>
              }
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  )
}
