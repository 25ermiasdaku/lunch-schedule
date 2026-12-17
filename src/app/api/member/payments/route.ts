import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'
import { generatePaymentReference } from '@/lib/payment-providers'

// GET /api/member/payments — list current member's payments
export async function GET(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(req.url)
  const status = url.searchParams.get('status')

  const where: any = { memberId: session.id }
  if (status) where.status = status

  const payments = await db.payment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json({ payments })
}

// POST /api/member/payments — initiate a new payment
export async function POST(req: NextRequest) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { amount, type, method, payerPhone, payerAccount, description, invitationId } = await req.json()

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0' }, { status: 400 })
    }

    const reference = generatePaymentReference()
    const expiresAt = new Date()
    expiresAt.setHours(expiresAt.getHours() + 24) // expires in 24 hours

    const payment = await db.payment.create({
      data: {
        memberId: session.id,
        amount: parseFloat(amount),
        type: type || 'LUNCH_FEE',
        method,
        status: 'PENDING',
        reference,
        payerPhone: payerPhone || null,
        payerAccount: payerAccount || null,
        description: description || null,
        invitationId: invitationId || null,
        expiresAt,
      },
    })

    return NextResponse.json({ payment })
  } catch (e: any) {
    console.error('Create payment error:', e)
    return NextResponse.json({ error: 'Failed to create payment: ' + e.message }, { status: 500 })
  }
}
