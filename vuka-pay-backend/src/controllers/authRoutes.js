const express = require('express');
const router = express.Router();
const {
    register,
    requestPasswordReset,
    verifyOtp,
    resetPassword
    // Assuming a login controller exists
    // login 
} = require('../controllers/authController');

// Note: You would also have your login route defined here.
// router.post('/login', login);

// @route   POST api/auth/register
// @desc    Register user
// @access  Public
router.post('/register', register);

// @route   POST api/auth/request-password-reset
// @desc    Request a password reset OTP
// @access  Public
router.post('/request-password-reset', requestPasswordReset);

// @route   POST api/auth/verify-otp
// @desc    Verify password reset OTP
// @access  Public
router.post('/verify-otp', verifyOtp);

// @route   POST api/auth/reset-password
// @desc    Reset password with a valid OTP
// @access  Public
router.post('/reset-password', resetPassword);

module.exports = router;