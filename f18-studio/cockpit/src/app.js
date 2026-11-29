'use strict';
const path = require('node:path');
const express = require('express');
const multer = require('multer');
const { createStore } = require('./store');
const { createAuth, createRateLimiter } = require('./auth');
const { layout, emptyState } = require('./views/layout');
const { html } = require('./html');

const ALLOWED_UPLOAD_MIME = ['image/jpeg', 'image/png', 'image/webp'];

function createApp({ config, db }) {
  const store = createStore(db, config);
  const auth = createAuth(db, store, config);
  const loginLimiter = createRateLimiter({ max: config.loginMaxAttempts, windowMs: config.loginWindowMinutes * 60 * 1000 });

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.locals.config = config;
  app.locals.store = store;
  app.locals.auth = auth;
  app.locals.loginLimiter = loginLimiter;

  const renderError = (req, status, title, text) => layout(req, {
    title, flash: null,
    body: html`<div class="${req.user ? '' : 'errorpage'}"><section class="card card--narrow"><div class="card__body">
      ${emptyState({ iconName: status === 403 ? 'alert' : status === 404 ? 'search' : 'alert', title, text: html`<span class="eyebrow">Fehler ${status}</span><br>${text}`, action: html`<a class="btn btn--primary" href="/">Zur Übersicht</a>` })}
    </div></section></div>`,
  });
  app.locals.renderError = renderError;

  // Sicherheits-Header
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    });
    if (config.production) res.set('Strict-Transport-Security', 'max-age=31536000');
    next();
  });

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: config.production ? '7d' : 0, dotfiles: 'deny' }));

  app.use(auth.sessionMiddleware);

  // Formulardaten: urlencoded, multipart (nur ein Bild im Feld „bild“)
  app.use(express.urlencoded({ extended: false, limit: '200kb', parameterLimit: 2000 }));
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.uploadMaxMb * 1024 * 1024, files: 1, fields: 50, fieldSize: 20000 },
    fileFilter: (req, file, cb) => {
      if (!ALLOWED_UPLOAD_MIME.includes(file.mimetype)) {
        req.uploadError = 'Bitte nur Bilder im Format JPG, PNG oder WebP hochladen.';
        return cb(null, false);
      }
      cb(null, true);
    },
  }).single('bild');
  app.use((req, res, next) => {
    if (!req.is('multipart/form-data')) return next();
    upload(req, res, (err) => {
      if (err) {
        req.uploadError = err.code === 'LIMIT_FILE_SIZE'
          ? `Das Bild ist zu groß (höchstens ${config.uploadMaxMb} MB).`
          : 'Das Bild konnte nicht hochgeladen werden.';
        req.file = undefined;
        if (err.code !== 'LIMIT_FILE_SIZE') req.body = req.body || {};
      }
      next();
    });
  });
  app.use(auth.csrfCheck);

  app.use((req, res, next) => {
    res.render = (opts) => res.send(layout(req, opts));
    next();
  });

  // Routen
  require('./routes/auth')(app, { store, auth, config, loginLimiter });
  require('./routes/admin')(app, { store, auth, config });
  require('./routes/site')(app, { store, config });
  require('./routes/status')(app, { store, config });
  require('./routes/news')(app, { store, config });
  require('./routes/tournaments')(app, { store, config });
  require('./routes/hours')(app, { store, config });

  app.use((req, res) => {
    res.status(404).send(renderError(req, 404, 'Seite nicht gefunden', 'Diese Adresse gibt es im Cockpit nicht.'));
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) console.error(err);
    const text = status === 403 ? 'Dafür fehlen Ihnen die Rechte.' : status >= 500 ? 'Es ist ein unerwarteter Fehler aufgetreten. Bitte versuchen Sie es noch einmal oder melden Sie sich bei F18 Studio.' : (err.expose ? err.message : 'Die Anfrage war ungültig.');
    res.status(status).send(renderError(req, status, status === 403 ? 'Kein Zugriff' : status === 404 ? 'Nicht gefunden' : 'Fehler', text));
  });

  return app;
}

module.exports = { createApp };
