import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser, hashPassword, generatePassword } from '@/lib/auth'

// GET /api/admin/members - list all members with their group
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const members = await db.member.findMany({
    include: { group: true },
    orderBy: { createdAt: 'asc' },
  })

  // Strip passwordHash
  const safe = members.map((m) => ({
    id: m.id,
    name: m.name,
    username: m.username,
    email: m.email,
    phone: m.phone,
    avatar: m.avatar,
    status: m.status,
    approvedAt: m.approvedAt,
    approvedById: m.approvedById,
    rejectionReason: m.rejectionReason,
    firebaseUid: m.firebaseUid,
    groupId: m.groupId,
    group: m.group,
    createdAt: m.createdAt,
    updatedAt: m.updatedAt,
  }))

  return NextResponse.json({ members: safe })
}

// POST /api/admin/members - create a new member with auto-generated credentials
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await req.json()
    const { name, username, email, phone, groupId, password } = body

    if (!name || !username) {
      return NextResponse.json({ error: 'Name and username are required' }, { status: 400 })
    }

    // Check username uniqueness
    const existing = await db.member.findUnique({ where: { username } })
    if (existing) {
      return NextResponse.json({ error: 'Username already exists' }, { status: 409 })
    }

    const finalPassword = password || generatePassword(8)

    const member = await db.member.create({
      data: {
        name,
        username,
        email: email || null,
        phone: phone || null,
        groupId: groupId || null,
        passwordHash: hashPassword(finalPassword),
      },
      include: { group: true },
    })

    // Send credentials email to member's inbox (real SMTP if configured)
    if (member.email) {
      const { sendEmail } = await import('@/lib/mailer')
      await sendEmail({
        to: member.email,
        subject: 'Your Lunch Schedule Account Credentials',
        body: `Hello ${member.name},\n\nWelcome to the Lunch Schedule For Viditure Teams system! Your account has been created by the administrator.\n\nUsername: ${member.username}\nTemporary Password: ${finalPassword}\n\nPlease log in at the portal and change your password after first login.\n\nBest regards,\nLunch Schedule For Viditure Teams Admin`,
        type: 'CREDENTIALS',
        memberId: member.id,
      })
    }

    return NextResponse.json({
      member: {
        id: member.id,
        name: member.name,
        username: member.username,
        email: member.email,
        phone: member.phone,
        avatar: member.avatar,
        groupId: member.groupId,
        group: member.group,
        createdAt: member.createdAt,
      },
      generatedPassword: password ? null : finalPassword,
    })
  } catch (e) {
    console.error('Create member error:', e)
    return NextResponse.json({ error: 'Failed to create member' }, { status: 500 })
  }
}
