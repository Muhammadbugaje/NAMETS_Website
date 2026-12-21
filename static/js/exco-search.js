/* NAMETS EXCO workspace — permission-aware top bar search. */
(function () {
  'use strict';
  if (window.__xwSearchInit) return;
  var form = document.getElementById('xwTopSearch');
  if (!form) return;
  window.__xwSearchInit = true;

  var input = document.getElementById('xwSearchInput');
  var panel = document.getElementById('xwSearchPanel');
  var cancel = document.getElementById('xwSearchCancel');
  var openBtn = document.getElementById('xwSearchOpen');
  var clearBtn = document.getElementById('xwSearchClear');
  var body = document.body;
  var RECENT_KEY = 'namets.search.recent';
  var state = { results: null, query: '', loading: false, cursor: -1, controller: null, timer: null, open: false };

  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }
  function icon(raw) {
    if (window.XW && typeof window.XW.iconClass === 'function') return window.XW.iconClass(raw);
    return 'fas ' + (raw || 'fa-magnifying-glass');
  }
  function readRecent() {
    try {
      var list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(list) ? list.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(0, 5) : [];
    } catch (e) { return []; }
  }
  function remember(query) {
    var q = String(query || '').trim();
    if (q.length < 2) return;
    var list = readRecent().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
    list.unshift(q);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 5))); } catch (e) {}
  }
  function isMobile() {
    return document.documentElement.getAttribute('data-device') === 'mobile' ||
      (window.matchMedia && window.matchMedia('(max-width: 860px)').matches);
  }

  function openPanel() {
    if (!panel || state.open) return;
    state.open = true;
    panel.hidden = false;
    if (input) input.setAttribute('aria-expanded', 'true');
  }
  function closePanel() {
    if (!panel || !state.open) return;
    state.open = false;
    panel.hidden = true;
    state.cursor = -1;
    if (input) input.setAttribute('aria-expanded', 'false');
  }
  function closeMobileSearch() {
    body.classList.remove('xw-search-open');
    closePanel();
  }
  function openMobileSearch() {
    body.classList.add('xw-search-open');
    if (input) {
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
      render();
      openPanel();
    }
  }
  function emptyHint() {
    var recent = readRecent();
    var html = '';
    if (recent.length) {
      html += '<div class="xw-search-hint-label">Recent searches</div><div class="xw-search-recent">' +
        recent.map(function (q) {
          return '<button type="button" class="xw-search-chip" data-search-recent="' + esc(q) + '">' +
            '<i class="fas fa-clock-rotate-left"></i><span>' + esc(q) + '</span></button>';
        }).join('') + '</div>';
    }
    html += '<div class="xw-search-tip"><i class="fas fa-shield-halved"></i><span>Search only shows pages, tasks, memos and messages you have permission to open.</span></div>';
    panel.innerHTML = html;
  }
  function loadingHtml() {
    return '<div class="xw-search-loading"><span class="xw-search-spin"><i class="fas fa-circle-notch"></i></span>' +
      '<span>Searching your workspace…</span></div>' +
      '<div class="xw-search-sk"></div><div class="xw-search-sk short"></div>';
  }
  function renderResults(data) {
    var groups = (data && data.groups) || [];
    var total = Number((data && data.total) || 0);
    if (!groups.length || !total) {
      panel.innerHTML = '<div class="xw-search-empty"><span class="ico"><i class="fas fa-magnifying-glass"></i></span>' +
        '<strong>No matches for “' + esc(state.query) + '”</strong>' +
        '<span>Try a different word, a name, a memo reference or a task title.</span></div>';
      return;
    }
    var html = '<div class="xw-search-summary"><span>' + total + ' result' + (total === 1 ? '' : 's') +
      ' for “' + esc(state.query) + '”</span><span class="xw-search-summary-scope"><i class="fas fa-shield-halved"></i> Permission-aware</span></div>';
    groups.forEach(function (g) {
      html += '<div class="xw-search-group"><div class="xw-search-group-head">' +
        '<span class="xw-search-group-ico"><i class="' + esc(icon(g.icon)) + '"></i></span>' +
        '<span>' + esc(g.label) + '</span><small>' + (g.items || []).length + '</small></div>';
      (g.items || []).forEach(function (item) {
        html += '<a class="xw-search-item" href="' + esc(item.url || '#') + '" data-search-link>' +
          '<span class="xw-search-item-ico"><i class="' + esc(icon(item.icon)) + '"></i></span>' +
          '<span class="xw-search-item-txt"><strong>' + esc(item.title || '') + '</strong>' +
          (item.subtitle ? '<small>' + esc(item.subtitle) + '</small>' : '') + '</span>' +
          (item.meta ? '<span class="xw-search-item-meta">' + esc(item.meta) + '</span>' : '') +
          '<i class="fas fa-arrow-right xw-search-item-go"></i></a>';
      });
      html += '</div>';
    });
    html += '<div class="xw-search-foot"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>↵</kbd> to open</span><span><kbd>esc</kbd> to close</span></div>';
    panel.innerHTML = html;
  }
  function fetchSearch() {
    var q = (input && input.value || '').trim();
    state.query = q;
    if (q.length < 2) {
      if (state.controller) state.controller.abort();
      state.loading = false;
      state.results = null;
      if (panel) emptyHint();
      return;
    }
    if (state.controller) state.controller.abort();
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    state.controller = controller;
    state.loading = true;
    openPanel();
    panel.innerHTML = loadingHtml();
    var url = '/api/v1/search?q=' + encodeURIComponent(q) + '&limit=6';
    fetch(url, {
      credentials: 'same-origin',
      headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
      signal: controller ? controller.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('Search failed');
      return res.json();
    }).then(function (data) {
      if (controller && state.controller !== controller) return;
      state.loading = false;
      state.results = data;
      if ((input && input.value || '').trim() !== q) return;
      state.cursor = -1;
      renderResults(data);
    }).catch(function (err) {
      if (err && err.name === 'AbortError') return;
      state.loading = false;
      panel.innerHTML = '<div class="xw-search-empty"><span class="ico"><i class="fas fa-triangle-exclamation"></i></span>' +
        '<strong>Search is unavailable right now</strong><span>Check your connection and try again.</span></div>';
    });
  }
  function render() {
    if (!input) return;
    var q = input.value.trim();
    if (clearBtn) clearBtn.hidden = !q;
    if (q.length < 2) {
      if (state.controller) state.controller.abort();
      state.loading = false;
      state.results = null;
      state.query = q;
      emptyHint();
    } else {
      fetchSearch();
    }
  }
  function schedule() {
    clearTimeout(state.timer);
    state.timer = setTimeout(render, 200);
  }
  function moveCursor(delta) {
    var links = Array.prototype.slice.call(panel.querySelectorAll('.xw-search-item'));
    if (!links.length) return;
    state.cursor = (state.cursor + delta + links.length) % links.length;
    links.forEach(function (a, i) { a.classList.toggle('is-cursor', i === state.cursor); });
    try { links[state.cursor].scrollIntoView({ block: 'nearest' }); } catch (e) {}
  }
  function chooseCursor() {
    var links = Array.prototype.slice.call(panel.querySelectorAll('.xw-search-item'));
    if (state.cursor >= 0 && links[state.cursor]) {
      links[state.cursor].click();
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = panel.querySelector('.xw-search-item');
    if (state.cursor >= 0) chooseCursor();
    else if (first) first.click();
  });
  if (input) {
    input.addEventListener('focus', function () {
      if (isMobile()) body.classList.add('xw-search-open');
      openPanel();
      if (!panel.innerHTML.trim()) render();
    });
    input.addEventListener('input', function () {
      if (clearBtn) clearBtn.hidden = !input.value;
      openPanel();
      if (!input.value.trim()) render(); else schedule();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveCursor(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveCursor(-1); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (state.cursor >= 0) chooseCursor();
        else {
          var first = panel.querySelector('.xw-search-item');
          if (first) first.click();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeMobileSearch();
        input.blur();
      }
    });
  }
  if (cancel) cancel.addEventListener('click', function () {
    if (input) input.value = '';
    if (clearBtn) clearBtn.hidden = true;
    state.results = null;
    state.query = '';
    closeMobileSearch();
    if (input) input.blur();
  });
  if (openBtn) openBtn.addEventListener('click', function (e) {
    e.preventDefault();
    openMobileSearch();
  });
  if (clearBtn) clearBtn.addEventListener('click', function () {
    if (input) { input.value = ''; input.focus(); }
    clearBtn.hidden = true;
    state.results = null;
    state.query = '';
    render();
  });
  panel.addEventListener('click', function (e) {
    var recent = e.target.closest('[data-search-recent]');
    if (recent && input) {
      input.value = recent.getAttribute('data-search-recent') || '';
      if (clearBtn) clearBtn.hidden = false;
      render();
      input.focus();
      return;
    }
    var link = e.target.closest('.xw-search-item');
    if (link) {
      remember(state.query || (input && input.value));
      closeMobileSearch();
      if (input) input.blur();
    }
  });
  document.addEventListener('click', function (e) {
    if (!form.contains(e.target) && !e.target.closest('#xwSearchPanel')) {
      if (state.open && !body.classList.contains('xw-search-open')) closePanel();
      else if (state.open && body.classList.contains('xw-search-open') && !form.contains(e.target)) closeMobileSearch();
    }
  });
  document.addEventListener('keydown', function (e) {
    var tag = (e.target && e.target.tagName || '').toLowerCase();
    var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
    if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (input) {
        try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
        input.select();
        openPanel();
        if (!panel.innerHTML.trim()) render();
      }
      return;
    }
    if (e.key === '/' && !typing && !document.querySelector('.xw-modal-overlay.open, .xw-picker-overlay.open')) {
      if (document.activeElement && document.activeElement.closest && document.activeElement.closest('.xw-modal-overlay, .xw-picker-overlay')) return;
      e.preventDefault();
      if (isMobile()) openMobileSearch();
      else if (input) { input.focus(); try { input.select(); } catch (err) {} openPanel(); if (!panel.innerHTML.trim()) render(); }
    }
    if (e.key === 'Escape') {
      if (body.classList.contains('xw-search-open')) closeMobileSearch();
      else closePanel();
    }
  });
  document.addEventListener('namets:content', function () {
    closeMobileSearch();
    if (input) input.value = '';
    if (clearBtn) clearBtn.hidden = true;
    state.results = null;
    state.query = '';
  });
  window.addEventListener('resize', function () {
    if (!isMobile() && body.classList.contains('xw-search-open') && !state.open) {
      closeMobileSearch();
    }
  });
})();
