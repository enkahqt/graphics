/* F18 Studio · Effekte: weiches Scrollen, Cursor, Manifest Wort für Wort, seitliche Galerie.
   Ohne Abhängigkeiten. Bei reduzierter Bewegung bleibt alles ruhig. */
(() => {
  'use strict';
  const doc = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  /* ---------- Manifest: Wörter einzeln ---------- */
  const manifest = $('.manifest');
  const words = [];
  if (manifest) {
    const text = $('[data-words]', manifest);
    const split = (node) => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            const w = document.createElement('span');
            w.className = 'w'; w.textContent = part;
            frag.appendChild(w); words.push(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) split(n);
      });
    };
    split(text);
    if (reduce) words.forEach(w => w.classList.add('on'));
  }

  /* ---------- Schrift auf volle Breite einpassen ---------- */
  const fits = $$('[data-fit]');
  const fit = () => {
    fits.forEach(el => {
      const box = el.closest('h1, h2');
      if (!box || !el.offsetParent) return;
      const cs = getComputedStyle(box);
      const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      el.style.fontSize = '100px';
      const tw = el.getBoundingClientRect().width;
      if (tw > 0) el.style.fontSize = Math.min(100 * w / tw * 0.97, innerHeight * (parseFloat(box.dataset.fitMax) || 0.42)).toFixed(1) + 'px';
    });
    const ed = $('.hero--ed');
    if (ed) {
      const t = $('.hero__title', ed);
      ed.style.setProperty('--hero-top', Math.round(t.offsetTop + t.offsetHeight + t.offsetParent.offsetTop + 18) + 'px');
    }
    dispatchEvent(new Event('f18:fit'));
  };
  fit();
  addEventListener('resize', fit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  addEventListener('load', fit);
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit);
  [300, 1200, 2600].forEach(t => setTimeout(fit, t));

  /* ---------- Vorher / Nachher ---------- */
  const cmp = $('.cmp');
  if (cmp) {
    const range = $('.cmp__range', cmp);
    let touched = false;
    const set = v => cmp.style.setProperty('--pos', v + '%');
    range.addEventListener('input', () => { touched = true; set(range.value); });
    set(range.value);
    if ('IntersectionObserver' in window && !reduce) {
      const co = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        co.disconnect();
        const t0 = performance.now() + 400, dur = 2600;
        const run = now => {
          if (touched) return;
          const k = Math.min(1, Math.max(0, (now - t0) / dur));
          const v = 50 + Math.sin(k * Math.PI * 2) * 32 * (1 - k * .15);
          range.value = v; set(v.toFixed(1));
          if (k < 1) requestAnimationFrame(run); else { range.value = 50; set(50); }
        };
        requestAnimationFrame(run);
      }, { threshold: .55 });
      co.observe(cmp);
    }
  }

  /* ---------- Kapitel: Fortschritt als --p ---------- */
  const chapters = reduce ? [] : $$('[data-progress]');

  /* ---------- Galerie: Höhe für den seitlichen Lauf ---------- */
  const work = $('.work');
  const track = work && $('.work__track', work);
  const shots = work ? $$('.shot', work) : [];
  const wide = matchMedia('(min-width: 960px)');
  let travel = 0;
  const sizeWork = () => {
    if (!work) return;
    if (!wide.matches || reduce) { work.style.removeProperty('--work-h'); track.style.removeProperty('--gx'); travel = 0; return; }
    travel = Math.max(0, track.scrollWidth - innerWidth);
    work.style.setProperty('--work-h', (innerHeight + travel) + 'px');
  };
  addEventListener('resize', sizeWork);
  addEventListener('load', sizeWork);
  sizeWork();
  setTimeout(sizeWork, 1200);

  /* ---------- Weiches Scrollen (Mausrad am Desktop) ---------- */
  let target = scrollY, cur = scrollY, active = false;
  const smooth = fine && !reduce;
  const maxY = () => doc.scrollHeight - innerHeight;
  if (smooth) {
    doc.style.scrollBehavior = 'auto';
    addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (document.body.style.overflow === 'hidden') return;
      if (e.target.closest && e.target.closest('textarea, select')) return;
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 36 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
      if (!active) { target = cur = scrollY; }
      target = clamp(target + d, 0, maxY());
      active = true;
    }, { passive: false });
    addEventListener('scroll', () => { if (!active) target = cur = scrollY; }, { passive: true });
    addEventListener('keydown', () => { active = false; });
    addEventListener('pointerdown', () => { active = false; });
    // Anker auf derselben Seite weich anspringen
    document.addEventListener('click', e => {
      const a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey) return;
      const url = new URL(a.href, location.href);
      if (url.pathname !== location.pathname || !url.hash) return;
      const el = document.getElementById(url.hash.slice(1));
      if (!el) return;
      e.preventDefault();
      target = clamp(el.getBoundingClientRect().top + scrollY - (url.hash === '#start' ? 0 : 70), 0, maxY());
      cur = scrollY; active = true;
      history.replaceState(null, '', url.hash);
    });
  }

  /* ---------- Cursor ---------- */
  const cursor = $('.cursor');
  let mx = -100, my = -100, rx = -100, ry = -100;
  if (cursor && fine && !reduce) {
    document.body.classList.add('has-cursor');
    const label = $('.cursor__label', cursor);
    addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; cursor.classList.remove('is-hidden'); }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
    addEventListener('pointerdown', () => cursor.classList.add('is-down'));
    addEventListener('pointerup', () => cursor.classList.remove('is-down'));
    document.addEventListener('pointerover', e => {
      const t = e.target;
      const shot = t.closest('.shot');
      const custom = t.closest('[data-cursor]');
      const link = t.closest('a, button, summary, label, .pc__switch');
      cursor.classList.remove('is-link', 'is-view', 'is-label');
      label.textContent = '';
      if (shot) { cursor.classList.add('is-view'); label.textContent = 'f/18'; }
      else if (custom && custom.closest('.phone') && !link) { /* Handy: nur Punkt */ }
      else if (custom) { cursor.classList.add('is-link', 'is-label'); label.textContent = custom.dataset.cursor; }
      else if (link) {
        const inForm = t.closest('input, textarea');
        if (!inForm) cursor.classList.add('is-link');
      }
      if (t.closest('input:not([type="range"]), textarea')) cursor.classList.add('is-hidden');
    });
  } else if (cursor) cursor.remove();

  /* ---------- Disziplinen: Bild folgt der Maus ---------- */
  if (fine) {
    $$('.disc__row').forEach((row, i) => {
      row.style.setProperty('--rot', (i % 2 ? -4 : 4) + 'deg');
      row.addEventListener('pointermove', e => {
        const r = row.getBoundingClientRect();
        row.style.setProperty('--mx', Math.min(r.width - 180, Math.max(180, e.clientX - r.left)) + 'px');
      });
    });
  }

  /* ---------- Die Runde: aktuelles Loch in Navigation und Scorekarte ---------- */
  const holeEls = $$('[data-hole]');
  const holeInd = $('.nav__hole');
  if (holeEls.length && 'IntersectionObserver' in window) {
    const links = {};
    $$('[data-hole-link]').forEach(a => { links[a.dataset.holeLink] = a; });
    const ho = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const n = e.target.dataset.hole;
        if (holeInd) holeInd.innerHTML = '<b>' + n + '</b>' + e.target.dataset.holeName.replace('&', '&amp;');
        Object.keys(links).forEach(k => links[k].classList.toggle('is-current', k === n));
        if (links[n]) links[n].classList.add('is-played');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    holeEls.forEach(h => ho.observe(h));
  }

  /* ---------- Frame ---------- */
  const tick = () => {
    if (smooth && active) {
      cur += (target - cur) * 0.12;
      if (Math.abs(target - cur) < 0.6) { cur = target; active = false; }
      scrollTo(0, cur);
    }
    const y = scrollY, h = innerHeight;
    if (cursor && cursor.isConnected) {
      rx += (mx - rx) * 0.2; ry += (my - ry) * 0.2;
      cursor.style.setProperty('--dx', mx + 'px'); cursor.style.setProperty('--dy', my + 'px');
      cursor.style.setProperty('--rx', rx.toFixed(1) + 'px'); cursor.style.setProperty('--ry', ry.toFixed(1) + 'px');
    }
    if (manifest && !reduce && words.length) {
      const r = manifest.getBoundingClientRect();
      const p = clamp((-r.top + h * .15) / (r.height - h * .6));
      const n = Math.round(p * words.length);
      for (let i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
    }
    chapters.forEach(c => {
      const r = c.getBoundingClientRect();
      if (r.bottom < -h || r.top > h * 2) return;
      c.style.setProperty('--p', clamp((h * .55 - r.top) / (r.height - h * .45)).toFixed(3));
    });
    if (work && travel > 0) {
      const r = work.getBoundingClientRect();
      const p = clamp(-r.top / (r.height - h));
      track.style.setProperty('--gx', (-p * travel).toFixed(1) + 'px');
      shots.forEach((s, i) => s.style.setProperty('--sy', (Math.sin(p * 6 + i) * 10).toFixed(1) + 'px'));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})();
