import { jest } from '@jest/globals';
import request from 'supertest';
import jwt from 'jsonwebtoken';

// 1. Mock DB
jest.unstable_mockModule('../config/db.js', () => ({
  get: jest.fn(),
  all: jest.fn(),
  run: jest.fn(),
  withTransaction: jest.fn(async (cb) => {
    const tx = {
      get: jest.fn(),
      run: jest.fn(),
    };
    return cb(tx);
  }),
  connectDB: jest.fn(),
  initDb: jest.fn(),
  pool: { end: jest.fn() },
}));

// 2. Mock Redis
jest.unstable_mockModule('../config/redis.js', () => ({
  redisClient: {
    get: jest.fn().mockResolvedValue(null),
    set: jest.fn().mockResolvedValue('OK'),
  },
  connectRedis: jest.fn(),
  isRedisConnected: true,
}));

// 3. Mock Axios
jest.unstable_mockModule('axios', () => ({
  default: {
    post: jest.fn().mockResolvedValue({
      data: {
        status: 'success',
        message: 'Transfer queued',
        data: { id: 12345 }
      }
    })
  }
}));

const db = await import('../config/db.js');
const { app } = await import('../src/app.js');

describe('POST /api/withdraw/withdraw', () => {
  let token;
  const JWT_SECRET = 'test-secret';

  beforeAll(() => {
    process.env.JWT_SECRET = JWT_SECRET;
    token = jwt.sign({ id: 1, email: 'user@test.com' }, JWT_SECRET);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should successfully submit a withdrawal request', async () => {
    // Mock the external Flutterwave API using global fetch
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        status: 'success',
        message: 'Transfer queued',
        data: { id: 12345 }
      })
    });

    db.withTransaction.mockImplementationOnce(async (cb) => {
      const tx = {
        // First get: Lock sender row
        get: jest.fn()
          .mockResolvedValueOnce({ id: 1, balance: 100000, account_status: 'active', wallet_status: 'active' }),
        // First run: Deduct balance
        // Second run: Insert transaction
        run: jest.fn().mockResolvedValue({ insertId: 999 }),
      };
      return cb(tx);
    });

    const response = await request(app)
      .post('/api/withdraw/withdraw')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'withdraw-uuid-123')
      .send({
        amount: 500, // 500.00
        account_bank: '044',
        account_number: '0690000032',
        phone: '1234567890',
        narration: 'Test withdrawal'
      });
      
    if (response.status !== 200) {
      console.log(response.body);
    }

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('message', 'Withdrawal initiated. You will receive confirmation shortly.');
    expect(db.withTransaction).toHaveBeenCalled();
  });
});
