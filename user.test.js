import supertest from 'supertest';
import { app } from '../vuka-pay-backend/src/app.js';
import { createTestUser, fundTestUser } from '../vuka-pay-backend/src/validation/helpers.js';

const request = supertest(app);

describe('User API End-to-End Tests', () => {
  let user1Token = '';
  let user2Token = '';
  let user1Id;
  let user1Email;
  let user2Id;

  const user1 = {
    full_name: 'Test User One',
    email: 'user1@test.com',
    password: 'password123',
  };

  const user2 = {
    full_name: 'Test User Two',
    email: 'user2@test.com',
    password: 'password456',
  };

  // 1. Registration
  describe('POST /api/auth/register', () => {
    beforeAll(async () => {
      const u1 = await createTestUser(user1);
      const u2 = await createTestUser(user2);
      user1Id = u1.id;
      user1Email = u1.email;
      user2Id = u2.id;
    });
    
    it('should fail to register with a duplicate email', async () => {
      const res = await request.post('/api/auth/register').send(user1);
      expect(res.statusCode).toEqual(409);
      expect(res.body.message).toBe('User already exists.');
    });
  });

  // 2. Login
  describe('POST /api/auth/login', () => {
    it('should log in user 1 and return a token', async () => {
      const res = await request.post('/api/auth/login').send({
        emailOrPhone: user1.email,
        password: user1.password,
      });
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('token');
      user1Token = res.body.token;
    });

    it('should log in user 2 and return a token', async () => {
      const res = await request.post('/api/auth/login').send({
        emailOrPhone: user2.email,
        password: user2.password,
      });
      expect(res.statusCode).toEqual(200);
      expect(res.body).toHaveProperty('token');
      user2Token = res.body.token;
    });
  });

  // 3. Wallet & Transactions
  describe('Wallet and Transfers', () => {
    it('should show user 1 has a zero balance initially', async () => {
      const res = await request.get('/api/user/balance').set('Authorization', `Bearer ${user1Token}`);
      expect(res.statusCode).toEqual(200);
      expect(res.body.balance).toBe('0.0000'); // DECIMAL type returns string
    });

    it('should successfully deposit funds into user 1 account', async () => {
      const res = await request
        .post('/api/transactions/deposit')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ amount: 500, provider: 'test', phone: '12345' });
      
      expect(res.statusCode).toEqual(200);
      expect(res.body.message).toBe('Deposit successful');
      expect(res.body.newBalance).toBe(500);
    });

    it('should fail when user 1 tries to send money with insufficient funds', async () => {
      const res = await request
        .post('/api/transactions/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ receiver_email: user2.email, amount: 1000 });
      expect(res.statusCode).toEqual(400);
      expect(res.body.message).toBe('Insufficient funds');
    });

    it('should allow a transfer after funding an account', async () => {
      const transferRes = await request
        .post('/api/transactions/send')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ receiver: user2.email, amount: 150 });

      expect(transferRes.statusCode).toEqual(201);
      expect(transferRes.body.message).toBe('Transfer successful');

      // Verify user 1's new balance
      const user1BalanceRes = await request.get('/api/user/balance').set('Authorization', `Bearer ${user1Token}`);
      expect(user1BalanceRes.body.balance).toBe(350);

      // Verify user 2's new balance
      const user2BalanceRes = await request.get('/api/user/balance').set('Authorization', `Bearer ${user2Token}`);
      expect(user2BalanceRes.body.balance).toBe(150);
    });

    it('should successfully withdraw funds from user 1 account', async () => {
      const res = await request
        .post('/api/transactions/payout')
        .set('Authorization', `Bearer ${user1Token}`)
        .send({ amount: 50, provider: 'test', phone: '12345' });
      
      expect(res.statusCode).toEqual(200);
      expect(res.body.message).toBe('Withdrawal successful');
      expect(res.body.newBalance).toBe(300);
    });

    it('should prevent a user from sending money to themselves', async () => {
        const res = await request
          .post('/api/transactions/send')
          .set('Authorization', `Bearer ${user1Token}`)
          .send({ receiver_email: user1Email, amount: 50 });
        expect(res.statusCode).toEqual(400);
        expect(res.body.message).toBe('You cannot send money to yourself.');
    });

    it('should list the transaction in the history for both users', async () => {
      const res = await request
        .get('/api/transactions')
        .set('Authorization', `Bearer ${user1Token}`);

      expect(res.statusCode).toEqual(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data[0].amount).toBe(150);
      expect(res.body.data[0].sender_id).toBe(user1Id);
      expect(res.body.data[0].receiver_id).toBe(user2Id);
    });
  });
});