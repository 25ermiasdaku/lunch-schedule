import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

export async function GET() {
  const session = await getSessionUser()
  if (!session) {
    return NextResponse.json({ user: null })
  }

  if (session.role === 'admin') {
    const admin = await db.admin.findUnique({ where: { id: session.id } })
    if (!admin) return NextResponse.json({ user: null })
    return NextResponse.json({
      user: {
        role: 'admin',
        id: admin.id,
        username: admin.username,
        name: admin.name,
        email: admin.email,
        // Include adminRole so the client knows whether this is a SUPER or Regular admin.
        // SUPER admins see Member Chat + can manage other admins; Regular admins are restricted.
        adminRole: admin.adminRole === 'SUPER' ? 'SUPER' : 'ADMIN',
      },
    })
  } else {
    const member = await db.member.findUnique({
      where: { id: session.id },
      include: { group: true },
    })
    if (!member) return NextResponse.json({ user: null })
    return NextResponse.json({
      user: {
        role: 'member',
        id: member.id,
        username: member.username,
        name: member.name,
        email: member.email,
        phone: member.phone,
        groupId: member.groupId,
        group: member.group,
      },
    })
  }
}
