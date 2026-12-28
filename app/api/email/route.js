import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { daysUntilReset, isResetDue } from '../../../lib/cardPerks'
import { rateLimit } from '../../../lib/rateLimit'

const resend = new Resend(process.env.RESEND_API_KEY)

export async function POST(request) {
  // 10 emails per IP per hour
  const { limited, headers } = rateLimit(request, { limit: 10, windowMs: 60 * 60_000 })
  if (limited) return Response.json({ error: 'Too many requests.' }, { status: 429, headers })

  const authHeader = request.headers.get('authorization')
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null
  if (!token) return Response.json({ error: 'Unauthorized' }, { status: 401 })
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: 'SUPABASE_SERVICE_ROLE_KEY not set' }, { status: 500 })
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
  )

  // The recipient and the content both come from the signed-in user's account.
  // Never take either from the request: that would let anyone send mail as Clavis.
  const { data: { user }, error: authErr } = await supabaseAdmin.auth.getUser(token)
  if (authErr || !user?.email) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: cards, error: cardsErr } = await supabaseAdmin
    .from('cards')
    .select('*, perks(*)')
    .eq('user_id', user.id)
  if (cardsErr) {
    console.error('perk email: loading cards failed:', cardsErr.message)
    return Response.json({ error: 'Could not load your cards.' }, { status: 500 })
  }
  const perks = cards.flatMap(c => c.perks || [])

  const expiringSoon = perks.filter(p => {
    if (!p.resets_at) return false
    if (!p.resets_at || isResetDue(p.resets_at)) return false
    return daysUntilReset(p.resets_at) <= 14
  })

  const unused = perks.filter(p => p.used_amount < p.total_amount)

  if (expiringSoon.length === 0 && unused.length === 0) {
    return Response.json({ message: 'No alerts to send' })
  }

  const expiringHtml = expiringSoon.map(p => {
    const daysLeft = daysUntilReset(p.resets_at)
    const remaining = p.total_amount - p.used_amount
    return `<tr>
      <td style="padding:10px 0;border-bottom:1px solid #f0f0ec;font-size:14px;color:#1a1a1a;font-weight:600">${p.name}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f0f0ec;font-size:14px;color:#854F0B;text-align:right">$${remaining} left · ${daysLeft}d remaining</td>
    </tr>`
  }).join('')

  const unusedHtml = unused.map(p => {
    const remaining = p.total_amount - p.used_amount
    return `<tr>
      <td style="padding:10px 0;border-bottom:1px solid #f0f0ec;font-size:14px;color:#1a1a1a;font-weight:600">${p.name}</td>
      <td style="padding:10px 0;border-bottom:1px solid #f0f0ec;font-size:14px;color:#1D9E75;text-align:right">$${remaining} available</td>
    </tr>`
  }).join('')

  const { error: sendError } = await resend.emails.send({
    from: 'Clavis <alerts@claviscard.com>',
    to: user.email,
    subject: 'Your Clavis perk summary',
    html: `
      <div style="max-width:520px;margin:0 auto;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;padding:2rem 1rem">
        <div style="font-size:22px;font-weight:700;margin-bottom:4px">Cla<span style="color:#c8a84b">vis</span></div>
        <div style="font-size:13px;color:#888;margin-bottom:2rem">Your weekly perk summary</div>
        ${expiringSoon.length > 0 ? `
          <div style="font-size:15px;font-weight:600;margin-bottom:12px;color:#1a1a1a">Expiring soon</div>
          <table style="width:100%;border-collapse:collapse;margin-bottom:2rem">${expiringHtml}</table>
        ` : ''}
        ${unused.length > 0 ? `
          <div style="font-size:15px;font-weight:600;margin-bottom:12px;color:#1a1a1a">Available credits</div>
          <table style="width:100%;border-collapse:collapse;margin-bottom:2rem">${unusedHtml}</table>
        ` : ''}
        <div style="font-size:12px;color:#bbb;margin-top:2rem;border-top:1px solid #f0f0ec;padding-top:1rem">
          Clavis · Your data is never sold or shared · <a href="#" style="color:#bbb">Unsubscribe</a>
        </div>
      </div>
    `
  })

  if (sendError) {
    console.error('perk email: send failed:', sendError.message)
    return Response.json({ error: 'Could not send the email.' }, { status: 502 })
  }

  return Response.json({ message: 'Email sent' })
}