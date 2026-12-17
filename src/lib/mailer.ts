// Email sending utility
// Uses real SMTP (via Nodemailer) when configured, otherwise falls back to
// storing emails in the EmailLog table (simulated inbox) so the app remains
// fully functional in development / demo environments.

import nodemailer, { type Transporter } from 'nodemailer'
import { db } from './db'

// SMTP configuration is read from environment variables.
// To enable real email delivery, set these in your .env file:
//   SMTP_HOST=smtp.gmail.com
//   SMTP_PORT=587
//   SMTP_USER=youremail@gmail.com
//   SMTP_PASS=your-app-password
//   SMTP_FROM="Lunch Schedule <youremail@gmail.com>"
const SMTP_HOST = process.env.SMTP_HOST
const SMTP_PORT = process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT, 10) : 587
const SMTP_USER = process.env.SMTP_USER
const SMTP_PASS = process.env.SMTP_PASS
const SMTP_FROM = process.env.SMTP_FROM || SMTP_USER || 'no-reply@lunchschedule.app'

let transporter: Transporter | null = null
let transporterVerified = false

/**
 * Returns true if real SMTP email delivery is configured.
 */
export function isSmtpConfigured(): boolean {
  return !!(SMTP_HOST && SMTP_USER && SMTP_PASS)
}

/**
 * Lazily create and verify the SMTP transporter.
 */
async function getTransporter(): Promise<Transporter | null> {
  if (!isSmtpConfigured()) return null
  if (transporter && transporterVerified) return transporter

  try {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    })
    await transporter.verify()
    transporterVerified = true
    console.log('[mailer] SMTP transporter verified — real email delivery is active')
    return transporter
  } catch (err: any) {
    console.error('[mailer] SMTP verification failed, falling back to simulated inbox:', err.message)
    transporter = null
    transporterVerified = false
    return null
  }
}

export interface SendEmailOptions {
  to: string
  subject: string
  body: string // plain text body
  type?: 'CREDENTIALS' | 'PASSWORD_RESET' | 'NOTIFICATION'
  memberId?: string // optional: link to member record
}

export interface SendEmailResult {
  delivered: boolean // true if sent via real SMTP, false if stored in simulated inbox
  messageId?: string // SMTP message id when delivered
  previewUrl?: string // ethereal URL when using test account
  error?: string
}

/**
 * Send an email. Uses real SMTP if configured; otherwise stores the email in
 * the EmailLog table (simulated inbox) so the recipient can read it via the
 * /api/mailbox endpoint.
 */
export async function sendEmail(opts: SendEmailOptions): Promise<SendEmailResult> {
  const { to, subject, body, type = 'NOTIFICATION', memberId } = opts

  if (!to) {
    return { delivered: false, error: 'No recipient address' }
  }

  // Always store a copy in the EmailLog (acts as a sent-items record + the
  // simulated inbox when SMTP is not configured).
  await db.emailLog.create({
    data: {
      toEmail: to,
      subject,
      body,
      type,
      memberId: memberId || null,
    },
  })

  // Attempt real SMTP delivery
  const transport = await getTransporter()
  if (!transport) {
    return { delivered: false }
  }

  try {
    const info = await transport.sendMail({
      from: SMTP_FROM,
      to,
      subject,
      text: body,
    })
    return { delivered: true, messageId: info.messageId }
  } catch (err: any) {
    console.error('[mailer] sendMail failed:', err.message)
    return { delivered: false, error: err.message }
  }
}
