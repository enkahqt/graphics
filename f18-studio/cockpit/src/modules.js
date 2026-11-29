'use strict';
/*
 * Modul-Definitionen: Bezeichnung, Prüfung der Eingaben und Abbildung auf das
 * Ausgabeformat der Website (window.GCRR bzw. JSON).
 *
 * Gespeicherte Daten (Tabelle content) je Modul:
 *   status:      { updatedAt (ISO), notice, season, weather:[{tag,temp,text}],
 *                  items:[{label,state,text}] }
 *   news:        [{ id, date, cat, title, text, image, published }]
 *   tournaments: [{ id, date, until, name, format, link }]
 *   hours:       { notice, areas:[{ name, note, times:[{days,time}] }] }
 */
const crypto = require('node:crypto');

const MODULES = {
  status: { key: 'status', label: 'Platzstatus', path: 'platzstatus', hint: 'Bahnen, Range und Einrichtungen offen oder geschlossen' },
  news: { key: 'news', label: 'News', path: 'news', hint: 'Meldungen mit Datum, Kategorie und Bild' },
  tournaments: { key: 'tournaments', label: 'Turniere', path: 'turniere', hint: 'Termine, Formate und Ausschreibungs-Links' },
  hours: { key: 'hours', label: 'Öffnungszeiten', path: 'oeffnungszeiten', hint: 'Sekretariat, Gastronomie, Proshop …' },
};
const MODULE_KEYS = Object.keys(MODULES);

const STATES = {
  open: { label: 'Offen', defaultText: 'Geöffnet' },
  closed: { label: 'Geschlossen', defaultText: 'Geschlossen' },
  info: { label: 'Hinweis', defaultText: '' },
  none: { label: 'Nicht verfügbar', defaultText: 'Keine verfügbar' },
};

/*
 * Ausgabeformate der Hauptdatei einer Website:
 *  - js-global:       window.NAME = { status, news, tournaments, hours, …Fremdfelder }  (Schema GCRR v1)
 *  - json:            dasselbe Objekt als JSON-Datei
 *  - gcrr-status-v2:  window.GCRR_STATUS = { stand, hinweis, winterGreenfee, bereiche, wetter }
 *                     (nur Platzstatus; weitere Module gehen in die Zusatzdatei)
 */
const FORMATS = {
  'js-global': { label: 'JavaScript-Variable (window.NAME = {…})', modules: ['status', 'news', 'tournaments', 'hours'], js: true, states: ['open', 'closed', 'info'], statusExtras: false },
  json: { label: 'JSON-Datei', modules: ['status', 'news', 'tournaments', 'hours'], js: false, states: ['open', 'closed', 'info'], statusExtras: false },
  'gcrr-status-v2': { label: 'Platzstatus v2 (window.GCRR_STATUS, Duderstadt-Relaunch)', modules: ['status'], js: true, states: ['open', 'closed', 'none'], statusExtras: true },
};
const EXTRA_FORMATS = ['js-global', 'json'];

class ValidationError extends Error {
  constructor(errors) {
    super(errors.join(' '));
    this.errors = errors;
  }
}

const str = (v, max) => String(v == null ? '' : v).replace(/\r\n/g, '\n').trim().slice(0, max);
const newId = () => crypto.randomBytes(6).toString('hex');

function isIsoDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function isHttpUrl(s) {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch { return false; }
}

/** Datum im Format TT.MM.JJJJ in der Zeitzone des Clubs. */
function germanDate(date = new Date(), timeZone = 'Europe/Berlin') {
  const p = new Intl.DateTimeFormat('de-DE', { timeZone, day: '2-digit', month: '2-digit', year: 'numeric' }).formatToParts(date);
  const g = (t) => p.find((x) => x.type === t).value;
  return `${g('day')}.${g('month')}.${g('year')}`;
}

function todayIso(timeZone = 'Europe/Berlin') {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return p; // en-CA liefert JJJJ-MM-TT
}

/* ---------- Platzstatus ---------- */

/** Liest die Formularfelder label_i/state_i/text_i in eine Liste. */
function statusFromForm(body) {
  const count = Math.min(parseInt(body.count, 10) || 0, 60);
  const items = [];
  for (let i = 0; i < count; i++) {
    items.push({
      label: str(body[`label_${i}`], 80),
      state: String(body[`state_${i}`] || 'open'),
      text: str(body[`text_${i}`], 80),
    });
  }
  const weather = [];
  for (let i = 0; i < 3; i++) {
    weather.push({ tag: str(body[`wtag_${i}`], 12), temp: str(body[`wtemp_${i}`], 12), text: str(body[`wtext_${i}`], 40) });
  }
  return { items, notice: str(body.notice, 600), season: str(body.season, 300), weather };
}

function validateStatus(draft) {
  const errors = [];
  const items = draft.items.filter((i) => i.label || i.text);
  if (items.length > 40) errors.push('Höchstens 40 Einträge.');
  items.forEach((it, n) => {
    if (!it.label) errors.push(`Eintrag ${n + 1}: Bitte eine Bezeichnung eingeben.`);
    if (!STATES[it.state]) errors.push(`Eintrag ${n + 1}: Ungültiger Zustand.`);
    if (!it.text && STATES[it.state]) it.text = STATES[it.state].defaultText;
  });
  const weather = (draft.weather || []).filter((w) => w.tag || w.temp || w.text);
  if (errors.length) throw new ValidationError(errors);
  return {
    items: items.map(({ label, state, text }) => ({ label, state, text })),
    notice: draft.notice, season: draft.season || '', weather,
  };
}

/* ---------- News ---------- */

function newsFromForm(body) {
  return {
    date: str(body.date, 10),
    cat: str(body.cat, 40),
    title: str(body.title, 200),
    text: str(body.text, 5000),
    published: body.published === '1' || body.published === 'on',
  };
}

function validateNews(n) {
  const errors = [];
  if (!isIsoDate(n.date)) errors.push('Bitte ein gültiges Datum wählen.');
  if (!n.title) errors.push('Bitte einen Titel eingeben.');
  if (errors.length) throw new ValidationError(errors);
  return n;
}

/* ---------- Turniere ---------- */

function tournamentFromForm(body) {
  return {
    date: str(body.date, 10),
    until: str(body.until, 10),
    name: str(body.name, 200),
    format: str(body.format, 120),
    link: str(body.link, 500),
  };
}

function validateTournament(t) {
  const errors = [];
  if (!isIsoDate(t.date)) errors.push('Bitte ein gültiges Datum wählen.');
  if (t.until && !isIsoDate(t.until)) errors.push('Das Bis-Datum ist ungültig.');
  if (t.until && isIsoDate(t.date) && t.until < t.date) errors.push('Das Bis-Datum liegt vor dem Startdatum.');
  if (t.until === t.date) t.until = '';
  if (!t.name) errors.push('Bitte einen Turniernamen eingeben.');
  if (t.link && !isHttpUrl(t.link)) errors.push('Der Link muss mit https:// beginnen.');
  if (errors.length) throw new ValidationError(errors);
  return t;
}

/* ---------- Öffnungszeiten ---------- */

function hoursFromForm(body) {
  const count = Math.min(parseInt(body.count, 10) || 0, 30);
  const areas = [];
  for (let a = 0; a < count; a++) {
    const rows = Math.min(parseInt(body[`rows_${a}`], 10) || 0, 20);
    const times = [];
    for (let r = 0; r < rows; r++) {
      times.push({ days: str(body[`days_${a}_${r}`], 60), time: str(body[`time_${a}_${r}`], 80) });
    }
    areas.push({ name: str(body[`name_${a}`], 80), note: str(body[`note_${a}`], 300), times });
  }
  return { areas, notice: str(body.notice, 600) };
}

function validateHours(draft) {
  const errors = [];
  const areas = draft.areas
    .map((a) => ({ ...a, times: a.times.filter((t) => t.days || t.time) }))
    .filter((a) => a.name || a.note || a.times.length);
  areas.forEach((a, n) => {
    if (!a.name) errors.push(`Bereich ${n + 1}: Bitte einen Namen eingeben (z. B. Sekretariat).`);
  });
  if (errors.length) throw new ValidationError(errors);
  return { areas, notice: draft.notice };
}

/* ---------- Ausgabe ---------- */

const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** „29. November 2026“ in der Zeitzone des Clubs. */
function germanLongDate(date = new Date(), timeZone = 'Europe/Berlin') {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const g = (t) => parseInt(p.find((x) => x.type === t).value, 10);
  return `${g('day')}. ${MONTHS[g('month') - 1]} ${g('year')}`;
}

/** Liest „20.11.2026“ oder „20. November 2026“ (Import). */
function parseGermanDate(s) {
  s = String(s || '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  let d, mo, y;
  if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; } else {
    m = s.match(/^(\d{1,2})\.\s*([A-Za-zäöüÄÖÜ]+)\s+(\d{4})$/);
    if (!m) return '';
    d = +m[1]; mo = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) + 1; y = +m[3];
    if (!mo) return '';
  }
  const iso = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return isIsoDate(iso) ? iso + 'T12:00:00.000Z' : '';
}

/** Escaping für Felder, die die v2-Website per innerHTML einsetzt. */
const escHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const mapState = (state, format) => {
  const allowed = FORMATS[format].states;
  if (allowed.includes(state)) return state;
  if (state === 'info') return 'none';
  if (state === 'none') return 'info';
  return 'closed';
};

/** Gesamten Platzstatus im v2-Schema (window.GCRR_STATUS) erzeugen. */
function statusV2(data, timeZone) {
  return {
    stand: data.updatedAt ? germanLongDate(new Date(data.updatedAt), timeZone) : '',
    hinweis: data.notice || '',
    winterGreenfee: data.season || '',
    // main.js der v2-Seite setzt diese Werte per innerHTML ein → hier escapen
    bereiche: (data.items || []).map((i) => ({ name: escHtml(i.label), state: mapState(i.state, 'gcrr-status-v2'), label: escHtml(i.text) })),
    wetter: (data.weather || []).map((w) => ({ tag: escHtml(w.tag), temp: escHtml(w.temp), text: escHtml(w.text) })),
  };
}

/** Abbildung der gespeicherten Daten auf das Format der Website (Schema v1/JSON). */
function toOutput(module, data, { format = 'js-global', timeZone = 'Europe/Berlin' } = {}) {
  switch (module) {
    case 'status':
      return {
        updated: data.updatedAt ? germanDate(new Date(data.updatedAt), timeZone) : (data.updated || ''),
        items: (data.items || []).map(({ label, state, text }) => ({ label, state: FORMATS[format] ? mapState(state, format) : state, text })),
        notice: data.notice || '',
      };
    case 'news':
      return (data || [])
        .filter((n) => n.published)
        .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
        .map((n) => {
          const o = { date: n.date, cat: n.cat, title: n.title, text: n.text };
          if (n.image) o.image = n.image;
          return o;
        });
    case 'tournaments':
      return (data || [])
        .slice()
        .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
        .map((t) => {
          const o = { date: t.date };
          if (t.until) o.until = t.until;
          o.name = t.name;
          o.format = t.format || '';
          if (t.link) o.link = t.link;
          return o;
        });
    case 'hours':
      return {
        notice: data.notice || '',
        areas: (data.areas || []).map((a) => ({ name: a.name, times: a.times, note: a.note || '' })),
      };
    default:
      throw new Error('Unbekanntes Modul ' + module);
  }
}

const unescHtml = (s) => String(s == null ? '' : s).replace(/&(amp|lt|gt|quot|#39);/g, (m, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[e]));

/** Import aus einer bestehenden status.js im v2-Schema. */
function fromStatusV2(v) {
  return {
    updatedAt: parseGermanDate(v.stand),
    notice: str(v.hinweis, 600),
    season: str(v.winterGreenfee, 300),
    items: (v.bereiche || []).map((b) => ({ label: str(unescHtml(b.name), 80), state: STATES[b.state] ? b.state : 'none', text: str(unescHtml(b.label), 80) })),
    weather: (v.wetter || []).slice(0, 3).map((w) => ({ tag: str(unescHtml(w.tag), 12), temp: str(unescHtml(w.temp), 12), text: str(unescHtml(w.text), 40) })),
  };
}

/** Umgekehrte Richtung für den Import aus einer bestehenden data.js (Schema v1). */
function fromOutput(module, value) {
  switch (module) {
    case 'status':
      return {
        updatedAt: parseGermanDate(value.updated),
        notice: str(value.notice, 600),
        season: str(value.season, 300),
        weather: [],
        items: (value.items || []).map((i) => ({ label: str(i.label, 80), state: STATES[i.state] ? i.state : 'info', text: str(i.text, 80) })),
      };
    case 'news':
      return (value || []).map((n) => ({
        id: newId(), date: str(n.date, 10), cat: str(n.cat, 40), title: str(n.title, 200), text: str(n.text, 5000),
        image: typeof n.image === 'string' ? n.image : '', published: true,
      }));
    case 'tournaments':
      return (value || []).map((t) => ({
        id: newId(), date: str(t.date, 10), until: str(t.until, 10), name: str(t.name, 200), format: str(t.format, 120), link: str(t.link, 500),
      }));
    case 'hours':
      return {
        notice: str(value.notice, 600),
        areas: (value.areas || []).map((a) => ({
          name: str(a.name, 80), note: str(a.note, 300),
          times: (a.times || []).map((t) => ({ days: str(t.days, 60), time: str(t.time, 80) })),
        })),
      };
    default:
      throw new Error('Unbekanntes Modul ' + module);
  }
}

function emptyData(module) {
  switch (module) {
    case 'status': return { updatedAt: '', notice: '', season: '', weather: [], items: [] };
    case 'hours': return { notice: '', areas: [] };
    default: return [];
  }
}

module.exports = {
  MODULES, MODULE_KEYS, STATES, FORMATS, EXTRA_FORMATS, germanLongDate, parseGermanDate, statusV2, fromStatusV2, escHtml, ValidationError, newId, isIsoDate, isHttpUrl, germanDate, todayIso,
  statusFromForm, validateStatus, newsFromForm, validateNews, tournamentFromForm, validateTournament,
  hoursFromForm, validateHours, toOutput, fromOutput, emptyData,
};
