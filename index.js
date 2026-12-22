const config = require('./config');
const { getEngine } = require('../../database');
const { createApp } = require('./app');

async function start() {
  const app = await createApp();
  app.listen(config.PORT, () => {
    console.log(`[server] CivicPulse listening on http://localhost:${config.PORT} (db: ${getEngine()})`);
  });
}

start().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
