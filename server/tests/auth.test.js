import { jest } from '@jest/globals';
import request from 'supertest';
import bcrypt from 'bcryptjs';

jest.unstable_mockModule('../config/db.js', () => ({
  get: jest.fn(),
  all: jest.fn(),
  run: jest.fn(),
  withTransaction: jest.fn(),
  connectDB: jest.fn(),
  initDb: jest.fn(),
  pool: { end: jest.fn() },
}));

const db = await import('../config/db.js');
const { app } = await import('../src/app.js');

describe('POST /api/auth/login', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_REFRESH_SECRET = 'test-refresh-secret';
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should successfully log in a user and set cookies', async () => {
    const fakePassword = 'securepassword123';
    const fakeHash = await bcrypt.hash(fakePassword, 1); // low cost for fast test
    
    db.get.mockResolvedValueOnce({
      id: 1,
      email: 'test@example.com',
      password_hash: fakeHash,
      role: 'user',
      account_status: 'active'
    });

    const response = await request(app)
      .post('/api/auth/login')
      .send({
        emailOrPhone: 'test@example.com',
        password: fakePassword,
      });

    expect(response.status).toBe(200);
    expect(response.body.user).toHaveProperty('email', 'test@example.com');
    // Expect Set-Cookie headers for access_token and refresh_token
    expect(response.headers['set-cookie']).toBeDefined();
    expect(response.headers['set-cookie'].some(cookie => cookie.includes('access_token'))).toBe(true);
  });
});
