'use strict';
const { html, csrfField, errorList, siteUrl, formatDate } = require('../views/layout');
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
    const past = list.filter((t) => (t.until || t.date) < today);
    const row = (t) => html`<li class="list__item"><a class="list__link" href="${base(site)}/${t.id}">
      <span class="list__date">${range(t)}</span>
      <span class="list__body"><span class="list__title">${t.name}</span>
      <span class="list__meta">${t.format || ''}${t.link ? ' · mit Link' : ''}</span></span></a></li>`;
    res.render({
      title: 'Turniere', site, allowed, current: 'tournaments',
      body: html`<header class="pagehead"><div><p class="eyebrow">${site.name}</p><h1>Turniere</h1></div>
        <a class="btn btn--primary" href="${base(site)}/neu">+ Neues Turnier</a></header>
      <section class="card"><h2>Kommende Termine</h2><ul class="list">
        ${upcoming.length ? upcoming.map(row) : html`<li class="muted">Keine kommenden Turniere eingetragen.</li>`}
      </ul></section>
      ${past.length ? html`<section class="card"><details><summary>Vergangene Turniere (${past.length})</summary><ul class="list">${past.map(row)}</ul></details></section>` : ''}`,
    });
  });

  function form(req, res, { item, errors, status = 200 }) {
    const { site, allowed } = req;
    const isNew = !item.id;
    res.status(status).render({
      title: isNew ? 'Neues Turnier' : item.name, site, allowed, current: 'tournaments',
      body: html`<header class="pagehead"><div><p class="eyebrow"><a href="${base(site)}">Turniere</a></p><h1>${isNew ? 'Neues Turnier' : 'Turnier bearbeiten'}</h1></div></header>
      ${errorList(errors)}
      <form method="post" action="${isNew ? base(site) : base(site) + '/' + item.id}" class="card stack">
        ${csrfField(req)}
        <div class="row2">
          <label class="field"><span>Datum</span><input type="date" name="date" value="${item.date}" required></label>
          <label class="field"><span>Bis <small>(optional, bei mehrtägigen Turnieren)</small></span><input type="date" name="until" value="${item.until}"></label>
        </div>
        <label class="field"><span>Name</span><input name="name" value="${item.name}" required maxlength="200" placeholder="z. B. Clubmeisterschaft"></label>
        <label class="field"><span>Format</span><input name="format" value="${item.format}" maxlength="120" placeholder="z. B. Einzel Stableford, vorgabewirksam"></label>
        <label class="field"><span>Link <small>(optional, z. B. Ausschreibung)</small></span><input type="url" name="link" value="${item.link}" maxlength="500" placeholder="https://"></label>
        <div class="actions"><button class="btn btn--primary btn--lg" type="submit">Speichern &amp; veröffentlichen</button>
          <a class="btn btn--ghost" href="${base(site)}">Abbrechen</a></div>
      </form>
      ${isNew ? '' : html`<form method="post" action="${base(site)}/${item.id}/loeschen" class="card stack" data-confirm="Dieses Turnier wirklich löschen?">
        ${csrfField(req)}<h2>Turnier löschen</h2><div><button class="btn btn--danger" type="submit">Turnier löschen</button></div></form>`}`,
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
