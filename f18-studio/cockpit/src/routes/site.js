'use strict';
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { html, csrfField, ago, formatDateTime, siteUrl } = require('../views/layout');
const { MODULES } = require('../modules');
const { siteAccess, httpError } = require('../guards');
const { siteRoot, uploadDir } = require('../paths');

/** Kurzbeschreibung eines Daten-Standes für den Verlauf. */
function describe(module, data) {
  switch (module) {
    case 'status': {
      const items = data.items || [];
      const open = items.filter((i) => i.state === 'open').length;
      return `${items.length} Einträge, davon ${open} offen` + (items.length ? ': ' + items.map((i) => `${i.label} – ${i.text || i.state}`).join(' · ') : '');
    }
    case 'news': {
      const pub = data.filter((n) => n.published).length;
      return `${data.length} Meldungen (${pub} veröffentlicht)`;
    }
    case 'tournaments': return `${data.length} Turniere`;
    case 'hours': return `${(data.areas || []).length} Bereiche` + ((data.areas || []).length ? ': ' + data.areas.map((a) => a.name).join(', ') : '');
    default: return '';
  }
}

module.exports = function siteRoutes(app, { store, config }) {
  /* ---------- Übersicht einer Website ---------- */
  app.get('/s/:slug', siteAccess(store), (req, res) => {
    const { site, allowed } = req;
    const url = siteUrl(site);
    res.render({
      title: site.name, site, allowed, current: 'overview',
      body: html`<header class="pagehead">
        <div><p class="eyebrow">Ihre Website</p><h1>${site.name}</h1>${site.domain ? html`<p class="muted">${site.domain}</p>` : ''}</div>
        ${url ? html`<a class="btn btn--ghost" href="${url}" target="_blank" rel="noopener">Website ansehen ↗</a>` : ''}
      </header>
      <p class="lead">Was möchten Sie heute aktualisieren?</p>
      <div class="tiles">
        ${allowed.map((m) => {
          const last = store.lastChangeModule(site.id, m);
          return html`<a class="tile tile--${m}" href="/s/${site.slug}/${MODULES[m].path}">
            <span class="tile__title">${MODULES[m].label}</span>
            <span class="tile__hint">${MODULES[m].hint}</span>
            <span class="tile__meta">${last ? html`Zuletzt ${ago(last.created_at)} · ${last.user_name}` : 'Noch nicht bearbeitet'}</span>
          </a>`;
        })}
      </div>
      ${allowed.length ? '' : html`<section class="card"><p>Für Ihren Zugang sind noch keine Bereiche freigegeben. Bitte wenden Sie sich an F18 Studio.</p></section>`}`,
    });
  });

  /* ---------- Verlauf und Wiederherstellen ---------- */
  app.get('/s/:slug/versionen', siteAccess(store), (req, res) => {
    const { site, allowed } = req;
    const versions = store.listVersions(site.id, allowed, 100);
    const latestId = {};
    for (const v of versions) if (!latestId[v.module]) latestId[v.module] = v.id;
    res.render({
      title: 'Verlauf', site, allowed, current: 'versions',
      body: html`<header class="pagehead"><div><p class="eyebrow">${site.name}</p><h1>Verlauf</h1></div></header>
      <p class="lead">Jede Änderung wird gespeichert. Mit „Wiederherstellen“ wird ein früherer Stand sofort wieder veröffentlicht.</p>
      <section class="card"><ol class="versions">
        ${versions.length ? '' : html`<li class="muted">Noch keine Änderungen.</li>`}
        ${versions.map((v) => html`<li class="version">
          <div class="version__main">
            <span class="badge badge--${v.module}">${MODULES[v.module] ? MODULES[v.module].label : v.module}</span>
            <strong>${v.summary}</strong>
            <small class="muted">${formatDateTime(v.created_at, config.timeZone)} · ${v.user_name}</small>
            <details><summary>Inhalt anzeigen</summary><p class="small">${describe(v.module, JSON.parse(v.data))}</p></details>
          </div>
          ${latestId[v.module] === v.id
            ? html`<span class="muted small">aktueller Stand</span>`
            : html`<form method="post" action="/s/${site.slug}/versionen/${v.id}/wiederherstellen" data-confirm="Diesen Stand wiederherstellen und sofort veröffentlichen?">
                ${csrfField(req)}<button class="btn btn--small" type="submit">Wiederherstellen</button></form>`}
        </li>`)}
      </ol></section>`,
    });
  });

  app.post('/s/:slug/versionen/:id/wiederherstellen', siteAccess(store), (req, res, next) => {
    const { site, allowed } = req;
    const v = store.getVersion(parseInt(req.params.id, 10) || 0, site.id);
    if (!v) return next(httpError(404));
    if (!allowed.includes(v.module)) return next(httpError(403));
    const data = JSON.parse(v.data);
    if (v.module === 'status') data.updatedAt = new Date().toISOString();
    const when = formatDateTime(v.created_at, config.timeZone);
    try {
      store.saveAndPublish(site, v.module, data, req.user, `Wiederhergestellt: Stand vom ${when}`);
      req.flash('ok', `${MODULES[v.module].label}: Stand vom ${when} wiederhergestellt und veröffentlicht.`, siteUrl(site));
    } catch (e) {
      req.flash('error', 'Wiederherstellen fehlgeschlagen: ' + e.message);
    }
    res.redirect(303, `/s/${site.slug}/versionen`);
  });

  /* ---------- Hochgeladene Bilder (Vorschau im Cockpit) ---------- */
  app.get('/s/:slug/bild/:file', siteAccess(store), (req, res, next) => {
    const file = String(req.params.file);
    if (!/^[a-z0-9-]{1,80}\.webp$/.test(file)) return next(httpError(404));
    const full = path.join(uploadDir(config, req.site), file);
    if (!fs.existsSync(full)) return next(httpError(404));
    res.set('Cache-Control', 'private, max-age=86400');
    res.sendFile(full);
  });

  /* ---------- Lokale Vorschau der Website (nur PREVIEW_SITES=true) ---------- */
  if (config.previewSites) {
    app.get('/vorschau/:slug', (req, res, next) => {
      if (req.path.endsWith('/')) return next();
      res.redirect(301, `/vorschau/${encodeURIComponent(req.params.slug)}/`);
    });
    app.use('/vorschau/:slug', siteAccess(store), (req, res, next) => {
      // Die Kunden-Website hat eigene Skripte/Styles → eigene, lockerere CSP
      res.set('Content-Security-Policy', "frame-ancestors 'none'");
      res.set('Cache-Control', 'no-cache');
      express.static(siteRoot(config, req.site), { dotfiles: 'deny', index: 'index.html', etag: true })(req, res, next);
    });
  }
};

module.exports.describe = describe;
