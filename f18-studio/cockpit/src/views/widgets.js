'use strict';
/* Wiederverwendbare Bausteine: Statusring, Mini-Statusleiste, Live-Vorschau. */
const { html, raw } = require('../html');

function counts(items) {
  const c = { open: 0, closed: 0, none: 0, total: items.length };
  for (const i of items) {
    if (i.state === 'open') c.open++;
    else if (i.state === 'closed') c.closed++;
    else c.none++;
  }
  return c;
}

/** Fortschrittsring (SVG – keine Inline-Styles wegen CSP). */
function ring(open, total) {
  const p = total ? Math.round((open / total) * 100) : 0;
  return html`<span class="ring" data-ring>
    <svg viewBox="0 0 36 36" width="46" height="46" aria-hidden="true">
      <circle cx="18" cy="18" r="15.5" fill="none" stroke-width="4" class="ring__track"/>
      <circle cx="18" cy="18" r="15.5" fill="none" stroke-width="4" class="ring__bar" pathLength="100" stroke-dasharray="${p} 100" transform="rotate(-90 18 18)" data-ring-bar/>
    </svg>
    <b data-ring-text>${open}/${total}</b>
  </span>`;
}

/** Schmale Leiste: Anteil offen / geschlossen / nicht verfügbar. */
function minibar(items) {
  const c = counts(items);
  if (!c.total) return html`<svg class="minibar" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="0" width="100" height="8" rx="4" class="mb-empty"/></svg>`;
  let x = 0;
  const parts = [];
  for (const k of ['open', 'closed', 'none']) {
    const w = (c[k] / c.total) * 100;
    if (w > 0) { parts.push(raw(`<rect x="${x.toFixed(2)}" y="0" width="${Math.max(w - 0.8, 0.5).toFixed(2)}" height="8" class="mb-${k}"/>`)); x += w; }
  }
  return html`<svg class="minibar" viewBox="0 0 100 8" preserveAspectRatio="none" role="img" aria-label="${c.open} offen, ${c.closed} geschlossen, ${c.none} nicht verfügbar">${parts}</svg>`;
}

/**
 * Live-Vorschau des Platzstatus im Stil der v2-Website. Dieselbe Struktur
 * erzeugt public/js/cockpit.js beim Umschalten im Browser neu.
 */
function statusPreview(site, data, stand) {
  const v2 = site.format === 'gcrr-status-v2';
  const items = (data.items || []).filter((i) => i.label);
  const holes = v2 ? items.filter((i) => i.label.indexOf('Loch') === 0) : [];
  const rest = v2 ? items.filter((i) => i.label.indexOf('Loch') !== 0) : items;
  const short = (n) => n.replace(/\s–\s/g, '–');
  const weather = (data.weather || []).filter((w) => w.tag || w.temp || w.text);
  return html`<div class="pv" data-preview data-format="${site.format}">
    <span class="pv__tag"><span class="dot"></span> Heute auf dem Platz</span>
    <div class="pv__title">Platzstatus.</div>
    <div class="pv__stamp" data-pv-stamp>Stand: ${stand}</div>
    <div data-pv-body>
      ${holes.length ? html`<div class="pv__box"><p class="pv__label">Spielbahnen</p>
        ${holes.map((h) => html`<div class="pv__hole"><span>${short(h.label)}</span><span class="pv-pill pv-pill--${h.state}">${h.text}</span></div>`)}</div>` : ''}
      ${rest.length ? html`<div class="pv__box"><p class="pv__label">${v2 ? 'Service' : 'Bereiche'}</p><ul class="pv__list">
        ${rest.map((r) => html`<li><span>${r.label}</span><span class="pv-pill pv-pill--${r.state}">${r.text}</span></li>`)}</ul></div>` : ''}
      ${!items.length ? html`<p class="pv__note pv-empty">Noch keine Einträge.</p>` : ''}
      ${data.notice ? html`<p class="pv__note">${data.notice}</p>` : ''}
      ${v2 && weather.length ? html`<div class="pv__weather">${weather.map((w) => html`<div><span>${w.tag}</span><strong>${w.temp}</strong><small>${w.text}</small></div>`)}</div>` : ''}
      ${v2 && data.season ? html`<div class="pv__season">${data.season}</div>` : ''}
    </div>
  </div>`;
}

module.exports = { counts, ring, minibar, statusPreview };
