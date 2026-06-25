import express from 'express';
import authMiddleware from './authMiddleware.js';
import { getUserBalance, getUserProfile } from './userController.js';

const router = express.Router();

// Route to get the logged-in user's balance (protected)
router.get('/balance', authMiddleware, getUserBalance);

// Route to get the logged-in user's profile and recent activity
router.get('/profile', authMiddleware, getUserProfile);

export default router;