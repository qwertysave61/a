const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

// Validation rules
const registerValidation = [
  body('phone')
    .isMobilePhone('uz-UZ')
    .withMessage('Please provide a valid Uzbek phone number'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('firstName')
    .trim()
    .isLength({ min: 2 })
    .withMessage('First name must be at least 2 characters long'),
  body('lastName')
    .trim()
    .isLength({ min: 2 })
    .withMessage('Last name must be at least 2 characters long'),
  body('email')
    .optional()
    .isEmail()
    .withMessage('Please provide a valid email address')
];

const loginValidation = [
  body('phone')
    .isMobilePhone('uz-UZ')
    .withMessage('Please provide a valid Uzbek phone number'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Register
router.post('/register', registerValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phone, password, firstName, lastName, email } = req.body;

    // Check if user already exists
    const existingUser = await db('users')
      .where({ phone })
      .first();

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User with this phone number already exists'
      });
    }

    // Hash password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const [userId] = await db('users').insert({
      phone,
      password: hashedPassword,
      first_name: firstName,
      last_name: lastName,
      email: email || null,
      is_verified: false,
      is_active: true,
      created_at: new Date(),
      updated_at: new Date()
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId, phone },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Get user data (without password)
    const user = await db('users')
      .select('id', 'phone', 'first_name', 'last_name', 'email', 'is_verified', 'created_at')
      .where({ id: userId })
      .first();

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user,
        token
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed'
    });
  }
});

// Login
router.post('/login', loginValidation, async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phone, password } = req.body;

    // Find user
    const user = await db('users')
      .where({ phone, is_active: true })
      .first();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid phone number or password'
      });
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid phone number or password'
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, phone: user.phone },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Update last login
    await db('users')
      .where({ id: user.id })
      .update({ last_login: new Date() });

    // Remove password from response
    const { password: _, ...userWithoutPassword } = user;

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: userWithoutPassword,
        token
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed'
    });
  }
});

// Refresh token
router.post('/refresh', authenticateToken, async (req, res) => {
  try {
    const { userId, phone } = req.user;

    // Generate new token
    const token = jwt.sign(
      { userId, phone },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: { token }
    });
  } catch (error) {
    console.error('Token refresh error:', error);
    res.status(500).json({
      success: false,
      message: 'Token refresh failed'
    });
  }
});

// Logout
router.post('/logout', authenticateToken, async (req, res) => {
  try {
    // In a more sophisticated setup, you might want to blacklist the token
    // For now, we'll just return success
    res.json({
      success: true,
      message: 'Logout successful'
    });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
});

// Forgot password
router.post('/forgot-password', [
  body('phone')
    .isMobilePhone('uz-UZ')
    .withMessage('Please provide a valid Uzbek phone number')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phone } = req.body;

    // Check if user exists
    const user = await db('users')
      .where({ phone, is_active: true })
      .first();

    if (!user) {
      // Don't reveal if user exists or not
      return res.json({
        success: true,
        message: 'If the phone number exists, a verification code has been sent'
      });
    }

    // Generate verification code
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    // Store verification code
    await db('password_resets').insert({
      user_id: user.id,
      phone,
      code: verificationCode,
      expires_at: expiresAt,
      created_at: new Date()
    });

    // TODO: Send SMS with verification code
    // For now, we'll just log it (remove in production)
    console.log(`Verification code for ${phone}: ${verificationCode}`);

    res.json({
      success: true,
      message: 'Verification code sent to your phone'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send verification code'
    });
  }
});

// Reset password
router.post('/reset-password', [
  body('phone')
    .isMobilePhone('uz-UZ')
    .withMessage('Please provide a valid Uzbek phone number'),
  body('code')
    .isLength({ min: 6, max: 6 })
    .withMessage('Verification code must be 6 digits'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { phone, code, newPassword } = req.body;

    // Verify code
    const resetRecord = await db('password_resets')
      .where({
        phone,
        code,
        used: false
      })
      .where('expires_at', '>', new Date())
      .first();

    if (!resetRecord) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code'
      });
    }

    // Hash new password
    const saltRounds = 12;
    const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    await db('users')
      .where({ id: resetRecord.user_id })
      .update({
        password: hashedPassword,
        updated_at: new Date()
      });

    // Mark reset record as used
    await db('password_resets')
      .where({ id: resetRecord.id })
      .update({ used: true });

    res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({
      success: false,
      message: 'Password reset failed'
    });
  }
});

// Get current user
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const user = await db('users')
      .select('id', 'phone', 'first_name', 'last_name', 'email', 'is_verified', 'created_at', 'last_login')
      .where({ id: req.user.id })
      .first();

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get user data'
    });
  }
});

module.exports = router;
