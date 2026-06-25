import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { dbRun, dbGet } from './database.js';
import 'dotenv/config';

const JWT_SECRET = process.env.JWT_SECRET;
const SALT_ROUNDS = 10; // Number of salt rounds for bcrypt hashing

const normalizeContact = (value) => String(value || '').trim().toLowerCase();
const normalizePhone = (value) => String(value || '').trim().toLowerCase().replace(/[\s-]/g, '');
const signToken = (user) =>
    jwt.sign(
        {
            userId: user.id,
            email: user.email,
        },
        JWT_SECRET,
        { expiresIn: '7d' },
    );

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
export const registerUser = async (req, res) => {
    const { full_name, email, phone, password } = req.body;
    const fullName = String(full_name || '').trim();
    const normalizedEmail = normalizeContact(email);
    const normalizedPhone = normalizePhone(phone);
    const storedEmail = normalizedEmail || normalizedPhone;
    const storedPhone = normalizedPhone || normalizedEmail;

    try {
        if (!JWT_SECRET) {
            return res.status(500).json({ message: 'JWT secret is not configured' });
        }

        if (!fullName || (!storedEmail && !storedPhone) || String(password || '').length < 4) {
            return res.status(400).json({ message: 'Full name, email or phone, and password are required' });
        }

        // 1. Check if user already exists
        const existingUser = await dbGet(
            'SELECT id, email, phone FROM users WHERE email = ? OR phone = ?',
            [storedEmail, storedPhone],
        );
        if (existingUser) {
            const conflict = existingUser.email === storedEmail ? 'email' : 'phone';
            return res.status(400).json({ message: `User with this ${conflict} already exists` });
        }

        // 2. Hash the password
        const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

        // 3. Insert new user into the database
        const result = await dbRun(
            'INSERT INTO users (full_name, email, phone, password_hash, balance) VALUES (?, ?, ?, ?, ?)',
            [fullName, storedEmail, storedPhone, password_hash, 0]
        );

        const token = signToken({ id: result.id, email: storedEmail })

        res.status(201).json({
            message: 'User registered successfully',
            userId: result.id,
            token,
            user: {
                id: result.id,
                fullName,
                email: storedEmail,
                phone: storedPhone,
                balance: 0,
            },
        });

    } catch (err) {
        console.error('Error registering user:', err.message);
        res.status(500).json({ message: 'Server error during registration' });
    }
};

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
export const loginUser = async (req, res) => {
    const { email, emailOrPhone, phone, password } = req.body;
    const identifier = normalizeContact(emailOrPhone || email || phone);
    const normalizedPhone = normalizePhone(emailOrPhone || email || phone);

    try {
        if (!JWT_SECRET) {
            return res.status(500).json({ message: 'JWT secret is not configured' });
        }

        if (!identifier || !password) {
            return res.status(400).json({ message: 'Email or phone and password are required' });
        }

        // 1. Check if user exists
        const user = await dbGet(
            'SELECT * FROM users WHERE LOWER(email) = ? OR REPLACE(REPLACE(LOWER(phone), " ", ""), "-", "") = ?',
            [identifier, normalizedPhone],
        );
        if (!user) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        // 2. Compare provided password with stored hash
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            return res.status(400).json({ message: 'Invalid credentials' });
        }

        const token = signToken(user);

        res.json({
            token,
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email,
                phone: user.phone,
                balance: user.balance,
            },
        });

    } catch (err) {
        console.error('Error logging in user:', err.message);
        res.status(500).json({ message: 'Server error during login' });
    }
};

export const getCurrentUser = async (req, res) => {
    try {
        const user = await dbGet(
            'SELECT id, full_name, email, phone, balance FROM users WHERE id = ?',
            [req.userId],
        );

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        res.json({
            user: {
                id: user.id,
                fullName: user.full_name,
                email: user.email,
                phone: user.phone,
                balance: user.balance,
            },
        });
    } catch (err) {
        console.error('Error fetching current user:', err.message);
        res.status(500).json({ message: 'Server error while fetching profile' });
    }
};

export const resetPassword = async (req, res) => {
    const { emailOrPhone, newPassword, newPin } = req.body;
    const identifier = normalizeContact(emailOrPhone);
    const normalizedPhone = normalizePhone(emailOrPhone);
    const nextPassword = String(newPassword || newPin || '').trim();

    try {
        if (!JWT_SECRET) {
            return res.status(500).json({ message: 'JWT secret is not configured' });
        }

        if (!identifier || nextPassword.length < 4) {
            return res.status(400).json({ message: 'Email or phone and a new PIN are required' });
        }

        const user = await dbGet(
            'SELECT id FROM users WHERE LOWER(email) = ? OR REPLACE(REPLACE(LOWER(phone), " ", ""), "-", "") = ?',
            [identifier, normalizedPhone],
        );

        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        const password_hash = await bcrypt.hash(nextPassword, SALT_ROUNDS);
        await dbRun('UPDATE users SET password_hash = ? WHERE id = ?', [password_hash, user.id]);

        res.json({ message: 'PIN reset successfully' });
    } catch (err) {
        console.error('Error resetting password:', err.message);
        res.status(500).json({ message: 'Server error during reset' });
    }
};