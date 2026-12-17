import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../db/index.js';
import { env } from '../config/env.js';
import { authMiddleware } from '../middleware/auth.js';
import { validateEmail } from '../utils/validation.js';

const router = express.Router();
const BCRYPT_ROUNDS = 10;

function signToken(user) {
  return jwt.sign(
    { userId: user.id, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function sanitizeUser(row) {
  return {
    id: row.id,
    full_name: row.full_name,
    email: row.email,
    created_at: row.created_at,
  };
}

// POST /api/auth/signup
router.post('/signup', async (req, res, next) => {
  try {
    const { full_name, email, password } = req.body || {};
    const errors = {};

    const cleanName = typeof full_name === 'string' ? full_name.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (cleanName.length < 2 || cleanName.length > 120) {
      errors.full_name = 'Full name must be between 2 and 120 characters.';
    }
    if (!validateEmail(cleanEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (typeof password !== 'string' || password.length < 8) {
      errors.password = 'Password must be at least 8 characters long.';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        error: Object.values(errors)[0],
        errors,
      });
    }

    const existing = await query(
      'SELECT id FROM users WHERE email = $1',
      [cleanEmail]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({
        error: 'An account with this email address already exists.',
        errors: { email: 'This email is already registered.' },
      });
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const insertResult = await query(
      `INSERT INTO users (full_name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, full_name, email, created_at`,
      [cleanName, cleanEmail, passwordHash]
    );

    const user = sanitizeUser(insertResult.rows[0]);
    const token = signToken(user);

    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

    if (!validateEmail(cleanEmail) || typeof password !== 'string' || !password) {
      return res.status(400).json({
        error: 'Please enter both a valid email address and password.',
      });
    }

    const result = await query(
      'SELECT id, full_name, email, password_hash, created_at FROM users WHERE email = $1',
      [cleanEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const userRow = result.rows[0];
    const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
    if (!passwordMatches) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const user = sanitizeUser(userRow);
    const token = signToken(user);

    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/me
router.get('/me', authMiddleware, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

// PUT /api/auth/profile
router.put('/profile', authMiddleware, async (req, res, next) => {
  try {
    const { full_name, current_password, new_password } = req.body || {};
    const cleanName = typeof full_name === 'string' ? full_name.trim() : req.user.full_name;

    if (cleanName.length < 2 || cleanName.length > 120) {
      return res.status(400).json({
        error: 'Full name must be between 2 and 120 characters.',
      });
    }

    if (new_password !== undefined && new_password !== '') {
      if (typeof new_password !== 'string' || new_password.length < 8) {
        return res.status(400).json({
          error: 'New password must be at least 8 characters long.',
        });
      }
      if (!current_password) {
        return res.status(400).json({
          error: 'Please provide your current password to set a new password.',
        });
      }
      const userResult = await query(
        'SELECT password_hash FROM users WHERE id = $1',
        [req.user.id]
      );
      const validCurrent = await bcrypt.compare(
        current_password,
        userResult.rows[0].password_hash
      );
      if (!validCurrent) {
        return res.status(400).json({
          error: 'Your current password is incorrect.',
        });
      }
      const newHash = await bcrypt.hash(new_password, BCRYPT_ROUNDS);
      const updated = await query(
        `UPDATE users
         SET full_name = $1, password_hash = $2, updated_at = NOW()
         WHERE id = $3
         RETURNING id, full_name, email, created_at`,
        [cleanName, newHash, req.user.id]
      );
      return res.json({
        user: sanitizeUser(updated.rows[0]),
        message: 'Profile and password updated successfully.',
      });
    }

    const updated = await query(
      `UPDATE users
       SET full_name = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, full_name, email, created_at`,
      [cleanName, req.user.id]
    );

    return res.json({
      user: sanitizeUser(updated.rows[0]),
      message: 'Profile updated successfully.',
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
