
  // ============================================================
  // INSTANT NAVIGATION (PJAX + prefetch) & THEME TOGGLE
  // The shell (sidebar/topbar) never reloads: content swaps in place,
  // sidebar links prefetch on hover, and a slim progress bar shows
  // movement. Pages that don't render .dash-content (or any failure)
  // fall back to a normal full navigation.
  // ============================================================
  (function () {
    // Pages that set no top bar title of their own take it from their heading.
    function barTitle(page) {
      var own = page.querySelector('.dash-topbar-title strong');
      if (own && own.textContent.trim()) return own.textContent.trim();
      var h = page.querySelector('.dash-content h1');
      var t = h ? h.textContent.replace(/[^\p{L}\p{N}\p{P}\s]/gu, '').replace(/\s+/g, ' ').trim() : '';
      return t && t.length < 40 && !/^(assalamu|salam|welcome)/i.test(t) ? t : 'Dashboard';
    }
    var bar = document.querySelector('.dash-topbar-title strong');
    if (bar) bar.textContent = barTitle(document);
    // ---- theme toggle (shares namets:theme with the member portal) ----
    var themeBtn = document.getElementById('dashThemeToggle');
    function paintThemeIcon() {
      if (!themeBtn) return;
      var dark = document.documentElement.dataset.theme === 'dark';
      themeBtn.innerHTML = '<i class="fas fa-' + (dark ? 'sun' : 'moon') + '"></i>';
      themeBtn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
    paintThemeIcon();
    if (themeBtn) {
      themeBtn.addEventListener('click', function (ev) {
        var dark = document.documentElement.dataset.theme === 'dark';
        var next = dark ? 'light' : 'dark';
        var ui = {};
        try { ui = JSON.parse(localStorage.getItem('namets.ui') || '{}') || {}; } catch (e) {}
        ui.theme = next;
        var apply = function () {
          if (window.XW && XW.rememberUiPrefs) { XW.rememberUiPrefs(ui); }
          else { document.documentElement.dataset.theme = next; }
          try {
            localStorage.setItem('namets:theme', next);
            var prefs = {};
            try { prefs = JSON.parse(localStorage.getItem('noor.prefs') || '{}'); } catch (e) {}
            prefs.theme = next;
            localStorage.setItem('noor.prefs', JSON.stringify(prefs));
          } catch (e) {}
          if (window.XW && XW.api) {
            XW.api('/settings', { method: 'POST', body: { ui: ui } }).catch(function () {});
          }
          paintThemeIcon();
        };
        if (window.NAMETSThemeReveal && window.NAMETSThemeReveal.run) {
          window.NAMETSThemeReveal.run({ event: ev, element: themeBtn, to: next, apply: apply });
        } else { apply(); }
      });
    }

    var content = document.querySelector('.dash-content');
    if (!content) return;
    var progress = document.getElementById('dashProgress');
    var cache = new Map();
    var CACHE_MAX = 8;
    var CACHE_TTL = 15000;
    var currentPath = location.pathname + location.search;
    var loadSeq = 0;
    var loadController = null;
    var DYNAMIC_PREFIXES = [
      '/dashboard/messages', '/dashboard/tasks', '/dashboard/memos',
      '/dashboard/islam-studio', '/dashboard/certificate-studio',
      '/dashboard/notifications', '/dashboard/settings',
      '/dashboard/cbt-studio', '/dashboard/datahub'
    ];

    function isDynamicPath(path) {
      var clean = String(path || '').split('?')[0].split('#')[0];
      if (String(path || '').indexOf('?') !== -1) return true;
      for (var i = 0; i < DYNAMIC_PREFIXES.length; i++) {
        if (clean === DYNAMIC_PREFIXES[i] || clean.indexOf(DYNAMIC_PREFIXES[i] + '/') === 0) return true;
      }
      return false;
    }
    function clearCache(prefix) {
      if (!prefix) { cache.clear(); return; }
      Array.from(cache.keys()).forEach(function (key) {
        if (key.indexOf(prefix) === 0) cache.delete(key);
      });
    }
    document.addEventListener('namets:invalidate', function (e) {
      var prefix = e && e.detail && e.detail.prefix ? e.detail.prefix : '';
      clearCache(prefix);
    });
    window.addEventListener('pageshow', function () { clearCache(''); });

    function setProgress(pct) {
      if (!progress) return;
      if (pct > 0) { progress.style.opacity = '1'; progress.style.width = pct + '%'; }
      else { progress.style.opacity = '0'; setTimeout(function () { progress.style.width = '0%'; }, 260); }
    }
    function scrollKey(path) { return 'namets-dash-page-scroll:' + path; }
    function saveScroll() {
      try { sessionStorage.setItem(scrollKey(currentPath), String(window.scrollY)); } catch (e) {}
    }
    function closeMobile() {
      var sb = document.getElementById('dashSidebar');
      var ov = document.getElementById('dashSidebarOverlay');
      var tg = document.getElementById('dashToggle');
      if (sb) sb.classList.remove('open');
      if (ov) ov.classList.remove('show');
      if (tg) tg.setAttribute('aria-expanded', 'false');
    }
    function isBaseScript(script) {
      if (script.src && (script.src.indexOf('chart.js') !== -1 ||
          script.src.indexOf('chart.umd') !== -1 ||
          script.src.indexOf('exco-core') !== -1 ||
          script.src.indexOf('exco-search') !== -1 ||
          script.src.indexOf('exco-workspace') !== -1 ||
          script.src.indexOf('dashboard-shell') !== -1 ||
          script.src.indexOf('exco-actions') !== -1 ||
          script.src.indexOf('dashboard-pjax') !== -1)) return true;
      var t = script.textContent || '';
      return t.indexOf('updateNotificationBadge') !== -1 ||
             t.indexOf('namets-dash-sidebar-scroll') !== -1 ||
             t.indexOf('INSTANT NAVIGATION') !== -1;
    }
    function runScripts(scope) {
      scope.querySelectorAll('script').forEach(function (old) {
        if (isBaseScript(old)) return;
        var s = document.createElement('script');
        if (old.src) { s.src = old.src; s.async = false; } else { s.textContent = old.textContent; }
        document.body.appendChild(s);
        if (!old.src) s.remove();
        else s.addEventListener('load', function () { s.remove(); });
      });
    }
    function fetchPage(path, opts) {
      opts = opts || {};
      var dynamic = isDynamicPath(path);
      if (!dynamic && !opts.fresh && cache.has(path)) {
        var entry = cache.get(path);
        if (Date.now() - entry.at < CACHE_TTL) return entry.promise;
        cache.delete(path);
      }
      var headers = { 'X-Requested-With': 'XMLHttpRequest' };
      if (dynamic || opts.fresh) { headers['Cache-Control'] = 'no-cache'; headers['Pragma'] = 'no-cache'; }
      var promise = fetch(path, {
        headers: headers, credentials: 'same-origin', cache: 'no-store'
      }).then(function (r) {
        if (r.redirected && /\/(login|accounts\/login)/.test(r.url || '')) {
          var authErr = new Error('Your session has expired. Please sign in again.');
          authErr.status = 401; authErr.authRedirect = true;
          throw authErr;
        }
        if (!r.ok) {
          var err = new Error(r.status === 403
            ? 'You do not have permission to open that page.'
            : (r.status === 404 ? 'That page could not be found.' : 'That page could not be loaded right now.'));
          err.status = r.status;
          throw err;
        }
        return r.text();
      }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        if (!doc.querySelector('.dash-content')) {
          var shellErr = new Error('That page returned an unexpected response.');
          shellErr.noShell = true;
          throw shellErr;
        }
        return html;
      });
      if (!dynamic && !opts.fresh) {
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value);
        cache.set(path, { at: Date.now(), promise: promise });
        promise.catch(function () { cache.delete(path); });
      }
      return promise;
    }
    async function loadPage(path, push, restoreScroll) {
      var seq = ++loadSeq;
      if (loadController) { try { loadController.abort(); } catch (e) {} }
      loadController = (typeof AbortController !== 'undefined') ? new AbortController() : null;
      saveScroll();
      setProgress(35);
      try {
        var html = await fetchPage(path, { fresh: true });
        if (seq !== loadSeq) return;
        setProgress(75);
        var doc = new DOMParser().parseFromString(html, 'text/html');
        var next = doc.querySelector('.dash-content');
        if (!next) throw new Error('That page returned an unexpected response.');
        var nextFlash = doc.querySelector('[data-namets-flash-layer]');
        var oldFlash = document.querySelector('[data-namets-flash-layer]');
        var hasNewFlash = !!(nextFlash && nextFlash.querySelector('[data-namets-flash-toast], [data-namets-flash-modal]'));
        if (hasNewFlash && oldFlash) {
          oldFlash.replaceWith(nextFlash);
          if (window.NametsFlash) window.NametsFlash.init(nextFlash);
        } else if (hasNewFlash) {
          content.before(nextFlash);
          if (window.NametsFlash) window.NametsFlash.init(nextFlash);
        } else if (oldFlash) {
          // Drop stale toasts from the previous page when the next page has none.
          oldFlash.querySelectorAll('[data-namets-flash-toast], .namets-inline-alerts').forEach(function (el) { el.remove(); });
        }
        content.innerHTML = next.innerHTML;
        try {
          content.classList.remove('dash-content-enter');
          void content.offsetWidth;
          content.classList.add('dash-content-enter');
        } catch (e) {}
        if (doc.title) document.title = doc.title;
        var nextTitle = doc.querySelector('.dash-topbar-title strong');
        var curTitle = document.querySelector('.dash-topbar-title strong');
        if (nextTitle && curTitle) curTitle.textContent = barTitle(doc);
        var tok = document.querySelector('meta[name="csrf-token"]');
        if (tok) content.querySelectorAll('input[name="csrfmiddlewaretoken"]').forEach(function (i) { i.value = tok.content; });
        // Update URL + currentPath before page init so scripts read the new
        // location and syncNav() inside initPage marks the right sidebar link.
        currentPath = path;
        if (push) history.pushState({ path: path }, '', path);
        runScripts(doc.body);
        if (window.XW && typeof window.XW.syncNav === 'function') window.XW.syncNav(path);
        else {
          document.querySelectorAll('.sidebar-nav a').forEach(function (a) {
            try { a.classList.toggle('active', new URL(a.href).pathname === new URL(path, location.href).pathname); } catch (e) {}
          });
        }
        // Dispatch on document (with bubbling) so listeners on both document and window run.
        try { document.dispatchEvent(new CustomEvent('namets:content', { detail: { path: path }, bubbles: true })); } catch (e) {}
        if (restoreScroll) {
          var saved = 0;
          try { saved = parseInt(sessionStorage.getItem(scrollKey(path)) || '0', 10) || 0; } catch (e) {}
          window.scrollTo(0, saved);
        } else {
          window.scrollTo(0, 0);
        }
        closeMobile();
        setProgress(100);
        setTimeout(function () { setProgress(0); }, 320);
      } catch (e) {
        if (seq !== loadSeq) return;
        if (e && e.name === 'AbortError') return;
        setProgress(0);
        if (e && e.authRedirect) {
          location.href = path;
          return;
        }
        if (e && e.noShell) {
          location.href = path;
          return;
        }
        if (window.XW && typeof window.XW.errorModal === 'function') {
          window.XW.errorModal({
            status: (e && e.status) || 0,
            message: (e && e.message) || 'That page could not be loaded.'
          }, { title: 'Page could not load', autoDismiss: 6000 });
        } else {
          location.href = path;
        }
      }
    }
    function portalPath(a) {
      var url;
      try { url = new URL(a.href, location.href); } catch (e) { return null; }
      if (url.origin !== location.origin) return null;
      if (url.pathname !== '/dashboard/' && url.pathname.indexOf('/dashboard/') !== 0) return null;
      if (a.target && a.target !== '_self') return null;
      if (a.hasAttribute('download')) return null;
      if (a.hasAttribute('data-no-pjax')) return null;
      return url.pathname + url.search;
    }
    document.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      var a = e.target.closest('a[href]');
      if (!a) return;
      var path = portalPath(a);
      if (!path || path === currentPath) return;
      // Let page-level handlers (e.g. memo cards opening blank tabs) opt out
      if (a.getAttribute('target') === '_blank') return;
      e.preventDefault();
      loadPage(path, true, false);
    });
    window.addEventListener('popstate', function () {
      var path = location.pathname + location.search;
      if (path !== currentPath) loadPage(path, false, true);
    });
  })();
