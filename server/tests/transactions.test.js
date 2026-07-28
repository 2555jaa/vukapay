import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// 1. Mock the DB before importing app
jest.unstable_mockModule('../config/db.js', () => ({
  get: jest.fn(),
  all: jest.fn(),
  run: jest.fn(),
  withTransaction: jest.fn(async (cb) => {
    const tx = {
      get: jest.fn(),
      run: jest.fn(),
      all: jest.fn(),
    };
    return cb(tx);
  }),
  connectDB: jest.fn(),
  initDb: jest.fn(),
  pool: { end: jest.fn() },
}));

jest.unstable_mockModule('../config/redis.js', () => ({
  redisClient: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
  },
  connectRedis: jest.fn(),
  isRedisConnected: true,
}));

const db = await import('../config/db.js');
const { app } = await import('../src/app.js');

describe('POST /api/transactions/send', () => {
  let token;
  const JWT_SECRET = 'test-secret';

  beforeAll(() => {
    process.env.JWT_SECRET = JWT_SECRET;
    token = jwt.sign({ id: 1, email: 'sender@test.com' }, JWT_SECRET);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should successfully send money between two users', async () => {
    // Mock the `withTransaction` callback's internal DB calls
    db.withTransaction.mockImplementationOnce(async (cb) => {
      const tx = {
        get: jest.fn()
          // 1. Receiver lookup
          .mockResolvedValueOnce({ id: 2, account_status: 'active', wallet_status: 'active' })
          // 2. Lock first row (sender ID 1)
          .mockResolvedValueOnce({ id: 1, balance: 50000, account_status: 'active', wallet_status: 'active' })
          // 3. Lock second row (receiver ID 2)
          .mockResolvedValueOnce({ id: 2, balance: 10000, account_status: 'active', wallet_status: 'active' })
          // 4. Fetch inserted transaction
          .mockResolvedValueOnce({ id: 999, status: 'completed' }),
        run: jest.fn().mockResolvedValue({ insertId: 999 }),
      };
      return cb(tx);
    });

    const response = await request(app)
      .post('/api/transactions/send')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'test-uuid-123')
      .send({
        receiver: 'receiver@test.com',
        amount: 100, // 100.00 -> 10000 cents
        note: 'Test transfer'
      });
      
    if (response.status !== 201) {
      console.log(response.body);
    }

    expect(response.status).toBe(201);
    expect(response.body).toHaveProperty('message', 'Transfer successful');
    expect(db.withTransaction).toHaveBeenCalled();
  });
});
