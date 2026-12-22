const express = require('express');
const { getDb, nowIso } = require('../../../database');
const { hashPassword, requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

router.get('/', async (_req, res) => {
  try {
    const db = getDb();
    const staff = await db.all(
      `SELECT u.id, s.staff_name AS name, u.email, u.phone, s.department_id, s.created_at,
              d.name AS department_name
       FROM staff s
       JOIN users u ON u.id = s.user_id
       JOIN departments d ON d.id = s.department_id
       WHERE u.role = 'staff'
       ORDER BY s.staff_name ASC`
    );
    res.json({ staff });
  } catch (err) {
    console.error('[staff/list]', err);
    res.status(500).json({ error: 'Failed to load staff accounts.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const phone = String(req.body.phone || '').trim();
    const password = String(req.body.password || '');
    const departmentId = Number(req.body.department_id);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }
    if (!email.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (!Number.isInteger(departmentId) || departmentId < 1) {
      return res.status(400).json({ error: 'Please select a department.' });
    }

    const db = getDb();
    const department = await db.get('SELECT id FROM departments WHERE id = ?', [departmentId]);
    if (!department) {
      return res.status(400).json({ error: 'Selected department does not exist.' });
    }

    const existing = await db.get('SELECT id FROM users WHERE LOWER(email) = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const result = await db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, department_id, created_at)
       VALUES (?, ?, ?, ?, 'staff', ?, ?)`,
      [name, email, phone || null, hashPassword(password), departmentId, nowIso()]
    );
    await db.run(
      `INSERT INTO staff (user_id, staff_name, department_id, created_at)
       VALUES (?, ?, ?, ?)`,
      [result.insertId, name, departmentId, nowIso()]
    );
    const staff = await db.get(
      `SELECT u.id, s.staff_name AS name, u.email, u.phone, s.department_id, s.created_at,
              d.name AS department_name
       FROM users u
       JOIN staff s ON s.user_id = u.id
       JOIN departments d ON d.id = s.department_id
       WHERE u.id = ?`,
      [result.insertId]
    );

    res.status(201).json({ staff });
  } catch (err) {
    console.error('[staff/create]', err);
    res.status(500).json({ error: 'Could not create staff account.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const staffId = Number(req.params.id);
    if (!Number.isInteger(staffId) || staffId < 1) {
      return res.status(400).json({ error: 'Invalid staff account ID.' });
    }

    const db = getDb();
    const existing = await db.get(
      "SELECT id FROM users WHERE id = ? AND role = 'staff'",
      [staffId]
    );
    if (!existing) {
      return res.status(404).json({ error: 'Staff account not found.' });
    }

    const complaint = await db.get(
      'SELECT id FROM complaints WHERE citizen_id = ? LIMIT 1',
      [staffId]
    );
    if (complaint) {
      return res.status(409).json({
        error: 'This staff account has submitted complaints and cannot be deleted without removing complaint records.',
      });
    }

    const result = await db.run(
      "DELETE FROM users WHERE id = ? AND role = 'staff'",
      [staffId]
    );
    if (!result.changes) {
      return res.status(404).json({ error: 'Staff account not found.' });
    }

    res.json({ message: 'Staff account deleted.' });
  } catch (err) {
    console.error('[staff/delete]', err);
    res.status(500).json({ error: 'Could not delete staff account.' });
  }
});

module.exports = router;
