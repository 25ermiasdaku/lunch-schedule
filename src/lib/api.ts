// API client utilities for the Lunch Management System

export type Role = 'admin' | 'member'
export type AdminRole = 'SUPER' | 'ADMIN'

export interface SessionUser {
  role: Role
  id: string
  username: string
  name: string | null
  adminRole?: AdminRole // present when role === 'admin'
}

export interface Member {
  id: string
  name: string
  username: string
  email: string | null
  phone: string | null
  avatar?: string | null
  status?: string
  firebaseUid?: string | null
  groupId: string | null
  group: Group | null
  createdAt: string
  updatedAt?: string
}

export interface Group {
  id: string
  name: string
  color: string
  _count?: { members: number }
}

export interface Invitation {
  id: string
  groupId: string
  dayOfWeek: string
  date: string
  weekStart: string
  status: 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'COMPLETED'
  group: Group
  myConfirmation?: Confirmation | null
  isToday?: boolean
  isUpcoming?: boolean
  confirmations?: Confirmation[]
}

export interface Confirmation {
  id: string
  status: 'CONFIRMED' | 'DECLINED'
  note: string | null
  createdAt: string
  member?: { id: string; name: string }
}

export interface Message {
  id: string
  memberId: string
  invitationId: string | null
  type: 'INVITATION' | 'REMINDER' | 'THANK_YOU' | 'ANNOUNCEMENT'
  title: string
  content: string
  read: boolean
  createdAt: string
  invitation?: { group: Group } | null
}

export interface EmailLog {
  id: string
  subject: string
  body: string
  type: 'CREDENTIALS' | 'PASSWORD_RESET' | 'NOTIFICATION'
  read: boolean
  createdAt: string
}

export interface ChatContact {
  id: string
  name: string
  username: string
  avatar?: string | null
  group: Group | null
  isMyGroup: boolean
  lastMessage: {
    content: string
    fromMe: boolean
    createdAt: string
  } | null
  unreadCount: number
  lastActivityAt?: string | null
  // For admin-to-admin chat contacts only:
  adminRole?: AdminRole
  email?: string | null
}

export interface ChatMessage {
  id: string
  content: string
  fromMe: boolean
  read: boolean
  createdAt: string
}

// ===== Admin Reports =====
export type ReportStatus = 'SUBMITTED' | 'REVIEWED' | 'ARCHIVED'

export interface AdminReport {
  id: string
  title: string
  body: string
  status: ReportStatus
  reviewerNote: string | null
  reviewedAt: string | null
  reviewedBy: { id: string; name: string | null; username: string } | null
  createdAt: string
  fromAdmin: {
    id: string
    name: string | null
    username: string
    adminRole: AdminRole
  }
}

export interface AdminStats {
  totalMembers: number
  totalGroups: number
  totalInvitations: number
  pendingInvitations: number
  confirmedInvitations: number
  declinedInvitations: number
  completedInvitations: number
  totalMessages: number
  unreadMessages: number
  activeMembers: number
  pendingMembers: number
  suspendedMembers: number
  rejectedMembers: number
  groupDistribution: { name: string; color: string; count: number }[]
  weeklyData: { week: string; confirmed: number; pending: number; total: number }[]
}

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
  })
  const data = await res.json().catch(() => ({ error: 'Request failed' }) as any)
  if (!res.ok) {
    throw new Error(data.error || 'Request failed')
  }
  return data as T
}

export const api = {
  // Auth
  login: (username: string, password: string) =>
    apiFetch<{ role: Role; username: string; name: string | null }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => apiFetch<{ user: SessionUser | null }>('/api/auth/me'),

  register: (data: { name: string; email: string; username: string; password: string; phone?: string; firebaseUid?: string }) =>
    apiFetch<{ ok: boolean; message: string; memberId: string; username: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getFirebaseStatus: () =>
    apiFetch<{ configured: boolean; mode: 'firebase' | 'custom'; message: string }>('/api/firebase/status'),

  forgotPassword: (email: string) =>
    apiFetch<{ ok: boolean; message: string; email?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    apiFetch<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),

  // Mailbox (public, no auth required)
  getMailbox: (email: string) =>
    apiFetch<{
      email: string
      emails: EmailLog[]
    }>(`/api/mailbox?email=${encodeURIComponent(email)}`),

  // Admin - Admins (manage admin accounts)
  listAdmins: () =>
    apiFetch<{
      admins: Array<{
        id: string
        username: string
        email: string | null
        name: string | null
        adminRole: AdminRole
        isDefaultAdmin: boolean
        createdAt: string
        isSelf: boolean
      }>
      canManage: boolean  // true if current user is SUPER
      currentRole: AdminRole
    }>('/api/admin/admins'),
  createAdmin: (data: { username: string; password: string; name?: string; email?: string }) =>
    apiFetch<{ admin: any }>('/api/admin/admins', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateAdmin: (id: string, data: Partial<{ name: string; email: string; username: string; currentPassword: string; newPassword: string }>) =>
    apiFetch<{ admin: any }>(`/api/admin/admins/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteAdmin: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/admins/${id}`, { method: 'DELETE' }),
  promoteMemberToAdmin: (data: { memberId: string; password?: string; name?: string; email?: string }) =>
    apiFetch<{
      ok: boolean
      message: string
      admin: { id: string; username: string; name: string; email: string | null; adminRole: AdminRole; createdAt: string }
      generatedPassword: string | null  // populated only when admin didn't provide a password
      delivered: boolean
      email: string | null
    }>('/api/admin/admins/promote', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Admin ↔ Admin chat (private between admins)
  adminAdminChatContacts: () =>
    apiFetch<{
      contacts: { myGroup: ChatContact[]; others: ChatContact[] }
      totalUnread: number
      myRole: AdminRole
      sectionLabel: string  // 'Regular Admins' or 'Super Admins'
    }>('/api/admin/admin-chat/contacts'),

  adminAdminChatMessages: (withId: string) =>
    apiFetch<{
      other: {
        id: string
        name: string
        username: string
        email: string | null
        avatar?: string | null
        adminRole: AdminRole
        group: any
      }
      messages: ChatMessage[]
    }>(`/api/admin/admin-chat/messages?withId=${withId}`),

  adminAdminChatSend: (toAdminId: string, content: string) =>
    apiFetch<{ message: ChatMessage }>('/api/admin/admin-chat/send', {
      method: 'POST',
      body: JSON.stringify({ toAdminId, content }),
    }),

  // Admin Reports (Regular → Super)
  listReports: (status?: string) =>
    apiFetch<{
      reports: AdminReport[]
      canReview: boolean  // true for SUPER
      canSubmit: boolean  // true for Regular Admin
      myRole: AdminRole
    }>(`/api/admin/reports${status ? `?status=${status}` : ''}`),

  submitReport: (data: { title: string; body: string }) =>
    apiFetch<{ report: AdminReport }>('/api/admin/reports', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateReport: (id: string, data: { status?: 'REVIEWED' | 'ARCHIVED'; reviewerNote?: string }) =>
    apiFetch<{ report: AdminReport }>(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Email delivery status (public)
  getEmailStatus: () =>
    apiFetch<{ smtpConfigured: boolean; mode: 'live' | 'simulated' }>('/api/email/status'),

  // Admin - Members
  listMembers: () => apiFetch<{ members: Member[] }>('/api/admin/members'),
  createMember: (data: { name: string; username: string; email?: string; phone?: string; groupId?: string; password?: string }) =>
    apiFetch<{ member: Member; generatedPassword: string | null }>('/api/admin/members', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateMember: (id: string, data: Partial<{ name: string; username: string; email: string; phone: string; groupId: string; status: string }>) =>
    apiFetch<{ member: Member }>(`/api/admin/members/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteMember: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/members/${id}`, { method: 'DELETE' }),
  regeneratePassword: (id: string) =>
    apiFetch<{ password: string; emailed: boolean; email: string | null }>(`/api/admin/members/${id}/password`, { method: 'POST' }),

  sendCredentials: (id: string) =>
    apiFetch<{ ok: boolean; message: string; email: string }>(`/api/admin/members/${id}/send-credentials`, { method: 'POST' }),

  // Admin - Pending approvals
  listPending: () =>
    apiFetch<{ pending: Array<{ id: string; name: string; email: string | null; phone: string | null; createdAt: string }> }>('/api/admin/pending'),
  approveMember: (id: string, groupId?: string) =>
    apiFetch<{ ok: boolean; message: string; delivered: boolean; email: string | null }>(`/api/admin/members/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ groupId }),
    }),
  rejectMember: (id: string, reason?: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/api/admin/members/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Admin - Groups
  listGroups: () => apiFetch<{ groups: Group[] }>('/api/admin/groups'),
  createGroup: (data: { name: string; color?: string }) =>
    apiFetch<{ group: Group }>('/api/admin/groups', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateGroup: (id: string, data: Partial<{ name: string; color: string }>) =>
    apiFetch<{ group: Group }>(`/api/admin/groups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteGroup: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/groups/${id}`, { method: 'DELETE' }),

  // Admin - Schedule
  listSchedule: () => apiFetch<{ schedules: any[] }>('/api/admin/schedule'),
  updateSchedule: (dayOfWeek: string, groupId: string) =>
    apiFetch<{ schedule: any }>('/api/admin/schedule', {
      method: 'PUT',
      body: JSON.stringify({ dayOfWeek, groupId }),
    }),

  // Admin - Invitations
  listInvitations: (weekStart?: string) =>
    apiFetch<{ invitations: Invitation[] }>(`/api/admin/invitations${weekStart ? `?weekStart=${weekStart}` : ''}`),
  createWeekInvitations: (weekStartDate: string) =>
    apiFetch<{ invitations: any[] }>('/api/admin/invitations', {
      method: 'POST',
      body: JSON.stringify({ weekStartDate }),
    }),
  sendDayInvitations: (data: { date?: string; dayOfWeek?: string }) =>
    apiFetch<{ ok: boolean; invitation: Invitation; messagesSent: number }>('/api/admin/invitations/send', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Admin - Stats
  getStats: () => apiFetch<AdminStats>('/api/admin/stats'),

  // Member
  getMemberInvitations: () =>
    apiFetch<{ invitations: Invitation[]; todayInvitation: Invitation | null; nextInvitation: Invitation | null }>('/api/member/invitations'),
  confirmInvitation: (id: string, status: 'CONFIRMED' | 'DECLINED', note?: string) =>
    apiFetch<{ confirmation: Confirmation; invitationStatus: string }>(`/api/member/invitations/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ status, note }),
    }),
  getMemberMessages: (unreadOnly = false) =>
    apiFetch<{ messages: Message[] }>(`/api/member/messages${unreadOnly ? '?unreadOnly=true' : ''}`),
  markMessagesRead: (messageIds: string[]) =>
    apiFetch<{ ok: boolean }>('/api/member/messages', {
      method: 'PATCH',
      body: JSON.stringify({ messageIds }),
    }),
  getMemberDashboard: () =>
    apiFetch<{
      member: Member
      stats: {
        totalMessages: number
        unreadMessages: number
        upcomingInvitations: number
        confirmedInvitations: number
        pendingInvitations: number
      }
      todayInvitation: Invitation | null
      recentMessages: Message[]
    }>('/api/member/dashboard'),

  // Member - Profile
  updateProfile: (data: {
    name?: string
    username?: string
    currentPassword?: string
    newPassword?: string
    avatar?: string | null
  }) =>
    apiFetch<{ ok: boolean; member: Member; message?: string }>('/api/member/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Member - Self-service account deletion (Danger Zone)
  // Requires current password for verification + explicit "DELETE" confirmation string.
  // On success, the session cookie is cleared and the member is logged out.
  deleteOwnAccount: (password: string, confirm: string = 'DELETE') =>
    apiFetch<{ ok: boolean; message: string }>('/api/member/profile', {
      method: 'DELETE',
      body: JSON.stringify({ password, confirm }),
    }),

  // Member - Chat
  getChatContacts: () =>
    apiFetch<{
      contacts: { myGroup: ChatContact[]; others: ChatContact[] }
      totalUnread: number
    }>('/api/member/chat/contacts'),

  getChatMessages: (withId: string) =>
    apiFetch<{
      other: {
        id: string
        name: string
        username: string
        avatar?: string | null
        group: Group | null
      }
      messages: ChatMessage[]
    }>(`/api/member/chat/messages?withId=${withId}`),

  sendChatMessage: (toMemberId: string, content: string) =>
    apiFetch<{ message: ChatMessage }>('/api/member/chat/send', {
      method: 'POST',
      body: JSON.stringify({ toMemberId, content }),
    }),

  editChatMessage: (id: string, content: string) =>
    apiFetch<{ message: ChatMessage }>(`/api/member/chat/messages/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    }),

  deleteChatMessage: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/member/chat/messages/${id}`, { method: 'DELETE' }),

  // Admin Chat
  adminChatContacts: () =>
    apiFetch<{
      contacts: { myGroup: ChatContact[]; others: ChatContact[] }
      totalUnread: number
      adminMemberId: string
    }>('/api/admin/chat/contacts'),

  adminChatMessages: (withId: string) =>
    apiFetch<{
      other: { id: string; name: string; username: string; avatar?: string | null; group: any }
      messages: ChatMessage[]
    }>(`/api/admin/chat/messages?withId=${withId}`),

  adminChatSend: (toMemberId: string, content: string) =>
    apiFetch<{ message: ChatMessage }>('/api/admin/chat/send', {
      method: 'POST',
      body: JSON.stringify({ toMemberId, content }),
    }),

  // ===== Payments =====
  getMemberPayments: (status?: string) =>
    apiFetch<{ payments: any[] }>(`/api/member/payments${status ? `?status=${status}` : ''}`),

  createPayment: (data: { amount: number; type: string; method: string; payerPhone?: string; payerAccount?: string; description?: string; invitationId?: string }) =>
    apiFetch<{ payment: any }>('/api/member/payments', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  confirmPayment: (id: string, providerRef: string, screenshot?: string) =>
    apiFetch<{ ok: boolean; message: string }>(`/api/member/payments/${id}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ providerRef, screenshot }),
    }),

  // Admin payments
  getAdminPayments: (status?: string, method?: string) => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (method) params.set('method', method)
    const qs = params.toString()
    return apiFetch<{ payments: any[] }>(`/api/admin/payments${qs ? `?${qs}` : ''}`)
  },

  updatePaymentStatus: (id: string, data: { status: string; adminNote?: string }) =>
    apiFetch<{ payment: any }>(`/api/admin/payments/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getPaymentStats: () =>
    apiFetch<{
      total: number; pending: number; completed: number; failed: number; cancelled: number; refunded: number
      totalCollected: number; byMethod: Record<string, number>
    }>('/api/admin/payments/stats'),
}

// Group color helper - returns Tailwind classes
export function getGroupColorClasses(color: string): {
  bg: string
  text: string
  border: string
  badge: string
  gradient: string
} {
  const map: Record<string, { bg: string; text: string; border: string; badge: string; gradient: string }> = {
    amber: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300', badge: 'bg-amber-500 text-white', gradient: 'from-amber-400 to-orange-500' },
    rose: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-300', badge: 'bg-rose-500 text-white', gradient: 'from-rose-400 to-pink-500' },
    emerald: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300', badge: 'bg-emerald-500 text-white', gradient: 'from-emerald-400 to-teal-500' },
    violet: { bg: 'bg-violet-100', text: 'text-violet-700', border: 'border-violet-300', badge: 'bg-violet-500 text-white', gradient: 'from-violet-400 to-purple-500' },
    sky: { bg: 'bg-sky-100', text: 'text-sky-700', border: 'border-sky-300', badge: 'bg-sky-500 text-white', gradient: 'from-sky-400 to-cyan-500' },
    orange: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300', badge: 'bg-orange-500 text-white', gradient: 'from-orange-400 to-red-500' },
    teal: { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-300', badge: 'bg-teal-500 text-white', gradient: 'from-teal-400 to-emerald-500' },
    pink: { bg: 'bg-pink-100', text: 'text-pink-700', border: 'border-pink-300', badge: 'bg-pink-500 text-white', gradient: 'from-pink-400 to-rose-500' },
  }
  return map[color] || map.amber
}

export const DAY_LABELS: Record<string, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
}

export const DAY_SHORT: Record<string, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
}

export const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  DECLINED: 'Declined',
  COMPLETED: 'Completed',
}

export const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-700 border-amber-300',
  CONFIRMED: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  DECLINED: 'bg-rose-100 text-rose-700 border-rose-300',
  COMPLETED: 'bg-sky-100 text-sky-700 border-sky-300',
}
