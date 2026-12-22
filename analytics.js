const express = require('express');
const { getDb, getEngine } = require('../../../database');

const router = express.Router();

router.get('/summary', async (_req, res) => {
  try {
    const db = getDb();
    const totals = await db.get(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'Submitted' THEN 1 ELSE 0 END) AS submitted,
        SUM(CASE WHEN status = 'Assigned' THEN 1 ELSE 0 END) AS assigned,
        SUM(CASE WHEN status = 'In Progress' THEN 1 ELSE 0 END) AS in_progress,
        SUM(CASE WHEN status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
        SUM(CASE WHEN status = 'Reopened' THEN 1 ELSE 0 END) AS reopened,
        SUM(CASE WHEN priority = 'High' AND status != 'Resolved' THEN 1 ELSE 0 END) AS open_high_priority,
        AVG(ai_confidence) AS avg_ai_confidence
       FROM complaints`
    );

    const byDepartment = await db.all(
      `SELECT d.id, d.name, d.code, d.color,
              COUNT(c.id) AS total,
              SUM(CASE WHEN c.status = 'Resolved' THEN 1 ELSE 0 END) AS resolved,
              SUM(CASE WHEN c.status != 'Resolved' AND c.id IS NOT NULL THEN 1 ELSE 0 END) AS open_count
       FROM departments d
       LEFT JOIN complaints c ON c.department_id = d.id
       GROUP BY d.id, d.name, d.code, d.color
       ORDER BY total DESC, d.name ASC`
    );

    const byPriority = await db.all(
      `SELECT priority, COUNT(*) AS count
       FROM complaints
       GROUP BY priority`
    );

    res.json({
      db_engine: getEngine(),
      totals: {
        total: Number(totals.total || 0),
        submitted: Number(totals.submitted || 0),
        assigned: Number(totals.assigned || 0),
        in_progress: Number(totals.in_progress || 0),
        resolved: Number(totals.resolved || 0),
        reopened: Number(totals.reopened || 0),
        open_high_priority: Number(totals.open_high_priority || 0),
        avg_ai_confidence: Math.round(Number(totals.avg_ai_confidence || 0)),
      },
      by_department: byDepartment.map((d) => ({
        ...d,
        total: Number(d.total || 0),
        resolved: Number(d.resolved || 0),
        open_count: Number(d.open_count || 0),
      })),
      by_priority: ['High', 'Medium', 'Low'].map((p) => {
        const hit = byPriority.find((row) => row.priority === p);
        return { priority: p, count: hit ? Number(hit.count) : 0 };
      }),
    });
  } catch (err) {
    console.error('[analytics/summary]', err);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

module.exports = router;
