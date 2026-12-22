const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const config = require('./config');
const { initDb, getEngine } = require('../../database');
const { seedDatabase } = require('../../database/seed');

const authRoutes = require('./routes/auth');
const staffRoutes = require('./routes/staff');
const deptRoutes = require('./routes/departments');
const aiRoutes = require('./routes/ai');
const complaintRoutes = require('./routes/complaints');
const notificationRoutes = require('./routes/notifications');
const analyticsRoutes = require('./routes/analytics');

async function createApp() {
  await initDb();
  await seedDatabase();
  if (config.DB_MODE !== 'supabase') {
    fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
  }

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '8mb' }));

  app.use('/uploads', express.static(config.UPLOAD_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'CivicPulse AI Grievance System',
      db_engine: getEngine(),
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/departments', deptRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/analytics', analyticsRoutes);

  if (fs.existsSync(config.CLIENT_DIST)) {
    app.use(express.static(config.CLIENT_DIST));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({ error: 'API route not found.' });
      }
      res.sendFile(path.join(config.CLIENT_DIST, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        message: 'CivicPulse API server is running. Build client with `npm run build` or run `npm run dev:client`.',
      });
    });
  }

  return app;
}

module.exports = { createApp };
