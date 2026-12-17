'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  ShieldCheck, Crown, Send, Search, ArrowLeft, Loader2, Check, CheckCheck,
  MessageSquare, Lock,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { useToast } from '@/hooks/use-toast'
import {
  api, type ChatContact, type ChatMessage, type AdminRole,
} from '@/lib/api'

interface AdminAdminChatProps {
  // The current admin's role — used to label contacts and section headers
  myRole: AdminRole
}

export function AdminAdminChat({ myRole }: AdminAdminChatProps) {
  const [contacts, setContacts] = useState<ChatContact[]>([])
  const [sectionLabel, setSectionLabel] = useState<string>('')
  const [totalUnread, setTotalUnread] = useState(0)
  const [search, setSearch] = useState('')
  const [activeContactId, setActiveContactId] = useState<string | null>(null)
  const [activeContact, setActiveContact] = useState<ChatContact | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [otherInfo, setOtherInfo] = useState<{
    id: string; name: string; username: string; avatar?: string | null; adminRole: AdminRole
  } | null>(null)
  const [input, setInput] = useState('')
  const [loadingContacts, setLoadingContacts] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const pollRef = useRef<NodeJS.Timeout | null>(null)
  const activeContactIdRef = useRef<string | null>(null)
  const shouldAutoScrollRef = useRef(true)
  const { toast } = useToast()

  useEffect(() => { activeContactIdRef.current = activeContactId }, [activeContactId])

  const loadContacts = useCallback(async () => {
    try {
      const data = await api.adminAdminChatContacts()
      setContacts(data.contacts.others)
      setTotalUnread(data.totalUnread)
      setSectionLabel(data.sectionLabel)
      if (activeContactIdRef.current) {
        const updated = data.contacts.others.find(c => c.id === activeContactIdRef.current)
        if (updated) setActiveContact(updated)
      }
    } catch { /* silent */ } finally { setLoadingContacts(false) }
  }, [])

  const loadMessages = useCallback(async (withId: string, isFirst: boolean) => {
    try {
      if (isFirst) setLoadingMessages(true)
      const data = await api.adminAdminChatMessages(withId)
      setMessages(data.messages)
      setOtherInfo({
        id: data.other.id,
        name: data.other.name,
        username: data.other.username,
        avatar: data.other.avatar ?? null,
        adminRole: data.other.adminRole,
      })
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
    setInput(''); setSending(true); shouldAutoScrollRef.current = true
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    setMessages(prev => [...prev, { id: tempId, content, fromMe: true, read: false, createdAt: new Date().toISOString() }])
    try {
      const result = await api.adminAdminChatSend(activeContactId, content)
      setMessages(prev => prev.map(m => m.id === tempId ? result.message : m))
      await loadContacts()
    } catch (e: any) {
      setMessages(prev => prev.filter(m => m.id !== tempId))
      setInput(content)
      toast({ title: 'Send failed', description: e.message, variant: 'destructive' })
    } finally { setSending(false) }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  function formatTime(iso: string) {
    const d = new Date(iso)
    const now = new Date()
    const sameDay = d.toDateString() === now.toDateString()
    if (sameDay) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const diff = (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24)
    if (diff < 7) return d.toLocaleDateString([], { weekday: 'short' })
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
  }

  const showThread = activeContactId && otherInfo
  const filtered = contacts.filter(c =>
    !search ||
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.username?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Card className="border-border/60 overflow-hidden">
      <CardHeader className="border-b border-border/60 pb-3">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-violet-500" />
            Admin Chat
            <Badge variant="outline" className="ml-1 text-[10px] px-1.5 py-0 bg-violet-50 text-violet-700 border-violet-300">
              <Lock className="w-2.5 h-2.5 mr-0.5" />
              Private
            </Badge>
          </span>
          {totalUnread > 0 && <Badge className="bg-rose-500 text-white">{totalUnread} unread</Badge>}
        </CardTitle>
        <p className="text-xs text-muted-foreground mt-1">
          {myRole === 'SUPER'
            ? 'Chat privately with Regular Admins. Other admins cannot see these conversations.'
            : 'Chat privately with Super Admins. They review your activity and respond to your reports.'}
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex h-[500px] sm:h-[600px]">
          {/* Contacts list */}
          <div className={`${showThread ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 border-r border-border/60 bg-card/30`}>
            <div className="p-3 border-b border-border/60">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search admins..." className="h-9 pl-8 text-sm bg-background" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-custom min-h-0">
              {loadingContacts ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1" />Loading...
                </div>
              ) : (
                <div className="space-y-1 p-2">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1.5">
                    {sectionLabel || (myRole === 'SUPER' ? 'Regular Admins' : 'Super Admins')} ({filtered.length})
                  </p>
                  {filtered.map((c) => {
                    const isContactSuper = c.adminRole === 'SUPER'
                    return (
                      <button
                        key={c.id}
                        onClick={() => { setActiveContactId(c.id); setActiveContact(c) }}
                        className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-all ${activeContactId === c.id ? 'bg-violet-100 dark:bg-violet-950/30 ring-1 ring-violet-200' : 'hover:bg-muted/60'}`}
                      >
                        <div className="relative shrink-0">
                          <Avatar className="w-11 h-11 ring-1 ring-background">
                            <AvatarFallback className={isContactSuper
                              ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white text-sm font-semibold'
                              : 'bg-gradient-to-br from-violet-500 to-purple-500 text-white text-sm font-semibold'
                            }>
                              {isContactSuper ? <Crown className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                            </AvatarFallback>
                          </Avatar>
                          {c.unreadCount > 0 && (
                            <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 ring-2 ring-card">
                              {c.unreadCount > 9 ? '9+' : c.unreadCount}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className={`font-medium text-sm truncate ${c.unreadCount > 0 ? 'text-foreground' : 'text-foreground/90'}`}>
                              {c.name}
                              {isContactSuper && <Crown className="inline w-3 h-3 ml-1 text-amber-500" />}
                            </p>
                            {c.lastMessage && (
                              <span className={`text-[10px] shrink-0 ${c.unreadCount > 0 ? 'text-violet-600 font-semibold' : 'text-muted-foreground'}`}>
                                {formatTime(c.lastMessage.createdAt)}
                              </span>
                            )}
                          </div>
                          <p className={`text-xs truncate mt-0.5 ${c.unreadCount > 0 ? 'text-foreground/80 font-medium' : 'text-muted-foreground'}`}>
                            {c.lastMessage ? (c.lastMessage.fromMe ? 'You: ' : '') + c.lastMessage.content : 'Tap to start chatting'}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                  {filtered.length === 0 && (
                    <div className="text-center text-xs text-muted-foreground py-6 px-3">
                      <ShieldCheck className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No {myRole === 'SUPER' ? 'Regular Admins' : 'Super Admins'} available yet.</p>
                      {myRole === 'ADMIN' && <p className="mt-1 text-[10px]">Ask a Super Admin to create an admin account for you.</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Thread */}
          <div className={`${showThread ? 'flex' : 'hidden md:flex'} flex-col flex-1 bg-background`}>
            {showThread ? (
              <>
                <div className="flex items-center gap-3 p-3 border-b border-border/60">
                  <Button variant="ghost" size="sm" className="md:hidden h-8 w-8 p-0" onClick={() => { setActiveContactId(null); setActiveContact(null) }}>
                    <ArrowLeft className="w-4 h-4" />
                  </Button>
                  <Avatar className="w-10 h-10 ring-2 ring-background">
                    <AvatarFallback className={otherInfo.adminRole === 'SUPER'
                      ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white'
                      : 'bg-gradient-to-br from-violet-500 to-purple-500 text-white'
                    }>
                      {otherInfo.adminRole === 'SUPER' ? <Crown className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate flex items-center gap-1.5">
                      {otherInfo.name}
                      {otherInfo.adminRole === 'SUPER' && <Crown className="w-3 h-3 text-amber-500" />}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      @{otherInfo.username} · {otherInfo.adminRole === 'SUPER' ? 'Super Admin' : 'Regular Admin'}
                    </p>
                  </div>
                </div>

                <div
                  className="flex-1 overflow-y-auto scrollbar-custom p-4 space-y-2 min-h-0"
                  onScroll={(e) => {
                    const el = e.currentTarget
                    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120
                    shouldAutoScrollRef.current = atBottom
                  }}
                >
                  {loadingMessages && messages.length === 0 ? (
                    <div className="text-center text-xs text-muted-foreground py-8">
                      <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1" />Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="text-center text-xs text-muted-foreground py-8">
                      <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No messages yet. Send the first message!</p>
                      <p className="text-[10px] mt-1">This conversation is private — only you and {otherInfo.name} can see it.</p>
                    </div>
                  ) : (
                    messages.map((m, i) => {
                      const prevMsg = messages[i - 1]
                      const sameSender = prevMsg && prevMsg.fromMe === m.fromMe
                      const showDateSep = !prevMsg || new Date(prevMsg.createdAt).toDateString() !== new Date(m.createdAt).toDateString()
                      return (
                        <div key={m.id}>
                          {showDateSep && (
                            <div className="text-center my-3">
                              <span className="text-[10px] uppercase tracking-wider text-muted-foreground bg-background px-2 py-0.5 rounded-full border border-border/60">
                                {new Date(m.createdAt).toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                          )}
                          <div className={`flex ${m.fromMe ? 'justify-end' : 'justify-start'} ${sameSender ? 'mt-0.5' : 'mt-2'}`}>
                            <div
                              className={`max-w-[75%] px-3 py-2 rounded-2xl text-sm ${
                                m.fromMe
                                  ? 'bg-gradient-to-br from-violet-500 to-purple-500 text-white rounded-br-md'
                                  : 'bg-muted text-foreground rounded-bl-md'
                              } ${sameSender ? (m.fromMe ? 'rounded-tr-md' : 'rounded-tl-md') : ''}`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.content}</p>
                              <div className={`flex items-center gap-1 mt-1 text-[10px] ${m.fromMe ? 'text-white/70' : 'text-muted-foreground'}`}>
                                <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                {m.fromMe && (m.read ? <CheckCheck className="w-3 h-3" /> : <Check className="w-3 h-3" />)}
                              </div>
                            </div>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                <div className="p-3 border-t border-border/60 bg-background">
                  <div className="flex items-end gap-2">
                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={`Message ${otherInfo.name}...`}
                      rows={1}
                      className="flex-1 resize-none border border-border/60 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-violet-400/40 max-h-32 scrollbar-custom"
                      style={{ minHeight: '40px' }}
                    />
                    <Button
                      onClick={handleSend}
                      disabled={!input.trim() || sending}
                      size="sm"
                      className="bg-gradient-to-r from-violet-500 to-purple-500 hover:from-violet-600 hover:to-purple-600 text-white rounded-xl h-10 w-10 p-0"
                    >
                      {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1.5">
                    Press Enter to send · Shift+Enter for new line · Only you and {otherInfo?.name} can see this conversation
                  </p>
                </div>
              </>
            ) : (
              <div className="hidden md:flex flex-col items-center justify-center text-center p-6">
                <div className="w-16 h-16 rounded-full bg-gradient-to-br from-violet-500 to-purple-500 flex items-center justify-center text-white mb-4 shadow-lg">
                  <ShieldCheck className="w-8 h-8" />
                </div>
                <p className="font-semibold text-base">Private Admin Chat</p>
                <p className="text-sm text-muted-foreground mt-1 max-w-xs">
                  {myRole === 'SUPER'
                    ? 'Select a Regular Admin to start a private conversation. Other admins cannot see your chats.'
                    : 'Select a Super Admin to start a private conversation. Members and other Regular Admins cannot see your chats.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
