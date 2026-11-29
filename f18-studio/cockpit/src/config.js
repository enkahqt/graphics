'use strict';
/*
 * Konfiguration aus Umgebungsvariablen. Optional wird eine .env-Datei geladen
 * (Pfad über ENV_FILE, Standard: .env im Cockpit-Ordner). Bereits gesetzte
 * Umgebungsvariablen haben Vorrang vor der Datei.
 */
const fs = require('node:fs');
const path = require('node:path');
const util = require('node:util');

const APP_DIR = path.resolve(__dirname, '..');

function loadEnvFile(file) {
  const p = path.resolve(APP_DIR, file);
  if (!fs.existsSync(p)) return false;
  const parsed = util.parseEnv(fs.readFileSync(p, 'utf8'));
  for (const [k, v] of Object.entries(parsed)) {
    if (process.env[k] === undefined) process.env[k] = v;
  }
  return true;
}

function bool(v, def = false) {
  if (v === undefined || v === '') return def;
  return /^(1|true|yes|ja|on)$/i.test(String(v).trim());
}

function int(v, def) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : def;
}

/**
 * Baut die Konfiguration. `overrides` wird in Tests genutzt.
 */
function loadConfig(overrides = {}, { readEnvFile = true } = {}) {
  if (readEnvFile) loadEnvFile(process.env.ENV_FILE || '.env');
  const env = process.env;
  const production = (overrides.env || env.NODE_ENV) === 'production';

  const cfg = {
    env: env.NODE_ENV || 'development',
    production,
    host: env.HOST || '127.0.0.1',
    port: int(env.PORT, 3000),
    databasePath: path.resolve(APP_DIR, env.DATABASE_PATH || 'data/cockpit.db'),
    sitesRoot: path.resolve(APP_DIR, env.SITES_ROOT || 'sites'),
    sessionSecret: env.SESSION_SECRET || '',
    sessionDays: int(env.SESSION_DAYS, 14),
    cookieSecure: bool(env.COOKIE_SECURE, production),
    trustProxy: env.TRUST_PROXY === undefined ? (production ? 1 : false) : (/^\d+$/.test(env.TRUST_PROXY) ? int(env.TRUST_PROXY) : bool(env.TRUST_PROXY)),
    uploadMaxMb: int(env.UPLOAD_MAX_MB, 10),
    imageMaxWidth: int(env.IMAGE_MAX_WIDTH, 1600),
    previewSites: bool(env.PREVIEW_SITES, false),
    loginMaxAttempts: int(env.LOGIN_MAX_ATTEMPTS, 10),
    loginWindowMinutes: int(env.LOGIN_WINDOW_MINUTES, 15),
    timeZone: env.TZ_DISPLAY || 'Europe/Berlin',
    appName: 'F18 Cockpit',
    ...overrides,
  };

  if (overrides.databasePath) cfg.databasePath = path.resolve(overrides.databasePath);
  if (overrides.sitesRoot) cfg.sitesRoot = path.resolve(overrides.sitesRoot);

  if (!cfg.sessionSecret || cfg.sessionSecret.length < 32) {
    if (cfg.production) {
      throw new Error('SESSION_SECRET fehlt oder ist kürzer als 32 Zeichen. Bitte in der .env setzen (z. B. `openssl rand -hex 32`).');
    }
    // Entwicklung: zufälliges Secret pro Start (Sessions überleben keinen Neustart)
    cfg.sessionSecret = cfg.sessionSecret || require('node:crypto').randomBytes(32).toString('hex');
    cfg.sessionSecretGenerated = true;
  }
  return cfg;
}

module.exports = { loadConfig, loadEnvFile, APP_DIR };
