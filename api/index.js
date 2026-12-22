const { createApp } = require('../backend/src/app');

let appPromise;

module.exports = async function handler(req, res) {
  if (!appPromise) appPromise = createApp();
  try {
    const app = await appPromise;
    app(req, res);
  } catch (error) {
    console.error('[serverless] Application initialization failed:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Application initialization failed.' }));
  }
};
