// Single source of truth for ŻABQUIZ version displayed in the bottom-right corner
(function () {
  var VERSION = '1.6.1';
  window.ZABQUIZ_VERSION = VERSION;

  function mountVersionBadge() {
    if (document.getElementById('app-version-badge')) return;
    var el = document.createElement('div');
    el.id = 'app-version-badge';
    el.className = 'app-version-badge';
    el.textContent = 'v' + VERSION;
    el.setAttribute('aria-label', 'Wersja gry ' + VERSION);
    document.body.appendChild(el);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountVersionBadge);
  } else {
    mountVersionBadge();
  }
})();
