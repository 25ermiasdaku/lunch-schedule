'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MessageSquare, Send, Search, ArrowLeft, Loader2, Check, CheckCheck,
  Pencil, Trash2, X, Paperclip, Reply,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import {
  api, type ChatContact, type ChatMessage, getGroupColorClasses,
} from '@/lib/api'

interface AdminChatProps {
  adminId: string
}

export function AdminChat({ adminId }: AdminChatProps) {
  const [others, setOthers] = useState<ChatContact[]>([])
  const [totalUnread, setTotalUnread] = useState(0)
  const [search, setSearch] = useState('')
  const [activeContactId, setActiveContactId] = useState<string | null>(null)
  const [activeContact, setActiveContact] = useState<ChatContact | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [otherInfo, setOtherInfo] = useState<{
    id: string; name: string; username: string; avatar?: string | null; group: any
  } | null>(null)
  const [input, setInput] = useState('')
  const [loadingContacts, setLoadingContacts] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const pollRef = useRef<NodeJS.Timeout | null>(null)
  const activeContactIdRef = useRef<string | null>(null)
  const { toast } = useToast()

  useEffect(() => { activeContactIdRef.current = activeContactId }, [activeContactId])

  const loadContacts = useCallback(async () => {
    try {
      const data = await api.adminChatContacts()
      setOthers(data.contacts.others)
      setTotalUnread(data.totalUnread)
      if (activeContactIdRef.current) {
        const updated = data.contacts.others.find(c => c.id === activeContactIdRef.current)
        if (updated) setActiveContact(updated)
      }
    } catch { /* silent */ } finally { setLoadingContacts(false) }
  }, [])

  const loadMessages = useCallback(async (withId: string, isFirst: boolean) => {
    try {
      if (isFirst) setLoadingMessages(true)
      const data = await api.adminChatMessages(withId)
      setMessages(data.messages)
      setOtherInfo(data.other)
    } catch { /* silent */ } finally { setLoadingMessages(false) }
  }, [])

  useEffect(() => {
    loadContacts()
    const interval = setInterval(loadContacts, 15000)
    return () => clearInterval(interval)
  }, [loadContacts])

  useEffect(() => {
    if (!activeContactId) { setMessages([]); setOtherInfo(null); return }
    shouldAutoScrollRef.current = true
    loadMessages(activeContactId, true)
    const interval = setInterval(() => loadMessages(activeContactIdRef.current || activeContactId, false), 4000)
    return () => clearInterval(interval)
  }, [activeContactId, loadMessages])

  const shouldAutoScrollRef = useRef(true)
  useEffect(() => {
    if (messages.length > 0) requestAnimationFrame(() => scrollToBottom())
  }, [messages])

  function scrollToBottom() {
    if (!shouldAutoScrollRef.current) return
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  async function handleSend() {
    const content = input.trim()
    if (!content || !activeContactId || sending) return
    setInput(''); setReplyTo(null); setSending(true); shouldAutoScrollRef.current = true
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    setMessages(prev => [...prev, { id: tempId, content, fromMe: true, read: false, createdAt: new Date().toISOString() }])
    try {
      const result = await api.adminChatSend(activeContactId, content)
      setMessages(prev => prev.map(m => m.id === tempId ? result.message : m))
      await loadContacts()
    } catch (e: any) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      setInput(content)
      toast({ title: 'Send failed', description: e.message, variant: 'destructive' })
    } finally { setSending(false) }
  }

  async function handleEdit() {
    if (!editingId || !editContent.trim()) return
    try {
      const result = await api.editChatMessage(editingId, editContent.trim())
      setMessages(prev => prev.map(m => m.id === editingId ? result.message : m))
      setEditingId(null); setEditContent('')
      toast({ title: 'Message updated' })
    } catch (e: any) {
      toast({ title: 'Edit failed', description: e.message, variant: 'destructive' })
    }
  }

  async function handleDelete() {
    if (!deletingId) return
    try {
      await api.deleteChatMessage(deletingId)
      setMessages(prev => prev.filter(m => m.id !== deletingId))
      setDeletingId(null)
      toast({ title: 'Message deleted' })
    } catch (e: any) {
      toast({ title: 'Delete failed', description: e.message, variant: 'destructive' })
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const showThread = activeContactId && otherInfo
  const filtered = others.filter(c => !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.username?.toLowerCase().includes(search.toLowerCase()))

  return (
    <Card className="border-border/60 overflow-hidden">
      <CardHeader className="border-b border-border/60 pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2"><MessageSquare className="w-4 h-4 text-amber-500" />Admin Chat</span>
          {totalUnread > 0 && <Badge className="bg-rose-500 text-white">{totalUnread} unread</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex h-[500px] sm:h-[600px]">
          {/* Contacts */}
          <div className={`${showThread ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 border-r border-border/60 bg-card/30`}>
            <div className="p-3 border-b border-border/60">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search members..." className="h-9 pl-8 text-sm bg-background" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-custom min-h-0">
              {loadingContacts ? (
                <div className="p-4 text-center text-xs text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin mx-auto mb-1" />Loading...</div>
              ) : (
                <div className="space-y-1 p-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1.5">All Members ({filtered.length})</p>
                  {filtered.map((c) => {
                    const colors = c.group ? getGroupColorClasses(c.group.color) : null
                    return (
                      <button key={c.id} onClick={() => { setActiveContactId(c.id); setActiveContact(c) }} className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-all ${activeContactId === c.id ? 'bg-amber-100 dark:bg-amber-950/30 ring-1 ring-amber-200' : 'hover:bg-muted/60'}`}>
                        <div className="relative shrink-0">
                          <Avatar className="w-11 h-11 ring-1 ring-background">
                            {c.avatar ? <img src={c.avatar} alt={c.name} className="w-full h-full object-cover" /> : <AvatarFallback className={`bg-gradient-to-br ${colors?.gradient || 'from-amber-400 to-orange-500'} text-white text-sm font-semibold`}>{c.name.charAt(0).toUpperCase()}</AvatarFallback>}
                          </Avatar>
                          {c.unreadCount > 0 && <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 ring-2 ring-card">{c.unreadCount > 9 ? '9+' : c.unreadCount}</span>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2"><p className={`font-medium text-sm truncate ${c.unreadCount > 0 ? 'text-foreground' : 'text-foreground/90'}`}>{c.name}</p>{c.lastMessage && <span className={`text-[10px] shrink-0 ${c.unreadCount > 0 ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}`}>{formatTime(c.lastMessage.createdAt)}</span>}</div>
                          <p className={`text-xs truncate mt-0.5 ${c.unreadCount > 0 ? 'text-foreground/80 font-medium' : 'text-muted-foreground'}`}>{c.lastMessage ? (c.lastMessage.fromMe ? 'You: ' : '') + c.lastMessage.content : (c.group ? c.group.name : 'Tap to start chatting')}</p>
                        </div>
                      </button>
                    )
                  })}
                  {filtered.length === 0 && <p className="text-center text-xs text-muted-foreground py-6">No members found</p>}
                </div>
              )}
            </div>
          </div>
          {/* Thread */}
          <div className={`${showThread ? 'flex' : 'hidden md:flex'} flex-col flex-1 bg-background`}>
            {showThread ? (
              <>
                <div className="flex items-center gap-3 p-3 border-b border-border/60">
                  <Button variant="ghost" size="sm" className="md:hidden h-8 w-8 p-0" onClick={() => { setActiveContactId(null); setActiveContact(null) }}><ArrowLeft className="w-4 h-4" /></Button>
                  <Avatar className="w-10 h-10 ring-2 ring-background">{otherInfo.avatar ? <img src={otherInfo.avatar} alt={otherInfo.name} className="w-full h-full object-cover" /> : <AvatarFallback className="bg-gradient-to-br from-amber-400 to-orange-500 text-white text-sm font-semibold">{otherInfo.name.charAt(0).toUpperCase()}</AvatarFallback>}</Avatar>
                  <div className="flex-1 min-w-0"><p className="font-semibold text-sm truncate">{otherInfo.name}</p><p className="text-[11px] text-muted-foreground truncate">@{otherInfo.username}{otherInfo.group && ` · ${otherInfo.group.name}`}</p></div>
                </div>
                <div className="flex-1 overflow-y-auto scrollbar-custom px-4 py-4 bg-gradient-to-b from-muted/10 to-background">
                  {loadingMessages ? <div className="flex items-center justify-center h-full text-xs text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin mr-1.5" />Loading...</div>
                  : messages.length === 0 ? <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground py-8"><div className="p-4 rounded-full bg-muted/40 mb-3"><MessageSquare className="w-7 h-7 opacity-40" /></div><p className="text-sm font-medium">No messages yet</p><p className="text-xs mt-1 max-w-[280px]">Send the first message to start a conversation with {otherInfo.name.split(' ')[0]}.</p></div>
                  : (
                    <div className="space-y-1.5 max-w-3xl mx-auto">
                      {messages.map((m, idx) => {
                        const prev = messages[idx - 1]; const next = messages[idx + 1]
                        const showDate = !prev || new Date(prev.createdAt).toDateString() !== new Date(m.createdAt).toDateString()
                        const isFirstInGroup = !prev || prev.fromMe !== m.fromMe || new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() > 2 * 60 * 1000 || showDate
                        const isLastInGroup = !next || next.fromMe !== m.fromMe || new Date(next.createdAt).getTime() - new Date(m.createdAt).getTime() > 2 * 60 * 1000
                        return (
                          <div key={m.id}>
                            {showDate && <div className="flex items-center my-4"><div className="flex-1 h-px bg-border/60" /><span className="px-3 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{formatDateSeparator(m.createdAt)}</span><div className="flex-1 h-px bg-border/60" /></div>}
                            {editingId === m.id ? (
                              <div className={`flex ${m.fromMe ? 'justify-end' : 'justify-start'}`}>
                                <div className="max-w-[75%] space-y-1">
                                  <Input value={editContent} onChange={(e) => setEditContent(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleEdit(); if (e.key === 'Escape') { setEditingId(null); setEditContent('') } }} autoFocus className="text-sm" />
                                  <div className="flex gap-1 justify-end"><Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => { setEditingId(null); setEditContent('') }}><X className="w-3 h-3 mr-1" />Cancel</Button><Button size="sm" className="h-6 text-xs bg-amber-500 text-white" onClick={handleEdit}><Check className="w-3 h-3 mr-1" />Save</Button></div>
                                </div>
                              </div>
                            ) : (
                              <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.15 }} className={`group flex items-end gap-2 ${m.fromMe ? 'justify-end' : 'justify-start'} ${isFirstInGroup ? 'mt-2' : 'mt-0.5'}`}>
                                <div className={`max-w-[75%] sm:max-w-[65%] ${m.fromMe ? 'items-end' : 'items-start'}`}>
                                  <div className={`px-3.5 py-2 text-sm shadow-sm rounded-2xl ${m.fromMe ? 'bg-gradient-to-br from-amber-500 to-orange-500 text-white rounded-br-md' : 'bg-card border border-border/60 text-foreground rounded-bl-md'}`}>
                                    <p className="whitespace-pre-wrap break-words leading-relaxed">{m.content}</p>
                                  </div>
                                  <div className={`flex items-center gap-1 mt-0.5 px-1 ${m.fromMe ? 'justify-end' : 'justify-start'}`}>
                                    <button onClick={() => setReplyTo(m)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-amber-500 p-0.5" title="Reply"><Reply className="w-3 h-3" /></button>
                                    {m.fromMe && (
                                      <button onClick={() => { setEditingId(m.id); setEditContent(m.content) }} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-amber-500 p-0.5" title="Edit"><Pencil className="w-3 h-3" /></button>
                                    )}
                                    {m.fromMe && (
                                      <button onClick={() => setDeletingId(m.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-rose-500 p-0.5" title="Delete"><Trash2 className="w-3 h-3" /></button>
                                    )}
                                    <span className="text-[10px] text-muted-foreground">{formatTime(m.createdAt)}</span>
                                    {m.fromMe && (m.read ? <CheckCheck className="w-3 h-3 text-sky-500" /> : <Check className="w-3 h-3" />)}
                                  </div>
                                </div>
                              </motion.div>
                            )}
                          </div>
                        )
                      })}
                      <div ref={messagesEndRef} className="h-1" />
                    </div>
                  )}
                </div>
                <div className="p-3 border-t border-border/60 bg-card/30">
                  {replyTo && (
                    <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2 p-2 rounded-lg bg-muted/50 border border-border/60">
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-muted-foreground font-semibold">Replying to {replyTo.fromMe ? 'yourself' : otherInfo.name}:</p>
                        <p className="text-xs text-muted-foreground truncate">{replyTo.content}</p>
                      </div>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 shrink-0" onClick={() => setReplyTo(null)}><X className="w-3 h-3" /></Button>
                    </div>
                  )}
                  <div className="flex items-end gap-2 max-w-3xl mx-auto">
                    <Button variant="ghost" size="sm" className="h-9 w-9 p-0 shrink-0 text-muted-foreground hover:text-foreground" title="Attach file" onClick={() => toast({ title: 'File attachment', description: 'File upload coming soon!' })}>
                      <Paperclip className="w-4 h-4" />
                    </Button>
                    <Input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown} placeholder={`Message ${otherInfo.name.split(' ')[0]}...`} disabled={sending} />
                    <Button onClick={handleSend} disabled={!input.trim() || sending} className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shrink-0 h-9 w-9 p-0 rounded-full"><Send className="w-4 h-4" /></Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1 text-center">Press Enter to send · Shift+Enter for new line</p>
                </div>
              </>
            ) : (
              <div className="hidden md:flex flex-col items-center justify-center h-full text-center text-muted-foreground p-8">
                <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/30 dark:to-orange-950/30 mb-4"><MessageSquare className="w-12 h-12 text-amber-500" /></div>
                <p className="text-base font-semibold text-foreground">Select a member to start chatting</p>
                <p className="text-sm mt-1.5 max-w-xs">You can message any approved member. Pick someone from the list to begin.</p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
      <AlertDialog open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete this message?</AlertDialogTitle><AlertDialogDescription>This will permanently remove the message. The other person will no longer see it.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={handleDelete} className="bg-rose-500 hover:bg-rose-600 text-white">Delete</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function formatTime(iso: string): string {
  const d = new Date(iso); const now = new Date()
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  const diff = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 7) return d.toLocaleDateString(undefined, { weekday: 'short' })
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatDateSeparator(iso: string): string {
  const d = new Date(iso); const today = new Date(); const yesterday = new Date(); yesterday.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'
  const diff = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
  if (diff < 7) return d.toLocaleDateString(undefined, { weekday: 'long' })
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
