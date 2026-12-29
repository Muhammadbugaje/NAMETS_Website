/**
 * NAMETS micro-interactions for server-rendered pages + Exco workspace.
 * Liquid ripples on buttons/nav/menu items and automatic busy dots +
 * shimmer on classic form submits. Progressive enhancement only.
 */
(function () {
  'use strict';
  if (window.__nametsMicroInit) return;
  window.__nametsMicroInit = true;

  var RIPPLE_SEL = [
    '.btn', '.btn-primary', '.btn-secondary', '.namets-btn', '.dj-theme-btn',
    '.topbar-link', '.topbar-pop-link', '.topbar-cta', '.nav-link', '.dropdown-item',
    '.drawer-nav a', '.sidebar a', '.dash-nav a', '.ps-side-link', '.ps-pill',
    '.ss-tab', '.ss-save-btn', '.ss-save-btn-bottom', '.ss-cancel-btn',
    '.xw-btn', '.xw-tab', '.exco-tab', '.exco-btn', '.exco-icon-btn',
    '.namets-btn-primary', '.namets-btn-secondary', '.linklike', '.menu-btn',
    '.drawer-close', '.hero-btn', '.hero-static-btn', '.icon-btn',
    'button[type="submit"]', 'button[type="button"]'
  ].join(',');

  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function spawnRipple(target, cx, cy) {
    var rect = target.getBoundingClientRect();
    var size = Math.max(rect.width, rect.height) * 1.75;
    var ripple = document.createElement('span');
    ripple.className = 'mi-ripple';
    ripple.setAttribute('aria-hidden', 'true');
    ripple.style.width = size + 'px';
    ripple.style.height = size + 'px';
    ripple.style.left = (cx - rect.left) + 'px';
    ripple.style.top = (cy - rect.top) + 'px';
    target.classList.add('mi-ripple-host');
    target.appendChild(ripple);
    var remove = function () { if (ripple.parentNode) ripple.parentNode.removeChild(ripple); };
    if (typeof ripple.animate === 'function') {
      try {
        var anim = ripple.animate([
          { transform: 'translate(-50%, -50%) scale(0)', opacity: 0.42 },
          { transform: 'translate(-50%, -50%) scale(.55)', opacity: 0.26, offset: 0.45 },
          { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 }
        ], { duration: 680, easing: 'cubic-bezier(.22,.8,.22,1)' });
        if (anim && anim.finished && anim.finished.then) anim.finished.then(remove, remove);
        else window.setTimeout(remove, 720);
      } catch (e) { window.setTimeout(remove, 720); }
      window.setTimeout(remove, 1050);
    } else {
      window.setTimeout(remove, 20);
    }
  }

  document.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (reducedMotion()) return;
    var t = e.target;
    if (!t || !t.closest) return;
    var target = t.closest(RIPPLE_SEL);
    if (!target || target.disabled || target.getAttribute('aria-disabled') === 'true') return;
    if (target.closest('[data-no-ripple]')) return;
    if (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA') return;
    spawnRipple(target, e.clientX, e.clientY);
  }, { passive: true });

  function bindAutoLoading(btn) {
    if (!btn || btn.classList.contains('mi-auto-loading') || btn.classList.contains('mi-action-btn')) return;
    if (btn.hasAttribute('data-mi-static')) return;
    btn.classList.add('mi-auto-loading');
    var fx = document.createElement('span');
    fx.className = 'mi-auto-fx';
    fx.setAttribute('aria-hidden', 'true');
    fx.innerHTML = '<i></i><i></i><i></i>';
    btn.appendChild(fx);
    var cleaned = false;
    var timer = window.setTimeout(function () { done(false); }, 12000);
    function done(flash) {
      if (cleaned) return;
      cleaned = true;
      btn.classList.remove('mi-auto-loading');
      if (fx.parentNode) fx.parentNode.removeChild(fx);
      if (flash) {
        btn.classList.add('mi-auto-done');
        window.setTimeout(function () { btn.classList.remove('mi-auto-done'); }, 900);
      }
    }
    if (typeof MutationObserver !== 'undefined') {
      var mo = new MutationObserver(function () {
        if (!btn.disabled && btn.getAttribute('aria-disabled') !== 'true') {
          mo.disconnect();
          window.clearTimeout(timer);
          window.setTimeout(function () { done(false); }, 120);
        }
      });
      mo.observe(btn, { attributes: true, attributeFilter: ['disabled', 'aria-disabled'] });
    }
  }

  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    if (form.hasAttribute('data-mi-static')) return;
    var ev = e;
    var submitter = e.submitter;
    window.setTimeout(function () {
      if (ev.defaultPrevented) return;
      var btn = (submitter && submitter.tagName === 'BUTTON') ? submitter : form.querySelector('button[type="submit"]');
      if (btn && btn.tagName === 'BUTTON') bindAutoLoading(btn);
    }, 0);
  }, true);

  /* Search focus feedback */
  document.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'INPUT') return;
    if (el.type === 'search' || el.getAttribute('role') === 'searchbox') {
      var wrap = el.closest('.search-box, .search-wrap, form');
      if (wrap) wrap.classList.add('mi-searching');
    }
  });
  document.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el || el.tagName !== 'INPUT') return;
    if (el.type === 'search' || el.getAttribute('role') === 'searchbox') {
      var wrap = el.closest('.search-box, .search-wrap, form');
      if (wrap) wrap.classList.remove('mi-searching');
    }
  });
})();
