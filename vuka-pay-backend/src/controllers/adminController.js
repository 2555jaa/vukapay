import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'

import { all, get, run } from '../../database.js'

const ADMIN_TOKEN_TTL = process.env.ADMIN_JWT_EXPIRES_IN || '2h'
const LARGE_TRANSACTION_THRESHOLD = Number(process.env.LARGE_TRANSACTION_THRESHOLD || 1000000)
const ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN'])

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
  const rows = await all('SELECT key, value FROM system_settings ORDER BY key')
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

const userSelect = `
  SELECT id, full_name, email, phone, balance, currency, role, account_status, wallet_status, created_at, last_login_at
  FROM users
`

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
  await run("UPDATE admins SET last_login_at = datetime('now') WHERE id = ?", [admin.id])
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
    get("SELECT COALESCE(SUM(amount), 0) AS value FROM transactions WHERE date(created_at) = date('now') AND status = 'completed'"),
    get('SELECT COALESCE(SUM(balance), 0) AS value FROM users'),
    get("SELECT COALESCE(SUM(amount * 0.005), 0) AS value FROM transactions WHERE status = 'completed'"),
    all('SELECT action, admin_email, target_type, target_id, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 8'),
    all(`
      SELECT d.day::date, COALESCE(SUM(t.amount), 0) as amount, COUNT(t.id) as count
      FROM generate_series(
        CURRENT_DATE - interval '6 days',
        CURRENT_DATE,
        '1 day'
      ) AS d(day)
      LEFT JOIN transactions t ON t.created_at::date = d.day
      GROUP BY d.day
      ORDER BY d.day ASC
    `),
  ])

  return res.json({
    stats: {
      totalUsers: totalUsers.value,
      activeUsers: activeUsers.value,
      totalTransactions: totalTransactions.value,
      totalTransfersToday: todayTransfers.value,
      totalWalletBalance: totalWalletBalance.value,
      revenue: revenue.value,
    },
    charts: { dailyVolume },
    recentActivities,
  })
}

export const listUsers = async (req, res) => {
  const search = String(req.query.search || '').trim()
  const status = String(req.query.status || '').trim()
  const wallet = String(req.query.wallet || '').trim()
  const params = []
  const where = []

  if (search) {
    where.push('(LOWER(full_name) LIKE ? OR LOWER(email) LIKE ? OR phone LIKE ?)')
    params.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`, `%${search}%`)
  }
  if (['active', 'frozen', 'disabled'].includes(status)) {
    where.push(`account_status = ?`)
    params.push(status)
  }
  if (['active', 'frozen'].includes(wallet)) {
    where.push(`wallet_status = ?`)
    params.push(wallet)
  }

  const sql = `${userSelect} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC, id DESC LIMIT 200`
  const users = await all(sql, params)
  return res.json({ users })
}

export const getUserDetails = async (req, res) => {
  const user = await get(`${userSelect} WHERE id = ? LIMIT 1`, [req.params.id])
  if (!user) return res.status(404).json({ message: 'User not found.' })

  const transactions = await all(
    `SELECT t.*, sender.full_name AS sender_name, receiver.full_name AS receiver_name
     FROM transactions t
     LEFT JOIN users sender ON sender.id = t.sender_id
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
  if (!['active', 'frozen', 'disabled'].includes(status)) {
    return res.status(400).json({ message: 'Invalid account status.' })
  }

  const result = await run('UPDATE users SET account_status = ? WHERE id = ?', [status, req.params.id])
  if (!result.changes) return res.status(404).json({ message: 'User not found.' })

  await writeAuditLog(req, `user.${status}`, {
    targetType: 'user',
    targetId: req.params.id,
    metadata: { status },
  })
  return res.json({ message: `User account ${status}.` })
}

export const listWallets = async (req, res) => {
  const wallets = await all(`${userSelect} ORDER BY balance DESC, id DESC LIMIT 200`)
  return res.json({ wallets })
}

export const getWalletHistory = async (req, res) => {
  const user = await get(`${userSelect} WHERE id = ? LIMIT 1`, [req.params.id])
  if (!user) return res.status(404).json({ message: 'Wallet not found.' })

  const history = await all(
    `SELECT t.*, sender.full_name AS sender_name, receiver.full_name AS receiver_name
     FROM transactions t
     LEFT JOIN users sender ON sender.id = t.sender_id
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
  if (!['active', 'frozen'].includes(status)) {
    return res.status(400).json({ message: 'Invalid wallet status.' })
  }

  const result = await run('UPDATE users SET wallet_status = ? WHERE id = ?', [status, req.params.id])
  if (!result.changes) return res.status(404).json({ message: 'Wallet not found.' })

  await writeAuditLog(req, `wallet.${status}`, {
    targetType: 'wallet',
    targetId: req.params.id,
    metadata: { status },
  })
  return res.json({ message: `Wallet ${status}.` })
}

export const deleteUser = async (req, res) => {
  const userId = String(req.params.id)

  // Prevent deleting special admin accounts (optional safety: these are in the admins table)
  const existingUser = await get(`${userSelect} WHERE id = ? LIMIT 1`, [userId]).catch(() => null)
  if (!existingUser) return res.status(404).json({ message: 'User not found.' })

  try {
    await run('BEGIN')

    // Delete associated transactions (sender or receiver)
    await run('DELETE FROM transactions WHERE sender_id = ? OR receiver_id = ?', [userId, userId])

    // Delete the user
    await run('DELETE FROM users WHERE id = ?', [userId])

    await run('COMMIT')

    await writeAuditLog(req, 'user.delete', {
      targetType: 'user',
      targetId: userId,
      metadata: { email: existingUser.email },
    })

    return res.json({ message: 'User deleted successfully.' })
  } catch (e) {
    try {
      await run('ROLLBACK')
    } catch {
      // ignore rollback failure
    }
    return res.status(500).json({ message: 'Failed to delete user.', error: e?.message })
  }
}


export const listAllTransactions = async (req, res) => {
  const search = String(req.query.search || '').trim()
  const status = String(req.query.status || '').trim()
  const minAmount = Number(req.query.minAmount || 0)
  const params = []
  const where = []

  if (search) {
    where.push('(t.tx_ref LIKE ? OR LOWER(sender.full_name) LIKE ? OR LOWER(receiver.full_name) LIKE ? OR LOWER(sender.email) LIKE ? OR LOWER(receiver.email) LIKE ?)')
    params.push(`%${search}%`, `%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`)
  }
  if (['pending', 'completed', 'failed'].includes(status)) {
    where.push(`t.status = ?`)
    params.push(status)
  }
  if (Number.isFinite(minAmount) && minAmount > 0) {
    where.push(`t.amount >= ?`)
    params.push(minAmount)
  }

  const transactions = await all(
    `SELECT t.*, sender.full_name AS sender_name, sender.email AS sender_email,
            receiver.full_name AS receiver_name, receiver.email AS receiver_email
     FROM transactions t
     LEFT JOIN users sender ON sender.id = t.sender_id
     LEFT JOIN users receiver ON receiver.id = t.receiver_id
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY t.created_at DESC
     LIMIT 500`,
    params,
  )

  for (const tx of transactions.filter((item) => item.status === 'failed')) {
    await ensureNotification({
      type: 'failed_transfer',
      title: 'Failed transfer',
      message: `Transfer ${tx.tx_ref || tx.id} failed.`,
      severity: 'warning',
      relatedId: String(tx.id),
    })
  }
  for (const tx of transactions.filter((item) => Number(item.amount) >= LARGE_TRANSACTION_THRESHOLD)) {
    await ensureNotification({
      type: 'large_transaction',
      title: 'Large transaction',
      message: `Transfer ${tx.tx_ref || tx.id} is ${tx.amount}.`,
      severity: 'critical',
      relatedId: String(tx.id),
    })
  }

  return res.json({ transactions })
}

export const getTransactionDetails = async (req, res) => {
  const tx = await get(
    `SELECT t.*, sender.full_name AS sender_name, sender.email AS sender_email,
            receiver.full_name AS receiver_name, receiver.email AS receiver_email
     FROM transactions t
     LEFT JOIN users sender ON sender.id = t.sender_id
     LEFT JOIN users receiver ON receiver.id = t.receiver_id
     WHERE t.id = ?`,
    [req.params.id],
  )
  if (!tx) return res.status(404).json({ message: 'Transaction not found.' })

  await writeAuditLog(req, 'transaction.view', {
    targetType: 'transaction',
    targetId: req.params.id,
  })
  return res.json({ transaction: tx })
}

const transactionRowsForExport = async (req) => {
  const response = { jsonPayload: null }
  await listAllTransactions(req, { json: (payload) => { response.jsonPayload = payload } })
  return response.jsonPayload?.transactions || []
}

const csvEscape = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

export const exportTransactionsCsv = async (req, res) => {
  const rows = await transactionRowsForExport(req)
  const header = ['id', 'tx_ref', 'sender_name', 'receiver_name', 'amount', 'status', 'created_at']
  const csv = [
    header.join(','),
    ...rows.map((row) => header.map((field) => csvEscape(row[field])).join(',')),
  ].join('\n')

  await writeAuditLog(req, 'transaction.export_csv')
  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', 'attachment; filename="vuka-pay-transactions.csv"')
  return res.send(csv)
}

export const exportTransactionsExcel = async (req, res) => {
  const rows = await transactionRowsForExport(req)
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

export const listAuditLogs = async (req, res) => {
  const logs = await all('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 500')
  return res.json({ logs })
}

export const listNotifications = async (req, res) => {
  const notifications = await all('SELECT * FROM admin_notifications ORDER BY created_at DESC LIMIT 100')
  return res.json({ notifications })
}

export const updateNotification = async (req, res) => {
  const status = req.body.status === 'read' ? 'read' : 'unread'
  await run('UPDATE admin_notifications SET status = ? WHERE id = ?', [status, req.params.id])
  return res.json({ message: 'Notification updated.' })
}

export const getSettings = async (req, res) => {
  return res.json({ settings: await listSettings() })
}

export const updateSettings = async (req, res) => {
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
    if (!allowed.has(key)) continue
    await run(
      `INSERT INTO system_settings (key, value, updated_by, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_by = excluded.updated_by, updated_at = excluded.updated_at`,
      [key, String(value), req.admin.id],
    )
  }

  await writeAuditLog(req, 'settings.update', { targetType: 'settings', metadata: req.body })
  return res.json({ settings: await listSettings() })
}

export const listAdmins = async (req, res) => {
  const admins = await all('SELECT id, name, email, role, status, active, verified, last_login_at, created_at FROM admins ORDER BY created_at DESC')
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
    [name.trim(), email.trim(), passwordHash, nextRole, 'active']
  )
  await writeAuditLog(req, 'admin.create', {
    targetType: 'admin',
    targetId: result.lastID,
    metadata: { email, role: nextRole },
  })

  return res.status(201).json({ message: 'Admin created.', id: result.lastID })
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

  if (nextRole) await run("UPDATE admins SET role = ?, updated_at = datetime('now') WHERE id = ?", [nextRole, req.params.id])
  if (status) await run("UPDATE admins SET status = ?, active = ?, updated_at = datetime('now') WHERE id = ?", [status, status === 'active', req.params.id])
  if (typeof active === 'boolean') await run("UPDATE admins SET active = ?, status = ?, updated_at = datetime('now') WHERE id = ?", [active, active ? 'active' : 'disabled', req.params.id])
  if (typeof verified === 'boolean') await run("UPDATE admins SET verified = ?, updated_at = datetime('now') WHERE id = ?", [verified, req.params.id])

  await writeAuditLog(req, 'admin.update', {
    targetType: 'admin',
    targetId: req.params.id,
    metadata: { role: nextRole, status, active, verified },
  })
  return res.json({ message: 'Admin updated.' })
}
