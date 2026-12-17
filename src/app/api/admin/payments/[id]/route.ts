import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// PUT /api/admin/payments/[id] — admin updates payment status
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const { status, adminNote } = await req.json()

    if (!['PENDING', 'COMPLETED', 'FAILED', 'CANCELLED', 'REFUNDED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    const payment = await db.payment.findUnique({ where: { id } })
    if (!payment) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
    }

    const updates: any = { status }
    if (adminNote !== undefined) updates.adminNote = adminNote
    if (status === 'COMPLETED' && !payment.completedAt) {
      updates.completedAt = new Date()
    }

    const updated = await db.payment.update({
      where: { id },
      data: updates,
      include: { member: { select: { id: true, name: true, username: true } } },
    })

    // Send notification to member
    if (status === 'COMPLETED') {
      await db.message.create({
        data: {
          memberId: payment.memberId,
          type: 'ANNOUNCEMENT',
          title: 'Payment Confirmed',
          content: `Your payment of ${payment.amount} ETB via ${payment.method} (Ref: ${payment.reference}) has been confirmed. Thank you!`,
        },
      })
    } else if (status === 'FAILED' || status === 'CANCELLED') {
      await db.message.create({
        data: {
          memberId: payment.memberId,
          type: 'ANNOUNCEMENT',
          title: 'Payment Update',
          content: `Your payment of ${payment.amount} ETB (Ref: ${payment.reference}) has been marked as ${status.toLowerCase()}. ${adminNote || ''}`,
        },
      })
    }

    return NextResponse.json({ payment: updated })
  } catch (e: any) {
    console.error('Update payment error:', e)
    return NextResponse.json({ error: 'Failed to update payment' }, { status: 500 })
  }
}
