'use strict';
const { loadConfig } = require('./config');
const { openDb } = require('./db');
const { createApp } = require('./app');

const config = loadConfig();
const db = openDb(config.databasePath);
const app = createApp({ config, db });

if (config.sessionSecretGenerated) {
  console.warn('Hinweis: SESSION_SECRET nicht gesetzt – es wird ein zufälliges Secret verwendet (nur Entwicklung).');
}

const server = app.listen(config.port, config.host, () => {
  console.log(`F18 Cockpit läuft auf http://${config.host}:${config.port} (${config.env})`);
  console.log(`Datenbank: ${config.databasePath}`);
  console.log(`Websites:  ${config.sitesRoot}${config.previewSites ? '  (Vorschau unter /vorschau/<kurzname>/ aktiv)' : ''}`);
});

function shutdown() {
  server.close(() => { db.close(); process.exit(0); });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
