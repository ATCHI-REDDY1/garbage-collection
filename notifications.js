const express = require('express');
const { getDb } = require('../../../database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const notifications = await db.all(
      `SELECT * FROM notifications
       WHERE user_id = ?
       ORDER BY created_at DESC
       LIMIT 60`,
      [req.user.id]
    );
    const unreadRow = await db.get(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0',
      [req.user.id]
    );
    res.json({
      notifications: notifications.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
      unread_count: Number(unreadRow ? unreadRow.cnt : 0),
    });
  } catch (err) {
    console.error('[notifications/list]', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    await db.run(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [Number(req.params.id), req.user.id]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error('[notifications/read]', err);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

router.post('/read-all', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    await db.run('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.id]);
    res.json({ ok: true });
  } catch (err) {
    console.error('[notifications/read-all]', err);
    res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

module.exports = router;
