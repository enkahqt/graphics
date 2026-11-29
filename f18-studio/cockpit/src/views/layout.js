'use strict';
const { html, raw } = require('../html');
const { MODULES } = require('../modules');

const ASSET_VERSION = '2';

function csrfField(req) {
  return html`<input type="hidden" name="_csrf" value="${req.csrfToken}">`;
}

function flashBox(flash) {
  if (!flash) return '';
  const cls = flash.type === 'error' ? 'flash flash--error' : 'flash flash--ok';
  return html`<div class="${cls}" role="${flash.type === 'error' ? 'alert' : 'status'}">
    <p>${flash.message}</p>
    ${flash.link ? html`<a class="btn btn--light" href="${flash.link}" target="_blank" rel="noopener">Website ansehen ↗</a>` : ''}
  </div>`;
}

function errorList(errors) {
  if (!errors || !errors.length) return '';
  return html`<div class="flash flash--error" role="alert"><p><strong>Bitte prüfen Sie Ihre Eingaben:</strong></p>
    <ul>${errors.map((e) => html`<li>${e}</li>`)}</ul></div>`;
}

/** Website-Link für „Website ansehen“ (ggf. Vorschau im Cockpit). */
function siteUrl(site) {
  return site && site.public_url ? site.public_url : '';
}

function siteNav(req, site, allowed, current) {
  return html`<nav class="subnav" aria-label="Bereiche der Website">
    <div class="subnav__inner">
      <a class="subnav__site ${current === 'overview' ? 'is-on' : ''}" href="/s/${site.slug}">${site.name}</a>
      <div class="subnav__tabs">
        ${allowed.map((m) => html`<a class="${current === m ? 'is-on' : ''}" href="/s/${site.slug}/${MODULES[m].path}">${MODULES[m].label}</a>`)}
        <a class="${current === 'versions' ? 'is-on' : ''}" href="/s/${site.slug}/versionen">Verlauf</a>
      </div>
    </div>
  </nav>`;
}

function layout(req, { title, body, site, allowed, current, flash, bare }) {
  const user = req.user;
  const f = flash !== undefined ? flash : (req.takeFlash ? req.takeFlash() : null);
  return '<!doctype html>' + html`
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#152621">
<title>${title ? title + ' · ' : ''}F18 Cockpit</title>
<link rel="stylesheet" href="/static/css/cockpit.css?v=${ASSET_VERSION}">
<link rel="icon" href="/static/favicon.svg" type="image/svg+xml">
<script src="/static/js/cockpit.js?v=${ASSET_VERSION}" defer></script>
</head>
<body class="${bare ? 'is-bare' : ''}">
${bare ? '' : html`<header class="topbar">
  <div class="topbar__inner">
    <a class="brand" href="/" aria-label="F18 Cockpit – Startseite"><span class="brand__mark">F18</span><span class="brand__name">Cockpit</span></a>
    ${user ? html`<nav class="topnav" aria-label="Hauptmenü">
      ${user.role === 'admin' ? html`<a href="/">Übersicht</a><a href="/admin/websites">Websites</a><a href="/admin/nutzer">Nutzer</a>` : ''}
      <a href="/konto" title="${user.email}">Konto</a>
      <form method="post" action="/logout" class="inline">${csrfField(req)}<button class="linkbtn" type="submit">Abmelden</button></form>
    </nav>` : ''}
  </div>
</header>`}
${site && allowed ? siteNav(req, site, allowed, current) : ''}
<main class="main" id="inhalt">
${flashBox(f)}
${body}
</main>
${bare ? '' : html`<footer class="footer"><p>F18 Cockpit · F18 Studio – Design &amp; Fotografie für Golfclubs</p></footer>`}
</body>
</html>`.toString();
}

function formatDateTime(iso, timeZone = 'Europe/Berlin') {
  if (!iso) return '–';
  return new Intl.DateTimeFormat('de-DE', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) + ' Uhr';
}

function formatDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}.${m}.${y}`;
}

/** relative Zeitangabe („vor 5 Minuten“) */
function ago(iso) {
  if (!iso) return 'noch nie';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) { const m = Math.round(s / 60); return `vor ${m} Minute${m === 1 ? '' : 'n'}`; }
  if (s < 86400) { const h = Math.round(s / 3600); return `vor ${h} Stunde${h === 1 ? '' : 'n'}`; }
  const d = Math.round(s / 86400);
  return `vor ${d} Tag${d === 1 ? '' : 'en'}`;
}

module.exports = { layout, csrfField, flashBox, errorList, siteUrl, formatDateTime, formatDate, ago, raw, html };
