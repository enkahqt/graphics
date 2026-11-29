'use strict';
/*
 * Anmeldung, Sessions, CSRF-Schutz und Login-Rate-Limit.
 *
 * Sessions: zufällige 32-Byte-ID im Cookie, in der Datenbank nur als SHA-256
 * gespeichert. CSRF: Token = HMAC(SESSION_SECRET, Session-ID bzw. Vor-Login-Cookie),
 * wird in jedem Formular als verstecktes Feld _csrf mitgeschickt.
 */
const crypto = require('node:crypto');
const argon2 = require('argon2');
const { now } = require('./db');

const SID_COOKIE = 'f18c_sid';
const PRE_COOKIE = 'f18c_pre';

const ARGON_OPTS = { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };
const hashPassword = (pw) => argon2.hash(pw, ARGON_OPTS);
const verifyPassword = async (hash, pw) => {
  try { return await argon2.verify(hash, pw); } catch { return false; }
};
let dummyHash; // für gleichmäßige Antwortzeiten bei unbekannter E-Mail
async function dummyVerify(pw) {
  dummyHash = dummyHash || (await hashPassword('dummy-password-für-zeitausgleich'));
  await verifyPassword(dummyHash, pw);
  return false;
}

function passwordProblem(pw) {
  if (typeof pw !== 'string' || pw.length < 10) return 'Das Passwort muss mindestens 10 Zeichen lang sein.';
  if (pw.length > 200) return 'Das Passwort ist zu lang.';
  return null;
}

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const randomToken = () => crypto.randomBytes(32).toString('base64url');

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k && !(k in out)) { try { out[k] = decodeURIComponent(v); } catch { out[k] = v; } }
  }
  return out;
}

function timingSafeEqualStr(a, b) {
  const ba = Buffer.from(String(a)); const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** Einfaches In-Memory-Rate-Limit (gleitendes Fenster) für Login-Versuche. */
function createRateLimiter({ max, windowMs }) {
  const hits = new Map();
  const prune = (key, t) => {
    const arr = (hits.get(key) || []).filter((x) => t - x < windowMs);
    if (arr.length) hits.set(key, arr); else hits.delete(key);
    return arr;
  };
  setInterval(() => { const t = Date.now(); for (const k of hits.keys()) prune(k, t); }, 60_000).unref();
  return {
    blocked(keys) { const t = Date.now(); return keys.some((k) => prune(k, t).length >= max); },
    hit(keys) { const t = Date.now(); for (const k of keys) { const a = prune(k, t); a.push(t); hits.set(k, a); } },
    reset(keys) { for (const k of keys) hits.delete(k); },
  };
}

function createAuth(db, store, config) {
  const q = {
    get: db.prepare('SELECT * FROM sessions WHERE id = ? AND expires_at > ?'),
    insert: db.prepare('INSERT INTO sessions (id,user_id,created_at,expires_at,last_seen_at) VALUES (?,?,?,?,?)'),
    touch: db.prepare('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?'),
    del: db.prepare('DELETE FROM sessions WHERE id = ?'),
    delUser: db.prepare('DELETE FROM sessions WHERE user_id = ?'),
    delUserExcept: db.prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?'),
    setFlash: db.prepare('UPDATE sessions SET flash = ? WHERE id = ?'),
    purge: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
  };
  const lifetimeMs = config.sessionDays * 24 * 3600 * 1000;
  const expiry = () => new Date(Date.now() + lifetimeMs).toISOString();

  const cookieOpts = (maxAgeMs) => ({
    httpOnly: true, sameSite: 'lax', secure: config.cookieSecure, path: '/', maxAge: maxAgeMs,
  });

  const csrfFor = (raw) => crypto.createHmac('sha256', config.sessionSecret).update('csrf:' + raw).digest('base64url');

  /** Middleware: Session laden, req.user / req.csrfToken setzen. */
  function sessionMiddleware(req, res, next) {
    const cookies = parseCookies(req.headers.cookie);
    req.cookies = cookies;
    const raw = cookies[SID_COOKIE];
    if (raw && raw.length < 100) {
      const id = sha256(raw);
      const s = q.get.get(id, now());
      if (s) {
        const user = store.getUserById(s.user_id);
        if (user && user.active) {
          req.session = s;
          req.sessionRaw = raw;
          req.user = user;
          // höchstens alle 5 Minuten verlängern
          if (Date.now() - Date.parse(s.last_seen_at) > 5 * 60 * 1000) {
            q.touch.run(now(), expiry(), id);
            res.cookie(SID_COOKIE, raw, cookieOpts(lifetimeMs));
          }
        } else {
          q.del.run(id);
        }
      }
    }
    // CSRF-Basis: Session oder (vor dem Login) eigenes Zufalls-Cookie
    let base = req.sessionRaw;
    if (!base) {
      base = cookies[PRE_COOKIE];
      if (!base || base.length > 100) {
        base = randomToken();
        res.cookie(PRE_COOKIE, base, { ...cookieOpts(2 * 3600 * 1000), sameSite: 'strict' });
      }
      req.preRaw = base;
    }
    req.csrfToken = csrfFor(base);

    req.flash = (type, message, link) => {
      if (req.session) q.setFlash.run(JSON.stringify({ type, message, link }), req.session.id);
    };
    req.takeFlash = () => {
      if (!req.session || !req.session.flash) return null;
      q.setFlash.run(null, req.session.id);
      try { return JSON.parse(req.session.flash); } catch { return null; }
    };
    next();
  }

  /** CSRF-Prüfung für alle schreibenden Anfragen. */
  function csrfCheck(req, res, next) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const sent = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
    if (!sent || !timingSafeEqualStr(sent, req.csrfToken)) {
      res.status(403);
      return res.send(res.app.locals.renderError(req, 403, 'Sicherheitsprüfung fehlgeschlagen', 'Das Formular war abgelaufen oder ungültig. Bitte laden Sie die Seite neu und versuchen Sie es noch einmal.'));
    }
    next();
  }

  function startSession(res, user) {
    const raw = randomToken();
    const ts = now();
    q.insert.run(sha256(raw), user.id, ts, expiry(), ts);
    res.cookie(SID_COOKIE, raw, cookieOpts(lifetimeMs));
    res.clearCookie(PRE_COOKIE, { path: '/' });
    store.touchLogin(user.id);
    if (Math.random() < 0.05) q.purge.run(now());
    return raw;
  }

  function endSession(req, res) {
    if (req.session) q.del.run(req.session.id);
    res.clearCookie(SID_COOKIE, { path: '/' });
  }

  return {
    sessionMiddleware, csrfCheck, startSession, endSession,
    revokeUserSessions: (userId) => q.delUser.run(userId),
    revokeOtherSessions: (userId, sessionId) => q.delUserExcept.run(userId, sessionId),
  };
}

module.exports = {
  createAuth, createRateLimiter, hashPassword, verifyPassword, dummyVerify, passwordProblem, parseCookies, SID_COOKIE, PRE_COOKIE,
};
