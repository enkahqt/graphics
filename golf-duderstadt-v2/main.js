(function () {
  var s = window.GCRR_STATUS;
  var $ = function (id) { return document.getElementById(id); };
  var put = function (id, fn) { var el = $(id); if (el) { fn(el); } };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Tagesdaten ---------- */
  if (s) {
    var isHole = function (b) { return b.name.indexOf("Loch") === 0; };
    var holes = s.bereiche.filter(isHole);
    var rest = s.bereiche.filter(function (b) { return !isHole(b); });
    var short = function (n) { return n.replace(/\s–\s/g, "–"); };

    put("holes", function (el) { el.innerHTML = holes.map(function (b) {
      return '<div class="hole hole--' + b.state + '"><span class="hole__name">' + short(b.name) +
        '</span><span class="pill pill--' + b.state + '"><i class="dot dot--' + b.state + '"></i>' + b.label + "</span></div>";
    }).join(""); });

    put("status-list", function (el) { el.innerHTML = rest.map(function (b) {
      return '<li><span>' + b.name + '</span><span class="pill pill--' + b.state + '"><i class="dot dot--' + b.state + '"></i>' + b.label + "</span></li>";
    }).join(""); });

    put("status-stamp", function (el) { el.textContent = "Stand: " + s.stand; });
    put("status-note", function (el) { el.textContent = s.hinweis; });

    var weatherHtml = s.wetter.map(function (w) {
      return "<div><span>" + w.tag + "</span><strong>" + w.temp + "</strong><small>" + w.text + "</small></div>";
    }).join("");
    put("weather", function (el) { el.innerHTML = weatherHtml; });

    put("season-note", function (el) { if (s.winterGreenfee) { el.textContent = s.winterGreenfee; } else { el.hidden = true; } });

    // Kurzfassung für Navigation und Hero
    var open = holes.filter(function (b) { return b.state === "open"; });
    var allOpen = open.length === holes.length;
    var state = allOpen ? "open" : open.length ? "warn" : "closed";
    $("sb-text").textContent = allOpen ? "Platz geöffnet" : open.length
      ? open.map(function (b) { return short(b.name); }).join(", ") + " geöffnet" : "Platz geschlossen";
    $("sb-dot").className = "dot dot--" + state;

    put("hero-stamp", function (el) { el.textContent = s.stand.replace(/\s\d{4}$/, ""); });
    put("hero-holes", function (el) { el.innerHTML = holes.map(function (b) {
      return '<div><span>' + short(b.name) + '</span><b class="is-' + b.state + '">' + b.label + "</b></div>";
    }).join(""); });
    var w = s.wetter[0];
    put("hero-weather", function (el) { el.innerHTML = w ? "<strong>" + w.temp + "</strong><span>" + w.text + " · " + w.tag + "</span>" : ""; });
  }

  /* ---------- Navigation ---------- */
  var bar = $("navbar"), burger = $("burger"), nav = $("nav");
  var setMenu = function (open) {
    bar.classList.toggle("is-open", open);
    document.body.classList.toggle("menu-open", open);
    burger.setAttribute("aria-expanded", open);
    burger.setAttribute("aria-label", open ? "Menü schließen" : "Menü öffnen");
  };
  burger.addEventListener("click", function () { setMenu(!bar.classList.contains("is-open")); });
  nav.addEventListener("click", function (e) { if (e.target.tagName === "A") { setMenu(false); } });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { setMenu(false); } });

  var onScroll = function () { bar.classList.toggle("is-scrolled", window.scrollY > 40); };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Greenfee-Umschalter 9 / 18 Loch ---------- */
  var segs = document.querySelectorAll(".seg button[data-holes]");
  var priced = document.querySelectorAll("[data-p9]");
  segs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var h = btn.getAttribute("data-holes");
      segs.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on);
      });
      priced.forEach(function (el) {
        el.textContent = el.getAttribute("data-p" + h);
        if (!reduce) { el.classList.remove("flip"); void el.offsetWidth; el.classList.add("flip"); }
      });
    });
  });

  /* ---------- Reiter (z. B. Loch 1–9 / 10–18) ---------- */
  var tabs = document.querySelectorAll(".seg button[data-tab]");
  tabs.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var name = btn.getAttribute("data-tab");
      tabs.forEach(function (b) { var on = b === btn; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on); });
      document.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.getAttribute("data-panel") !== name; });
    });
  });
  // Direktlink auf eine Bahn (#loch-12) öffnet den passenden Reiter
  var target = location.hash && document.querySelector(location.hash);
  var panel = target && target.closest("[data-panel]");
  if (panel && panel.hidden) {
    var tb = document.querySelector('.seg button[data-tab="' + panel.getAttribute("data-panel") + '"]');
    if (tb) { tb.click(); target.scrollIntoView(); }
  }

  /* ---------- Einblenden beim Scrollen ---------- */
  var reveals = document.querySelectorAll("[data-reveal]");
  var countUp = function (el) {
    var end = parseInt(el.getAttribute("data-count"), 10), t0 = null, dur = 1100;
    var step = function (t) {
      if (!t0) { t0 = t; }
      var p = Math.min((t - t0) / dur, 1), e = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(end * e);
      if (p < 1) { requestAnimationFrame(step); }
    };
    requestAnimationFrame(step);
  };
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) { return; }
        en.target.classList.add("is-in");
        en.target.querySelectorAll("[data-count]").forEach(countUp);
        io.unobserve(en.target);
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  }
})();
