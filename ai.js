const express = require('express');
const { classifyComplaint } = require('../services/aiService');
const { getDb } = require('../../../database');

const router = express.Router();

router.post('/classify', async (req, res) => {
  try {
    const text = String(req.body.text || req.body.description || '').trim();
    if (!text) {
      return res.status(400).json({ error: 'Please provide complaint text to analyze.' });
    }
    const prediction = await classifyComplaint(text);
    const db = getDb();
    const dept = await db.get(
      'SELECT id, code, name, sla_hours, color FROM departments WHERE code = ? OR name = ?',
      [prediction.department_code, prediction.department]
    );
    res.json({
      prediction: {
        ...prediction,
        department_id: dept ? dept.id : null,
        sla_hours: dept ? dept.sla_hours : 48,
        department_color: dept ? dept.color : '#0f766e',
      },
    });
  } catch (err) {
    console.error('[ai/classify]', err);
    res.status(500).json({ error: 'AI categorization service failed.' });
  }
});

module.exports = router;
