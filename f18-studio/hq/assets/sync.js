/* F18 HQ – Datenabgleich mit dem eigenen Server.
   Stellt dieselbe Schnittstelle bereit, die die App erwartet (collection/doc, onSnapshot, set/update/delete). */
(function () {
  'use strict';
  var COLS = ['clubs', 'projects', 'tasks', 'settings', 'angebote', 'rechnungen', 'abos', 'docs', 'zeiten', 'shootings', 'freigaben'];
  var cache = {}; COLS.forEach(function (c) { cache[c] = new Map(); });
  var rev = 0, ready = false, pending = 0, dirty = new Set(), online = true, failed = false;
  var colSubs = {}, docSubs = {};
  var pulling = false, again = false;

  function snapDoc(id, d) { return { id: id, exists: d != null, data: function () { return d == null ? undefined : d; }, metadata: { fromCache: false, hasPendingWrites: false } }; }
  function colSnap(c) {
    var docs = []; (cache[c] || new Map()).forEach(function (d, i) { docs.push(snapDoc(i, d)); });
    return { docs: docs, size: docs.length, empty: !docs.length, docChanges: function () { return []; }, metadata: { fromCache: false, hasPendingWrites: false } };
  }
  function emit(cols) {
    cols.forEach(function (c) { (colSubs[c] || new Set()).forEach(function (fn) { try { fn(colSnap(c)); } catch (e) { console.error(e); } }); });
    Object.keys(docSubs).forEach(function (k) {
      var p = k.split('/'); if (!cols.has(p[0])) return;
      docSubs[k].forEach(function (fn) { try { fn(snapDoc(p[1], cache[p[0]].get(p[1]))); } catch (e) { console.error(e); } });
    });
  }
  function setOnline(v) { if (v !== online) { online = v; window.dispatchEvent(new CustomEvent('hq-online', { detail: v })); } }

  function pull() {
    if (pulling) { again = true; return Promise.resolve(); }
    pulling = true;
    return fetch('api.php?a=pull&since=' + rev, { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) {
        if (r.status === 401) { location.reload(); throw new Error('logout'); }
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      })
      .then(function (j) {
        j.docs.forEach(function (d) {
          if (!cache[d.c]) cache[d.c] = new Map();
          if (d.x) cache[d.c].delete(d.i); else cache[d.c].set(d.i, d.d);
          dirty.add(d.c);
        });
        rev = j.rev;
        if (!ready) { ready = true; COLS.forEach(function (c) { dirty.add(c); }); }
        if (pending === 0 && failed) { failed = false; COLS.forEach(function (c) { dirty.add(c); }); }
        if (pending === 0 && dirty.size) { var ch = dirty; dirty = new Set(); emit(ch); }
        setOnline(true);
      })
      .catch(function (e) { if (e && e.message !== 'logout') setOnline(false); })
      .then(function () { pulling = false; if (again) { again = false; pull(); } });
  }

  function write(col, id, mode, data) {
    pending++;
    return fetch('api.php?a=write', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-HQ-Token': window.HQ_TOKEN || '' },
      body: JSON.stringify({ col: col, id: id, mode: mode, data: data })
    }).then(function (r) {
      if (r.status === 401) { location.reload(); throw { code: 'revoked', message: 'Abgemeldet' }; }
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { failed = true; throw { code: j.error || 'unavailable', message: 'Speichern fehlgeschlagen' }; });
      setOnline(true);
    }, function () { failed = true; setOnline(false); throw { code: 'unavailable', message: 'Keine Verbindung' }; })
      .finally(function () { pending--; pull(); });
  }

  function docRef(col, id) {
    return {
      id: id, path: col + '/' + id,
      get: function () { return pull().then(function () { return snapDoc(id, cache[col].get(id)); }); },
      set: function (d) { return write(col, id, 'set', d); },
      update: function (d) { return write(col, id, 'update', d); },
      delete: function () { return write(col, id, 'delete', null); },
      push: function (field, item, also, max) { return write(col, id, 'push', { field: field, item: item, also: also || null, max: max || 300 }); },
      onSnapshot: function (fn) {
        var k = col + '/' + id; (docSubs[k] = docSubs[k] || new Set()).add(fn);
        if (ready) setTimeout(function () { fn(snapDoc(id, cache[col].get(id))); });
        return function () { docSubs[k].delete(fn); };
      }
    };
  }
  var DB = {
    collection: function (col) {
      if (COLS.indexOf(col) < 0) throw new TypeError('unknown collection');
      return {
        path: col,
        doc: function (id) { return docRef(col, id || (Date.now().toString(36) + Math.random().toString(36).slice(2, 8))); },
        get: function () { return pull().then(function () { return colSnap(col); }); },
        onSnapshot: function (fn) {
          (colSubs[col] = colSubs[col] || new Set()).add(fn);
          if (ready) setTimeout(function () { fn(colSnap(col)); });
          return function () { colSubs[col].delete(fn); };
        }
      };
    },
    doc: function (path) { var p = path.split('/'); return docRef(p[0], p[1]); }
  };
  window.claude = { use: function (n) { return Promise.resolve(n === 'db' ? DB : null); } };

  pull();
  setInterval(function () { if (document.visibilityState === 'visible') pull(); }, 4000);
  setInterval(function () { if (document.visibilityState !== 'visible') pull(); }, 60000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') pull(); });
  window.addEventListener('focus', function () { pull(); });
})();
