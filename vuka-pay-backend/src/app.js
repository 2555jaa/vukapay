import { fileURLToPath } from 'url';
import { dirname } from 'path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { initDb } from '../database.js';



import { generalLimiter } from './middleware/security.js';

// Import routes
import authRoutes from '../routes/auth.js';
import userRoutes from '../routes/user.js';
import transactionRoutes from '../routes/transactions.js';
import paymentRoutes from '../routes/payments.js';
import adminRoutes from '../routes/admin.js';
import withdrawRoutes from '../routes/withdraw.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();

// --- Core Middleware ---
app.use(helmet()); // Set security-related HTTP headers
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json()); // Enable parsing of JSON request bodies
app.use(generalLimiter); // Apply general rate limiting to all requests

// --- API Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/withdraw', withdrawRoutes);

// --- Static Assets & SPA Fallback ---
// Serve static files from the React app build directory
app.use(express.static(path.join(__dirname, '../../dist')));

// The "catchall" handler: for any request that doesn't match one above,
// send back React's index.html file.
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api/')) {
    res.sendFile(path.join(__dirname, '../../dist/index.html'));
  }
});

// --- Generic Error Handler ---
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).send('Something broke!');
});

export const startServer = async () => {
    const PORT = process.env.PORT || 5000;

    if (!process.env.JWT_SECRET) {
        throw new Error('Missing required environment variable: JWT_SECRET');
    }
    if (!process.env.JWT_REFRESH_SECRET) {
        throw new Error('Missing required environment variable: JWT_REFRESH_SECRET');
    }

    await initDb(); // Initialize database tables
    return new Promise((resolve) => {
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
            resolve(app);
        });
    });
};