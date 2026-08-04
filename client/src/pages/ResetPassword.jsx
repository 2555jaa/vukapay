import { useState } from 'react'

/**
 * Two-step secure password reset UI.
 *
 * Step 1 — "Request token":
 *   User enters their registered email or phone. The backend generates a
 *   short-lived (15 min) reset token. In development the token is returned
 *   in the API response so it can be copy-pasted into Step 2. In production
 *   it would be delivered via email/SMS.
 *
 * Step 2 — "Enter token + new PIN":
 *   User pastes the token they received and chooses a new PIN. The backend
 *   verifies the hashed token, checks expiry, hashes the new password with
 *   bcrypt, and burns the token so it cannot be reused.
 *
 * Props:
 *   authError      — error string from parent
 *   authLoading    — bool, disables buttons while a request is in flight
 *   onNavigate     — parent navigation callback
 *   onForgot       — (contact) => Promise — calls /api/auth/forgot
 *   onResetPassword— ({ contact, token, newPin }) => Promise — calls /api/auth/reset
 */
function ResetPassword({ authError, authLoading, onNavigate, onForgot, onResetPassword }) {
  const [step, setStep]           = useState(1) // 1 = request token, 2 = submit token
  const [contact, setContact]     = useState('')
  const [devToken, setDevToken]   = useState('') // dev-only: pre-fills the token field
  const [tokenSent, setTokenSent] = useState(false)
  const [formData, setFormData]   = useState({ token: '', newPin: '' })
  const [localError, setLocalError] = useState('')

  const displayError = localError || authError

  const handleRequestToken = async (e) => {
    e.preventDefault()
    setLocalError('')
    if (!contact.trim()) {
      setLocalError('Please enter your registered email or phone number.')
      return
    }
    const result = await onForgot(contact.trim())
    // In dev the backend returns the raw token so we can pre-fill it
    if (result?.resetToken) setDevToken(result.resetToken)
    setTokenSent(true)
    setStep(2)
  }

  const handleResetSubmit = (e) => {
    e.preventDefault()
    setLocalError('')
    if (!formData.token.trim()) {
      setLocalError('Please enter the reset token.')
      return
    }
    if (formData.newPin.length < 4) {
      setLocalError('PIN must be at least 4 characters.')
      return
    }
    onResetPassword({ contact: contact.trim(), token: formData.token.trim(), newPin: formData.newPin })
  }

  return (
    <section className="app-card shell-blur rounded-4xl p-5 w-full">
      <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#66817e]">Security</p>
      <h2 className="mt-2 text-2xl font-semibold text-[#071d2b]">Reset your PIN</h2>

      {/* Step indicator */}
      <div className="mt-4 flex items-center gap-2">
        <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step === 1 ? 'bg-[#0b8d7f] text-white' : 'bg-[#dcecea] text-[#526c69]'}`}>1</div>
        <div className="h-px flex-1 bg-[#dcecea]" />
        <div className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${step === 2 ? 'bg-[#0b8d7f] text-white' : 'bg-[#dcecea] text-[#526c69]'}`}>2</div>
      </div>
      <p className="mt-1 text-xs text-[#66817e]">
        {step === 1 ? 'Step 1 of 2 — Request a reset token' : 'Step 2 of 2 — Enter token & new PIN'}
      </p>

      {/* ── Step 1: Contact entry ── */}
      {step === 1 && (
        <form onSubmit={handleRequestToken} className="mt-5 grid gap-4">
          <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
            Registered email or phone
            <input
              id="reset-contact"
              name="contact"
              type="text"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
              placeholder="+255712345678 or you@email.com"
              autoComplete="username"
              disabled={authLoading}
            />
          </label>

          {displayError && (
            <p className="rounded-2xl bg-[#fff0f0] px-4 py-3 text-sm font-semibold text-[#c24141]">{displayError}</p>
          )}

          <button
            id="btn-request-token"
            type="submit"
            disabled={authLoading}
            className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {authLoading ? 'Sending…' : 'Send reset token'}
          </button>
        </form>
      )}

      {/* ── Step 2: Token + new PIN entry ── */}
      {step === 2 && (
        <form onSubmit={handleResetSubmit} className="mt-5 grid gap-4">
          {tokenSent && (
            <p className="rounded-2xl bg-[#e6faf4] px-4 py-3 text-sm font-semibold text-[#0b8d7f]">
              Token generated! In production it would be sent to your contact. For now, check the response or use the pre-filled token below.
            </p>
          )}

          <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
            Reset token
            <input
              id="reset-token"
              name="token"
              type="text"
              value={formData.token || devToken}
              onChange={(e) => setFormData((f) => ({ ...f, token: e.target.value }))}
              className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 font-mono text-xs outline-none focus:border-[#129c8f]"
              placeholder="Paste the token you received"
              autoComplete="one-time-code"
              disabled={authLoading}
            />
          </label>

          <label className="grid gap-2 text-sm font-semibold text-[#526c69]">
            New PIN
            <input
              id="reset-new-pin"
              name="newPin"
              type="password"
              inputMode="numeric"
              value={formData.newPin}
              onChange={(e) => setFormData((f) => ({ ...f, newPin: e.target.value }))}
              className="rounded-2xl border border-[#dcecea] bg-white px-4 py-3 outline-none focus:border-[#129c8f]"
              placeholder="At least 4 characters"
              autoComplete="new-password"
              disabled={authLoading}
            />
          </label>

          {displayError && (
            <p className="rounded-2xl bg-[#fff0f0] px-4 py-3 text-sm font-semibold text-[#c24141]">{displayError}</p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              id="btn-back-to-step1"
              type="button"
              onClick={() => { setStep(1); setLocalError('') }}
              disabled={authLoading}
              className="soft-control rounded-full px-5 py-3 text-sm font-semibold text-[#0b6f65] disabled:opacity-60"
            >
              ← Back
            </button>
            <button
              id="btn-confirm-reset"
              type="submit"
              disabled={authLoading}
              className="orange-control rounded-full px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {authLoading ? 'Resetting…' : 'Reset PIN'}
            </button>
          </div>
        </form>
      )}

      <p className="mt-5 text-center text-sm font-medium text-[#66817e]">
        Remembered your PIN?{' '}
        <button
          id="btn-go-to-login"
          type="button"
          onClick={() => onNavigate('login')}
          className="font-bold text-[#0b8d7f]"
        >
          Log in
        </button>
      </p>
    </section>
  )
}

export default ResetPassword