/* NAMETS EXCO workspace — core runtime (API, UI helpers, modal, toasts, PJAX lifecycle). */
(function () {
  'use strict';
  if (window.ExcoWorkspace && window.ExcoWorkspace.__core) return;

  var API_BASE = '/api/v1';
  var pages = {};
  var cleanups = [];
  var toastsEl = null;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }
  function attr(value) { return esc(value); }

  function getCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.*+?^${}()|[\]\\])/g, '\\$1') + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function csrfToken() {
    var meta = document.querySelector('meta[name="csrf-token"]');
    return getCookie('csrftoken') || (meta && meta.content) || '';
  }

  function stripHtml(value) {
    return String(value == null ? '' : value)
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function looksTechnical(text) {
    var t = String(text || '').trim();
    if (!t) return true;
    if (/<!doctype|<html|<body|<\?xml/i.test(t)) return true;
    if (/^\s*[\[{]/.test(t)) return true;
    if (/^(API|HTTP|Request failed|Failed to fetch|NetworkError|TypeError|SyntaxError|ReferenceError)\b/i.test(t)) return true;
    if (/^(Internal Server Error|Server Error|Bad Gateway|Service Unavailable|Gateway Timeout|Forbidden|Not Found|Unauthorized)\b/i.test(t)) return true;
    if (/traceback|exception|stack trace|csrf|errno|econn|sqlstate/i.test(t)) return true;
    return false;
  }

  function collectErrorMessages(data, depth) {
    var out = [];
    depth = depth || 0;
    if (data == null || depth > 4) return out;
    if (typeof data === 'string') {
      var clean = stripHtml(data);
      if (clean && !looksTechnical(clean) && clean.length < 320) out.push(clean);
      return out;
    }
    if (Array.isArray(data)) {
      data.slice(0, 6).forEach(function (item) {
        collectErrorMessages(item, depth + 1).forEach(function (m) { if (out.indexOf(m) === -1) out.push(m); });
      });
      return out;
    }
    if (typeof data === 'object') {
      var preferred = ['detail', 'message', 'error', 'errors', 'non_field_errors', 'msg'];
      preferred.forEach(function (key) {
        if (data[key] == null) return;
        collectErrorMessages(data[key], depth + 1).forEach(function (m) { if (out.indexOf(m) === -1) out.push(m); });
      });
      if (!out.length) {
        Object.keys(data).slice(0, 5).forEach(function (key) {
          collectErrorMessages(data[key], depth + 1).forEach(function (m) { if (out.indexOf(m) === -1) out.push(m); });
        });
      }
    }
    return out;
  }

  function friendlyErrorText(err) {
    var status = 0;
    var data = null;
    var message = '';
    if (err && typeof err === 'object') {
      status = Number(err.status || 0);
      data = err.data;
      message = err.message || '';
    } else {
      message = String(err == null ? '' : err);
    }
    var detail = '';
    var messages = collectErrorMessages(data);
    if (messages.length) detail = messages[0];
    if (!detail) {
      var clean = stripHtml(message);
      if (clean && !looksTechnical(clean)) detail = clean;
    }
    if (status === 0) {
      if (/abort|cancel/i.test(message)) return detail || 'The request was cancelled.';
      return detail || 'We could not reach the server. Check your connection and try again.';
    }
    if (status === 400 || status === 422) {
      return detail || 'Please check the details you entered and try again.';
    }
    if (status === 401) {
      return detail || 'Your session has expired. Please sign in again to continue.';
    }
    if (status === 403) {
      if (detail && !/^(forbidden|permission denied)$/i.test(detail)) {
        return detail + (/[.!?]$/.test(detail) ? '' : '.');
      }
      return 'You do not have permission to do that.';
    }
    if (status === 404) return detail || 'We could not find that item. It may have been moved or removed.';
    if (status === 408) return 'That took too long to respond. Please try again.';
    if (status === 409) return detail || 'That action conflicts with the current state. Refresh and try again.';
    if (status === 413) return 'That file is too large to upload.';
    if (status === 429) return 'Too many attempts in a short time. Please wait a moment and try again.';
    if (status >= 500) {
      if (detail && data && typeof data === 'object' && (data.detail || data.code)) {
        var code = data.code ? ' (reference: ' + data.code + ')' : '';
        return detail + (/[.!?]$/.test(detail) ? '' : '.') + code;
      }
      return 'Something went wrong on our side. Please try again in a moment.';
    }
    return detail || 'Something went wrong. Please try again.';
  }

  function collectErrorDetails(err) {
    var data = err && err.data;
    if (!data || typeof data !== 'object') return [];
    var errors = data.errors;
    if (errors && typeof errors === 'object' && !Array.isArray(errors)) {
      return Object.keys(errors).slice(0, 6).map(function (key) {
        var value = errors[key];
        var text = Array.isArray(value) ? value.join(' ') : String(value == null ? '' : value);
        text = stripHtml(text);
        if (!text) return '';
        var label = key.replace(/^.*\./, '').replace(/_/g, ' ');
        label = label.charAt(0).toUpperCase() + label.slice(1);
        return label + ': ' + text;
      }).filter(Boolean);
    }
    return [];
  }

  function normalizeError(status, data, fallback) {
    var err = new Error(friendlyErrorText({ status: status, data: data, message: fallback || '' }));
    err.status = status || 0;
    err.data = data;
    err.friendly = err.message;
    err.details = collectErrorDetails({ data: data });
    return err;
  }

  function parseResponse(res, ct) {
    if (res.status === 204) return Promise.resolve(null);
    if (ct.indexOf('application/json') !== -1) {
      return res.json().catch(function () { return {}; });
    }
    return res.text().then(function (text) {
      try { return JSON.parse(text); } catch (e) { return text; }
    });
  }

  function api(path, opts) {
    opts = opts || {};
    var method = (opts.method || 'GET').toUpperCase();
    var headers = Object.assign({ Accept: 'application/json' }, opts.headers || {});
    var body = opts.body;
    if (body !== undefined && body !== null && !(body instanceof FormData) && typeof body !== 'string') {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      body = JSON.stringify(body);
    }
    if (method !== 'GET' && method !== 'HEAD') {
      var token = csrfToken();
      if (token) headers['X-CSRFToken'] = token;
    }
    var url;
    if (/^https?:/.test(path) || path.indexOf('/api/') === 0) url = path;
    else url = API_BASE + (path.indexOf('/') === 0 ? path : '/' + path);
    return fetch(url, {
      method: method, headers: headers, body: body,
      credentials: 'same-origin', cache: 'no-store'
    }).catch(function () {
      throw normalizeError(0, null, 'offline');
    }).then(function (res) {
      return parseResponse(res, res.headers.get('content-type') || '').then(function (data) {
        if (!res.ok) throw normalizeError(res.status, data, '');
        return data;
      });
    });
  }

  function apiBlob(path, opts) {
    opts = opts || {};
    var method = (opts.method || 'GET').toUpperCase();
    var headers = Object.assign({ Accept: 'application/pdf' }, opts.headers || {});
    var body = opts.body;
    if (body !== undefined && body !== null && !(body instanceof FormData) && typeof body !== 'string') {
      headers['Content-Type'] = headers['Content-Type'] || 'application/json';
      body = JSON.stringify(body);
    }
    if (method !== 'GET' && method !== 'HEAD') {
      var token = csrfToken();
      if (token) headers['X-CSRFToken'] = token;
    }
    var url = path.indexOf('/api/') === 0 ? path : API_BASE + path;
    return fetch(url, { method: method, headers: headers, body: body, credentials: 'same-origin', cache: 'no-store' })
      .catch(function () { throw normalizeError(0, null, 'offline'); })
      .then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (data) {
            throw normalizeError(res.status, data, '');
          });
        }
        return res.blob();
      });
  }

  function downloadUrl(path) {
    var a = document.createElement('a');
    a.href = path.indexOf('/api/') === 0 ? path : API_BASE + path;
    a.style.display = 'none';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function readFileAsDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('Could not read that file.')); };
      reader.readAsDataURL(file);
    });
  }

  function debounce(fn, wait) {
    var t = null;
    return function () {
      var ctx = this, args = arguments;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait || 200);
    };
  }

  function fmtSize(bytes) {
    bytes = Number(bytes || 0);
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function parseDate(value) {
    if (!value) return null;
    var d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  function timeAgo(value) {
    var d = parseDate(value);
    if (!d) return '';
    var secs = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (secs < 60) return 'now';
    var mins = Math.floor(secs / 60);
    if (mins < 60) return mins + 'm ago';
    var hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h ago';
    var days = Math.floor(hrs / 24);
    if (days < 7) return days + 'd ago';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  }
  function fmtDateTime(value) {
    var d = parseDate(value);
    if (!d) return '—';
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    var time = d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    if (sameDay) return 'Today ' + time;
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined }) + ' ' + time;
  }
  function fmtDate(value) {
    var d = parseDate(value);
    if (!d) return '—';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function toLocalInput(value) {
    var d = parseDate(value);
    if (!d) return '';
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function dayLabel(value) {
    var d = parseDate(value);
    if (!d) return 'Earlier';
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var t = d.getTime();
    if (t >= start) return 'Today';
    if (t >= start - 86400000) return 'Yesterday';
    if (t >= start - 6 * 86400000) return 'This week';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined });
  }

  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  function avatarHtml(user, cls) {
    var name = (user && (user.name || user.full_name || user.email)) || '?';
    var photo = user && (user.photo || user.avatar);
    if (photo) {
      return '<span class="xw-avatar ' + (cls || '') + '"><img src="' + attr(photo) + '" alt=""></span>';
    }
    return '<span class="xw-avatar ' + (cls || '') + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
  }
  function iconClass(icon) {
    if (!icon) return 'fas fa-book-open';
    var raw = String(icon).trim();
    if (/^(fa-solid|fa-regular|fa-light|fa-thin|fa-duotone|fa-brands|fas|far|fal|fat|fab)\b/.test(raw)) return raw;
    return ('fas ' + raw).trim();
  }

  function toast(message, type) {
    type = type || 'info';
    if (type === 'error' || type === 'danger') {
      return errorModal({ friendly: String(message || 'Something went wrong.') });
    }
    if (!toastsEl || !document.body.contains(toastsEl)) {
      toastsEl = document.createElement('div');
      toastsEl.id = 'xwToasts';
      toastsEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastsEl);
    }
    var icons = { success: 'fa-circle-check', error: 'fa-circle-exclamation', warn: 'fa-triangle-exclamation', info: 'fa-circle-info' };
    var el = document.createElement('div');
    el.className = 'xw-toast ' + type;
    el.setAttribute('role', 'status');
    el.innerHTML = '<i class="fas ' + (icons[type] || icons.info) + '" aria-hidden="true"></i><span></span>' +
      '<button type="button" class="xw-toast-x" aria-label="Dismiss"><i class="fas fa-times" aria-hidden="true"></i></button>';
    el.querySelector('span').textContent = String(message || '');
    toastsEl.appendChild(el);
    var dismissed = false;
    function dismiss() {
      if (dismissed) return;
      dismissed = true;
      el.style.opacity = '0'; el.style.transform = 'translateX(12px)';
      setTimeout(function () { el.remove(); }, 220);
    }
    var timer = setTimeout(dismiss, 7000);
    el.querySelector('.xw-toast-x').addEventListener('click', function () {
      clearTimeout(timer);
      dismiss();
    });
  }
  var activeErrorModal = null;
  var lastErrorAt = 0;
  function errorModal(err, opts) {
    opts = opts || {};
    var text = (err && err.friendly) || friendlyErrorText(err);
    var details = (err && Array.isArray(err.details)) ? err.details : [];
    if (opts.details && !details.length) details = opts.details;
    var title = opts.title || 'Something needs your attention';
    var now = Date.now();
    if (activeErrorModal && activeErrorModal.text === text) return activeErrorModal.handle;
    if (now - lastErrorAt < 180 && activeErrorModal && !opts.force) return activeErrorModal.handle;
    lastErrorAt = now;
    if (activeErrorModal) {
      try { activeErrorModal.handle.close(); } catch (e) {}
    }
    var dismissMs = opts.autoDismiss === undefined ? 7000 : Number(opts.autoDismiss || 0);
    var detailsHtml = details.length
      ? '<ul class="xw-error-details">' + details.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul>'
      : '';
    var handle = openModal({
      title: title,
      subtitle: opts.subtitle || '',
      size: 'error',
      body: '<div class="xw-error-modal">' +
        '<span class="xw-error-ico" aria-hidden="true"><i class="fas fa-circle-exclamation"></i></span>' +
        '<div class="xw-error-copy"><p class="xw-error-main"></p>' + detailsHtml + '</div>' +
        '</div>',
      footer: '<button type="button" class="xw-btn primary" data-modal-close>OK</button>',
      onOpen: function (h) {
        h.overlay.classList.add('xw-error-overlay');
        var p = h.body.querySelector('.xw-error-main');
        if (p) p.textContent = text;
        var ok = h.overlay.querySelector('.xw-modal-foot [data-modal-close]');
        if (ok) setTimeout(function () { try { ok.focus({ preventScroll: true }); } catch (e) {} }, 60);
        var timer = null;
        if (dismissMs > 0) {
          timer = setTimeout(function () {
            if (document.body.contains(h.overlay)) h.close();
          }, dismissMs);
        }
        h.overlay.addEventListener('click', function () { if (timer) clearTimeout(timer); });
        var origClose = h.close;
        h.close = function () { if (timer) clearTimeout(timer); origClose(); };
      },
      onClose: function () { if (activeErrorModal && activeErrorModal.handle === handle) activeErrorModal = null; }
    });
    handle.overlay.setAttribute('role', 'alertdialog');
    activeErrorModal = { text: text, handle: handle };
    return handle;
  }

  function toastError(err) {
    return errorModal(err);
  }

  function openModal(opts) {
    opts = opts || {};
    var overlay = document.createElement('div');
    overlay.className = 'xw-modal-overlay';
    var sizeCls = opts.size ? ' ' + opts.size : '';
    overlay.innerHTML =
      '<div class="xw-modal' + sizeCls + '" role="dialog" aria-modal="true">' +
        '<div class="xw-modal-head"><div><h3></h3>' + (opts.subtitle ? '<p></p>' : '') + '</div>' +
        '<button type="button" class="xw-modal-close" data-modal-close aria-label="Close"><i class="fas fa-times"></i></button></div>' +
        '<div class="xw-modal-body"></div>' +
        (opts.footer ? '<div class="xw-modal-foot">' + opts.footer + '</div>' : '') +
      '</div>';
    overlay.querySelector('h3').textContent = opts.title || '';
    if (opts.subtitle) overlay.querySelector('.xw-modal-head p').textContent = opts.subtitle;
    var body = overlay.querySelector('.xw-modal-body');
    var foot = overlay.querySelector('.xw-modal-foot');
    body.innerHTML = opts.body || '';
    document.body.appendChild(overlay);
    requestAnimationFrame(function () { overlay.classList.add('open'); });
    var lastFocus = document.activeElement;
    var closed = false;
    function close() {
      if (closed) return;
      closed = true;
      overlay.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { overlay.remove(); }, 200);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      if (typeof opts.onClose === 'function') { try { opts.onClose(); } catch (e) {} }
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('[data-modal-close]')) close();
    });
    var focusable = overlay.querySelector('input:not([type=hidden]), select, textarea, button');
    if (focusable) setTimeout(function () { try { focusable.focus({ preventScroll: true }); } catch (e) {} }, 80);
    var handle = { overlay: overlay, body: body, foot: foot, close: close };
    if (typeof opts.onOpen === 'function') opts.onOpen(handle);
    return handle;
  }

  /* ----- Glassy modal picker (replaces horizontal slide/tab navigation) ----- */
  function openPicker(opts) {
    opts = opts || {};
    var items = (opts.options || []).map(function (o, i) {
      return {
        value: String(o.value == null ? i : o.value),
        label: o.label == null ? '' : String(o.label),
        description: o.description || o.hint || '',
        icon: o.icon || '',
        count: o.count,
        badge: o.badge || '',
        keywords: o.keywords || '',
        active: o.active != null ? !!o.active : String(o.value) === String(opts.value)
      };
    });
    var overlay = document.createElement('div');
    overlay.className = 'xw-picker-overlay';
    overlay.innerHTML =
      '<div class="xw-picker' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title || 'Choose') + '">' +
        '<div class="xw-picker-head">' +
          '<div class="xw-picker-head-txt">' +
            (opts.icon ? '<span class="xw-picker-ico"><i class="' + esc(iconClass(opts.icon)) + '"></i></span>' : '') +
            '<div><span class="xw-picker-eyebrow">' + esc(opts.eyebrow || '') + '</span>' +
            '<h3>' + esc(opts.title || 'Choose') + '</h3>' +
            (opts.subtitle ? '<p>' + esc(opts.subtitle) + '</p>' : '') + '</div>' +
          '</div>' +
          '<button type="button" class="xw-picker-close" data-picker-close aria-label="Close"><i class="fas fa-xmark"></i></button>' +
        '</div>' +
        (opts.searchable === false ? '' :
          '<div class="xw-picker-search"><i class="fas fa-magnifying-glass"></i>' +
          '<input type="search" placeholder="' + esc(opts.searchPlaceholder || 'Search choices…') + '" autocomplete="off" spellcheck="false" aria-label="Search choices">' +
          '<button type="button" class="xw-picker-clear" data-picker-clear aria-label="Clear search" hidden><i class="fas fa-circle-xmark"></i></button></div>') +
        '<div class="xw-picker-list" role="listbox" tabindex="-1"></div>' +
        (opts.footer && opts.footer.label ?
          '<div class="xw-picker-foot"><button type="button" class="xw-btn subtle" data-picker-action>' +
          (opts.footer.icon ? '<i class="' + esc(iconClass(opts.footer.icon)) + '"></i> ' : '') + esc(opts.footer.label) + '</button></div>' : '') +
      '</div>';
    document.body.appendChild(overlay);
    var panel = overlay.querySelector('.xw-picker');
    var listEl = overlay.querySelector('.xw-picker-list');
    var input = overlay.querySelector('.xw-picker-search input');
    var clearBtn = overlay.querySelector('[data-picker-clear]');
    var cursor = -1;
    var shown = [];
    var closed = false;
    var lastFocus = document.activeElement;
    var prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(function () { overlay.classList.add('open'); });

    function matches(item, needle) {
      if (!needle) return true;
      var hay = (item.label + ' ' + item.description + ' ' + item.keywords).toLowerCase();
      return needle.split(/\s+/).every(function (part) { return !part || hay.indexOf(part) !== -1; });
    }
    function paint() {
      var needle = (input && input.value || '').trim().toLowerCase();
      shown = items.filter(function (it) { return matches(it, needle); });
      if (!shown.length) {
        listEl.innerHTML = '<div class="xw-picker-empty"><i class="fas fa-magnifying-glass"></i><span>' +
          esc(opts.emptyText || 'No matches. Try another word.') + '</span></div>';
        cursor = -1;
        return;
      }
      listEl.innerHTML = shown.map(function (it, idx) {
        return '<button type="button" class="xw-picker-opt' + (it.active ? ' is-active' : '') + (idx === cursor ? ' is-cursor' : '') +
          '" role="option" aria-selected="' + (it.active ? 'true' : 'false') + '" data-picker-value="' + esc(it.value) + '">' +
          (it.icon ? '<span class="xw-picker-opt-ico"><i class="' + esc(iconClass(it.icon)) + '"></i></span>' : '') +
          '<span class="xw-picker-opt-txt"><strong>' + esc(it.label) + '</strong>' +
          (it.description ? '<small>' + esc(it.description) + '</small>' : '') + '</span>' +
          (it.count != null && it.count !== '' ? '<span class="xw-picker-count">' + esc(it.count) + '</span>' : '') +
          (it.badge ? '<span class="xw-picker-tag">' + esc(it.badge) + '</span>' : '') +
          '<span class="xw-picker-check" aria-hidden="true"><i class="fas fa-check"></i></span>' +
          '</button>';
      }).join('');
    }
    function moveCursor(delta) {
      if (!shown.length) return;
      cursor = (cursor + delta + shown.length) % shown.length;
      var rows = $all('.xw-picker-opt', listEl);
      rows.forEach(function (r, i) { r.classList.toggle('is-cursor', i === cursor); });
      if (rows[cursor]) rows[cursor].scrollIntoView({ block: 'nearest' });
    }
    function close() {
      if (closed) return;
      closed = true;
      overlay.classList.remove('open');
      overlay.classList.add('closing');
      document.removeEventListener('keydown', onKey, true);
      setTimeout(function () {
        overlay.remove();
        document.documentElement.style.overflow = prevOverflow;
        if (typeof opts.onClose === 'function') opts.onClose();
      }, 200);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
    }
    function choose(value) {
      var item = items.filter(function (it) { return it.value === String(value); })[0];
      if (!item) return;
      if (typeof opts.onSelect === 'function') opts.onSelect(item.value, item);
      if (!opts.keepOpen) close();
      else {
        items.forEach(function (it) { it.active = it.value === item.value; });
        paint();
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); moveCursor(1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveCursor(-1); }
      else if (e.key === 'Enter') {
        if (shown.length && cursor >= 0 && shown[cursor]) {
          e.preventDefault(); choose(shown[cursor].value);
        }
      }
    }
    paint();
    if (input) {
      input.addEventListener('input', function () {
        if (clearBtn) clearBtn.hidden = !input.value;
        cursor = -1; paint();
      });
      if (clearBtn) clearBtn.addEventListener('click', function () {
        input.value = ''; clearBtn.hidden = true; cursor = -1; paint(); input.focus();
      });
    }
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay || e.target.closest('[data-picker-close]')) { close(); return; }
      var opt = e.target.closest('[data-picker-value]');
      if (opt) { choose(opt.getAttribute('data-picker-value')); return; }
      if (e.target.closest('[data-picker-action]')) {
        if (typeof opts.footer.onClick === 'function') opts.footer.onClick(close);
        if (!opts.footer.keepOpen) close();
      }
    });
    document.addEventListener('keydown', onKey, true);
    setTimeout(function () {
      var target = input || overlay.querySelector('.xw-picker-opt.is-active') || overlay.querySelector('.xw-picker-opt');
      if (target) { try { target.focus({ preventScroll: true }); } catch (e) {} }
    }, 70);
    return { close: close, overlay: overlay, panel: panel };
  }

  function confirmDialog(opts) {
    if (window.NAMETS && typeof window.NAMETS.confirm === 'function') return window.NAMETS.confirm(opts);
    return Promise.resolve(window.confirm((opts && (opts.message || opts.title)) || 'Are you sure?'));
  }

  function setBusy(btn, busy, busyText) {
    if (!btn) return;
    if (busy) {
      if (!btn.dataset.originalHtml) btn.dataset.originalHtml = btn.innerHTML;
      btn.classList.add('is-busy');
      btn.disabled = true;
      if (busyText) btn.innerHTML = '<i class="fas fa-spinner"></i> ' + esc(busyText);
    } else {
      btn.classList.remove('is-busy');
      btn.disabled = false;
      if (btn.dataset.originalHtml) { btn.innerHTML = btn.dataset.originalHtml; delete btn.dataset.originalHtml; }
    }
  }

  function setBadge(el, count) {
    if (!el) return;
    count = Number(count || 0);
    if (count > 0) { el.textContent = count > 99 ? '99+' : String(count); el.style.display = 'block'; }
    else { el.style.display = 'none'; el.textContent = '0'; }
  }
  function setMobBadge(id, count) {
    $all('#' + id).forEach(function (el) {
      count = Number(count || 0);
      if (count > 0) { el.textContent = count > 99 ? '99+' : String(count); el.classList.add('show'); }
      else { el.classList.remove('show'); el.textContent = ''; }
    });
  }
  function refreshBadges() {
    return api('/notifications?limit=1').then(function (data) {
      setBadge(document.getElementById('bellBadge'), data.unread_count);
      setMobBadge('xwMobBellBadge', data.unread_count);
      return data;
    }).catch(function () {});
  }
  function refreshMessageBadges() {
    return api('/messages/unread-count').then(function (data) {
      setBadge(document.getElementById('msgBadge'), data.unread);
      setMobBadge('xwMobMsgBadge', data.unread);
      return data;
    }).catch(function () {});
  }
  function refreshAllBadges() {
    refreshBadges();
    refreshMessageBadges();
  }

  function poll(fn, ms) {
    var busy = false;
    var stopped = false;
    function tick() {
      if (stopped || busy) return;
      if (document.visibilityState && document.visibilityState !== 'visible') return;
      busy = true;
      var release = function () { busy = false; };
      try {
        var result = fn();
        if (result && typeof result.then === 'function') result.then(release, release);
        else release();
      } catch (e) { release(); }
    }
    var id = setInterval(tick, ms);
    cleanups.push(function () { stopped = true; clearInterval(id); });
    return id;
  }
  function onCleanup(fn) { cleanups.push(fn); }

  function invalidatePjax(prefix) {
    try {
      document.dispatchEvent(new CustomEvent('namets:invalidate', { detail: { prefix: prefix || '' } }));
    } catch (e) {}
  }

  /* ----- Appearance palette helpers ----- */
  var ACCENT_PRESETS = {
    emerald: { accent: '#0F3D2E', c600: '#166e4e', soft: '#e6f2ec' },
    gold: { accent: '#7a5a12', c600: '#b28a2f', soft: '#faf2dc' },
    sapphire: { accent: '#173a6b', c600: '#2563a8', soft: '#e8f1fb' },
    teal: { accent: '#0d5554', c600: '#14807d', soft: '#e2f4f3' },
    violet: { accent: '#43307a', c600: '#6941a8', soft: '#f0e9fa' },
    rose: { accent: '#7d2338', c600: '#b43a55', soft: '#fbe9ee' }
  };
  var GOLD_PRESETS = {
    gold: '#C8A951', bronze: '#B0783F', champagne: '#D9BC63',
    emerald: '#2F8F6B', sapphire: '#4A78C2', rose: '#C06C84'
  };
  function cleanHex(value) {
    var raw = String(value || '').trim();
    if (raw && raw.charAt(0) !== '#') raw = '#' + raw;
    return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : '';
  }
  function hexRgb(hex) {
    var h = cleanHex(hex).slice(1);
    if (!h) return [15, 61, 46];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbHex(r, g, b) {
    function p(n) { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); }
    return '#' + p(r) + p(g) + p(b);
  }
  function mixHex(hex, target, amount) {
    var a = hexRgb(hex), b = hexRgb(target || '#ffffff');
    return rgbHex(a[0] + (b[0] - a[0]) * amount, a[1] + (b[1] - a[1]) * amount, a[2] + (b[2] - a[2]) * amount);
  }
  function rgbaHex(hex, alpha) {
    var c = hexRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + alpha + ')';
  }

  function applyUiPrefs(ui) {
    if (!ui) return;
    var root = document.documentElement;
    var theme = ui.theme || 'auto';
    var dark = theme === 'dark' || (theme === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.density = ui.density || 'comfortable';
    root.dataset.motion = ui.motion || 'on';

    /* ---- Accent (preset or custom hex) ---- */
    var accentKey = ACCENT_PRESETS[ui.accent] ? ui.accent : 'emerald';
    var customAccent = cleanHex(ui.accent_custom);
    if (ui.accent === 'custom' && customAccent) {
      accentKey = 'custom';
      root.style.setProperty('--xw-accent-custom', customAccent);
      root.style.setProperty('--xw-accent-custom-600', mixHex(customAccent, '#ffffff', 0.24));
      root.style.setProperty('--xw-accent-custom-soft', mixHex(customAccent, '#ffffff', 0.90));
      root.style.setProperty('--xw-accent-custom-600-dark', mixHex(customAccent, '#ffffff', 0.52));
      root.style.setProperty('--xw-accent-custom-soft-dark', rgbaHex(customAccent, 0.18));
    }
    root.dataset.accent = accentKey;
    var accent = accentKey === 'custom'
      ? { accent: customAccent, c600: mixHex(customAccent, '#ffffff', 0.24) }
      : ACCENT_PRESETS[accentKey];
    root.style.setProperty('--primary', accent.accent);
    root.style.setProperty('--primary-dark', mixHex(accent.accent, '#000000', 0.30));
    root.style.setProperty('--primary-light', accent.c600);

    /* ---- Gold / menu icon colour (preset or custom hex) ---- */
    var goldKey = (ui.gold === 'custom' && cleanHex(ui.gold_custom)) ? 'custom'
      : (GOLD_PRESETS[ui.gold] ? ui.gold : 'gold');
    var goldHex = goldKey === 'custom' ? cleanHex(ui.gold_custom) : GOLD_PRESETS[goldKey];
    root.dataset.gold = goldKey;
    if (goldKey === 'custom') {
      root.style.setProperty('--xw-gold-custom', goldHex);
      root.style.setProperty('--xw-gold-custom-soft', mixHex(goldHex, '#ffffff', 0.86));
      root.style.setProperty('--xw-gold-custom-soft-dark', rgbaHex(goldHex, 0.18));
    }
    root.style.setProperty('--gold', goldHex);
    root.style.setProperty('--gold-light', mixHex(goldHex, '#ffffff', 0.30));
    root.style.setProperty('--gold-dark', mixHex(goldHex, '#000000', 0.20));
    root.style.setProperty('--xw-gold', goldHex);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0b1712' : accent.accent);

    try { localStorage.setItem('namets.ui', JSON.stringify(ui)); } catch (e) {}
    try { localStorage.setItem('namets:theme', dark ? 'dark' : 'light'); } catch (e) {}
    var themeBtn = document.getElementById('dashThemeToggle');
    if (themeBtn) {
      themeBtn.innerHTML = '<i class="fas fa-' + (dark ? 'sun' : 'moon') + '"></i>';
      themeBtn.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
    }
  }

  var uiCacheKey = 'namets.ui.prefs.cache.v2';
  function hydrateUiPrefs(force) {
    var cached = null;
    if (!force) {
      try { cached = JSON.parse(sessionStorage.getItem(uiCacheKey) || 'null'); } catch (e) { cached = null; }
    }
    if (cached && cached.at && Date.now() - cached.at < 5 * 60 * 1000 && cached.ui) {
      applyUiPrefs(cached.ui);
      return Promise.resolve(cached.ui);
    }
    var local = null;
    try { local = JSON.parse(localStorage.getItem('namets.ui') || 'null'); } catch (e) {}
    if (local) applyUiPrefs(local);
    return api('/settings').then(function (data) {
      var ui = data && data.ui;
      if (ui) {
        applyUiPrefs(ui);
        try { sessionStorage.setItem(uiCacheKey, JSON.stringify({ at: Date.now(), ui: ui })); } catch (e) {}
      }
      return ui;
    }).catch(function () { return local; });
  }

  function rememberUiPrefs(ui) {
    applyUiPrefs(ui);
    try { sessionStorage.setItem(uiCacheKey, JSON.stringify({ at: Date.now(), ui: ui })); } catch (e) {}
  }

  function registerPage(name, init) { pages[name] = init; }

  function syncNav(path) {
    path = path || (location.pathname + location.search);
    var pathname = path.split('?')[0];
    $all('.sidebar-nav a[href]').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (href.indexOf('/dashboard/') !== 0) return;
      var target = href.split('?')[0];
      var match = (target === '/dashboard/' || target === '/dashboard')
        ? pathname === target
        : (pathname === target || pathname.indexOf(target) === 0);
      // Avoid Home lighting up for every page
      if (target === '/dashboard/' || target === '/dashboard') match = pathname === '/dashboard/' || pathname === '/dashboard';
      a.classList.toggle('active', match);
    });
    $all('.sidebar-nav .nav-group').forEach(function (group) {
      var hasActive = !!group.querySelector('a.active');
      group.classList.toggle('has-active', hasActive);
      if (hasActive) {
        group.classList.remove('collapsed');
        var key = 'nametsNavGroup_' + (group.getAttribute('data-nav-group') || '');
        try { localStorage.setItem(key, 'open'); } catch (e) {}
      }
    });
    $all('.xw-mobile-nav a[href]').forEach(function (a) {
      var href = (a.getAttribute('href') || '').split('?')[0];
      var active = false;
      if (href === '/dashboard/') active = pathname === '/dashboard/' || pathname === '/dashboard';
      else active = pathname.indexOf(href) === 0;
      a.classList.toggle('active', active);
    });
  }

  function runCleanups() {
    cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
    cleanups = [];
  }

  function initPage() {
    runCleanups();
    var root = document.querySelector('[data-exco-page]');
    syncNav();
    if (!root) return;
    var name = root.getAttribute('data-exco-page');
    var fn = pages[name];
    if (!fn) return;
    try { fn(root); } catch (e) {
      // Surface a friendly modal instead of a raw inline alert
      errorModal({ status: 0, message: 'This page could not start properly. Please refresh and try again.' },
        { title: 'Page error', autoDismiss: 7000 });
    }
  }

  /* ----- Mobile bottom dock: scroll-aware hide/show + entrance motion ----- */
  function initMobileNav() {
    var nav = document.getElementById('xwMobileNav');
    if (!nav) return null;
    var reduced = false;
    try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    function motionOff() { return reduced || document.documentElement.dataset.motion === 'off'; }
    function isMobile() {
      try { return window.matchMedia('(max-width: 860px)').matches; } catch (e) { return document.documentElement.dataset.device === 'mobile'; }
    }
    var lastY = window.scrollY || window.pageYOffset || 0;
    var ticking = false;
    var hidden = false;
    function blocked() {
      return document.body.classList.contains('xw-search-open')
        || !!document.querySelector('.xw-msg-shell.has-open')
        || !!document.querySelector('.xw-picker-overlay')
        || !!document.querySelector('.namets-modal-overlay.open')
        || nav.contains(document.activeElement);
    }
    function setHidden(next) {
      if (!isMobile()) next = false;
      if (next === hidden) return;
      if (next && blocked()) return;
      hidden = next;
      nav.classList.toggle('is-hidden', hidden);
      if (hidden) nav.setAttribute('aria-hidden', 'true'); else nav.removeAttribute('aria-hidden');
      if (!hidden && !motionOff()) {
        try {
          nav.animate([
            { transform: 'translateY(18px)', opacity: .55 },
            { transform: 'translateY(0)', opacity: 1 }
          ], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
        } catch (e) {}
      }
    }
    function playActive() {
      if (motionOff()) return;
      var ico = nav.querySelector('a.active .xw-mob-ico');
      if (!ico) return;
      try {
        ico.animate([
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(-4px) scale(1.08)', offset: .45 },
          { transform: 'translateY(-1px) scale(1)' }
        ], { duration: 420, easing: 'cubic-bezier(.32,.72,0,1)' });
      } catch (e) {}
    }
    function onScroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var y = window.scrollY || window.pageYOffset || 0;
        if (!isMobile()) { setHidden(false); lastY = y; return; }
        if (y <= 70) setHidden(false);
        else if (y > lastY + 8) setHidden(true);
        else if (y < lastY - 6) setHidden(false);
        lastY = y;
      });
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { if (!isMobile()) setHidden(false); }, { passive: true });
    nav.addEventListener('focusin', function () { setHidden(false); });
    nav.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]');
      if (!a) return;
      if (!motionOff()) {
        var ico = a.querySelector('.xw-mob-ico');
        if (ico) { try { ico.animate([{ transform: 'scale(1)' }, { transform: 'scale(.86)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); } catch (err) {} }
      }
      setHidden(false);
    });
    document.addEventListener('namets:content', function () {
      lastY = window.scrollY || window.pageYOffset || 0;
      setHidden(false);
      playActive();
    });
    if (isMobile() && !motionOff()) {
      try {
        nav.animate([
          { transform: 'translateY(84px) scale(.96)', opacity: 0 },
          { transform: 'translateY(-4px) scale(1)', opacity: 1, offset: .78 },
          { transform: 'translateY(0) scale(1)', opacity: 1 }
        ], { duration: 640, easing: 'cubic-bezier(.2,.85,.25,1)' });
      } catch (e) {}
      playActive();
    }
    return { setHidden: setHidden };
  }

  document.addEventListener('namets:content', function () { initPage(); });
  window.addEventListener('error', function (e) {
    if (e && e.target && e.target.tagName === 'IMG') return;
    var msg = e && e.message ? String(e.message) : '';
    if (msg && /ResizeObserver|Script error/i.test(msg)) return;
    errorModal({ status: 0, message: msg || 'An unexpected error occurred on this page.' },
      { title: 'Unexpected error', autoDismiss: 6500 });
  });
  window.addEventListener('unhandledrejection', function (e) {
    var reason = e && e.reason;
    if (!reason) return;
    var msg = (reason && reason.friendly) || (reason && reason.message) || String(reason);
    if (!msg || /AbortError|cancelled|canceled/i.test(msg)) return;
    errorModal(reason && reason.status !== undefined ? reason : { status: 0, message: msg },
      { title: 'Something went wrong', autoDismiss: 6500 });
  });
  document.addEventListener('DOMContentLoaded', function () {
    hydrateUiPrefs(false);
    initPage();
    initMobileNav();
    refreshAllBadges();
    var path = location.pathname;
    if (path.indexOf('/dashboard/messages') === 0 || path.indexOf('/dashboard/notifications') === 0) {
      poll(function () { refreshBadges(); refreshMessageBadges(); }, 25000);
    }
  });
  // Keep sidebar/mobile nav active on browser back/forward + PJAX swaps
  window.addEventListener('popstate', function () { setTimeout(function () { syncNav(); }, 50); });

  var XW = {
    __core: true,
    api: api, apiBlob: apiBlob, downloadUrl: downloadUrl, readFileAsDataUrl: readFileAsDataUrl,
    esc: esc, attr: attr, $: $, $all: $all, debounce: debounce,
    fmtSize: fmtSize, parseDate: parseDate, timeAgo: timeAgo, fmtDateTime: fmtDateTime,
    fmtDate: fmtDate, toLocalInput: toLocalInput, dayLabel: dayLabel,
    initials: initials, avatarHtml: avatarHtml, iconClass: iconClass,
    toast: toast, toastError: toastError, errorModal: errorModal, friendlyErrorText: friendlyErrorText,
    stripHtml: stripHtml, openModal: openModal, confirm: confirmDialog, openPicker: openPicker,
    setBusy: setBusy, poll: poll, onCleanup: onCleanup, invalidatePjax: invalidatePjax,
    refreshBadges: refreshBadges, refreshMessageBadges: refreshMessageBadges, refreshAllBadges: refreshAllBadges,
    applyUiPrefs: applyUiPrefs, hydrateUiPrefs: hydrateUiPrefs, rememberUiPrefs: rememberUiPrefs,
    registerPage: registerPage, syncNav: syncNav, initPage: initPage, csrfToken: csrfToken
  };
  window.ExcoWorkspace = XW;
  window.XW = XW;
})();
