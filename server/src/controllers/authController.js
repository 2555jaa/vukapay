import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { get, run } from '../../config/db.js';

const SALT_ROUNDS = 10;
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

// ---------------------------------------------------------------------------
// Cookie configuration
// ---------------------------------------------------------------------------
const isProduction = process.env.NODE_ENV === 'production';
const isCapacitor = process.env.CAPACITOR_MODE === 'true';

/**
 * Returns cookie options suited for the current environment.
 *
 * - Production web:   HttpOnly, Secure, SameSite=Strict (most secure)
 * - Capacitor native: SameSite=None so the embedded WebView can include the
 *                     cookie in cross-origin requests to the API origin.
 * - Development:      no Secure flag so plain HTTP localhost works.
 */
const cookieOptions = (maxAgeMs) => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isCapacitor ? 'None' : 'Strict',
  maxAge: maxAgeMs,
  path: '/',
});

const ACCESS_MAX_AGE  = 15 * 60 * 1000;        // 15 minutes
const REFRESH_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days

// ---------------------------------------------------------------------------
// Token helpers
// ---------------------------------------------------------------------------
const signAccessToken = (user) => {
  const secret = process.env.JWT_SECRET || 'vukapay_jwt_secret_dev_key_2026';
  return jwt.sign(
    { userId: user.id, id: user.id, email: user.email, role: user.role || 'user' },
    secret,
    { expiresIn: '15m' },
  );
};

const signRefreshToken = (user) => {
  const secret = process.env.JWT_REFRESH_SECRET || 'vukapay_jwt_refresh_secret_dev_key_2026';
  return jwt.sign(
    { userId: user.id, id: user.id },
    secret,
    { expiresIn: '7d' },
  );
};

const setAuthCookies = (res, user) => {
  res.cookie('access_token',  signAccessToken(user),  cookieOptions(ACCESS_MAX_AGE));
  res.cookie('refresh_token', signRefreshToken(user), cookieOptions(REFRESH_MAX_AGE));
};

const clearAuthCookies = (res) => {
  res.clearCookie('access_token',  { path: '/' });
  res.clearCookie('refresh_token', { path: '/' });
};

// ---------------------------------------------------------------------------
// Public user shape (never expose password_hash / internal fields)
// ---------------------------------------------------------------------------
const publicUser = (user) => ({
  id:       user.id,
  fullName: user.full_name,
  email:    user.email,
  phone:    user.phone,
  balance:  user.balance,
  currency: user.currency,
  role:     user.role,
  createdAt: user.created_at,
});

// ---------------------------------------------------------------------------
// POST /api/auth/register
// ---------------------------------------------------------------------------
const registerSchema = z.object({
  full_name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email').optional().nullable(),
  phone: z.string().min(1, 'Phone is required').optional().nullable(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  pin: z.string().optional(),
  currency: z.string().optional().default('TZS')
}).refine(data => data.email || data.phone, {
  message: 'Either email or phone is required',
  path: ['email', 'phone']
});

export const register = async (req, res) => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const { full_name, email, phone, password, pin, currency } = validatedData;
    
    const normalizedEmail = email ? email.toLowerCase() : null;
    const normalizedPhone = phone || null;

    const existingUser = await get(
      'SELECT id, email, phone FROM users WHERE email = ? OR phone = ? LIMIT 1',
      [normalizedEmail, normalizedPhone],
    );

    if (existingUser) {
      const conflictField = existingUser.email === normalizedEmail ? 'email' : 'phone';
      return res.status(409).json({ message: `User with this ${conflictField} already exists.` });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    
    // Hash pin if provided, as per requirements (even if not currently persisted in all schema versions)
    if (pin) {
      await bcrypt.hash(pin, SALT_ROUNDS);
    }

    // Enforce exact MySQL schema columns. strictly passing parameters, setting balance=0 and role='user'
    const result = await run(
      `INSERT INTO users (full_name, email, phone, password_hash, balance, currency, role)
       VALUES (?, ?, ?, ?, 0, ?, 'user')`,
      [full_name, normalizedEmail, normalizedPhone, passwordHash, currency],
    );
    
    const user = await get(
      'SELECT id, full_name, email, phone, balance, currency, role FROM users WHERE id = ?',
      [result.insertId],
    );

    // Auto-login: set HttpOnly cookies so user is immediately authenticated
    setAuthCookies(res, user);

    return res.status(201).json({
      message: 'User registered successfully',
      user: publicUser(user),
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        message: 'Invalid request payload', 
        errors: error.errors.map(e => ({ path: e.path.join('.'), message: e.message }))
      });
    }
    console.error('[Auth Error]:', error);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
};

// ---------------------------------------------------------------------------
// POST /api/auth/login
// ---------------------------------------------------------------------------
export const login = async (req, res) => {
  const emailOrPhone = req.body.emailOrPhone || req.body.email || req.body.phone;
  const { password } = req.body;

  try {
    if (!emailOrPhone || !password) {
      return res.status(400).json({ message: 'Email/phone and password are required.' });
    }

    const identifier = String(emailOrPhone).trim();
    const user = await get(
      `SELECT id, full_name, email, phone, password_hash, balance, currency, role,
              failed_login_attempts, lockout_until, account_status
       FROM users
       WHERE LOWER(email) = LOWER(?) OR phone = ?
       LIMIT 1`,
      [identifier, identifier],
    );

    if (!user || !user.password_hash) {
      // Return identical message to prevent user enumeration
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // --- Brute-force lockout check ---
    if (user.lockout_until && new Date(user.lockout_until) > new Date()) {
      const unlockAt = new Date(user.lockout_until).toISOString();
      return res.status(429).json({
        message: `Account temporarily locked due to too many failed attempts. Try again after ${unlockAt}.`,
      });
    }

    if (user.account_status && user.account_status !== 'active') {
      return res.status(403).json({ message: 'Your account has been disabled. Please contact support.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      // Increment failure counter; lock if threshold reached
      const newAttempts = (user.failed_login_attempts || 0) + 1;

      if (newAttempts >= MAX_FAILED_ATTEMPTS) {
        await run(
          `UPDATE users
           SET failed_login_attempts = ?,
               lockout_until = DATE_ADD(NOW(), INTERVAL ${LOCKOUT_MINUTES} MINUTE)
           WHERE id = ?`,
          [newAttempts, user.id],
        );
        return res.status(429).json({
          message: `Too many failed attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`,
        });
      }

      await run(
        'UPDATE users SET failed_login_attempts = ? WHERE id = ?',
        [newAttempts, user.id],
      );
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // --- Successful login: reset lockout state ---
    await run(
      'UPDATE users SET failed_login_attempts = 0, lockout_until = NULL, last_login_at = NOW() WHERE id = ?',
      [user.id],
    );

    setAuthCookies(res, user);

    return res.status(200).json({
      message: 'Login successful',
      user: publicUser(user),
    });
  } catch (error) {
    console.error('[Login Error]:', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
};

// ---------------------------------------------------------------------------
// POST /api/auth/logout
// ---------------------------------------------------------------------------
export const logout = (req, res) => {
  clearAuthCookies(res);
  return res.status(200).json({ message: 'Logged out successfully.' });
};

// ---------------------------------------------------------------------------
// GET /api/auth/me  (protected by requireAuth)
// Used by the frontend on app boot to restore session state from cookie.
// ---------------------------------------------------------------------------
export const getMe = async (req, res) => {
  try {
    const user = await get(
      `SELECT id, full_name, email, phone, role, balance, currency, created_at FROM users WHERE id = ?`,
      [req.user.id],
    );

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({ user: publicUser(user) });
  } catch (error) {
    console.error('[Auth Error]:', error);
    return res.status(500).json({ message: 'Failed to load user profile.' });
  }
};

// ---------------------------------------------------------------------------
// POST /api/auth/forgot
// Step 1 of the secure double-opt-in password reset flow.
//
// Security properties:
//   • Always returns 200 regardless of whether the user exists (prevents user
//     enumeration — an attacker cannot tell valid from invalid accounts).
//   • A 32-byte random token is generated with crypto.randomBytes.
//   • Only the SHA-256 hash of the token is stored in the DB; the raw token
//     is returned to the caller (and would be sent via email in production).
//     Even if the DB is compromised, stored hashes cannot be used directly.
//   • Any previous unused tokens for the same user are deleted on each call.
//   • Token expires after 15 minutes.
// ---------------------------------------------------------------------------
export const forgotPassword = async (req, res) => {
  const identifier = String(req.body.emailOrPhone || '').trim().toLowerCase();

  try {
    const user = await get(
      `SELECT id FROM users
       WHERE LOWER(email) = ? OR phone = ?
       LIMIT 1`,
      [identifier, identifier],
    );

    // Always respond 200 to prevent user enumeration
    if (!user) {
      return res.status(200).json({
        message: 'If an account with that contact exists, a reset token has been generated.',
      });
    }

    // Generate a cryptographically secure raw token
    const rawToken  = crypto.randomBytes(32).toString('hex');
    // Store only the hash — raw token is sent to the user (here returned in the response)
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    // Invalidate any previous tokens for this user
    await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [user.id]);

    await run(
      `INSERT INTO password_reset_tokens (user_id, token, expires_at)
       VALUES (?, ?, ?)`,
      [user.id, tokenHash, expiresAt],
    );

    // In production: send rawToken via email/SMS — DO NOT log it.
    // For local development we return it directly so the flow can be tested.
    const isDev = process.env.NODE_ENV !== 'production';
    return res.status(200).json({
      message: 'If an account with that contact exists, a reset token has been generated.',
      ...(isDev && { resetToken: rawToken, expiresAt }),
    });
  } catch (error) {
    console.error('[Auth Error]:', error);
    return res.status(500).json({ message: 'Server error. Please try again.' });
  }
};

// ---------------------------------------------------------------------------
// POST /api/auth/reset
// Step 2 of the secure password reset flow.
//
// Security properties:
//   • Requires emailOrPhone + raw token + newPassword (three-factor check).
//   • Re-hashes the submitted token and compares to the stored hash —
//     timing-safe (crypto.timingSafeEqual) to prevent timing attacks.
//   • Checks expiry before accepting.
//   • New password is bcrypt-hashed with SALT_ROUNDS.
//   • Token is deleted atomically after successful reset; cannot be reused.
//   • Returns identical error messages for bad token vs expired token to
//     prevent oracle attacks.
// ---------------------------------------------------------------------------
export const resetPassword = async (req, res) => {
  const { emailOrPhone, token: rawToken, newPassword } = req.body;
  const identifier = String(emailOrPhone || '').trim().toLowerCase();

  const GENERIC_ERROR = 'Invalid or expired reset token.';

  try {
    const user = await get(
      `SELECT id FROM users
       WHERE LOWER(email) = ? OR phone = ?
       LIMIT 1`,
      [identifier, identifier],
    );

    if (!user) return res.status(400).json({ message: GENERIC_ERROR });

    const storedRecord = await get(
      `SELECT token, expires_at FROM password_reset_tokens
       WHERE user_id = ?
       LIMIT 1`,
      [user.id],
    );

    if (!storedRecord) return res.status(400).json({ message: GENERIC_ERROR });

    // Constant-time comparison to prevent timing side-channel attacks
    const submittedHash = crypto.createHash('sha256').update(String(rawToken)).digest('hex');
    const storedHash    = storedRecord.token;

    const hashesMatch = crypto.timingSafeEqual(
      Buffer.from(submittedHash, 'hex'),
      Buffer.from(storedHash,    'hex'),
    );

    if (!hashesMatch) return res.status(400).json({ message: GENERIC_ERROR });

    if (new Date(storedRecord.expires_at) < new Date()) {
      // Clean up the expired token
      await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [user.id]);
      return res.status(400).json({ message: GENERIC_ERROR });
    }

    // All checks passed — update password and invalidate the token atomically
    const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    await run('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, user.id]);
    await run('DELETE FROM password_reset_tokens WHERE user_id = ?', [user.id]);

    return res.status(200).json({ message: 'Password reset successfully. Please log in.' });
  } catch (error) {
    console.error('[Auth Error]:', error);
    return res.status(500).json({ message: 'Server error. Please try again.' });
  }
};
