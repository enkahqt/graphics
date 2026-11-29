'use strict';
const { html, csrfField, errorList, siteUrl, formatDate } = require('../views/layout');
const { ValidationError, newsFromForm, validateNews, newId, todayIso } = require('../modules');
const { siteAccess, httpError } = require('../guards');
const { saveNewsImage, uploadedName, ImageError } = require('../images');

module.exports = function newsRoutes(app, { store, config }) {
  const base = (site) => `/s/${site.slug}/news`;
  const load = (site) => (store.getContent(site.id, 'news') || []).slice();
  const sorted = (list) => list.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  app.get('/s/:slug/news', siteAccess(store, 'news'), (req, res) => {
    const { site, allowed } = req;
    const list = sorted(load(site));
    res.render({
      title: 'News', site, allowed, current: 'news',
      body: html`<header class="pagehead"><div><p class="eyebrow">${site.name}</p><h1>News</h1></div>
        <a class="btn btn--primary" href="${base(site)}/neu">+ Neue Meldung</a></header>
      <section class="card"><ul class="list">
        ${list.length ? '' : html`<li class="muted">Noch keine Meldungen.</li>`}
        ${list.map((n) => {
          const img = uploadedName(site, n.image);
          return html`<li class="list__item">
            <a href="${base(site)}/${n.id}" class="list__link">
              ${img ? html`<img class="list__thumb" src="/s/${site.slug}/bild/${img}" alt="" loading="lazy">` : html`<span class="list__thumb list__thumb--empty" aria-hidden="true"></span>`}
              <span class="list__body">
                <span class="list__meta">${formatDate(n.date)}${n.cat ? html` · ${n.cat}` : ''}
                  ${n.published ? html`<span class="badge badge--ok">veröffentlicht</span>` : html`<span class="badge">Entwurf</span>`}</span>
                <span class="list__title">${n.title}</span>
              </span>
            </a>
          </li>`;
        })}
      </ul></section>`,
    });
  });

  function form(req, res, { item, errors, status = 200 }) {
    const { site, allowed } = req;
    const isNew = !item.id;
    const cats = [...new Set(load(site).map((n) => n.cat).filter(Boolean))].sort();
    const img = uploadedName(site, item.image);
    res.status(status).render({
      title: isNew ? 'Neue Meldung' : item.title, site, allowed, current: 'news',
      body: html`<header class="pagehead"><div><p class="eyebrow"><a href="${base(site)}">News</a></p><h1>${isNew ? 'Neue Meldung' : 'Meldung bearbeiten'}</h1></div></header>
      ${errorList(errors)}
      <form method="post" action="${isNew ? base(site) : base(site) + '/' + item.id}" enctype="multipart/form-data" class="card stack">
        ${csrfField(req)}
        <div class="row2">
          <label class="field"><span>Datum</span><input type="date" name="date" value="${item.date}" required></label>
          <label class="field"><span>Kategorie</span><input name="cat" value="${item.cat}" list="news-cats" maxlength="40" placeholder="z. B. Platz, Club, Turnier"></label>
          <datalist id="news-cats">${cats.map((c) => html`<option value="${c}">`)}</datalist>
        </div>
        <label class="field"><span>Titel</span><input name="title" value="${item.title}" required maxlength="200"></label>
        <label class="field"><span>Text</span><textarea name="text" rows="6" maxlength="5000">${item.text}</textarea></label>
        <fieldset class="fieldset"><legend>Bild <small>(optional)</small></legend>
          ${img ? html`<figure class="preview"><img src="/s/${site.slug}/bild/${img}" alt="Aktuelles Bild"><figcaption>
            <label class="check"><input type="checkbox" name="remove_image" value="1"> Bild entfernen</label></figcaption></figure>`
            : item.image ? html`<p class="small muted">Bild: <code>${item.image}</code> <label class="check"><input type="checkbox" name="remove_image" value="1"> entfernen</label></p>` : ''}
          <label class="field"><span>${item.image ? 'Neues Bild wählen' : 'Bild wählen'}</span>
            <input type="file" name="bild" accept="image/jpeg,image/png,image/webp"></label>
          <p class="muted small">JPG, PNG oder WebP, höchstens ${config.uploadMaxMb} MB. Große Fotos werden automatisch verkleinert.</p>
        </fieldset>
        <label class="switch"><input type="checkbox" name="published" value="1" ${item.published ? 'checked' : ''}>
          <span class="switch__ui" aria-hidden="true"></span><span>Auf der Website veröffentlichen <small class="muted">(sonst Entwurf)</small></span></label>
        <div class="actions"><button class="btn btn--primary btn--lg" type="submit">Speichern</button>
          <a class="btn btn--ghost" href="${base(site)}">Abbrechen</a></div>
      </form>
      ${isNew ? '' : html`<form method="post" action="${base(site)}/${item.id}/loeschen" class="card stack" data-confirm="Diese Meldung wirklich löschen?">
        ${csrfField(req)}<h2>Meldung löschen</h2><p class="muted">Sie können das Löschen später im Verlauf rückgängig machen.</p>
        <div><button class="btn btn--danger" type="submit">Meldung löschen</button></div></form>`}`,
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
