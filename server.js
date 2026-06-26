import express from 'express';
import cors from 'cors';
import 'dotenv/config'; // Load environment variables from .env file
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';

// Import PostgreSQL database connection
import { sequelize, connectDB } from './db.js';

// Import routes
import adminRoutes from './vuka-pay-backend/routes/admin.js';
import authRoutes from './vuka-pay-backend/routes/auth.js'; // Assuming this file exists
import paymentRoutes from './vuka-pay-backend/routes/payments.js';
import transactionRoutes from './vuka-pay-backend/routes/transactions.js';
import userRoutes from './vuka-pay-backend/routes/user.js'; // Assuming this file exists
import withdrawRoutes from './vuka-pay-backend/routes/withdraw.js'; // Assuming this file exists

// Resolve __dirname for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000; // Get port from .env or default to 5000
const isProduction = process.env.NODE_ENV === 'production';

const allowedOrigins = (
    process.env.CORS_ORIGIN || 
    'http://localhost:5173,http://localhost:4173' // Added Vite preview port
);

// Middleware
app.use(cors({
    origin: allowedOrigins.split(','),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token', 'X-Auth-Token', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['x-auth-token', 'X-Auth-Token']
}));

app.use(helmet()); // Set security-related HTTP headers
app.use(express.json()); // Enable parsing of JSON request bodies

// Rate limiting to prevent brute-force attacks
const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	max: 100, // Limit each IP to 100 requests per windowMs
	standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});
app.use('/api', limiter); // Apply to all API routes

// Serve static files from the React app build directory
app.use(express.static(path.join(__dirname, 'dist')));

// Basic route for testing server status
app.get('/', (req, res) => {
    res.json({ message: 'Welcome to Vuka Pay API!' });
});

// Health check endpoint for Render
app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'UP' });
});

// Use API routes
app.use('/api/auth', authRoutes); // Authentication routes (register, login)
app.use('/api/admin', adminRoutes); // Admin API routes
app.use('/api/payments', paymentRoutes); // Real payment integrations
app.use('/api/transactions', transactionRoutes); // Transaction routes (e.g., send money)
app.use('/api/user', userRoutes); // User-specific routes (e.g., get balance)
app.use('/api/withdraw', withdrawRoutes);

// Generic Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).send('Something broke!');
});

// SPA fallback: serve index.html for any request that doesn't match an API route or a static file
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

// Function to start the server and initialize the database
const startServer = async () => {
    try {
        await connectDB(); // Connect to PostgreSQL
        // In production, prefer migrations over sync({ alter: true })
        await sequelize.sync({ alter: !isProduction });
        const server = app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });

        // Graceful shutdown
        const shutdown = (signal) => {
            console.log(`${signal} received. Shutting down gracefully.`);
            server.close(async () => {
                console.log('HTTP server closed.');
                await sequelize.close();
                console.log('PostgreSQL connection closed.');
                process.exit(0);
            });
        };

        process.on('SIGTERM', () => shutdown('SIGTERM'));
        process.on('SIGINT', () => shutdown('SIGINT'));

    } catch (error) {
        console.error('Failed to start server:', error?.message || error);
        console.error(error?.stack || '(no stack)');
        process.exit(1); // Exit process if server fails to start
    }
};

// Execute the server start function
startServer();
