'use client'
import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'

export default function ResetPassword() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ready, setReady] = useState(false)
  const started = useRef(false) // links are single-use, so verify only once

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setReady(true)
    })
    const token_hash = new URLSearchParams(window.location.search).get('token_hash')
    if (token_hash && !started.current) {
      started.current = true
      supabase.auth.verifyOtp({ token_hash, type: 'recovery' }).then(({ error }) => {
        if (error) setError('This reset link has expired or already been used. Request a new one from the sign-in page.')
        else setReady(true)
      })
    }
    return () => subscription.unsubscribe()
  }, [])

  async function handleReset() {
    if (!password || password.length < 6) { setError('Password must be at least 6 characters.'); return }
    if (password !== confirm) { setError('Passwords do not match.'); return }
    setLoading(true)
    setError('')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      setError(error.message)
    } else {
      await supabase.auth.signOut()
      router.push('/auth?reset=1')
    }
    setLoading(false)
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--paper)' }}>
      <div style={{ width: '100%', maxWidth: '460px' }}>

        <div style={{ marginBottom: '48px' }}>
          <a href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '9px', textDecoration: 'none', marginBottom: '40px' }}>
            <svg width="24" height="24" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <mask id="akey2">
                  <circle cx="187" cy="254" r="107" fill="white"/>
                  <circle cx="187" cy="254" r="61"  fill="black"/>
                  <rect x="246" y="232" width="200" height="44" rx="22" fill="white"/>
                  <rect x="354" y="276" width="42"  height="58" rx="11" fill="white"/>
                  <rect x="408" y="276" width="30"  height="42" rx="9"  fill="white"/>
                </mask>
              </defs>
              <rect width="512" height="512" fill="#C9A227" mask="url(#akey2)"/>
            </svg>
            <span style={{ fontSize: '14px', fontWeight: '600', letterSpacing: '0.08em', color: 'var(--muted)' }}>CLAVIS</span>
          </a>

          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: '600', letterSpacing: '-0.02em', lineHeight: '1.1', color: 'var(--ink)', marginBottom: '12px', whiteSpace: 'nowrap' }}>
            Set a new <span style={{ background: 'var(--gold-gradient)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>password.</span>
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--ink-2)', lineHeight: '1.5' }}>
            {ready ? 'Choose a new password for your account.' : error ? '' : 'Verifying your reset link…'}
          </p>
        </div>

        {error && <div className="error">{error}</div>}

        {!ready ? (
          <div style={{ textAlign: 'center', color: 'var(--muted)', fontSize: '14px', padding: '2rem 0' }}>
            {error ? <a href="/auth" style={{ color: 'var(--ink-2)' }}>Back to sign in</a> : 'Waiting for confirmation…'}
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
              <div>
                <label className="label">New password</label>
                <input
                  className="input"
                  type="password"
                  placeholder="minimum 6 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleReset()}
                />
              </div>
              <div>
                <label className="label">Confirm password</label>
                <input
                  className="input"
                  type="password"
                  placeholder="same as above"
                  value={confirm}
                  onChange={e => setConfirm(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleReset()}
                />
              </div>
            </div>
            <button className="btn-primary" onClick={handleReset} disabled={loading}>
              {loading ? 'Saving…' : 'Set new password'}
            </button>
          </>
        )}

      </div>
    </div>
  )
}
