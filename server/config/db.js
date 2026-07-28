/**
 * server/config/db.js
 * Single source of truth for all MySQL database access.
 *
 * Exports:
 *   pool          — mysql2 connection pool (for direct use if needed)
 *   query(sql, params)             — returns array of rows
 *   run(sql, params)               — returns result object (insertId, affectedRows, …)
 *   get(sql, params)               — returns first row or null
 *   all(sql, params)               — alias for query
 *   withTransaction(fn)            — runs fn(tx) inside a transaction
 *   initDb()                       — creates all tables if they don't exist
 */
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env from the server root (one level up from config/)
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

// ---------------------------------------------------------------------------
// Connection pool — prefers individual DB_* vars; falls back to DATABASE_URL
// ---------------------------------------------------------------------------
const cleanEnv = (name, fallback = '') =>
  (process.env[name] ?? fallback).trim().replace(/^"(.*)"$/, '$1');

const buildPool = () => {
  const host     = cleanEnv('DB_HOST', 'localhost');
  const user     = cleanEnv('DB_USER', 'root');
  const password = cleanEnv('DB_PASSWORD', '');
  const database = cleanEnv('DB_NAME', 'vuka_pay');
  const port     = Number(cleanEnv('DB_PORT', '3306'));

  return mysql.createPool({ host, port, user, password, database,
    waitForConnections: true, connectionLimit: 10, queueLimit: 0 });
};

export const pool = buildPool();

// ---------------------------------------------------------------------------
// Query helpers
// ---------------------------------------------------------------------------
export const query = async (sql, params = []) => {
  const [rows] = await pool.query(sql, params);
  return rows;
};

export const run = async (sql, params = []) => {
  const [result] = await pool.query(sql, params);
  return result;
};

export const get = async (sql, params = []) => {
  const rows = await query(sql, params);
  return rows[0] ?? null;
};

export const all = async (sql, params = []) => query(sql, params);

// ---------------------------------------------------------------------------
// Transaction helper
// ---------------------------------------------------------------------------
export const withTransaction = async (fn) => {
  const connection = await pool.getConnection();
  const tx = {
    run:   async (sql, params = []) => { const [r] = await connection.query(sql, params); return r; },
    get:   async (sql, params = []) => { const [rows] = await connection.query(sql, params); return rows[0] ?? null; },
    all:   async (sql, params = []) => { const [rows] = await connection.query(sql, params); return rows; },
    query: async (sql, params = []) => { const [rows] = await connection.query(sql, params); return rows; },
  };
  try {
    await connection.beginTransaction();
    const result = await fn(tx);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
};

// ---------------------------------------------------------------------------
// Schema initialisation — pure MySQL DDL
// ---------------------------------------------------------------------------
export const initDb = async () => {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id                    INT AUTO_INCREMENT PRIMARY KEY,
      full_name             VARCHAR(255) NOT NULL,
      email                 VARCHAR(255) UNIQUE,
      phone                 VARCHAR(255) UNIQUE,
      password_hash         VARCHAR(255) NOT NULL,
      balance               BIGINT NOT NULL DEFAULT 0,
      currency              VARCHAR(10) NOT NULL DEFAULT 'TZS',
      role                  VARCHAR(50) DEFAULT 'user',
      account_status        VARCHAR(50) DEFAULT 'active',
      wallet_status         VARCHAR(50) DEFAULT 'active',
      created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_login_at         TIMESTAMP NULL DEFAULT NULL,
      failed_login_attempts INT DEFAULT 0,
      lockout_until         TIMESTAMP NULL DEFAULT NULL
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      tx_ref      VARCHAR(255) UNIQUE,
      sender_id   INT,
      receiver_id INT,
      amount      BIGINT NOT NULL,
      fee         BIGINT NOT NULL DEFAULT 0,
      type        VARCHAR(50) NOT NULL DEFAULT 'transfer',
      provider    VARCHAR(100),
      note        TEXT,
      status      VARCHAR(50) NOT NULL DEFAULT 'pending',
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE SET NULL,
      CONSTRAINT fk_receiver FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_transactions_sender_receiver (sender_id, receiver_id, created_at DESC),
      INDEX idx_transactions_status_created (status, created_at DESC)
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS admins (
      id            INT AUTO_INCREMENT PRIMARY KEY,
      name          VARCHAR(255) NOT NULL,
      email         VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role          VARCHAR(50) NOT NULL DEFAULT 'ADMIN',
      status        VARCHAR(50) NOT NULL DEFAULT 'active',
      active        TINYINT(1) NOT NULL DEFAULT 1,
      verified      TINYINT(1) NOT NULL DEFAULT 1,
      last_login_at TIMESTAMP NULL DEFAULT NULL,
      created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id          INT AUTO_INCREMENT PRIMARY KEY,
      action      VARCHAR(255) NOT NULL,
      admin_id    INT,
      admin_email VARCHAR(255),
      target_type VARCHAR(100),
      target_id   VARCHAR(100),
      metadata    TEXT,
      ip_address  VARCHAR(45),
      created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (admin_id) REFERENCES admins(id)
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      type       VARCHAR(50) NOT NULL,
      title      VARCHAR(255) NOT NULL,
      message    TEXT,
      severity   VARCHAR(50) DEFAULT 'info',
      status     VARCHAR(50) DEFAULT 'unread',
      related_id VARCHAR(100),
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS system_settings (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      \`key\`    VARCHAR(255) NOT NULL UNIQUE,
      value      TEXT,
      updated_by INT,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      FOREIGN KEY (updated_by) REFERENCES admins(id)
    );
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id         INT AUTO_INCREMENT PRIMARY KEY,
      user_id    INT NOT NULL,
      token      VARCHAR(255) NOT NULL UNIQUE,
      expires_at TIMESTAMP NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
};

// ---------------------------------------------------------------------------
// Convenience startup helper (used by app.js / server.js)
// ---------------------------------------------------------------------------
export const connectDB = async () => {
  const connection = await pool.getConnection();
  connection.release();
  console.log('MySQL connected successfully.');
};
