'use strict';
const { html, csrfField, errorList } = require('../views/layout');
const { verifyPassword, dummyVerify, hashPassword, passwordProblem } = require('../auth');
const { requireLogin } = require('../guards');

/** Nur interne Pfade als Weiterleitungsziel zulassen. */
function safeNext(v) {
  const s = String(v || '');
  return /^\/(?![\/\\])[^\s]*$/.test(s) && !s.startsWith('/login') ? s : '/';
}

module.exports = function authRoutes(app, { store, auth, loginLimiter }) {
  function loginPage(req, res, { error, email = '', status = 200 } = {}) {
    res.status(status).render({
      title: 'Anmelden', bare: true, flash: null,
      body: html`<section class="login">
        <div class="login__brand"><span class="brand__mark brand__mark--lg">F18</span><span class="login__title">Cockpit</span></div>
        <div class="card login__card">
          <h1>Anmelden</h1>
          <p class="muted">Hier pflegen Sie Platzstatus, News und Termine Ihrer Club-Website.</p>
          ${error ? html`<div class="flash flash--error" role="alert"><p>${error}</p></div>` : ''}
          <form method="post" action="/login" class="stack">
            ${csrfField(req)}
            <input type="hidden" name="weiter" value="${safeNext(req.query.weiter || req.body?.weiter)}">
            <label class="field"><span>E-Mail-Adresse</span>
              <input type="email" name="email" value="${email}" autocomplete="username" required autofocus inputmode="email"></label>
            <label class="field"><span>Passwort</span>
              <input type="password" name="password" autocomplete="current-password" required></label>
            <button class="btn btn--primary btn--block" type="submit">Anmelden</button>
          </form>
          <p class="muted small">Passwort vergessen? Bitte wenden Sie sich an F18 Studio.</p>
        </div>
        <p class="login__foot">F18 Studio · Design &amp; Fotografie für Golfclubs</p>
      </section>`,
    });
  }

  app.get('/login', (req, res) => {
    if (req.user) return res.redirect(303, '/');
    loginPage(req, res);
  });

  app.post('/login', async (req, res) => {
    const email = String(req.body.email || '').trim().toLowerCase().slice(0, 200);
    const password = String(req.body.password || '');
    const keys = ['ip:' + req.ip, 'mail:' + email];
    if (loginLimiter.blocked(keys)) {
      return loginPage(req, res, { status: 429, email, error: 'Zu viele Anmeldeversuche. Bitte warten Sie 15 Minuten und versuchen Sie es dann erneut.' });
    }
    const user = email ? store.getUserByEmail(email) : null;
    const ok = user && user.active ? await verifyPassword(user.password_hash, password) : await dummyVerify(password);
    if (!ok) {
      loginLimiter.hit(keys);
      return loginPage(req, res, { status: 401, email, error: 'E-Mail-Adresse oder Passwort ist falsch.' });
    }
    loginLimiter.reset(['mail:' + email]);
    if (req.session) auth.endSession(req, res); // neue Session-ID gegen Session-Fixation
    auth.startSession(res, user);
    res.redirect(303, safeNext(req.body.weiter));
  });

  app.post('/logout', (req, res) => {
    auth.endSession(req, res);
    res.redirect(303, '/login');
  });

  function accountPage(req, res, { errors, status = 200 } = {}) {
    const u = req.user;
    const site = u.site_id ? store.getSiteById(u.site_id) : null;
    res.status(status).render({
      title: 'Ihr Konto',
      body: html`<section class="card card--narrow">
        <p class="eyebrow">Ihr Konto</p>
        <h1>${u.name || u.email}</h1>
        <dl class="facts">
          <div><dt>E-Mail</dt><dd>${u.email}</dd></div>
          <div><dt>Rolle</dt><dd>${u.role === 'admin' ? 'F18-Administrator (alle Websites)' : 'Club-Zugang'}</dd></div>
          ${site ? html`<div><dt>Website</dt><dd>${site.name}</dd></div>` : ''}
        </dl>
      </section>
      <section class="card card--narrow">
        <h2>Passwort ändern</h2>
        ${errorList(errors)}
        <form method="post" action="/konto/passwort" class="stack">
          ${csrfField(req)}
          <label class="field"><span>Aktuelles Passwort</span><input type="password" name="current" autocomplete="current-password" required></label>
          <label class="field"><span>Neues Passwort <small>(mindestens 10 Zeichen)</small></span><input type="password" name="password" autocomplete="new-password" minlength="10" required></label>
          <label class="field"><span>Neues Passwort wiederholen</span><input type="password" name="password2" autocomplete="new-password" minlength="10" required></label>
          <button class="btn btn--primary" type="submit">Passwort speichern</button>
        </form>
      </section>`,
    });
  }

  app.get('/konto', requireLogin, (req, res) => accountPage(req, res));

  app.post('/konto/passwort', requireLogin, async (req, res) => {
    const errors = [];
    if (!(await verifyPassword(req.user.password_hash, String(req.body.current || '')))) errors.push('Das aktuelle Passwort stimmt nicht.');
    const pw = String(req.body.password || '');
    const prob = passwordProblem(pw);
    if (prob) errors.push(prob);
    if (pw !== String(req.body.password2 || '')) errors.push('Die beiden neuen Passwörter stimmen nicht überein.');
    if (errors.length) return accountPage(req, res, { errors, status: 422 });
    store.setPassword(req.user.id, await hashPassword(pw));
    auth.revokeOtherSessions(req.user.id, req.session.id);
    req.flash('ok', 'Ihr Passwort wurde geändert. Andere Geräte wurden abgemeldet.');
    res.redirect(303, '/konto');
  });
};
