/**
 * NAMETS liquid-glass circular theme reveal (server-rendered pages + Exco).
 * Expands a frosted, wave-rippled disc from the clicked toggle, swaps the
 * theme while it covers the page, then lets the new theme settle underneath.
 */
(function () {
  'use strict';
  var revealing = false;

  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function run(options) {
    options = options || {};
    var event = options.event || null;
    var element = options.element || null;
    var to = options.to === 'dark' ? 'dark' : 'light';
    var apply = typeof options.apply === 'function' ? options.apply : function () {};

    if (prefersReducedMotion() || document.documentElement.getAttribute('data-motion') === 'off') {
      apply();
      return;
    }
    if (revealing) return;

    var rect = element && element.getBoundingClientRect ? element.getBoundingClientRect() : null;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var hasPoint = event && typeof event.clientX === 'number' && typeof event.clientY === 'number'
      && (event.clientX || event.clientY);
    var x = hasPoint ? event.clientX : (rect ? rect.left + rect.width / 2 : vw - 44);
    var y = hasPoint ? event.clientY : (rect ? rect.top + rect.height / 2 : 44);
    x = Math.max(0, Math.min(vw, x));
    y = Math.max(0, Math.min(vh, y));
    var radius = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 28);

    var overlay = document.createElement('div');
    overlay.className = 'theme-reveal theme-reveal--to-' + to;
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.setProperty('--tx', x + 'px');
    overlay.style.setProperty('--ty', y + 'px');
    overlay.style.setProperty('--tr', radius + 'px');
    overlay.innerHTML = '<span class="theme-reveal-glass"></span>'
      + '<span class="theme-reveal-wave theme-reveal-wave--a"></span>'
      + '<span class="theme-reveal-wave theme-reveal-wave--b"></span>'
      + '<span class="theme-reveal-wave theme-reveal-wave--c"></span>';

    revealing = true;
    if (element && element.classList) element.classList.add('is-theme-flipping');
    document.body.appendChild(overlay);

    var applied = false;
    function applyOnce() {
      if (applied) return;
      applied = true;
      try { apply(); } catch (e) { /* theme swap must never leave the overlay stuck */ }
    }
    function finish() {
      applyOnce();
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (element && element.classList) element.classList.remove('is-theme-flipping');
      revealing = false;
    }
    var swapTimer = window.setTimeout(applyOnce, 260);
    var fallbackTimer = window.setTimeout(function () {
      window.clearTimeout(swapTimer);
      finish();
    }, 1100);

    if (typeof overlay.animate !== 'function') {
      window.setTimeout(function () {
        window.clearTimeout(swapTimer);
        window.clearTimeout(fallbackTimer);
        finish();
      }, 30);
      return;
    }

    var anim = overlay.animate([
      { clipPath: 'circle(0px at ' + x + 'px ' + y + 'px)', opacity: 1 },
      { clipPath: 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)', opacity: 1 }
    ], {
      duration: 860,
      easing: 'cubic-bezier(.22,.78,.22,1)',
      fill: 'forwards'
    });

    var done = function () {
      window.clearTimeout(swapTimer);
      window.clearTimeout(fallbackTimer);
      finish();
    };
    if (anim && anim.finished && anim.finished.then) anim.finished.then(done, done);
    else window.setTimeout(done, 880);
  }

  window.NAMETSThemeReveal = { run: run };
})();
