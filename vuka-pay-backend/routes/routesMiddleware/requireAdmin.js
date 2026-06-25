import jwt from 'jsonwebtoken'

import { get } from '../../../database.js'

export const ADMIN_PERMISSIONS = {
  VIEW_USERS: 'view_users',
  VIEW_TRANSACTIONS: 'view_transactions',
  FREEZE_WALLETS: 'freeze_wallets',
  MANAGE_ADMINS: 'manage_admins',
  MANAGE_SETTINGS: 'manage_settings',
}

const ROLE_PERMISSIONS = {
  ADMIN: [
    ADMIN_PERMISSIONS.VIEW_USERS,
    ADMIN_PERMISSIONS.VIEW_TRANSACTIONS,
    ADMIN_PERMISSIONS.FREEZE_WALLETS,
  ],
  SUPER_ADMIN: Object.values(ADMIN_PERMISSIONS),
}

const normalizeRole = (role) => String(role || '').trim().toUpperCase()

export const requireAdminAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization || ''
  const [scheme, token] = authHeader.split(' ')

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Missing or invalid admin token.' })
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET)

    if (payload.type !== 'admin') {
      return res.status(403).json({ message: 'Admin access required.' })
    }

    const admin = await get(
      'SELECT id, name, email, role, status, active, verified FROM admins WHERE id = ? LIMIT 1',
      [payload.id],
    )

    if (!admin || admin.status !== 'active' || Number(admin.active) !== 1 || Number(admin.verified) !== 1) {
      return res.status(403).json({ message: 'Admin account is not active.' })
    }

    const role = normalizeRole(admin.role)

    req.admin = {
      ...admin,
      role,
      permissions: ROLE_PERMISSIONS[role] || [],
      csrfToken: payload.csrfToken,
    }

    return next()
  } catch {
    return res.status(401).json({ message: 'Admin token is invalid or has expired.' })
  }
}

export const requirePermission = (permission) => (req, res, next) => {
  if (!req.admin?.permissions?.includes(permission)) {
    return res.status(403).json({ message: 'You do not have permission for this action.' })
  }

  return next()
}

export const requireAdminCsrf = (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next()
  }

  const csrfHeader = req.headers['x-admin-csrf-token']
  if (!csrfHeader || csrfHeader !== req.admin?.csrfToken) {
    return res.status(403).json({ message: 'Invalid admin CSRF token.' })
  }

  return next()
}
