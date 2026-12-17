# Lunch Schedule For Viditure Teams

A full-stack Lunch Management System built with **Next.js 16**, **TypeScript**, **Tailwind CSS 4**, **shadcn/ui**, and **Prisma (SQLite)**.

## Features

### Authentication & Authorization
- **Two-tier admin system**: Super Admin (system admin) + Regular Admin
- **Member self-registration** with admin approval flow (PENDING → APPROVED)
- **Member login** with username or email
- **Forgot password** flow with email-delivered reset tokens
- **Simulated email inbox** (no SMTP needed for development)
- **Session cookies** (httpOnly, 7-day expiry)

### Member Management
- Members can sign up from the login page (status = PENDING)
- Admins approve/reject pending registrations
- Admins can change member status: Active / Suspended / Inactive
- Admins can create members directly (auto-generates credentials)
- Members can update their own profile (name, username, avatar, password)
- Members can delete their own account (Danger Zone, irreversible)

### Admin Management (Super Admin only)
- Super Admin can create Regular Admins
- Super Admin can promote Members to Admins
- Super Admin can edit/delete other admins
- Regular Admins see only their own admin card
- Cannot delete the last Super Admin (safety lock-out prevention)

### Communication
- **Member-to-member chat** (private, with read receipts, online indicators)
- **Admin-to-member chat** (Super Admin only)
- **Admin-to-admin chat** (Super ↔ Regular, private channel)
- **Reports**: Regular Admins submit reports to Super Admins; Super Admins review with notes

### Lunch Schedule
- 5 groups, 5 weekdays (Monday–Friday)
- Weekly invitation generation
- Members confirm/decline invitations
- Auto thank-you messages on full group confirmation
- Schedule rotation config

### Payments (Ethiopian Standard)
- Multiple payment methods: Telebirr, CBE, Dashen, Awash, Hibret, etc.
- Payment types: Lunch Fee, Membership, Deposit, Penalty, Custom
- Member uploads payment screenshots
- Admin approves/rejects payments
- Payment stats dashboard

### Dashboard
- **Sidebar layout** (responsive: drawer on mobile)
- Role-aware theme: amber for Super Admin, violet for Regular Admin
- Real-time stats, charts, group distribution donut chart
- Pending registrations badge with pulse animation

## Tech Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 16 (App Router, Turbopack) |
| Language | TypeScript |
| Styling | Tailwind CSS 4 |
| UI Components | shadcn/ui + Radix UI |
| Animations | Framer Motion |
| Charts | Recharts |
| Database | SQLite (via Prisma) |
| Auth | Custom scrypt + httpOnly cookies |
| Icons | Lucide React |

## Getting Started

### Prerequisites
- Node.js 18+ (recommend 20+)
- npm or bun

### Installation

```bash
# 1. Install dependencies
npm install
# or: bun install

# 2. Set up the database
npx prisma db push
npx prisma generate

# 3. Seed the database (creates 1 super admin + 5 groups + 10 members)
npx tsx scripts/seed.ts

# 4. Start the dev server
npm run dev
# or: bun dev
```

Open http://localhost:3000

### Default Credentials
- **Super Admin**: `admin` / `admin123`
- **Members**: `member1` through `member10` (passwords shown in seed output)
  - Each member also has a simulated email inbox at `http://localhost:3000/api/mailbox?email=<member-email>`

## Project Structure

```
.
├── prisma/
│   └── schema.prisma              # Database schema (Admin, Member, Group, Invitation, etc.)
├── public/                        # Static assets
├── scripts/
│   ├── seed.ts                    # Database seed script
│   ├── test-status-flow.mjs       # E2E test for member status flow
│   ├── test-admin-tiers.mjs       # E2E test for admin tier permissions
│   ├── test-admin-chat-reports.mjs # E2E test for admin chat + reports
│   └── test-danger-zone.mjs       # E2E test for self-service account deletion
├── src/
│   ├── app/
│   │   ├── api/                   # API routes (auth, admin, member, mailbox)
│   │   ├── layout.tsx             # Root layout
│   │   ├── page.tsx               # Home page (login or dashboard)
│   │   └── globals.css            # Global styles
│   ├── components/
│   │   ├── lunch/                 # App-specific components
│   │   │   ├── LoginPage.tsx
│   │   │   ├── AdminDashboard.tsx     # Sidebar layout for admins
│   │   │   ├── MemberDashboard.tsx    # Tab layout for members
│   │   │   ├── AdminOverview.tsx
│   │   │   ├── AdminMembers.tsx
│   │   │   ├── AdminGroups.tsx
│   │   │   ├── AdminSchedule.tsx
│   │   │   ├── AdminChat.tsx          # Super Admin → Member chat
│   │   │   ├── AdminAdminChat.tsx     # Admin ↔ Admin chat
│   │   │   ├── AdminReports.tsx       # Regular → Super reports
│   │   │   ├── AdminPayments.tsx
│   │   │   ├── AdminAdmins.tsx        # Super: manage admins; Regular: view own
│   │   │   ├── AdminPending.tsx       # Approve pending registrations
│   │   │   ├── AdminAccount.tsx
│   │   │   ├── MemberAccount.tsx      # Includes Danger Zone
│   │   │   ├── MemberChat.tsx
│   │   │   ├── MemberPayments.tsx
│   │   │   └── ...
│   │   └── ui/                    # shadcn/ui primitives
│   ├── lib/
│   │   ├── api.ts                 # API client + TypeScript types
│   │   ├── auth.ts                # Session/password utilities
│   │   ├── db.ts                  # Prisma client
│   │   ├── mailer.ts              # Email sending (SMTP or simulated)
│   │   └── rotation.ts            # Schedule rotation logic
│   └── hooks/                     # React hooks (useToast, useMobile)
├── .env                           # DATABASE_URL
├── .gitignore
├── components.json                # shadcn/ui config
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json
```

## Permission Matrix

| Action | Super Admin | Regular Admin | Member |
|--------|-------------|---------------|--------|
| View dashboard | ✅ | ✅ | ✅ (own) |
| Manage members | ✅ | ✅ | ❌ |
| Manage groups | ✅ | ✅ | ❌ |
| Manage schedule | ✅ | ✅ | ❌ |
| Chat with members | ✅ | ❌ | ✅ (with members) |
| Chat with admins | ✅ (regulars) | ✅ (supers) | ❌ |
| Submit reports | ❌ | ✅ | ❌ |
| Review reports | ✅ | ❌ | ❌ |
| Manage payments | ✅ | ✅ | ✅ (own) |
| Create admins | ✅ | ❌ | ❌ |
| Promote member to admin | ✅ | ❌ | ❌ |
| Delete admins | ✅ | ❌ | ❌ |
| View all admins | ✅ | ❌ (own only) | ❌ |
| Delete own account | N/A | N/A | ✅ (Danger Zone) |

## API Routes

### Auth
- `POST /api/auth/login` — Login (admin or member)
- `POST /api/auth/logout` — Logout
- `GET /api/auth/me` — Current session
- `POST /api/auth/register` — Member self-registration (status=PENDING)
- `POST /api/auth/forgot-password` — Request password reset
- `POST /api/auth/reset-password` — Reset password with token
- `POST /api/auth/change-credentials` — Change admin credentials

### Admin (requires admin session)
- `GET/POST /api/admin/admins` — List/create admins (Super only for POST)
- `PUT/DELETE /api/admin/admins/[id]` — Update/delete admin (Super only)
- `POST /api/admin/admins/promote` — Promote member to admin (Super only)
- `GET/POST /api/admin/members` — List/create members
- `PUT/DELETE /api/admin/members/[id]` — Update/delete member
- `POST /api/admin/members/[id]/approve` — Approve pending member
- `POST /api/admin/members/[id]/reject` — Reject (set Inactive)
- `POST /api/admin/members/[id]/password` — Regenerate password
- `POST /api/admin/members/[id]/send-credentials` — Email credentials
- `GET/POST /api/admin/groups` — List/create groups
- `PUT/DELETE /api/admin/groups/[id]` — Update/delete group
- `GET/PUT /api/admin/schedule` — Get/update weekly schedule
- `GET/POST /api/admin/invitations` — List/create invitations
- `POST /api/admin/invitations/send` — Send day invitations
- `GET /api/admin/pending` — List pending registrations
- `GET /api/admin/stats` — Dashboard statistics
- `GET /api/admin/chat/contacts` — Super: member chat contacts
- `GET /api/admin/chat/messages?withId=xxx` — Super: messages with member
- `POST /api/admin/chat/send` — Super: send to member
- `GET /api/admin/admin-chat/contacts` — Admin-to-admin contacts
- `GET /api/admin/admin-chat/messages?withId=xxx` — Admin-to-admin messages
- `POST /api/admin/admin-chat/send` — Send admin-to-admin message
- `GET/POST /api/admin/reports` — List/submit reports
- `PATCH /api/admin/reports/[id]` — Review report (Super only)
- `GET/POST /api/admin/payments` — List payments
- `PUT /api/admin/payments/[id]` — Update payment status
- `GET /api/admin/payments/stats` — Payment statistics

### Member (requires member session)
- `GET /api/member/dashboard` — Member dashboard data
- `GET /api/member/invitations` — Member's invitations
- `POST /api/member/invitations/[id]/confirm` — Confirm/decline
- `GET /api/member/messages` — Member's messages
- `PUT /api/member/profile` — Update profile
- `DELETE /api/member/profile` — Delete own account (Danger Zone)
- `GET /api/member/chat/contacts` — Member chat contacts
- `GET /api/member/chat/messages?withId=xxx` — Member chat messages
- `POST /api/member/chat/send` — Send chat message
- `PUT /api/member/chat/messages/[id]` — Edit chat message
- `DELETE /api/member/chat/messages/[id]` — Delete chat message
- `GET /api/member/payments` — Member's payments
- `POST /api/member/payments` — Create payment
- `POST /api/member/payments/[id]/confirm` — Confirm payment with screenshot

### Public
- `GET /api/mailbox?email=xxx` — View simulated email inbox
- `GET /api/email/status` — Check SMTP configuration
- `GET /api/firebase/status` — Check Firebase configuration
- `POST /api/bootstrap` — Initialize system (first-run)

## Testing

The project includes 4 E2E test scripts that verify the full stack:

```bash
# Member status flow: register → pending → approve → login → suspend → reactivate
node scripts/test-status-flow.mjs

# Admin tier permissions: super creates admin → regular can't create admins
node scripts/test-admin-tiers.mjs

# Admin chat + reports: regular submits report → super reviews
node scripts/test-admin-chat-reports.mjs

# Danger Zone: member deletes own account with password verification
node scripts/test-danger-zone.mjs
```

All tests require the dev server to be running on http://localhost:3000.

## Configuration

### Environment Variables
Create a `.env` file:
```
DATABASE_URL=file:/home/z/my-project/db/custom.db
```

### Email (Optional)
The system works without SMTP by using a simulated inbox. To enable real email:
1. Set SMTP env vars (see `src/lib/mailer.ts`)
2. Members can view their inbox at `/api/mailbox?email=their@email.com`

## License

MIT — see LICENSE file for details.

## Acknowledgments

Built with the Z.ai Super Z development platform.
