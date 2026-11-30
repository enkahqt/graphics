/* F18 Studio · Entwurf 2 · ohne Abhängigkeiten
   Scrollen = Refresh: Jede Bühne ([data-stage]) bekommt ihren Fortschritt als --p (0 bis 1). */
(() => {
  'use strict';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Schrift exakt auf die Breite einpassen ---------- */
  const fits = $$('[data-fit]');
  const fit = () => {
    fits.forEach(el => {
      const box = el.parentElement.closest('h1, h2, p');
      if (!box) return;
      const w = box.clientWidth;
      if (!w) return;
      el.style.fontSize = '100px';
      const tw = el.getBoundingClientRect().width;
      const max = innerHeight * (box.classList.contains('ex__title') ? 0.2 : 0.34);
      if (tw > 0) el.style.fontSize = Math.min(100 * w / tw * 0.985, max).toFixed(1) + 'px';
    });
  };
  fit();
  addEventListener('resize', fit);
  addEventListener('load', fit);
  if (document.fonts) {
    if (document.fonts.ready) document.fonts.ready.then(fit);
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', fit);
  }
  [300, 1200].forEach(t => setTimeout(fit, t));

  /* ---------- Einblenden ---------- */
  const rv = $$('[data-rv]');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    rv.forEach(el => io.observe(el));
  } else rv.forEach(el => el.classList.add('in'));

  /* ---------- Bühnen ---------- */
  const hero = $('.hero');
  const heroSticky = hero && $('.hero__sticky', hero);
  const stages = $$('.ex');
  const scale = $('.scale');
  const bar = $('.bar');
  let pointer = 56, target = 56, intro = performance.now();

  if (heroSticky && matchMedia('(pointer: fine)').matches) {
    heroSticky.addEventListener('pointermove', e => {
      const r = heroSticky.getBoundingClientRect();
      target = clamp((e.clientX - r.left) / r.width) * 100;
    });
    heroSticky.addEventListener('pointerleave', () => { target = 56; });
  }

  const tick = (now) => {
    const vh = innerHeight;
    let active = null, s = 0;

    if (hero) {
      const r = hero.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      // Auftakt: Trennlinie fährt von rechts herein
      const k = clamp((now - intro - 300) / 1400);
      const ease = 1 - Math.pow(1 - k, 3);
      pointer += (target - pointer) * 0.12;
      const base = 100 - (100 - pointer) * ease;
      const pos = base * (1 - clamp(p * 1.5));
      heroSticky.style.setProperty('--pos', pos.toFixed(2) + '%');
      heroSticky.style.setProperty('--done', clamp(p * 1.5 - .7, 0, 1).toFixed(2));
      // im Titel zeigt die Trennlinie selbst den Stand
    }

    stages.forEach(st => {
      const r = st.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      const p = clamp(-r.top / Math.max(1, r.height - vh));
      st.style.setProperty('--p', p.toFixed(4));
      if (r.top <= vh * .5 && r.bottom >= vh * .5) { active = st; s = clamp((p - .22) / .46); }
    });

    if (scale) {
      scale.classList.toggle('on', !!active && !reduce && scrollY > 4);
      scale.style.setProperty('--s', s.toFixed(3));
    }
    if (bar) bar.classList.toggle('on', scrollY > vh * 1.2);
    requestAnimationFrame(tick);
  };
  if (!reduce) requestAnimationFrame(tick);
  else if (bar) bar.classList.add('on');

  /* ---------- Platzstatus-Demo ---------- */
  const phone = $('.phone');
  if (phone) {
    const live = $('.phone__live', phone);
    const text = $('span', live);
    const update = () => {
      const parts = $$('.phone__row', phone).map(row => {
        const open = $('[aria-pressed="true"]', row).dataset.s === '1';
        return row.dataset.course.replace('Loch ', '') + (open ? ' offen' : ' gesperrt');
      });
      text.textContent = 'Auf Ihrer Website: ' + parts.join(', ');
      live.classList.remove('flash'); void live.offsetWidth; live.classList.add('flash');
    };
    $$('.seg', phone).forEach(seg => seg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      $$('button', seg).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      update();
    }));
  }

  /* ---------- Formular öffnet das E-Mail-Programm ---------- */
  const form = $('#check');
  if (form) {
    const err = $('.form__error', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      if (d.firma) return;
      let ok = true;
      $$('[required]', form).forEach(i => {
        const bad = !i.value.trim() || (i.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.value));
        i.closest('label').classList.toggle('bad', bad);
        if (bad) ok = false;
      });
      if (!ok) { err.textContent = 'Bitte Name, Club und eine gültige E-Mail-Adresse eintragen.'; return; }
      err.textContent = '';
      const body = ['Hallo F18 Studio,', '', 'bitte schauen Sie sich unseren Auftritt an (kostenloser Website-Check).', '',
        'Name: ' + d.name, 'Club/Anlage: ' + d.club, 'Website: ' + (d.website || '-'), 'E-Mail: ' + d.email].join('\n');
      location.href = 'mailto:hallo@f18studio.de?subject=' + encodeURIComponent('Website-Check: ' + d.club) + '&body=' + encodeURIComponent(body);
    });
  }
})();
