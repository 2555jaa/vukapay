import express from 'express';
import cors from 'cors';
import 'dotenv/config'; // Load environment variables from .env file

// Import PostgreSQL database connection
import { sequelize, connectDB } from './db.js';

// Import routes
import authRoutes from './vuka-pay-backend/routes/auth.js';
import userRoutes from './vuka-pay-backend/routes/user.js';
import transactionRoutes from './vuka-pay-backend/routes/transactions.js';
import paymentRoutes from './vuka-pay-backend/routes/payments.js';
import adminRoutes from './vuka-pay-backend/routes/admin.js';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 5000; // Get port from .env or default to 5000

const allowedOrigins = (
    process.env.CORS_ORIGIN || 
    'http://localhost:5173'
);

// Middleware
app.use(cors({
    origin: allowedOrigins.split(','),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token', 'X-Auth-Token', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['x-auth-token', 'X-Auth-Token']
})); // Enable CORS for all route
app.use(express.json()); // Enable parsing of JSON request bodies

// Basic route for testing server status
app.get('/', (req, res) => {
    res.json({ message: 'Welcome to Vuka Pay API!' });
});

// Use API routes
app.use('/api/auth', authRoutes); // Authentication routes (register, login)
app.use('/api/user', userRoutes); // User-specific routes (e.g., get balance)
app.use('/api/transactions', transactionRoutes); // Transaction routes (e.g., send money)
app.use('/api/payments', paymentRoutes); // Real payment integrations
app.use('/api/admin', adminRoutes); // Admin API routes

// SPA fallback: serve index.html for non-API GET requests so direct navigation works
app.get('*', (req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.resolve('index.html'));
});

// Function to start the server and initialize the database
const startServer = async () => {
    try {
        await connectDB(); // Connect to PostgreSQL
        await sequelize.sync({ alter: true }); // Sync models with the database
        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    } catch (error) {
        console.error('Failed to start server:', error?.message || error);
        console.error(error?.stack || '(no stack)');
        process.exit(1); // Exit process if server fails to start
    }
};

// Execute the server start function
startServer();
