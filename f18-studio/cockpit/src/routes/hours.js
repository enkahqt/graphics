'use strict';
const { html, csrfField, errorList, siteUrl, pageHeader, emptyState, icon } = require('../views/layout');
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
      body: html`${pageHeader({ eyebrow: site.name, title: 'Öffnungszeiten', desc: 'Zeiten je Bereich. Leere Zeilen werden beim Speichern ignoriert.',
        actions: siteUrl(site) ? html`<a class="btn hide-sm" href="${siteUrl(site)}" target="_blank" rel="noopener">${icon('external', { size: 16 })}Website ansehen</a>` : '' })}
      ${errorList(errors)}
      <form method="post" action="${base(site)}" data-dirty-form>
        ${csrfField(req)}
        <button type="submit" name="op" value="save" class="sr-only" tabindex="-1" aria-hidden="true">Speichern</button>
        <input type="hidden" name="count" value="${areas.length}">
        <div class="card--narrow">
        ${areas.length ? '' : html`<div class="card">${emptyState({ iconName: 'clock', title: 'Noch keine Bereiche', text: 'Legen Sie z. B. Sekretariat, Gastronomie und Proshop an.' })}</div>`}
        ${areas.map((a, i) => html`<section class="card area">
          <div class="area__head">
            <span class="tile__icon">${icon('clock', { size: 17 })}</span>
            <div class="row__name"><label class="sr-only" for="name_${i}">Bereich</label>
              <input id="name_${i}" name="name_${i}" value="${a.name}" placeholder="z. B. Sekretariat" maxlength="80"></div>
            <button class="iconbtn iconbtn--ghost iconbtn--danger" type="submit" name="op" value="del:${i}" aria-label="Bereich ${a.name} entfernen" title="Bereich entfernen">${icon('trash', { size: 16 })}</button>
          </div>
          <input type="hidden" name="rows_${i}" value="${a.times.length}">
          <div class="area__rows">
            ${a.times.map((t, r) => html`<div class="area__row">
              <label class="fl fl--compact"><span class="fl__label">Tage</span><input name="days_${i}_${r}" value="${t.days}" placeholder="${r === 0 ? 'Mo – Fr' : ''}" maxlength="60"></label>
              <label class="fl fl--compact"><span class="fl__label">Zeit</span><input name="time_${i}_${r}" value="${t.time}" placeholder="${r === 0 ? '9:00 – 17:00 Uhr' : ''}" maxlength="80"></label>
            </div>`)}
            <label class="fl fl--compact"><span class="fl__label">Saisonaler Hinweis <small>optional</small></span>
              <input name="note_${i}" value="${a.note}" maxlength="300" placeholder="z. B. Im Winter nach Vereinbarung"></label>
          </div>
        </section>`)}
        <button class="addrow" type="submit" name="op" value="add">${icon('plus', { size: 16 })}Bereich hinzufügen</button>
        <section class="card area"><label class="fl"><span class="fl__label">Allgemeiner Hinweis <small>optional</small></span>
          <textarea name="notice" rows="2" maxlength="600">${data.notice}</textarea></label></section>
        <div class="savebar ${unsaved ? 'is-dirty' : ''}" data-savebar>
          <span class="savebar__text"><span class="dot"></span><span class="savebar__js" data-dirty-count>${unsaved ? 'Ungespeicherte Änderungen' : 'Keine Änderungen'}</span><span class="savebar__nojs">Änderungen</span></span>
          <a class="btn btn--ghost btn--sm" href="${base(site)}">Verwerfen</a>
          <button class="btn btn--primary" type="submit" name="op" value="save">Veröffentlichen</button>
        </div>
        </div>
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
