'use strict';
/*
 * App-Shell: Seitenleiste (Desktop), Kopfzeile + Tab-Leiste (Mobil), Toasts,
 * Befehlspalette (⌘K). Alle Seiten werden serverseitig gerendert.
 */
const { html, raw } = require('../html');
const { MODULES } = require('../modules');
const { icon } = require('./icons');

const ASSET_VERSION = '4';

const MODULE_ICON = { status: 'status', news: 'news', tournaments: 'trophy', hours: 'clock' };
const MODULE_SHORT = { status: 'Status', news: 'News', tournaments: 'Turniere', hours: 'Zeiten' };

function csrfField(req) {
  return html`<input type="hidden" name="_csrf" value="${req.csrfToken}">`;
}

/** Initialen für Avatare („Golfclub Rittergut Rothenberger Haus“ → „RH“). */
function initials(name) {
  const stop = new Set(['golfclub', 'golf', 'club', 'gc', 'ev', 'und', 'der', 'die', 'das', 'f18', 'testmandant', 'prototyp']);
  const words = String(name || '?').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter((w) => w && /^\p{L}/u.test(w) && !stop.has(w.toLowerCase()));
  if (!words.length) return String(name || '?').trim().slice(0, 1).toUpperCase() || '?';
  const pick = words.length >= 2 ? [words[0], words[words.length - 1]] : [words[0]];
  return pick.map((w) => w[0]).join('').toUpperCase();
}

/** Stabile Avatarfarbe je Kurzname (Töne aus der F18-Palette). */
function tone(key) {
  let h = 0;
  for (const c of String(key || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ['green', 'gold', 'moss', 'slate'][h % 4];
}

function avatar(name, key, size = 'md') {
  return html`<span class="avatar avatar--${size} avatar--${tone(key || name)}" aria-hidden="true">${initials(name)}</span>`;
}

function siteUrl(site) {
  return site && site.public_url ? site.public_url : '';
}

function alertBox(type, message) {
  return html`<div class="alert alert--${type}" role="${type === 'error' ? 'alert' : 'status'}">${icon(type === 'error' ? 'alert' : 'checkCircle')}<div>${message}</div></div>`;
}

function errorList(errors) {
  if (!errors || !errors.length) return '';
  return html`<div class="alert alert--error" role="alert">${icon('alert')}<div><strong>Bitte prüfen Sie Ihre Eingaben</strong>
    <ul>${errors.map((e) => html`<li>${e}</li>`)}</ul></div></div>`;
}

function toast(flash) {
  if (!flash) return '';
  if (flash.type === 'error') return '';
  return html`<div class="toast" role="status" data-toast>
    <span class="toast__icon">${icon('check', { size: 16 })}</span>
    <span class="toast__msg">${flash.message}</span>
    ${flash.link ? html`<a class="toast__link" href="${flash.link}" target="_blank" rel="noopener"><span class="toast__long">Website ansehen</span><span class="toast__short">Ansehen</span> ${icon('external', { size: 14 })}</a>` : ''}
    <button class="toast__close" type="button" data-toast-close aria-label="Meldung schließen">${icon('x', { size: 16 })}</button>
  </div>`;
}

/** Seitenkopf mit Titel (Fraunces als Marken-Akzent), Beschreibung und Aktionen. */
function pageHeader({ eyebrow, title, desc, actions, back }) {
  return html`<header class="pagehead">
    <div class="pagehead__text">
      ${back ? html`<a class="backlink" href="${back.href}">${icon('chevronLeft', { size: 16 })}${back.label}</a>` : ''}
      ${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ''}
      <h1 class="pagehead__title">${title}</h1>
      ${desc ? html`<p class="pagehead__desc">${desc}</p>` : ''}
    </div>
    ${actions ? html`<div class="pagehead__actions">${actions}</div>` : ''}
  </header>`;
}

function emptyState({ iconName = 'inbox', title, text, action }) {
  return html`<div class="empty">
    <div class="empty__art">${icon(iconName, { size: 26 })}</div>
    <h3>${title}</h3>
    ${text ? html`<p>${text}</p>` : ''}
    ${action || ''}
  </div>`;
}

function accessibleSites(req) {
  const store = req.app.locals.store;
  const u = req.user;
  if (!u) return [];
  if (u.role === 'admin') return store.listSites();
  const s = u.site_id && store.getSiteById(u.site_id);
  return s ? [s] : [];
}

function navLink(href, iconName, label, on, extra = '') {
  return html`<a class="nav__link ${on ? 'is-on' : ''}" href="${href}" ${on ? raw('aria-current="page"') : ''} data-cmd="${label}" ${raw(extra)}>${icon(iconName)}<span>${label}</span></a>`;
}

function sidebar(req, { site, allowed, current }) {
  const u = req.user;
  const sites = accessibleSites(req);
  const isAdmin = u.role === 'admin';
  const switcherLabel = site ? site.name : 'Alle Websites';
  return html`<aside class="sidebar" aria-label="Seitenleiste">
    <a class="brand" href="/">${raw('<span class="brand__mark">F18</span>')}<span class="brand__name">Cockpit</span></a>

    ${sites.length > 1 || isAdmin ? html`<details class="switcher" data-menu>
      <summary class="switcher__btn" aria-label="Website wechseln">
        ${site ? avatar(site.name, site.slug) : html`<span class="avatar avatar--md avatar--all" aria-hidden="true">${icon('dashboard', { size: 15 })}</span>`}
        <span class="switcher__text"><strong>${switcherLabel}</strong><small>${site ? (site.domain || site.slug) : `${sites.length} Websites`}</small></span>
        ${icon('chevrons', { size: 16, cls: 'switcher__chev' })}
      </summary>
      <div class="menu" role="menu">
        ${isAdmin ? html`<a class="menu__item ${!site ? 'is-on' : ''}" href="/" role="menuitem"><span class="avatar avatar--sm avatar--all">${icon('dashboard', { size: 13 })}</span>Alle Websites</a>` : ''}
        ${sites.map((s) => html`<a class="menu__item ${site && site.id === s.id ? 'is-on' : ''}" href="/s/${s.slug}" role="menuitem" data-cmd="${s.name}">${avatar(s.name, s.slug, 'sm')}<span>${s.name}</span>${site && site.id === s.id ? icon('check', { size: 15, cls: 'menu__check' }) : ''}</a>`)}
        ${isAdmin ? html`<div class="menu__sep"></div><a class="menu__item" href="/admin/websites/neu" role="menuitem">${icon('plus', { size: 16 })}Website anlegen</a>` : ''}
      </div>
    </details>` : site ? html`<div class="switcher switcher--static">${avatar(site.name, site.slug)}<span class="switcher__text"><strong>${site.name}</strong><small>${site.domain || site.slug}</small></span></div>` : ''}

    <nav class="nav" aria-label="Navigation">
      ${site ? html`<div class="nav__group">
        ${navLink(`/s/${site.slug}`, 'home', 'Übersicht', current === 'overview')}
        ${allowed.map((m) => navLink(`/s/${site.slug}/${MODULES[m].path}`, MODULE_ICON[m], MODULES[m].label, current === m))}
        ${navLink(`/s/${site.slug}/versionen`, 'history', 'Verlauf', current === 'versions')}
        ${siteUrl(site) ? html`<a class="nav__link" href="${siteUrl(site)}" target="_blank" rel="noopener" data-cmd="Website ansehen">${icon('external')}<span>Website ansehen</span></a>` : ''}
      </div>` : ''}
      ${isAdmin ? html`<div class="nav__group">
        <p class="nav__title">F18 Studio</p>
        ${navLink('/', 'dashboard', 'Dashboard', current === 'dashboard')}
        ${navLink('/admin/websites', 'globe', 'Websites', current === 'sites')}
        ${navLink('/admin/nutzer', 'users', 'Nutzer', current === 'users')}
      </div>` : ''}
    </nav>

    <button class="cmdk-hint" type="button" data-cmdk-open>${icon('search', { size: 15 })}<span>Suchen …</span><kbd>⌘K</kbd></button>

    <details class="account" data-menu>
      <summary class="account__btn">${avatar(u.name || u.email, 'user-' + u.id, 'sm')}<span class="account__text"><strong>${u.name || u.email}</strong><small>${u.email}</small></span>${icon('chevrons', { size: 15 })}</summary>
      <div class="menu menu--up" role="menu">
        <a class="menu__item" href="/konto" role="menuitem" data-cmd="Konto">${icon('user', { size: 16 })}Konto &amp; Passwort</a>
        <form method="post" action="/logout">${csrfField(req)}<button class="menu__item" type="submit" role="menuitem">${icon('logout', { size: 16 })}Abmelden</button></form>
      </div>
    </details>
  </aside>`;
}

function mobileBar(req, { site, current }) {
  const title = site ? site.name : 'F18 Cockpit';
  return html`<header class="mobilebar">
    <a class="mobilebar__site" href="${site ? '/mehr?s=' + site.slug : '/mehr'}" aria-label="Website und Menü">
      ${site ? avatar(site.name, site.slug, 'sm') : raw('<span class="brand__mark brand__mark--sm">F18</span>')}
      <span class="mobilebar__title">${title}</span>
      ${req.user.role === 'admin' ? icon('chevrons', { size: 14 }) : ''}
    </a>
    ${site && siteUrl(site) ? html`<a class="iconbtn iconbtn--ghost" href="${siteUrl(site)}" target="_blank" rel="noopener" aria-label="Website ansehen">${icon('external')}</a>` : ''}
  </header>`;
}

function tabbar(req, { site, allowed, current }) {
  const tabs = [];
  if (site) {
    const mods = allowed.slice(0, 4);
    if (mods.length < 4) tabs.push({ href: `/s/${site.slug}`, icon: 'home', label: 'Übersicht', on: current === 'overview' });
    for (const m of mods) tabs.push({ href: `/s/${site.slug}/${MODULES[m].path}`, icon: MODULE_ICON[m], label: MODULE_SHORT[m], on: current === m });
    tabs.push({ href: `/mehr?s=${site.slug}`, icon: 'more', label: 'Mehr', on: ['more', 'versions', 'account'].includes(current) });
  } else if (req.user.role === 'admin') {
    tabs.push({ href: '/', icon: 'dashboard', label: 'Übersicht', on: current === 'dashboard' });
    tabs.push({ href: '/admin/websites', icon: 'globe', label: 'Websites', on: current === 'sites' });
    tabs.push({ href: '/admin/nutzer', icon: 'users', label: 'Nutzer', on: current === 'users' });
    tabs.push({ href: '/mehr', icon: 'more', label: 'Mehr', on: ['more', 'account'].includes(current) });
  } else {
    return '';
  }
  return html`<nav class="tabbar" aria-label="Hauptnavigation">
    ${tabs.map((t) => html`<a class="tabbar__item ${t.on ? 'is-on' : ''}" href="${t.href}" ${t.on ? raw('aria-current="page"') : ''}>${icon(t.icon, { size: 22 })}<span>${t.label}</span></a>`)}
  </nav>`;
}

function document_(req, { title, bodyClass, content }) {
  return '<!doctype html>' + html`
<html lang="de" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#F7F6F2" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#101614" media="(prefers-color-scheme: dark)">
<meta name="color-scheme" content="light dark">
<title>${title ? title + ' · ' : ''}F18 Cockpit</title>
<link rel="preload" href="/static/fonts/InterTight-Medium.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/static/css/cockpit.css?v=${ASSET_VERSION}">
<link rel="icon" href="/static/favicon.svg" type="image/svg+xml">
<script src="/static/js/cockpit.js?v=${ASSET_VERSION}" defer></script>
</head>
<body class="${bodyClass || ''}">
${content}
</body>
</html>`.toString();
}

function layout(req, { title, body, site, allowed, current, flash, bare }) {
  const f = flash !== undefined ? flash : (req.takeFlash ? req.takeFlash() : null);
  if (bare || !req.user) {
    return document_(req, { title, bodyClass: 'is-bare', content: html`<main class="bare" id="inhalt">${f && f.type === 'error' ? alertBox('error', f.message) : ''}${body}</main>${toast(f)}` });
  }
  return document_(req, {
    title,
    content: html`<a class="skip" href="#inhalt">Zum Inhalt springen</a>
<div class="shell">
  ${sidebar(req, { site, allowed: allowed || [], current })}
  <div class="content">
    ${mobileBar(req, { site, current })}
    <main class="main" id="inhalt">
      ${f && f.type === 'error' ? alertBox('error', f.message) : ''}
      ${body}
    </main>
  </div>
</div>
${tabbar(req, { site, allowed: allowed || [], current })}
<div class="toasts" data-toasts>${toast(f)}</div>
<div class="cmdk" data-cmdk hidden>
  <div class="cmdk__panel" role="dialog" aria-modal="true" aria-label="Schnellsuche">
    <div class="cmdk__search">${icon('search', { size: 18 })}<input type="text" placeholder="Wohin möchten Sie? (z. B. Platzstatus)" data-cmdk-input aria-label="Suchen"><kbd>Esc</kbd></div>
    <ul class="cmdk__list" data-cmdk-list role="listbox"></ul>
  </div>
</div>`,
  });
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

const MONTHS_SHORT = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
function dateParts(isoDate) {
  if (!isoDate) return { d: '', m: '', y: '' };
  const [y, m, d] = isoDate.split('-');
  return { d: String(parseInt(d, 10)), m: MONTHS_SHORT[parseInt(m, 10) - 1], y };
}

/** relative Zeitangabe („vor 5 Min.“) */
function ago(iso) {
  if (!iso) return 'noch nie';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.round(s / 60)} Min.`;
  if (s < 86400) return `vor ${Math.round(s / 3600)} Std.`;
  const d = Math.round(s / 86400);
  if (d < 30) return `vor ${d} Tag${d === 1 ? '' : 'en'}`;
  return new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso));
}

module.exports = {
  layout, csrfField, errorList, alertBox, siteUrl, formatDateTime, formatDate, dateParts, ago, raw, html,
  pageHeader, emptyState, avatar, initials, icon, MODULE_ICON, MODULE_SHORT,
};
