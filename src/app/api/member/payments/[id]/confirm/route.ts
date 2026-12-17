import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { getSessionUser } from '@/lib/auth'

// POST /api/member/payments/[id]/confirm
// Member submits the provider transaction reference and optional screenshot after making payment
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser()
  if (!session || session.role !== 'member') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const { id } = await params
    const { providerRef, screenshot } = await req.json()

    if (!providerRef?.trim()) {
      return NextResponse.json({ error: 'Provider transaction reference is required' }, { status: 400 })
    }

    const payment = await db.payment.findUnique({ where: { id } })
    if (!payment) {
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
    }

    if (payment.memberId !== session.id) {
      return NextResponse.json({ error: 'This payment does not belong to you' }, { status: 403 })
    }

    if (payment.status === 'COMPLETED') {
      return NextResponse.json({ error: 'This payment is already completed' }, { status: 400 })
    }

    if (payment.status === 'CANCELLED') {
      return NextResponse.json({ error: 'This payment was cancelled' }, { status: 400 })
    }

    // Store the provider reference and optional screenshot
    await db.payment.update({
      where: { id },
      data: {
        providerRef: providerRef.trim(),
        screenshot: screenshot || null,
      },
    })

    return NextResponse.json({
      ok: true,
      message: 'Transaction reference and screenshot submitted. Your payment is being verified. You will be notified once confirmed.',
    })
  } catch (e: any) {
    console.error('Confirm payment error:', e)
    return NextResponse.json({ error: 'Failed to confirm payment' }, { status: 500 })
  }
}
