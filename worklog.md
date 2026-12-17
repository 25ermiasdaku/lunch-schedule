---
Task ID: lunch-management-system
Agent: Super Z (main)
Task: Build a Lunch Management System with admin dashboard, member portal, weekly group lunch scheduling (10 members, 5 groups, 5 weekdays), invitation alerts, confirmation flow, and auto thank-you messages.

Work Log:
- Initialized fullstack project (Next.js 16 + TypeScript + Tailwind CSS 4 + shadcn/ui + Prisma SQLite)
- Designed Prisma schema with 6 models: Admin, Group, Member, Invitation, Confirmation, Message, ScheduleConfig
- Created seed script that populates: 1 admin, 5 groups, 10 members (2 per group), 5-day schedule, and current-week invitations
- Built secure authentication using scrypt password hashing + httpOnly session cookies
- Created API routes for:
  * Auth: /api/auth/login, /api/auth/logout, /api/auth/me
  * Admin: members CRUD + password regeneration, groups CRUD, schedule GET/PUT, invitations list/create, send-day-invites, dashboard stats
  * Member: dashboard aggregate, invitations list, confirm/decline invitation (auto-sends thank-you message to whole group on full confirmation), messages list + mark-as-read
- Built LoginPage with admin/member tabs, demo buttons, password visibility toggle, and attractive gradient lunch-themed design
- Built AdminDashboard with 4 tabs:
  * Overview: 4 stat cards, confirmation rate progress bar, weekly bar chart (recharts), group distribution pie chart
  * Members: searchable/filterable table with create/edit/delete/regenerate-password dialogs
  * Groups: card grid with create/edit/delete and color preview
  * Schedule: 5-day weekly schedule config + week navigator with Generate Week and per-day Send buttons
- Built MemberDashboard with 3 tabs:
  * Home: welcome gradient card, today's invitation card with confirm/decline, 4 stat cards, recent messages, profile
  * Invitations: upcoming + past invitations with inline confirm/decline buttons
  * Messages: full message list with type-specific icons (invitation / thank-you / reminder / announcement) and mark-all-as-read
- Applied warm amber/orange lunch-themed color palette throughout (no indigo/blue)
- Verified all flows with Agent Browser:
  * Admin login + dashboard rendering
  * Member login + dashboard rendering
  * Generate-week invitations creation
  * Member confirm flow triggers auto thank-you message to whole group
  * Admin dashboard reflects confirmed status with 2/2 indicator

Stage Summary:
- 10 members seeded across 5 groups (Group A-E), Monday=Group A through Friday=Group E
- Admin credentials: admin / admin123
- Member credentials: member1 through member10 with auto-generated passwords (displayed in seed output)
- All 11 todos completed, ESLint passes with 0 errors, dev log shows only 200 responses (no errors)
- App is fully runnable at http://localhost:3000 with hot reload enabled

---
Task ID: lunch-management-system-v2
Agent: Super Z (main)
Task: Add forgot-password flow, member profile management (username/password/photo), simulated email inbox for credential delivery, and inter-member chat.

Work Log:
- Extended Prisma schema: added avatar to Member; added EmailLog, ChatMessage, PasswordReset models
- Re-seeded database with credential emails auto-stored in each member's inbox
- Created new API routes:
  * POST /api/auth/forgot-password — generates reset token, stores email in member's inbox
  * POST /api/auth/reset-password — validates token, sets new password
  * GET /api/mailbox?email=xxx — public endpoint to view simulated email inbox (no login required)
  * PUT /api/member/profile — updates name, username, password (requires current password), avatar
  * GET /api/member/chat/contacts — lists all other members grouped by Your Group / Others, with unread counts and last message preview
  * GET /api/member/chat/messages?withId=xxx — returns conversation thread, marks incoming as read
  * POST /api/member/chat/send — sends a direct message to another member
  * POST /api/admin/members/[id]/send-credentials — generates new temp password, emails to member
- Updated existing routes:
  * POST /api/admin/members — auto-sends credentials email on member creation
  * POST /api/admin/members/[id]/password — also emails new password to member
  * GET /api/admin/members — returns avatar field
  * GET /api/member/dashboard — returns avatar field
- Built LoginPage enhancements:
  * "Forgot password?" link under password field (member tab only) — opens modal asking for email
  * "Open my email inbox" button (member tab) — opens Mailbox modal to view sent emails
  * Mailbox modal supports viewing individual emails, copying content, jumping to reset
  * Reset password modal accepts token + new password
- Built MemberAccount component (Account tab):
  * Profile header card with avatar (click to upload from file, base64 stored in DB)
  * Editable name and username, read-only email and phone
  * Change password section requiring current password verification
  * Email inbox access button
  * Logout button
- Built MemberChat component (Chat tab):
  * Two-pane layout: contacts list (left) + message thread (right)
  * Contacts grouped into "Your Group" and "Other Members" with search filter
  * Unread badge per contact and total in header
  * Last message preview and timestamp
  * Message bubbles with date separators, read receipts (single/double check)
  * Optimistic send with polling every 3s for new messages
  * Mobile-responsive (single pane on small screens)
- Updated MemberDashboard:
  * Added 2 new tabs (Chat, Account) for total of 5
  * Header now shows avatar (click to jump to Account) and Inbox button
  * Responsive tab labels on mobile
- Updated AdminMembers table:
  * Added "Send credentials to email" button (paper plane icon) per row
  * Disabled when member has no email on file
  * Regenerate password dialog now shows email delivery confirmation
- Fixed two infrastructure issues during dev:
  * Prisma client global cache became stale after schema update — added cache-busting check in src/lib/db.ts
  * SQLite does not support `mode: 'insensitive'` — replaced with plain equality

Stage Summary:
- All 9 todos completed
- ESLint passes with 0 errors / 0 warnings
- Dev server runs cleanly (only 200 responses after fixes)
- Agent Browser verified end-to-end:
  * "Open my email inbox" from login page → views credential email with username + temp password
  * "Forgot password?" → enters email → reset token appears in inbox → reset password → login with new password succeeds
  * Member Account tab → change username → save → username updated
  * Member Chat tab → Bob sends message to Alice → Alice logs in → sees 1 unread badge → opens thread → message visible
  * Admin Members table → click "Send credentials" → new credentials email appears in member's inbox

---
Task ID: lunch-management-system-v3
Agent: Super Z (main)
Task: Fix chat errors and modernize chat UI; fix group distribution chart data overlap issue.

Work Log:
- Investigated MemberChat component and found multiple issues:
  1. `loadContacts` had `activeContact` in its dependency array, causing the 10s poll interval to be destroyed/recreated on every contact change
  2. `loadMessages` called `loadContacts` after every load, creating recursive polls (3s × 10s = redundant requests)
  3. Contacts were sorted alphabetically, not by recent activity (modern chat apps sort by last message time)
  4. `loadingMessages` was set true on every 3s poll, causing flashing "Loading..." text
  5. Auto-scroll used `scrollIntoView` on a sentinel inside ScrollArea — unreliable
  6. Optimistic temp id `temp-${Date.now()}` could collide if two messages sent in same ms
- Fixed chat API `/api/member/chat/contacts`:
  * Added `lastActivityAt` field to each contact
  * Sort contacts by most recent activity first (modern chat behavior)
  * No-message contacts fall to bottom in alphabetical order
- Completely rewrote `MemberChat.tsx` with:
  * **Ref-based polling**: `activeContactIdRef` breaks the circular dependency — poll functions no longer need `activeContact` in their deps
  * **Decoupled polls**: contacts every 15s, messages every 4s, no recursive calls
  * **Smart loading state**: `loadingMessages` only true on first load, not on every poll
  * **Smart auto-scroll**: only scrolls to bottom if user is within 120px of bottom (doesn't yank scroll when reading older messages)
  * **Modern WhatsApp/iMessage-style UI**:
    - Two-pane layout with contacts list (left) and message thread (right)
    - Contact avatars with online indicator dots (green)
    - Per-contact unread badges (red, top-right of avatar)
    - Last message preview with "You:" prefix for sent messages
    - Timestamps with smart formatting (HH:MM today, weekday for <7 days, Mon DD otherwise)
    - Thread header with avatar, "● Active now" status, group name, and call/video/more buttons
    - Message bubbles grouped by sender with 2-minute window (consecutive messages from same sender share a group)
    - Date separators with "Today" / "Yesterday" / weekday / "Mon DD, YYYY" formatting
    - Read receipts: single check (sent) → double check (read, blue)
    - Avatars next to incoming messages (only on last message of group, like iMessage)
    - Modern input with Textarea (auto-grow), attach button, emoji button, circular send button
    - "Press Enter to send · Shift+Enter for new line" hint
    - Optimistic UI on send with proper temp id collision protection
    - Force auto-scroll when user sends a message
    - Empty state with icon and helpful copy
- Investigated AdminOverview chart data overlap:
  * Pie chart used `label={(entry) => entry.value}` to render the value next to each slice
  * With 5 groups × 2 members each = 5 equal-sized slices, the per-slice labels stacked at the same angle and overlapped
  * Side panel showed the same data as the legend (redundant display)
  * The `colorMap` used a derived string key (`'amber-500'`) extracted from Tailwind class names — fragile
- Fixed AdminOverview chart:
  * Removed per-slice labels (no more overlap)
  * Converted pie to donut with center overlay showing "10 TOTAL"
  * Single source of truth for colors: `GROUP_COLORS` map keyed by group color name (amber/rose/emerald/etc.)
  * Side legend is now the definitive display: name + percentage + member count
  * Donut has `paddingAngle={3}` and `strokeWidth={2}` with card-colored stroke for clean separation
  * Tooltip shows "X members (Y%)" on hover
  * Weekly bar chart also improved: removed redundant Legend (since only 2 series), added `maxBarSize` to prevent over-wide bars, removed vertical grid lines, removed axis lines/tick marks for cleaner look

Stage Summary:
- All 5 todos completed
- ESLint passes with 0 errors / 0 warnings
- Dev server runs cleanly (only 200 responses, no chat errors)
- Chat API calls reduced from ~30+/min to ~15/min (decoupled polling)
- Agent Browser verified end-to-end:
  * Admin Overview donut chart shows clean 5 slices with center "10 TOTAL" and side legend with "20% of total" + "2 members" per group (no overlap)
  * Weekly bar chart shows clean stacked bars with no overlap
  * Member Chat: Alice logs in → sees Bob at top of "Your Group" with unread badge → opens thread → modern bubbles with avatar, timestamp, read receipts → sends reply → contact list updates with "You:" prefix
  * Carol (Group B) sends Alice a message → Alice logs in → sees Carol at top of "Other Members" with unread badge → opens thread → message visible with modern bubble styling
  * Contact sorting by last activity works correctly across both "Your Group" and "Other Members" sections
  * Unread badges clear correctly when thread is opened
  * No flashing "Loading..." during background polls

---
Task ID: lunch-management-system-v4
Agent: Super Z (main)
Task: Change member status flow — self-registration creates PENDING (not APPROVED), admin approves to set Active, admin can change to Active/Inactive/Suspended at any time. All status control by admin.

Work Log:
- Prisma schema: added approvedAt (DateTime?), approvedById (String?), rejectionReason (String?) fields to Member model
- Applied schema via `prisma db push` (SQLite, no migration file needed)
- Updated /api/auth/register: status='PENDING' (was 'APPROVED'); new success message tells user their account is pending admin approval
- Rewrote /api/admin/members/[id]/approve: no longer regenerates username/password (member already chose their own at registration); just flips status PENDING→APPROVED, saves approvedAt + approvedById, sends "Your account is approved" notification email (no credentials in email)
- Rewrote /api/admin/members/[id]/reject: no longer wipes username/passwordHash (so admin can reactivate the member later without re-registration); just sets status=REJECTED, saves rejectionReason, notifies member by email
- Updated /api/admin/members GET + /api/admin/members/[id] PUT to return approvedAt, approvedById, rejectionReason in the response payload
- Added missing API client methods to src/lib/api.ts: listPending(), approveMember(id, groupId?), rejectMember(id, reason?)
- Updated updateMember() type signature to accept status field
- AdminMembers UI: replaced the 2-way Suspend/Activate toggle with a 3-way dropdown menu (Active / Suspended / Inactive) — current status is highlighted with a checkmark and disabled; for PENDING members shows a prominent "Approve" button instead of the dropdown
- AdminPending UI: removed all "auto-generated credentials" messaging; approve dialog now says "they can log in with the username and password they chose during sign-up" and shows a clean success panel
- AdminDashboard: added a "Pending" tab between Overview and Members with an animated pulsing amber badge showing the count of pending registrations
- LoginPage register modal: dialog description warns "After sign-up, your account will be pending admin approval"; success screen now shows amber-themed "Registration Submitted!" with explanation that admin approval is required

Stage Summary:
- All 10 todos completed
- ESLint passes with 0 errors/warnings on all changed files
- Dev server runs cleanly (only 200/403 responses in logs, no errors)
- Wrote and ran end-to-end test script (scripts/test-status-flow.mjs) — all 10 steps pass:
  1. Admin login → 200
  2. Member registers → 200 (status=PENDING)
  3. Pending member tries login → 403 (blocked)
  4. Admin pending list contains new member
  5. Admin approves → 200 (status=APPROVED, approvedAt set)
  6. Approved member login → 200 with role=member
  7. Member in admin list has status=APPROVED + approvedAt set
  8. Admin sets SUSPENDED → member login blocked with "suspended" message
  9. Admin sets REJECTED → member login blocked with "inactive" message
  10. Admin reactivates (APPROVED) → original password still works, member can log in again
- New status flow:
  - Member self-registers → PENDING (cannot login)
  - Admin approves → APPROVED/Active (can login with chosen credentials)
  - Admin can change to SUSPENDED (temporary, can be reactivated) or REJECTED/Inactive (also reactivatable)
  - Reactivation restores login with original password — no reset required
- Admin controls all status transitions from Members tab (3-way dropdown) or Pending tab (Approve button)

---
Task ID: lunch-management-system-v5
Agent: Super Z (main)
Task: Implement two-tier admin system. Super Admins can create/add admins and promote members to admin. Regular Admins (created by super admins) have full system access EXCEPT they cannot create/edit/delete other admins or promote members.

Work Log:
- Prisma schema: added adminRole field to Admin model — values 'SUPER' (system/super admin) | 'ADMIN' (regular admin). Default 'ADMIN'.
- Applied schema via `prisma db push`. Regenerated Prisma client.
- Ran one-off migration script to set existing admins: isDefaultAdmin=true → SUPER, others → ADMIN. Verified seeded admin now has adminRole=SUPER.
- Updated src/lib/auth.ts:
  * Added `AdminRole = 'SUPER' | 'ADMIN'` type
  * Extended SessionUser admin variant to include `adminRole: AdminRole`
  * Added `isSuperAdmin(session)` type-guard helper
  * getSessionUser now backfills adminRole='ADMIN' for legacy sessions without the field
- Updated /api/auth/login: when creating an admin session, sets `adminRole` from the DB record (admin.adminRole === 'SUPER' ? 'SUPER' : 'ADMIN'). Login response also returns adminRole to the client.
- Updated seed script (scripts/seed.ts): default admin now created with adminRole='SUPER'.
- Authorization changes:
  * POST /api/admin/admins (create admin): now requires SUPER. Created admins are always adminRole=ADMIN.
  * PUT /api/admin/admins/[id] (update admin): SUPER can update any admin. Regular ADMIN can update only their own profile (name, username, email, password). adminRole is intentionally NOT editable via this endpoint.
  * DELETE /api/admin/admins/[id]: requires SUPER. Prevents self-deletion. Prevents deleting the last SUPER admin (safety: prevents lock-out).
  * NEW POST /api/admin/admins/promote: SUPER only. Promotes an existing Member to a new Admin account. The member keeps their member account; gets a new admin account with adminRole=ADMIN. Username defaults to the member's username (with numeric suffix if collision). Password: optionally provided by super admin (>=8 chars), else auto-generated 12-char password returned in response. Notifies by email.
- Updated api.ts:
  * Added AdminRole export
  * Extended SessionUser interface with optional adminRole
  * listAdmins() now returns admins with adminRole, isDefaultAdmin + top-level canManage flag + currentRole
  * Added promoteMemberToAdmin() client method
- AdminAdmins UI (src/components/lunch/AdminAdmins.tsx) — completely rewritten:
  * Shows SUPER vs ADMIN badge next to each admin (golden Crown for SUPER, violet ShieldCheck for ADMIN)
  * Header shows current user's role (golden "You are Super Admin" badge or muted "View only")
  * "Add Admin" button only visible if canManage=true (SUPER)
  * Edit button: shown for SUPER on anyone; for ADMIN only on their own row
  * Delete button: only shown for SUPER, disabled on self
  * Banner explaining the tier system shown to non-SUPER admins
  * Create dialog has explicit note: "New admins are created as Regular Admins. They cannot create, edit, or delete other admins — only Super Admins can do that."
- AdminMembers UI (src/components/lunch/AdminMembers.tsx):
  * Added isSuperAdmin prop (passed from AdminDashboard)
  * Added Crown "Promote to Admin" button on each member row — only visible to SUPER admins
  * New Promote dialog: lets SUPER admin optionally set a password (else auto-generate), shows result panel with username + temp password + delivery status
  * Info box clarifies "the member keeps their member account" and "they cannot create or delete other admins"
- AdminDashboard:
  * Added AdminAdmins tab (with Crown icon for SUPER admins) between Payments and end of tabs
  * Loads admins list alongside stats/members/groups; sets currentAdminRole from api.me() response
  * Passes isSuperAdmin flag to AdminMembers

Stage Summary:
- All 13 todos completed
- ESLint passes with 0 errors/warnings on all changed files
- TypeScript clean (no new errors on changed files)
- Dev server runs cleanly (only 200/400/403 responses in logs)
- Wrote E2E test script (scripts/test-admin-tiers.mjs) — all 14 steps pass:
  1. SUPER admin login → adminRole=SUPER
  2. SUPER lists admins → canManage=true
  3. SUPER creates Regular Admin → 200
  4. Regular admin login → adminRole=ADMIN
  5. Regular admin lists admins → canManage=false
  6. Regular admin tries to create admin → 403 (FORBIDDEN)
  7. Regular admin tries to promote member → 403 (FORBIDDEN)
  8. Regular admin tries to delete SUPER → 403 (FORBIDDEN)
  9. Regular admin tries to edit SUPER → 403 (FORBIDDEN)
  10. Regular admin edits own profile → 200 (OK)
  11. SUPER promotes a member → 200, new admin has adminRole=ADMIN, temp password returned
  12. Promoted member logs in as admin with temp password → 200, role=admin, adminRole=ADMIN
  13. SUPER tries to delete their own account → 400 (prevented)
  14. Cleanup successful
- Two-tier admin model:
  | Action | SUPER admin | Regular ADMIN |
  |--------|-------------|---------------|
  | Manage members | ✅ | ✅ |
  | Manage groups | ✅ | ✅ |
  | Manage schedule | ✅ | ✅ |
  | Use chat | ✅ | ✅ |
  | Manage payments | ✅ | ✅ |
  | View admin list | ✅ | ✅ |
  | Create new admin | ✅ | ❌ (403) |
  | Edit other admins | ✅ | ❌ (403) |
  | Delete admins | ✅ | ❌ (403) |
  | Promote member to admin | ✅ | ❌ (403) |
  | Edit own profile | ✅ | ✅ |

---
Task ID: lunch-management-system-v6
Agent: Super Z (main)
Task: Regular Admin sees only their own card in Admins tab (cannot see Super Admin). Regular Admins submit reports to Super Admins and chat privately with Super Admins (members and other regular admins cannot access these chats). Super Admin sees all activity.

Work Log:
- Prisma schema additions:
  * Added AdminChatMessage model (id, fromAdminId, toAdminId, content, read, createdAt) for private admin-to-admin chat
  * Added AdminReport model (id, fromAdminId, title, body, status, reviewerNote, reviewedAt, reviewedById, createdAt) for Regular→Super reports
  * Added ReportStatus enum: SUBMITTED, REVIEWED, ARCHIVED
  * Added relations on Admin: chatSent, chatReceived, reports, reviewedReports
  * Applied schema via `prisma db push` + `prisma generate`
- Updated GET /api/admin/admins:
  * For Regular Admin: returns ONLY their own entry (adminRole=ADMIN, isSelf=true, canManage=false, currentRole='ADMIN')
  * For Super Admin: returns ALL admins (full list, canManage=true, currentRole='SUPER')
  * This means Regular Admins cannot see Super Admin or any other admin account
- Created NEW /api/admin/admin-chat/contacts:
  * Super Admin sees all Regular Admins as contacts (cannot chat with other Supers — they manage them instead)
  * Regular Admin sees all Super Admins as contacts
  * Returns contacts list with lastMessage, unreadCount, lastActivityAt + myRole + sectionLabel metadata
- Created NEW /api/admin/admin-chat/messages?withId=xxx:
  * Returns the conversation thread between current admin and target admin
  * Permission: SUPER can only chat with ADMIN; ADMIN can only chat with SUPER (super↔super and regular↔regular are blocked)
  * Marks received messages as read on retrieval
- Created NEW /api/admin/admin-chat/send:
  * Sends admin-to-admin message
  * Same permission rules as messages endpoint
  * Content truncated to 2000 chars
- Created NEW /api/admin/reports GET/POST:
  * GET: Super Admin sees ALL reports; Regular Admin sees only their own submitted reports
  * Returns canReview (true for SUPER), canSubmit (true for Regular), myRole
  * POST: Only Regular Admins can submit reports (Supers get 403). Validates title (≤200 chars) and body (≤10000 chars)
- Created NEW /api/admin/reports/[id] PATCH:
  * Super Admin only (Regular Admins get 403)
  * Can update status to REVIEWED or ARCHIVED, with optional reviewerNote
  * Sets reviewedAt + reviewedById automatically
- Updated src/lib/api.ts:
  * Added AdminReport interface and ReportStatus type
  * Extended ChatContact with optional adminRole + email fields (for admin-to-admin contacts)
  * Added adminAdminChatContacts, adminAdminChatMessages, adminAdminChatSend methods
  * Added listReports, submitReport, updateReport methods
- Restricted existing admin-to-member chat APIs to SUPER only:
  * /api/admin/chat/contacts → 403 for Regular Admins
  * /api/admin/chat/messages → 403 for Regular Admins
  * /api/admin/chat/send → 403 for Regular Admins
- Updated AdminAdmins.tsx UI:
  * For Regular Admin: shows only their own card (since API returns only their entry), with violet "Regular Admin" badge and message: "You have full access to members, groups, schedule, chat, and payments"
  * Updated banner to direct Regular Admins to use Admin Chat tab or submit a Report
  * For Super Admin: shows full admin list with SUPER/ADMIN badges
- Created NEW AdminAdminChat.tsx component:
  * Two-pane WhatsApp-style layout: contacts (left) + thread (right)
  * Section header shows "Regular Admins" (for SUPER) or "Super Admins" (for Regular)
  * Contact cards show admin role badge (Crown for SUPER, ShieldCheck for Regular)
  * Unread badges, last message preview, smart time formatting
  * Message bubbles grouped by sender with date separators
  * Read receipts (single check → double check)
  * "Private" badge in header to emphasize confidentiality
  * Empty states with helpful copy
- Created NEW AdminReports.tsx component:
  * List view with status filter tabs (All / Submitted / Reviewed / Archived)
  * Click any report to open detail dialog
  * For Regular Admin: "New Report" button to submit (title + body form with char counter)
  * For Super Admin: review panel in detail dialog (mark as Reviewed, Archive, optional reviewer note)
  * Shows fromAdmin name (Super Admin only sees this), reviewedBy, reviewerNote
  * Status badges with icons (Clock / CheckCircle2 / Archive)
- Updated AdminDashboard.tsx:
  * Added 3 new tabs: Member Chat (SUPER only), Admin Chat (both), Reports (both)
  * Renamed old "Chat" tab to "Member Chat" — only visible to Super Admins
  * Added "Admin Chat" tab with ShieldCheck icon — visible to all admins
  * Added "Reports" tab with FileText icon — visible to all admins
  * Added safety: if Regular Admin somehow has `tab='chat'` selected (e.g. after role change), auto-resets to 'overview'
- Fixed pre-existing TypeScript issue in /api/admin/chat/contacts/route.ts:
  * Had duplicate `username` keys in the where clause — restructured using `AND: [...]`

Stage Summary:
- All 15 todos completed
- ESLint passes with 0 errors/warnings on all changed files
- TypeScript clean on all changed files
- Dev server runs cleanly (only 200/403 responses in logs)
- Wrote E2E test script (scripts/test-admin-chat-reports.mjs) — all 18 steps pass:
  1. SUPER login → 200
  2. SUPER creates Regular Admin
  3. Regular admin login → 200
  4. Regular admin lists admins → sees ONLY their own entry (no SUPER visible) ✅
  5. SUPER lists admins → sees all admins ✅
  6. Regular admin tries member chat → 403 Forbidden ✅
  7. Regular admin admin-chat contacts → sees Super Admins ✅
  8. Regular admin sends message to Super → 200 ✅
  9. SUPER reads messages → sees the message from Regular ✅
  10. Super replies → 200 ✅
  11. Regular admin submits report → 200 ✅
  12. SUPER tries to submit report → 403 Forbidden ✅
  13. SUPER lists reports → sees Regular's report, canReview=true ✅
  14. Regular admin lists reports → sees their own, canSubmit=true, canReview=false ✅
  15. SUPER reviews report → 200 ✅
  16. Regular admin tries to review → 403 Forbidden ✅
  17. Regular admin tries to message another regular → 403 Forbidden ✅
  18. Cleanup successful

- New visibility matrix:
  | Action | SUPER Admin | Regular ADMIN |
  |--------|-------------|--------------|
  | View all admins | ✅ | ❌ (sees only own card) |
  | Chat with members | ✅ | ❌ (403) |
  | Chat with Super Admins | N/A (is Super) | ✅ (via Admin Chat) |
  | Chat with Regular Admins | ✅ (via Admin Chat) | ❌ (403) |
  | Submit reports | ❌ (403) | ✅ |
  | Review reports | ✅ | ❌ (403) |
  | View all reports | ✅ | ✅ (own only) |

---
Task ID: lunch-management-system-v7
Agent: Super Z (main)
Task: Convert admin dashboard from horizontal top tabs to a sidebar layout (for both Super Admins and Regular Admins).

Work Log:
- Completely rewrote src/components/lunch/AdminDashboard.tsx — replaced the horizontal Tabs/TabsList with a fixed left sidebar + main content area layout
- Sidebar layout (desktop, md+):
  * Fixed 256px (md) / 288px (lg) width, sticky top, full viewport height
  * Logo + brand at top (Lunch Schedule · Viditure Teams)
  * Role badge: SUPER admins get amber gradient badge with Crown icon + name; Regular Admins get violet gradient badge with ShieldCheck icon + name
  * Nav items grouped into 4 sections with uppercase labels:
    - Dashboard: Overview, Pending
    - Communication: Member Chat (Super only), Admin Chat, Reports
    - Management: Members, Groups, Schedule
    - System: Payments, Admins
  * Active item: gradient background + left accent bar + matching icon color (amber for SUPER, violet for Regular)
  * Badges: pending count pulses amber; member/group counts are secondary badges
  * Footer: Refresh Data, My Account, Logout buttons (full-width, left-aligned with icons)
- Sidebar layout (mobile, <md):
  * Sidebar hidden, hamburger menu button appears in top bar
  * Tapping hamburger opens a Sheet (slide-in drawer) from the left containing the same sidebar
  * Sheet includes a close (X) button overlay
  * Selecting any nav item automatically closes the drawer
- Top bar (main content area):
  * Mobile: hamburger menu button (left) + page title + refresh + account avatar
  * Desktop: page title with section icon + "Super Admin Dashboard" or "Regular Admin Dashboard" subtitle
  * Refresh icon button (compact) on the right
  * Account avatar (amber gradient for SUPER with Crown icon, violet gradient for Regular with ShieldCheck icon)
- Content area:
  * Animated transition (motion.div) between tabs
  * Same content components used (AdminOverview, AdminMembers, etc.)
  * Mobile footer hint: "Tap the menu icon to navigate · Logged in as Super Admin"
- Account modal:
  * Updated title with role-aware icon (Crown for SUPER, ShieldCheck for Regular) and role badge
- Fixed bug in /api/auth/me: was not returning adminRole, which caused the dashboard to default to ADMIN role and hide Member Chat tab even for SUPER admins. Now returns `adminRole: 'SUPER' | 'ADMIN'` in the user object.
- Role-aware filtering preserved:
  * Member Chat tab still SUPER-only (filtered out for Regular Admins via allNavItems.filter(item => !item.superOnly || isSuper))
  * All other tabs visible to both roles
  * Admins tab badge count differs by role: Super sees total count, Regular sees 1 (their own)
  * Safety effect: if Regular Admin somehow has `tab='chat'` selected, auto-resets to 'overview'

Stage Summary:
- ESLint passes with 0 errors/warnings on all changed files
- TypeScript clean (no new errors)
- Dev server runs cleanly (all 200 responses, zero errors)
- Verified end-to-end with agent-browser:
  * SUPER admin (admin/admin123) login → sees sidebar with all 10 nav items including "Member Chat"
  * Sidebar items grouped into 4 sections (Dashboard, Communication, Management, System) with proper labels
  * Active item highlighted with amber gradient + left accent bar for SUPER admin
  * Account avatar uses amber gradient with Crown icon for SUPER admin
  * Tapping nav items switches content correctly (tested Overview → Pending → Member Chat)
  * Mobile viewport (390x844, iPhone 14): hamburger menu button appears, opens Sheet drawer with all nav items, selecting item closes drawer and shows content
  * Regular Admin (regular_test/regularPass123) login → sidebar correctly hides "Member Chat" tab
  * Regular Admin sidebar uses violet gradient theme throughout
  * Regular Admin clicking "Admins" tab shows only their own card (adminsCount=1)
- Screenshots saved:
  * /home/z/my-project/download/admin-sidebar-super.png (SUPER admin desktop, Overview tab)
  * /home/z/my-project/download/admin-sidebar-members.png (SUPER admin, Members tab)
  * /home/z/my-project/download/admin-sidebar-mobile-top.png (mobile view, top of page)
  * /home/z/my-project/download/admin-sidebar-mobile-drawer.png (mobile drawer open)
  * /home/z/my-project/download/admin-sidebar-regular.png (Regular Admin desktop, Overview tab)
  * /home/z/my-project/download/admin-sidebar-regular-admins.png (Regular Admin, Admins tab — only own card visible)

- Theme differentiation:
  | Element | SUPER Admin | Regular Admin |
  |---------|-------------|---------------|
  | Role badge | Amber gradient + Crown | Violet gradient + ShieldCheck |
  | Active nav item | Amber gradient bg + amber ring | Violet gradient bg + violet ring |
  | Active accent bar | Amber-to-orange gradient | Violet-to-purple gradient |
  | Account avatar | Amber gradient + Crown icon | Violet gradient + ShieldCheck icon |
  | "Member Chat" tab | Visible | Hidden |
  | Admins list | All admins | Own card only |
