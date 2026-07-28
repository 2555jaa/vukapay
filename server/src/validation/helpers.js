import supertest from 'supertest';
import { app } from '../app.js';
import { run } from '../../config/db.js';

const request = supertest(app);

/**
 * Creates a user via the API.
 * @param {object} userDetails - { full_name, email, password }
 * @returns {Promise<object>} The created user object from the API response.
 */
export const createTestUser = async (userDetails) => {
  const res = await request.post('/api/auth/register').send(userDetails);
  if (res.statusCode !== 201) {
    throw new Error(`Failed to create user ${userDetails.email}: ${res.body.message}`);
  }
  return res.body.user;
};

/**
 * Creates an admin user directly in the database.
 * @param {object} adminDetails - { name, email, password, role }
 */
export const createTestAdmin = async (adminDetails) => {
    // This is a simplified version. In a real app, you'd use the API if possible
    // or a more robust seeding mechanism.
    const bcrypt = await import('bcryptjs');
    const password_hash = await bcrypt.hash(adminDetails.password, 10);
    await run('INSERT INTO admins (name, email, password_hash, role, status, active, verified) VALUES (?, ?, ?, ?, ?, TRUE, TRUE)', 
    [adminDetails.name, adminDetails.email, password_hash, adminDetails.role, 'active']);
};

/**
 * Directly funds a user's account in the database.
 * @param {number} userId
 * @param {number} amount
 */
export const fundTestUser = async (userId, amount) => {
    await run('UPDATE users SET balance = balance + ? WHERE id = ?', [amount, userId]);
};