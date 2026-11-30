/* F18 Studio · Die Runde: ein Golfball spielt beim Scrollen mit.
   Auspacken → Tee 1 → Abschlag → über die Seite → Putt auf Loch 18.
   Ohne Bibliothek. Alle Positionen hängen nur von der Scrollposition ab,
   rückwärts scrollen spielt die Runde also rückwärts. */
(() => {
  'use strict';
  const fx = document.querySelector('.ballfx');
  if (!fx) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('no-ballfx');
    fx.remove();
    return;
  }

  const ball = fx.querySelector('.ballfx__ball');
  const spin = fx.querySelector('.ballfx__spin');
  const tracer = fx.querySelector('.ballfx__tracer polyline');

  /* Dellen und Aufdruck auf dem Ball (drehen sich mit) */
  (() => {
    const ns = 'http://www.w3.org/2000/svg';
    const r = 3.1, step = 8.2;
    let row = 0;
    for (let y = -52; y <= 52; y += step * 0.866, row++) {
      for (let x = -52 + (row % 2) * step / 2; x <= 52; x += step) {
        const d = Math.hypot(x, y);
        if (d > 50) continue;
        const c = document.createElementNS(ns, 'circle');
        c.setAttribute('cx', x.toFixed(1)); c.setAttribute('cy', y.toFixed(1));
        c.setAttribute('r', (r * (1 - (d / 50) ** 4 * 0.45)).toFixed(2));
        c.setAttribute('fill', '#3d4a42'); c.setAttribute('opacity', '.13');
        spin.appendChild(c);
      }
    }
    const t = document.createElementNS(ns, 'text');
    t.setAttribute('x', '0'); t.setAttribute('y', '7'); t.setAttribute('text-anchor', 'middle');
    t.setAttribute('font-family', 'Fraunces, Georgia, serif'); t.setAttribute('font-weight', '800');
    t.setAttribute('font-size', '22'); t.setAttribute('fill', '#152621'); t.setAttribute('opacity', '.85');
    t.textContent = 'F18';
    spin.appendChild(t);
  })();

  /* Hilfsfunktionen */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const eio = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const eo = t => 1 - Math.pow(1 - t, 3);
  const ei = t => t * t;
  const qb = (a, c, b, t) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;
  const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r }; };

  let vh = innerHeight, vw = innerWidth, R = 30, keys = [];

  /* ---------- Szene 1: Auspacken, Tee, Abschlag ---------- */
  const opener = document.querySelector('[data-scene="opener"]');
  const op = opener && {
    hero: opener.querySelector('.hero'),
    box: opener.querySelector('.box__front'),
    tee: opener.querySelector('.tee'),
    hud: opener.querySelector('.hud'),
    focus: opener.querySelector('.hud__focus'),
  };

  function openerState(p) {
    const st = { x: 0, y: 0, s: 1, o: 1, clip: null, trace: null };
    const box = op.box.getBoundingClientRect();
    const tee = op.tee.getBoundingClientRect();
    const W = vw, H = op.hero.getBoundingClientRect().height;
    const boxX = box.left + box.width / 2;
    const teeX = tee.left + tee.width / 2, teeY = tee.top - R * 0.92;
    const sBall = clamp(box.width / (R * 2) * 0.62, 0.6, 1.3);

    // Text und Deckel
    const exit = eio(seg(p, .03, .24));
    const lid = eio(seg(p, .04, .17));
    const abs = eo(seg(p, .34, .48)) * (1 - seg(p, .9, 1));
    opener.style.setProperty('--exit', exit.toFixed(3));
    opener.style.setProperty('--lid', lid.toFixed(3));
    opener.style.setProperty('--abs', abs.toFixed(3));
    opener.style.setProperty('--absout', seg(p, .86, 1).toFixed(3));
    if (op.hud) op.hud.style.opacity = p > .002 ? String(1 - seg(p, .55, .7)) : '';

    if (p < .26) {
      // Ball steigt aus der Schachtel
      const t = eio(seg(p, .1, .26));
      st.x = boxX; st.y = lerp(box.top + R * sBall * 1.3, box.top - R * sBall * 1.5, t); st.s = sBall;
      st.clip = box.top; // unterhalb der Schachtelkante unsichtbar
    } else if (p < .42) {
      // Sprung aufs Tee
      const t = eio(seg(p, .26, .42));
      const ax = boxX, ay = box.top - R * sBall * 1.5;
      st.x = lerp(ax, teeX, t);
      st.y = lerp(ay, teeY, t) - Math.sin(Math.PI * t) * Math.max(90, H * .16);
      st.s = lerp(sBall, 1, t);
    } else if (p < .56) {
      // Ruhe auf dem Tee, kurzes Zittern vor dem Schlag
      const w = seg(p, .5, .56);
      st.x = teeX + Math.sin(w * 40) * (1 - w) * w * 6; st.y = teeY; st.s = 1;
    } else {
      // Abschlag: hoher Bogen in die Landschaft, mit Tracer
      const flight = t => {
        const e = 1 - Math.pow(1 - t, 1.7);
        return {
          x: qb(teeX, W * .44, W * .2, e),
          y: qb(teeY, -H * .32, H * .63, e),
          s: lerp(1, .1, Math.pow(e, .8)),
        };
      };
      const t = seg(p, .56, .9);
      const f = flight(t);
      st.x = f.x; st.y = f.y; st.s = f.s;
      st.o = 1 - seg(p, .86, .92);
      const n = Math.max(2, Math.round(t * 60));
      const pts = [];
      for (let i = 0; i <= n; i++) { const q = flight(t * i / n); pts.push(q.x.toFixed(1) + ',' + q.y.toFixed(1)); }
      st.trace = { pts: pts.join(' '), o: 1 - seg(p, .9, 1) };
    }
    // Fokusrahmen folgt dem Ball
    if (op.focus && op.hud) {
      const hr = op.hud.getBoundingClientRect();
      op.focus.style.left = (st.x - hr.left) + 'px';
      op.focus.style.top = (st.y - hr.top) + 'px';
    }
    return st;
  }

  /* ---------- Szene 2: Putt auf Loch 18 ---------- */
  const finale = document.querySelector('[data-scene="finale"]');
  const fin = finale && { hole: finale.querySelector('.finale__hole'), pin: finale.querySelector('.finale__pin') };

  function finaleState(p) {
    const st = { x: 0, y: 0, s: 1, o: 0, clip: null, trace: null };
    const H = fin.pin.getBoundingClientRect().height, W = vw;
    const h = center(fin.hole);
    const sink = seg(p, .62, .7);
    finale.style.setProperty('--fp', p.toFixed(3));
    finale.style.setProperty('--sunk', eo(seg(p, .68, .8)).toFixed(3));
    finale.style.setProperty('--ring', seg(p, .67, .82).toFixed(3));
    if (p < .06 || p > .7) return st;
    const sEnd = clamp(h.r.width / (R * 2) * .78, .4, 1);
    const tx = h.x, ty = h.y - R * sEnd * .55;
    if (p < .58) {
      // Putt: rollt von links aufs Loch zu und wird langsamer
      const t = eo(seg(p, .08, .58));
      st.x = qb(-R * 3, W * .3, tx, t);
      st.y = qb(H * .9, H * .98, ty, t);
      st.s = lerp(1.15, sEnd, t);
      st.o = seg(p, .06, .1);
    } else if (p < .62) {
      // an der Lochkante
      const t = seg(p, .58, .62);
      st.x = tx + Math.sin(t * Math.PI * 3) * (1 - t) * R * sEnd * .35; st.y = ty; st.s = sEnd; st.o = 1;
    } else {
      // fällt ins Loch
      st.x = tx; st.y = ty + ei(sink) * R * sEnd * 1.6; st.s = sEnd * (1 - sink * .25); st.o = 1 - seg(p, .67, .7);
      st.clip = h.y;
    }
    return st;
  }

  /* ---------- Ankerpunkte im Inhalt ---------- */
  const docY = el => el.getBoundingClientRect().top + scrollY;

  function layout() {
    vh = innerHeight; vw = innerWidth;
    R = ball.offsetWidth / 2 || 30;
    keys = [];
    if (opener) keys.push({ kind: 'scene', a: docY(opener), b: docY(opener) + opener.offsetHeight - vh, fn: openerState });
    if (finale) keys.push({ kind: 'scene', a: docY(finale), b: docY(finale) + finale.offsetHeight - vh, fn: finaleState });
    document.querySelectorAll('[data-ball]').forEach(el => {
      keys.push({
        kind: 'pt', el, a: docY(el) - vh * .55,
        hide: el.dataset.ball === 'hide',
        scale: parseFloat(el.dataset.ballScale || '1'),
        size: parseFloat(el.dataset.ballSize || '0'),
        arc: el.dataset.ballArc !== undefined ? parseFloat(el.dataset.ballArc) : null,
      });
    });
    keys.sort((x, y) => x.a - y.a);
    // Punkte auf gleicher Höhe (Ablauf-Linie) bekommen eigene Scrollstrecken
    let last = -Infinity;
    keys.forEach(k => {
      if (k.kind === 'pt') { if (k.a < last + vh * .12) k.a = last + vh * .12; last = k.a; k.b = k.a; }
      else last = k.b;
    });
  }

  const ptPos = k => {
    const c = center(k.el);
    const s = k.size ? k.size / (R * 2) : k.scale;
    return { x: c.x, y: c.y, s };
  };

  function hopState(k1, k2, y) {
    const st = { x: 0, y: 0, s: 1, o: 0, clip: null, trace: null };
    // Der Ball bleibt in seiner Lochmarke liegen und springt erst, wenn das nächste Loch ins Bild kommt.
    const span = Math.min(Math.max(1, k2.a - k1.b), vh * .75);
    const t = clamp((y - (k2.a - span)) / span);
    const vis1 = k1.kind === 'pt' && !k1.hide;
    const vis2 = k2.kind === 'pt' && !k2.hide;
    if (!vis1 && !vis2) return st;
    if (vis1 && !vis2) { // bleibt liegen und blendet aus
      const a = ptPos(k1); Object.assign(st, a); st.o = 1; return st;
    }
    if (!vis1 && vis2) { // fällt von oben ins Bild
      const b = ptPos(k2); const u = seg(t, .55, 1);
      st.x = b.x; st.y = lerp(-R * 3, b.y, ei(u)); st.s = b.s; st.o = u > 0 ? 1 : 0;
      if (u >= 1) st.y = b.y;
      return st;
    }
    const a = ptPos(k1), b = ptPos(k2), e = eio(t);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const arc = k2.arc !== null ? k2.arc : Math.min(vh * .22, 60 + dist * .35);
    st.x = lerp(a.x, b.x, e);
    st.y = lerp(a.y, b.y, e) - Math.sin(Math.PI * e) * arc;
    st.s = lerp(a.s, b.s, e); st.o = 1;
    return st;
  }

  /* ---------- Zeichnen ---------- */
  let lastKey = '';
  function frame() {
    const y = scrollY;
    let st = null;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k.kind === 'scene' && y >= k.a && y <= k.b) { st = k.fn(clamp((y - k.a) / (k.b - k.a))); break; }
    }
    if (!st) {
      // Szenen außerhalb ihres Bereichs auf Anfang/Ende setzen
      keys.forEach(k => { if (k.kind === 'scene') k.fn(y < k.a ? 0 : 1); });
      let i = 0;
      while (i < keys.length - 1 && keys[i + 1].a <= y) i++;
      const k1 = keys[i], k2 = keys[i + 1];
      if (k1 && k2 && y >= k1.a) st = hopState(k1, k2, y);
      else if (k1 && !k2 && k1.kind === 'pt' && y >= k1.a) { st = ptPos(k1); st.o = 1; }
      else if (k1 && y < k1.a) st = { o: 0 };
      else st = { o: 0 };
    }
    const o = st.o === undefined ? 1 : st.o;
    if (o <= 0.001) {
      if (lastKey !== 'off') { ball.style.opacity = '0'; lastKey = 'off'; }
    } else {
      const s = st.s || 1;
      const rot = ((st.x + st.y * .35) / (R * s)) * 57.2958;
      ball.style.opacity = o.toFixed(3);
      ball.style.transform = `translate3d(${(st.x - R).toFixed(1)}px, ${(st.y - R).toFixed(1)}px, 0) scale(${s.toFixed(3)})`;
      spin.setAttribute('transform', `rotate(${(rot % 360).toFixed(1)})`);
      if (st.clip !== null && st.clip !== undefined) {
        const cut = Math.max(0, (st.y + R * s) - st.clip) / s;
        ball.style.clipPath = `inset(-20px -20px ${cut.toFixed(1)}px -20px)`;
      } else if (ball.style.clipPath) ball.style.clipPath = '';
      lastKey = 'on';
    }
    if (st.trace) { tracer.setAttribute('points', st.trace.pts); tracer.style.opacity = st.trace.o; }
    else if (tracer.getAttribute('points')) tracer.setAttribute('points', '');
    requestAnimationFrame(frame);
  }

  const relayout = () => { layout(); };
  addEventListener('resize', relayout);
  addEventListener('f18:fit', () => setTimeout(relayout, 50));
  addEventListener('load', relayout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
  layout();
  // Inhalte bewegen sich durch Einblend-Animationen noch etwas; kurz danach neu messen
  setTimeout(relayout, 1500);
  requestAnimationFrame(frame);
})();
