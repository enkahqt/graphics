'use strict';
const { html, csrfField, errorList, siteUrl, formatDate, dateParts, pageHeader, emptyState, icon } = require('../views/layout');
const { ValidationError, tournamentFromForm, validateTournament, newId, todayIso } = require('../modules');
const { siteAccess, httpError } = require('../guards');

module.exports = function tournamentRoutes(app, { store, config }) {
  const base = (site) => `/s/${site.slug}/turniere`;
  const load = (site) => (store.getContent(site.id, 'tournaments') || []).slice();
  const range = (t) => formatDate(t.date) + (t.until ? ' – ' + formatDate(t.until) : '');

  app.get('/s/:slug/turniere', siteAccess(store, 'tournaments'), (req, res) => {
    const { site, allowed } = req;
    const today = todayIso(config.timeZone);
    const list = load(site).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
    const upcoming = list.filter((t) => (t.until || t.date) >= today);
    const past = list.filter((t) => (t.until || t.date) < today).reverse();
    const row = (t, isPast) => {
      const p = dateParts(t.date);
      return html`<li data-filter-row data-text="${`${t.name} ${t.format}`.toLowerCase()}"><a class="list__row" href="${base(site)}/${t.id}">
        <span class="datebadge ${isPast ? 'datebadge--past' : ''}"><b>${p.d}</b><small>${p.m}</small></span>
        <span class="list__main"><span class="list__title">${t.name}</span>
          <span class="list__meta"><span>${range(t)}</span>${t.format ? html`<span class="sep"></span><span>${t.format}</span>` : ''}</span></span>
        <span class="list__side">${t.link ? html`<span class="badge" title="mit Link">${icon('link', { size: 12 })}Link</span>` : ''}${icon('chevronRight', { size: 16 })}</span></a></li>`;
    };
    res.render({
      title: 'Turniere', site, allowed, current: 'tournaments',
      body: html`${pageHeader({ eyebrow: site.name, title: 'Turniere', desc: 'Termine und Formate für den Turnierkalender.', actions: html`<a class="btn btn--primary" href="${base(site)}/neu">${icon('plus', { size: 16 })}Neues Turnier</a>` })}
      ${list.length ? html`<div class="toolbar"><div class="search">${icon('search', { size: 16 })}<input type="search" placeholder="Turniere durchsuchen" aria-label="Turniere durchsuchen" data-filter-input="t"></div></div>` : ''}
      <div data-filter-list="t">
      <div class="section-title"><h2>Kommende Termine</h2><span class="faint small">${upcoming.length}</span></div>
      <section class="card">${upcoming.length ? html`<ul class="list">${upcoming.map((t) => row(t, false))}</ul>`
        : emptyState({ iconName: 'trophy', title: 'Keine kommenden Turniere', text: 'Tragen Sie die nächsten Termine ein – sie erscheinen automatisch in der richtigen Reihenfolge.', action: html`<a class="btn btn--primary" href="${base(site)}/neu">${icon('plus', { size: 16 })}Turnier eintragen</a>` })}</section>
      ${past.length ? html`<div class="section-title"><h2>Vergangen</h2><span class="faint small">${past.length}</span></div>
        <section class="card"><ul class="list">${past.map((t) => row(t, true))}</ul></section>` : ''}
      </div>`,
    });
  });

  function form(req, res, { item, errors, status = 200 }) {
    const { site, allowed } = req;
    const isNew = !item.id;
    res.status(status).render({
      title: isNew ? 'Neues Turnier' : item.name, site, allowed, current: 'tournaments',
      body: html`${pageHeader({ back: { href: base(site), label: 'Turniere' }, title: isNew ? 'Neues Turnier' : 'Turnier bearbeiten' })}
      ${errorList(errors)}
      <form method="post" action="${isNew ? base(site) : base(site) + '/' + item.id}" class="card card--narrow"><div class="card__body stack">
        ${csrfField(req)}
        <label class="fl"><span class="fl__label">Name</span><input name="name" value="${item.name}" required maxlength="200" placeholder="z. B. Clubmeisterschaft"></label>
        <div class="fields fields--2">
          <label class="fl"><span class="fl__label">Datum</span><input type="date" name="date" value="${item.date}" required></label>
          <label class="fl"><span class="fl__label">Bis <small>optional</small></span><input type="date" name="until" value="${item.until}"></label>
        </div>
        <label class="fl"><span class="fl__label">Format</span><input name="format" value="${item.format}" maxlength="120" placeholder="z. B. Einzel Stableford, vorgabewirksam"></label>
        <label class="fl"><span class="fl__label">Link <small>optional, z. B. Ausschreibung</small></span><input type="url" name="link" value="${item.link}" maxlength="500" placeholder="https://"></label>
        <div class="actions"><button class="btn btn--primary btn--lg" type="submit">Speichern &amp; veröffentlichen</button>
          <a class="btn btn--ghost" href="${base(site)}">Abbrechen</a>
          ${isNew ? '' : html`<button class="btn btn--danger" type="submit" form="delete-t">${icon('trash', { size: 16 })}Löschen</button>`}</div>
      </div></form>
      ${isNew ? '' : html`<form method="post" action="${base(site)}/${item.id}/loeschen" id="delete-t" data-confirm="Dieses Turnier wirklich löschen?">${csrfField(req)}</form>`}`,
    });
  }

  app.get('/s/:slug/turniere/neu', siteAccess(store, 'tournaments'), (req, res) => {
    form(req, res, { item: { date: '', until: '', name: '', format: '', link: '' } });
  });

  function save(req, res, existing) {
    const { site } = req;
    const draft = { ...tournamentFromForm(req.body), id: existing ? existing.id : undefined };
    try { validateTournament(draft); } catch (e) {
      if (e instanceof ValidationError) return form(req, res, { item: draft, errors: e.errors, status: 422 });
      throw e;
    }
    const list = load(site);
    let summary;
    if (existing) {
      list[list.findIndex((t) => t.id === existing.id)] = draft;
      summary = `Turnier „${draft.name}“ geändert`;
    } else {
      draft.id = newId();
      list.push(draft);
      summary = `Turnier „${draft.name}“ angelegt`;
    }
    try { store.saveAndPublish(site, 'tournaments', list, req.user, summary); } catch (e) {
      return form(req, res, { item: draft, errors: ['Veröffentlichen fehlgeschlagen: ' + e.message], status: 500 });
    }
    req.flash('ok', 'Turnier gespeichert und veröffentlicht.', siteUrl(site));
    res.redirect(303, base(site));
  }

  const find = (req) => {
    const item = load(req.site).find((t) => t.id === String(req.params.id));
    if (!item) throw httpError(404);
    return item;
  };

  app.post('/s/:slug/turniere', siteAccess(store, 'tournaments'), (req, res) => save(req, res, null));
  app.get('/s/:slug/turniere/:id', siteAccess(store, 'tournaments'), (req, res) => form(req, res, { item: find(req) }));
  app.post('/s/:slug/turniere/:id', siteAccess(store, 'tournaments'), (req, res) => save(req, res, find(req)));
  app.post('/s/:slug/turniere/:id/loeschen', siteAccess(store, 'tournaments'), (req, res) => {
    const item = find(req);
    store.saveAndPublish(req.site, 'tournaments', load(req.site).filter((t) => t.id !== item.id), req.user, `Turnier „${item.name}“ gelöscht`);
    req.flash('ok', 'Turnier gelöscht.', siteUrl(req.site));
    res.redirect(303, base(req.site));
  });
};
