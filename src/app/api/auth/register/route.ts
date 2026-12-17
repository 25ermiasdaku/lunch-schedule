import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { hashPassword } from '@/lib/auth'

// POST /api/auth/register
// Public member self-registration. The member chooses their own username and password.
// Account is created with status=PENDING — admin must approve before the member can log in.
// Once approved, the member logs in with the credentials they chose here.
// Username and email must be unique across the ENTIRE system (members + admins).
export async function POST(req: NextRequest) {
  try {
    const { name, email, username, password, phone, firebaseUid } = await req.json()

    if (!name || !email || !username || !password) {
      return NextResponse.json({ error: 'Name, email, username, and password are all required' }, { status: 400 })
    }

    const trimmedName = name.trim()
    const trimmedEmail = email.trim().toLowerCase()
    const trimmedUsername = username.trim()

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      return NextResponse.json({ error: 'Please enter a valid email address' }, { status: 400 })
    }

    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(trimmedUsername)) {
      return NextResponse.json({ error: 'Username must be 3-30 characters: letters, numbers, dots, underscores, hyphens only.' }, { status: 400 })
    }

    if (password.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters long' }, { status: 400 })
    }

    // Cross-table uniqueness checks
    const memberByUsername = await db.member.findUnique({ where: { username: trimmedUsername } })
    if (memberByUsername) {
      return NextResponse.json({ error: 'This username is already taken. Please choose another.' }, { status: 409 })
    }
    const adminByUsername = await db.admin.findUnique({ where: { username: trimmedUsername } })
    if (adminByUsername) {
      return NextResponse.json({ error: 'This username is already taken. Please choose another.' }, { status: 409 })
    }

    const memberByEmail = await db.member.findUnique({ where: { email: trimmedEmail } })
    if (memberByEmail) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 })
    }
    const adminByEmail = await db.admin.findUnique({ where: { email: trimmedEmail } })
    if (adminByEmail) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 })
    }

    const member = await db.member.create({
      data: {
        name: trimmedName,
        email: trimmedEmail,
        username: trimmedUsername,
        passwordHash: hashPassword(password),
        phone: phone?.trim() || null,
        status: 'PENDING',
        firebaseUid: firebaseUid || null,
      },
    })

    return NextResponse.json({
      ok: true,
      message: 'Registration successful! Your account is now pending administrator approval. You will be notified by email once approved, after which you can log in with the username and password you chose.',
      memberId: member.id,
      username: trimmedUsername,
    })
  } catch (e) {
    console.error('Registration error:', e)
    return NextResponse.json({ error: 'Registration failed' }, { status: 500 })
  }
}
