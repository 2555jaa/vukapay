import supertest from 'supertest';
import { app } from './server.js'; // Assuming your Express app is exported from server.js
import { run } from './database.js';

const request = supertest(app);

describe('Auth API Endpoints', () => {
  // Clean up the users table before and after tests
  beforeEach(async () => {
    await run('DELETE FROM users');
  });

  afterAll(async () => {
    await run('DELETE FROM users');
  });

  describe('POST /api/auth/register', () => {
    const newUser = {
      full_name: 'Test User',
      email: 'test@example.com',
      phone: '1234567890',
      password: 'password123',
    };

    it('should register a new user successfully', async () => {
      const res = await request.post('/api/auth/register').send(newUser);

      expect(res.statusCode).toEqual(201);
      expect(res.body.message).toBe('Account created successfully.');
      expect(res.body.user).toBeDefined();
      expect(res.body.user.full_name).toBe(newUser.full_name);
      expect(res.body.user.email).toBe(newUser.email);
    });

    it('should fail to register a user with a duplicate email', async () => {
      // First, create the user
      await request.post('/api/auth/register').send(newUser);

      // Then, attempt to create the same user again
      const res = await request.post('/api/auth/register').send(newUser);

      expect(res.statusCode).toEqual(409);
      expect(res.body.message).toBe('User already exists.');
    });

    it('should fail if required fields are missing', async () => {
      const res = await request.post('/api/auth/register').send({
        email: 'test-incomplete@example.com',
        password: 'password123',
      });

      expect(res.statusCode).toEqual(400);
      expect(res.body.message).toBe('Full name is required.');
    });
  });
});