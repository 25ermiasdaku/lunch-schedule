'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Pencil, Trash2, Users2 } from 'lucide-react'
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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { api, type Group, getGroupColorClasses } from '@/lib/api'

interface AdminGroupsProps {
  groups: Group[]
  onRefresh: () => void
}

const COLOR_OPTIONS = [
  { value: 'amber', label: 'Amber' },
  { value: 'rose', label: 'Rose' },
  { value: 'emerald', label: 'Emerald' },
  { value: 'violet', label: 'Violet' },
  { value: 'sky', label: 'Sky' },
  { value: 'orange', label: 'Orange' },
  { value: 'teal', label: 'Teal' },
  { value: 'pink', label: 'Pink' },
]

export function AdminGroups({ groups, onRefresh }: AdminGroupsProps) {
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Group | null>(null)
  const [deleting, setDeleting] = useState<Group | null>(null)
  const [formName, setFormName] = useState('')
  const [formColor, setFormColor] = useState('amber')
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

  function openCreate() {
    setEditing(null)
    setFormName('')
    setFormColor('amber')
    setShowForm(true)
  }

  function openEdit(g: Group) {
    setEditing(g)
    setFormName(g.name)
    setFormColor(g.color)
    setShowForm(true)
  }

  async function handleSave() {
    if (!formName.trim()) {
      toast({ title: 'Missing name', description: 'Group name is required.', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await api.updateGroup(editing.id, { name: formName, color: formColor })
        toast({ title: 'Group updated', description: `${formName} has been updated.` })
      } else {
        await api.createGroup({ name: formName, color: formColor })
        toast({ title: 'Group created', description: `${formName} is ready.` })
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
      await api.deleteGroup(deleting.id)
      toast({ title: 'Group deleted', description: `${deleting.name} has been removed.` })
      setDeleting(null)
      onRefresh()
    } catch (err: any) {
      toast({ title: 'Delete failed', description: err.message, variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Lunch Groups</h3>
          <p className="text-sm text-muted-foreground">{groups.length} group{groups.length !== 1 ? 's' : ''} configured</p>
        </div>
        <Button
          onClick={openCreate}
          className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-md shadow-orange-500/20"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Add Group
        </Button>
      </div>

      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <AnimatePresence>
          {groups.length === 0 ? (
            <Card className="col-span-full border-dashed">
              <CardContent className="py-12 text-center text-muted-foreground">
                No groups yet. Click "Add Group" to create one.
              </CardContent>
            </Card>
          ) : (
            groups.map((g, i) => {
              const colors = getGroupColorClasses(g.color)
              return (
                <motion.div
                  key={g.id}
                  layout
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Card className={`overflow-hidden border-border/60 hover:shadow-lg transition-all`}>
                    <div className={`h-2 bg-gradient-to-r ${colors.gradient}`} />
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className={`p-2.5 rounded-xl bg-gradient-to-br ${colors.gradient} shadow-md`}>
                            <Users2 className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-base">{g.name}</h4>
                            <p className="text-xs text-muted-foreground capitalize">{g.color}</p>
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" onClick={() => openEdit(g)} className="h-8 w-8 p-0">
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleting(g)}
                            className="h-8 w-8 p-0 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-border/40">
                        <span className="text-xs text-muted-foreground">Members</span>
                        <Badge variant="secondary" className="font-mono">{g._count?.members || 0}</Badge>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )
            })
          )}
        </AnimatePresence>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Group' : 'Create New Group'}</DialogTitle>
            <DialogDescription>
              Groups are used to organize members for weekly lunch rotations.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="g-name">Group Name *</Label>
              <Input id="g-name" value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="Group F" />
            </div>
            <div className="space-y-1.5">
              <Label>Color</Label>
              <Select value={formColor} onValueChange={setFormColor}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {COLOR_OPTIONS.map((c) => {
                    const colors = getGroupColorClasses(c.value)
                    return (
                      <SelectItem key={c.value} value={c.value}>
                        <div className="flex items-center gap-2">
                          <span className={`w-3 h-3 rounded-full ${colors.badge.split(' ')[0]}`} />
                          {c.label}
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="pt-2">
              <div className={`rounded-lg p-3 bg-gradient-to-br ${getGroupColorClasses(formColor).gradient} text-white`}>
                <p className="text-sm font-medium">Preview</p>
                <p className="text-xs opacity-90">{formName || 'Group Name'}</p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white"
            >
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Group'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete group?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{deleting?.name}</strong>. Members in this group will become unassigned. This action cannot be undone.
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
