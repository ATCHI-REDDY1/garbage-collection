const express = require('express');
const { getDb } = require('../../../database');

const router = express.Router();

router.get('/', async (_req, res) => {
  try {
    const db = getDb();
    const departments = await db.all(
      `SELECT d.*,
              (SELECT COUNT(*) FROM complaints c WHERE c.department_id = d.id) AS total_complaints,
              (SELECT COUNT(*) FROM complaints c WHERE c.department_id = d.id AND c.status != 'Resolved') AS open_complaints
       FROM departments d
       ORDER BY d.id ASC`
    );
    res.json({ departments });
  } catch (err) {
    console.error('[departments]', err);
    res.status(500).json({ error: 'Failed to load departments.' });
  }
});

module.exports = router;
