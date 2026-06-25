import path from 'path'
import { fileURLToPath } from 'url'
import sqlite3 from 'sqlite3'
import dotenv from 'dotenv'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config({ path: path.join(__dirname, '.env') })

const databaseName = process.env.DATABASE_PATH || process.env.DATABASE_FILE || 'vukapay.sqlite'
const databasePath = path.isAbsolute(databaseName) ? databaseName : path.join(__dirname, databaseName)

sqlite3.verbose()

export const db = new sqlite3.Database(databasePath)

export const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function runCallback(error) {
      if (error) {
        reject(error)
        return
      }

      resolve(this)
    })
  })

export const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error)
        return
      }

      resolve(row)
    })
  })

export const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error)
        return
      }

      resolve(rows)
    })
  })

export const withTransaction = async (fn) => {
  await run('BEGIN IMMEDIATE')
  try {
    const result = await fn()
    await run('COMMIT')
    return result
  } catch (error) {
    try {
      await run('ROLLBACK')
    } catch {
      // ignore rollback failures
    }
    throw error
  }
}

export const initDb = async () => {
  await run('PRAGMA foreign_keys = ON')

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      balance INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'TZS',
      role TEXT DEFAULT 'user',
      account_status TEXT DEFAULT 'active',
      wallet_status TEXT DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at TEXT,
      failed_login_attempts INTEGER DEFAULT 0,
      lockout_until TEXT
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tx_ref TEXT UNIQUE,
      sender_id INTEGER,
      receiver_id INTEGER,
      amount INTEGER NOT NULL,
      type TEXT NOT NULL,
      provider TEXT,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'ADMIN',
      status TEXT NOT NULL DEFAULT 'active',
      active INTEGER NOT NULL DEFAULT 1,
      verified INTEGER NOT NULL DEFAULT 1,
      last_login_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      admin_id INTEGER,
      admin_email TEXT,
      target_type TEXT,
      target_id TEXT,
      metadata TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(admin_id) REFERENCES admins(id)
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      severity TEXT DEFAULT 'info',
      status TEXT DEFAULT 'unread',
      related_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS system_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      key TEXT NOT NULL UNIQUE,
      value TEXT,
      updated_by INTEGER,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(updated_by) REFERENCES admins(id)
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    )
  `)

  // Migration: ensure users table has needed columns (for older DBs)
  try {
    const cols = await all("PRAGMA table_info('users')")
    const hasColumn = (name) => cols.some((c) => c.name === name)

    // Add missing columns with safe defaults
    if (!hasColumn('role')) {
      await run(`ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'`)
    }
    if (!hasColumn('account_status')) {
      await run(`ALTER TABLE users ADD COLUMN account_status TEXT DEFAULT 'active'`)
    }
    if (!hasColumn('wallet_status')) {
      await run(`ALTER TABLE users ADD COLUMN wallet_status TEXT DEFAULT 'active'`)
    }
    if (!hasColumn('created_at')) {
      await run(`ALTER TABLE users ADD COLUMN created_at TEXT`)
    }
    if (!hasColumn('last_login_at')) {
      await run(`ALTER TABLE users ADD COLUMN last_login_at TEXT`)
    }
    if (!hasColumn('refresh_token')) {
      await run(`ALTER TABLE users ADD COLUMN refresh_token TEXT`)
    }
    if (!hasColumn('refresh_token_version')) {
      await run(`ALTER TABLE users ADD COLUMN refresh_token_version INTEGER DEFAULT 0`)
    }

    // If email or phone columns are NOT NULL, recreate table to allow NULLs
    const emailCol = cols.find((c) => c.name === 'email')
    const phoneCol = cols.find((c) => c.name === 'phone')
    const needsRecreate = (emailCol && emailCol.notnull === 1) || (phoneCol && phoneCol.notnull === 1)

    if (needsRecreate) {
      await run('BEGIN TRANSACTION')
      await run(`
        CREATE TABLE IF NOT EXISTS users_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          full_name TEXT NOT NULL,
          email TEXT UNIQUE,
          phone TEXT UNIQUE,
          password_hash TEXT NOT NULL,
          balance INTEGER NOT NULL DEFAULT 0,
          currency TEXT NOT NULL DEFAULT 'TZS',
          role TEXT DEFAULT 'user',
          account_status TEXT DEFAULT 'active',
          wallet_status TEXT DEFAULT 'active',
          created_at TEXT,
          last_login_at TEXT
        )
      `)

      // copy existing data, convert empty strings to NULL
      await run(`
        INSERT INTO users_new (id, full_name, email, phone, password_hash, balance, currency, role, account_status, wallet_status, created_at, last_login_at)
        SELECT id, full_name, NULLIF(email, ''), NULLIF(phone, ''), password_hash, balance, currency, role, account_status, wallet_status, created_at, last_login_at FROM users
      `)

      await run('DROP TABLE users')
      await run('ALTER TABLE users_new RENAME TO users')
      await run('COMMIT')
    }
  } catch (e) {
    // ignore migration errors but log
    console.warn('Users table migration failed:', e && e.message)
    try {
      await run('ROLLBACK')
    } catch (rollbackError) {
      // ignore
    }
  }

  // Migration: ensure transactions table has needed columns (for older DBs)
  try {
    const tcols = await all("PRAGMA table_info('transactions')")
    const tcolNames = tcols.map((c) => c.name)

    if (!tcolNames.includes('tx_ref')) {
      await run(`ALTER TABLE transactions ADD COLUMN tx_ref TEXT`)
    }
    if (!tcolNames.includes('type')) {
      await run(`ALTER TABLE transactions ADD COLUMN type TEXT`)
    }
    if (!tcolNames.includes('provider')) {
      await run(`ALTER TABLE transactions ADD COLUMN provider TEXT`)
    }
    if (!tcolNames.includes('note')) {
      await run(`ALTER TABLE transactions ADD COLUMN note TEXT`)
    }
    if (!tcolNames.includes('status')) {
      await run(`ALTER TABLE transactions ADD COLUMN status TEXT DEFAULT 'pending'`)
    }
    if (!tcolNames.includes('created_at')) {
      await run(`ALTER TABLE transactions ADD COLUMN created_at TEXT`)
    }
  } catch (e) {
    console.warn('Transactions table migration failed:', e && e.message)
  }

  return db
}
