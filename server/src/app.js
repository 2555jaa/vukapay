import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, initDb, pool } from '../config/db.js';
import { connectRedis, redisClient } from '../config/redis.js';

import { generalLimiter } from './middleware/security.js';

// Import routes
import authRoutes        from '../routes/auth.js';
import userRoutes        from '../routes/user.js';
import transactionRoutes from '../routes/transactions.js';
import paymentRoutes     from '../routes/payments.js';
import adminRoutes       from '../routes/admin.js';
import withdrawRoutes    from '../routes/withdraw.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

export const app = express();

// --- Core Middleware ---
app.use(helmet()); // Set security-related HTTP headers

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:4173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token', 'X-Auth-Token', 'Idempotency-Key'],
    exposedHeaders: ['x-auth-token', 'X-Auth-Token'],
    // credentials: true is required so browsers send the HttpOnly auth cookie
    credentials: true,
  }),
);

app.use(express.json());

// cookie-parser must be registered BEFORE any route that reads req.cookies
app.use(cookieParser());

app.use(generalLimiter); // Apply general rate limiting to all requests
app.use(express.static(path.join(backendRoot, 'dist')));

app.get('/', (req, res) => {
  res.json({ message: 'Welcome to Vuka Pay API!' });
});

// --- API Routes ---
app.use('/api/auth',         authRoutes);
app.use('/api/user',         userRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/payments',     paymentRoutes);
app.use('/api/admin',        adminRoutes);
app.use('/api/withdraw',     withdrawRoutes);

// --- Health Check (for Render) ---
app.get('/api/health', (req, res) => {
  return res.status(200).json({ ok: true });
});

// --- SPA Fallback ---
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  return res.sendFile(path.join(backendRoot, 'dist', 'index.html'), (error) => {
    if (error) {
      return res.status(404).json({ message: 'Vuka Pay API is running.' });
    }
  });
});

import * as Sentry from '@sentry/node';

// Sentry error handler should be registered before any other error middleware
Sentry.setupExpressErrorHandler(app);

// --- Global Error Handler ---
// Must be registered LAST (after all routes) and have exactly 4 parameters.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Always log the full error server-side for observability
  console.error('[ERROR]', err.stack || err.message || err);

  if (process.env.NODE_ENV === 'production') {
    // Generic response — no stack trace, no internal message
    return res.status(500).json({ message: 'An internal server error occurred.' });
  }

  // Development: expose details to aid debugging
  return res.status(500).json({
    message: err.message || 'Something went wrong.',
    stack:   err.stack,
  });
});

export const startServer = async () => {
  const PORT = process.env.PORT || 5000;

  if (!process.env.DB_HOST) {
    throw new Error('Missing required environment variable: DB_HOST');
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('Missing required environment variable: JWT_SECRET');
  }
  if (!process.env.JWT_REFRESH_SECRET) {
    throw new Error('Missing required environment variable: JWT_REFRESH_SECRET');
  }

  await connectDB();
  await initDb();
  await connectRedis();
  console.log('Database and Redis initialized.');

  return new Promise((resolve) => {
    const server = app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      resolve(server);
    });

    const shutdown = (signal) => {
      console.log(`${signal} received. Shutting down gracefully.`);
      server.close(async () => {
        await pool.end();
        if (redisClient.isOpen) await redisClient.quit();
        process.exit(0);
      });
    };

    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT',  () => shutdown('SIGINT'));
  });
};
