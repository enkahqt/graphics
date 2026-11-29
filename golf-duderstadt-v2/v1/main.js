(function () {
  var s = window.GCRR_STATUS;
  var $ = function (id) { return document.getElementById(id); };

  if (s) {
    $("status-list").innerHTML = s.bereiche.map(function (b) {
      return '<li class="status__item status__item--' + b.state + '"><span class="status__name">' + b.name +
        '</span><span class="status__state"><i class="dot dot--' + b.state + '"></i>' + b.label + "</span></li>";
    }).join("");
    $("status-stamp").textContent = "Stand: " + s.stand;
    $("status-note").textContent = s.hinweis;
    $("weather").innerHTML = s.wetter.map(function (w) {
      return "<div><span>" + w.tag + "</span><strong>" + w.temp + "</strong><small>" + w.text + "</small></div>";
    }).join("");

    var season = $("season-note");
    if (s.winterGreenfee) { season.textContent = s.winterGreenfee; } else { season.hidden = true; }

    // Statusleiste oben: Kurzfassung nur für die Spielbahnen
    var holes = s.bereiche.filter(function (b) { return b.name.indexOf("Loch") === 0; });
    var allOpen = holes.every(function (b) { return b.state === "open"; });
    var allClosed = holes.every(function (b) { return b.state !== "open"; });
    $("sb-text").textContent = "Heute: " + holes.map(function (b) {
      return b.name.replace(/\s–\s/g, "–") + " " + b.label.toLowerCase();
    }).join(" · ");
    $("sb-dot").className = "dot dot--" + (allOpen ? "open" : allClosed ? "closed" : "warn");
  }

  // Mobiles Menü
  var burger = $("burger"), nav = $("nav");
  burger.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", open);
  });
  nav.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { nav.classList.remove("is-open"); burger.setAttribute("aria-expanded", false); }
  });
})();
