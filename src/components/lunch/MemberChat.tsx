'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  MessageSquare, Send, Search, ArrowLeft, Users2, Loader2,
  Check, CheckCheck, Smile, Paperclip, MoreVertical, Phone, Video,
  Pencil, Trash2, X, Reply,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useToast } from '@/hooks/use-toast'
import {
  api, type ChatContact, type ChatMessage, getGroupColorClasses,
} from '@/lib/api'

interface MemberChatProps {
  myId: string
  myName: string
  myAvatar?: string | null
}

export function MemberChat({ myId, myName, myAvatar }: MemberChatProps) {
  const [myGroup, setMyGroup] = useState<ChatContact[]>([])
  const [others, setOthers] = useState<ChatContact[]>([])
  const [totalUnread, setTotalUnread] = useState(0)
  const [search, setSearch] = useState('')
  const [activeContactId, setActiveContactId] = useState<string | null>(null)
  const [activeContact, setActiveContact] = useState<ChatContact | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [otherInfo, setOtherInfo] = useState<{
    id: string
    name: string
    username: string
    avatar?: string | null
    group: { id: string; name: string; color: string } | null
  } | null>(null)
  const [input, setInput] = useState('')
  const [loadingContacts, setLoadingContacts] = useState(true)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editContent, setEditContent] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null)

  // Refs to break circular dependencies in polling
  const activeContactIdRef = useRef<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const messagesContainerRef = useRef<HTMLDivElement | null>(null)
  const shouldAutoScrollRef = useRef(true)
  const { toast } = useToast()

  // Keep ref in sync with state for use inside polling callbacks
  useEffect(() => {
    activeContactIdRef.current = activeContactId
  }, [activeContactId])

  // Helper: should we auto-scroll to bottom?
  function checkShouldAutoScroll() {
    const el = messagesContainerRef.current
    if (!el) return true
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    return distanceFromBottom < 120 // within ~120px of bottom = yes
  }

  function scrollToBottom(smooth = true) {
    if (!shouldAutoScrollRef.current) return
    const el = messagesContainerRef.current
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
    }
  }

  // Load contacts — does NOT depend on activeContact (breaks the poll-recreation issue)
  const loadContacts = useCallback(async () => {
    try {
      const data = await api.getChatContacts()
      setMyGroup(data.contacts.myGroup)
      setOthers(data.contacts.others)
      setTotalUnread(data.totalUnread)

      // Sync activeContact with the latest contact data (for unread count + lastMessage)
      const activeId = activeContactIdRef.current
      if (activeId) {
        const updated = [...data.contacts.myGroup, ...data.contacts.others].find((c) => c.id === activeId)
        if (updated) setActiveContact(updated)
      }
    } catch {
      // silent fail for polling
    } finally {
      setLoadingContacts(false)
    }
  }, [])

  // Load messages — does NOT call loadContacts (avoids recursive polls)
  const loadMessages = useCallback(async (withId: string, isFirstLoad: boolean) => {
    try {
      if (isFirstLoad) setLoadingMessages(true)
      const data = await api.getChatMessages(withId)
      setMessages(data.messages)
      setOtherInfo(data.other)
    } catch (err: any) {
      if (isFirstLoad) {
        toast({ title: 'Failed to load messages', description: err.message, variant: 'destructive' })
      }
    } finally {
      if (isFirstLoad) setLoadingMessages(false)
    }
  }, [toast])

  // Initial load + 15s contact polling
  useEffect(() => {
    loadContacts()
    const interval = setInterval(loadContacts, 15000)
    return () => clearInterval(interval)
  }, [loadContacts])

  // When activeContactId changes: load messages immediately + poll every 4s
  useEffect(() => {
    if (!activeContactId) {
      setMessages([])
      setOtherInfo(null)
      return
    }
    shouldAutoScrollRef.current = true
    loadMessages(activeContactId, true)

    const interval = setInterval(() => {
      loadMessages(activeContactIdRef.current || activeContactId, false)
    }, 4000)

    return () => clearInterval(interval)
  }, [activeContactId, loadMessages])

  // Auto-scroll on new messages (only if user is near bottom)
  useEffect(() => {
    if (messages.length > 0) {
      // Use a microtask to ensure DOM is updated
      requestAnimationFrame(() => scrollToBottom(true))
    }
  }, [messages])

  // Sync active contact object whenever contacts list updates
  useEffect(() => {
    if (!activeContactId) {
      setActiveContact(null)
      return
    }
    const found = [...myGroup, ...others].find((c) => c.id === activeContactId)
    if (found) setActiveContact(found)
  }, [myGroup, others, activeContactId])

  // Detect scroll position to decide whether to auto-scroll
  function handleMessagesScroll() {
    shouldAutoScrollRef.current = checkShouldAutoScroll()
  }

  async function handleSend() {
    const content = input.trim()
    if (!content || !activeContactId || sending) return
    setInput(''); setReplyTo(null)
    setSending(true)

    // Force auto-scroll when user sends a message
    shouldAutoScrollRef.current = true

    // Optimistic update
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const tempMessage: ChatMessage = {
      id: tempId,
      content,
      fromMe: true,
      read: false,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempMessage])

    try {
      const result = await api.sendChatMessage(activeContactId, content)
      setMessages((prev) => prev.map((m) => (m.id === tempId ? result.message : m)))
      // Refresh contacts to update last message preview + sort order
      await loadContacts()
    } catch (err: any) {
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setInput(content)
      toast({ title: 'Send failed', description: err.message, variant: 'destructive' })
    } finally {
      setSending(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  async function handleEditSave() {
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

  function handleBack() {
    setActiveContactId(null)
  }

  function handleSelectContact(c: ChatContact) {
    setActiveContactId(c.id)
    setActiveContact(c)
  }

  const filteredMyGroup = myGroup.filter(
    (c) =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.username.toLowerCase().includes(search.toLowerCase())
  )
  const filteredOthers = others.filter(
    (c) =>
      !search ||
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.username.toLowerCase().includes(search.toLowerCase())
  )

  const showThread = activeContactId && otherInfo

  return (
    <Card className="border-border/60 overflow-hidden shadow-sm">
      <CardHeader className="border-b border-border/60 pb-3 bg-muted/20">
        <CardTitle className="flex items-center justify-between text-base">
          <span className="flex items-center gap-2">
            <div className="relative">
              <MessageSquare className="w-4 h-4 text-amber-500" />
              <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-card" />
            </div>
            Member Chat
          </span>
          {totalUnread > 0 && (
            <Badge className="bg-rose-500 text-white hover:bg-rose-500">
              {totalUnread} unread
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <div className="flex h-[600px]">
          {/* Contacts list */}
          <div className={`${showThread ? 'hidden md:flex' : 'flex'} flex-col w-full md:w-80 border-r border-border/60 bg-card/30`}>
            <div className="p-3 border-b border-border/60">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search members..."
                  className="h-9 pl-9 text-sm bg-background"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-custom min-h-0">
              {loadingContacts ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1" />
                  Loading contacts...
                </div>
              ) : (
                <div className="space-y-1 p-2">
                  {filteredMyGroup.length > 0 && (
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1.5 flex items-center gap-1">
                        <Users2 className="w-3 h-3" />
                        Your Group
                        <span className="ml-auto text-muted-foreground/60 normal-case font-normal">{filteredMyGroup.length}</span>
                      </p>
                      {filteredMyGroup.map((c) => (
                        <ContactButton
                          key={c.id}
                          contact={c}
                          active={activeContactId === c.id}
                          onClick={() => handleSelectContact(c)}
                        />
                      ))}
                    </div>
                  )}
                  {filteredOthers.length > 0 && (
                    <div className="mt-2">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold px-2 py-1.5 flex items-center gap-1">
                        Other Members
                        <span className="ml-auto text-muted-foreground/60 normal-case font-normal">{filteredOthers.length}</span>
                      </p>
                      {filteredOthers.map((c) => (
                        <ContactButton
                          key={c.id}
                          contact={c}
                          active={activeContactId === c.id}
                          onClick={() => handleSelectContact(c)}
                        />
                      ))}
                    </div>
                  )}
                  {filteredMyGroup.length === 0 && filteredOthers.length === 0 && (
                    <p className="text-center text-xs text-muted-foreground py-6">
                      {search ? 'No matching members' : 'No other members to chat with'}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Message thread */}
          <div className={`${showThread ? 'flex' : 'hidden md:flex'} flex-col flex-1 bg-background`}>
            {showThread ? (
              <>
                {/* Thread header */}
                <div className="flex items-center gap-3 p-3 border-b border-border/60 bg-card/30">
                  <Button variant="ghost" size="sm" className="md:hidden h-8 w-8 p-0" onClick={handleBack}>
                    <ArrowLeft className="w-4 h-4" />
                  </Button>
                  <div className="relative">
                    <Avatar className="w-10 h-10 ring-2 ring-background">
                      {otherInfo.avatar ? (
                        <img src={otherInfo.avatar} alt={otherInfo.name} className="w-full h-full object-cover" />
                      ) : (
                        <AvatarFallback className={`bg-gradient-to-br ${otherInfo.group ? getGroupColorClasses(otherInfo.group.color).gradient : 'from-amber-400 to-orange-500'} text-white text-sm font-semibold`}>
                          {otherInfo.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      )}
                    </Avatar>
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-card" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate">{otherInfo.name}</p>
                    <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                      <span className="text-emerald-500">●</span>
                      Active now
                      {otherInfo.group && <span className="text-muted-foreground/70">· {otherInfo.group.name}</span>}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Voice call (demo)">
                      <Phone className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="Video call (demo)">
                      <Video className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground" title="More">
                      <MoreVertical className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Messages */}
                <div
                  ref={messagesContainerRef}
                  onScroll={handleMessagesScroll}
                  className="flex-1 overflow-y-auto scrollbar-custom px-4 py-4 bg-gradient-to-b from-muted/10 to-background"
                >
                  {loadingMessages ? (
                    <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                      Loading messages...
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground py-8">
                      <div className="p-4 rounded-full bg-muted/40 mb-3">
                        <MessageSquare className="w-7 h-7 opacity-40" />
                      </div>
                      <p className="text-sm font-medium">No messages yet</p>
                      <p className="text-xs mt-1 max-w-[280px]">
                        Send the first message to start your conversation with {otherInfo.name.split(' ')[0]}.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-w-3xl mx-auto">
                      {messages.map((m, idx) => {
                        const prevMsg = messages[idx - 1]
                        const nextMsg = messages[idx + 1]
                        const showDateSeparator = !prevMsg || new Date(prevMsg.createdAt).toDateString() !== new Date(m.createdAt).toDateString()
                        // Group consecutive messages from the same sender within 2 minutes
                        const isFirstInGroup = !prevMsg ||
                          prevMsg.fromMe !== m.fromMe ||
                          new Date(m.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 2 * 60 * 1000 ||
                          showDateSeparator
                        const isLastInGroup = !nextMsg ||
                          nextMsg.fromMe !== m.fromMe ||
                          new Date(nextMsg.createdAt).getTime() - new Date(m.createdAt).getTime() > 2 * 60 * 1000
                        return (
                          <div key={m.id}>
                            {showDateSeparator && (
                              <div className="flex items-center my-4">
                                <div className="flex-1 h-px bg-border/60" />
                                <span className="px-3 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
                                  {formatDateSeparator(m.createdAt)}
                                </span>
                                <div className="flex-1 h-px bg-border/60" />
                              </div>
                            )}
                            <MessageBubble
                              message={m}
                              showAvatar={!m.fromMe && isLastInGroup}
                              showName={false}
                              isFirstInGroup={isFirstInGroup}
                              isLastInGroup={isLastInGroup}
                              otherInfo={otherInfo}
                              onEdit={(id, content) => { setEditingId(id); setEditContent(content) }}
                              onDelete={(id) => setDeletingId(id)}
                              onReply={(msg) => setReplyTo(msg)}
                              isEditing={editingId === m.id}
                              editContent={editContent}
                              setEditContent={setEditContent}
                              onEditSave={handleEditSave}
                              onEditCancel={() => { setEditingId(null); setEditContent('') }}
                            />
                          </div>
                        )
                      })}
                      <div ref={messagesEndRef} className="h-1" />
                    </div>
                  )}
                </div>

                {/* Input */}
                <div className="p-3 border-t border-border/60 bg-card/30">
                  {replyTo && (
                    <div className="max-w-3xl mx-auto mb-2 flex items-center gap-2 p-2 rounded-lg bg-muted/50 border border-border/60">
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] text-muted-foreground font-semibold">Replying to {replyTo.fromMe ? 'yourself' : otherInfo?.name}:</p>
                        <p className="text-xs text-muted-foreground truncate">{replyTo.content}</p>
                      </div>
                      <Button size="sm" variant="ghost" className="h-6 w-6 p-0 shrink-0" onClick={() => setReplyTo(null)}><X className="w-3 h-3" /></Button>
                    </div>
                  )}
                  <div className="flex items-end gap-2 max-w-3xl mx-auto">
                    <Button variant="ghost" size="sm" className="h-9 w-9 p-0 shrink-0 text-muted-foreground hover:text-foreground" title="Attach file" onClick={() => toast({ title: 'File attachment', description: 'File upload coming soon!' })}>
                      <Paperclip className="w-4 h-4" />
                    </Button>
                    <div className="flex-1 relative">
                      <Textarea
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyDown={handleKeyDown}
                        placeholder={`Message ${otherInfo.name.split(' ')[0]}...`}
                        disabled={sending}
                        rows={1}
                        className="resize-none min-h-[36px] max-h-32 pr-9 py-2 text-sm bg-background"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="absolute right-1 bottom-1 h-7 w-7 p-0 text-muted-foreground hover:text-amber-500"
                        title="Emoji (demo)"
                        type="button"
                      >
                        <Smile className="w-4 h-4" />
                      </Button>
                    </div>
                    <Button
                      onClick={handleSend}
                      disabled={!input.trim() || sending}
                      className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shrink-0 h-9 w-9 p-0 rounded-full shadow-md shadow-orange-500/20"
                      title="Send message"
                    >
                      {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                    Press Enter to send · Shift+Enter for new line
                  </p>
                </div>
              </>
            ) : (
              <div className="hidden md:flex flex-col items-center justify-center h-full text-center text-muted-foreground p-8">
                <div className="p-5 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 dark:from-amber-950/30 dark:to-orange-950/30 mb-4">
                  <MessageSquare className="w-12 h-12 text-amber-500" />
                </div>
                <p className="text-base font-semibold text-foreground">Select a contact to start chatting</p>
                <p className="text-sm mt-1.5 max-w-xs">
                  You can message members in your group and other groups. Pick someone from the list to begin.
                </p>
              </div>
            )}
          </div>
        </div>
      </CardContent>
      <AlertDialog open={!!deletingId} onOpenChange={(o) => !o && setDeletingId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove the message. The other person will no longer see it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-rose-500 hover:bg-rose-600 text-white">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}

function ContactButton({
  contact,
  active,
  onClick,
}: {
  contact: ChatContact
  active: boolean
  onClick: () => void
}) {
  const colors = contact.group ? getGroupColorClasses(contact.group.color) : null
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 p-2 rounded-xl text-left transition-all ${
        active
          ? 'bg-gradient-to-r from-amber-100 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/20 ring-1 ring-amber-200 dark:ring-amber-800'
          : 'hover:bg-muted/60'
      }`}
    >
      <div className="relative shrink-0">
        <Avatar className="w-11 h-11 ring-1 ring-background">
          {contact.avatar ? (
            <img src={contact.avatar} alt={contact.name} className="w-full h-full object-cover" />
          ) : (
            <AvatarFallback className={`bg-gradient-to-br ${colors?.gradient || 'from-amber-400 to-orange-500'} text-white text-sm font-semibold`}>
              {contact.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          )}
        </Avatar>
        {contact.lastMessage && (
          <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 ring-2 ring-card" />
        )}
        {contact.unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1 ring-2 ring-card">
            {contact.unreadCount > 9 ? '9+' : contact.unreadCount}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className={`font-medium text-sm truncate ${contact.unreadCount > 0 ? 'text-foreground' : 'text-foreground/90'}`}>
            {contact.name}
          </p>
          {contact.lastMessage && (
            <span className={`text-[10px] shrink-0 ${contact.unreadCount > 0 ? 'text-amber-600 font-semibold' : 'text-muted-foreground'}`}>
              {formatTime(contact.lastMessage.createdAt)}
            </span>
          )}
        </div>
        <p className={`text-xs truncate mt-0.5 ${contact.unreadCount > 0 ? 'text-foreground/80 font-medium' : 'text-muted-foreground'}`}>
          {contact.lastMessage
            ? (contact.lastMessage.fromMe ? 'You: ' : '') + contact.lastMessage.content
            : (contact.group ? `${contact.group.name}` : 'Tap to start chatting')
          }
        </p>
      </div>
    </button>
  )
}

function MessageBubble({
  message,
  showAvatar,
  showName,
  isFirstInGroup,
  isLastInGroup,
  otherInfo,
  onEdit,
  onDelete,
  onReply,
  isEditing,
  editContent,
  setEditContent,
  onEditSave,
  onEditCancel,
}: {
  message: ChatMessage
  showAvatar: boolean
  showName: boolean
  isFirstInGroup: boolean
  isLastInGroup: boolean
  otherInfo: { name: string; avatar?: string | null; group?: { color: string } | null } | null
  onEdit: (id: string, content: string) => void
  onDelete: (id: string) => void
  onReply: (message: ChatMessage) => void
  isEditing: boolean
  editContent: string
  setEditContent: (v: string) => void
  onEditSave: () => void
  onEditCancel: () => void
}) {
  const isMe = message.fromMe
  const colors = otherInfo?.group ? getGroupColorClasses(otherInfo.group.color) : null

  const bubbleClasses = isMe
    ? `bg-gradient-to-br from-amber-500 to-orange-500 text-white ${isLastInGroup ? 'rounded-2xl rounded-br-md' : 'rounded-2xl rounded-br-md'}`
    : `bg-card border border-border/60 text-foreground ${isLastInGroup ? 'rounded-2xl rounded-bl-md' : 'rounded-2xl rounded-bl-md'}`

  if (isEditing) {
    return (
      <div className={`flex ${isMe ? 'justify-end' : 'justify-start'} ${isFirstInGroup ? 'mt-2' : 'mt-0.5'}`}>
        <div className="max-w-[75%] sm:max-w-[65%] space-y-1">
          <Input value={editContent} onChange={(e) => setEditContent(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') onEditSave(); if (e.key === 'Escape') onEditCancel() }} autoFocus className="text-sm" />
          <div className="flex gap-1 justify-end">
            <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={onEditCancel}><X className="w-3 h-3 mr-1" />Cancel</Button>
            <Button size="sm" className="h-6 text-xs bg-amber-500 text-white" onClick={onEditSave}><Check className="w-3 h-3 mr-1" />Save</Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.15 }}
      className={`group flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'} ${isFirstInGroup ? 'mt-2' : 'mt-0.5'}`}
    >
      {!isMe && (
        <div className="w-7 shrink-0">
          {showAvatar && (
            <Avatar className="w-7 h-7 ring-1 ring-background">
              {otherInfo?.avatar ? (
                <img src={otherInfo.avatar} alt={otherInfo.name} className="w-full h-full object-cover" />
              ) : (
                <AvatarFallback className={`bg-gradient-to-br ${colors?.gradient || 'from-amber-400 to-orange-500'} text-white text-[10px] font-semibold`}>
                  {otherInfo?.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              )}
            </Avatar>
          )}
        </div>
      )}
      <div className={`max-w-[75%] sm:max-w-[65%] ${isMe ? 'items-end' : 'items-start'}`}>
        {showName && !isMe && otherInfo && (
          <p className="text-[11px] font-medium text-muted-foreground mb-0.5 ml-1">{otherInfo.name}</p>
        )}
        <div className={`px-3.5 py-2 text-sm shadow-sm ${bubbleClasses}`}>
          <p className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</p>
        </div>
        {isLastInGroup && (
          <div className={`flex items-center gap-1 mt-0.5 text-[10px] text-muted-foreground px-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
            <button onClick={() => onReply(message)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-amber-500 p-0.5" title="Reply"><Reply className="w-3 h-3" /></button>
            {isMe && (
              <>
                <button onClick={() => onEdit(message.id, message.content)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-amber-500 p-0.5" title="Edit"><Pencil className="w-3 h-3" /></button>
                <button onClick={() => onDelete(message.id)} className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-rose-500 p-0.5" title="Delete"><Trash2 className="w-3 h-3" /></button>
              </>
            )}
            <span>{formatTime(message.createdAt)}</span>
            {isMe && (message.read ? <CheckCheck className="w-3 h-3 text-sky-500" /> : <Check className="w-3 h-3" />)}
          </div>
        )}
      </div>
    </motion.div>
  )
}

function formatTime(iso: string): string {
  const d = new Date(iso)
  const now = new Date()
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  }
  const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 7) {
    return d.toLocaleDateString(undefined, { weekday: 'short' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function formatDateSeparator(iso: string): string {
  const d = new Date(iso)
  const today = new Date()
  const yesterday = new Date()
  yesterday.setDate(today.getDate() - 1)

  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday'

  const diffDays = Math.floor((today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24))
  if (diffDays < 7) {
    return d.toLocaleDateString(undefined, { weekday: 'long' })
  }
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
