'use strict';
/* Datenzugriff: Websites, Nutzer, Inhalte, Versionen. */
const { now } = require('./db');
const { MODULE_KEYS } = require('./modules');
const { publishSite } = require('./publish');

const parseList = (s) => { try { const v = JSON.parse(s || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };

function createStore(db, config) {
  const q = {
    siteBySlug: db.prepare('SELECT * FROM sites WHERE slug = ?'),
    siteById: db.prepare('SELECT * FROM sites WHERE id = ?'),
    sites: db.prepare('SELECT * FROM sites ORDER BY name COLLATE NOCASE'),
    insertSite: db.prepare(`INSERT INTO sites (slug,name,domain,public_url,root_dir,output_file,format,global_name,extra_file,extra_format,extra_global_name,upload_dir,modules,created_at,updated_at)
      VALUES (@slug,@name,@domain,@public_url,@root_dir,@output_file,@format,@global_name,@extra_file,@extra_format,@extra_global_name,@upload_dir,@modules,@ts,@ts)`),
    updateSite: db.prepare(`UPDATE sites SET slug=@slug,name=@name,domain=@domain,public_url=@public_url,root_dir=@root_dir,output_file=@output_file,
      format=@format,global_name=@global_name,extra_file=@extra_file,extra_format=@extra_format,extra_global_name=@extra_global_name,upload_dir=@upload_dir,modules=@modules,updated_at=@ts WHERE id=@id`),
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    userByEmail: db.prepare('SELECT * FROM users WHERE email = ?'),
    users: db.prepare('SELECT u.*, s.name AS site_name, s.slug AS site_slug FROM users u LEFT JOIN sites s ON s.id = u.site_id ORDER BY u.role, u.name COLLATE NOCASE'),
    insertUser: db.prepare(`INSERT INTO users (email,name,password_hash,role,site_id,modules,active,created_at)
      VALUES (@email,@name,@password_hash,@role,@site_id,@modules,@active,@ts)`),
    updateUser: db.prepare('UPDATE users SET email=@email,name=@name,role=@role,site_id=@site_id,modules=@modules,active=@active WHERE id=@id'),
    setPassword: db.prepare('UPDATE users SET password_hash = ? WHERE id = ?'),
    deleteUser: db.prepare('DELETE FROM users WHERE id = ?'),
    touchLogin: db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?'),
    countAdmins: db.prepare("SELECT COUNT(*) AS n FROM users WHERE role='admin' AND active=1"),
    content: db.prepare('SELECT * FROM content WHERE site_id = ? AND module = ?'),
    contentAll: db.prepare('SELECT * FROM content WHERE site_id = ?'),
    upsertContent: db.prepare(`INSERT INTO content (site_id,module,data,updated_at,updated_by) VALUES (?,?,?,?,?)
      ON CONFLICT(site_id,module) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at, updated_by=excluded.updated_by`),
    insertVersion: db.prepare('INSERT INTO versions (site_id,module,data,summary,user_id,user_name,created_at) VALUES (?,?,?,?,?,?,?)'),
    versions: db.prepare('SELECT * FROM versions WHERE site_id = ? ORDER BY id DESC LIMIT ?'),
    versionById: db.prepare('SELECT * FROM versions WHERE id = ? AND site_id = ?'),
    lastVersion: db.prepare('SELECT * FROM versions WHERE site_id = ? ORDER BY id DESC LIMIT 1'),
    recent: db.prepare('SELECT v.id, v.site_id, v.module, v.summary, v.user_name, v.created_at, s.name AS site_name, s.slug AS site_slug FROM versions v JOIN sites s ON s.id = v.site_id ORDER BY v.id DESC LIMIT ?'),
    recentSite: db.prepare('SELECT id, site_id, module, summary, user_name, created_at FROM versions WHERE site_id = ? ORDER BY id DESC LIMIT ?'),
    lastVersionModule: db.prepare('SELECT * FROM versions WHERE site_id = ? AND module = ? ORDER BY id DESC LIMIT 1'),
  };

  const hydrateSite = (s) => s && { ...s, modules: parseList(s.modules).filter((m) => MODULE_KEYS.includes(m)) };
  const hydrateUser = (u) => u && { ...u, modules: parseList(u.modules).filter((m) => MODULE_KEYS.includes(m)), active: !!u.active };

  const store = {
    db,
    getSiteBySlug: (slug) => hydrateSite(q.siteBySlug.get(slug)),
    getSiteById: (id) => hydrateSite(q.siteById.get(id)),
    listSites: () => q.sites.all().map(hydrateSite),
    createSite(s) {
      const info = q.insertSite.run({ extra_file: '', extra_format: 'js-global', extra_global_name: '', ...s, modules: JSON.stringify(s.modules || []), ts: now() });
      return store.getSiteById(info.lastInsertRowid);
    },
    updateSite(id, s) {
      q.updateSite.run({ extra_file: '', extra_format: 'js-global', extra_global_name: '', ...s, id, modules: JSON.stringify(s.modules || []), ts: now() });
      return store.getSiteById(id);
    },

    getUserById: (id) => hydrateUser(q.userById.get(id)),
    getUserByEmail: (email) => hydrateUser(q.userByEmail.get(String(email || '').trim())),
    listUsers: () => q.users.all().map(hydrateUser),
    createUser(u) {
      const info = q.insertUser.run({
        email: u.email.trim(), name: u.name || '', password_hash: u.password_hash, role: u.role,
        site_id: u.role === 'club' ? u.site_id : null, modules: JSON.stringify(u.modules || []),
        active: u.active === false ? 0 : 1, ts: now(),
      });
      return store.getUserById(info.lastInsertRowid);
    },
    updateUser(id, u) {
      q.updateUser.run({
        id, email: u.email.trim(), name: u.name || '', role: u.role, site_id: u.role === 'club' ? u.site_id : null,
        modules: JSON.stringify(u.modules || []), active: u.active ? 1 : 0,
      });
      return store.getUserById(id);
    },
    setPassword: (id, hash) => q.setPassword.run(hash, id),
    deleteUser: (id) => q.deleteUser.run(id),
    touchLogin: (id) => q.touchLogin.run(now(), id),
    countActiveAdmins: () => q.countAdmins.get().n,

    /** Rechte: welche Module darf `user` auf `site` bearbeiten? */
    allowedModules(user, site) {
      if (!user || !site || !user.active) return [];
      if (user.role === 'admin') return site.modules.slice();
      if (user.role === 'club' && user.site_id === site.id) return site.modules.filter((m) => user.modules.includes(m));
      return [];
    },
    canAccessSite(user, site) {
      if (!user || !site || !user.active) return false;
      return user.role === 'admin' || (user.role === 'club' && user.site_id === site.id);
    },

    getContent(siteId, module) {
      const row = q.content.get(siteId, module);
      return row ? JSON.parse(row.data) : undefined;
    },
    allContent(siteId) {
      const out = {};
      for (const row of q.contentAll.all(siteId)) out[row.module] = JSON.parse(row.data);
      return out;
    },

    /**
     * Speichert ein Modul, legt eine Version an und schreibt die Ausgabedatei –
     * alles in einer Transaktion. Schlägt das Schreiben fehl, wird nichts gespeichert.
     */
    saveAndPublish(site, module, data, user, summary) {
      const tx = db.transaction(() => {
        const ts = now();
        const json = JSON.stringify(data);
        q.upsertContent.run(site.id, module, json, ts, user ? user.id : null);
        q.insertVersion.run(site.id, module, json, summary, user ? user.id : null, user ? (user.name || user.email) : 'System', ts);
        return publishSite(config, site, store.allContent(site.id));
      });
      return tx();
    },

    /** Nur speichern (z. B. Import), optional ohne Veröffentlichung. */
    saveOnly(site, module, data, user, summary) {
      const ts = now();
      const json = JSON.stringify(data);
      db.transaction(() => {
        q.upsertContent.run(site.id, module, json, ts, user ? user.id : null);
        q.insertVersion.run(site.id, module, json, summary, user ? user.id : null, user ? (user.name || user.email) : 'Import', ts);
      })();
    },

    republish(site) {
      return publishSite(config, site, store.allContent(site.id));
    },

    listVersions(siteId, modules, limit = 100) {
      return q.versions.all(siteId, 500).filter((v) => modules.includes(v.module)).slice(0, limit);
    },
    getVersion: (id, siteId) => q.versionById.get(id, siteId),
    lastChange: (siteId) => q.lastVersion.get(siteId),
    recentVersions: (limit = 15) => q.recent.all(limit),
    recentSiteVersions: (siteId, limit = 6) => q.recentSite.all(siteId, limit),
    lastChangeModule: (siteId, module) => q.lastVersionModule.get(siteId, module),
  };
  return store;
}

module.exports = { createStore };
