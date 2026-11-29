/* F18 Studio · f18studio.de · ohne Abhängigkeiten */
(() => {
  'use strict';
  const doc = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(pointer: fine)').matches;

  /* ---------- Blende (Iris) im Hero ---------- */
  const iris = $('.iris');
  if (iris && !reduce) {
    const g = $('.iris__blades', iris);
    const N = 9;
    const ns = 'http://www.w3.org/2000/svg';
    for (let i = 0; i < N; i++) {
      const wrap = document.createElementNS(ns, 'g');
      wrap.setAttribute('transform', `rotate(${(360 / N) * i + 8})`);
      const p = document.createElementNS(ns, 'path');
      // Halbebene x > 0, leicht schräg: übereinanderliegende Lamellen wie in einem Objektiv
      p.setAttribute('d', 'M-2 -320 L320 -320 L320 320 L-2 320 Z');
      p.style.transform = 'translateX(-6px) rotate(0deg)';
      wrap.appendChild(p);
      g.appendChild(wrap);
    }
  } else if (iris) {
    iris.remove();
  }

  const open = () => {
    doc.classList.add('is-loaded');
    if (!iris || reduce) return;
    requestAnimationFrame(() => {
      $$('.iris__blades path').forEach((p, i) => {
        p.style.transitionDelay = (i * 0.025) + 's';
        p.style.transform = 'translateX(170px) rotate(10deg)';
      });
      iris.classList.add('is-open');
    });
  };
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]).then(() => setTimeout(open, 150));
  } else {
    setTimeout(open, 300);
  }

  /* ---------- Reveal beim Scrollen ---------- */
  const rvs = $$('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        // Geschwister gestaffelt einblenden
        const sibs = Array.from(el.parentElement.children).filter(c => c.classList.contains('rv'));
        const idx = Math.max(0, sibs.indexOf(el));
        if (!el.closest('.hero')) el.style.setProperty('--d', Math.min(idx * 0.08, 0.4) + 's');
        el.classList.add('is-in');
        io.unobserve(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    rvs.forEach(el => io.observe(el));
  } else {
    rvs.forEach(el => el.classList.add('is-in'));
  }

  /* ---------- Navigation ---------- */
  const nav = $('#nav');
  const bar = $('.progress');
  const actionbar = $('.actionbar');
  const hero = $('.hero');
  let lastY = 0;
  const burger = $('.nav__burger');
  const menu = $('#menu');

  const setMenu = (state) => {
    burger.setAttribute('aria-expanded', String(state));
    burger.setAttribute('aria-label', state ? 'Menü schließen' : 'Menü öffnen');
    if (state) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 800); }
    document.body.style.overflow = state ? 'hidden' : '';
  };
  burger && burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
  menu && $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu && !menu.hidden) setMenu(false); });

  // aktiver Menüpunkt
  const links = $$('.nav__links a');
  const secs = links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
  if (secs.length && 'IntersectionObserver' in window) {
    const so = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) links.forEach(a => a.classList.toggle('is-active', a.hash === '#' + e.target.id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    secs.forEach(s => so.observe(s));
  }

  /* ---------- Hero-Parallax ---------- */
  const heroLayers = hero ? $$('.scape__layer[data-depth]', hero) : [];
  let mx = 0, my = 0, tx = 0, ty = 0;
  if (hero && fine && !reduce) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width - 0.5;
      my = (e.clientY - r.top) / r.height - 0.5;
    });
    hero.addEventListener('pointerleave', () => { mx = 0; my = 0; });
  }

  const statement = reduce ? null : $('.statement');
  const stLines = statement ? $$('.statement__line', statement) : [];

  /* ---------- Fairway-Linie ---------- */
  const fairway = $('.fairway');

  /* ---------- Ein gemeinsamer Frame-Loop ---------- */
  const tick = () => {
    const y = scrollY;
    const h = innerHeight;
    // Fortschritt
    const max = doc.scrollHeight - h;
    bar && bar.style.setProperty('--p', max > 0 ? (y / max).toFixed(4) : 0);
    // Nav
    if (nav) {
      nav.classList.toggle('is-scrolled', y > 40);
      const menuOpen = burger && burger.getAttribute('aria-expanded') === 'true';
      nav.classList.toggle('is-hidden', !menuOpen && y > h * 0.9 && y > lastY + 2);
      if (y < lastY - 2) nav.classList.remove('is-hidden');
    }
    const opEl = document.querySelector('.opener');
    const abFrom = opEl ? opEl.offsetTop + opEl.offsetHeight - h * .5 : h * .6;
    actionbar && actionbar.classList.toggle('is-visible', y > abFrom);
    lastY = y;

    // Parallax im Hero
    if (heroLayers.length && y < h * 3.6) {
      tx += (mx - tx) * 0.06; ty += (my - ty) * 0.06;
      const sy = Math.min(y, h * 3.4) * 0.05;
      heroLayers.forEach(l => {
        const d = parseFloat(l.dataset.depth);
        l.style.transform = `translate3d(${(-tx * 40 * d).toFixed(2)}px, ${(sy * d - ty * 16 * d).toFixed(2)}px, 0)`;
      });
    }
    // Typo-Band: Zeilen laufen gegeneinander
    if (statement) {
      const r = statement.getBoundingClientRect();
      if (r.bottom > 0 && r.top < h) {
        const t = (h - r.top) / (h + r.height);
        stLines.forEach(l => {
          const d = +l.dataset.drift;
          l.style.setProperty('--x', (d > 0 ? -40 + t * 34 : -t * 34).toFixed(2) + 'vw');
        });
      }
    }
    // Linie zeichnen
    if (fairway) {
      const r = fairway.getBoundingClientRect();
      const t = Math.min(1, Math.max(0, (h * 0.85 - r.top) / (r.height + h * 0.3)));
      fairway.style.setProperty('--draw', reduce ? 1 : t.toFixed(3));
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  /* ---------- Blendenregler f/1.8 → f/18 ---------- */
  const range = $('#blende');
  const stage = $('.aperture__stage');
  if (range && stage) {
    const out = $('.aperture__f b', stage);
    const layers = {
      sky: $('.scape__sky', stage), far: $('.scape__far', stage), mid: $('.scape__mid', stage),
      near: $('.scape__near', stage), front: $('.scape__front', stage),
    };
    const blur = { sky: 6, far: 12, mid: 8, near: 3.5, front: 0 };
    const apply = (v) => {
      const t = v / 100;
      const f = 1.8 * Math.pow(10, t);
      out.textContent = f < 9.95 ? f.toFixed(1) : Math.round(f);
      Object.keys(layers).forEach(k => {
        if (layers[k]) layers[k].style.filter = blur[k] ? `blur(${(blur[k] * (1 - t)).toFixed(2)}px)` : '';
      });
      range.style.setProperty('--v', v + '%');
      range.setAttribute('aria-valuetext', 'Blende f/' + out.textContent);
    };
    apply(+range.value);
    let touched = false;
    range.addEventListener('input', () => { touched = true; apply(+range.value); });

    // Einmal von selbst durchfahren, wenn der Abschnitt ins Bild kommt
    if ('IntersectionObserver' in window && !reduce) {
      const ao = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        ao.disconnect();
        const start = performance.now() + 500, dur = 2600;
        const run = (now) => {
          if (touched) return;
          const k = Math.min(1, Math.max(0, (now - start) / dur));
          const ease = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          range.value = Math.round(ease * 100);
          apply(+range.value);
          if (k < 1) requestAnimationFrame(run);
        };
        requestAnimationFrame(run);
      }, { threshold: 0.45 });
      ao.observe(stage.parentElement);
    } else {
      range.value = 100; apply(100);
    }
  }

  /* ---------- Zähler ---------- */
  const counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduce) {
    const co = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        co.unobserve(e.target);
        const el = e.target, to = +el.dataset.count, t0 = performance.now(), dur = 1400;
        if (!to) return;
        const step = (now) => {
          const k = Math.min(1, (now - t0) / dur);
          el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(step);
        };
        el.textContent = '0';
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    counters.forEach(c => co.observe(c));
  }

  /* ---------- Cockpit-Demo ---------- */
  const phone = $('.phone');
  if (phone) {
    const toast = $('.pc__toast', phone);
    const save = $('.pc__save', phone);
    $$('.pc__seg', phone).forEach(seg => {
      seg.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        $$('button', seg).forEach(x => x.setAttribute('aria-checked', String(x === b)));
        seg.closest('.pc__card').classList.toggle('is-closed', b.dataset.s === 'closed');
        toast.textContent = 'Noch nicht veröffentlicht';
        save.classList.remove('is-done');
        save.textContent = 'Speichern & veröffentlichen';
      });
    });
    $$('.pc__card[data-course]', phone).forEach(c => {
      const on = $('[aria-checked="true"]', c);
      c.classList.toggle('is-closed', on && on.dataset.s === 'closed');
    });
    const sw = $('.pc__switch', phone);
    sw.addEventListener('click', () => {
      sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true'));
      toast.textContent = 'Noch nicht veröffentlicht';
      save.classList.remove('is-done');
      save.textContent = 'Speichern & veröffentlichen';
    });
    save.addEventListener('click', () => {
      $$('.pc__card[data-course]', phone).forEach(c => {
        const open = $('[aria-checked="true"]', c).dataset.s === 'open';
        const s = $(`.live__s[data-for="${c.dataset.course}"]`);
        s.textContent = open ? 'Offen' : 'Geschlossen';
        s.classList.toggle('is-closed', !open);
        s.classList.remove('is-flash'); void s.offsetWidth; s.classList.add('is-flash');
      });
      const cart = $('.live__s--cart');
      const allowed = sw.getAttribute('aria-checked') === 'true';
      cart.textContent = allowed ? 'Erlaubt' : 'Nicht erlaubt';
      cart.classList.toggle('is-closed', !allowed);
      cart.classList.remove('is-flash'); void cart.offsetWidth; cart.classList.add('is-flash');
      save.classList.add('is-done');
      save.textContent = '✓ Veröffentlicht';
      const now = new Date();
      toast.textContent = `Live auf der Website · ${now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
    });
  }

  /* ---------- Formular → E-Mail ---------- */
  const form = $('#check-form');
  if (form) {
    const err = $('.form__error', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      if (d.firma) return; // Honeypot
      let ok = true;
      $$('[required]', form).forEach(inp => {
        const bad = !inp.value.trim() || (inp.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inp.value));
        inp.closest('.field').classList.toggle('is-invalid', bad);
        if (bad) ok = false;
      });
      if (!ok) { err.textContent = 'Bitte füllen Sie Name, Club und eine gültige E-Mail-Adresse aus.'; return; }
      err.textContent = '';
      const body = [
        'Hallo F18 Studio,', '', 'bitte schauen Sie sich unseren Auftritt an (kostenloser Website-Check).', '',
        `Name: ${d.name}`, `Club/Anlage: ${d.club}`, `Website: ${d.website || '-'}`,
        `E-Mail: ${d.email}`, `Telefon: ${d.telefon || '-'}`, '', d.nachricht || '',
      ].join('\n');
      const subject = `Website-Check: ${d.club}`;
      location.href = `mailto:hallo@f18studio.de?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    });
    $$('input', form).forEach(i => i.addEventListener('input', () => i.closest('.field') && i.closest('.field').classList.remove('is-invalid')));
  }
})();
