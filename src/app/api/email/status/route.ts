import { NextResponse } from 'next/server'
import { isSmtpConfigured } from '@/lib/mailer'

// GET /api/email/status
// Public endpoint — returns whether real SMTP email delivery is configured.
// Used by the UI to show "Real email" vs "Simulated inbox" indicator.
export async function GET() {
  return NextResponse.json({
    smtpConfigured: isSmtpConfigured(),
    mode: isSmtpConfigured() ? 'live' : 'simulated',
  })
}
