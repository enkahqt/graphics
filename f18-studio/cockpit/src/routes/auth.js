'use strict';
const { html, csrfField, errorList, pageHeader, avatar, icon } = require('../views/layout');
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
      body: html`<div class="login">
        <aside class="login__art" aria-hidden="true">
          <img src="/static/img/login.webp" alt="">
          <div class="login__artbrand"><span class="brand__mark">F18</span> Cockpit</div>
          <div class="login__artcontent">
            <p class="login__quote">Platzstatus, News und Termine – in Sekunden aktuell.</p>
            <div class="login__artmeta"><span class="dot dot--pulse dot--live"></span> Für Golfclubs von F18 Studio</div>
          </div>
        </aside>
        <section class="login__panel">
          <div class="login__form">
            <div class="login__brand"><span class="brand__mark">F18</span> Cockpit</div>
            <h1>Willkommen zurück</h1>
            <p class="login__sub">Melden Sie sich an, um die Inhalte Ihrer Club-Website zu pflegen.</p>
            ${error ? html`<div class="alert alert--error" role="alert">${icon('alert')}<div>${error}</div></div>` : ''}
            <form method="post" action="/login" class="stack">
              ${csrfField(req)}
              <input type="hidden" name="weiter" value="${safeNext(req.query.weiter || req.body?.weiter)}">
              <label class="fl"><span class="fl__label">E-Mail-Adresse</span>
                <input type="email" name="email" value="${email}" autocomplete="username" required autofocus inputmode="email" placeholder="name@golfclub.de"></label>
              <label class="fl"><span class="fl__label">Passwort</span>
                <input type="password" name="password" autocomplete="current-password" required placeholder="••••••••••"></label>
              <button class="btn btn--primary btn--lg btn--block" type="submit">Anmelden</button>
            </form>
            <p class="login__help">Passwort vergessen? Bitte wenden Sie sich an F18 Studio.</p>
            <p class="login__foot">F18 Studio · Design &amp; Fotografie für Golfclubs</p>
          </div>
        </section>
      </div>`,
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
      title: 'Ihr Konto', current: 'account',
      body: html`${pageHeader({ title: 'Ihr Konto', desc: 'Persönliche Angaben und Passwort.' })}
      <section class="card card--narrow"><div class="card__body profile">
        ${avatar(u.name || u.email, 'user-' + u.id, 'lg')}
        <div class="profile__text"><h2>${u.name || u.email}</h2><p class="muted">${u.email}</p></div>
      </div>
      <div class="card__body card__body--sep"><dl class="facts">
        <div><dt>Rolle</dt><dd>${u.role === 'admin' ? 'F18-Administrator (alle Websites)' : 'Club-Zugang'}</dd></div>
        ${site ? html`<div><dt>Website</dt><dd>${site.name}</dd></div>` : ''}
      </dl></div></section>
      <section class="card card--narrow">
        <div class="card__head"><div><h2>Passwort ändern</h2><p>Mindestens 10 Zeichen. Andere Geräte werden danach abgemeldet.</p></div></div>
        <div class="card__body">
        ${errorList(errors)}
        <form method="post" action="/konto/passwort" class="stack">
          ${csrfField(req)}
          <label class="fl"><span class="fl__label">Aktuelles Passwort</span><input type="password" name="current" autocomplete="current-password" required></label>
          <div class="fields fields--2">
            <label class="fl"><span class="fl__label">Neues Passwort</span><input type="password" name="password" autocomplete="new-password" minlength="10" required></label>
            <label class="fl"><span class="fl__label">Wiederholen</span><input type="password" name="password2" autocomplete="new-password" minlength="10" required></label>
          </div>
          <div class="actions"><button class="btn btn--primary" type="submit">Passwort speichern</button></div>
        </form></div>
      </section>`,
    });
  }

  /* Mobile „Mehr“-Seite: Website wechseln, Verlauf, Konto, Abmelden */
  app.get('/mehr', requireLogin, (req, res) => {
    const u = req.user;
    const sites = u.role === 'admin' ? store.listSites() : [store.getSiteById(u.site_id)].filter(Boolean);
    const site = req.query.s ? sites.find((s) => s.slug === String(req.query.s)) : null;
    const allowed = site ? store.allowedModules(u, site) : [];
    res.render({
      title: 'Mehr', site, allowed, current: 'more',
      body: html`${pageHeader({ title: 'Mehr' })}
      ${site ? html`<section class="card"><ul class="morelist">
        <li><a href="/s/${site.slug}">${icon('home')}<span>Übersicht</span>${icon('chevronRight', { size: 16 })}</a></li>
        <li><a href="/s/${site.slug}/versionen">${icon('history')}<span>Verlauf &amp; Wiederherstellen</span>${icon('chevronRight', { size: 16 })}</a></li>
        ${site.public_url ? html`<li><a href="${site.public_url}" target="_blank" rel="noopener">${icon('external')}<span>Website ansehen</span></a></li>` : ''}
      </ul></section>` : ''}
      ${sites.length > 1 || u.role === 'admin' ? html`<div class="section-title"><h2>Website wechseln</h2></div>
      <section class="card"><ul class="morelist">
        ${u.role === 'admin' ? html`<li><a href="/">${icon('dashboard')}<span>Alle Websites</span>${icon('chevronRight', { size: 16 })}</a></li>` : ''}
        ${sites.map((s) => html`<li><a href="/s/${s.slug}">${avatar(s.name, s.slug, 'sm')}<span>${s.name}</span>${site && s.id === site.id ? icon('check', { size: 16 }) : icon('chevronRight', { size: 16 })}</a></li>`)}
      </ul></section>` : ''}
      ${u.role === 'admin' ? html`<div class="section-title"><h2>F18 Studio</h2></div>
      <section class="card"><ul class="morelist">
        <li><a href="/admin/websites">${icon('globe')}<span>Websites verwalten</span>${icon('chevronRight', { size: 16 })}</a></li>
        <li><a href="/admin/nutzer">${icon('users')}<span>Nutzer verwalten</span>${icon('chevronRight', { size: 16 })}</a></li>
      </ul></section>` : ''}
      <div class="section-title"><h2>Konto</h2></div>
      <section class="card"><ul class="morelist">
        <li><a href="/konto">${avatar(u.name || u.email, 'user-' + u.id, 'sm')}<span>${u.name || u.email}</span>${icon('chevronRight', { size: 16 })}</a></li>
        <li><form method="post" action="/logout">${csrfField(req)}<button type="submit">${icon('logout')}<span>Abmelden</span></button></form></li>
      </ul></section>`,
    });
  });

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
