'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, ShieldCheck, Loader2, Mail, KeyRound, Check, Copy, Eye, EyeOff, Crown } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import { api, type AdminRole } from '@/lib/api'

interface AdminAccount {
  id: string
  username: string
  email: string | null
  name: string | null
  adminRole: AdminRole
  isDefaultAdmin: boolean
  createdAt: string
  isSelf: boolean
}

interface AdminAdminsProps {
  currentAdminId: string
  onRefresh: () => void
}

export function AdminAdmins({ currentAdminId, onRefresh }: AdminAdminsProps) {
  const [admins, setAdmins] = useState<AdminAccount[]>([])
  const [canManage, setCanManage] = useState(false) // true if current user is SUPER
  const [currentRole, setCurrentRole] = useState<AdminRole>('ADMIN')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<AdminAccount | null>(null)
  const [deleting, setDeleting] = useState<AdminAccount | null>(null)

  // Create form
  const [fUsername, setFUsername] = useState('')
  const [fPassword, setFPassword] = useState('')
  const [fName, setFName] = useState('')
  const [fEmail, setFEmail] = useState('')
  const [saving, setSaving] = useState(false)

  // Edit form
  const [eName, setEName] = useState('')
  const [eEmail, setEEmail] = useState('')
  const [eUsername, setEUsername] = useState('')
  const [eCurrentPwd, setCurrentPwd] = useState('')
  const [eNewPwd, setENewPwd] = useState('')
  const [showCurrentPwd, setShowCurrentPwd] = useState(false)
  const [showNewPwd, setShowNewPwd] = useState(false)
  const { toast } = useToast()

  async function load() {
    try {
      const data = await api.listAdmins()
      setAdmins(data.admins)
      setCanManage(data.canManage)
      setCurrentRole(data.currentRole)
    } catch (err: any) {
      toast({ title: 'Failed to load admins', description: err.message, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  function openCreate() {
    setEditing(null)
    setFUsername('')
    setFPassword('')
    setFName('')
    setFEmail('')
    setShowForm(true)
  }

  function openEdit(a: AdminAccount) {
    setEditing(a)
    setEName(a.name || '')
    setEEmail(a.email || '')
    setEUsername(a.username)
    setCurrentPwd('')
    setENewPwd('')
    setShowForm(true)
  }

  async function handleSave() {
    setSaving(true)
    try {
      if (editing) {
        const updates: any = { name: eName, email: eEmail, username: eUsername }
        if (eNewPwd) {
          updates.currentPassword = eCurrentPwd
          updates.newPassword = eNewPwd
        }
        await api.updateAdmin(editing.id, updates)
        toast({ title: 'Admin updated' })
      } else {
        if (!fUsername.trim() || !fPassword) {
          toast({ title: 'Username and password required', variant: 'destructive' })
          setSaving(false)
          return
        }
        if (fPassword.length < 8) {
          toast({ title: 'Password too short', description: 'Min 8 characters', variant: 'destructive' })
          setSaving(false)
          return
        }
        await api.createAdmin({
          username: fUsername.trim(),
          password: fPassword,
          name: fName.trim() || undefined,
          email: fEmail.trim() || undefined,
        })
        toast({ title: 'Admin created', description: `${fUsername.trim()} now has admin access (Regular Admin).` })
      }
      setShowForm(false)
      await load()
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Save failed', description: err.message, variant: 'destructive' })
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!deleting) return
    try {
      await api.deleteAdmin(deleting.id)
      toast({ title: 'Admin deleted', description: `${deleting.username} has been removed.` })
      setDeleting(null)
      await load()
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            Administrator Accounts
            {currentRole === 'SUPER' ? (
              <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                <Crown className="w-3 h-3 mr-1" />
                You are Super Admin
              </Badge>
            ) : (
              <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-300">
                <ShieldCheck className="w-3 h-3 mr-1" />
                Regular Admin
              </Badge>
            )}
          </h3>
          <p className="text-sm text-muted-foreground mt-0.5">
            {canManage
              ? `${admins.length} admin${admins.length !== 1 ? 's' : ''} total · ${admins.filter(a => a.adminRole === 'SUPER').length} super · ${admins.filter(a => a.adminRole === 'ADMIN').length} regular`
              : 'You have full access to members, groups, schedule, chat, and payments.'
            }
          </p>
        </div>
        {canManage && (
          <Button
            onClick={openCreate}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Add Admin
          </Button>
        )}
      </div>

      {!canManage && (
        <Card className="border-violet-200 bg-violet-50 dark:bg-violet-950/30">
          <CardContent className="p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-violet-600 shrink-0 mt-0.5" />
            <div className="text-sm text-violet-800 dark:text-violet-400">
              <p className="font-medium">Regular Admin Access</p>
              <p className="mt-0.5 text-xs">
                You have full access to <strong>members, groups, schedule, chat, and payments</strong>. To communicate with a Super Admin, use the <strong>Admin Chat</strong> tab or submit a <strong>Report</strong>. Only Super Admins can create or manage administrator accounts.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="text-center py-8 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mx-auto" />
        </div>
      ) : (
        <div className="grid gap-3">
          <AnimatePresence>
            {admins.map((a, i) => {
              const isSuper = a.adminRole === 'SUPER'
              return (
                <motion.div
                  key={a.id}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className={`border-border/60 ${isSuper ? 'ring-1 ring-amber-300/60' : ''}`}>
                    <CardContent className="p-4 flex items-center gap-3 flex-wrap">
                      <div className={`p-2.5 rounded-xl shadow-md ${isSuper ? 'bg-gradient-to-br from-amber-500 to-orange-500' : 'bg-gradient-to-br from-violet-500 to-purple-500'}`}>
                        {isSuper ? <Crown className="w-5 h-5 text-white" /> : <ShieldCheck className="w-5 h-5 text-white" />}
                      </div>
                      <div className="flex-1 min-w-[200px]">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-medium">{a.name || a.username}</p>
                          <code className="text-xs bg-muted px-1.5 py-0.5 rounded">@{a.username}</code>
                          {isSuper ? (
                            <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0">
                              <Crown className="w-3 h-3 mr-1" />
                              Super Admin
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="bg-violet-50 text-violet-700 border-violet-300">
                              <ShieldCheck className="w-3 h-3 mr-1" />
                              Admin
                            </Badge>
                          )}
                          {a.isSelf && (
                            <Badge className="bg-emerald-100 text-emerald-700 border-emerald-300" variant="outline">You</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          {a.email && (
                            <span className="flex items-center gap-1">
                              <Mail className="w-3 h-3" />
                              {a.email}
                            </span>
                          )}
                          <span>Added {new Date(a.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        {/* Edit: SUPER can edit anyone; ADMIN can edit only themselves */}
                        {(canManage || a.isSelf) ? (
                          <Button variant="ghost" size="sm" onClick={() => openEdit(a)} title={a.isSelf ? 'Edit my profile' : 'Edit admin'}>
                            <Pencil className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" disabled title="Only Super Admins can edit other admins">
                            <Pencil className="w-4 h-4 opacity-30" />
                          </Button>
                        )}
                        {/* Delete: SUPER only, never self */}
                        {canManage ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleting(a)}
                            disabled={a.isSelf}
                            title={a.isSelf ? 'You cannot delete your own account' : 'Delete admin'}
                            className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" disabled title="Only Super Admins can delete admins">
                            <Trash2 className="w-4 h-4 opacity-30" />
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

      {/* Create/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-violet-500" />
              {editing ? (editing.isSelf ? 'Edit My Profile' : 'Edit Admin Account') : 'Create New Admin'}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? 'Update profile, username, or password. Current password required to change password.'
                : 'Create a new Regular Admin account. New admins can manage members, groups, schedule, chat, and payments — but cannot create or delete other admins.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {editing ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="e-name">Name</Label>
                  <Input id="e-name" value={eName} onChange={(e) => setEName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="e-username">Username</Label>
                  <Input id="e-username" value={eUsername} onChange={(e) => setEUsername(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="e-email">Email</Label>
                  <Input id="e-email" type="email" value={eEmail} onChange={(e) => setEEmail(e.target.value)} />
                </div>
                <div className="pt-2 border-t">
                  <p className="text-xs font-medium text-muted-foreground mb-2">Change Password (optional)</p>
                  <div className="space-y-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="e-current">Current Password</Label>
                      <div className="relative">
                        <Input
                          id="e-current"
                          type={showCurrentPwd ? 'text' : 'password'}
                          value={eCurrentPwd}
                          onChange={(e) => setCurrentPwd(e.target.value)}
                          placeholder="Required to change password"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                        >
                          {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="e-new">New Password</Label>
                      <div className="relative">
                        <Input
                          id="e-new"
                          type={showNewPwd ? 'text' : 'password'}
                          value={eNewPwd}
                          onChange={(e) => setENewPwd(e.target.value)}
                          placeholder="Min 8 characters"
                          className="pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPwd(!showNewPwd)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                        >
                          {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="f-username">Username *</Label>
                  <Input id="f-username" value={fUsername} onChange={(e) => setFUsername(e.target.value)} placeholder="admin2" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="f-password">Password *</Label>
                  <Input
                    id="f-password"
                    type="password"
                    value={fPassword}
                    onChange={(e) => setFPassword(e.target.value)}
                    placeholder="Min 8 characters"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="f-name">Name</Label>
                    <Input id="f-name" value={fName} onChange={(e) => setFName(e.target.value)} placeholder="Jane Admin" />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="f-email">Email</Label>
                    <Input id="f-email" type="email" value={fEmail} onChange={(e) => setFEmail(e.target.value)} placeholder="jane@example.com" />
                  </div>
                </div>
                <div className="rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground flex items-start gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>
                    New admins are created as <strong>Regular Admins</strong>. They cannot create, edit, or delete other admins — only <strong>Super Admins</strong> can do that.
                  </span>
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
            >
              {saving ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Check className="w-4 h-4 mr-1" />}
              {editing ? 'Save Changes' : 'Create Admin'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete admin account?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleting?.name || deleting?.username}</strong> (@{deleting?.username}){deleting?.adminRole === 'SUPER' ? ', a Super Admin' : ''}. They will no longer be able to log in. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-rose-500 hover:bg-rose-600 text-white"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
