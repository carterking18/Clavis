'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '../../../lib/supabase'

export default function ConfirmEmail() {
  const router = useRouter()
  const started = useRef(false) // links are single-use, so verify only once
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const token_hash = new URLSearchParams(window.location.search).get('token_hash')
    supabase.auth.verifyOtp({ token_hash: token_hash || '', type: 'signup' })
      .then(({ error }) => {
        if (error) setFailed(true)
        else router.replace('/dashboard')
      })
      .catch(() => setFailed(true))
  }, [router])

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', background: 'var(--paper)' }}>
      <div style={{ width: '100%', maxWidth: '460px' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '28px', fontWeight: '600', letterSpacing: '-0.02em', lineHeight: '1.1', color: 'var(--ink)', marginBottom: '12px' }}>
          {failed ? 'This link no longer works.' : 'Confirming your email…'}
        </h1>
        {failed && (
          <>
            <p style={{ fontSize: '14px', color: 'var(--ink-2)', lineHeight: '1.5', marginBottom: '24px' }}>
              It may have expired or already been used. Try signing in. If your email still needs confirming, you can send a new link from there.
            </p>
            <button className="btn-primary" onClick={() => router.push('/auth')}>Go to sign in</button>
          </>
        )}
      </div>
    </div>
  )
}
