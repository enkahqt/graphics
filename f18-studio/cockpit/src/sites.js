'use strict';
/* Prüfung der Website-Konfiguration (Admin-Formular, Skripte). */
const fs = require('node:fs');
const { MODULE_KEYS, FORMATS, EXTRA_FORMATS, ValidationError } = require('./modules');
const { checkRelative, safeJoinReal, PathError } = require('./paths');
const { GLOBAL_NAME_RE } = require('./publish');

const s = (v, max) => String(v == null ? '' : v).trim().slice(0, max);

function siteFromForm(body) {
  const modules = [].concat(body.modules || []).filter((m) => MODULE_KEYS.includes(m));
  return {
    slug: s(body.slug, 40).toLowerCase(),
    name: s(body.name, 120),
    domain: s(body.domain, 200).toLowerCase(),
    public_url: s(body.public_url, 300),
    root_dir: s(body.root_dir, 200),
    output_file: s(body.output_file, 200),
    format: s(body.format, 30),
    global_name: s(body.global_name, 64),
    extra_file: s(body.extra_file, 200),
    extra_format: s(body.extra_format, 30) || 'js-global',
    extra_global_name: s(body.extra_global_name, 64),
    upload_dir: s(body.upload_dir, 200) || 'assets/uploads',
    modules,
  };
}

function validateSite(site, config, { store, id } = {}) {
  const errors = [];
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(site.slug)) errors.push('Kurzname: nur Kleinbuchstaben, Ziffern und Bindestriche (2–40 Zeichen).');
  if (store) {
    const other = store.getSiteBySlug(site.slug);
    if (other && other.id !== id) errors.push('Dieser Kurzname ist schon vergeben.');
  }
  if (!site.name) errors.push('Bitte einen Namen eingeben.');
  if (site.domain && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(site.domain)) errors.push('Die Domain ist ungültig (z. B. golf-duderstadt.de).');
  if (site.public_url && !/^(https?:\/\/[^\s]+|\/[^\s]*)$/.test(site.public_url)) errors.push('Die Website-Adresse muss mit https:// beginnen.');
  const fmt = FORMATS[site.format];
  if (!fmt) errors.push('Bitte ein Ausgabeformat wählen.');
  if (fmt && fmt.js && !GLOBAL_NAME_RE.test(site.global_name)) errors.push('Variablenname: nur Buchstaben, Ziffern und _ (z. B. GCRR).');
  const checkPath = (rel, what, base) => {
    try { checkRelative(rel, what); if (base) safeJoinReal(base, rel, what); } catch (e) { errors.push(e instanceof PathError ? e.message : `${what} ist ungültig.`); }
  };
  let rootAbs = null;
  try {
    rootAbs = safeJoinReal(config.sitesRoot, site.root_dir, 'Website-Ordner');
    if (!fs.existsSync(rootAbs) || !fs.statSync(rootAbs).isDirectory()) {
      errors.push(`Der Website-Ordner „${site.root_dir}“ existiert nicht unter SITES_ROOT.`);
      rootAbs = null;
    }
  } catch (e) { errors.push(e.message); }
  checkPath(site.output_file, 'Ausgabedatei', rootAbs);
  checkPath(site.upload_dir, 'Upload-Ordner', rootAbs);
  const restModules = fmt ? site.modules.filter((m) => !fmt.modules.includes(m)) : [];
  if (site.extra_file || restModules.length) {
    if (!site.extra_file) {
      errors.push('Für News, Turniere bzw. Öffnungszeiten wird bei diesem Format eine Zusatzdatei benötigt.');
    } else {
      checkPath(site.extra_file, 'Zusatzdatei', rootAbs);
      if (site.extra_file === site.output_file) errors.push('Zusatzdatei und Ausgabedatei müssen verschieden sein.');
      if (!EXTRA_FORMATS.includes(site.extra_format)) errors.push('Ungültiges Format der Zusatzdatei.');
      if (site.extra_format === 'js-global' && !GLOBAL_NAME_RE.test(site.extra_global_name)) errors.push('Variablenname der Zusatzdatei: nur Buchstaben, Ziffern und _.');
    }
  }
  if (errors.length) throw new ValidationError(errors);
  return site;
}

module.exports = { siteFromForm, validateSite };
