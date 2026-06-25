import path from 'path';
import { fileURLToPath } from 'url';
import sqlite3 from 'sqlite3';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const databaseName = process.env.DATABASE_PATH || process.env.DATABASE_FILE || 'vukapay.sqlite';
const dbPath = path.isAbsolute(databaseName)
  ? databaseName
  : path.join(__dirname, databaseName);

sqlite3.verbose();

// Connect to the SQLite database
// If the file doesn't exist, it will be created.
export const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err.message);
  } else {
    console.log('Connected to the SQLite database.');
  }
});

// Promisify db.run for async/await usage
export const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function runCallback(error) {
      if (error) {
        reject(error);
        return;
      }
      // for INSERT, this.lastID is the id of the new row.
      // for UPDATE/DELETE, this.changes is the number of rows affected.
      resolve(this);
    });
  });
};
/** @deprecated use run instead */
export const dbRun = run;

// Promisify db.get for async/await usage (single row)
export const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(row);
    });
  });
};
/** @deprecated use get instead */
export const dbGet = get;

// Promisify db.all for async/await usage (multiple rows)
export const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows);
    });
  });
};
/** @deprecated use all instead */
export const dbAll = all;

const columnExists = async (table, column) => {
  try {
    const columns = await all(`PRAGMA table_info(${table})`);
    return columns.some((entry) => entry.name === column);
  } catch {
    return false;
  }
};

const addColumnIfMissing = async (table, column, definition) => {
  if (!(await columnExists(table, column))) {
    try {
      await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    } catch (e) {
      // Ignore errors if column already exists, which can happen in race conditions.
      if (!e.message.includes('duplicate column name')) {
        throw e;
      }
    }
  }
};

const tableSql = async (table) => {
  try {
    const row = await get(
      "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?",
      [table],
    );
    return row?.sql || '';
  } catch {
    return '';
  }
};

const ensureAdminsSchema = async () => {
  await run(`
    CREATE TABLE IF NOT EXISTS admins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'ADMIN' CHECK(role IN ('ADMIN', 'SUPER_ADMIN')),
        status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'disabled')),
        active INTEGER NOT NULL DEFAULT 1,
        verified INTEGER NOT NULL DEFAULT 1,
        last_login_at TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const sql = await tableSql('admins');
  const usesLegacyLowercaseRoleCheck = sql.includes("'admin'") || sql.includes("'super_admin'");

  if (usesLegacyLowercaseRoleCheck) {
    await run('BEGIN');
    try {
      await run(`
        CREATE TABLE admins_next (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'ADMIN' CHECK(role IN ('ADMIN', 'SUPER_ADMIN')),
            status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'disabled')),
            active INTEGER NOT NULL DEFAULT 1,
            verified INTEGER NOT NULL DEFAULT 1,
            last_login_at TEXT,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            updated_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await run(`
        INSERT INTO admins_next (
            id, name, email, password_hash, role, status, active, verified,
            last_login_at, created_at, updated_at
        )
        SELECT
            id,
            name,
            LOWER(email),
            password_hash,
            UPPER(role),
            COALESCE(status, 'active'),
            CASE WHEN COALESCE(status, 'active') = 'active' THEN 1 ELSE 0 END,
            1,
            last_login_at,
            created_at,
            updated_at
        FROM admins
      `);
      await run('DROP TABLE admins');
      await run('ALTER TABLE admins_next RENAME TO admins');
      await run('COMMIT TRANSACTION');
    } catch (error) {
      await run('ROLLBACK');
      throw error;
    }
  } else {
    await addColumnIfMissing('admins', 'status', "TEXT NOT NULL DEFAULT 'active'");
    await addColumnIfMissing('admins', 'active', 'INTEGER NOT NULL DEFAULT 1');
    await addColumnIfMissing('admins', 'verified', 'INTEGER NOT NULL DEFAULT 1');
    await run("UPDATE admins SET role = UPPER(role) WHERE role IN ('admin', 'super_admin')");
    await run("UPDATE admins SET active = CASE WHEN status = 'active' THEN 1 ELSE 0 END WHERE active IS NULL");
    await run('UPDATE admins SET verified = 1 WHERE verified IS NULL');
  }
};

// Function to initialize tables
export const initDb = async () => {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE,
        phone TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        balance INTEGER NOT NULL DEFAULT 0
    )
  `);
  await addColumnIfMissing('users', 'currency', "TEXT NOT NULL DEFAULT 'TZS'");
  await addColumnIfMissing('users', 'role', "TEXT DEFAULT 'user'");
  await addColumnIfMissing('users', 'account_status', "TEXT DEFAULT 'active'");
  await addColumnIfMissing('users', 'wallet_status', "TEXT DEFAULT 'active'");
  await addColumnIfMissing('users', 'last_login_at', 'TEXT');
  await addColumnIfMissing('users', 'created_at', 'TEXT DEFAULT CURRENT_TIMESTAMP');

  await run(`
    CREATE TABLE IF NOT EXISTS transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        tx_ref TEXT UNIQUE,
        sender_id INTEGER,
        receiver_id INTEGER,
        amount INTEGER NOT NULL,
        type TEXT,
        provider TEXT,
        note TEXT,
        status TEXT DEFAULT 'pending',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (sender_id) REFERENCES users(id),
        FOREIGN KEY (receiver_id) REFERENCES users(id)
    )
  `);
  await addColumnIfMissing('transactions', 'tx_ref', 'TEXT UNIQUE');
  await addColumnIfMissing('transactions', 'type', 'TEXT');
  await addColumnIfMissing('transactions', 'provider', 'TEXT');

  await ensureAdminsSchema();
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
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (admin_id) REFERENCES admins(id)
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS admin_notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        title TEXT NOT NULL,
        message TEXT,
        severity TEXT DEFAULT 'info',
        status TEXT DEFAULT 'unread',
        related_id TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS system_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT NOT NULL UNIQUE,
        value TEXT,
        updated_by INTEGER,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (updated_by) REFERENCES admins(id)
    )
  `);
  const defaults = [
    ['app_name', 'Vuka Pay'],
    ['support_email', 'support@vukapay.local'],
    ['support_phone', '+255000000000'],
    ['daily_transfer_limit', '5000000'],
    ['single_transfer_limit', '1000000'],
    ['maintenance_mode', 'false'],
    ['api_webhook_url', ''],
    ['api_key_label', 'primary'],
  ];

  for (const [key, value] of defaults) {
    await run(
      'INSERT INTO system_settings (key, value) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM system_settings WHERE key = ?)',
      [key, value, key],
    );
  }
  console.log('Database tables checked/created.');
};
