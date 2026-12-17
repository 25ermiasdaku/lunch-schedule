import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'

// GET /api/mailbox?email=xxx
// Public endpoint that returns all simulated emails for the given address.
// This simulates the member's "email inbox" — accessible without login so they
// can retrieve credentials and password-reset tokens before they have a password.
export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const email = url.searchParams.get('email')

  if (!email) {
    return NextResponse.json({ error: 'Email query parameter is required' }, { status: 400 })
  }

  const emails = await db.emailLog.findMany({
    where: { toEmail: email },
    orderBy: { createdAt: 'desc' },
  })

  // Mark as read
  if (emails.length > 0) {
    await db.emailLog.updateMany({
      where: { toEmail: email },
      data: { read: true },
    })
  }

  return NextResponse.json({
    email,
    emails: emails.map((e) => ({
      id: e.id,
      subject: e.subject,
      body: e.body,
      type: e.type,
      read: e.read,
      createdAt: e.createdAt,
    })),
  })
}
