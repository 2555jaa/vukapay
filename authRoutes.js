import express from 'express';
import { registerUser, loginUser, getCurrentUser, resetPassword } from './authController.js';
import authMiddleware from './authMiddleware.js';

const router = express.Router();

// Route for user registration
router.post('/register', registerUser);
// Route for user login
router.post('/login', loginUser);
// Route for PIN reset
router.post('/reset', resetPassword);

// Route for current user profile
router.get('/me', authMiddleware, getCurrentUser);

export default router;