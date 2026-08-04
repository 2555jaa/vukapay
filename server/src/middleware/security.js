import rateLimit from 'express-rate-limit'
import helmet from 'helmet'
import cors from 'cors'

export const jsonSizeLimit = {
  limit: '20kb',
}

export const createCorsMiddleware = () => {
  const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean)

  return cors({
    origin: origins.length ? origins : false,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
}

export const securityHeaders = helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
})

// Completely bypass all rate limits in development mode
const isDev = process.env.NODE_ENV !== 'production'
const devBypass = (req, res, next) => next()

export const generalLimiter = isDev
  ? devBypass
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 100,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: 'Too many requests. Please try again later.' },
    })

export const authLimiter = isDev
  ? devBypass
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 10,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: 'Too many attempts. Please try again later.' },
    })

export const sendMoneyLimiter = isDev
  ? devBypass
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 20,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: 'Too many requests. Please try again later.' },
    })

export const adminLimiter = isDev
  ? devBypass
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 120,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: 'Too many admin requests. Please try again later.' },
    })

export const adminAuthLimiter = isDev
  ? devBypass
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 5,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: 'Too many admin login attempts. Please try again later.' },
    })

// Tight limiter for forgot-password requests — prevents token enumeration / flooding.
export const resetLimiter = isDev
  ? devBypass
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 3,
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: 'Too many reset requests. Please wait 15 minutes and try again.' },
    })
