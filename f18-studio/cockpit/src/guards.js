'use strict';
/* ---------- gemeinsame Middleware für Routen ---------- */

function httpError(status, message) {
  const e = new Error(message || String(status));
  e.status = status;
  e.expose = true;
  return e;
}

function requireLogin(req, res, next) {
  if (!req.user) return res.redirect(303, '/login?weiter=' + encodeURIComponent(req.originalUrl.slice(0, 200)));
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) return requireLogin(req, res, next);
  if (req.user.role !== 'admin') return next(httpError(403));
  next();
}

/** Lädt :slug und prüft den Zugriff. Optional: benötigtes Modul. */
function siteAccess(store, module) {
  return (req, res, next) => {
    if (!req.user) return requireLogin(req, res, next);
    const site = store.getSiteBySlug(String(req.params.slug || ''));
    if (!site) return next(httpError(404));
    if (!store.canAccessSite(req.user, site)) return next(httpError(403));
    const allowed = store.allowedModules(req.user, site);
    if (module && !allowed.includes(module)) return next(httpError(403));
    req.site = site;
    req.allowed = allowed;
    next();
  };
}

module.exports = { requireLogin, requireAdmin, siteAccess, httpError };
