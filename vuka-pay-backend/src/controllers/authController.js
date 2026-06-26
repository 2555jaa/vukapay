import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../models/index.js';
import 'dotenv/config';

const { User } = db;
const JWT_SECRET = process.env.JWT_SECRET;
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET;
const SALT_ROUNDS = 10; // Number of salt rounds for bcrypt hashing

const signAccessToken = (user) =>
  jwt.sign({ userId: user.id, email: user.email, role: user.role }, JWT_SECRET, {
    expiresIn: '15m',
  });

const signRefreshToken = (user) =>
  jwt.sign({ userId: user.id }, REFRESH_TOKEN_SECRET, { expiresIn: '7d' });

// @route   POST /api/auth/register
// @desc    Register a new user
// @access  Public
export const register = async (req, res) => {
  const { fullName, email, phone, password } = req.body;

  try {
    // Input validation is handled by Zod middleware, but we can double-check
    if (!fullName || (!email && !phone) || !password) {
      return res.status(400).json({ message: 'Missing required fields.' });
    }

    // 1. Check if user already exists
    const whereClause = [];
    if (email) whereClause.push({ email: email.toLowerCase() });
    if (phone) whereClause.push({ phone });

    const existingUser = await User.findOne({ where: { or: whereClause } });

    if (existingUser) {
      const conflictField = existingUser.email === email?.toLowerCase() ? 'email' : 'phone';
      return res.status(409).json({ message: `User with this ${conflictField} already exists.` });
    }

    // 2. Hash the password
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // 3. Create new user
    const newUser = await User.create({
      fullName,
      email: email?.toLowerCase(),
      phone,
      passwordHash,
      balance: 0, // Set initial balance
    });

    // 4. Generate tokens
    const accessToken = signAccessToken(newUser);
    const refreshToken = signRefreshToken(newUser);

    // In a real app, you'd set the refresh token in an HTTP-only cookie
    // res.cookie('refreshToken', refreshToken, { httpOnly: true, secure: true, sameSite: 'strict' });

    res.status(201).json({
      message: 'User registered successfully',
      accessToken,
      refreshToken, // For simplicity, returning here. Use cookies in production.
      user: {
        id: newUser.id,
        fullName: newUser.fullName,
        email: newUser.email,
        phone: newUser.phone,
      },
    });
  } catch (err) {
    console.error('Error registering user:', err);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// @route   POST /api/auth/login
// @desc    Authenticate user & get token
// @access  Public
export const login = async (req, res) => {
  const { emailOrPhone, password } = req.body;

  try {
    if (!emailOrPhone || !password) {
      return res.status(400).json({ message: 'Email/phone and password are required.' });
    }

    // 1. Find user by email or phone
    const user = await User.findOne({
      where: {
        [Op.or]: [
          { email: emailOrPhone.toLowerCase() },
          { phone: emailOrPhone }
        ],
      },
    });

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // 2. Compare provided password with stored hash
    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // 3. Update last login timestamp
    user.lastLoginAt = new Date();
    await user.save();

    // 4. Generate tokens
    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);

    res.json({
      message: 'Login successful',
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
      },
    });
  } catch (err) {
    console.error('Error logging in user:', err);
    res.status(500).json({ message: 'Server error during login' });
  }
};

// Note: The functions `getCurrentUser` and `resetPassword` were also present.
// They should be moved to `userController.js` and a new `passwordController.js` respectively,
// and refactored similarly to use Sequelize models.
// For brevity, I have omitted them here but they follow the same pattern.