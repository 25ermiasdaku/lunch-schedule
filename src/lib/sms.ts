// SMS sending utility using Twilio
// To enable SMS, set these env vars:
//   TWILIO_ACCOUNT_SID=your-account-sid
//   TWILIO_AUTH_TOKEN=your-auth-token
//   TWILIO_PHONE_NUMBER=your-twilio-phone-number

import twilio from 'twilio'

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN
const TWILIO_PHONE_NUMBER = process.env.TWILIO_PHONE_NUMBER

export function isSmsConfigured(): boolean {
  return !!(TWILIO_ACCOUNT_SID && TWILIO_AUTH_TOKEN && TWILIO_PHONE_NUMBER)
}

let _client: twilio.Twilio | null = null

function getClient(): twilio.Twilio | null {
  if (!isSmsConfigured()) return null
  if (!_client) {
    _client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN)
  }
  return _client
}

export interface SendSmsOptions {
  to: string  // phone number in E.164 format (e.g. +1234567890)
  body: string
}

export interface SendSmsResult {
  delivered: boolean
  messageId?: string
  error?: string
}

export async function sendSms(opts: SendSmsOptions): Promise<SendSmsResult> {
  const { to, body } = opts

  if (!to) {
    return { delivered: false, error: 'No recipient phone number' }
  }

  const client = getClient()
  if (!client) {
    console.log('[sms] Twilio not configured — SMS not sent. To:', to, 'Body:', body.substring(0, 50) + '...')
    return { delivered: false }
  }

  try {
    const message = await client.messages.create({
      body,
      from: TWILIO_PHONE_NUMBER,
      to,
    })
    console.log('[sms] SMS sent:', message.sid)
    return { delivered: true, messageId: message.sid }
  } catch (err: any) {
    console.error('[sms] SMS failed:', err.message)
    return { delivered: false, error: err.message }
  }
}
