import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import { get, run, all } from '../../database.js'

const signAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '15m' })
}

const signRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' })
}

const sendRefreshToken = (res, token) => {
  res.cookie('jid', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/api/auth/refresh_token' })
}

const selectUserByEmailOrPhone = async (email, phone) => {
  return get(
    `SELECT * FROM users
     WHERE (email IS NOT NULL AND email = ?)
        OR (phone IS NOT NULL AND phone = ?)
     LIMIT 1`,
    [email, phone],
  )
}

const selectUserByContact = async (contact) => {
  return get(
    `SELECT * FROM users
     WHERE (email IS NOT NULL AND email = ?)
        OR (phone IS NOT NULL AND phone = ?)
     LIMIT 1`,
    [contact, contact],
  )
}

const stripPassword = (user) => {
  const { password_hash, ...rest } = user
  return rest
}

// User Registration (must be open; no accidental blocks)
export const register = async (req, res) => {
  const { full_name, email, phone, password } = req.body || {}

  // Minimal normalization: allow email or phone (validation allows both optional)
  const safeEmail = (email ?? null) || null
  const safePhone = (phone ?? null) || null

  if (!safeEmail && !safePhone) {
    return res.status(400).json({ message: 'Either email or phone is required.' })
  }

  if (!full_name || typeof full_name !== 'string' || !full_name.trim()) {
    return res.status(400).json({ message: 'Full name is required.' })
  }

  if (!password || typeof password !== 'string' || password.length < 4) {
    return res.status(400).json({ message: 'Password/PIN must be at least 4 characters.' })
  }

  // Check existing user by email/phone
  const existing = await selectUserByEmailOrPhone(safeEmail, safePhone)

  if (existing) {
    return res.status(409).json({ message: 'User already exists.' })
  }

  const password_hash = await bcrypt.hash(password, 10)

  try {
    const result = await run(
      `INSERT INTO users (full_name, email, phone, password_hash, balance, currency)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [full_name, safeEmail, safePhone, password_hash, 0, req.body?.currency || 'TZS'],
    )

    const user = await get('SELECT * FROM users WHERE id = ?', [result.lastID])
    return res.status(201).json({ message: 'Account created successfully.', user: stripPassword(user) })
  } catch (e) {
    return res.status(400).json({ message: 'Could not create account.', error: e?.message })
  }
}

export const login = async (req, res) => {
  const { emailOrPhone, password } = req.body

  let user = await selectUserByContact(emailOrPhone)

  if (!user) {
    return res.status(401).json({ message: 'Invalid credentials.' })
  }

  if (user.lockout_until && new Date(user.lockout_until) > new Date()) {
    return res.status(403).json({ message: 'Account is temporarily locked. Please try again later.' })
  }

  if (user.account_status === 'disabled') {
    return res.status(403).json({ message: 'This account has been disabled.' })
  }

  const ok = await bcrypt.compare(password, user.password_hash)
  if (!ok) {
    const newAttempts = (user.failed_login_attempts || 0) + 1
    if (newAttempts >= 5) {
      // Lock for 15 minutes
      const lockout_until = new Date(Date.now() + 15 * 60 * 1000).toISOString()
      await run('UPDATE users SET failed_login_attempts = ?, lockout_until = ? WHERE id = ?', [newAttempts, lockout_until, user.id])
      return res.status(403).json({ message: 'Account locked due to too many failed login attempts.' })
    } else {
      await run('UPDATE users SET failed_login_attempts = ? WHERE id = ?', [newAttempts, user.id])
    }
    return res.status(401).json({ message: 'Invalid credentials.' })
  }

  // Reset failed attempts on successful login
  if (user.failed_login_attempts > 0) {
    await run('UPDATE users SET failed_login_attempts = 0, lockout_until = NULL WHERE id = ?', [user.id])
  }

  const accessToken = signAccessToken({ id: user.id, email: user.email, phone: user.phone })
  const refreshToken = signRefreshToken({ id: user.id, tokenVersion: user.refresh_token_version })

  await run(
    "UPDATE users SET last_login_at = datetime('now'), refresh_token = ? WHERE id = ?",
    [refreshToken, user.id],
  )

  sendRefreshToken(res, refreshToken)

  return res.status(200).json({
    message: 'Login successful.',
    token: accessToken,
    user: { // Match the structure of other user endpoints
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        phone: user.phone,
        balance: user.balance,
        currency: user.currency,
    }
  })
}

export const refreshToken = async (req, res) => {
  const token = req.cookies.jid
  if (!token) {
    return res.status(401).send({ ok: false, accessToken: '' })
  }

  let payload = null
  try {
    payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
  } catch (err) {
    return res.status(401).send({ ok: false, accessToken: '' })
  }

  const user = await get('SELECT * FROM users WHERE id = ?', [payload.id])

  if (!user || user.refresh_token !== token) {
    return res.status(401).send({ ok: false, accessToken: '' })
  }

  const accessToken = signAccessToken({ id: user.id, email: user.email, phone: user.phone })
  const newRefreshToken = signRefreshToken({ id: user.id })

  await run('UPDATE users SET refresh_token = ? WHERE id = ?', [newRefreshToken, user.id])
  sendRefreshToken(res, newRefreshToken)

  return res.send({ ok: true, accessToken })
}

export const logout = async (req, res) => {
  const token = req.cookies.jid
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET)
      await run('UPDATE users SET refresh_token = NULL WHERE id = ?', [payload.id])
    } catch (err) {
      // Ignore errors if token is invalid
    }
  }
  res.clearCookie('jid', { path: '/api/auth/refresh_token' })
  return res.status(200).json({ message: 'Logged out successfully.' })
}

export const forgotPassword = async (req, res) => {
  const { email } = req.body
  const user = await get('SELECT * FROM users WHERE email = ?', [email])

  if (!user) {
    // Still return 200 to not reveal if a user exists
    return res.status(200).json({ message: 'If a user with that email exists, a reset link has been sent.' })
  }

  const token = crypto.randomBytes(32).toString('hex')
  const expires_at = new Date(Date.now() + 3600000).toISOString() // 1 hour

  await run(
    'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
    [user.id, token, expires_at],
  )

  // In a real app, you would email this link:
  console.log(`Password reset link: http://localhost:3000/reset-password?token=${token}`)

  res.status(200).json({ message: 'If a user with that email exists, a reset link has been sent.' })
}

export const resetPassword = async (req, res) => {
  const { token, newPassword } = req.body

  if (!token || !newPassword || newPassword.length < 4) {
    return res.status(400).json({ message: 'Invalid token or password.' })
  }

  const resetToken = await get(
    'SELECT * FROM password_reset_tokens WHERE token = ? AND expires_at > datetime("now")',
    [token],
  )

  if (!resetToken) {
    return res.status(400).json({ message: 'Token is invalid or has expired.' })
  }

  const password_hash = await bcrypt.hash(newPassword, 10)

  try {
    await run('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash, resetToken.user_id])
    await run('DELETE FROM password_reset_tokens WHERE id = ?', [resetToken.id])
    res.status(200).json({ message: 'Password has been reset successfully.' })
  } catch (error) {
    res.status(500).json({ message: 'Failed to reset password.' })
  }
}
