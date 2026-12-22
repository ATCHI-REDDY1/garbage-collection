const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');
const config = require('../backend/src/config');

const TABLES = [
  'departments',
  'users',
  'staff',
  'complaints',
  'complaint_updates',
  'notifications',
];

function publicPhotoUrl(filename) {
  const bucket = encodeURIComponent(config.SUPABASE_STORAGE_BUCKET);
  return `${config.SUPABASE_URL}/storage/v1/object/public/${bucket}/${encodeURIComponent(filename)}`;
}

async function uploadPhoto(filename) {
  const localPath = path.join(config.UPLOAD_DIR, filename);
  if (!fs.existsSync(localPath)) {
    throw new Error(`Photo referenced by the database is missing: ${localPath}`);
  }
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required to migrate photos.');
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = ext === '.jpg' || ext === '.jpeg'
    ? 'image/jpeg'
    : ext === '.png'
      ? 'image/png'
      : ext === '.webp'
        ? 'image/webp'
        : 'image/gif';
  const bucket = encodeURIComponent(config.SUPABASE_STORAGE_BUCKET);
  const objectName = encodeURIComponent(filename);
  const headers = {
    apikey: config.SUPABASE_SERVICE_ROLE_KEY,
    'Content-Type': contentType,
    'x-upsert': 'true',
  };
  if (!config.SUPABASE_SERVICE_ROLE_KEY.startsWith('sb_')) {
    headers.Authorization = `Bearer ${config.SUPABASE_SERVICE_ROLE_KEY}`;
  }
  const response = await fetch(
    `${config.SUPABASE_URL}/storage/v1/object/${bucket}/${objectName}`,
    {
      method: 'POST',
      headers,
      body: fs.readFileSync(localPath),
    }
  );
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Photo upload failed (${response.status}): ${details}`);
  }
  return publicPhotoUrl(filename);
}

async function main() {
  if (!config.DATABASE_URL) {
    throw new Error('Set DATABASE_URL to your Supabase Postgres connection string.');
  }
  if (!fs.existsSync(config.SQLITE_PATH)) {
    throw new Error(`SQLite database not found: ${config.SQLITE_PATH}`);
  }

  const source = new DatabaseSync(config.SQLITE_PATH, { readOnly: true });
  const pool = new Pool({
    connectionString: config.DATABASE_URL,
    max: 1,
    connectionTimeoutMillis: 10000,
  });

  try {
    const counts = await Promise.all(
      TABLES.map(async (table) => {
        const result = await pool.query(`SELECT COUNT(*) AS count FROM ${table}`);
        return { table, count: Number(result.rows[0].count) };
      })
    );
    const populated = counts.filter(({ count }) => count > 0);
    if (populated.length) {
      throw new Error(
        `Supabase tables must be empty before migration. Non-empty tables: ${
          populated.map(({ table, count }) => `${table} (${count})`).join(', ')
        }`
      );
    }

    await pool.query('BEGIN');
    let total = 0;
    for (const table of TABLES) {
      const rows = source.prepare(`SELECT * FROM ${table}`).all();
      for (const row of rows) {
        if (table === 'complaints' && typeof row.photo_url === 'string' && row.photo_url.startsWith('/uploads/')) {
          const filename = path.basename(row.photo_url);
          row.photo_url = await uploadPhoto(filename);
        }

        const columns = Object.keys(row);
        if (!columns.length) continue;
        const columnSql = columns.map((column) => `"${column.replace(/"/g, '""')}"`).join(', ');
        const placeholders = columns.map((_, index) => `$${index + 1}`).join(', ');
        await pool.query(
          `INSERT INTO ${table} (${columnSql}) VALUES (${placeholders})`,
          columns.map((column) => row[column])
        );
        total += 1;
      }
      console.log(`[migration] ${table}: ${rows.length} rows`);
    }

    for (const table of TABLES.filter((name) => name !== 'staff')) {
      await pool.query(
        `SELECT setval(
           pg_get_serial_sequence('${table}', 'id'),
           GREATEST(COALESCE(MAX(id), 1), 1),
           COUNT(*) > 0
         ) FROM ${table}`
      );
    }
    await pool.query('COMMIT');
    console.log(`[migration] Complete: ${total} rows copied to Supabase.`);
  } catch (error) {
    await pool.query('ROLLBACK');
    throw error;
  } finally {
    source.close();
    await pool.end();
  }
}

main().catch((error) => {
  console.error('[migration] Failed:', error.message);
  process.exitCode = 1;
});
