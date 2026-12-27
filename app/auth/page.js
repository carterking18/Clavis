'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../lib/supabase'

// Supabase allows one confirmation email per address every 60 seconds.
const RESEND_COOLDOWN = 60

function friendlyError(error) {
  switch (error.code) {
    case 'email_not_confirmed':
      return "Your email isn't confirmed yet. Use the link we sent you, or resend it below."
    case 'over_email_send_rate_limit':
      return "We can't send another email right now. Please wait a while and try again."
    case 'email_address_not_authorized':
      return "We couldn't send an email to that address. Please try again later."
    default:
      return error.message
  }
}

export default function Auth() {
  const router = useRouter()
  const [mode, setMode] = useState('login') // 'login' | 'signup' | 'forgot'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [pendingEmail, setPendingEmail] = useState('') // address awaiting confirmation
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => setCooldown(c => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  function switchMode(next) {
    setMode(next)
    setError('')
    setMessage('')
    setPendingEmail('')
  }

  async function handleSubmit() {
    setLoading(true)
    setError('')
    setMessage('')
    setPendingEmail('')

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) {
        setError(friendlyError(error))
        if (error.code === 'email_not_confirmed') setPendingEmail(email)
      } else router.push('/dashboard')

    } else if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error) setError(friendlyError(error))
      // For an address that already has a confirmed account, Supabase reports
      // success with no identities and sends no email.
      else if (data.user?.identities?.length === 0) {
        switchMode('login')
        setError('You already have an account with this email. Sign in, or reset your password.')
      } else {
        setMessage(`We sent a confirmation link to ${email}. If you don't see it, check your spam folder.`)
        setPendingEmail(email)
        setCooldown(RESEND_COOLDOWN)
      }

    } else if (mode === 'forgot') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/reset`,
      })
      if (error) setError(friendlyError(error))
      else setMessage("Password reset link sent — check your inbox. You can close this page.")
    }

    setLoading(false)
  }

  async function handleResend() {
    setResending(true)
    setError('')
    setMessage('')
    const { error } = await supabase.auth.resend({ type: 'signup', email: pendingEmail })
    if (error) setError(friendlyError(error))
    else {
      setMessage(`We sent a new confirmation link to ${pendingEmail}. If you don't see it, check your spam folder.`)
      setCooldown(RESEND_COOLDOWN)
    }
    setResending(false)
  }

  const heading = {
    login:  <>Welcome <span style={{ background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>back.</span></>,
    signup: <>Start <span style={{ background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>earning more.</span></>,
    forgot: <>Reset your <span style={{ background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>password.</span></>,
  }

  const subtext = {
    login:  'Sign in to your Clavis account.',
    signup: 'Create a free account — no credit card required.',
    forgot: "Enter your email and we'll send you a reset link.",
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--paper)' }}>
      <div style={{ width: '100%', maxWidth: '460px' }}>

        {/* Logo */}
        <div style={{ marginBottom: '48px' }}>
          <a href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', textDecoration: 'none', marginBottom: '40px' }}>
            <svg width="24" height="24" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <mask id="akey">
                  <circle cx="187" cy="254" r="107" fill="white"/>
                  <circle cx="187" cy="254" r="61"  fill="black"/>
                  <rect x="246" y="232" width="200" height="44" rx="22" fill="white"/>
                  <rect x="354" y="276" width="42"  height="58" rx="11" fill="white"/>
                  <rect x="408" y="276" width="30"  height="42" rx="9"  fill="white"/>
                </mask>
              </defs>
              <rect width="512" height="512" fill="#C9A227" mask="url(#akey)"/>
            </svg>
            <span style={{ fontSize: '14px', fontWeight: '600', letterSpacing: '0.08em', color: 'var(--muted)' }}>CLAVIS</span>
          </a>

          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: '600', letterSpacing: '-0.02em', lineHeight: '1.1', color: 'var(--ink)', marginBottom: '12px', whiteSpace: 'nowrap' }}>
            {heading[mode]}
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--ink-2)', fontWeight: '400', lineHeight: '1.5' }}>
            {subtext[mode]}
          </p>
        </div>

        {error   && <div className="error">{error}</div>}
        {message && <div className="success">{message}</div>}

        {pendingEmail && (
          <button className="btn-secondary" onClick={handleResend} disabled={resending || cooldown > 0} style={{ marginBottom: '24px', padding: '12px 24px', fontSize: '14px' }}>
            {resending ? 'Sending…' : cooldown > 0 ? `Resend email in ${cooldown}s` : 'Resend confirmation email'}
          </button>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '24px' }}>

          {/* Email — shown on all modes */}
          <div>
            <label className="label" style={{ fontSize: '12px' }}>Email</label>
            <input
              className="input"
              type="email"
              placeholder="you@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              style={{ padding: '12px 14px', fontSize: '14px' }}
            />
          </div>

          {/* Password — hidden on forgot mode */}
          {mode !== 'forgot' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="label" style={{ margin: 0, fontSize: '12px' }}>Password</label>
                {mode === 'login' && (
                  <button
                    onClick={() => switchMode('forgot')}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '12px', color: 'var(--muted)', fontFamily: 'inherit', padding: 0, transition: 'color 0.15s' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--ink-2)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--muted)'}>
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                className="input"
                type="password"
                placeholder="minimum 6 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                style={{ padding: '12px 14px', fontSize: '14px' }}
              />
            </div>
          )}
        </div>

        <button className="btn-primary" onClick={handleSubmit} disabled={loading} style={{ marginBottom: '12px', padding: '13px 24px', fontSize: '14px' }}>
          {loading
            ? 'Loading…'
            : mode === 'login'  ? 'Sign in'
            : mode === 'signup' ? 'Create account'
            : 'Send reset link'}
        </button>

        {mode === 'forgot' ? (
          <button className="btn-secondary" onClick={() => switchMode('login')} style={{ padding: '12px 24px', fontSize: '14px' }}>
            Back to sign in
          </button>
        ) : (
          <button className="btn-secondary" onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')} style={{ padding: '12px 24px', fontSize: '14px' }}>
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        )}

        {mode === 'signup' && (
          <p style={{ marginTop: '20px', fontSize: '12px', color: 'var(--muted)', lineHeight: '1.6', textAlign: 'center' }}>
            By creating an account you agree to our{' '}
            <a href="/terms" style={{ color: 'var(--ink-2)', textDecoration: 'underline' }}>Terms of Service</a>
            {' '}and{' '}
            <a href="/privacy" style={{ color: 'var(--ink-2)', textDecoration: 'underline' }}>Privacy Policy</a>.
          </p>
        )}

      </div>
    </div>
  )
}
