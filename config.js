const fs = require('fs');
const path = require('path');

// Minimal .env loader (avoids extra dotenv dependency)
function loadEnvFile() {
  const envPath = path.resolve(__dirname, '../../.env');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line.slice(eqIndex + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnvFile();

const ROOT_DIR = path.resolve(__dirname, '../..');

module.exports = {
  PORT: Number(process.env.PORT || 5000),
  NODE_ENV: process.env.NODE_ENV || 'development',
  JWT_SECRET: process.env.JWT_SECRET || 'civic-pulse-dev-secret-key-2026',
  ADMIN_SETUP_KEY: process.env.ADMIN_SETUP_KEY || '',
  SEED_DEMO_USERS: process.env.SEED_DEMO_USERS === 'true',
  SEED_DEMO_COMPLAINTS: process.env.SEED_DEMO_COMPLAINTS === 'true',
  DB_MODE: (process.env.DB_MODE || 'sqlite').toLowerCase(),
  DATABASE_URL: process.env.DATABASE_URL || '',
  SUPABASE_URL: (process.env.SUPABASE_URL || '').replace(/\/$/, ''),
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || '',
  SUPABASE_STORAGE_BUCKET: process.env.SUPABASE_STORAGE_BUCKET || 'civic-uploads',
  SQLITE_PATH: process.env.SQLITE_PATH
    ? path.resolve(ROOT_DIR, process.env.SQLITE_PATH)
    : path.resolve(ROOT_DIR, 'database/data/civic.db'),
  MYSQL: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'civic_grievance',
  },
  PYTHON_BIN: process.env.PYTHON_BIN || 'python',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || '',
  UPLOAD_DIR: path.resolve(ROOT_DIR, 'backend/uploads'),
  CLIENT_DIST: path.resolve(ROOT_DIR, 'frontend/dist'),
  AI_SCRIPT: path.resolve(ROOT_DIR, 'ai_service/classifier.py'),
};
