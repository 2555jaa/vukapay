import { pool } from '../vuka-pay-backend/src/database.js';

const clearTables = async () => {
  const client = await pool.connect();
  try {
    // Order matters due to foreign key constraints
    await client.query('TRUNCATE TABLE audit_logs, transactions, users, admins, system_settings, admin_notifications RESTART IDENTITY CASCADE');
  } finally {
    client.release();
  }
};

// Clear all data before each test file runs
beforeAll(async () => {
  await clearTables();
});

afterAll(async () => {
  await pool.end();
});