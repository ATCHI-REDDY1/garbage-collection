const fs = require('fs');
const path = require('path');
const config = require('../backend/src/config');

let adapter = null;
let activeEngine = 'sqlite';

function nowIso() {
  return new Date().toISOString();
}

async function syncStaffAssignments(db) {
  const rows = await db.all(
    `SELECT u.id, u.name, u.department_id, u.created_at
     FROM users u
     LEFT JOIN staff s ON s.user_id = u.id
     WHERE u.role = 'staff' AND u.department_id IS NOT NULL AND s.user_id IS NULL`
  );
  for (const row of rows) {
    await db.run(
      `INSERT INTO staff (user_id, staff_name, department_id, created_at)
       VALUES (?, ?, ?, ?)`,
      [row.id, row.name, row.department_id, row.created_at]
    );
  }
}

function createSqliteAdapter(dbPath) {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  const initSchema = () => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS departments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL UNIQUE,
        category TEXT NOT NULL,
        description TEXT NOT NULL,
        sla_hours INTEGER NOT NULL DEFAULT 48,
        contact_email TEXT NOT NULL,
        color TEXT NOT NULL DEFAULT '#0f766e',
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        phone TEXT,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'citizen',
        department_id INTEGER,
        created_at TEXT NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS staff (
        user_id INTEGER PRIMARY KEY,
        staff_name TEXT NOT NULL,
        department_id INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (department_id) REFERENCES departments(id)
      );

      CREATE TABLE IF NOT EXISTS complaints (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        complaint_code TEXT NOT NULL UNIQUE,
        citizen_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        department_id INTEGER NOT NULL,
        priority TEXT NOT NULL DEFAULT 'Medium',
        status TEXT NOT NULL DEFAULT 'Submitted',
        location_address TEXT NOT NULL,
        latitude REAL,
        longitude REAL,
        location_source TEXT NOT NULL DEFAULT 'address',
        photo_url TEXT,
        ai_category TEXT,
        ai_department TEXT,
        ai_priority TEXT,
        ai_confidence INTEGER,
        ai_reason TEXT,
        ai_keywords TEXT,
        ai_engine TEXT,
        resolution_note TEXT,
        citizen_confirmed INTEGER,
        citizen_feedback TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        resolved_at TEXT,
        FOREIGN KEY (citizen_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (department_id) REFERENCES departments(id)
      );

      CREATE TABLE IF NOT EXISTS complaint_updates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        complaint_id INTEGER NOT NULL,
        actor_id INTEGER,
        actor_name TEXT NOT NULL,
        actor_role TEXT NOT NULL,
        status TEXT NOT NULL,
        note TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        complaint_id INTEGER,
        complaint_code TEXT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'status',
        is_read INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
      CREATE INDEX IF NOT EXISTS idx_staff_department ON staff(department_id);
      CREATE INDEX IF NOT EXISTS idx_complaints_priority ON complaints(priority);
      CREATE INDEX IF NOT EXISTS idx_complaints_department ON complaints(department_id);
      CREATE INDEX IF NOT EXISTS idx_complaints_citizen ON complaints(citizen_id);
      CREATE INDEX IF NOT EXISTS idx_updates_complaint ON complaint_updates(complaint_id);
      CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    `);
  };

  return {
    engine: 'sqlite',
    init: async () => { initSchema(); },
    all: async (sql, params = []) => db.prepare(sql).all(...params),
    get: async (sql, params = []) => db.prepare(sql).get(...params) || null,
    run: async (sql, params = []) => {
      const info = db.prepare(sql).run(...params);
      return { insertId: Number(info.lastInsertRowid), changes: Number(info.changes) };
    },
    close: async () => { db.close(); },
  };
}

async function createMysqlAdapter() {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: config.MYSQL.host,
    port: config.MYSQL.port,
    user: config.MYSQL.user,
    password: config.MYSQL.password,
    database: config.MYSQL.database,
    waitForConnections: true,
    connectionLimit: 10,
  });

  // Verify connection
  const conn = await pool.getConnection();
  try {
    await conn.ping();
    await conn.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        code VARCHAR(16) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL UNIQUE,
        category VARCHAR(120) NOT NULL,
        description VARCHAR(255) NOT NULL,
        sla_hours INT NOT NULL DEFAULT 48,
        contact_email VARCHAR(160) NOT NULL,
        color VARCHAR(24) NOT NULL DEFAULT '#0f766e',
        created_at VARCHAR(40) NOT NULL
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(160) NOT NULL UNIQUE,
        phone VARCHAR(40) NULL,
        password_hash VARCHAR(255) NOT NULL,
        role ENUM('citizen', 'staff', 'admin') NOT NULL DEFAULT 'citizen',
        department_id INT NULL,
        created_at VARCHAR(40) NOT NULL,
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS staff (
        user_id INT PRIMARY KEY,
        staff_name VARCHAR(120) NOT NULL,
        department_id INT NOT NULL,
        created_at VARCHAR(40) NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (department_id) REFERENCES departments(id),
        INDEX idx_staff_department (department_id)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS complaints (
        id INT AUTO_INCREMENT PRIMARY KEY,
        complaint_code VARCHAR(32) NOT NULL UNIQUE,
        citizen_id INT NOT NULL,
        title VARCHAR(180) NOT NULL,
        description TEXT NOT NULL,
        category VARCHAR(120) NOT NULL,
        department_id INT NOT NULL,
        priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
        status ENUM('Submitted', 'Assigned', 'In Progress', 'Resolved', 'Reopened') NOT NULL DEFAULT 'Submitted',
        location_address VARCHAR(255) NOT NULL,
        latitude DOUBLE NULL,
        longitude DOUBLE NULL,
        location_source VARCHAR(32) NOT NULL DEFAULT 'address',
        photo_url VARCHAR(255) NULL,
        ai_category VARCHAR(120) NULL,
        ai_department VARCHAR(120) NULL,
        ai_priority ENUM('Low', 'Medium', 'High') NULL,
        ai_confidence INT NULL,
        ai_reason TEXT NULL,
        ai_keywords TEXT NULL,
        ai_engine VARCHAR(64) NULL,
        resolution_note TEXT NULL,
        citizen_confirmed TINYINT(1) NULL,
        citizen_feedback TEXT NULL,
        created_at VARCHAR(40) NOT NULL,
        updated_at VARCHAR(40) NOT NULL,
        resolved_at VARCHAR(40) NULL,
        FOREIGN KEY (citizen_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (department_id) REFERENCES departments(id)
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS complaint_updates (
        id INT AUTO_INCREMENT PRIMARY KEY,
        complaint_id INT NOT NULL,
        actor_id INT NULL,
        actor_name VARCHAR(120) NOT NULL,
        actor_role VARCHAR(32) NOT NULL,
        status VARCHAR(32) NOT NULL,
        note TEXT NOT NULL,
        created_at VARCHAR(40) NOT NULL,
        FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
      );
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        complaint_id INT NULL,
        complaint_code VARCHAR(32) NULL,
        title VARCHAR(180) NOT NULL,
        message TEXT NOT NULL,
        type VARCHAR(32) NOT NULL DEFAULT 'status',
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at VARCHAR(40) NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);
  } finally {
    conn.release();
  }

  return {
    engine: 'mysql',
    init: async () => {},
    all: async (sql, params = []) => {
      const [rows] = await pool.execute(sql, params);
      return rows;
    },
    get: async (sql, params = []) => {
      const [rows] = await pool.execute(sql, params);
      return rows[0] || null;
    },
    run: async (sql, params = []) => {
      const [result] = await pool.execute(sql, params);
      return { insertId: Number(result.insertId || 0), changes: Number(result.affectedRows || 0) };
    },
    close: async () => { await pool.end(); },
  };
}

async function createSupabaseAdapter() {
  if (!config.DATABASE_URL) {
    throw new Error('DATABASE_URL must be set when DB_MODE=supabase.');
  }
  const { Pool } = require('pg');
  const pool = new Pool({
    connectionString: config.DATABASE_URL,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000,
  });
  await pool.query('SELECT 1');

  function toPostgresPlaceholders(sql) {
    let index = 0;
    return sql.replace(/\?/g, () => `$${++index}`);
  }

  return {
    engine: 'supabase',
    init: async () => {},
    all: async (sql, params = []) => {
      const result = await pool.query(toPostgresPlaceholders(sql), params);
      return result.rows;
    },
    get: async (sql, params = []) => {
      const result = await pool.query(toPostgresPlaceholders(sql), params);
      return result.rows[0] || null;
    },
    run: async (sql, params = []) => {
      const insert = sql.match(/^\s*INSERT\s+INTO\s+([a-z_]+)/i);
      let query = toPostgresPlaceholders(sql);
      if (insert && !/\bRETURNING\b/i.test(sql)) {
        query += insert[1].toLowerCase() === 'staff' ? ' RETURNING user_id' : ' RETURNING id';
      }
      const result = await pool.query(query, params);
      const insertedRow = result.rows[0] || {};
      return {
        insertId: Number(insertedRow.id || insertedRow.user_id || 0),
        changes: Number(result.rowCount || 0),
      };
    },
    close: async () => { await pool.end(); },
  };
}

async function initDb() {
  if (adapter) return adapter;

  if (config.DB_MODE === 'supabase') {
    adapter = await createSupabaseAdapter();
    activeEngine = 'supabase';
    console.log('[db] Connected to Supabase Postgres');
  }

  if (config.DB_MODE === 'mysql') {
    try {
      adapter = await createMysqlAdapter();
      activeEngine = 'mysql';
      console.log(`[db] Connected to MySQL (${config.MYSQL.host}:${config.MYSQL.port}/${config.MYSQL.database})`);
    } catch (err) {
      console.warn(`[db] MySQL unavailable (${err.message}). Falling back to SQLite at ${config.SQLITE_PATH}`);
    }
  }

  if (!adapter && config.DB_MODE === 'sqlite') {
    adapter = createSqliteAdapter(config.SQLITE_PATH);
    await adapter.init();
    activeEngine = 'sqlite';
    console.log(`[db] Connected to SQLite (${config.SQLITE_PATH})`);
  }
  if (!adapter) {
    throw new Error(`Unsupported database mode: ${config.DB_MODE}`);
  }

  await syncStaffAssignments(adapter);
  return adapter;
}

function getDb() {
  if (!adapter) throw new Error('Database has not been initialized yet.');
  return adapter;
}

function getEngine() {
  return activeEngine;
}

module.exports = { initDb, getDb, getEngine, nowIso };
