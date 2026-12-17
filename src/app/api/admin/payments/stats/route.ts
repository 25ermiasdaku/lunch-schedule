import { NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// GET /api/admin/payments/stats
export async function GET() {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const [total, pending, completed, failed, cancelled, refunded] = await Promise.all([
    db.payment.count(),
    db.payment.count({ where: { status: 'PENDING' } }),
    db.payment.count({ where: { status: 'COMPLETED' } }),
    db.payment.count({ where: { status: 'FAILED' } }),
    db.payment.count({ where: { status: 'CANCELLED' } }),
    db.payment.count({ where: { status: 'REFUNDED' } }),
  ])

  // Total amount collected (completed payments only)
  const completedPayments = await db.payment.findMany({
    where: { status: 'COMPLETED' },
    select: { amount: true, method: true },
  })

  const totalCollected = completedPayments.reduce((sum, p) => sum + p.amount, 0)

  // Amount by method
  const byMethod: Record<string, number> = {}
  for (const p of completedPayments) {
    byMethod[p.method] = (byMethod[p.method] || 0) + p.amount
  }

  return NextResponse.json({
    total,
    pending,
    completed,
    failed,
    cancelled,
    refunded,
    totalCollected,
    byMethod,
  })
}
