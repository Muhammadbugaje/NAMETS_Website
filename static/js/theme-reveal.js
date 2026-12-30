/**
 * NAMETS element-aware theme wave (v2) — server-rendered pages + Exco.
 * Mirrors frontend/app/src/lib/themeReveal.ts.
 *
 * Primary path uses the View Transitions API: the new-theme snapshot is
 * revealed on top through an expanding wobbly clip-path from the toggle, so
 * every element (gradients, SVG internals, pseudo-elements, shadows) flips at
 * the exact moment the wave front crosses it. The toggle is a named group
 * with its own squash/icon-morph animation, and a glowing ring group traces
 * the front. Older browsers fall back to per-element Web Animations.
 */
(function () {
  'use strict';
  var revealing = false;
  var waveSeq = 0;
  var SKIP = { SCRIPT: 1, STYLE: 1, LINK: 1, META: 1, NOSCRIPT: 1, TEMPLATE: 1, HEAD: 1, TITLE: 1, BR: 1, WBR: 1 };
  var COLOR_PROPS = [
    'color', 'background-color', 'border-top-color', 'border-right-color',
    'border-bottom-color', 'border-left-color', 'outline-color',
    'text-decoration-color', 'fill', 'stroke', 'stop-color', 'flood-color',
    'lighting-color', 'box-shadow', 'caret-color', 'accent-color'
  ];

  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function resolveOrigin(event, element, vw, vh) {
    var rect = element && element.getBoundingClientRect ? element.getBoundingClientRect() : null;
    var hasEvent = event && typeof event.clientX === 'number' && typeof event.clientY === 'number'
      && (event.clientX !== 0 || event.clientY !== 0);
    var x = vw / 2;
    var y = vh / 2;
    if (hasEvent) { x = event.clientX; y = event.clientY; }
    if (rect && rect.width > 0 && rect.height > 0) {
      if (!hasEvent) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      } else {
        x = Math.max(rect.left - 2, Math.min(rect.right + 2, x));
        y = Math.max(rect.top - 2, Math.min(rect.bottom + 2, y));
      }
    }
    return {
      x: Math.max(0, Math.min(vw, x)),
      y: Math.max(0, Math.min(vh, y))
    };
  }

  function easeWave(p) {
    p = Math.max(0, Math.min(1, p));
    return 1 - Math.pow(1 - p, 2.15);
  }

  function wavePolygon(progress, x, y, maxR, points) {
    points = points || 64;
    var p = Math.max(0, Math.min(1, progress));
    var eased = easeWave(p);
    var radius = Math.max(0.5, maxR * eased);
    var wobbleAmp = radius * (0.042 * Math.sin(Math.PI * Math.min(1, p * 1.15)) + 0.018 * (1 - p));
    var pts = [];
    for (var i = 0; i < points; i++) {
      var theta = (i / points) * Math.PI * 2;
      var wobble = (
        Math.sin(theta * 3 + p * 5.2) * 0.62
        + Math.sin(theta * 5 - p * 4.1 + 1.3) * 0.28
        + Math.sin(theta * 8 + p * 2.4) * 0.10
      ) * wobbleAmp;
      var r = Math.max(0.5, radius + wobble);
      pts.push((x + Math.cos(theta) * r).toFixed(1) + 'px ' + (y + Math.sin(theta) * r).toFixed(1) + 'px');
    }
    return 'polygon(' + pts.join(', ') + ')';
  }

  function buildStylesheet(id, x, y, maxR, ringBaseR, duration, steps) {
    steps = steps || 30;
    var frames = [];
    var ringFrames = [];
    for (var i = 0; i <= steps; i++) {
      var p = i / steps;
      var pct = (p * 100).toFixed(2) + '%';
      frames.push(pct + ' { clip-path: ' + wavePolygon(p, x, y, maxR) + '; }');
      var eased = easeWave(p);
      var scale = Math.max(0.001, (maxR * eased) / ringBaseR);
      var rot = (-10 + 26 * p).toFixed(2);
      ringFrames.push(pct + ' { transform: scale(' + scale.toFixed(4) + ') rotate(' + rot + 'deg); }');
    }
    return [
      '@keyframes nmVtWaveClip_' + id + ' {\n  ' + frames.join('\n  ') + '\n}',
      '@keyframes nmVtRingScale_' + id + ' {\n  ' + ringFrames.join('\n  ') + '\n}',
      '@keyframes nmVtRingFade_' + id + ' { 0% { opacity: 0; } 7% { opacity: .95; } 55% { opacity: .72; } 86% { opacity: .42; } 100% { opacity: 0; } }',
      '@keyframes nmVtToggleOld_' + id + ' { 0% { opacity: 1; transform: rotate(0deg) scale(1); } 30% { opacity: .55; transform: rotate(-70deg) scale(.52); } 62% { opacity: 0; transform: rotate(-110deg) scale(.3); } 100% { opacity: 0; transform: rotate(-110deg) scale(.3); } }',
      '@keyframes nmVtToggleNew_' + id + ' { 0% { opacity: 0; transform: rotate(80deg) scale(.45); } 34% { opacity: .7; transform: rotate(30deg) scale(.85); } 66% { opacity: 1; transform: rotate(-6deg) scale(1.14); filter: drop-shadow(0 0 12px rgba(200,169,81,.85)); } 84% { transform: rotate(2deg) scale(.97); filter: drop-shadow(0 0 6px rgba(200,169,81,.4)); } 100% { opacity: 1; transform: rotate(0deg) scale(1); filter: drop-shadow(0 0 0 rgba(200,169,81,0)); } }',
      '@keyframes nmVtRealRing_' + id + ' { 0%, 98% { opacity: 1; } 100% { opacity: 0; } }',
      '::view-transition-old(root), ::view-transition-new(root) { animation: none !important; mix-blend-mode: normal !important; }',
      '::view-transition-old(root) { z-index: 1; }',
      '::view-transition-new(root) { z-index: 2; animation: nmVtWaveClip_' + id + ' ' + duration + 'ms linear both !important; will-change: clip-path; }',
      '::view-transition-group(nm-theme-toggle) { z-index: 2147483002; }',
      '::view-transition-image-pair(nm-theme-toggle) { isolation: auto; }',
      '::view-transition-old(nm-theme-toggle), ::view-transition-new(nm-theme-toggle) { mix-blend-mode: normal !important; animation-duration: ' + Math.round(duration * 1.02) + 'ms !important; animation-timing-function: cubic-bezier(.34, 1.56, .64, 1) !important; animation-fill-mode: both !important; }',
      '::view-transition-old(nm-theme-toggle) { animation-name: nmVtToggleOld_' + id + ' !important; }',
      '::view-transition-new(nm-theme-toggle) { animation-name: nmVtToggleNew_' + id + ' !important; }',
      '::view-transition-group(nm-wave-ring) { z-index: 2147483001; transform-origin: ' + x + 'px ' + y + 'px; animation: nmVtRingScale_' + id + ' ' + duration + 'ms linear both !important; }',
      '::view-transition-old(nm-wave-ring), ::view-transition-new(nm-wave-ring) { animation: nmVtRingFade_' + id + ' ' + duration + 'ms linear both !important; mix-blend-mode: normal !important; }',
      '::view-transition-image-pair(nm-wave-ring) { isolation: auto; }',
      '.nm-vt-ring-a { fill: none; stroke: rgba(200, 169, 81, .9); stroke-width: 2.5; filter: drop-shadow(0 0 10px rgba(200, 169, 81, .75)) drop-shadow(0 0 26px rgba(47, 143, 107, .5)); }',
      '.nm-vt-ring-b { fill: none; stroke: rgba(255, 255, 255, .66); stroke-width: 1.4; stroke-dasharray: 16 12; stroke-linecap: round; }',
      '.nm-theme-front--to-light .nm-vt-ring-a { stroke: rgba(15, 61, 46, .42); filter: drop-shadow(0 0 8px rgba(255, 255, 255, .7)) drop-shadow(0 0 22px rgba(47, 143, 107, .35)); }',
      '.nm-theme-front--to-light .nm-vt-ring-b { stroke: rgba(169, 133, 58, .62); }',
      '.nm-theme-front--to-dark .nm-vt-ring-b { stroke: rgba(122, 220, 180, .46); }',
      '.nm-theme-front--vt { border-radius: 0 !important; transform: none !important; opacity: 0; animation: nmVtRealRing_' + id + ' ' + duration + 'ms linear both; }'
    ].join('\n');
  }

  function runViewTransition(id, origin, to, element, apply) {
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var x = origin.x;
    var y = origin.y;
    var maxR = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y)) * 1.06 + 48;
    var duration = window.innerWidth < 640 ? 820 : 940;
    var ringBaseR = Math.max(24, Math.min(vw, vh) * 0.34);

    var style = document.createElement('style');
    style.id = 'nm-theme-vt-style-' + id;
    style.textContent = buildStylesheet(id, x, y, maxR, ringBaseR, duration);
    document.head.appendChild(style);

    var ring = document.createElement('div');
    ring.className = 'nm-theme-front nm-theme-front--vt nm-theme-front--to-' + to;
    ring.setAttribute('aria-hidden', 'true');
    ring.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483000;transform:none;border-radius:0;view-transition-name:nm-wave-ring;';
    ring.innerHTML = '<svg width="' + vw + '" height="' + vh + '" viewBox="0 0 ' + vw + ' ' + vh + '" style="position:absolute;inset:0;width:' + vw + 'px;height:' + vh + 'px;overflow:visible" aria-hidden="true">'
      + '<circle class="nm-vt-ring-a" cx="' + x + '" cy="' + y + '" r="' + ringBaseR + '"/>'
      + '<circle class="nm-vt-ring-b" cx="' + x + '" cy="' + y + '" r="' + (ringBaseR - 7) + '"/>'
      + '</svg>';
    document.body.appendChild(ring);

    var toggle = element && element.style ? element : null;
    if (toggle) toggle.style.viewTransitionName = 'nm-theme-toggle';
    if (toggle && toggle.classList) toggle.classList.add('is-theme-flipping');
    document.documentElement.classList.add('nm-theme-wave');

    var cleaned = false;
    function cleanup() {
      if (cleaned) return;
      cleaned = true;
      revealing = false;
      if (toggle) {
        try { toggle.style.removeProperty('view-transition-name'); } catch (e) {}
        if (toggle.classList) toggle.classList.remove('is-theme-flipping');
      }
      document.documentElement.classList.remove('nm-theme-wave');
      if (ring.parentNode) ring.parentNode.removeChild(ring);
      if (style.parentNode) style.parentNode.removeChild(style);
    }

    revealing = true;
    var applied = false;
    function applyOnce() {
      if (applied) return;
      applied = true;
      try { apply(); } catch (err) { /* never stall the reveal */ }
      try { window.dispatchEvent(new CustomEvent('namets:theme-wave', { detail: { to: to } })); } catch (e) {}
    }
    try {
      var vt = document.startViewTransition(function () { applyOnce(); });
      vt.finished.then(cleanup).catch(cleanup);
    } catch (err) {
      applyOnce();
      cleanup();
      return;
    }
    window.setTimeout(function () {
      applyOnce();
      if (document.visibilityState === 'hidden') cleanup();
    }, duration + 900);
  }

  function snapshotStyle(cs) {
    var out = {};
    for (var i = 0; i < COLOR_PROPS.length; i++) {
      var v = cs.getPropertyValue(COLOR_PROPS[i]);
      if (v) out[COLOR_PROPS[i]] = v;
    }
    return out;
  }

  function runFallback(id, origin, to, element, apply) {
    var root = document.documentElement;
    var vw = window.innerWidth || 1;
    var vh = window.innerHeight || 1;
    var x = origin.x;
    var y = origin.y;
    var SPREAD = 860;
    var DURATION = 460;
    var maxR = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    var dur = window.innerWidth < 640 ? 820 : 940;
    var entries = [];
    var maxTravel = 1;

    function consider(el, pseudo, r) {
      if (r.width === 0 && r.height === 0) return;
      if (r.bottom < -60 || r.top > vh + 60 || r.right < -60 || r.left > vw + 60) return;
      var cs;
      try { cs = window.getComputedStyle(el, pseudo); } catch (e) { return; }
      if (pseudo && cs.content === 'none') return;
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = cx - x;
      var dy = cy - y;
      var dist = Math.hypot(dx * 1.06, dy);
      var angle = Math.atan2(dy, dx);
      var wobble = Math.sin(angle * 3 + dist / 96) * 24 + Math.sin(angle * 5 - dist / 54) * 9;
      var travel = Math.max(0, dist + wobble);
      var old = snapshotStyle(cs);
      if (!Object.keys(old).length) return;
      entries.push({ el: el, pseudo: pseudo, travel: travel, old: old });
      if (travel > maxTravel) maxTravel = travel;
    }

    var nodes = document.body.querySelectorAll('*');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (SKIP[el.tagName]) continue;
      if (el.closest && el.closest('.nm-theme-front, .theme-reveal, .nm-brand-loader, .nm-loader')) continue;
      var r = el.getBoundingClientRect();
      consider(el, null, r);
      if (r.width > 0 || r.height > 0) {
        consider(el, '::before', r);
        consider(el, '::after', r);
      }
    }

    var radius = Math.ceil(maxR + 60);
    var front = document.createElement('div');
    front.className = 'nm-theme-front nm-theme-front--to-' + to;
    front.setAttribute('aria-hidden', 'true');
    front.style.left = x + 'px';
    front.style.top = y + 'px';
    front.style.width = (radius * 2) + 'px';
    front.style.height = (radius * 2) + 'px';
    front.style.setProperty('--nm-front-dur', dur + 'ms');
    front.innerHTML = '<span class="nm-theme-front-ring nm-theme-front-ring--a"></span>'
      + '<span class="nm-theme-front-ring nm-theme-front-ring--b"></span>';

    var toggle = element && element.style ? element : null;
    revealing = true;
    root.classList.add('nm-theme-fallback');
    if (toggle && toggle.classList) toggle.classList.add('is-theme-flipping');
    document.body.appendChild(front);

    try { apply(); } catch (err) {}
    try { window.dispatchEvent(new CustomEvent('namets:theme-wave', { detail: { to: to } })); } catch (e) {}

    var animations = [];
    for (var k = 0; k < entries.length; k++) {
      var entry = entries[k];
      var delay = (entry.travel / maxTravel) * SPREAD;
      var cs;
      try { cs = window.getComputedStyle(entry.el, entry.pseudo); } catch (e2) { continue; }
      var from = {};
      var toKf = {};
      var changed = false;
      for (var prop in entry.old) {
        if (!Object.prototype.hasOwnProperty.call(entry.old, prop)) continue;
        var nv = cs.getPropertyValue(prop);
        if (!nv || nv === entry.old[prop]) continue;
        from[prop] = entry.old[prop];
        toKf[prop] = nv;
        changed = true;
      }
      if (!changed) continue;
      try {
        var opts = {
          duration: DURATION, delay: delay,
          easing: 'cubic-bezier(.22,.78,.22,1)', fill: 'backwards'
        };
        if (entry.pseudo) opts.pseudoElement = entry.pseudo;
        if (entry.el.animate) animations.push(entry.el.animate([from, toKf], opts));
      } catch (e3) {}
    }

    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      revealing = false;
      root.classList.remove('nm-theme-fallback');
      for (var a = 0; a < animations.length; a++) {
        try { animations[a].cancel(); } catch (e4) {}
      }
      if (front.parentNode) front.parentNode.removeChild(front);
      if (toggle && toggle.classList) toggle.classList.remove('is-theme-flipping');
      void id;
    }
    window.setTimeout(finish, Math.round(SPREAD + DURATION + 180));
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
    var origin = resolveOrigin(event, element, vw, vh);
    var id = String(++waveSeq);
    if (typeof document.startViewTransition === 'function') {
      runViewTransition(id, origin, to, element, apply);
    } else {
      runFallback(id, origin, to, element, apply);
    }
  }

  window.NAMETSThemeReveal = { run: run };
})();
