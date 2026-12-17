'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Search, Pencil, Trash2, KeyRound, Copy, Check, Mail, Phone, Send, ChevronDown, CheckCircle2, XCircle, PauseCircle, Crown, ShieldCheck, Loader2 } from 'lucide-react'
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
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useToast } from '@/hooks/use-toast'
import { api, type Member, type Group, getGroupColorClasses } from '@/lib/api'

interface AdminMembersProps {
  members: Member[]
  groups: Group[]
  onRefresh: () => void
  isSuperAdmin?: boolean  // true if current admin can promote members to admin
}

export function AdminMembers({ members, groups, onRefresh, isSuperAdmin = false }: AdminMembersProps) {
  const [search, setSearch] = useState('')
  const [filterGroup, setFilterGroup] = useState<string>('all')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Member | null>(null)
  const [deleting, setDeleting] = useState<Member | null>(null)
  const [regenerateFor, setRegenerateFor] = useState<Member | null>(null)
  const [newPassword, setNewPassword] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortBy, setSortBy] = useState('created')
  const [promoting, setPromoting] = useState<Member | null>(null)
  // Promote form state
  const [promotePassword, setPromotePassword] = useState('')
  const [promoteSubmitting, setPromoteSubmitting] = useState(false)
  const [promoteResult, setPromoteResult] = useState<{ message: string; username: string; password: string | null; delivered: boolean; email: string | null } | null>(null)
  const { toast } = useToast()

  // Form state
  const [formName, setFormName] = useState('')
  const [formUsername, setFormUsername] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formGroupId, setFormGroupId] = useState('none')
  const [formPassword, setFormPassword] = useState('')
  const [saving, setSaving] = useState(false)

  const filtered = (members || [])
    .filter((m) => {
      const matchSearch =
        !search ||
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.username.toLowerCase().includes(search.toLowerCase()) ||
        (m.email || '').toLowerCase().includes(search.toLowerCase())
      const matchGroup = filterGroup === 'all' || m.groupId === filterGroup
      const memberStatus = (m as any).status || 'APPROVED'
      const matchStatus = filterStatus === 'all' ||
        (filterStatus === 'active' && memberStatus === 'APPROVED') ||
        (filterStatus === 'inactive' && memberStatus === 'REJECTED') ||
        (filterStatus === 'suspended' && memberStatus === 'SUSPENDED') ||
        (filterStatus === 'pending' && memberStatus === 'PENDING')
      return matchSearch && matchGroup && matchStatus
    })
    .sort((a, b) => {
      if (sortBy === 'created') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      if (sortBy === 'modified') return new Date((b as any).updatedAt || b.createdAt).getTime() - new Date((a as any).updatedAt || a.createdAt).getTime()
      return 0
    })

  function openCreate() {
    setEditing(null)
    setFormName('')
    setFormUsername('')
    setFormEmail('')
    setFormPhone('')
    setFormGroupId('none')
    setFormPassword('')
    setShowForm(true)
  }

  function openEdit(member: Member) {
    setEditing(member)
    setFormName(member.name)
    setFormUsername(member.username)
    setFormEmail(member.email || '')
    setFormPhone(member.phone || '')
    setFormGroupId(member.groupId || 'none')
    setFormPassword('')
    setShowForm(true)
  }

  async function handleSave() {
    if (!formName.trim() || !formUsername.trim()) {
      toast({ title: 'Missing fields', description: 'Name and username are required.', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await api.updateMember(editing.id, {
          name: formName,
          username: formUsername,
          email: formEmail || undefined,
          phone: formPhone || undefined,
          groupId: formGroupId === 'none' ? '' : formGroupId,
        })
        toast({ title: 'Member updated', description: `${formName} has been updated.` })
      } else {
        const result = await api.createMember({
          name: formName,
          username: formUsername,
          email: formEmail || undefined,
          phone: formPhone || undefined,
          groupId: formGroupId === 'none' ? undefined : formGroupId,
          password: formPassword || undefined,
        })
        toast({
          title: 'Member created',
          description: result.generatedPassword
            ? `${formName}'s password: ${result.generatedPassword}${formEmail ? ' (also emailed)' : ''}`
            : `${formName} has been created.`,
        })
      }
      setShowForm(false)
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
      await api.deleteMember(deleting.id)
      toast({ title: 'Member deleted', description: `${deleting.name} has been removed.` })
      setDeleting(null)
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' })
    }
  }

  async function handleRegenerate() {
    if (!regenerateFor) return
    try {
      const result = await api.regeneratePassword(regenerateFor.id)
      setNewPassword(result.password)
      toast({
        title: 'Password regenerated',
        description: result.emailed
          ? `New password emailed to ${result.email}`
          : 'New password generated below.',
      })
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    }
  }

  async function handleStatusChange(member: Member, newStatus: string) {
    try {
      await api.updateMember(member.id, { status: newStatus })
      const labels: Record<string, string> = { APPROVED: 'Active', SUSPENDED: 'Suspended', REJECTED: 'Inactive', PENDING: 'Pending' }
      toast({
        title: `Member set to ${labels[newStatus]}`,
        description: `${member.name} is now ${labels[newStatus].toLowerCase()}.`,
      })
      onRefresh()
    } catch (e: any) {
      toast({ title: 'Failed', description: e.message, variant: 'destructive' })
    }
  }

  async function handleApprove(member: Member) {
    try {
      const result = await api.approveMember(member.id, member.groupId || undefined)
      toast({
        title: 'Member approved',
        description: result.message,
      })
      onRefresh()
    } catch (e: any) {
      toast({ title: 'Approval failed', description: e.message, variant: 'destructive' })
    }
  }

  async function handleSendCredentials(member: Member) {
    if (!member.email) {
      toast({ title: 'No email on file', description: 'This member has no email address.', variant: 'destructive' })
      return
    }
    try {
      const result = await api.sendCredentials(member.id)
      toast({
        title: 'Credentials sent',
        description: result.message,
      })
    } catch (err: any) {
      toast({ title: 'Failed', description: err.message, variant: 'destructive' })
    }
  }

  function openPromote(member: Member) {
    setPromoting(member)
    setPromotePassword('')
    setPromoteResult(null)
  }

  async function handlePromote() {
    if (!promoting) return
    if (promotePassword && promotePassword.length < 8) {
      toast({ title: 'Password too short', description: 'Admin password must be at least 8 characters.', variant: 'destructive' })
      return
    }
    setPromoteSubmitting(true)
    try {
      const result = await api.promoteMemberToAdmin({
        memberId: promoting.id,
        password: promotePassword || undefined,
        name: promoting.name,
        email: promoting.email || undefined,
      })
      setPromoteResult({
        message: result.message,
        username: result.admin.username,
        password: result.generatedPassword,
        delivered: result.delivered,
        email: result.email,
      })
      toast({ title: 'Member promoted to admin', description: result.message })
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Promotion failed', description: err.message, variant: 'destructive' })
    } finally {
      setPromoteSubmitting(false)
    }
  }

  function copyPassword() {
    if (!newPassword) return
    navigator.clipboard.writeText(newPassword)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search members..."
              className="pl-9 w-48"
            />
          </div>
          <Select value={filterGroup} onValueChange={setFilterGroup}>
            <SelectTrigger className="w-36"><SelectValue placeholder="All groups" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All groups</SelectItem>
              {groups.map((g) => (
                <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32"><SelectValue placeholder="All status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="suspended">Suspended</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={setSortBy}>
            <SelectTrigger className="w-36"><SelectValue placeholder="Sort by" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="created">Created At</SelectItem>
              <SelectItem value="modified">Last Modified</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button
          onClick={openCreate}
          className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-orange-500/20"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add Member
        </Button>
      </div>

      {/* Table */}
      <Card className="border-border/60">
        <CardContent className="p-0">
          <div className="overflow-x-auto scrollbar-custom">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead className="w-[60px]">#</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Username</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="hidden xl:table-cell">Created At</TableHead>
                  <TableHead className="hidden xl:table-cell">Last Modified</TableHead>
                  <TableHead>Group</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                        No members found. Click "Add Member" to create one.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((m, idx) => {
                      const colors = m.group ? getGroupColorClasses(m.group.color) : null
                      return (
                        <motion.tr
                          key={m.id}
                          layout
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="border-b border-border/40 hover:bg-muted/30 transition-colors"
                        >
                          <TableCell className="font-mono text-xs text-muted-foreground">{idx + 1}</TableCell>
                          <TableCell className="font-medium">
                            <div className="flex items-center gap-2">
                              {m.avatar ? (
                                <img src={m.avatar} alt={m.name} className="w-8 h-8 rounded-full object-cover ring-1 ring-border" />
                              ) : (
                                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center text-white text-xs font-bold">
                                  {m.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                              {m.name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <code className="text-xs bg-muted px-1.5 py-0.5 rounded">{m.username}</code>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs space-y-0.5">
                              {m.email && (
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Mail className="w-3 h-3" />
                                  <span>{m.email}</span>
                                </div>
                              )}
                              {m.phone && (
                                <div className="flex items-center gap-1 text-muted-foreground">
                                  <Phone className="w-3 h-3" />
                                  <span>{m.phone}</span>
                                </div>
                              )}
                              {!m.email && !m.phone && <span className="text-muted-foreground">—</span>}
                            </div>
                          </TableCell>
                          <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                            {m.createdAt ? new Date(m.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                          </TableCell>
                          <TableCell className="hidden xl:table-cell text-xs text-muted-foreground">
                            {m.updatedAt ? new Date(m.updatedAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                          </TableCell>
                          <TableCell>
                            {m.group && colors ? (
                              <Badge className={`${colors.badge} border-0`}>{m.group.name}</Badge>
                            ) : (
                              <Badge variant="outline">Unassigned</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            {(() => {
                              const status = (m as any).status || 'APPROVED'
                              const statusConfig: Record<string, { label: string; className: string }> = {
                                APPROVED: { label: 'Active', className: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
                                PENDING: { label: 'Pending', className: 'bg-amber-100 text-amber-700 border-amber-300' },
                                SUSPENDED: { label: 'Suspended', className: 'bg-gray-200 text-gray-700 border-gray-400' },
                                REJECTED: { label: 'Inactive', className: 'bg-rose-100 text-rose-700 border-rose-300' },
                              }
                              const cfg = statusConfig[status] || statusConfig.APPROVED
                              return <Badge className={cfg.className} variant="outline">{cfg.label}</Badge>
                            })()}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleSendCredentials(m)}
                                title="Send credentials to email"
                                disabled={!m.email}
                                className={!m.email ? 'opacity-40' : ''}
                              >
                                <Send className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setRegenerateFor(m)
                                  setNewPassword(null)
                                }}
                                title="Regenerate password"
                              >
                                <KeyRound className="w-4 h-4" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => openEdit(m)} title="Edit">
                                <Pencil className="w-4 h-4" />
                              </Button>
                              {isSuperAdmin && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openPromote(m)}
                                  title="Promote to Admin"
                                  className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                                >
                                  <Crown className="w-4 h-4" />
                                </Button>
                              )}
                              {(() => {
                                const ms = (m as any).status || 'APPROVED'
                                // For pending members, show a prominent Approve button
                                if (ms === 'PENDING') {
                                  return (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleApprove(m)}
                                      title="Approve member"
                                      className="text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 font-medium"
                                    >
                                      <CheckCircle2 className="w-4 h-4 mr-1" />
                                      Approve
                                    </Button>
                                  )
                                }
                                // For non-pending members, show a 3-way status dropdown
                                const statusConfig: Record<string, { label: string; icon: any; className: string }> = {
                                  APPROVED: { label: 'Active', icon: CheckCircle2, className: 'text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50' },
                                  SUSPENDED: { label: 'Suspended', icon: PauseCircle, className: 'text-gray-600 hover:text-gray-700 hover:bg-gray-50' },
                                  REJECTED: { label: 'Inactive', icon: XCircle, className: 'text-rose-600 hover:text-rose-700 hover:bg-rose-50' },
                                }
                                const cfg = statusConfig[ms] || statusConfig.APPROVED
                                const StatusIcon = cfg.icon
                                return (
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="sm" title="Change status" className={cfg.className}>
                                        <StatusIcon className="w-4 h-4" />
                                        <span className="hidden sm:inline ml-1 text-xs">{cfg.label}</span>
                                        <ChevronDown className="w-3 h-3 ml-0.5 opacity-60" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className="w-44">
                                      <DropdownMenuLabel className="text-xs text-muted-foreground">Set status</DropdownMenuLabel>
                                      <DropdownMenuSeparator />
                                      <DropdownMenuItem
                                        disabled={ms === 'APPROVED'}
                                        onClick={() => handleStatusChange(m, 'APPROVED')}
                                        className="cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600" />
                                        <span>Active</span>
                                        {ms === 'APPROVED' && <Check className="w-3 h-3 ml-auto" />}
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        disabled={ms === 'SUSPENDED'}
                                        onClick={() => handleStatusChange(m, 'SUSPENDED')}
                                        className="cursor-pointer"
                                      >
                                        <PauseCircle className="w-4 h-4 mr-2 text-gray-600" />
                                        <span>Suspended</span>
                                        {ms === 'SUSPENDED' && <Check className="w-3 h-3 ml-auto" />}
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        disabled={ms === 'REJECTED'}
                                        onClick={() => handleStatusChange(m, 'REJECTED')}
                                        className="cursor-pointer"
                                      >
                                        <XCircle className="w-4 h-4 mr-2 text-rose-600" />
                                        <span>Inactive</span>
                                        {ms === 'REJECTED' && <Check className="w-3 h-3 ml-auto" />}
                                      </DropdownMenuItem>
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                )
                              })()}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDeleting(m)}
                                title="Delete"
                                className="text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </motion.tr>
                      )
                    })
                  )}
                </AnimatePresence>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Member' : 'Add New Member'}</DialogTitle>
            <DialogDescription>
              {editing
                ? 'Update member information.'
                : 'A secure password will be auto-generated if left blank.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="f-name">Full Name *</Label>
              <Input id="f-name" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Jane Doe" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="f-username">Username *</Label>
              <Input id="f-username" value={formUsername} onChange={(e) => setFormUsername(e.target.value)} placeholder="jane" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="f-email">Email</Label>
                <Input id="f-email" type="email" value={formEmail} onChange={(e) => setFormEmail(e.target.value)} placeholder="jane@lunch.app" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="f-phone">Phone</Label>
                <Input id="f-phone" value={formPhone} onChange={(e) => setFormPhone(e.target.value)} placeholder="+1-555-0100" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Group</Label>
              <Select value={formGroupId} onValueChange={setFormGroupId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No group</SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {!editing && (
              <div className="space-y-1.5">
                <Label htmlFor="f-pwd">Password (optional)</Label>
                <Input id="f-pwd" value={formPassword} onChange={(e) => setFormPassword(e.target.value)} placeholder="Auto-generated if empty" />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Member'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete member?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleting?.name}</strong> ({deleting?.username}) and all their messages and confirmations. This action cannot be undone.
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

      {/* Regenerate password */}
      <Dialog open={!!regenerateFor} onOpenChange={(o) => !o && setRegenerateFor(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Regenerate Password</DialogTitle>
            <DialogDescription>
              A new password will be generated for <strong>{regenerateFor?.name}</strong>. Make sure to share it securely.
            </DialogDescription>
          </DialogHeader>
          {newPassword ? (
            <div className="space-y-3 py-2">
              <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <code className="text-lg font-mono font-bold text-amber-700 dark:text-amber-400">{newPassword}</code>
                  <Button size="sm" variant="outline" onClick={copyPassword}>
                    {copied ? <Check className="w-3.5 h-3.5 mr-1" /> : <Copy className="w-3.5 h-3.5 mr-1" />}
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>
              </div>
              {regenerateFor?.email && (
                <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 p-2.5 text-xs text-emerald-700 dark:text-emerald-400 flex items-start gap-2">
                  <Send className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>
                    A copy of these credentials has been emailed to <code className="font-mono">{regenerateFor.email}</code>.
                    The member can view it from the login page by clicking "Open my email inbox".
                  </span>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                Store this password safely. The old password is no longer valid.
              </p>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-2">
              Click the button below to generate a new password.
            </p>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegenerateFor(null)}>Close</Button>
            <Button
              onClick={handleRegenerate}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
            >
              <KeyRound className="w-4 h-4 mr-1.5" />
              {newPassword ? 'Regenerate Again' : 'Generate New Password'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Promote Member to Admin (SUPER only) */}
      <Dialog open={!!promoting} onOpenChange={(o) => !o && setPromoting(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="w-5 h-5 text-amber-500" />
              Promote to Admin
            </DialogTitle>
            <DialogDescription>
              Promote <strong>{promoting?.name}</strong> (@{promoting?.username}) to an administrator account. They will keep their member account and gain a separate admin login. The new admin will be a <strong>Regular Admin</strong> (cannot manage other admins).
            </DialogDescription>
          </DialogHeader>
          {promoteResult ? (
            <div className="space-y-3 py-2">
              <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 p-3">
                <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 mb-2 flex items-center gap-1.5">
                  <Crown className="w-4 h-4" />
                  Member promoted to admin
                </p>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">New admin username:</span>
                    <code className="text-sm font-mono font-bold text-amber-700 dark:text-amber-400">{promoteResult.username}</code>
                  </div>
                  {promoteResult.password && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">Temporary password:</span>
                      <div className="flex items-center gap-2">
                        <code className="text-sm font-mono font-bold text-amber-700 dark:text-amber-400">{promoteResult.password}</code>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-2"
                          onClick={() => {
                            navigator.clipboard.writeText(promoteResult.password || '')
                            setCopied(true)
                            setTimeout(() => setCopied(false), 1500)
                          }}
                        >
                          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {promoteResult.delivered && promoteResult.email
                  ? `Credentials emailed to ${promoteResult.email}.`
                  : 'Email delivery not confirmed. Share the credentials above with the new admin.'}
              </p>
              <Button className="w-full" onClick={() => setPromoting(null)}>Done</Button>
            </div>
          ) : (
            <>
              <div className="space-y-3 py-2">
                <div className="space-y-1.5">
                  <Label htmlFor="promote-pwd">Admin Password (optional)</Label>
                  <Input
                    id="promote-pwd"
                    type="password"
                    value={promotePassword}
                    onChange={(e) => setPromotePassword(e.target.value)}
                    placeholder="Leave blank to auto-generate (min 8 chars)"
                  />
                  <p className="text-[10px] text-muted-foreground">
                    If left blank, a secure temporary password will be generated and shown to you.
                  </p>
                </div>
                <div className="rounded-lg bg-muted/60 p-2.5 text-xs text-muted-foreground flex items-start gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>
                    The member keeps their existing member account. They will log in to the admin dashboard with username <code className="font-mono">{promoting?.username}</code> and the password above (or a generated one). They cannot create or delete other admins — only <strong>Super Admins</strong> can.
                  </span>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setPromoting(null)}>Cancel</Button>
                <Button
                  onClick={handlePromote}
                  disabled={promoteSubmitting}
                  className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
                >
                  {promoteSubmitting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Crown className="w-4 h-4 mr-1" />}
                  Promote to Admin
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
