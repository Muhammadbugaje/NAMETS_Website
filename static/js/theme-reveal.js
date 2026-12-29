/**
 * NAMETS element-aware theme wave (server-rendered pages + Exco).
 * Mirrors frontend/app/src/lib/themeReveal.ts: every visible element flips
 * its own colours in a wavy order from the clicked toggle; no full-screen
 * overlay floods the page. A thin wavy glow ring traces the wave front.
 */
(function () {
  'use strict';
  var revealing = false;
  var SKIP = { SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, NOSCRIPT: 1, TEMPLATE: 1, HEAD: 1, TITLE: 1, BR: 1, WBR: 1 };

  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function run(options) {
    options = options || {};
    var event = options.event || null;
    var element = options.element || null;
    var to = options.to === 'dark' ? 'dark' : 'light';
    var apply = typeof options.apply === 'function' ? options.apply : function () {};

    var root = document.documentElement;
    if (prefersReducedMotion() || root.getAttribute('data-motion') === 'off' || root.getAttribute('data-motion') === 'reduced') {
      apply();
      return;
    }
    if (revealing) return;

    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var rect = element && element.getBoundingClientRect ? element.getBoundingClientRect() : null;
    var hasPoint = event && typeof event.clientX === 'number' && typeof event.clientY === 'number'
      && (event.clientX || event.clientY);
    var x = hasPoint ? event.clientX : (rect ? rect.left + rect.width / 2 : vw - 44);
    var y = hasPoint ? event.clientY : (rect ? rect.top + rect.height / 2 : 44);
    x = Math.max(0, Math.min(vw, x));
    y = Math.max(0, Math.min(vh, y));

    var SPREAD = 0.9;    // seconds for the wave to reach the farthest element
    var DURATION = 420;  // ms per-element colour fade
    var touched = [];
    var entries = [];
    var maxTravel = 1;

    var nodes = document.body.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (SKIP[el.tagName]) continue;
      if (el.closest && el.closest('.nm-theme-front, .theme-reveal, .nm-brand-loader, .nm-loader')) continue;
      if (el.ownerSVGElement) continue;
      if (el.classList && el.classList.contains('is-theme-flipping')) continue;
      var r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      if (r.bottom < -80 || r.top > vh + 80 || r.right < -80 || r.left > vw + 80) continue;

      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = cx - x;
      var dy = cy - y;
      var dist = Math.hypot(dx * 1.08, dy);
      var angle = Math.atan2(dy, dx);
      var wobble = Math.sin(angle * 3 + dist / 96) * 26 + Math.sin(angle * 5 - dist / 54) * 10;
      var travel = Math.max(0, dist + wobble);
      entries.push({ el: el, travel: travel });
      if (travel > maxTravel) maxTravel = travel;
    }

    root.classList.add('nm-theme-wave');
    root.style.setProperty('--nm-wave-dur', DURATION + 'ms');
    for (var j = 0; j < entries.length; j++) {
      var e = entries[j];
      var delay = (e.travel / maxTravel) * SPREAD;
      e.el.style.setProperty('--nm-wave-delay', delay.toFixed(3) + 's');
      touched.push(e.el);
    }

    var radius = Math.ceil(Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) + 36);
    var front = document.createElement('div');
    front.className = 'nm-theme-front nm-theme-front--to-' + to;
    front.setAttribute('aria-hidden', 'true');
    front.style.left = x + 'px';
    front.style.top = y + 'px';
    front.style.width = (radius * 2) + 'px';
    front.style.height = (radius * 2) + 'px';
    front.style.setProperty('--nm-front-dur', Math.round(SPREAD * 1000 + 260) + 'ms');
    front.innerHTML = '<span class="nm-theme-front-ring nm-theme-front-ring--a"></span>'
      + '<span class="nm-theme-front-ring nm-theme-front-ring--b"></span>';

    revealing = true;
    if (element && element.classList) element.classList.add('is-theme-flipping');
    document.body.appendChild(front);

    var applied = false;
    function applyOnce() {
      if (applied) return;
      applied = true;
      try { apply(); } catch (err) { /* never stall the reveal */ }
    }
    var raf = window.requestAnimationFrame || function (cb) { return window.setTimeout(function () { cb(0); }, 16); };
    raf(function () { raf(applyOnce); });
    var swapTimer = window.setTimeout(applyOnce, 80);

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      applyOnce();
      window.clearTimeout(swapTimer);
      root.classList.remove('nm-theme-wave');
      root.style.removeProperty('--nm-wave-dur');
      for (var k = 0; k < touched.length; k++) {
        touched[k].style.removeProperty('--nm-wave-delay');
      }
      if (front.parentNode) front.parentNode.removeChild(front);
      if (element && element.classList) element.classList.remove('is-theme-flipping');
      revealing = false;
    }
    window.setTimeout(finish, Math.round(SPREAD * 1000 + DURATION + 160));
  }

  window.NAMETSThemeReveal = { run: run };
})();
