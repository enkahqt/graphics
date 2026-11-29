'use strict';
const fs = require('node:fs');
const { html, raw, csrfField, errorList, ago, siteUrl, pageHeader, emptyState, avatar, icon, MODULE_ICON } = require('../views/layout');
const { counts, minibar } = require('../views/widgets');
const { outputPath } = require('../paths');
const { MODULES, MODULE_KEYS, FORMATS, ValidationError } = require('../modules');
const { siteFromForm, validateSite } = require('../sites');
const { hashPassword, passwordProblem } = require('../auth');
const { requireLogin, requireAdmin, httpError } = require('../guards');

module.exports = function adminRoutes(app, { store, auth, config }) {
  /* ---------- Startseite / Dashboard ---------- */
  function greeting(name) {
    const h = parseInt(new Intl.DateTimeFormat('de-DE', { timeZone: config.timeZone, hour: 'numeric', hour12: false }).format(new Date()), 10);
    const part = h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
    const first = String(name || '').trim().split(/\s+/)[0];
    return first ? `${part}, ${first}` : part;
  }

  function isOnline(site) {
    try { return fs.existsSync(outputPath(config, site)); } catch { return false; }
  }

  app.get('/', requireLogin, (req, res, next) => {
    const u = req.user;
    if (u.role !== 'admin') {
      const site = u.site_id && store.getSiteById(u.site_id);
      if (!site) return next(httpError(403));
      return res.redirect(303, '/s/' + site.slug);
    }
    const sites = store.listSites();
    const feed = store.recentVersions(12);
    const weekAgo = Date.now() - 7 * 86400000;
    const changesWeek = feed.filter((v) => Date.parse(v.created_at) > weekAgo).length;
    const users = store.listUsers().filter((x) => x.active).length;
    res.render({
      title: 'Übersicht', current: 'dashboard',
      body: html`<header class="greeting pagehead">
        <div><h1 class="greeting__title">${greeting(u.name)}</h1>
        <p>${sites.length ? `Hier ist der Stand Ihrer ${sites.length} Club-Website${sites.length === 1 ? '' : 's'}.` : 'Legen Sie die erste Club-Website an.'}</p></div>
        <div class="pagehead__actions"><a class="btn btn--primary" href="/admin/websites/neu">${icon('plus', { size: 16 })}Website anlegen</a></div>
      </header>
      <div class="stats">
        <div class="card stat"><div class="stat__label">Websites</div><div class="stat__value">${sites.length}</div><div class="stat__sub">${sites.filter(isOnline).length} online</div></div>
        <div class="card stat"><div class="stat__label">Änderungen</div><div class="stat__value">${changesWeek}${feed.length === 12 && changesWeek === 12 ? '+' : ''}</div><div class="stat__sub">letzte 7 Tage</div></div>
        <div class="card stat"><div class="stat__label">Zugänge</div><div class="stat__value">${users}</div><div class="stat__sub">aktiv, inkl. F18</div></div>
      </div>
      <div class="dash">
        <section>
          <div class="section-title"><h2>Alle Websites</h2><a href="/admin/websites">Verwalten</a></div>
          ${sites.length ? '' : html`<div class="card">${emptyState({ iconName: 'globe', title: 'Noch keine Website', text: 'Legen Sie die erste Club-Website an, um Platzstatus und News zu pflegen.', action: html`<a class="btn btn--primary" href="/admin/websites/neu">${icon('plus', { size: 16 })}Website anlegen</a>` })}</div>`}
          <div class="sites">
          ${sites.map((s) => {
            const last = store.lastChange(s.id);
            const status = s.modules.includes('status') ? store.getContent(s.id, 'status') : null;
            const items = status ? status.items || [] : [];
            const c = counts(items);
            const online = isOnline(s);
            return html`<article class="card site">
              <div class="site__head">
                ${avatar(s.name, s.slug, 'lg')}
                <div class="site__headtext">
                  <div class="site__name"><a href="/s/${s.slug}">${s.name}</a></div>
                  <div class="site__domain">${s.domain || s.slug}</div>
                </div>
                ${online ? html`<span class="badge badge--open"><span class="dot dot--pulse"></span>Online</span>` : html`<span class="badge">Offline</span>`}
              </div>
              ${status ? html`<div>${minibar(items)}<div class="minibar-legend"><span><b>${c.open}</b> von ${c.total} offen</span><span>${status.updatedAt ? 'Stand ' + ago(status.updatedAt) : ''}</span></div></div>` : html`<p class="faint small">Kein Platzstatus aktiviert.</p>`}
              <div class="site__foot">
                <span>${last ? html`${ago(last.created_at)} · ${last.user_name}` : 'Noch keine Änderungen'}</span>
                <span class="site__links">
                  ${s.modules.includes('status') ? html`<a class="iconbtn iconbtn--ghost" href="/s/${s.slug}/platzstatus" title="Platzstatus" aria-label="Platzstatus ${s.name}">${icon('status', { size: 16 })}</a>` : ''}
                  ${s.modules.includes('news') ? html`<a class="iconbtn iconbtn--ghost" href="/s/${s.slug}/news" title="News" aria-label="News ${s.name}">${icon('news', { size: 16 })}</a>` : ''}
                  <a class="iconbtn iconbtn--ghost" href="/admin/websites/${s.id}" title="Einstellungen" aria-label="Einstellungen ${s.name}">${icon('settings', { size: 16 })}</a>
                  ${siteUrl(s) ? html`<a class="iconbtn iconbtn--ghost" href="${siteUrl(s)}" target="_blank" rel="noopener" title="Website ansehen" aria-label="Website ${s.name} ansehen">${icon('external', { size: 16 })}</a>` : ''}
                </span>
              </div>
            </article>`;
          })}
          </div>
        </section>
        <aside>
          <div class="section-title"><h2>Letzte Aktivität</h2></div>
          <section class="card">
            ${feed.length ? html`<ul class="feed">${feed.map((v) => html`<li>
              <span class="feed__icon">${icon(MODULE_ICON[v.module] || 'sparkle', { size: 15 })}</span>
              <span class="feed__text"><strong>${v.user_name}</strong> · ${v.summary}<small><a href="/s/${v.site_slug}/versionen">${v.site_name}</a> · ${ago(v.created_at)}</small></span>
            </li>`)}</ul>` : emptyState({ iconName: 'history', title: 'Noch ruhig hier', text: 'Änderungen aller Websites erscheinen hier.' })}
          </section>
        </aside>
      </div>`,
    });
  });

  /* ---------- Websites ---------- */
  app.get('/admin/websites', requireAdmin, (req, res) => {
    const sites = store.listSites();
    res.render({
      title: 'Websites', current: 'sites',
      body: html`${pageHeader({ eyebrow: 'F18 Studio', title: 'Websites', desc: 'Mandanten, Ausgabedateien und aktivierte Module.', actions: html`<a class="btn btn--primary" href="/admin/websites/neu">${icon('plus', { size: 16 })}Website anlegen</a>` })}
      <section class="card">${sites.length ? html`<div class="table-wrap"><table class="table">
        <thead><tr><th>Website</th><th class="hide-sm">Ausgabe</th><th class="hide-sm">Module</th><th></th></tr></thead>
        <tbody>${sites.map((s) => html`<tr>
          <td><a class="cell-user" href="/s/${s.slug}">${avatar(s.name, s.slug)}<span><strong>${s.name}</strong><small>${s.domain || s.slug}</small></span></a></td>
          <td class="hide-sm"><code>${s.root_dir}/${s.output_file}</code><br><small class="faint">${s.format}${s.extra_file ? ' + ' + s.extra_file : ''}</small></td>
          <td class="hide-sm"><span class="chips">${s.modules.map((m) => html`<span class="badge">${MODULES[m].label}</span>`)}</span></td>
          <td><a class="btn btn--sm" href="/admin/websites/${s.id}">Bearbeiten</a></td>
        </tr>`)}</tbody></table></div>` : emptyState({ iconName: 'globe', title: 'Noch keine Website', action: html`<a class="btn btn--primary" href="/admin/websites/neu">Website anlegen</a>` })}</section>`,
    });
  });

  function siteForm(req, res, { site, errors, status = 200 }) {
    const isNew = !site.id;
    const opt = (v, cur, label) => html`<option value="${v}" ${v === cur ? 'selected' : ''}>${label}</option>`;
    const fl = (name, label, value, attrs = '', hint = '') => html`<label class="fl"><span class="fl__label">${label}${hint ? html` <small>${hint}</small>` : ''}</span><input name="${name}" value="${value}" ${raw(attrs)}></label>`;
    res.status(status).render({
      title: isNew ? 'Website anlegen' : site.name, current: 'sites',
      body: html`${pageHeader({ back: { href: '/admin/websites', label: 'Websites' }, title: isNew ? 'Neue Website' : site.name, desc: isNew ? 'Neuen Mandanten mit Ausgabedatei anlegen.' : 'Einstellungen dieser Website.' })}
      ${errorList(errors)}
      <form method="post" action="${isNew ? '/admin/websites' : '/admin/websites/' + site.id}" class="card"><div class="card__body">
        ${csrfField(req)}
        <div class="settings-row"><div><h3>Allgemein</h3><p>Name, Kurzname für die Adresse im Cockpit und Domain.</p></div>
          <div class="fields">
            ${fl('name', 'Name', site.name, 'required placeholder="Golfclub Rittergut Rothenberger Haus"')}
            <div class="fields fields--2">
              ${fl('slug', 'Kurzname (URL)', site.slug, 'required pattern="[a-z0-9][a-z0-9-]{1,39}" placeholder="duderstadt"')}
              ${fl('domain', 'Domain', site.domain, 'placeholder="golf-duderstadt.de"')}
            </div>
            ${fl('public_url', 'Adresse für „Website ansehen“', site.public_url, 'placeholder="https://www.golf-duderstadt.de/"')}
          </div></div>
        <div class="settings-row"><div><h3>Ausgabe</h3><p>Alle Pfade relativ. Der Website-Ordner liegt unter <code>${config.sitesRoot}</code>.</p></div>
          <div class="fields">
            <div class="fields fields--2">
              ${fl('root_dir', 'Website-Ordner', site.root_dir, 'required placeholder="golf-duderstadt"')}
              ${fl('output_file', 'Ausgabedatei', site.output_file, 'required placeholder="assets/js/data.js"')}
            </div>
            <div class="fields fields--2">
              <label class="fl"><span class="fl__label">Format</span><select name="format">${Object.entries(FORMATS).map(([k, f]) => opt(k, site.format, f.label))}</select></label>
              ${fl('global_name', 'Variablenname', site.global_name, 'placeholder="GCRR"', 'bei JavaScript')}
            </div>
            <div class="fields fields--2">
              ${fl('extra_file', 'Zusatzdatei', site.extra_file, 'placeholder="inhalte.js"', 'für Module außerhalb des Formats')}
              <label class="fl"><span class="fl__label">Format der Zusatzdatei</span><select name="extra_format">${opt('js-global', site.extra_format, 'JavaScript-Variable')}${opt('json', site.extra_format, 'JSON-Datei')}</select></label>
            </div>
            <div class="fields fields--2">
              ${fl('extra_global_name', 'Variablenname Zusatzdatei', site.extra_global_name, 'placeholder="GCRR_INHALTE"')}
              ${fl('upload_dir', 'Upload-Ordner für Bilder', site.upload_dir, 'placeholder="assets/uploads"')}
            </div>
          </div></div>
        <div class="settings-row"><div><h3>Module</h3><p>Was der Club im Cockpit pflegen kann.</p></div>
          <div class="checks">${MODULE_KEYS.map((m) => html`<label class="check"><input type="checkbox" name="modules" value="${m}" ${site.modules.includes(m) ? 'checked' : ''}>${icon(MODULE_ICON[m], { size: 16 })} ${MODULES[m].label}</label>`)}</div></div>
        <div class="actions"><button class="btn btn--primary" type="submit">${isNew ? 'Website anlegen' : 'Einstellungen speichern'}</button>
          <a class="btn btn--ghost" href="/admin/websites">Abbrechen</a></div>
      </div></form>
      ${isNew ? '' : html`<form method="post" action="/admin/websites/${site.id}/veroeffentlichen" class="card"><div class="card__body"><div class="settings-row">
        ${csrfField(req)}
        <div><h3>Neu veröffentlichen</h3><p>Schreibt die Ausgabedatei(en) mit dem aktuellen Stand neu – z. B. nach einem Code-Update der Website.</p></div>
        <div><button class="btn" type="submit">${icon('upload', { size: 16 })}Jetzt neu veröffentlichen</button></div>
      </div></div></form>`}`,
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
      title: 'Nutzer', current: 'users',
      body: html`${pageHeader({ eyebrow: 'F18 Studio', title: 'Nutzer', desc: 'Zugänge für F18 und die Club-Sekretariate.', actions: html`<a class="btn btn--primary" href="/admin/nutzer/neu">${icon('plus', { size: 16 })}Nutzer anlegen</a>` })}
      <section class="card"><div class="table-wrap"><table class="table">
        <thead><tr><th>Name</th><th>Rolle</th><th class="hide-sm">Website / Module</th><th class="hide-sm">Letzte Anmeldung</th><th></th></tr></thead>
        <tbody>${users.map((u) => html`<tr class="${u.active ? '' : 'is-off'}">
          <td><span class="cell-user">${avatar(u.name || u.email, 'user-' + u.id, 'sm')}<span><strong>${u.name || '–'}</strong><small>${u.email}</small></span></span></td>
          <td>${u.role === 'admin' ? html`<span class="badge badge--gold">F18-Admin</span>` : html`<span class="badge">Club</span>`}${u.active ? '' : html` <span class="badge badge--closed">deaktiviert</span>`}</td>
          <td class="hide-sm">${u.role === 'admin' ? html`<span class="faint">alle Websites</span>` : html`${u.site_name || '–'}<br><small class="faint">${u.modules.map((m) => MODULES[m].label).join(', ')}</small>`}</td>
          <td class="hide-sm"><span class="faint">${u.last_login_at ? ago(u.last_login_at) : 'noch nie'}</span></td>
          <td><a class="btn btn--sm" href="/admin/nutzer/${u.id}">Bearbeiten</a></td>
        </tr>`)}</tbody></table></div></section>`,
    });
  });

  function userForm(req, res, { user, errors, status = 200 }) {
    const isNew = !user.id;
    const sites = store.listSites();
    res.status(status).render({
      title: isNew ? 'Nutzer anlegen' : (user.name || user.email), current: 'users',
      body: html`${pageHeader({ back: { href: '/admin/nutzer', label: 'Nutzer' }, title: isNew ? 'Neuer Nutzer' : (user.name || user.email) })}
      ${errorList(errors)}
      <form method="post" action="${isNew ? '/admin/nutzer' : '/admin/nutzer/' + user.id}" class="card"><div class="card__body">
        ${csrfField(req)}
        <div class="settings-row"><div><h3>Person</h3><p>Name und E-Mail-Adresse für die Anmeldung.</p></div>
          <div class="fields">
            <div class="fields fields--2">
              <label class="fl"><span class="fl__label">Name</span><input name="name" value="${user.name}" placeholder="Sekretariat"></label>
              <label class="fl"><span class="fl__label">E-Mail-Adresse</span><input type="email" name="email" value="${user.email}" required></label>
            </div>
            <label class="fl"><span class="fl__label">${isNew ? 'Passwort' : 'Neues Passwort'} <small>${isNew ? 'mindestens 10 Zeichen' : 'leer lassen = unverändert'}</small></span>
              <input type="password" name="password" autocomplete="new-password" ${isNew ? 'required' : ''} minlength="10"></label>
            <label class="switch"><input type="checkbox" name="active" value="1" ${user.active ? 'checked' : ''}><span class="switch__ui" aria-hidden="true"></span><span class="switch__text"><strong>Zugang aktiv</strong><small>Deaktivierte Nutzer werden sofort abgemeldet.</small></span></label>
          </div></div>
        <div class="settings-row"><div><h3>Rolle</h3><p>F18-Admins sehen alle Websites. Club-Zugänge genau eine.</p></div>
          <div class="checks">
            <label class="check"><input type="radio" name="role" value="club" ${user.role !== 'admin' ? 'checked' : ''}> Club-Zugang</label>
            <label class="check"><input type="radio" name="role" value="admin" ${user.role === 'admin' ? 'checked' : ''}> F18-Admin</label>
          </div></div>
        <div class="settings-row"><div><h3>Club-Zugang</h3><p>Website und freigegebene Module (wirksam, wenn sie auch für die Website aktiviert sind).</p></div>
          <div class="fields">
            <label class="fl"><span class="fl__label">Website</span><select name="site_id"><option value="">– bitte wählen –</option>
              ${sites.map((s) => html`<option value="${s.id}" ${user.site_id === s.id ? 'selected' : ''}>${s.name}</option>`)}</select></label>
            <div class="checks">${MODULE_KEYS.map((m) => html`<label class="check"><input type="checkbox" name="modules" value="${m}" ${user.modules.includes(m) ? 'checked' : ''}>${icon(MODULE_ICON[m], { size: 16 })} ${MODULES[m].label}</label>`)}</div>
          </div></div>
        <div class="actions"><button class="btn btn--primary" type="submit">${isNew ? 'Nutzer anlegen' : 'Speichern'}</button>
          <a class="btn btn--ghost" href="/admin/nutzer">Abbrechen</a></div>
      </div></form>
      ${isNew || user.id === req.user.id ? '' : html`<form method="post" action="/admin/nutzer/${user.id}/loeschen" class="card" data-confirm="Diesen Nutzer wirklich löschen?"><div class="card__body"><div class="settings-row">
        ${csrfField(req)}<div><h3>Nutzer löschen</h3><p>Der Verlauf bleibt erhalten (mit Namen).</p></div>
        <div><button class="btn btn--danger" type="submit">${icon('trash', { size: 16 })}Nutzer löschen</button></div></div></div></form>`}`,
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
