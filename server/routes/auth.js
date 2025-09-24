const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');
const { catchAsync, AppError } = require('../middleware/errorHandler');
const { logger } = require('../utils/logger');

// Database connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/postgres',
  ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false
});

const router = express.Router();

// Note: Rate limiting not implemented yet
// TODO: Implement rate limiting for auth routes

// User registration
router.post('/register', catchAsync(async (req, res) => {
  const { email, password, firstName, lastName, organization } = req.body;

  // Validate input
  if (!email || !password || !firstName || !lastName) {
    throw new AppError('All fields are required', 400);
  }

  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters long', 400);
  }

  // Check if user already exists
  const existingUserQuery = 'SELECT id FROM floatchat.users WHERE email = $1 LIMIT 1';
  const existingUserResult = await pool.query(existingUserQuery, [email]);

  if (existingUserResult.rows.length > 0) {
    throw new AppError('User already exists with this email', 409);
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 12);

  // Create user
  const insertUserQuery = `
    INSERT INTO floatchat.users (email, password_hash, first_name, last_name, organization, role)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, email, first_name, last_name, organization, role, created_at
  `;
  const newUserResult = await pool.query(insertUserQuery, [
    email,
    hashedPassword,
    firstName,
    lastName,
    organization || null,
    'user'
  ]);

  const user = newUserResult.rows[0];

  // Generate JWT token
  const token = generateToken(user.id);

  // Note: Token caching not implemented yet
  // TODO: Implement token caching with Redis

  logger.info(`New user registered: ${email}`);

  res.status(201).json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        organization: user.organization,
        role: user.role
      },
      token
    }
  });
}));

// User login
router.post('/login', catchAsync(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  // Find user
  const { data: users } = await query('users', {
    select: 'id, email, password_hash, first_name, last_name, organization, role',
    filters: { email, active: true },
    limit: 1
  });

  if (!users || users.length === 0) {
    throw new AppError('Invalid email or password', 401);
  }

  const user = users[0];

  // Verify password
  const isPasswordValid = await bcrypt.compare(password, user.password_hash);

  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  // Note: Last login update not implemented yet
  // TODO: Implement user activity tracking

  // Generate JWT token
  const token = generateToken(user.id);

  // Note: Token caching not implemented yet
  // TODO: Implement token caching with Redis

  logger.info(`User logged in: ${email}`);

  res.json({
    success: true,
    data: {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        organization: user.organization,
        role: user.role,
        lastLogin: user.last_login
      },
      token
    }
  });
}));

// Token refresh
router.post('/refresh', authenticateToken, catchAsync(async (req, res) => {
  const userId = req.user.id;

  // Generate new token
  const newToken = generateToken(userId);

  // Note: Token caching not implemented yet
  // TODO: Implement token caching and invalidation with Redis

  res.json({
    success: true,
    data: {
      token: newToken
    }
  });
}));

// Logout
router.post('/logout', authenticateToken, catchAsync(async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (token) {
    // Note: Token invalidation not implemented yet
    // TODO: Implement token invalidation with Redis
  }

  logger.info(`User logged out: ${req.user.email}`);

  res.json({
    success: true,
    message: 'Logged out successfully'
  });
}));

// Get current user profile
router.get('/profile', authenticateToken, catchAsync(async (req, res) => {
  const userResult = await query(
    'SELECT id, email, first_name, last_name, organization, role, created_at, last_login FROM users WHERE id = $1',
    [req.user.id]
  );

  if (userResult.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  const user = userResult.rows[0];

  res.json({
    success: true,
    data: {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      organization: user.organization,
      role: user.role,
      createdAt: user.created_at,
      lastLogin: user.last_login
    }
  });
}));

// Update user profile
router.put('/profile', authenticateToken, catchAsync(async (req, res) => {
  const { firstName, lastName, organization } = req.body;
  const userId = req.user.id;

  const updates = [];
  const values = [];
  let paramIndex = 1;

  if (firstName) {
    updates.push(`first_name = $${paramIndex}`);
    values.push(firstName);
    paramIndex++;
  }

  if (lastName) {
    updates.push(`last_name = $${paramIndex}`);
    values.push(lastName);
    paramIndex++;
  }

  if (organization !== undefined) {
    updates.push(`organization = $${paramIndex}`);
    values.push(organization);
    paramIndex++;
  }

  if (updates.length === 0) {
    throw new AppError('No valid fields to update', 400);
  }

  updates.push(`updated_at = $${paramIndex}`);
  values.push(new Date());
  values.push(userId);

  const updateQuery = `
    UPDATE users 
    SET ${updates.join(', ')}
    WHERE id = $${paramIndex + 1}
    RETURNING id, email, first_name, last_name, organization, role
  `;

  const result = await query(updateQuery, values);

  res.json({
    success: true,
    data: {
      id: result.rows[0].id,
      email: result.rows[0].email,
      firstName: result.rows[0].first_name,
      lastName: result.rows[0].last_name,
      organization: result.rows[0].organization,
      role: result.rows[0].role
    }
  });
}));

// Change password
router.put('/password', authenticateToken, catchAsync(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const userId = req.user.id;

  if (!currentPassword || !newPassword) {
    throw new AppError('Current password and new password are required', 400);
  }

  if (newPassword.length < 8) {
    throw new AppError('New password must be at least 8 characters long', 400);
  }

  // Get current password hash
  const userResult = await query(
    'SELECT password_hash FROM users WHERE id = $1',
    [userId]
  );

  if (userResult.rows.length === 0) {
    throw new AppError('User not found', 404);
  }

  // Verify current password
  const isValidPassword = await bcrypt.compare(currentPassword, userResult.rows[0].password_hash);

  if (!isValidPassword) {
    throw new AppError('Current password is incorrect', 401);
  }

  // Hash new password
  const saltRounds = 12;
  const hashedNewPassword = await bcrypt.hash(newPassword, saltRounds);

  // Update password
  await query(
    'UPDATE users SET password_hash = $1, updated_at = $2 WHERE id = $3',
    [hashedNewPassword, new Date(), userId]
  );

  logger.info(`Password changed for user: ${req.user.email}`);

  res.json({
    success: true,
    message: 'Password updated successfully'
  });
}));

// Forgot password (placeholder - would need email service)
router.post('/forgot-password', catchAsync(async (req, res) => {
  const { email } = req.body;

  if (!email) {
    throw new AppError('Email is required', 400);
  }

  // Check if user exists
  const userResult = await query(
    'SELECT id FROM users WHERE email = $1 AND active = true',
    [email.toLowerCase()]
  );

  // Always return success to prevent email enumeration
  res.json({
    success: true,
    message: 'If an account with that email exists, a password reset link has been sent'
  });

  if (userResult.rows.length > 0) {
    // In a real implementation, you would:
    // 1. Generate a secure reset token
    // 2. Store it in the database with expiration
    // 3. Send email with reset link
    logger.info(`Password reset requested for: ${email}`);
  }
}));

// Middleware to authenticate JWT tokens
async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access token required'
    });
  }

  try {
    // Note: Token caching not implemented, validating directly from JWT
    // TODO: Implement token caching for better performance

    // Verify JWT token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Get user from database
    const { data: users } = await query('users', {
      select: 'id, email, role',
      filters: { id: decoded.userId, active: true },
      limit: 1
    });

    if (!users || users.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token'
      });
    }

    req.user = users[0];
    
    // Note: Token caching not implemented yet
    // TODO: Implement token caching for better performance

    next();
  } catch (error) {
    logger.error('Token authentication error:', error);
    return res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }
}

// Helper function to generate JWT token
function generateToken(userId) {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Export middleware for use in other routes
module.exports = router;
module.exports.authenticateToken = authenticateToken;
