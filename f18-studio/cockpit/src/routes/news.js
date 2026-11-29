'use strict';
const { html, csrfField, errorList, siteUrl, formatDate, pageHeader, emptyState, icon } = require('../views/layout');
const { ValidationError, newsFromForm, validateNews, newId, todayIso } = require('../modules');
const { siteAccess, httpError } = require('../guards');
const { saveNewsImage, uploadedName, ImageError } = require('../images');

module.exports = function newsRoutes(app, { store, config }) {
  const base = (site) => `/s/${site.slug}/news`;
  const load = (site) => (store.getContent(site.id, 'news') || []).slice();
  const sorted = (list) => list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  app.get('/s/:slug/news', siteAccess(store, 'news'), (req, res) => {
    const { site, allowed } = req;
    const all = sorted(load(site));
    const filter = ['published', 'draft'].includes(req.query.filter) ? req.query.filter : 'all';
    const q = String(req.query.q || '').trim().slice(0, 100);
    const ql = q.toLowerCase();
    const list = all.filter((n) => (filter === 'all' || (filter === 'published') === !!n.published)
      && (!ql || `${n.title} ${n.cat} ${n.text}`.toLowerCase().includes(ql)));
    const nPub = all.filter((n) => n.published).length;
    const chip = (key, label, count) => html`<a class="chip ${filter === key ? 'is-on' : ''}" href="${base(site)}${key === 'all' ? '' : '?filter=' + key}${q ? (key === 'all' ? '?' : '&') + 'q=' + encodeURIComponent(q) : ''}">${label}<span class="chip__count">${count}</span></a>`;
    res.render({
      title: 'News', site, allowed, current: 'news',
      body: html`${pageHeader({ eyebrow: site.name, title: 'News', desc: 'Meldungen für die Startseite Ihrer Website.', actions: html`<a class="btn btn--primary" href="${base(site)}/neu">${icon('plus', { size: 16 })}Neue Meldung</a>` })}
      ${all.length ? html`<div class="toolbar">
        <form class="search" method="get" action="${base(site)}" role="search">
          ${icon('search', { size: 16 })}
          ${filter !== 'all' ? html`<input type="hidden" name="filter" value="${filter}">` : ''}
          <input type="search" name="q" value="${q}" placeholder="Meldungen durchsuchen" aria-label="Meldungen durchsuchen" data-filter-input="news">
        </form>
        <nav class="chips" aria-label="Filter">${chip('all', 'Alle', all.length)}${chip('published', 'Veröffentlicht', nPub)}${chip('draft', 'Entwurf', all.length - nPub)}</nav>
      </div>` : ''}
      <section class="card">
        ${!all.length ? emptyState({ iconName: 'news', title: 'Noch keine Meldungen', text: 'Erzählen Sie, was auf dem Platz und im Club passiert – mit Bild wirkt es doppelt.', action: html`<a class="btn btn--primary" href="${base(site)}/neu">${icon('plus', { size: 16 })}Erste Meldung schreiben</a>` })
          : html`<ul class="list" data-filter-list="news">
          ${list.map((n) => {
            const img = uploadedName(site, n.image);
            return html`<li data-filter-row data-text="${`${n.title} ${n.cat} ${n.text}`.toLowerCase()}"><a class="list__row" href="${base(site)}/${n.id}">
              ${img ? html`<img class="list__thumb" src="/s/${site.slug}/bild/${img}" alt="" loading="lazy">` : html`<span class="list__thumb">${icon('image', { size: 18 })}</span>`}
              <span class="list__main">
                <span class="list__title">${n.title}</span>
                <span class="list__meta"><span>${formatDate(n.date)}</span>${n.cat ? html`<span class="sep"></span><span>${n.cat}</span>` : ''}</span>
              </span>
              <span class="list__side">
                ${n.published ? html`<span class="badge badge--open" title="Veröffentlicht"><span class="dot"></span><span class="hide-sm">Veröffentlicht</span><span class="sr-only">Veröffentlicht</span></span>` : html`<span class="badge badge--draft">Entwurf</span>`}
                ${icon('chevronRight', { size: 16 })}
              </span>
            </a></li>`;
          })}
          </ul>
          <p class="list-empty-filter" data-filter-empty ${list.length ? 'hidden' : ''}>Keine Meldungen gefunden.</p>`}
      </section>`,
    });
  });

  function form(req, res, { item, errors, status = 200 }) {
    const { site, allowed } = req;
    const isNew = !item.id;
    const cats = [...new Set(load(site).map((n) => n.cat).filter(Boolean))].sort();
    const img = uploadedName(site, item.image);
    res.status(status).render({
      title: isNew ? 'Neue Meldung' : item.title, site, allowed, current: 'news',
      body: html`${pageHeader({ back: { href: base(site), label: 'News' }, title: isNew ? 'Neue Meldung' : 'Meldung bearbeiten' })}
      ${errorList(errors)}
      <form method="post" action="${isNew ? base(site) : base(site) + '/' + item.id}" enctype="multipart/form-data" class="formgrid">
        ${csrfField(req)}
        <div class="card"><div class="card__body stack">
          <label class="fl"><span class="fl__label">Titel</span><input name="title" value="${item.title}" required maxlength="200" placeholder="Worum geht es?"></label>
          <label class="fl"><span class="fl__label">Text</span><textarea name="text" rows="6" maxlength="5000" placeholder="Ein bis drei Sätze genügen.">${item.text}</textarea></label>
          <div>
            <p class="fl__label fl__label--out">Bild <small>optional</small></p>
            ${img ? html`<div class="current-image"><img src="/s/${site.slug}/bild/${img}" alt="Aktuelles Bild">
              <label class="check"><input type="checkbox" name="remove_image" value="1"> Bild entfernen</label></div>`
              : item.image ? html`<p class="small muted">Bild: <code>${item.image}</code> <label class="check"><input type="checkbox" name="remove_image" value="1"> entfernen</label></p>` : ''}
            <label class="dropzone" data-dropzone>
              <input type="file" name="bild" accept="image/jpeg,image/png,image/webp" aria-label="${item.image ? 'Neues Bild wählen' : 'Bild wählen'}">
              <span class="dropzone__icon">${icon('upload', { size: 18 })}</span>
              <strong>${item.image ? 'Neues Bild hierher ziehen' : 'Bild hierher ziehen'} oder <u>auswählen</u></strong>
              <small>JPG, PNG oder WebP · max. ${config.uploadMaxMb} MB · wird automatisch verkleinert</small>
            </label>
          </div>
        </div></div>
        <div class="formgrid__side">
          <div class="card"><div class="card__body stack">
            <label class="switch"><input type="checkbox" name="published" value="1" ${item.published ? 'checked' : ''}>
              <span class="switch__ui" aria-hidden="true"></span><span class="switch__text"><strong>Veröffentlicht</strong><small>Aus = Entwurf, nicht auf der Website</small></span></label>
            <label class="fl"><span class="fl__label">Datum</span><input type="date" name="date" value="${item.date}" required></label>
            <label class="fl"><span class="fl__label">Kategorie</span><input name="cat" value="${item.cat}" list="news-cats" maxlength="40" placeholder="z. B. Platz, Club, Turnier"></label>
            <datalist id="news-cats">${cats.map((c) => html`<option value="${c}">`)}</datalist>
            <button class="btn btn--primary btn--lg btn--block" type="submit">Speichern</button>
            <a class="btn btn--ghost btn--block" href="${base(site)}">Abbrechen</a>
          </div></div>
          ${isNew ? '' : html`<div class="card"><div class="card__body"><button class="btn btn--danger btn--block" type="submit" form="delete-news">${icon('trash', { size: 16 })}Meldung löschen</button>
            <p class="hint">Lässt sich im Verlauf rückgängig machen.</p></div></div>`}
        </div>
      </form>
      ${isNew ? '' : html`<form method="post" action="${base(site)}/${item.id}/loeschen" id="delete-news" data-confirm="Diese Meldung wirklich löschen?">${csrfField(req)}</form>`}`,
    });
  }

  app.get('/s/:slug/news/neu', siteAccess(store, 'news'), (req, res) => {
    form(req, res, { item: { date: todayIso(config.timeZone), cat: '', title: '', text: '', image: '', published: true } });
  });

  async function saveFromRequest(req, res, existing) {
    const { site } = req;
    const draft = { ...newsFromForm(req.body), id: existing ? existing.id : undefined, image: existing ? existing.image : '' };
    if (req.body.remove_image === '1') draft.image = '';
    if (req.uploadError) return form(req, res, { item: draft, errors: [req.uploadError], status: 422 });
    try { validateNews(draft); } catch (e) {
      if (e instanceof ValidationError) return form(req, res, { item: draft, errors: e.errors, status: 422 });
      throw e;
    }
    if (req.file) {
      try { draft.image = await saveNewsImage(config, site, req.file); } catch (e) {
        if (e instanceof ImageError) return form(req, res, { item: draft, errors: [e.message], status: 422 });
        throw e;
      }
    }
    const list = load(site);
    let summary;
    if (existing) {
      const i = list.findIndex((n) => n.id === existing.id);
      list[i] = draft;
      summary = `News „${draft.title}“ geändert`;
    } else {
      draft.id = newId();
      list.push(draft);
      summary = `News „${draft.title}“ angelegt`;
    }
    if (!draft.published) summary += ' (Entwurf)';
    try {
      store.saveAndPublish(site, 'news', list, req.user, summary);
    } catch (e) {
      return form(req, res, { item: draft, errors: ['Veröffentlichen fehlgeschlagen: ' + e.message], status: 500 });
    }
    req.flash('ok', draft.published ? 'Meldung gespeichert und veröffentlicht.' : 'Meldung als Entwurf gespeichert (nicht auf der Website).', draft.published ? siteUrl(site) : '');
    res.redirect(303, base(site));
  }

  app.post('/s/:slug/news', siteAccess(store, 'news'), (req, res) => saveFromRequest(req, res, null));

  const find = (req) => {
    const item = load(req.site).find((n) => n.id === String(req.params.id));
    if (!item) throw httpError(404);
    return item;
  };

  app.get('/s/:slug/news/:id', siteAccess(store, 'news'), (req, res) => form(req, res, { item: find(req) }));
  app.post('/s/:slug/news/:id', siteAccess(store, 'news'), (req, res) => saveFromRequest(req, res, find(req)));

  app.post('/s/:slug/news/:id/loeschen', siteAccess(store, 'news'), (req, res) => {
    const item = find(req);
    const list = load(req.site).filter((n) => n.id !== item.id);
    store.saveAndPublish(req.site, 'news', list, req.user, `News „${item.title}“ gelöscht`);
    req.flash('ok', 'Meldung gelöscht.', siteUrl(req.site));
    res.redirect(303, base(req.site));
  });
};
