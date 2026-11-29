'use strict';
const { html, csrfField, errorList, siteUrl, formatDateTime } = require('../views/layout');
const { STATES, FORMATS, ValidationError, statusFromForm, validateStatus, emptyData, germanLongDate, germanDate } = require('../modules');
const { siteAccess } = require('../guards');

module.exports = function statusRoutes(app, { store, config }) {
  const base = (site) => `/s/${site.slug}/platzstatus`;

  function page(req, res, { data, errors, unsaved, status = 200 }) {
    const { site, allowed } = req;
    const fmt = FORMATS[site.format] || FORMATS['js-global'];
    const states = fmt.states;
    const saved = store.getContent(site.id, 'status');
    const stand = saved && saved.updatedAt
      ? (site.format === 'gcrr-status-v2' ? germanLongDate(new Date(saved.updatedAt), config.timeZone) : germanDate(new Date(saved.updatedAt), config.timeZone))
      : null;
    const items = data.items.length ? data.items : [];
    const weather = [0, 1, 2].map((i) => (data.weather || [])[i] || { tag: '', temp: '', text: '' });

    res.status(status).render({
      title: 'Platzstatus', site, allowed, current: 'status',
      body: html`<header class="pagehead">
        <div><p class="eyebrow">${site.name}</p><h1>Platzstatus</h1>
        <p class="muted">${stand ? html`Auf der Website: Stand ${stand}` : 'Noch nicht veröffentlicht'}</p></div>
        ${siteUrl(site) ? html`<a class="btn btn--ghost" href="${siteUrl(site)}" target="_blank" rel="noopener">Website ansehen ↗</a>` : ''}
      </header>
      ${errorList(errors)}
      ${unsaved ? html`<div class="flash flash--warn" role="status"><p>Noch nicht gespeichert – bitte unten auf „Speichern &amp; veröffentlichen“ tippen.</p></div>` : ''}
      <form method="post" action="${base(site)}" class="status-form" id="status-form">
        ${csrfField(req)}
        <input type="hidden" name="count" value="${items.length}">
        <!-- Standard-Schaltfläche für die Eingabetaste: speichern, nicht verschieben -->
        <button type="submit" name="op" value="save" class="sr-only" tabindex="-1" aria-hidden="true">Speichern</button>
        <ol class="status-items">
          ${items.map((it, i) => html`<li class="status-item card" data-state="${it.state}">
            <div class="status-item__head">
              <label class="sr-only" for="label_${i}">Bezeichnung</label>
              <input class="status-item__label" id="label_${i}" name="label_${i}" value="${it.label}" placeholder="z. B. Loch 1 – 9" maxlength="80">
              <div class="status-item__tools">
                <button class="iconbtn" type="submit" name="op" value="up:${i}" ${i === 0 ? 'disabled' : ''} aria-label="${it.label || 'Eintrag'} nach oben" title="Nach oben">↑</button>
                <button class="iconbtn" type="submit" name="op" value="down:${i}" ${i === items.length - 1 ? 'disabled' : ''} aria-label="${it.label || 'Eintrag'} nach unten" title="Nach unten">↓</button>
                <button class="iconbtn iconbtn--danger" type="submit" name="op" value="del:${i}" aria-label="${it.label || 'Eintrag'} entfernen" title="Entfernen">×</button>
              </div>
            </div>
            <fieldset class="toggle" role="radiogroup" aria-label="Zustand ${it.label}">
              ${states.map((st) => html`<label class="toggle__opt toggle__opt--${st}">
                <input type="radio" name="state_${i}" value="${st}" ${it.state === st || (st === 'none' && it.state === 'info') || (st === 'info' && it.state === 'none') ? 'checked' : ''} data-default="${STATES[st].defaultText}">
                <span>${STATES[st].label}</span></label>`)}
            </fieldset>
            <label class="field field--compact"><span>Anzeigetext</span>
              <input name="text_${i}" value="${it.text}" placeholder="${STATES[it.state] ? STATES[it.state].defaultText : ''}" maxlength="80" data-text></label>
          </li>`)}
        </ol>
        <p><button class="btn btn--ghost btn--block" type="submit" name="op" value="add">+ Eintrag hinzufügen</button></p>
        ${site.format === 'gcrr-status-v2' ? html`<p class="muted small">Hinweis: Einträge, die mit „Loch“ beginnen, erscheinen auf der Website als Bahnen (oben, groß); alle anderen als Einrichtungen.</p>` : ''}

        <section class="card stack">
          <label class="field"><span>Hinweistext <small>(erscheint unter dem Platzstatus)</small></span>
            <textarea name="notice" rows="3" maxlength="600">${data.notice}</textarea></label>
          ${fmt.statusExtras ? html`
          <label class="field"><span>Wintergreenfee / Saisonhinweis <small>(leer lassen, um ihn auszublenden)</small></span>
            <textarea name="season" rows="2" maxlength="300">${data.season || ''}</textarea></label>
          <fieldset class="fieldset"><legend>Wetter (3 Tage)</legend>
            <div class="weather-rows">
              ${weather.map((w, i) => html`<div class="weather-row">
                <label class="field field--compact"><span>Tag</span><input name="wtag_${i}" value="${w.tag}" placeholder="${['Fr', 'Sa', 'So'][i]}" maxlength="12"></label>
                <label class="field field--compact"><span>Temperatur</span><input name="wtemp_${i}" value="${w.temp}" placeholder="7°" maxlength="12"></label>
                <label class="field field--compact"><span>Wetter</span><input name="wtext_${i}" value="${w.text}" placeholder="Sonnig" maxlength="40"></label>
              </div>`)}
            </div>
          </fieldset>` : html`<input type="hidden" name="season" value="${data.season || ''}">
            ${weather.map((w, i) => html`<input type="hidden" name="wtag_${i}" value="${w.tag}"><input type="hidden" name="wtemp_${i}" value="${w.temp}"><input type="hidden" name="wtext_${i}" value="${w.text}">`)}`}
        </section>

        <div class="savebar">
          <button class="btn btn--primary btn--block btn--lg" type="submit" name="op" value="save">Speichern &amp; veröffentlichen</button>
          <p class="muted small">Das Datum „Stand“ wird automatisch auf heute gesetzt.</p>
        </div>
      </form>`,
    });
  }

  app.get('/s/:slug/platzstatus', siteAccess(store, 'status'), (req, res) => {
    const data = store.getContent(req.site.id, 'status') || emptyData('status');
    page(req, res, { data: { ...emptyData('status'), ...data } });
  });

  app.post('/s/:slug/platzstatus', siteAccess(store, 'status'), (req, res) => {
    const { site } = req;
    const draft = statusFromForm(req.body);
    const op = String(req.body.op || 'save');
    const m = op.match(/^(up|down|del):(\d+)$/);
    if (op === 'add' || m) {
      const items = draft.items;
      if (op === 'add') items.push({ label: '', state: 'open', text: '' });
      else {
        const i = parseInt(m[2], 10);
        if (i >= 0 && i < items.length) {
          if (m[1] === 'del') items.splice(i, 1);
          else {
            const j = m[1] === 'up' ? i - 1 : i + 1;
            if (j >= 0 && j < items.length) [items[i], items[j]] = [items[j], items[i]];
          }
        }
      }
      return page(req, res, { data: draft, unsaved: true });
    }
    let data;
    try { data = validateStatus(draft); } catch (e) {
      if (e instanceof ValidationError) return page(req, res, { data: draft, errors: e.errors, status: 422 });
      throw e;
    }
    data.updatedAt = new Date().toISOString();
    try {
      store.saveAndPublish(site, 'status', data, req.user, 'Platzstatus gespeichert');
    } catch (e) {
      return page(req, res, { data: draft, errors: ['Veröffentlichen fehlgeschlagen: ' + e.message + ' Bitte F18 Studio informieren.'], status: 500 });
    }
    req.flash('ok', `Platzstatus gespeichert und veröffentlicht (${formatDateTime(data.updatedAt, config.timeZone)}).`, siteUrl(site));
    res.redirect(303, `/s/${site.slug}/platzstatus`);
  });
};
