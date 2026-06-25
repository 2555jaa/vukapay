import supertest from 'supertest';
import { app } from '../vuka-pay-backend/src/app.js';
import { createTestAdmin, createTestUser } from '../vuka-pay-backend/src/validation/helpers.js';

const request = supertest(app);

describe('Admin API End-to-End Tests', () => {
  let adminToken = '';
  let csrfToken = '';

  const superAdmin = {
    name: 'Test Super Admin',
    email: 'super@test.com',
    password: 'aVerySecurePassword123',
    role: 'SUPER_ADMIN',
  };

  beforeAll(async () => {
    // Create a super admin user for testing protected routes
    await createTestAdmin(superAdmin);
    // Log in as the admin to get tokens
    const loginRes = await request.post('/api/admin/login').send({
      email: superAdmin.email,
      password: superAdmin.password,
    });
    adminToken = loginRes.body.token;
    csrfToken = loginRes.body.csrfToken;
  });

  describe('Admin Authentication', () => {
    it('should fail to log in with wrong credentials', async () => {
      const res = await request.post('/api/admin/login').send({
        email: superAdmin.email,
        password: 'wrongpassword',
      });
      expect(res.statusCode).toEqual(401);
      expect(res.body.message).toBe('Invalid admin credentials.');
    });

    it('should log in successfully with correct credentials', async () => {
      const res = await request.post('/api/admin/login').send({
        email: superAdmin.email,
        password: superAdmin.password,
      });
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('token');
      expect(res.body).toHaveProperty('csrfToken');
    });
  });

  describe('Admin Dashboard & User Management', () => {
    it('should require a valid token for dashboard access', async () => {
      const res = await request.get('/api/admin/dashboard');
      expect(res.statusCode).toEqual(401); // Or 403 depending on middleware
    });

    it('should fetch dashboard statistics successfully', async () => {
      const res = await request
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-csrf-token', csrfToken);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('stats');
      expect(res.body.stats).toHaveProperty('totalUsers');
    });

    it('should list users', async () => {
      // First, create a user to be listed
      const user = await createTestUser({ full_name: 'Managable User', email: 'manage@test.com', password: 'password123' });
      const res = await request
        .get('/api/admin/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-csrf-token', csrfToken);

      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('users');
      expect(Array.isArray(res.body.users)).toBe(true);
      expect(res.body.users.length).toBeGreaterThan(0);
      const foundUser = res.body.users.find(u => u.id === user.id);
      expect(foundUser.email).toBe('manage@test.com');
    });

    it('should be able to delete a user', async () => {
      const userToDelete = await createTestUser({ full_name: 'Delete Me', email: 'delete@test.com', password: 'password123' });

      const res = await request
        .post(`/api/admin/users/${userToDelete.id}/delete`) // Changed to POST
        .set('Authorization', `Bearer ${adminToken}`)
        .set('x-csrf-token', csrfToken);

      expect(res.statusCode).toEqual(200);
      expect(res.body.message).toBe('User deleted successfully.');
    });
  });
});