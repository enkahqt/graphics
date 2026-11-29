/*
 * F18 Cockpit – Progressive Enhancement.
 * Ohne JavaScript funktioniert alles (Formulare werden normal gesendet).
 * Mit JavaScript: Live-Vorschau, Ziehen zum Sortieren, Änderungs-Leiste,
 * Toasts, Bildvorschau, Listen-Suche und Schnellsuche (⌘K).
 */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  doc.classList.add('js');

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- Sicherheitsabfragen ---------- */
  document.addEventListener('submit', function (e) {
    var msg = e.target.getAttribute && e.target.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) e.preventDefault();
  });

  /* ---------- Menüs (details) schließen ---------- */
  document.addEventListener('click', function (e) {
    $$('details[data-menu][open]').forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute('open'); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') $$('details[data-menu][open]').forEach(function (d) { d.removeAttribute('open'); });
  });

  /* ---------- Toasts ---------- */
  function dismiss(t) {
    if (!t || t.classList.contains('is-leaving')) return;
    t.classList.add('is-leaving');
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 220);
  }
  $$('[data-toast]').forEach(function (t) {
    var timer = setTimeout(function () { dismiss(t); }, 7000);
    t.addEventListener('mouseenter', function () { clearTimeout(timer); });
    var c = $('[data-toast-close]', t);
    if (c) c.addEventListener('click', function () { dismiss(t); });
  });

  /* ---------- Listen-Suche ---------- */
  $$('[data-filter-input]').forEach(function (input) {
    var key = input.getAttribute('data-filter-input');
    var list = $('[data-filter-list="' + key + '"]');
    if (!list) return;
    var empty = $('[data-filter-empty]');
    var run = function () {
      var q = input.value.trim().toLowerCase();
      var shown = 0;
      $$('[data-filter-row]', list).forEach(function (row) {
        var hit = !q || (row.getAttribute('data-text') || '').indexOf(q) !== -1;
        row.hidden = !hit;
        if (hit) shown++;
      });
      if (empty) empty.hidden = shown > 0;
    };
    input.addEventListener('input', run);
  });

  /* ---------- Bild-Drop-Zone ---------- */
  $$('[data-dropzone]').forEach(function (zone) {
    var input = $('input[type=file]', zone);
    var show = function () {
      var f = input.files && input.files[0];
      var old = $('.dropzone__preview', zone); if (old) old.remove();
      var name = $('.dropzone__name', zone); if (name) name.remove();
      zone.classList.remove('has-preview');
      if (!f || !/^image\/(jpeg|png|webp)$/.test(f.type)) return;
      var r = new FileReader();
      r.onload = function () {
        var img = document.createElement('img');
        img.className = 'dropzone__preview'; img.alt = 'Vorschau'; img.src = r.result;
        var n = document.createElement('span'); n.className = 'dropzone__name'; n.textContent = f.name;
        zone.appendChild(img); zone.appendChild(n); zone.classList.add('has-preview');
      };
      r.readAsDataURL(f);
    };
    input.addEventListener('change', show);
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('is-over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function () { zone.classList.remove('is-over'); }); });
    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files.length) { input.files = e.dataTransfer.files; show(); }
    });
  });

  /* ---------- Änderungs-Leiste (allgemein) ---------- */
  function serialize(form) {
    var out = [];
    new FormData(form).forEach(function (v, k) { if (k !== '_csrf' && k !== 'op' && typeof v === 'string') out.push(k + '=' + v); });
    return out.join('&');
  }
  var submitting = false;
  function guardUnload(isDirty) {
    window.addEventListener('beforeunload', function (e) {
      if (!submitting && isDirty()) { e.preventDefault(); e.returnValue = ''; }
    });
  }
  $$('form[data-dirty-form]').forEach(function (form) {
    var bar = $('[data-savebar]', form);
    var initial = serialize(form);
    var serverDirty = bar && bar.classList.contains('is-dirty');
    var update = function () {
      var dirty = serverDirty || serialize(form) !== initial;
      if (bar) bar.classList.toggle('is-dirty', dirty);
      var c = $('[data-dirty-count]', form); if (c) c.textContent = 'Ungespeicherte Änderungen';
    };
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('submit', function () { submitting = true; });
    guardUnload(function () { return serverDirty || serialize(form) !== initial; });
  });

  /* ---------- Platzstatus ---------- */
  var form = $('[data-status-form]');
  if (form) initStatus(form);

  function initStatus(form) {
    var list = $('[data-rows]', form);
    var bar = $('[data-savebar]', form);
    var preview = $('[data-preview]', form);
    var v2 = form.getAttribute('data-format') === 'gcrr-status-v2';
    var today = form.getAttribute('data-today');
    var serverDirty = bar.classList.contains('is-dirty');
    var stampInitial = preview ? $('[data-pv-stamp]', preview).textContent : '';

    var rows = function () { return $$('[data-row]', list); };
    var rowData = function (li) {
      var st = $('input[type=radio]:checked', li);
      var text = $('[data-text]', li);
      var state = st ? st.value : 'open';
      return {
        label: $('[data-label]', li).value.trim(),
        state: state,
        text: (text.value.trim() || (st ? st.getAttribute('data-default') : '') || ''),
      };
    };
    var extras = function () {
      var n = $('[data-notice]', form), s = $('[data-season]', form);
      return {
        notice: n ? n.value.trim() : '',
        season: s ? s.value.trim() : '',
        weather: $$('[data-weather]', form).map(function (col) {
          return { tag: $('[data-w=tag]', col).value.trim(), temp: $('[data-w=temp]', col).value.trim(), text: $('[data-w=text]', col).value.trim() };
        }),
      };
    };
    var key = function (d) { return d.label + '|' + d.state + '|' + d.text; };

    rows().forEach(function (li) { li._initial = key(rowData(li)); });
    var initialOrder = rows().map(function (li) { return li._initial; });
    var initialExtras = JSON.stringify(extras());

    /* Namen/Indizes nach Umsortieren neu vergeben */
    function renumber() {
      var all = rows();
      // Zwei Durchgänge: erst eindeutige Zwischennamen, sonst verschmelzen
      // Radio-Gruppen kurzzeitig und verlieren ihre Auswahl.
      all.forEach(function (li, i) {
        $$('input[type=radio]', li).forEach(function (el) { el.name = 'tmp' + i + '_' + el.name; });
      });
      all.forEach(function (li, i) {
        $$('input[type=radio]', li).forEach(function (el) { el.name = 'state_' + i; });
      });
      all.forEach(function (li, i) {
        $$('input, button, label[for]', li).forEach(function (el) {
          if (el.name && /_(\d+)$/.test(el.name)) el.name = el.name.replace(/_(\d+)$/, '_' + i);
          if (el.id && /^label_\d+$/.test(el.id)) el.id = 'label_' + i;
          if (el.htmlFor && /^label_\d+$/.test(el.htmlFor)) el.htmlFor = 'label_' + i;
          if (el.tagName === 'BUTTON' && /^(up|down|del):\d+$/.test(el.value)) el.value = el.value.replace(/\d+$/, i);
        });
        var up = $('[data-move=up]', li), down = $('[data-move=down]', li);
        if (up) up.disabled = i === 0;
        if (down) down.disabled = i === all.length - 1;
      });
      $('[data-count]', form).value = all.length;
    }

    /* Live-Zusammenfassung, Vorschau, Änderungszähler */
    function refresh() {
      var data = rows().map(rowData);
      var named = data.filter(function (d) { return d.label; });
      var open = named.filter(function (d) { return d.state === 'open'; }).length;
      var sum = $('[data-summary]', form);
      if (sum) sum.textContent = open + ' von ' + named.length + ' Bereichen offen';
      var ringBar = $('[data-ring-bar]', form), ringText = $('[data-ring-text]', form);
      if (ringBar) ringBar.setAttribute('stroke-dasharray', (named.length ? Math.round(open / named.length * 100) : 0) + ' 100');
      if (ringText) ringText.textContent = open + '/' + named.length;

      // Änderungen zählen
      var changes = 0;
      var cur = data.map(key);
      rows().forEach(function (li, i) {
        var changed = li._initial === undefined || cur[i] !== li._initial || initialOrder[i] !== cur[i];
        li.classList.toggle('is-changed', li._initial === undefined || cur[i] !== li._initial);
        if (changed) changes++;
      });
      changes += Math.max(0, initialOrder.length - cur.length);
      var ex = extras();
      var ix = JSON.parse(initialExtras);
      if (ex.notice !== ix.notice) changes++;
      if (ex.season !== ix.season) changes++;
      if (JSON.stringify(ex.weather) !== JSON.stringify(ix.weather)) changes++;
      var dirty = serverDirty || changes > 0;
      bar.classList.toggle('is-dirty', dirty);
      $('[data-dirty-count]', form).textContent = changes ? (changes === 1 ? '1 Änderung' : changes + ' Änderungen') : 'Ungespeicherte Änderungen';
      if (preview) renderPreview(named, ex, dirty);
    }

    function pill(d) { return '<span class="pv-pill pv-pill--' + esc(d.state) + '">' + esc(d.text) + '</span>'; }
    function renderPreview(items, ex, dirty) {
      var short = function (n) { return n.replace(/\s–\s/g, '–'); };
      var holes = v2 ? items.filter(function (i) { return i.label.indexOf('Loch') === 0; }) : [];
      var rest = v2 ? items.filter(function (i) { return i.label.indexOf('Loch') !== 0; }) : items;
      var h = '';
      if (holes.length) h += '<div class="pv__box"><p class="pv__label">Spielbahnen</p>' + holes.map(function (d) { return '<div class="pv__hole"><span>' + esc(short(d.label)) + '</span>' + pill(d) + '</div>'; }).join('') + '</div>';
      if (rest.length) h += '<div class="pv__box"><p class="pv__label">' + (v2 ? 'Service' : 'Bereiche') + '</p><ul class="pv__list">' + rest.map(function (d) { return '<li><span>' + esc(d.label) + '</span>' + pill(d) + '</li>'; }).join('') + '</ul></div>';
      if (!items.length) h += '<p class="pv__note pv-empty">Noch keine Einträge.</p>';
      if (ex.notice) h += '<p class="pv__note">' + esc(ex.notice) + '</p>';
      var w = ex.weather.filter(function (x) { return x.tag || x.temp || x.text; });
      if (v2 && w.length) h += '<div class="pv__weather">' + w.map(function (x) { return '<div><span>' + esc(x.tag) + '</span><strong>' + esc(x.temp) + '</strong><small>' + esc(x.text) + '</small></div>'; }).join('') + '</div>';
      if (v2 && ex.season) h += '<div class="pv__season">' + esc(ex.season) + '</div>';
      $('[data-pv-body]', preview).innerHTML = h;
      $('[data-pv-stamp]', preview).textContent = dirty ? 'Stand: ' + today + ' · nach dem Veröffentlichen' : stampInitial;
    }

    /* Zustand umschalten: Farbe, Standardtext */
    function wireRow(li) {
      var text = $('[data-text]', li);
      var value = $('[data-text-value]', li);
      var prev = $('input[type=radio]:checked', li);
      $$('input[type=radio]', li).forEach(function (r) {
        r.addEventListener('change', function () {
          li.setAttribute('data-state', r.value);
          var oldDefault = prev ? prev.getAttribute('data-default') : '';
          if (text.value && text.value === oldDefault) text.value = '';
          text.placeholder = r.getAttribute('data-default') || '';
          prev = r;
          if (value) value.textContent = text.value || r.getAttribute('data-default') || '–';
          refresh();
        });
      });
      text.addEventListener('input', function () {
        var r = $('input[type=radio]:checked', li);
        if (value) value.textContent = text.value || (r ? r.getAttribute('data-default') : '') || '–';
      });
    }
    rows().forEach(wireRow);

    /* Pfeile, Entfernen, Hinzufügen ohne Neuladen */
    form.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn || !form.contains(btn)) return;
      var li = btn.closest('[data-row]');
      if (btn.hasAttribute('data-move') && li) {
        e.preventDefault();
        if (btn.getAttribute('data-move') === 'up' && li.previousElementSibling) list.insertBefore(li, li.previousElementSibling);
        else if (btn.getAttribute('data-move') === 'down' && li.nextElementSibling) list.insertBefore(li.nextElementSibling, li);
        renumber(); refresh();
        var again = $('[data-move=' + btn.getAttribute('data-move') + ']', li);
        (again && !again.disabled ? again : $('[data-label]', li)).focus();
      } else if (btn.hasAttribute('data-remove') && li) {
        e.preventDefault();
        var next = li.nextElementSibling || li.previousElementSibling;
        li.remove(); renumber(); refresh();
        if (next) $('[data-label]', next).focus();
      } else if (btn.value === 'add') {
        var tpl = $('[data-row-template]', form);
        if (!tpl) return;
        e.preventDefault();
        var html = tpl.innerHTML.replace(/__i__/g, String(rows().length));
        var wrap = document.createElement('ol');
        wrap.innerHTML = html.trim();
        var nli = wrap.firstElementChild;
        list.appendChild(nli);
        wireRow(nli); wireDrag(nli); renumber(); refresh();
        $('[data-label]', nli).focus();
      }
    });

    form.addEventListener('input', refresh);
    form.addEventListener('submit', function () { submitting = true; });
    guardUnload(function () { return bar.classList.contains('is-dirty'); });

    /* Ziehen zum Sortieren (Maus und Touch) */
    function wireDrag(li) {
      var handle = $('[data-handle]', li);
      if (!handle) return;
      handle.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        // Fenster statt Pointer-Capture: Verschieben im DOM würde die Capture lösen
        li.classList.add('is-dragging');
        var move = function (ev) {
          var y = ev.clientY;
          var siblings = rows().filter(function (x) { return x !== li; });
          var before = null;
          for (var i = 0; i < siblings.length; i++) {
            var r = siblings[i].getBoundingClientRect();
            if (y < r.top + r.height / 2) { before = siblings[i]; break; }
          }
          if (before) { if (li.nextElementSibling !== before) list.insertBefore(li, before); }
          else if (list.lastElementChild !== li) list.appendChild(li);
        };
        var up = function () {
          li.classList.remove('is-dragging');
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', up);
          renumber(); refresh();
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
      });
    }
    rows().forEach(wireDrag);
    refresh();
  }

  /* ---------- Schnellsuche ⌘K ---------- */
  var cmdk = $('[data-cmdk]');
  if (cmdk) {
    var input = $('[data-cmdk-input]', cmdk), ul = $('[data-cmdk-list]', cmdk);
    var items = [], active = 0;
    var seen = {};
    $$('.sidebar [data-cmd]').forEach(function (a) {
      var label = a.getAttribute('data-cmd');
      if (!a.href || seen[a.href + label]) return;
      seen[a.href + label] = 1;
      items.push({ label: label, href: a.getAttribute('href'), icon: (a.querySelector('svg, .avatar') || {}).outerHTML || '', ext: a.target === '_blank' });
    });
    var render = function () {
      var q = input.value.trim().toLowerCase();
      var hits = items.filter(function (i) { return !q || i.label.toLowerCase().indexOf(q) !== -1; });
      active = Math.min(active, Math.max(0, hits.length - 1));
      ul.innerHTML = hits.length ? hits.map(function (i, n) {
        return '<li><a href="' + esc(i.href) + '"' + (i.ext ? ' target="_blank" rel="noopener"' : '') + ' class="' + (n === active ? 'is-active' : '') + '">' + i.icon + '<span>' + esc(i.label) + '</span></a></li>';
      }).join('') : '<li class="cmdk__empty">Nichts gefunden.</li>';
    };
    var open = function () { cmdk.hidden = false; input.value = ''; active = 0; render(); input.focus(); };
    var close = function () { cmdk.hidden = true; };
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cmdk.hidden ? open() : close(); }
      else if (!cmdk.hidden) {
        var links = $$('a', ul);
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(active + 1, links.length - 1); render(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(active - 1, 0); render(); }
        else if (e.key === 'Enter' && links[active]) { e.preventDefault(); links[active].click(); close(); }
      }
    });
    input.addEventListener('input', function () { active = 0; render(); });
    cmdk.addEventListener('click', function (e) { if (e.target === cmdk) close(); });
    $$('[data-cmdk-open]').forEach(function (b) { b.addEventListener('click', open); });
  }
})();
