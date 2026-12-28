import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { rateLimit } from '../../../../lib/rateLimit'
import { buildAuthEmail } from '../../../../lib/authEmails'

/**
 * Sends signup confirmation and password reset emails through Resend.
 * Supabase's built-in sender only delivers to members of the Supabase
 * organization, so it can't be used for real users.
 */

const fail = (code, message, status, headers) => Response.json({ code, message }, { status, headers })

export async function POST(request) {
  // 10 emails per IP per hour
  const ipCheck = rateLimit(request, { limit: 10, windowMs: 60 * 60_000 })
  if (ipCheck.limited) return fail('rate_limited', 'Too many attempts. Please wait a while and try again.', 429, ipCheck.headers)

  const body = await request.json().catch(() => null)
  const type = body?.type
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = body?.password

  if (type !== 'signup' && type !== 'recovery') return fail('bad_request', 'Invalid request.', 400)
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) return fail('bad_email', 'Enter a valid email address.', 400)
  if (type === 'signup' && (typeof password !== 'string' || password.length < 6 || password.length > 72)) {
    return fail('bad_password', 'Password must be 6 to 72 characters.', 400)
  }

  // 5 emails per address per hour, so nobody's inbox can be flooded
  const emailCheck = rateLimit(request, { limit: 5, windowMs: 60 * 60_000, key: `auth-email:${email}` })
  if (emailCheck.limited) return fail('rate_limited', 'Too many emails sent to this address. Please wait a while and try again.', 429, emailCheck.headers)

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.RESEND_API_KEY) {
    console.error('auth email: SUPABASE_SERVICE_ROLE_KEY or RESEND_API_KEY not set')
    return fail('send_failed', "We couldn't send the email. Please try again later.", 500)
  }

  try {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } }
    )

    // For signup this also creates the user (unconfirmed). Calling it again
    // for an unconfirmed user issues a fresh link.
    const { data, error } = await admin.auth.admin.generateLink(
      type === 'signup' ? { type, email, password } : { type, email }
    )
    if (error) {
      if (type === 'signup' && (error.code === 'email_exists' || error.code === 'user_already_exists')) {
        return fail('email_exists', 'You already have an account with this email. Sign in, or reset your password.', 409)
      }
      // Don't reveal whether an address has an account
      if (type === 'recovery' && error.code === 'user_not_found') return Response.json({ sent: true })
      if (error.code === 'weak_password') return fail('bad_password', error.message, 400)
      throw error
    }

    const origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.claviscard.com'
    const path = type === 'signup' ? '/auth/confirm' : '/auth/reset'
    const link = `${origin}${path}?token_hash=${encodeURIComponent(data.properties.hashed_token)}`

    // Resend reports failures in the result rather than throwing
    const { error: sendError } = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: 'Clavis <alerts@claviscard.com>',
      to: email,
      ...buildAuthEmail(type, link),
    })
    if (sendError) throw sendError
  } catch (e) {
    console.error('auth email failed:', type, e.code || e.name, e.message)
    return fail('send_failed', "We couldn't send the email. Please try again in a few minutes.", 502)
  }

  return Response.json({ sent: true })
}
