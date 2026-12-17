// Seed script for Lunch Management System
// Creates: 1 admin, 5 groups, 10 members (2 per group), schedule config

import { PrismaClient, DayOfWeek } from '@prisma/client'
import { randomBytes, scryptSync } from 'crypto'

const db = new PrismaClient()

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${hash}`
}

function generatePassword(length: number = 8): string {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789'
  let pwd = ''
  for (let i = 0; i < length; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return pwd
}

async function main() {
  console.log('Seeding database...')

  // Clear existing data
  await db.emailLog.deleteMany()
  await db.chatMessage.deleteMany()
  await db.passwordReset.deleteMany()
  await db.message.deleteMany()
  await db.confirmation.deleteMany()
  await db.invitation.deleteMany()
  await db.scheduleConfig.deleteMany()
  await db.member.deleteMany()
  await db.group.deleteMany()
  await db.admin.deleteMany()

  // 1. Create default admin (must change credentials on first login)
  const adminPassword = 'admin123'
  const admin = await db.admin.create({
    data: {
      username: 'admin',
      passwordHash: hashPassword(adminPassword),
      name: 'Default Administrator',
      mustChangeCredentials: true,
      isDefaultAdmin: true,
      adminRole: 'SUPER', // Super Admin (system admin) — can manage other admins
    },
  })
  console.log(`Created default admin: ${admin.username} / ${adminPassword} (SUPER, must change credentials on first login)`)

  // 2. Create 5 groups
  const groupData = [
    { name: 'Group A', color: 'amber' },
    { name: 'Group B', color: 'rose' },
    { name: 'Group C', color: 'emerald' },
    { name: 'Group D', color: 'violet' },
    { name: 'Group E', color: 'sky' },
  ]
  const groups = []
  for (const g of groupData) {
    const group = await db.group.create({ data: g })
    groups.push(group)
    console.log(`Created group: ${group.name}`)
  }

  // 3. Create 10 members (2 per group)
  const memberNames = [
    'Alice Johnson', 'Bob Smith',
    'Carol Davis', 'David Wilson',
    'Eva Brown', 'Frank Miller',
    'Grace Lee', 'Henry Taylor',
    'Ivy Anderson', 'Jack Martinez',
  ]

  const days = [DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY]

  const createdMembers = []
  for (let i = 0; i < memberNames.length; i++) {
    const groupIndex = Math.floor(i / 2)
    const group = groups[groupIndex]
    const username = `member${i + 1}`
    const password = generatePassword()
    const member = await db.member.create({
      data: {
        name: memberNames[i],
        username,
        passwordHash: hashPassword(password),
        email: `${username}@lunch.app`,
        phone: `+1-555-01${(i + 10).toString().padStart(2, '0')}`,
        groupId: group.id,
      },
    })
    createdMembers.push({ member, password, group })
    console.log(`Created member: ${member.username} / ${password} (${group.name})`)

    // Simulate sending credentials email to member's inbox
    await db.emailLog.create({
      data: {
        toEmail: member.email!,
        subject: `Your Lunch Schedule Account Credentials`,
        body: `Hello ${member.name},\n\nWelcome to the Lunch Schedule For Viditure Teams system! Your account has been created by the administrator.\n\nUsername: ${member.username}\nTemporary Password: ${password}\n\nPlease log in at the portal and change your password after first login.\n\nBest regards,\nLunch Schedule For Viditure Teams Admin`,
        type: 'CREDENTIALS',
        memberId: member.id,
      },
    })
  }

  // 4. Create schedule config: Monday=Group A, Tuesday=Group B, etc.
  for (let i = 0; i < days.length; i++) {
    await db.scheduleConfig.create({
      data: {
        dayOfWeek: days[i],
        groupId: groups[i].id,
      },
    })
    console.log(`Scheduled ${groups[i].name} for ${days[i]}`)
  }

  // 5. Create invitations for the current week
  const today = new Date()
  const day = today.getDay() // 0=Sunday, 1=Monday, ..., 6=Saturday
  const mondayOffset = day === 0 ? -6 : 1 - day
  const monday = new Date(today)
  monday.setDate(today.getDate() + mondayOffset)
  monday.setHours(0, 0, 0, 0)

  for (let i = 0; i < days.length; i++) {
    const inviteDate = new Date(monday)
    inviteDate.setDate(monday.getDate() + i)
    const group = groups[i]
    const invitation = await db.invitation.create({
      data: {
        groupId: group.id,
        dayOfWeek: days[i],
        date: inviteDate,
        weekStart: monday,
        status: 'PENDING',
      },
    })

    // Create invitation messages for each member of the group
    const groupMembers = createdMembers.filter(m => m.group.id === group.id)
    for (const { member } of groupMembers) {
      await db.message.create({
        data: {
          memberId: member.id,
          invitationId: invitation.id,
          type: 'INVITATION',
          title: `Lunch Invitation - ${days[i].charAt(0) + days[i].slice(1).toLowerCase()}`,
          content: `Hello ${member.name}, you are invited to lunch on ${days[i].charAt(0) + days[i].slice(1).toLowerCase()}, ${inviteDate.toDateString()} as part of ${group.name}. Please confirm your attendance.`,
        },
      })
    }
  }

  console.log('\n=== Seed completed successfully ===')
  console.log('\nAdmin credentials:')
  console.log(`  Username: admin`)
  console.log(`  Password: admin123`)
  console.log('\nMember credentials:')
  for (const { member, password, group } of createdMembers) {
    console.log(`  ${member.username} / ${password} (${group.name} - ${member.name})`)
  }
}

main()
  .catch((e) => {
    console.error('Seed error:', e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
