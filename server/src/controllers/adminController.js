import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

import { all, get, run, withTransaction } from '../../config/db.js'

const ADMIN_TOKEN_TTL = process.env.ADMIN_JWT_EXPIRES_IN || '2h'
const LARGE_TRANSACTION_THRESHOLD = Math.round(Number(process.env.LARGE_TRANSACTION_THRESHOLD || 1000000) * 100)
const ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN'])

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const normalizeAdminRole = (role) => String(role || '').trim().toUpperCase()

const signAdminToken = (admin, csrfToken) =>
  jwt.sign(
    { id: admin.id, email: admin.email, role: admin.role, type: 'admin', csrfToken },
    process.env.JWT_SECRET,
    { expiresIn: ADMIN_TOKEN_TTL },
  )

const clientIp = (req) =>
  String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || req.ip || '')
    .split(',')[0]
    .trim()

// ---------------------------------------------------------------------------
// Allowlists — values accepted from request bodies / query strings.
// Any value not in these sets is rejected before it can reach the DB.
// ---------------------------------------------------------------------------
const VALID_ACCOUNT_STATUSES = new Set(['active', 'frozen', 'disabled'])
const VALID_WALLET_STATUSES  = new Set(['active', 'frozen'])
const VALID_TX_STATUSES      = new Set(['pending', 'completed', 'failed'])

// ---------------------------------------------------------------------------
// Audit log writer — all values are passed as ? parameters, never interpolated
// ---------------------------------------------------------------------------
export const writeAuditLog = async (req, action, details = {}) => {
  const admin = req.admin || details.admin || null
  await run(
    `INSERT INTO audit_logs (action, admin_id, admin_email, target_type, target_id, metadata, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      action,
      admin?.id || null,
      admin?.email || null,
      details.targetType || null,
      details.targetId ? String(details.targetId) : null,
      details.metadata ? JSON.stringify(details.metadata) : null,
      clientIp(req),
    ],
  )
}

const parseJsonSetting = (value) => {
  if (value === 'true') return true
  if (value === 'false') return false
  const numberValue = Number(value)
  return value !== '' && Number.isFinite(numberValue) ? numberValue : value
}

const listSettings = async () => {
  const rows = await all('SELECT `key`, value FROM system_settings ORDER BY `key`')
  return rows.reduce((acc, row) => {
    acc[row.key] = parseJsonSetting(row.value)
    return acc
  }, {})
}

const ensureNotification = async ({ type, title, message, severity = 'info', relatedId = null }) => {
  const existing = await get(
    'SELECT id FROM admin_notifications WHERE type = ? AND related_id = ? LIMIT 1',
    [type, relatedId],
  )
  if (existing) return

  await run(
    `INSERT INTO admin_notifications (type, title, message, severity, related_id)
     VALUES (?, ?, ?, ?, ?)`,
    [type, title, message, severity, relatedId],
  )
}

// Fixed column list — no user input ever interpolated into this string
const userSelect = `
  SELECT id, full_name, email, phone, balance, currency, role, account_status, wallet_status, created_at, last_login_at
  FROM users
`

// ---------------------------------------------------------------------------
// Admin auth
// ---------------------------------------------------------------------------
export const adminLogin = async (req, res) => {
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' })
  }

  const admin = await get(
    'SELECT id, name, email, password_hash, role, status, active, verified FROM admins WHERE LOWER(email) = LOWER(?) LIMIT 1',
    [String(email).trim()],
  )

  if (!admin || admin.status !== 'active' || !admin.active || !admin.verified) {
    return res.status(401).json({ message: 'Invalid admin credentials.' })
  }

  const ok = await bcrypt.compare(password, admin.password_hash)
  if (!ok) {
    return res.status(401).json({ message: 'Invalid admin credentials.' })
  }

  const csrfToken = crypto.randomBytes(24).toString('hex')
  const token = signAdminToken(admin, csrfToken)
  await run('UPDATE admins SET last_login_at = NOW() WHERE id = ?', [admin.id])
  await writeAuditLog(req, 'admin.login', {
    admin,
    targetType: 'admin',
    targetId: admin.id,
    metadata: { email: admin.email },
  })

  return res.json({
    token,
    csrfToken,
    expiresIn: ADMIN_TOKEN_TTL,
    admin: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: normalizeAdminRole(admin.role),
      active: Boolean(admin.active),
      verified: Boolean(admin.verified),
    },
  })
}

export const adminLogout = async (req, res) => {
  await writeAuditLog(req, 'admin.logout')
  return res.json({ message: 'Logged out.' })
}

export const getAdminProfile = async (req, res) => {
  return res.json({ admin: req.admin })
}

// ---------------------------------------------------------------------------
// Dashboard — all values are literal SQL constants, no user input involved
// ---------------------------------------------------------------------------
export const getDashboard = async (req, res) => {
  const [
    totalUsers,
    activeUsers,
    totalTransactions,
    todayTransfers,
    totalWalletBalance,
    revenue,
    recentActivities,
    dailyVolume,
  ] = await Promise.all([
    get('SELECT COUNT(*) AS value FROM users'),
    get("SELECT COUNT(*) AS value FROM users WHERE account_status = 'active'"),
    get('SELECT COUNT(*) AS value FROM transactions'),
    get("SELECT COALESCE(SUM(amount), 0) AS value FROM transactions WHERE DATE(created_at) = CURRENT_DATE AND status = 'completed'"),
    get('SELECT COALESCE(SUM(balance), 0) AS value FROM users'),
    get("SELECT COALESCE(SUM(fee), 0) AS value FROM transactions WHERE status = 'completed'"),
    all('SELECT action, admin_email, target_type, target_id, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 8'),
    all(`
      SELECT DATE(created_at) AS day, COALESCE(SUM(amount), 0) AS amount, COUNT(id) AS count
      FROM transactions
      WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
      GROUP BY DATE(created_at)
      ORDER BY day ASC
    `),
  ])

  return res.json({
    stats: {
      totalUsers:          totalUsers.value,
      activeUsers:         activeUsers.value,
      totalTransactions:   totalTransactions.value,
      totalTransfersToday: todayTransfers.value,
      totalWalletBalance:  totalWalletBalance.value,
      revenue:             revenue.value,
    },
    charts: { dailyVolume },
    recentActivities,
  })
}

// ---------------------------------------------------------------------------
// listUsers
//
// SQL injection defence strategy:
//   1. Search term wildcards are constructed in JS ('%' + term + '%') and
//      passed as bound parameters — never interpolated into the SQL string.
//   2. Status/wallet values are validated against closed allowlists before
//      being passed as bound parameters.
//   3. The WHERE clause is built from a fixed array of predicate strings
//      (none of which contain user input); only the params array carries
//      user-supplied values, always via '?' placeholders.
// ---------------------------------------------------------------------------
export const listUsers = async (req, res) => {
  const rawSearch = String(req.query.search || '').trim()
  const rawStatus = String(req.query.status || '').trim()
  const rawWallet = String(req.query.wallet  || '').trim()

  const params = []
  const where  = []

  if (rawSearch) {
    // Wildcards are added to the JS variable — never concatenated inside SQL
    const likeTerm      = `%${rawSearch.toLowerCase()}%`
    const likeTermPhone = `%${rawSearch}%`
    where.push('(LOWER(full_name) LIKE ? OR LOWER(email) LIKE ? OR phone LIKE ?)')
    params.push(likeTerm, likeTerm, likeTermPhone)
  }

  // Allowlist check — rejects any value not in the set before it reaches the DB
  if (VALID_ACCOUNT_STATUSES.has(rawStatus)) {
    where.push('account_status = ?')
    params.push(rawStatus)
  }

  if (VALID_WALLET_STATUSES.has(rawWallet)) {
    where.push('wallet_status = ?')
    params.push(rawWallet)
  }

  // The WHERE fragment consists only of hardcoded predicate strings.
  // User input is exclusively in the params array, bound via '?'.
  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : ''
  const sql = `${userSelect} ${whereClause} ORDER BY created_at DESC, id DESC LIMIT 200`

  const users = await all(sql, params)
  return res.json({ users })
}

export const getUserDetails = async (req, res) => {
  const userId = Number(req.params.id)
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID.' })
  }

  const user = await get(`${userSelect} WHERE id = ? LIMIT 1`, [userId])
  if (!user) return res.status(404).json({ message: 'User not found.' })

  const transactions = await all(
    `SELECT t.*, sender.full_name AS sender_name, receiver.full_name AS receiver_name
     FROM transactions t
     LEFT JOIN users sender   ON sender.id   = t.sender_id
     LEFT JOIN users receiver ON receiver.id = t.receiver_id
     WHERE t.sender_id = ? OR t.receiver_id = ?
     ORDER BY t.created_at DESC
     LIMIT 100`,
    [user.id, user.id],
  )

  return res.json({ user, transactions })
}

export const updateUserStatus = async (req, res) => {
  const { status } = req.body
  // Allowlist check — only permitted values can reach the UPDATE
  if (!VALID_ACCOUNT_STATUSES.has(status)) {
    return res.status(400).json({ message: 'Invalid account status.' })
  }

  const userId = Number(req.params.id)
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID.' })
  }

  const result = await run('UPDATE users SET account_status = ? WHERE id = ?', [status, userId])
  // mysql2 uses affectedRows (not .changes which is SQLite-specific)
  if (!result.affectedRows) return res.status(404).json({ message: 'User not found.' })

  await writeAuditLog(req, `user.${status}`, {
    targetType: 'user',
    targetId: userId,
    metadata: { status },
  })
  return res.json({ message: `User account ${status}.` })
}

export const listWallets = async (req, res) => {
  const wallets = await all(`${userSelect} ORDER BY balance DESC, id DESC LIMIT 200`)
  return res.json({ wallets })
}

export const getWalletHistory = async (req, res) => {
  const userId = Number(req.params.id)
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID.' })
  }

  const user = await get(`${userSelect} WHERE id = ? LIMIT 1`, [userId])
  if (!user) return res.status(404).json({ message: 'Wallet not found.' })

  const history = await all(
    `SELECT t.*, sender.full_name AS sender_name, receiver.full_name AS receiver_name
     FROM transactions t
     LEFT JOIN users sender   ON sender.id   = t.sender_id
     LEFT JOIN users receiver ON receiver.id = t.receiver_id
     WHERE t.sender_id = ? OR t.receiver_id = ?
     ORDER BY t.created_at DESC
     LIMIT 100`,
    [user.id, user.id],
  )

  return res.json({ wallet: user, history })
}

export const updateWalletStatus = async (req, res) => {
  const { status } = req.body
  // Allowlist check — only permitted values can reach the UPDATE
  if (!VALID_WALLET_STATUSES.has(status)) {
    return res.status(400).json({ message: 'Invalid wallet status.' })
  }

  const userId = Number(req.params.id)
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID.' })
  }

  const result = await run('UPDATE users SET wallet_status = ? WHERE id = ?', [status, userId])
  // mysql2 uses affectedRows (not .changes which is SQLite-specific)
  if (!result.affectedRows) return res.status(404).json({ message: 'Wallet not found.' })

  await writeAuditLog(req, `wallet.${status}`, {
    targetType: 'wallet',
    targetId: userId,
    metadata: { status },
  })
  return res.json({ message: `Wallet ${status}.` })
}

export const deleteUser = async (req, res) => {
  const userId = Number(req.params.id)
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID.' })
  }

  const existingUser = await get(`${userSelect} WHERE id = ? LIMIT 1`, [userId]).catch(() => null)
  if (!existingUser) return res.status(404).json({ message: 'User not found.' })

  try {
    await withTransaction(async (tx) => {
      await tx.run('DELETE FROM transactions WHERE sender_id = ? OR receiver_id = ?', [userId, userId])
      await tx.run('DELETE FROM users WHERE id = ?', [userId])
    })

    await writeAuditLog(req, 'user.delete', {
      targetType: 'user',
      targetId: userId,
      metadata: { email: existingUser.email },
    })

    return res.json({ message: 'User deleted successfully.' })
  } catch (e) {
    return res.status(500).json({ message: 'Failed to delete user.', error: e?.message })
  }
}

// ---------------------------------------------------------------------------
// listAllTransactions
//
// SQL injection defence strategy (same as listUsers):
//   1. Search wildcards built in JS, passed as '?' parameters.
//   2. Status validated against closed allowlist before reaching the DB.
//   3. minAmount cast to Number — NaN / non-finite values are discarded.
//   4. WHERE clause composed from fixed predicate strings only.
// ---------------------------------------------------------------------------
export const listAllTransactions = async (req, res) => {
  const rawSearch    = String(req.query.search    || '').trim()
  const rawStatus    = String(req.query.status    || '').trim()
  const rawMinAmount = req.query.minAmount

  // Convert to cents for safe integer comparison
  const minAmount = Math.round(Number(rawMinAmount) * 100)

  const params = []
  const where  = []

  if (rawSearch) {
    // Wildcards constructed in JS — never interpolated into the SQL string
    const likeTerm = `%${rawSearch.toLowerCase()}%`
    const likeRef  = `%${rawSearch}%`
    where.push(
      '(t.tx_ref LIKE ? OR LOWER(sender.full_name) LIKE ? OR LOWER(receiver.full_name) LIKE ? OR LOWER(sender.email) LIKE ? OR LOWER(receiver.email) LIKE ?)',
    )
    params.push(likeRef, likeTerm, likeTerm, likeTerm, likeTerm)
  }

  // Allowlist check — only whitelisted status values reach the DB
  if (VALID_TX_STATUSES.has(rawStatus)) {
    where.push('t.status = ?')
    params.push(rawStatus)
  }

  // Cast to Number and validate before using — prevents any non-numeric injection
  if (Number.isFinite(minAmount) && minAmount > 0) {
    where.push('t.amount >= ?')
    params.push(minAmount)
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : ''

  const transactions = await all(
    `SELECT t.*, sender.full_name AS sender_name, sender.email AS sender_email,
            receiver.full_name AS receiver_name, receiver.email AS receiver_email
     FROM transactions t
     LEFT JOIN users sender   ON sender.id   = t.sender_id
     LEFT JOIN users receiver ON receiver.id = t.receiver_id
     ${whereClause}
     ORDER BY t.created_at DESC
     LIMIT 500`,
    params,
  )

  const txIds = transactions.map(t => String(t.id))
  if (txIds.length > 0) {
    const placeholders = txIds.map(() => '?').join(',')
    const existingNotifications = await all(
      `SELECT type, related_id FROM admin_notifications WHERE related_id IN (${placeholders})`,
      txIds
    )
    
    const existingSet = new Set(existingNotifications.map(n => `${n.type}:${n.related_id}`))
    const newNotifications = []

    for (const tx of transactions) {
      if (tx.status === 'failed' && !existingSet.has(`failed_transfer:${tx.id}`)) {
        newNotifications.push(['failed_transfer', 'Failed transfer', `Transfer ${tx.tx_ref || tx.id} failed.`, 'warning', String(tx.id)])
      }
      if (Number(tx.amount) >= LARGE_TRANSACTION_THRESHOLD && !existingSet.has(`large_transaction:${tx.id}`)) {
        newNotifications.push(['large_transaction', 'Large transaction', `Transfer ${tx.tx_ref || tx.id} is ${tx.amount}.`, 'critical', String(tx.id)])
      }
    }

    if (newNotifications.length > 0) {
      const insertPlaceholders = newNotifications.map(() => '(?, ?, ?, ?, ?)').join(',')
      const insertParams = newNotifications.flat()
      await run(
        `INSERT INTO admin_notifications (type, title, message, severity, related_id) VALUES ${insertPlaceholders}`,
        insertParams
      )
    }
  }

  return res.json({ transactions })
}

export const getTransactionDetails = async (req, res) => {
  const txId = Number(req.params.id)
  if (!Number.isInteger(txId) || txId <= 0) {
    return res.status(400).json({ message: 'Invalid transaction ID.' })
  }

  const tx = await get(
    `SELECT t.*, sender.full_name AS sender_name, sender.email AS sender_email,
            receiver.full_name AS receiver_name, receiver.email AS receiver_email
     FROM transactions t
     LEFT JOIN users sender   ON sender.id   = t.sender_id
     LEFT JOIN users receiver ON receiver.id = t.receiver_id
     WHERE t.id = ?`,
    [txId],
  )
  if (!tx) return res.status(404).json({ message: 'Transaction not found.' })

  await writeAuditLog(req, 'transaction.view', {
    targetType: 'transaction',
    targetId: txId,
  })
  return res.json({ transaction: tx })
}

// ---------------------------------------------------------------------------
// Export helpers (reuse listAllTransactions query logic)
// ---------------------------------------------------------------------------
const transactionRowsForExport = async (req) => {
  const response = { jsonPayload: null }
  await listAllTransactions(req, { json: (payload) => { response.jsonPayload = payload } })
  return response.jsonPayload?.transactions || []
}

const csvEscape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

export const exportTransactionsCsv = async (req, res) => {
  const rows   = await transactionRowsForExport(req)
  const header = ['id', 'tx_ref', 'sender_name', 'receiver_name', 'amount', 'status', 'created_at']
  const csv    = [
    header.join(','),
    ...rows.map((row) => header.map((field) => csvEscape(row[field])).join(',')),
  ].join('\n')

  await writeAuditLog(req, 'transaction.export_csv')
  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', 'attachment; filename="vuka-pay-transactions.csv"')
  return res.send(csv)
}

export const exportTransactionsExcel = async (req, res) => {
  const rows  = await transactionRowsForExport(req)
  const cells = (row) =>
    ['id', 'tx_ref', 'sender_name', 'receiver_name', 'amount', 'status', 'created_at']
      .map((field) => `<td>${String(row[field] ?? '').replace(/[<>&]/g, '')}</td>`)
      .join('')
  const html = `<table><thead><tr><th>ID</th><th>Reference</th><th>Sender</th><th>Receiver</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead><tbody>${rows.map((row) => `<tr>${cells(row)}</tr>`).join('')}</tbody></table>`

  await writeAuditLog(req, 'transaction.export_excel')
  res.setHeader('Content-Type', 'application/vnd.ms-excel')
  res.setHeader('Content-Disposition', 'attachment; filename="vuka-pay-transactions.xls"')
  return res.send(html)
}

// ---------------------------------------------------------------------------
// Audit logs & notifications
// ---------------------------------------------------------------------------
export const listAuditLogs = async (req, res) => {
  const logs = await all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 500')
  return res.json({ logs })
}

export const listNotifications = async (req, res) => {
  const notifications = await all('SELECT * FROM admin_notifications ORDER BY created_at DESC LIMIT 100')
  return res.json({ notifications })
}

export const updateNotification = async (req, res) => {
  // Value is coerced to one of two literal strings — user input never reaches SQL directly
  const status = req.body.status === 'read' ? 'read' : 'unread'
  const notifId = Number(req.params.id)
  if (!Number.isInteger(notifId) || notifId <= 0) {
    return res.status(400).json({ message: 'Invalid notification ID.' })
  }
  await run('UPDATE admin_notifications SET status = ? WHERE id = ?', [status, notifId])
  return res.json({ message: 'Notification updated.' })
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------
export const getSettings = async (req, res) => {
  return res.json({ settings: await listSettings() })
}

export const updateSettings = async (req, res) => {
  // Allowlist: only these exact key strings can be written to the DB
  const allowed = new Set([
    'app_name',
    'support_email',
    'support_phone',
    'daily_transfer_limit',
    'single_transfer_limit',
    'maintenance_mode',
    'api_webhook_url',
    'api_key_label',
  ])

  for (const [key, value] of Object.entries(req.body || {})) {
    // Key must be in the allowlist — unknown keys are silently ignored
    if (!allowed.has(key)) continue
    await run(
      `INSERT INTO system_settings (\`key\`, value, updated_by, updated_at)
       VALUES (?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)`,
      [key, String(value), req.admin.id],
    )
  }

  await writeAuditLog(req, 'settings.update', { targetType: 'settings', metadata: req.body })
  return res.json({ settings: await listSettings() })
}

// ---------------------------------------------------------------------------
// Admin management
// ---------------------------------------------------------------------------
export const listAdmins = async (req, res) => {
  const admins = await all(
    'SELECT id, name, email, role, status, active, verified, last_login_at, created_at FROM admins ORDER BY created_at DESC',
  )
  return res.json({ admins })
}

export const createAdmin = async (req, res) => {
  const { name, email, password, role } = req.body
  const nextRole = normalizeAdminRole(role)
  if (!name || !email || !password || !ADMIN_ROLES.has(nextRole)) {
    return res.status(400).json({ message: 'Name, email, password and valid role are required.' })
  }

  const passwordHash = await bcrypt.hash(password, 12)
  const result = await run(
    'INSERT INTO admins (name, email, password_hash, role, status, active, verified) VALUES (?, LOWER(?), ?, ?, ?, 1, 1)',
    [name.trim(), email.trim(), passwordHash, nextRole, 'active'],
  )
  await writeAuditLog(req, 'admin.create', {
    targetType: 'admin',
    targetId: result.insertId,   // mysql2 uses insertId, not lastID
    metadata: { email, role: nextRole },
  })

  return res.status(201).json({ message: 'Admin created.', id: result.insertId })
}

export const updateAdmin = async (req, res) => {
  const { status, role, active, verified } = req.body
  const nextRole = role ? normalizeAdminRole(role) : null

  if (nextRole && !ADMIN_ROLES.has(nextRole)) {
    return res.status(400).json({ message: 'Invalid role.' })
  }
  if (status && !['active', 'disabled'].includes(status)) {
    return res.status(400).json({ message: 'Invalid status.' })
  }

  const adminId = Number(req.params.id)
  if (!Number.isInteger(adminId) || adminId <= 0) {
    return res.status(400).json({ message: 'Invalid admin ID.' })
  }

  // Each field update is a separate parameterized query — no dynamic column names
  if (nextRole)                    await run('UPDATE admins SET role = ?, updated_at = NOW() WHERE id = ?',                           [nextRole, adminId])
  if (status)                      await run('UPDATE admins SET status = ?, active = ?, updated_at = NOW() WHERE id = ?',             [status, status === 'active' ? 1 : 0, adminId])
  if (typeof active === 'boolean') await run('UPDATE admins SET active = ?, status = ?, updated_at = NOW() WHERE id = ?',             [active ? 1 : 0, active ? 'active' : 'disabled', adminId])
  if (typeof verified === 'boolean') await run('UPDATE admins SET verified = ?, updated_at = NOW() WHERE id = ?',                    [verified ? 1 : 0, adminId])

  await writeAuditLog(req, 'admin.update', {
    targetType: 'admin',
    targetId: adminId,
    metadata: { role: nextRole, status, active, verified },
  })
  return res.json({ message: 'Admin updated.' })
}
