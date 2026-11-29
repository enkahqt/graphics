'use strict';
const fs = require('node:fs');
const path = require('node:path');
const Database = require('better-sqlite3');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS sites (
  id           INTEGER PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  domain       TEXT NOT NULL DEFAULT '',
  public_url   TEXT NOT NULL DEFAULT '',
  root_dir     TEXT NOT NULL,
  output_file  TEXT NOT NULL,
  format       TEXT NOT NULL CHECK (format IN ('js-global','json','gcrr-status-v2')),
  global_name  TEXT NOT NULL DEFAULT '',
  extra_file   TEXT NOT NULL DEFAULT '',
  extra_format TEXT NOT NULL DEFAULT 'js-global' CHECK (extra_format IN ('js-global','json')),
  extra_global_name TEXT NOT NULL DEFAULT '',
  upload_dir   TEXT NOT NULL DEFAULT 'assets/uploads',
  modules      TEXT NOT NULL DEFAULT '[]',
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY,
  email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name           TEXT NOT NULL DEFAULT '',
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL CHECK (role IN ('admin','club')),
  site_id        INTEGER REFERENCES sites(id) ON DELETE SET NULL,
  modules        TEXT NOT NULL DEFAULT '[]',
  active         INTEGER NOT NULL DEFAULT 1,
  created_at     TEXT NOT NULL,
  last_login_at  TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id            TEXT PRIMARY KEY,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL,
  last_seen_at  TEXT NOT NULL,
  flash         TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS content (
  site_id     INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  module      TEXT NOT NULL,
  data        TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  updated_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  PRIMARY KEY (site_id, module)
);

CREATE TABLE IF NOT EXISTS versions (
  id          INTEGER PRIMARY KEY,
  site_id     INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  module      TEXT NOT NULL,
  data        TEXT NOT NULL,
  summary     TEXT NOT NULL,
  user_id     INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_name   TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS versions_site ON versions(site_id, id DESC);
`;

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(SCHEMA);
  return db;
}

const now = () => new Date().toISOString();

module.exports = { openDb, now };
