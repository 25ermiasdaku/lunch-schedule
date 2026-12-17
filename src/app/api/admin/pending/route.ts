import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/admin/pending - list members awaiting approval
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const pending = await db.member.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'asc' },
    include: { group: true },
  })

  return NextResponse.json({
    pending: pending.map((m) => ({
      id: m.id,
      name: m.name,
      email: m.email,
      phone: m.phone,
      createdAt: m.createdAt,
    })),
  })
}
