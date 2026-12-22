const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('../config');
const { getDb, nowIso } = require('../../../database');
const { requireAuth, optionalAuth, requireRole } = require('../middleware/auth');
const { classifyComplaint } = require('../services/aiService');

const router = express.Router();
const VALID_STATUSES = ['Submitted', 'Assigned', 'In Progress', 'Resolved', 'Reopened'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High'];

function parseKeywords(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatComplaint(row) {
  if (!row) return null;
  return {
    ...row,
    ai_keywords: parseKeywords(row.ai_keywords),
    citizen_confirmed:
      row.citizen_confirmed === null || row.citizen_confirmed === undefined
        ? null
        : Boolean(row.citizen_confirmed),
  };
}

async function saveBase64Photo(dataUrl) {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return null;
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  const maxBytes = config.DB_MODE === 'supabase' ? 3 * 1024 * 1024 : 5 * 1024 * 1024;
  if (buffer.length > maxBytes) {
    const error = new Error(`Image must be ${config.DB_MODE === 'supabase' ? '3' : '5'} MB or smaller.`);
    error.statusCode = 400;
    throw error;
  }
  const filename = `civic-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  if (config.DB_MODE === 'supabase') {
    if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Supabase Storage is not configured on the server.');
    }
    const bucket = encodeURIComponent(config.SUPABASE_STORAGE_BUCKET);
    const objectPath = encodeURIComponent(filename);
    const headers = {
      apikey: config.SUPABASE_SERVICE_ROLE_KEY,
      'Content-Type': `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      'x-upsert': 'true',
    };
    if (!config.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_')) {
      headers.Authorization = `Bearer ${config.SUPABASE_SERVICE_ROLE_KEY}`;
    }
    const response = await fetch(
      `${config.SUPABASE_URL}/storage/v1/object/${bucket}/${objectPath}`,
      {
        method: 'POST',
        headers,
        body: buffer,
      }
    );
    if (!response.ok) {
      const details = await response.text();
      throw new Error(`Supabase Storage upload failed (${response.status}): ${details}`);
    }
    return `${config.SUPABASE_URL}/storage/v1/object/public/${bucket}/${objectPath}`;
  }

  fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
  fs.writeFileSync(path.join(config.UPLOAD_DIR, filename), buffer);
  return `/uploads/${filename}`;
}

async function generateComplaintCode(db) {
  const rows = await db.all('SELECT complaint_code FROM complaints ORDER BY id DESC LIMIT 20');
  let maxNum = 1026;
  for (const r of rows) {
    const m = String(r.complaint_code || '').match(/(\d+)$/);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return `CIVIC${maxNum + 1}`;
}

// Create a new complaint (citizen/staff/admin)
router.post('/', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const rawTitle = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const locationAddress = String(req.body.location_address || '').trim();
    const latitude = req.body.latitude !== undefined && req.body.latitude !== null && req.body.latitude !== ''
      ? Number(req.body.latitude)
      : null;
    const longitude = req.body.longitude !== undefined && req.body.longitude !== null && req.body.longitude !== ''
      ? Number(req.body.longitude)
      : null;
    const locationSource = String(req.body.location_source || 'address').trim();

    if (description.length < 10) {
      return res.status(400).json({ error: 'Please describe the issue in at least 10 characters.' });
    }
    if (!locationAddress && (latitude === null || longitude === null)) {
      return res.status(400).json({ error: 'Please share a GPS location, pick a point on the map, or enter an address.' });
    }

    let photoUrl = null;
    if (req.body.photo_data) {
      try {
        photoUrl = await saveBase64Photo(req.body.photo_data);
      } catch (imgErr) {
        if (imgErr.statusCode === 400) {
          return res.status(400).json({ error: imgErr.message });
        }
        throw imgErr;
      }
    }

    // Run Python AI classifier server-side for authoritative routing metadata
    const ai = await classifyComplaint(`${rawTitle} ${description}`.trim());

    const chosenCategory = String(req.body.category || ai.category).trim();
    const chosenPriority = VALID_PRIORITIES.includes(req.body.priority) ? req.body.priority : ai.priority;

    // Resolve department
    let dept = null;
    if (req.body.department_id) {
      dept = await db.get('SELECT * FROM departments WHERE id = ?', [Number(req.body.department_id)]);
    }
    if (!dept) {
      dept = await db.get(
        'SELECT * FROM departments WHERE code = ? OR name = ? OR category = ?',
        [ai.department_code, ai.department, chosenCategory]
      );
    }
    if (!dept) {
      dept = await db.get('SELECT * FROM departments WHERE code = ?', ['ADM']);
    }

    const finalTitle =
      rawTitle.length >= 4
        ? rawTitle.slice(0, 180)
        : description.split(/[.!?\n]/)[0].trim().slice(0, 90) || `${chosenCategory} issue`;

    const code = await generateComplaintCode(db);
    const ts = nowIso();
    const finalAddress =
      locationAddress || `GPS (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;

    const insertRes = await db.run(
      `INSERT INTO complaints (
        complaint_code, citizen_id, title, description, category, department_id,
        priority, status, location_address, latitude, longitude, location_source,
        photo_url, ai_category, ai_department, ai_priority, ai_confidence,
        ai_reason, ai_keywords, ai_engine, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Submitted', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        req.user.id,
        finalTitle,
        description,
        chosenCategory,
        dept.id,
        chosenPriority,
        finalAddress,
        Number.isFinite(latitude) ? latitude : null,
        Number.isFinite(longitude) ? longitude : null,
        locationSource,
        photoUrl,
        ai.category,
        ai.department,
        ai.priority,
        ai.confidence,
        ai.priority_reason,
        JSON.stringify(ai.matched_keywords || []),
        ai.engine,
        ts,
        ts,
      ]
    );

    const complaintId = insertRes.insertId;

    // Initial timeline entries
    await db.run(
      `INSERT INTO complaint_updates (complaint_id, actor_id, actor_name, actor_role, status, note, created_at)
       VALUES (?, ?, ?, ?, 'Submitted', ?, ?)`,
      [
        complaintId,
        req.user.id,
        req.user.name,
        req.user.role,
        `Complaint submitted via portal with ${locationSource.toUpperCase()} location.`,
        ts,
      ]
    );

    await db.run(
      `INSERT INTO complaint_updates (complaint_id, actor_id, actor_name, actor_role, status, note, created_at)
       VALUES (?, NULL, 'Civic AI Router', 'system', 'Assigned', ?, ?)`,
      [
        complaintId,
        `AI classified as "${ai.category}" (${ai.confidence}% confidence) and routed to ${dept.name} with ${chosenPriority} priority.`,
        ts,
      ]
    );

    await db.run(
      "UPDATE complaints SET status = 'Assigned' WHERE id = ?",
      [complaintId]
    );

    // Notify citizen
    await db.run(
      `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, 'created', 0, ?)`,
      [
        req.user.id,
        complaintId,
        code,
        `${code} submitted & routed to ${dept.name}`,
        `Your complaint "${finalTitle}" has been assigned ${chosenPriority} priority and forwarded to ${dept.name}.`,
        ts,
      ]
    );

    // Notify department staff & admins
    const staffUsers = await db.all(
      "SELECT id FROM users WHERE role = 'admin' OR (role = 'staff' AND department_id = ?)",
      [dept.id]
    );
    for (const s of staffUsers) {
      if (s.id === req.user.id) continue;
      await db.run(
        `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
         VALUES (?, ?, ?, ?, ?, 'assigned', 0, ?)`,
        [
          s.id,
          complaintId,
          code,
          `New ${chosenPriority} priority complaint: ${code}`,
          `"${finalTitle}" at ${finalAddress} routed to ${dept.name}.`,
          ts,
        ]
      );
    }

    const row = await db.get(
      `SELECT c.*, d.name AS department_name, d.code AS department_code, d.color AS department_color,
              u.name AS citizen_name, u.email AS citizen_email
       FROM complaints c
       JOIN departments d ON d.id = c.department_id
       JOIN users u ON u.id = c.citizen_id
       WHERE c.id = ?`,
      [complaintId]
    );
    const updates = await db.all(
      'SELECT * FROM complaint_updates WHERE complaint_id = ? ORDER BY id ASC',
      [complaintId]
    );

    res.status(201).json({ complaint: formatComplaint(row), updates, ai });
  } catch (err) {
    console.error('[complaints/create]', err);
    res.status(500).json({ error: 'Failed to submit complaint.' });
  }
});

// List complaints (role-scoped)
router.get('/', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const { status, priority, department_id, search, mine } = req.query;
    const clauses = [];
    const params = [];

    if (req.user.role === 'citizen' || mine === 'true') {
      clauses.push('c.citizen_id = ?');
      params.push(req.user.id);
    } else if (req.user.role === 'staff' && req.query.scope !== 'all' && req.user.department_id) {
      clauses.push('c.department_id = ?');
      params.push(req.user.department_id);
    }

    if (status && VALID_STATUSES.includes(status)) {
      clauses.push('c.status = ?');
      params.push(status);
    }
    if (priority && VALID_PRIORITIES.includes(priority)) {
      clauses.push('c.priority = ?');
      params.push(priority);
    }
    if (department_id && Number(department_id) > 0) {
      clauses.push('c.department_id = ?');
      params.push(Number(department_id));
    }
    if (search && String(search).trim()) {
      const q = `%${String(search).trim().toLowerCase()}%`;
      clauses.push('(LOWER(c.complaint_code) LIKE ? OR LOWER(c.title) LIKE ? OR LOWER(c.description) LIKE ? OR LOWER(c.location_address) LIKE ?)');
      params.push(q, q, q, q);
    }

    const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const rows = await db.all(
      `SELECT c.*, d.name AS department_name, d.code AS department_code, d.color AS department_color,
              u.name AS citizen_name, u.email AS citizen_email
       FROM complaints c
       JOIN departments d ON d.id = c.department_id
       JOIN users u ON u.id = c.citizen_id
       ${whereSql}
       ORDER BY
         CASE c.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END,
         c.created_at DESC`,
      params
    );

    res.json({ complaints: rows.map(formatComplaint) });
  } catch (err) {
    console.error('[complaints/list]', err);
    res.status(500).json({ error: 'Failed to load complaints.' });
  }
});

// Public / authenticated lookup by complaint code (e.g. CIVIC1025) or numeric ID
router.get('/:idOrCode', optionalAuth, async (req, res) => {
  try {
    const db = getDb();
    const raw = String(req.params.idOrCode || '').trim();
    const isNumeric = /^\d+$/.test(raw);
    const row = await db.get(
      `SELECT c.*, d.name AS department_name, d.code AS department_code, d.color AS department_color, d.sla_hours,
              u.name AS citizen_name
       FROM complaints c
       JOIN departments d ON d.id = c.department_id
       JOIN users u ON u.id = c.citizen_id
       WHERE ${isNumeric ? 'c.id = ?' : 'UPPER(c.complaint_code) = UPPER(?)'}`,
      [isNumeric ? Number(raw) : raw]
    );

    if (!row) {
      return res.status(404).json({ error: `No complaint found matching "${raw}".` });
    }

    const updates = await db.all(
      'SELECT * FROM complaint_updates WHERE complaint_id = ? ORDER BY id ASC',
      [row.id]
    );

    res.json({ complaint: formatComplaint(row), updates });
  } catch (err) {
    console.error('[complaints/get]', err);
    res.status(500).json({ error: 'Failed to fetch complaint details.' });
  }
});

// Staff/Admin update complaint status, priority, department, or resolution note
router.patch('/:idOrCode', requireAuth, requireRole('staff', 'admin'), async (req, res) => {
  try {
    const db = getDb();
    const raw = String(req.params.idOrCode || '').trim();
    const isNumeric = /^\d+$/.test(raw);
    const existing = await db.get(
      `SELECT c.*, d.name AS department_name
       FROM complaints c JOIN departments d ON d.id = c.department_id
       WHERE ${isNumeric ? 'c.id = ?' : 'UPPER(c.complaint_code) = UPPER(?)'}`,
      [isNumeric ? Number(raw) : raw]
    );

    if (!existing) return res.status(404).json({ error: 'Complaint not found.' });

    const nextStatus = req.body.status && VALID_STATUSES.includes(req.body.status)
      ? req.body.status
      : existing.status;
    const nextPriority = req.body.priority && VALID_PRIORITIES.includes(req.body.priority)
      ? req.body.priority
      : existing.priority;
    const nextDeptId = req.body.department_id ? Number(req.body.department_id) : existing.department_id;
    const note = String(req.body.note || '').trim();
    const resolutionNote =
      nextStatus === 'Resolved'
        ? (note || String(req.body.resolution_note || '').trim() || existing.resolution_note || 'Issue resolved by department team.')
        : existing.resolution_note;

    const dept = await db.get('SELECT * FROM departments WHERE id = ?', [nextDeptId]);
    if (!dept) return res.status(400).json({ error: 'Invalid department.' });

    const ts = nowIso();
    const resolvedAt = nextStatus === 'Resolved' ? ts : (nextStatus === 'Reopened' ? null : existing.resolved_at);
    const citizenConfirmed = nextStatus === 'Reopened' ? 0 : (nextStatus === 'Resolved' && existing.status !== 'Resolved' ? null : existing.citizen_confirmed);

    await db.run(
      `UPDATE complaints
       SET status = ?, priority = ?, department_id = ?, resolution_note = ?,
           citizen_confirmed = ?, updated_at = ?, resolved_at = ?
       WHERE id = ?`,
      [nextStatus, nextPriority, dept.id, resolutionNote, citizenConfirmed, ts, resolvedAt, existing.id]
    );

    const changes = [];
    if (nextStatus !== existing.status) changes.push(`Status changed to ${nextStatus}`);
    if (nextPriority !== existing.priority) changes.push(`Priority adjusted to ${nextPriority}`);
    if (dept.id !== existing.department_id) changes.push(`Reassigned to ${dept.name}`);
    const timelineNote = note || (changes.length ? `${changes.join('. ')}.` : 'Complaint reviewed by department staff.');

    await db.run(
      `INSERT INTO complaint_updates (complaint_id, actor_id, actor_name, actor_role, status, note, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [existing.id, req.user.id, req.user.name, req.user.role, nextStatus, timelineNote, ts]
    );

    // Notify citizen about progress / resolution
    const notifTitle =
      nextStatus === 'Resolved'
        ? `${existing.complaint_code} marked Resolved — please confirm`
        : `${existing.complaint_code} updated to ${nextStatus}`;
    const notifMsg =
      nextStatus === 'Resolved'
        ? `${dept.name}: ${resolutionNote} Please confirm if the issue is fixed or reopen it.`
        : `${dept.name}: ${timelineNote}`;

    await db.run(
      `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        existing.citizen_id,
        existing.id,
        existing.complaint_code,
        notifTitle,
        notifMsg,
        nextStatus === 'Resolved' ? 'resolved' : 'status',
        ts,
      ]
    );

    const updated = await db.get(
      `SELECT c.*, d.name AS department_name, d.code AS department_code, d.color AS department_color,
              u.name AS citizen_name, u.email AS citizen_email
       FROM complaints c
       JOIN departments d ON d.id = c.department_id
       JOIN users u ON u.id = c.citizen_id
       WHERE c.id = ?`,
      [existing.id]
    );
    const updates = await db.all(
      'SELECT * FROM complaint_updates WHERE complaint_id = ? ORDER BY id ASC',
      [existing.id]
    );

    res.json({ complaint: formatComplaint(updated), updates });
  } catch (err) {
    console.error('[complaints/patch]', err);
    res.status(500).json({ error: 'Failed to update complaint.' });
  }
});

// Citizen confirms resolution or reports that the problem remains
router.post('/:idOrCode/confirm', requireAuth, async (req, res) => {
  try {
    const db = getDb();
    const raw = String(req.params.idOrCode || '').trim();
    const isNumeric = /^\d+$/.test(raw);
    const existing = await db.get(
      `SELECT c.*, d.name AS department_name
       FROM complaints c JOIN departments d ON d.id = c.department_id
       WHERE ${isNumeric ? 'c.id = ?' : 'UPPER(c.complaint_code) = UPPER(?)'}`,
      [isNumeric ? Number(raw) : raw]
    );
    if (!existing) return res.status(404).json({ error: 'Complaint not found.' });

    if (existing.citizen_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the reporting citizen can confirm or reopen this complaint.' });
    }

    const confirmed = Boolean(req.body.confirmed);
    const feedback = String(req.body.feedback || '').trim();
    const ts = nowIso();

    if (confirmed) {
      await db.run(
        `UPDATE complaints
         SET citizen_confirmed = 1, citizen_feedback = ?, status = 'Resolved', updated_at = ?
         WHERE id = ?`,
        [feedback || 'Resolution confirmed by citizen.', ts, existing.id]
      );
      await db.run(
        `INSERT INTO complaint_updates (complaint_id, actor_id, actor_name, actor_role, status, note, created_at)
         VALUES (?, ?, ?, 'citizen', 'Resolved', ?, ?)`,
        [
          existing.id,
          req.user.id,
          req.user.name,
          `Citizen confirmed resolution${feedback ? `: "${feedback}"` : '.'}`,
          ts,
        ]
      );
    } else {
      await db.run(
        `UPDATE complaints
         SET citizen_confirmed = 0, citizen_feedback = ?, status = 'Reopened', resolved_at = NULL, updated_at = ?
         WHERE id = ?`,
        [feedback || 'Citizen reported the issue still remains.', ts, existing.id]
      );
      await db.run(
        `INSERT INTO complaint_updates (complaint_id, actor_id, actor_name, actor_role, status, note, created_at)
         VALUES (?, ?, ?, 'citizen', 'Reopened', ?, ?)`,
        [
          existing.id,
          req.user.id,
          req.user.name,
          `Citizen reopened complaint — issue remains${feedback ? `: "${feedback}"` : '.'}`,
          ts,
        ]
      );

      // Alert department staff
      const staffUsers = await db.all(
        "SELECT id FROM users WHERE role = 'admin' OR (role = 'staff' AND department_id = ?)",
        [existing.department_id]
      );
      for (const s of staffUsers) {
        await db.run(
          `INSERT INTO notifications (user_id, complaint_id, complaint_code, title, message, type, is_read, created_at)
           VALUES (?, ?, ?, ?, ?, 'reopened', 0, ?)`,
          [
            s.id,
            existing.id,
            existing.complaint_code,
            `${existing.complaint_code} reopened by citizen`,
            feedback || 'The citizen reported that the issue has not been fully resolved.',
            ts,
          ]
        );
      }
    }

    const updated = await db.get(
      `SELECT c.*, d.name AS department_name, d.code AS department_code, d.color AS department_color,
              u.name AS citizen_name
       FROM complaints c
       JOIN departments d ON d.id = c.department_id
       JOIN users u ON u.id = c.citizen_id
       WHERE c.id = ?`,
      [existing.id]
    );
    const updates = await db.all(
      'SELECT * FROM complaint_updates WHERE complaint_id = ? ORDER BY id ASC',
      [existing.id]
    );

    res.json({ complaint: formatComplaint(updated), updates });
  } catch (err) {
    console.error('[complaints/confirm]', err);
    res.status(500).json({ error: 'Failed to record confirmation.' });
  }
});

module.exports = router;
