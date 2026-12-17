import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/admin/payments — list all payments with filters
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const status = url.searchParams.get('status')
  const method = url.searchParams.get('method')

  const where: any = {}
  if (status) where.status = status
  if (method) where.method = method

  const payments = await db.payment.findMany({
    where,
    include: { member: { select: { id: true, name: true, username: true, email: true, phone: true } } },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ payments })
}
