'use strict';
const { html, csrfField, errorList, siteUrl } = require('../views/layout');
const { ValidationError, hoursFromForm, validateHours, emptyData } = require('../modules');
const { siteAccess } = require('../guards');

const DEFAULT_AREAS = ['Sekretariat', 'Gastronomie', 'Proshop'];

module.exports = function hoursRoutes(app, { store }) {
  const base = (site) => `/s/${site.slug}/oeffnungszeiten`;

  function page(req, res, { data, errors, unsaved, status = 200 }) {
    const { site, allowed } = req;
    // je Bereich zwei leere Zeilen zum Ergänzen
    const areas = data.areas.map((a) => ({ ...a, times: [...a.times, { days: '', time: '' }, { days: '', time: '' }] }));
    res.status(status).render({
      title: 'Öffnungszeiten', site, allowed, current: 'hours',
      body: html`<header class="pagehead"><div><p class="eyebrow">${site.name}</p><h1>Öffnungszeiten</h1></div>
        ${siteUrl(site) ? html`<a class="btn btn--ghost" href="${siteUrl(site)}" target="_blank" rel="noopener">Website ansehen ↗</a>` : ''}</header>
      ${errorList(errors)}
      ${unsaved ? html`<div class="flash flash--warn" role="status"><p>Noch nicht gespeichert – bitte unten auf „Speichern &amp; veröffentlichen“ tippen.</p></div>` : ''}
      <form method="post" action="${base(site)}" class="stack">
        ${csrfField(req)}
        <button type="submit" name="op" value="save" class="sr-only" tabindex="-1" aria-hidden="true">Speichern</button>
        <input type="hidden" name="count" value="${areas.length}">
        ${areas.map((a, i) => html`<section class="card stack">
          <div class="status-item__head">
            <label class="sr-only" for="name_${i}">Bereich</label>
            <input class="status-item__label" id="name_${i}" name="name_${i}" value="${a.name}" placeholder="z. B. Sekretariat" maxlength="80">
            <button class="iconbtn iconbtn--danger" type="submit" name="op" value="del:${i}" aria-label="Bereich ${a.name} entfernen" title="Bereich entfernen">×</button>
          </div>
          <input type="hidden" name="rows_${i}" value="${a.times.length}">
          <div class="hours-rows">
            ${a.times.map((t, r) => html`<div class="hours-row">
              <label class="field field--compact"><span>Tage</span><input name="days_${i}_${r}" value="${t.days}" placeholder="Mo – Fr" maxlength="60"></label>
              <label class="field field--compact"><span>Zeit</span><input name="time_${i}_${r}" value="${t.time}" placeholder="9:00 – 17:00 Uhr" maxlength="80"></label>
            </div>`)}
          </div>
          <label class="field field--compact"><span>Saisonaler Hinweis <small>(optional)</small></span>
            <input name="note_${i}" value="${a.note}" maxlength="300" placeholder="z. B. Im Winter nach Vereinbarung"></label>
        </section>`)}
        <p><button class="btn btn--ghost btn--block" type="submit" name="op" value="add">+ Bereich hinzufügen</button></p>
        <section class="card"><label class="field"><span>Allgemeiner Hinweis <small>(optional)</small></span>
          <textarea name="notice" rows="2" maxlength="600">${data.notice}</textarea></label></section>
        <div class="savebar"><button class="btn btn--primary btn--block btn--lg" type="submit" name="op" value="save">Speichern &amp; veröffentlichen</button>
          <p class="muted small">Leere Zeilen werden beim Speichern ignoriert.</p></div>
      </form>`,
    });
  }

  app.get('/s/:slug/oeffnungszeiten', siteAccess(store, 'hours'), (req, res) => {
    let data = store.getContent(req.site.id, 'hours');
    if (!data) data = { ...emptyData('hours'), areas: DEFAULT_AREAS.map((name) => ({ name, note: '', times: [] })) };
    page(req, res, { data });
  });

  app.post('/s/:slug/oeffnungszeiten', siteAccess(store, 'hours'), (req, res) => {
    const draft = hoursFromForm(req.body);
    const op = String(req.body.op || 'save');
    const del = op.match(/^del:(\d+)$/);
    const clean = (d) => ({ ...d, areas: d.areas.map((a) => ({ ...a, times: a.times.filter((t) => t.days || t.time) })) });
    if (op === 'add') {
      const d = clean(draft); d.areas.push({ name: '', note: '', times: [] });
      return page(req, res, { data: d, unsaved: true });
    }
    if (del) {
      const d = clean(draft); d.areas.splice(parseInt(del[1], 10), 1);
      return page(req, res, { data: d, unsaved: true });
    }
    let data;
    try { data = validateHours(draft); } catch (e) {
      if (e instanceof ValidationError) return page(req, res, { data: clean(draft), errors: e.errors, status: 422 });
      throw e;
    }
    try { store.saveAndPublish(req.site, 'hours', data, req.user, 'Öffnungszeiten gespeichert'); } catch (e) {
      return page(req, res, { data: clean(draft), errors: ['Veröffentlichen fehlgeschlagen: ' + e.message], status: 500 });
    }
    req.flash('ok', 'Öffnungszeiten gespeichert und veröffentlicht.', siteUrl(req.site));
    res.redirect(303, base(req.site));
  });
};
