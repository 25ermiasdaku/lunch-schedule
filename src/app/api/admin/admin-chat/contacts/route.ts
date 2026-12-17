import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, isSuperAdmin } from '@/lib/auth'

// GET /api/admin/admin-chat/contacts
//
// Returns the list of admins the current admin can chat with:
//  - SUPER admin: sees all Regular Admins (cannot chat with other SUPERs — they manage them instead)
//  - Regular ADMIN: sees all SUPER admins (cannot chat with members or other Regular Admins)
//
// Each contact includes lastMessage preview, unreadCount, and lastActivityAt — sorted by recent activity.
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const isSuper = isSuperAdmin(session)

  // Determine which admins this admin can chat with
  const visibleAdmins = await db.admin.findMany({
    where: {
      id: { not: session.id },
      // Super sees regulars; regular sees supers
      adminRole: isSuper ? 'ADMIN' : 'SUPER',
    },
    orderBy: { name: 'asc' },
  })

  // Get all chat messages involving me
  const myMessages = await db.adminChatMessage.findMany({
    where: {
      OR: [{ fromAdminId: session.id }, { toAdminId: session.id }],
    },
    orderBy: { createdAt: 'desc' },
  })

  // Build a map of contactId → { lastMessage, unreadCount, lastActivityAt }
  const contactMap = new Map<string, { lastMessage: any; unreadCount: number; lastActivityAt: Date }>()
  for (const msg of myMessages) {
    const otherId = msg.fromAdminId === session.id ? msg.toAdminId : msg.fromAdminId
    if (!contactMap.has(otherId)) {
      contactMap.set(otherId, { lastMessage: msg, unreadCount: 0, lastActivityAt: msg.createdAt })
    }
    const entry = contactMap.get(otherId)!
    // Count unread messages FROM this contact TO me
    if (msg.toAdminId === session.id && !msg.read) entry.unreadCount++
  }

  const contacts = visibleAdmins.map((a) => {
    const entry = contactMap.get(a.id)
    return {
      id: a.id,
      name: a.name || a.username,
      username: a.username,
      email: a.email,
      adminRole: a.adminRole,
      avatar: null, // admins don't have avatars (yet) — could add later
      isMyGroup: false,
      lastMessage: entry?.lastMessage
        ? {
            content: entry.lastMessage.content,
            fromMe: entry.lastMessage.fromAdminId === session.id,
            createdAt: entry.lastMessage.createdAt,
          }
        : null,
      unreadCount: entry?.unreadCount || 0,
      lastActivityAt: entry?.lastActivityAt?.toISOString() || null,
    }
  })

  // Sort by recent activity (most recent first), then alphabetically
  const sorted = contacts.sort((a, b) => {
    const aTime = a.lastActivityAt ? new Date(a.lastActivityAt).getTime() : 0
    const bTime = b.lastActivityAt ? new Date(b.lastActivityAt).getTime() : 0
    if (aTime !== bTime) return bTime - aTime
    return (a.name || '').localeCompare(b.name || '')
  })

  return NextResponse.json({
    contacts: { myGroup: [], others: sorted },
    totalUnread: [...contactMap.values()].reduce((sum, e) => sum + e.unreadCount, 0),
    // Helpful metadata for the UI
    myRole: session.adminRole,
    // Label for the contacts section header
    sectionLabel: isSuper ? 'Regular Admins' : 'Super Admins',
  })
}
