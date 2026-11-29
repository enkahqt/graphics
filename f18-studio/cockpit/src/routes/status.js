'use strict';
const { html, csrfField, errorList, siteUrl, ago, pageHeader, icon } = require('../views/layout');
const { counts, ring, statusPreview } = require('../views/widgets');
const { STATES, FORMATS, ValidationError, statusFromForm, validateStatus, emptyData, germanLongDate, germanDate } = require('../modules');
const { siteAccess } = require('../guards');

const SEG_LABEL = { open: 'Offen', closed: 'Geschlossen', info: 'Hinweis', none: '–' };

module.exports = function statusRoutes(app, { store, config }) {
  const base = (site) => `/s/${site.slug}/platzstatus`;

  function page(req, res, { data, errors, unsaved, status = 200 }) {
    const { site, allowed } = req;
    const fmt = FORMATS[site.format] || FORMATS['js-global'];
    const v2 = site.format === 'gcrr-status-v2';
    const states = fmt.states;
    const fmtDate = (d) => (v2 ? germanLongDate(d, config.timeZone) : germanDate(d, config.timeZone));
    const saved = store.getContent(site.id, 'status');
    const stand = saved && saved.updatedAt ? fmtDate(new Date(saved.updatedAt)) : '–';
    const last = store.lastChangeModule(site.id, 'status');
    const items = data.items;
    const c = counts(items);
    const weather = [0, 1, 2].map((i) => (data.weather || [])[i] || { tag: '', temp: '', text: '' });
    const url = siteUrl(site);
    // „info“ (v1) und „none“ (v2) sind beide der neutrale dritte Zustand
    const checked = (it, st) => it.state === st || (st === 'none' && it.state === 'info') || (st === 'info' && it.state === 'none');

    const rowHtml = (it, i, total) => html`<li class="row" data-row data-state="${it.state}">
                <div class="row__grip">
                  <span class="handle" data-handle title="Ziehen zum Sortieren" aria-hidden="true">${icon('grip', { size: 16 })}</span>
                  <span class="arrows">
                    <button class="iconbtn" type="submit" name="op" value="up:${i}" data-move="up" ${i === 0 ? 'disabled' : ''} aria-label="${it.label || 'Eintrag'} nach oben">${icon('up', { size: 14 })}</button>
                    <button class="iconbtn" type="submit" name="op" value="down:${i}" data-move="down" ${i === total - 1 ? 'disabled' : ''} aria-label="${it.label || 'Eintrag'} nach unten">${icon('down', { size: 14 })}</button>
                  </span>
                </div>
                <div class="row__name">
                  <label class="sr-only" for="label_${i}">Bezeichnung</label>
                  <input id="label_${i}" name="label_${i}" value="${it.label}" placeholder="z. B. Loch 1 – 9" maxlength="80" data-label autocomplete="off">
                </div>
                <fieldset class="seg row__seg" data-seg>
                  <legend class="sr-only">Zustand ${it.label}</legend>
                  <span class="seg__ind" aria-hidden="true"></span>
                  ${states.map((st) => html`<label class="seg__opt seg__opt--${st}" title="${STATES[st].label}">
                    <input type="radio" name="state_${i}" value="${st}" ${checked(it, st) ? 'checked' : ''} data-default="${STATES[st].defaultText}">
                    <span>${SEG_LABEL[st] === '–' ? html`<span aria-hidden="true">–</span><span class="sr-only">${STATES[st].label}</span>` : SEG_LABEL[st]}</span></label>`)}
                </fieldset>
                <div class="row__tools">
                  <button class="iconbtn iconbtn--ghost iconbtn--danger" type="submit" name="op" value="del:${i}" data-remove aria-label="${it.label || 'Eintrag'} entfernen" title="Entfernen">${icon('x', { size: 16 })}</button>
                </div>
                <div class="row__more">
                  <details class="textedit" ${!it.text && it.label ? 'open' : ''}>
                    <summary>Anzeige: <span class="textedit__value" data-text-value>${it.text || (STATES[it.state] ? STATES[it.state].defaultText : '') || '–'}</span> · Text anpassen</summary>
                    <div class="textedit__body">
                      <label class="fl fl--compact"><span class="fl__label">Anzeigetext auf der Website</span>
                        <input name="text_${i}" value="${it.text}" placeholder="${STATES[it.state] ? STATES[it.state].defaultText : ''}" maxlength="80" data-text></label>
                    </div>
                  </details>
                </div>
              </li>`;

    res.status(status).render({
      title: 'Platzstatus', site, allowed, current: 'status',
      body: html`${pageHeader({
        eyebrow: site.name, title: 'Platzstatus',
        actions: url ? html`<a class="btn hide-sm" href="${url}" target="_blank" rel="noopener">${icon('external', { size: 16 })}Website ansehen</a>` : '',
      })}
      ${errorList(errors)}
      <form method="post" action="${base(site)}" class="status-form" id="status-form" data-status-form data-format="${site.format}" data-today="${fmtDate(new Date())}">
        ${csrfField(req)}
        <input type="hidden" name="count" value="${items.length}" data-count>
        <!-- Standard-Schaltfläche für die Eingabetaste: speichern, nicht verschieben -->
        <button type="submit" name="op" value="save" class="sr-only" tabindex="-1" aria-hidden="true">Speichern</button>
        <div class="status-layout">
            <section class="card summary s-summary" aria-live="polite">
              ${ring(c.open, c.total)}
              <div class="summary__text">
                <strong data-summary>${c.open} von ${c.total} Bereichen offen</strong>
                <span>${last ? `Zuletzt aktualisiert ${ago(last.created_at)} von ${last.user_name}` : 'Noch nicht veröffentlicht'}</span>
              </div>
            </section>

            <div class="s-rows">
            <ol class="rows" data-rows>
              ${items.map((it, i) => rowHtml(it, i, items.length))}
            </ol>
            <template data-row-template>${rowHtml({ label: '', state: 'open', text: '' }, '__i__', 0)}</template>
            <button class="addrow" type="submit" name="op" value="add">${icon('plus', { size: 16 })}Bereich hinzufügen</button>
            ${v2 ? html`<p class="hint">Einträge, die mit „Loch“ beginnen, erscheinen auf der Website groß als Spielbahnen, alle anderen als Service.</p>` : ''}

            </div>
            <section class="card s-extras" id="hinweise">
              <div class="card__head"><div><h2>Hinweise</h2><p>Erscheinen auf der Website unter dem Platzstatus.</p></div></div>
              <div class="card__body stack">
                <label class="fl"><span class="fl__label">Hinweistext</span>
                  <textarea name="notice" rows="3" maxlength="600" data-notice placeholder="z. B. Loch 10–18 sind über den Winter gesperrt.">${data.notice}</textarea></label>
                ${fmt.statusExtras ? html`
                <label class="fl"><span class="fl__label">Wintergreenfee / Saisonhinweis <small>leer = ausgeblendet</small></span>
                  <textarea name="season" rows="2" maxlength="300" data-season>${data.season || ''}</textarea></label>
                <div>
                  <p class="fl__label">Wetter (3 Tage)</p>
                  <div class="weather-grid">
                    ${weather.map((w, i) => html`<div class="weather-col" data-weather>
                      <label class="fl"><span class="fl__label">Tag</span><input name="wtag_${i}" value="${w.tag}" placeholder="${['Fr', 'Sa', 'So'][i]}" maxlength="12" data-w="tag"></label>
                      <label class="fl"><span class="fl__label">Temp.</span><input name="wtemp_${i}" value="${w.temp}" placeholder="7°" maxlength="12" data-w="temp"></label>
                      <label class="fl"><span class="fl__label">Wetter</span><input name="wtext_${i}" value="${w.text}" placeholder="Sonnig" maxlength="40" data-w="text"></label>
                    </div>`)}
                  </div>
                </div>` : html`<input type="hidden" name="season" value="${data.season || ''}">
                  ${weather.map((w, i) => html`<input type="hidden" name="wtag_${i}" value="${w.tag}"><input type="hidden" name="wtemp_${i}" value="${w.temp}"><input type="hidden" name="wtext_${i}" value="${w.text}">`)}`}
              </div>
            </section>

          <aside class="status-side">
            <section class="card preview-card">
              <div class="card__head"><h2>${icon('eye', { size: 15 })}Live-Vorschau</h2><span class="preview-live"><span class="dot dot--pulse"></span>so sieht es aus</span></div>
              ${statusPreview(site, data, stand)}
            </section>
          </aside>
        </div>

        <div class="savebar ${unsaved ? 'is-dirty' : ''}" data-savebar role="region" aria-label="Änderungen veröffentlichen">
          <span class="savebar__text"><span class="dot"></span>
            <span class="savebar__js" data-dirty-count>${unsaved ? 'Ungespeicherte Änderungen' : 'Keine Änderungen'}</span>
            <span class="savebar__nojs">Änderungen</span>
            <small>Stand wird auf heute gesetzt</small></span>
          <a class="btn btn--ghost btn--sm" href="${base(site)}" data-discard>Verwerfen</a>
          <button class="btn btn--primary" type="submit" name="op" value="save">Veröffentlichen</button>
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
      if (e instanceof ValidationError) return page(req, res, { data: draft, errors: e.errors, unsaved: true, status: 422 });
      throw e;
    }
    data.updatedAt = new Date().toISOString();
    try {
      store.saveAndPublish(site, 'status', data, req.user, 'Platzstatus gespeichert');
    } catch (e) {
      return page(req, res, { data: draft, unsaved: true, errors: ['Veröffentlichen fehlgeschlagen: ' + e.message + ' Bitte F18 Studio informieren.'], status: 500 });
    }
    req.flash('ok', 'Platzstatus veröffentlicht.', siteUrl(site));
    res.redirect(303, `/s/${site.slug}/platzstatus`);
  });
};
