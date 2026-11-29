'use strict';
const { html, csrfField, errorList, ago, formatDateTime, siteUrl } = require('../views/layout');
const { MODULES, MODULE_KEYS, FORMATS, ValidationError } = require('../modules');
const { siteFromForm, validateSite } = require('../sites');
const { hashPassword, passwordProblem } = require('../auth');
const { requireLogin, requireAdmin, httpError } = require('../guards');

module.exports = function adminRoutes(app, { store, auth, config }) {
  /* ---------- Startseite / Dashboard ---------- */
  app.get('/', requireLogin, (req, res, next) => {
    const u = req.user;
    if (u.role !== 'admin') {
      const site = u.site_id && store.getSiteById(u.site_id);
      if (!site) return next(httpError(403));
      return res.redirect(303, '/s/' + site.slug);
    }
    const sites = store.listSites();
    res.render({
      title: 'Übersicht',
      body: html`<header class="pagehead">
        <div><p class="eyebrow">Guten Tag, ${u.name || u.email}</p><h1>Alle Websites</h1></div>
        <a class="btn" href="/admin/websites/neu">+ Website anlegen</a>
      </header>
      ${sites.length ? '' : html`<section class="card"><p>Noch keine Website angelegt.</p></section>`}
      <div class="grid">
        ${sites.map((s) => {
          const last = store.lastChange(s.id);
          return html`<article class="card sitecard">
            <header>
              <h2><a href="/s/${s.slug}">${s.name}</a></h2>
              <p class="muted small">${s.domain || 'keine Domain'} · ${FORMATS[s.format] ? s.format : '?'}</p>
            </header>
            <p class="sitecard__last">${last
              ? html`<span class="dot dot--ok"></span> Zuletzt geändert ${ago(last.created_at)}<br><small class="muted">${last.summary} · ${last.user_name}</small>`
              : html`<span class="dot"></span> Noch keine Änderungen`}</p>
            <nav class="chips" aria-label="Schnellzugriff ${s.name}">
              ${s.modules.map((m) => html`<a class="chip" href="/s/${s.slug}/${MODULES[m].path}">${MODULES[m].label}</a>`)}
              <a class="chip chip--ghost" href="/s/${s.slug}/versionen">Verlauf</a>
              <a class="chip chip--ghost" href="/admin/websites/${s.id}">Einstellungen</a>
              ${siteUrl(s) ? html`<a class="chip chip--ghost" href="${siteUrl(s)}" target="_blank" rel="noopener">Website ↗</a>` : ''}
            </nav>
          </article>`;
        })}
      </div>`,
    });
  });

  /* ---------- Websites ---------- */
  app.get('/admin/websites', requireAdmin, (req, res) => {
    const sites = store.listSites();
    res.render({
      title: 'Websites',
      body: html`<header class="pagehead"><div><p class="eyebrow">Verwaltung</p><h1>Websites</h1></div>
        <a class="btn" href="/admin/websites/neu">+ Website anlegen</a></header>
      <section class="card"><div class="table-wrap"><table class="table">
        <thead><tr><th>Name</th><th>Kurzname</th><th>Ausgabe</th><th>Module</th><th></th></tr></thead>
        <tbody>${sites.map((s) => html`<tr>
          <td><a href="/s/${s.slug}">${s.name}</a><br><small class="muted">${s.domain}</small></td>
          <td><code>${s.slug}</code></td>
          <td><code>${s.root_dir}/${s.output_file}</code><br><small class="muted">${s.format}${s.extra_file ? html` + <code>${s.extra_file}</code>` : ''}</small></td>
          <td>${s.modules.map((m) => MODULES[m].label).join(', ')}</td>
          <td><a class="btn btn--small" href="/admin/websites/${s.id}">Bearbeiten</a></td>
        </tr>`)}</tbody></table></div></section>`,
    });
  });

  function siteForm(req, res, { site, errors, status = 200 }) {
    const isNew = !site.id;
    const opt = (v, cur, label) => html`<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;
    res.status(status).render({
      title: isNew ? 'Website anlegen' : site.name,
      body: html`<header class="pagehead"><div><p class="eyebrow">Website</p><h1>${isNew ? 'Neue Website' : site.name}</h1></div></header>
      ${errorList(errors)}
      <form method="post" action="${isNew ? '/admin/websites' : '/admin/websites/' + site.id}" class="card stack">
        ${csrfField(req)}
        <div class="row2">
          <label class="field"><span>Name</span><input name="name" value="${site.name}" required placeholder="Golfclub Rittergut Rothenberger Haus"></label>
          <label class="field"><span>Kurzname (URL)</span><input name="slug" value="${site.slug}" required pattern="[a-z0-9][a-z0-9-]{1,39}" placeholder="duderstadt"></label>
        </div>
        <div class="row2">
          <label class="field"><span>Domain</span><input name="domain" value="${site.domain}" placeholder="golf-duderstadt.de"></label>
          <label class="field"><span>Adresse für „Website ansehen“</span><input name="public_url" value="${site.public_url}" placeholder="https://www.golf-duderstadt.de/"></label>
        </div>
        <fieldset class="fieldset"><legend>Ausgabe</legend>
          <p class="muted small">Alle Pfade relativ. Der Website-Ordner liegt unter <code>${config.sitesRoot}</code>, die übrigen Pfade relativ zum Website-Ordner.</p>
          <div class="row2">
            <label class="field"><span>Website-Ordner</span><input name="root_dir" value="${site.root_dir}" required placeholder="golf-duderstadt"></label>
            <label class="field"><span>Ausgabedatei</span><input name="output_file" value="${site.output_file}" required placeholder="assets/js/data.js"></label>
          </div>
          <div class="row2">
            <label class="field"><span>Format</span><select name="format">
              ${Object.entries(FORMATS).map(([k, f]) => opt(k, site.format, f.label))}
            </select></label>
            <label class="field"><span>Variablenname <small>(bei JavaScript)</small></span><input name="global_name" value="${site.global_name}" placeholder="GCRR"></label>
          </div>
          <div class="row2">
            <label class="field"><span>Zusatzdatei <small>(für Module, die das Format nicht abdeckt)</small></span><input name="extra_file" value="${site.extra_file}" placeholder="inhalte.js"></label>
            <label class="field"><span>Format der Zusatzdatei</span><select name="extra_format">
              ${opt('js-global', site.extra_format, 'JavaScript-Variable')}${opt('json', site.extra_format, 'JSON-Datei')}
            </select></label>
          </div>
          <div class="row2">
            <label class="field"><span>Variablenname Zusatzdatei</span><input name="extra_global_name" value="${site.extra_global_name}" placeholder="GCRR_INHALTE"></label>
            <label class="field"><span>Upload-Ordner für Bilder</span><input name="upload_dir" value="${site.upload_dir}" placeholder="assets/uploads"></label>
          </div>
        </fieldset>
        <fieldset class="fieldset"><legend>Aktivierte Module</legend>
          <div class="checks">${MODULE_KEYS.map((m) => html`<label class="check"><input type="checkbox" name="modules" value="${m}" ${site.modules.includes(m) ? 'checked' : ''}> ${MODULES[m].label}</label>`)}</div>
        </fieldset>
        <div class="actions"><button class="btn btn--primary" type="submit">${isNew ? 'Website anlegen' : 'Einstellungen speichern'}</button>
          <a class="btn btn--ghost" href="/admin/websites">Abbrechen</a></div>
      </form>
      ${isNew ? '' : html`<form method="post" action="/admin/websites/${site.id}/veroeffentlichen" class="card stack">
        ${csrfField(req)}
        <h2>Neu veröffentlichen</h2>
        <p class="muted">Schreibt die Ausgabedatei(en) mit dem aktuellen Stand aus dem Cockpit neu – z. B. nachdem der Website-Code neu hochgeladen wurde.</p>
        <div><button class="btn" type="submit">Jetzt neu veröffentlichen</button></div>
      </form>`}`,
    });
  }

  const blankSite = { slug: '', name: '', domain: '', public_url: '', root_dir: '', output_file: 'assets/js/data.js', format: 'js-global', global_name: 'GCRR', extra_file: '', extra_format: 'js-global', extra_global_name: '', upload_dir: 'assets/uploads', modules: ['status', 'news'] };

  app.get('/admin/websites/neu', requireAdmin, (req, res) => siteForm(req, res, { site: blankSite }));

  app.post('/admin/websites', requireAdmin, (req, res) => {
    const site = siteFromForm(req.body);
    try { validateSite(site, config, { store }); } catch (e) {
      if (e instanceof ValidationError) return siteForm(req, res, { site, errors: e.errors, status: 422 });
      throw e;
    }
    const created = store.createSite(site);
    req.flash('ok', `Website „${created.name}“ angelegt.`);
    res.redirect(303, '/admin/websites/' + created.id);
  });

  const loadSite = (req) => {
    const site = store.getSiteById(parseInt(req.params.id, 10) || 0);
    if (!site) throw httpError(404);
    return site;
  };

  app.get('/admin/websites/:id', requireAdmin, (req, res) => siteForm(req, res, { site: loadSite(req) }));

  app.post('/admin/websites/:id', requireAdmin, (req, res) => {
    const existing = loadSite(req);
    const site = { ...siteFromForm(req.body), id: existing.id };
    try { validateSite(site, config, { store, id: existing.id }); } catch (e) {
      if (e instanceof ValidationError) return siteForm(req, res, { site, errors: e.errors, status: 422 });
      throw e;
    }
    store.updateSite(existing.id, site);
    req.flash('ok', 'Einstellungen gespeichert.');
    res.redirect(303, '/admin/websites/' + existing.id);
  });

  app.post('/admin/websites/:id/veroeffentlichen', requireAdmin, (req, res) => {
    const site = loadSite(req);
    try {
      store.republish(site);
      req.flash('ok', 'Neu veröffentlicht.', siteUrl(site));
    } catch (e) {
      req.flash('error', 'Veröffentlichen fehlgeschlagen: ' + e.message);
    }
    res.redirect(303, '/admin/websites/' + site.id);
  });

  /* ---------- Nutzer ---------- */
  app.get('/admin/nutzer', requireAdmin, (req, res) => {
    const users = store.listUsers();
    res.render({
      title: 'Nutzer',
      body: html`<header class="pagehead"><div><p class="eyebrow">Verwaltung</p><h1>Nutzer</h1></div>
        <a class="btn" href="/admin/nutzer/neu">+ Nutzer anlegen</a></header>
      <section class="card"><div class="table-wrap"><table class="table">
        <thead><tr><th>Name</th><th>Rolle</th><th>Website / Module</th><th>Letzte Anmeldung</th><th></th></tr></thead>
        <tbody>${users.map((u) => html`<tr class="${u.active ? '' : 'is-off'}">
          <td>${u.name || '–'}<br><small class="muted">${u.email}</small>${u.active ? '' : html` <span class="badge">deaktiviert</span>`}</td>
          <td>${u.role === 'admin' ? 'F18-Admin' : 'Club'}</td>
          <td>${u.role === 'admin' ? 'alle' : html`${u.site_name || '–'}<br><small class="muted">${u.modules.map((m) => MODULES[m].label).join(', ')}</small>`}</td>
          <td>${u.last_login_at ? formatDateTime(u.last_login_at, config.timeZone) : 'noch nie'}</td>
          <td><a class="btn btn--small" href="/admin/nutzer/${u.id}">Bearbeiten</a></td>
        </tr>`)}</tbody></table></div></section>`,
    });
  });

  function userForm(req, res, { user, errors, status = 200 }) {
    const isNew = !user.id;
    const sites = store.listSites();
    res.status(status).render({
      title: isNew ? 'Nutzer anlegen' : (user.name || user.email),
      body: html`<header class="pagehead"><div><p class="eyebrow">Nutzer</p><h1>${isNew ? 'Neuer Nutzer' : (user.name || user.email)}</h1></div></header>
      ${errorList(errors)}
      <form method="post" action="${isNew ? '/admin/nutzer' : '/admin/nutzer/' + user.id}" class="card stack">
        ${csrfField(req)}
        <div class="row2">
          <label class="field"><span>Name</span><input name="name" value="${user.name}" placeholder="Sekretariat"></label>
          <label class="field"><span>E-Mail-Adresse</span><input type="email" name="email" value="${user.email}" required></label>
        </div>
        <label class="field"><span>${isNew ? 'Passwort' : 'Neues Passwort'} <small>(${isNew ? 'mindestens 10 Zeichen' : 'leer lassen, um es nicht zu ändern'})</small></span>
          <input type="password" name="password" autocomplete="new-password" ${isNew ? 'required' : ''} minlength="10"></label>
        <fieldset class="fieldset"><legend>Rolle</legend>
          <div class="checks">
            <label class="check"><input type="radio" name="role" value="club" ${user.role !== 'admin' ? 'checked' : ''}> Club-Zugang (eine Website)</label>
            <label class="check"><input type="radio" name="role" value="admin" ${user.role === 'admin' ? 'checked' : ''}> F18-Admin (alle Websites)</label>
          </div>
        </fieldset>
        <fieldset class="fieldset"><legend>Für Club-Zugänge</legend>
          <label class="field"><span>Website</span><select name="site_id"><option value="">– bitte wählen –</option>
            ${sites.map((s) => html`<option value="${s.id}" ${user.site_id === s.id ? 'selected' : ''}>${s.name}</option>`)}</select></label>
          <p class="muted small">Freigegebene Module (wirksam nur, wenn sie auch für die Website aktiviert sind):</p>
          <div class="checks">${MODULE_KEYS.map((m) => html`<label class="check"><input type="checkbox" name="modules" value="${m}" ${user.modules.includes(m) ? 'checked' : ''}> ${MODULES[m].label}</label>`)}</div>
        </fieldset>
        <label class="check"><input type="checkbox" name="active" value="1" ${user.active ? 'checked' : ''}> Zugang aktiv</label>
        <div class="actions"><button class="btn btn--primary" type="submit">${isNew ? 'Nutzer anlegen' : 'Speichern'}</button>
          <a class="btn btn--ghost" href="/admin/nutzer">Abbrechen</a></div>
      </form>
      ${isNew || user.id === req.user.id ? '' : html`<form method="post" action="/admin/nutzer/${user.id}/loeschen" class="card stack" data-confirm="Diesen Nutzer wirklich löschen?">
        ${csrfField(req)}<h2>Nutzer löschen</h2><p class="muted">Der Verlauf bleibt erhalten (mit Namen).</p>
        <div><button class="btn btn--danger" type="submit">Nutzer löschen</button></div></form>`}`,
    });
  }

  function userFromForm(body) {
    return {
      name: String(body.name || '').trim().slice(0, 120),
      email: String(body.email || '').trim().toLowerCase().slice(0, 200),
      role: body.role === 'admin' ? 'admin' : 'club',
      site_id: parseInt(body.site_id, 10) || null,
      modules: [].concat(body.modules || []).filter((m) => MODULE_KEYS.includes(m)),
      active: body.active === '1',
      password: String(body.password || ''),
    };
  }

  function validateUser(u, { isNew, id }) {
    const errors = [];
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)) errors.push('Bitte eine gültige E-Mail-Adresse eingeben.');
    const other = store.getUserByEmail(u.email);
    if (other && other.id !== id) errors.push('Diese E-Mail-Adresse wird schon verwendet.');
    if (isNew || u.password) { const p = passwordProblem(u.password); if (p) errors.push(p); }
    if (u.role === 'club') {
      if (!u.site_id || !store.getSiteById(u.site_id)) errors.push('Bitte die Website für den Club-Zugang wählen.');
      if (!u.modules.length) errors.push('Bitte mindestens ein Modul freigeben.');
    }
    return errors;
  }

  app.get('/admin/nutzer/neu', requireAdmin, (req, res) => userForm(req, res, { user: { name: '', email: '', role: 'club', site_id: null, modules: ['status', 'news'], active: true } }));

  app.post('/admin/nutzer', requireAdmin, async (req, res) => {
    const u = userFromForm(req.body);
    const errors = validateUser(u, { isNew: true });
    if (errors.length) return userForm(req, res, { user: u, errors, status: 422 });
    const created = store.createUser({ ...u, password_hash: await hashPassword(u.password) });
    req.flash('ok', `Nutzer ${created.email} angelegt. Bitte das Passwort sicher (nicht per unverschlüsselter E-Mail) übermitteln.`);
    res.redirect(303, '/admin/nutzer');
  });

  const loadUser = (req) => {
    const u = store.getUserById(parseInt(req.params.id, 10) || 0);
    if (!u) throw httpError(404);
    return u;
  };

  app.get('/admin/nutzer/:id', requireAdmin, (req, res) => userForm(req, res, { user: loadUser(req) }));

  app.post('/admin/nutzer/:id', requireAdmin, async (req, res) => {
    const existing = loadUser(req);
    const u = { ...userFromForm(req.body), id: existing.id };
    const errors = validateUser(u, { isNew: false, id: existing.id });
    const losesAdmin = existing.role === 'admin' && existing.active && (u.role !== 'admin' || !u.active);
    if (losesAdmin && store.countActiveAdmins() <= 1) errors.push('Der letzte aktive Admin kann nicht herabgestuft oder deaktiviert werden.');
    if (errors.length) return userForm(req, res, { user: u, errors, status: 422 });
    store.updateUser(existing.id, u);
    const rightsChanged = u.password || !u.active || u.role !== existing.role || u.site_id !== existing.site_id;
    if (u.password) store.setPassword(existing.id, await hashPassword(u.password));
    if (rightsChanged && existing.id !== req.user.id) auth.revokeUserSessions(existing.id);
    req.flash('ok', 'Nutzer gespeichert.');
    res.redirect(303, '/admin/nutzer');
  });

  app.post('/admin/nutzer/:id/loeschen', requireAdmin, (req, res) => {
    const u = loadUser(req);
    if (u.id === req.user.id) throw httpError(400, 'Sie können sich nicht selbst löschen.');
    if (u.role === 'admin' && u.active && store.countActiveAdmins() <= 1) throw httpError(400, 'Der letzte aktive Admin kann nicht gelöscht werden.');
    store.deleteUser(u.id);
    req.flash('ok', `Nutzer ${u.email} gelöscht.`);
    res.redirect(303, '/admin/nutzer');
  });
};
