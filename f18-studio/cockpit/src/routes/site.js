'use strict';
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { html, csrfField, ago, formatDateTime, siteUrl, pageHeader, emptyState, icon, MODULE_ICON } = require('../views/layout');
const { counts, ring } = require('../views/widgets');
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
    const status = allowed.includes('status') ? store.getContent(site.id, 'status') : null;
    const items = status ? status.items || [] : [];
    const c = counts(items);
    const lastStatus = status ? store.lastChangeModule(site.id, 'status') : null;
    const recent = store.recentSiteVersions(site.id, 8).filter((v) => allowed.includes(v.module)).slice(0, 5);
    res.render({
      title: site.name, site, allowed, current: 'overview',
      body: html`${pageHeader({ eyebrow: 'Ihre Website', title: site.name, desc: site.domain || '', actions: url ? html`<a class="btn" href="${url}" target="_blank" rel="noopener">${icon('external', { size: 16 })}Website ansehen</a>` : '' })}
      ${status ? html`<section class="card summary">
        ${ring(c.open, c.total)}
        <div class="summary__text"><strong>${c.open} von ${c.total} Bereichen offen</strong>
          <span>${lastStatus ? `Zuletzt aktualisiert ${ago(lastStatus.created_at)} von ${lastStatus.user_name}` : 'Noch nicht aktualisiert'}</span></div>
        <a class="btn btn--primary hide-sm" href="/s/${site.slug}/platzstatus">Status ändern</a>
      </section>` : ''}
      <div class="section-title"><h2>Was möchten Sie aktualisieren?</h2></div>
      ${allowed.length ? html`<div class="tiles">
        ${allowed.map((m) => {
          const last = store.lastChangeModule(site.id, m);
          return html`<a class="card tile" href="/s/${site.slug}/${MODULES[m].path}">
            <span class="tile__icon">${icon(MODULE_ICON[m], { size: 19 })}</span>
            <span class="tile__title">${MODULES[m].label}${icon('chevronRight', { size: 16 })}</span>
            <p class="tile__hint">${MODULES[m].hint}</p>
            <span class="tile__meta">${last ? `Zuletzt ${ago(last.created_at)} · ${last.user_name}` : 'Noch nicht bearbeitet'}</span>
          </a>`;
        })}
      </div>` : html`<div class="card">${emptyState({ iconName: 'alert', title: 'Noch keine Bereiche freigegeben', text: 'Bitte wenden Sie sich an F18 Studio.' })}</div>`}
      ${recent.length ? html`<div class="section-title"><h2>Letzte Änderungen</h2><a href="/s/${site.slug}/versionen">Gesamter Verlauf</a></div>
      <section class="card"><ul class="feed">${recent.map((v) => html`<li>
        <span class="feed__icon">${icon(MODULE_ICON[v.module] || 'sparkle', { size: 15 })}</span>
        <span class="feed__text"><strong>${v.summary}</strong><small>${v.user_name} · ${ago(v.created_at)}</small></span></li>`)}</ul></section>` : ''}`,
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
      body: html`${pageHeader({ eyebrow: site.name, title: 'Verlauf', desc: 'Jede Änderung wird gespeichert. „Wiederherstellen“ veröffentlicht einen früheren Stand sofort wieder.' })}
      <section class="card">
        ${versions.length ? html`<ol class="timeline">
        ${versions.map((v) => html`<li class="tl">
          <span class="tl__icon">${icon(MODULE_ICON[v.module] || 'sparkle', { size: 16 })}</span>
          <div class="tl__main">
            <strong>${v.summary}</strong>
            <div class="tl__meta"><span class="badge">${MODULES[v.module] ? MODULES[v.module].label : v.module}</span><span>${v.user_name}</span><span>·</span><time datetime="${v.created_at}" title="${formatDateTime(v.created_at, config.timeZone)}">${formatDateTime(v.created_at, config.timeZone)}</time></div>
            <details><summary>Inhalt anzeigen</summary><p>${describe(v.module, JSON.parse(v.data))}</p></details>
          </div>
          <div class="tl__side">
          ${latestId[v.module] === v.id
            ? html`<span class="badge badge--open">Aktuell</span>`
            : html`<form method="post" action="/s/${site.slug}/versionen/${v.id}/wiederherstellen" data-confirm="Diesen Stand wiederherstellen und sofort veröffentlichen?">
                ${csrfField(req)}<button class="btn btn--sm" type="submit" aria-label="Wiederherstellen">${icon('restore', { size: 15 })}<span class="hide-sm" aria-hidden="true">Wiederherstellen</span></button></form>`}
          </div>
        </li>`)}
        </ol>` : emptyState({ iconName: 'history', title: 'Noch keine Änderungen', text: 'Sobald etwas gespeichert wird, erscheint es hier.' })}
      </section>`,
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
