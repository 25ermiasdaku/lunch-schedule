import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { verifyPassword, createSessionCookie, type SessionUser } from '@/lib/auth'

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json()

    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 })
    }

    // Try admin first
    const admin = await db.admin.findUnique({ where: { username } })
    if (admin && admin.passwordHash && verifyPassword(password, admin.passwordHash)) {
      const session: SessionUser = {
        role: 'admin',
        id: admin.id,
        username: admin.username,
        name: admin.name,
        adminRole: admin.adminRole === 'SUPER' ? 'SUPER' : 'ADMIN',
      }
      const res = NextResponse.json({
        role: 'admin',
        username: admin.username,
        name: admin.name,
        adminRole: session.adminRole,
      })
      res.cookies.set('lunch-session', createSessionCookie(session), {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      })
      return res
    }

    // Try member — look up by username OR email
    const member = await db.member.findFirst({
      where: {
        OR: [
          { username },
          { email: username },
        ],
      },
    })

    if (member && member.passwordHash && verifyPassword(password, member.passwordHash)) {
      // Check member status — only APPROVED (Active) members can log in
      if (member.status === 'SUSPENDED') {
        return NextResponse.json({ error: 'Your account has been suspended. Please contact the administrator.' }, { status: 403 })
      }
      if (member.status === 'REJECTED') {
        return NextResponse.json({ error: 'Your account is inactive. Please contact the administrator.' }, { status: 403 })
      }
      if (member.status === 'PENDING') {
        return NextResponse.json({ error: 'Your account is pending approval. Please contact the administrator.' }, { status: 403 })
      }

      const session: SessionUser = {
        role: 'member',
        id: member.id,
        username: member.username,
        name: member.name,
        groupId: member.groupId,
      }
      const res = NextResponse.json({
        role: 'member',
        username: member.username,
        name: member.name,
      })
      res.cookies.set('lunch-session', createSessionCookie(session), {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      })
      return res
    }

    if (member && !member.passwordHash) {
      return NextResponse.json({ error: 'Your account is not yet activated. Please contact the administrator.' }, { status: 403 })
    }

    return NextResponse.json({ error: 'Invalid username or password' }, { status: 401 })
  } catch (e) {
    console.error('Login error:', e)
    return NextResponse.json({ error: 'Login failed' }, { status: 500 })
  }
}
