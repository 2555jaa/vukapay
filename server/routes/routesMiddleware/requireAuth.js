import jwt from 'jsonwebtoken'

/**
 * requireAuth middleware
 *
 * Token resolution order (most secure first):
 *   1. req.cookies.access_token — HttpOnly cookie set by the backend on login.
 *      This is the primary path for both web browsers and Capacitor WebViews.
 *
 *   2. Authorization: Bearer <token> header — retained as a fallback to support
 *      tooling (Postman, integration tests) and any future API client that
 *      cannot use cookies.
 *
 * The middleware attaches the verified payload to req.user and calls next().
 */
export const requireAuth = (req, res, next) => {
  // 1. Cookie (primary — immune to XSS)
  const cookieToken = req.cookies?.access_token

  // 2. Authorization header (fallback — Postman / API clients)
  const authHeader = req.headers.authorization || ''
  const [scheme, headerToken] = authHeader.split(' ')
  const bearerToken = scheme === 'Bearer' ? headerToken : undefined

  const token = cookieToken || bearerToken

  if (!token) {
    return res.status(401).json({ message: 'Missing or invalid authorization token.' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    req.user = payload
    return next()
  } catch {
    return res.status(401).json({ message: 'Token is invalid or has expired.' })
  }
}
