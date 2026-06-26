import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;

function getEnv(name, fallback) {
  return process.env[name] ?? fallback;
}

const pool = new Pool({
  connectionString: (function () {
    const raw = getEnv('DATABASE_URL');
    if (!raw) return undefined;

    const cleaned = String(raw).trim().replace(/^"(.*)"$/, '$1');
    // If the connection string is still a placeholder, don't use it.
    if (/\b(host|port|database_name)\b/i.test(cleaned)) return undefined;

    return cleaned;
  })(),



  host: getEnv('PGHOST'),
  port: Number(getEnv('PGPORT', 5432)),
  user: getEnv('PGUSER'),
  password: getEnv('PGPASSWORD') ? String(getEnv('PGPASSWORD')) : undefined,
  database: getEnv('PGDATABASE'),
  ssl: process.env.PGSSLMODE === 'require' || process.env.RENDER ? { rejectUnauthorized: false } : undefined,
});



export const query = async (sql, params = []) => {
  const result = await pool.query(sql, params);
  return result.rows;
};

export const run = async (sql, params = []) => {
  const result = await pool.query(sql, params);
  return result; // pg result
};

export const get = async (sql, params = []) => {
  const rows = await query(sql, params);
  return rows[0] ?? null;
};

export const all = async (sql, params = []) => query(sql, params);

export const withTransaction = async (fn) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn({
      run: (sql, params) => client.query(sql, params),
      get: async (sql, params) => {
        const r = await client.query(sql, params);
        return r.rows[0] ?? null;
      },
      all: async (sql, params) => {
        const r = await client.query(sql, params);
        return r.rows;
      },
      query: (sql, params) => client.query(sql, params),
    });
    await client.query('COMMIT');
    return result;
  } catch (e) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore
    }
    throw e;
  } finally {
    client.release();
  }
};

export const initDb = async () => {
  // Create tables for the backend’s raw-SQL layer.
  // Uses standard Postgres types and constraints.
  await run('CREATE EXTENSION IF NOT EXISTS pgcrypto');

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE,
      phone TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      balance BIGINT NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'TZS',
      role TEXT DEFAULT 'user',
      account_status TEXT DEFAULT 'active',
      wallet_status TEXT DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_login_at TIMESTAMPTZ,
      failed_login_attempts INTEGER DEFAULT 0,
      lockout_until TIMESTAMPTZ
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      tx_ref TEXT UNIQUE,
      sender_id INTEGER,
      receiver_id INTEGER,
      amount BIGINT NOT NULL,
      type TEXT NOT NULL,
      provider TEXT,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS admins (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'ADMIN',
      status TEXT NOT NULL DEFAULT 'active',
      active INTEGER NOT NULL DEFAULT 1,
      verified INTEGER NOT NULL DEFAULT 1,
      last_login_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      action TEXT NOT NULL,
      admin_id INTEGER,
      admin_email TEXT,
      target_type TEXT,
      target_id TEXT,
      metadata TEXT,
      ip_address TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(admin_id) REFERENCES admins(id)
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id SERIAL PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT,
      severity TEXT DEFAULT 'info',
      status TEXT DEFAULT 'unread',
      related_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS system_settings (
      id SERIAL PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      value TEXT,
      updated_by INTEGER,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(updated_by) REFERENCES admins(id)
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
};

