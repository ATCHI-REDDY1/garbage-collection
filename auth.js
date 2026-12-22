const express = require('express');
const crypto = require('crypto');
const config = require('../config');
const { getDb, nowIso } = require('../../../database');
const { hashPassword, verifyPassword, signToken, requireAuth } = require('../middleware/auth');

const router = express.Router();

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    department_id: row.department_id || null,
    department_name: row.department_name || null,
    department_code: row.department_code || null,
    created_at: row.created_at,
  };
}

router.post('/register', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!email.includes('@')) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const db = getDb();
    const existing = await db.get('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const result = await db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, department_id, created_at)
       VALUES (?, ?, ?, ?, 'citizen', NULL, ?)`,
      [name, email, phone || null, hashPassword(password), nowIso()]
    );

    const userRow = await db.get(
      `SELECT u.*, d.name AS department_name, d.code AS department_code
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = ?`,
      [result.insertId]
    );
    const user = sanitizeUser(userRow);
    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department_id: user.department_id,
    });

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('[auth/register]', err);
    res.status(500).json({ error: 'Could not register account.' });
  }
});

router.post('/register-admin', async (req, res) => {
  try {
    if (!config.ADMIN_SETUP_KEY) {
      return res.status(503).json({ error: 'First-admin setup is not configured. Set ADMIN_SETUP_KEY in the server .env file.' });
    }

    const setupKey = Buffer.from(String(req.body.setup_key || ''), 'utf8');
    const expectedKey = Buffer.from(config.ADMIN_SETUP_KEY, 'utf8');
    if (setupKey.length !== expectedKey.length || !crypto.timingSafeEqual(setupKey, expectedKey)) {
      return res.status(403).json({ error: 'Invalid administrator setup key.' });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (name.length < 2) return res.status(400).json({ error: 'Please enter your full name.' });
    if (!email.includes('@')) return res.status(400).json({ error: 'Please enter a valid email address.' });
    if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });

    const db = getDb();
    const existing = await db.get('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const result = await db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, department_id, created_at)
       SELECT ?, ?, ?, ?, 'admin', NULL, ?
       WHERE NOT EXISTS (SELECT 1 FROM users WHERE role = 'admin')`,
      [name, email, phone || null, hashPassword(password), nowIso()]
    );
    if (!result.changes) {
      return res.status(409).json({ error: 'An administrator account already exists. Please sign in.' });
    }

    const userRow = await db.get(
      `SELECT u.*, d.name AS department_name, d.code AS department_code
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = ?`,
      [result.insertId]
    );
    const user = sanitizeUser(userRow);
    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department_id: user.department_id,
    });

    res.status(201).json({ token, user });
  } catch (err) {
    console.error('[auth/register-admin]', err);
    res.status(500).json({ error: 'Could not create administrator account.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const db = getDb();
    const userRow = await db.get(
      `SELECT u.*, d.name AS department_name, d.code AS department_code
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.email = ?`,
      [email]
    );

    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = sanitizeUser(userRow);
    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      department_id: user.department_id,
    });

    res.json({ token, user });
  } catch (err) {
    console.error('[auth/login]', err);
    res.status(500).json({ error: 'Could not sign in.' });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const userRow = await db.get(
      `SELECT u.*, d.name AS department_name, d.code AS department_code
       FROM users u LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = ?`,
      [req.user.id]
    );
    if (!userRow) return res.status(404).json({ error: 'Account not found.' });
    res.json({ user: sanitizeUser(userRow) });
  } catch (err) {
    console.error('[auth/me]', err);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

module.exports = router;
