/* F18 Cockpit – kleine Komfortfunktionen. Alles funktioniert auch ohne JavaScript. */
(function () {
  'use strict';
  // Sicherheitsabfrage bei Formularen mit data-confirm (Löschen, Wiederherstellen)
  document.addEventListener('submit', function (e) {
    var f = e.target;
    var msg = f.getAttribute && f.getAttribute('data-confirm');
    if (msg && !window.confirm(msg)) e.preventDefault();
  });

  // Platzstatus: Farbe und Standardtext beim Umschalten sofort anpassen
  document.querySelectorAll('.status-item').forEach(function (item) {
    var text = item.querySelector('[data-text]');
    var radios = item.querySelectorAll('input[type=radio]');
    var prev = item.querySelector('input[type=radio]:checked');
    radios.forEach(function (r) {
      r.addEventListener('change', function () {
        item.setAttribute('data-state', r.value);
        if (text) {
          var oldDefault = prev ? prev.getAttribute('data-default') : '';
          if (!text.value || text.value === oldDefault) text.value = r.getAttribute('data-default') || '';
          text.placeholder = r.getAttribute('data-default') || '';
        }
        prev = r;
      });
    });
  });
})();
