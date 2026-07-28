import express from 'express'
import { login, register, logout, getMe, forgotPassword, resetPassword } from '../src/controllers/authController.js'
import { validateLogin, validateRegister, validateForgotPassword, validateResetPassword } from '../src/validation/validationMiddleware.js'
import { authLimiter, resetLimiter } from '../src/middleware/security.js'
import { requireAuth } from './routesMiddleware/requireAuth.js'

const router = express.Router()

router.post('/register', authLimiter, validateRegister, register)
router.post('/login',    authLimiter, validateLogin,    login)

// Clears HttpOnly cookies — no auth required so even expired-token clients can log out cleanly
router.post('/logout', logout)

// Session bootstrap: frontend calls this on app load to restore auth state from cookie
router.get('/me', requireAuth, getMe)

// ---------------------------------------------------------------------------
// Secure two-step password reset flow (VULN-01 fix)
//   POST /api/auth/forgot  — Step 1: validate identity, issue hashed token
//   POST /api/auth/reset   — Step 2: verify token, hash new password, burn token
// Both routes are rate-limited to 3 requests per 15 min per IP.
// ---------------------------------------------------------------------------
router.post('/forgot', resetLimiter, validateForgotPassword, forgotPassword)
router.post('/reset',  resetLimiter, validateResetPassword,  resetPassword)

export default router
