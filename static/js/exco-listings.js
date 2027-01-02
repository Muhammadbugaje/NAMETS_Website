/**
 * NAMETS Exco listing controller — shared by announcements and events.
 * Handles select-all + bulk actions, per-item active switch, anchored delete
 * confirmation popover with AJAX delete and smooth row exit animations.
 */
(function () {
  'use strict';

  var root = document.querySelector('[data-xl-list]');
  if (!root) return;

  var csrfMeta = document.querySelector('meta[name="csrf-token"]');
  var csrf = csrfMeta ? csrfMeta.getAttribute('content') : '';
  if (!csrf) {
    var m = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
    csrf = m ? decodeURIComponent(m[1]) : '';
  }

  var itemsWrap = root.querySelector('[data-xl-items]');
  var selectAll = root.querySelector('[data-xl-select-all]');
  var bulkForm = root.querySelector('[data-xl-bulk-form]');
  var bulkSelect = bulkForm ? bulkForm.querySelector('[data-xl-bulk-action]') : null;
  var bulkApply = bulkForm ? bulkForm.querySelector('[data-xl-bulk-apply]') : null;
  var bulkCountEl = root.querySelector('[data-xl-bulk-count]');
  var emptyState = root.querySelector('[data-xl-empty]');
  var countChip = root.querySelector('[data-xl-count]');
  var activeFilter = root.getAttribute('data-active-filter') || '';
  var unit = root.getAttribute('data-xl-unit') || 'item';
  var totalCount = countChip ? parseInt(countChip.getAttribute('data-total') || '0', 10) || 0 : 0;
  var popState = null;
  var toastWrap = null;

  function esc(value) {
    var d = document.createElement('div');
    d.textContent = value == null ? '' : String(value);
    return d.innerHTML;
  }

  function cards() {
    return Array.prototype.slice.call(root.querySelectorAll('[data-xl-card]'));
  }

  function liveCards() {
    return cards().filter(function (c) { return !c.classList.contains('is-removing'); });
  }

  function checks() {
    return Array.prototype.slice.call(root.querySelectorAll('[data-xl-check]'));
  }

  function selectedChecks() {
    return checks().filter(function (c) { return c.checked; });
  }

  function prefersReducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  /* ---------- Toast ---------- */
  function toast(message, isError) {
    if (!message) return;
    if (!toastWrap) {
      toastWrap = document.createElement('div');
      toastWrap.className = 'xl-toast-wrap';
      toastWrap.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastWrap);
    }
    var el = document.createElement('div');
    el.className = 'xl-toast' + (isError ? ' is-error' : '');
    el.innerHTML = '<i class="fas ' + (isError ? 'fa-circle-exclamation' : 'fa-circle-check') + '"></i><span>' + esc(message) + '</span>';
    toastWrap.appendChild(el);
    window.setTimeout(function () {
      el.classList.add('is-leaving');
      window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 220);
    }, isError ? 4200 : 3000);
  }

  /* ---------- Network ---------- */
  var WAIT_MS = 30000;

  function send(url, options) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = ctl ? window.setTimeout(function () { ctl.abort(); }, WAIT_MS) : 0;
    if (ctl) options.signal = ctl.signal;
    options.credentials = 'same-origin';
    return fetch(url, options).then(function (res) {
      return res.text().then(function (text) {
        window.clearTimeout(timer);
        return { res: res, text: text };
      });
    }, function (err) { window.clearTimeout(timer); throw err; });
  }

  /* An error with `unsure` means no clear answer came back: the change may well
     have been saved, so the caller looks before it says anything. */
  function unsure(message) { var e = new Error(message); e.unsure = true; return e; }

  function post(url, fields) {
    var m = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
    if (m) csrf = decodeURIComponent(m[1]);
    var body = new FormData();
    body.append('format', 'json');
    Object.keys(fields || {}).forEach(function (key) {
      var value = fields[key];
      if (Array.isArray(value)) {
        value.forEach(function (v) { body.append(key, v); });
      } else if (value !== undefined && value !== null) {
        body.append(key, value);
      }
    });
    return send(url, {
      method: 'POST',
      body: body,
      headers: {
        'X-CSRFToken': csrf,
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json'
      }
    }).catch(function () {
      throw unsure('The connection dropped. Check your network, then try again.');
    }).then(function (got) {
      var data = null;
      try { data = JSON.parse(got.text); } catch (e) { /* a page, not an answer */ }
      if (data && typeof data === 'object') {
        if (got.res.ok && data.ok) return data;
        throw new Error(data.error || data.detail || 'That was not saved. Please try again.');
      }
      if (got.res.redirected && /login|namets-exco/.test(got.res.url)) {
        throw new Error('You have been signed out. Sign in again, then repeat this.');
      }
      if (got.res.status === 403) throw new Error('This page has been open too long. Refresh it, then try again.');
      throw unsure('The server did not confirm this. Please try again.');
    });
  }

  /* What the server holds now for these ids: true/false for active, null if gone. */
  function readState(ids) {
    return Promise.all(ids.map(function (id) {
      return send(window.location.pathname + '?state=' + encodeURIComponent(id), {
        headers: { 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }, cache: 'no-store'
      }).then(function (got) {
        var data = JSON.parse(got.text);
        if (!data.ok) throw new Error('unknown');
        return data.exists ? !!data.is_active : null;
      });
    }));
  }

  /* Run a change; if the answer was lost, accept it only when the server shows it happened. */
  function change(request, ids, happened, result) {
    return request.catch(function (err) {
      if (!err.unsure) throw err;
      return readState(ids).then(function (states) {
        if (states.every(happened)) return result;
        throw err;
      }, function () { throw err; });
    });
  }

  /* ---------- Selection / bulk bar ---------- */
  function syncSelection() {
    var all = checks();
    var picked = all.filter(function (c) { return c.checked; });
    all.forEach(function (c) {
      var card = c.closest('[data-xl-card]');
      if (card) card.classList.toggle('is-selected', c.checked);
    });
    if (selectAll) {
      selectAll.checked = all.length > 0 && picked.length === all.length;
      selectAll.indeterminate = picked.length > 0 && picked.length < all.length;
      selectAll.disabled = all.length === 0;
    }
    if (bulkForm) bulkForm.classList.toggle('has-selection', picked.length > 0);
    if (bulkCountEl) {
      var strong = bulkCountEl.querySelector('strong');
      if (strong) strong.textContent = picked.length;
      else bulkCountEl.textContent = picked.length + ' selected';
    }
    if (bulkApply) bulkApply.disabled = picked.length === 0;
  }

  function syncCount() {
    if (countChip) {
      var strong = countChip.querySelector('strong');
      if (strong) strong.textContent = Math.max(0, totalCount);
      var label = countChip.querySelector('[data-xl-count-label]');
      if (label) label.textContent = Math.max(0, totalCount) === 1 ? 'result' : 'results';
    }
    var remaining = liveCards().length;
    if (emptyState) emptyState.hidden = remaining > 0;
  }

  /* ---------- Card state ---------- */
  function applyCardActive(card, active) {
    if (!card) return;
    card.classList.toggle('is-inactive', !active);
    card.setAttribute('data-active', active ? 'true' : 'false');
    var sw = card.querySelector('[data-xl-toggle]');
    if (sw) sw.checked = !!active;
    var label = card.querySelector('.xl-switch-label');
    if (label) label.textContent = active ? 'Active' : 'Inactive';
  }

  /* ---------- Anchored popover ---------- */
  function closePopover(immediate) {
    if (!popState) return;
    var st = popState;
    popState = null;
    document.removeEventListener('keydown', st.onKey, true);
    window.removeEventListener('resize', st.onClose);
    window.removeEventListener('scroll', st.onClose, true);
    if (st.scrollTimer) window.clearTimeout(st.scrollTimer);
    var pop = st.pop;
    var backdrop = st.backdrop;
    function removeNodes() {
      if (pop.parentNode) pop.parentNode.removeChild(pop);
      if (backdrop && backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
    }
    if (st.anchor && st.anchor.isConnected && st.anchor.focus) {
      try { st.anchor.focus({ preventScroll: true }); } catch (e) {}
    }
    if (immediate) { removeNodes(); return; }
    pop.classList.add('is-closing');
    if (backdrop) backdrop.classList.remove('is-open');
    window.setTimeout(removeNodes, 170);
  }

  function positionPopover(pop, anchor) {
    pop.style.visibility = 'hidden';
    document.body.appendChild(pop);
    var a = anchor.getBoundingClientRect();
    var pw = pop.offsetWidth;
    var ph = pop.offsetHeight;
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var margin = 8;
    var gap = 12;
    var left = Math.min(Math.max(margin, a.right - pw), Math.max(margin, vw - pw - margin));
    var above = (a.bottom + gap + ph > vh - margin) && (a.top - gap - ph > margin);
    var top = above ? (a.top - ph - gap) : (a.bottom + gap);
    top = Math.max(margin, Math.min(top, Math.max(margin, vh - ph - margin)));
    pop.classList.toggle('is-above', above);
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
    var arrowX = Math.min(Math.max(a.left + a.width / 2 - left, 18), pw - 18);
    pop.style.setProperty('--pop-arrow-x', Math.round(arrowX) + 'px');
    pop.style.visibility = '';
  }

  function openConfirm(opts) {
    closePopover(true);
    var backdrop = document.createElement('div');
    backdrop.className = 'xl-pop-backdrop';
    var pop = document.createElement('div');
    pop.className = 'xl-popover' + (opts.single ? ' xl-pop-single' : '');
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'true');
    pop.setAttribute('aria-label', opts.title);
    pop.innerHTML =
      '<div class="xl-pop-head">' +
        '<span class="xl-pop-icon" aria-hidden="true"><i class="fas fa-trash-can"></i></span>' +
        '<h4>' + esc(opts.title) + '</h4>' +
      '</div>' +
      '<p>' + opts.messageHtml + '</p>' +
      '<p class="xl-pop-error" hidden></p>' +
      '<div class="xl-pop-actions">' +
        '<button type="button" class="xl-btn xl-btn--soft" data-pop-cancel>Cancel</button>' +
        '<button type="button" class="xl-btn xl-btn--danger" data-pop-confirm>' + esc(opts.confirmLabel) + '</button>' +
      '</div>';

    var confirmBtn = pop.querySelector('[data-pop-confirm]');
    var cancelBtn = pop.querySelector('[data-pop-cancel]');
    var errorEl = pop.querySelector('.xl-pop-error');

    function onKey(ev) {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        ev.stopPropagation();
        closePopover(false);
      }
    }
    function onDismiss() { closePopover(false); }

    backdrop.addEventListener('click', onDismiss);
    cancelBtn.addEventListener('click', onDismiss);
    confirmBtn.addEventListener('click', function () {
      if (confirmBtn.disabled) return;
      errorEl.hidden = true;
      var original = confirmBtn.innerHTML;
      confirmBtn.disabled = true;
      cancelBtn.disabled = true;
      confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ' + esc(opts.busyLabel || 'Working…');
      Promise.resolve().then(opts.onConfirm).catch(function (err) {
        if (!popState || popState.pop !== pop) return;
        confirmBtn.disabled = false;
        cancelBtn.disabled = false;
        confirmBtn.innerHTML = original;
        errorEl.textContent = (err && err.message) || 'Something went wrong.';
        errorEl.hidden = false;
      });
    });

    document.body.appendChild(backdrop);
    window.requestAnimationFrame(function () { backdrop.classList.add('is-open'); });
    positionPopover(pop, opts.anchor);

    popState = {
      pop: pop, backdrop: backdrop, anchor: opts.anchor,
      onKey: onKey, onClose: onDismiss,
      scrollTimer: window.setTimeout(function () {
        if (popState && popState.pop === pop) window.addEventListener('scroll', onDismiss, true);
      }, 260)
    };
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onDismiss);
    try { confirmBtn.focus({ preventScroll: true }); } catch (e) {}
  }

  /* ---------- Removal animation ---------- */
  function removeCard(card, opts) {
    if (!card || card.classList.contains('is-removing')) return;
    opts = opts || {};
    card.classList.add('is-removing');
    totalCount = Math.max(0, totalCount - 1);

    var reduce = prefersReducedMotion();
    var first = card.getBoundingClientRect();

    var anchorRect = opts.toAnchor ? opts.toAnchor.getBoundingClientRect() : null;
    var dx = anchorRect
      ? (anchorRect.left + anchorRect.width / 2) - (first.left + first.width / 2)
      : 26;
    if (!isFinite(dx) || Math.abs(dx) < 14) dx = 26;
    dx = Math.max(-120, Math.min(120, dx));

    function finish() {
      var siblings = liveCards().filter(function (c) { return c !== card; });
      var before = [];
      if (!reduce) {
        siblings.forEach(function (s) { before.push({ el: s, rect: s.getBoundingClientRect() }); });
      }
      if (card.parentNode) card.parentNode.removeChild(card);
      if (!reduce) {
        before.forEach(function (entry) {
          var s = entry.el;
          if (!s.isConnected || typeof s.animate !== 'function') return;
          var now = s.getBoundingClientRect();
          var ox = entry.rect.left - now.left;
          var oy = entry.rect.top - now.top;
          if (Math.abs(ox) > 0.5 || Math.abs(oy) > 0.5) {
            s.animate([
              { transform: 'translate(' + ox + 'px,' + oy + 'px)' },
              { transform: 'translate(0,0)' }
            ], { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)' });
          }
        });
      }
      syncSelection();
      syncCount();
      if (liveCards().length === 0 && totalCount > 0) {
        window.setTimeout(function () { window.location.reload(); }, 500);
      }
    }

    if (reduce || typeof card.animate !== 'function') {
      finish();
      return;
    }

    var cs = window.getComputedStyle(card);
    var height = first.height;
    var padTop = parseFloat(cs.paddingTop) || 0;
    var padBottom = parseFloat(cs.paddingBottom) || 0;

    var exit = card.animate([
      { opacity: 1, transform: 'translate3d(0,0,0) scale(1)' },
      { opacity: 0.45, transform: 'translate3d(' + (dx * 0.4) + 'px,0,0) scale(.988)' }
    ], { duration: 160, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });

    exit.onfinish = function () {
      card.style.height = height + 'px';
      card.style.overflow = 'hidden';
      card.style.boxSizing = 'border-box';
      var collapse = card.animate([
        {
          height: height + 'px', paddingTop: padTop + 'px', paddingBottom: padBottom + 'px',
          opacity: 0.45, transform: 'translate3d(' + (dx * 0.4) + 'px,0,0) scale(.988)'
        },
        {
          height: '0px', paddingTop: '0px', paddingBottom: '0px',
          opacity: 0, transform: 'translate3d(' + dx + 'px,0,0) scale(.955)'
        }
      ], { duration: 300, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
      collapse.onfinish = finish;
    };
  }

  /* ---------- Single delete confirm ---------- */
  function openDeleteConfirm(anchor, card) {
    if (!card) return;
    var url = anchor.getAttribute('data-delete-url');
    if (!url) return;
    var title = anchor.getAttribute('data-title') || (card.querySelector('.xl-card-title') || {}).textContent || (unit.charAt(0).toUpperCase() + unit.slice(1));
    openConfirm({
      anchor: anchor,
      single: true,
      title: 'Delete ' + unit + '?',
      messageHtml: 'Delete <strong>' + esc(title.trim()) + '</strong>? It will disappear from NAMETS and cannot be restored.',
      confirmLabel: 'Delete',
      busyLabel: 'Deleting…',
      onConfirm: function () {
        return change(post(url, {}), [card.getAttribute('data-id')], function (now) { return now === null; },
          { message: 'Deleted.' }).then(function (data) {
          closePopover(true);
          removeCard(card, { toAnchor: anchor });
          toast(data.message || 'Deleted.');
          return data;
        });
      }
    });
  }

  /* ---------- Bulk actions ---------- */
  function runBulkDelete(picked, anchor) {
    var count = picked.length;
    openConfirm({
      anchor: anchor,
      title: 'Delete ' + count + ' ' + (count === 1 ? unit : unit + 's') + '?',
      messageHtml: 'The selected ' + count + ' ' + (count === 1 ? unit : unit + 's') + ' will be permanently removed from NAMETS. This cannot be undone.',
      confirmLabel: 'Delete ' + count,
      busyLabel: 'Deleting…',
      onConfirm: function () {
        var ids = picked.map(function (c) { return c.value; });
        return change(post(window.location.pathname + window.location.search, {
          action: 'bulk',
          bulk_action: 'delete',
          ids: ids
        }), ids, function (now) { return now === null; }, { message: 'Deleted.' }).then(function (data) {
          closePopover(true);
          var targets = picked.map(function (c) { return c.closest('[data-xl-card]'); }).filter(Boolean);
          targets.forEach(function (card) { removeCard(card, {}); });
          if (bulkSelect) bulkSelect.value = '';
          syncSelection();
          toast(data.message || 'Deleted.');
          return data;
        });
      }
    });
  }

  function runBulkToggle(action, picked) {
    if (!bulkApply) return;
    var original = bulkApply.innerHTML;
    bulkApply.disabled = true;
    bulkApply.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    var chosen = picked.map(function (c) { return c.value; });
    var on = action === 'activate';
    change(post(window.location.pathname + window.location.search, {
      action: 'bulk',
      bulk_action: action,
      ids: chosen
    }), chosen, function (now) { return now === on; }, { ids: chosen, is_active: on, message: 'Updated.' }).then(function (data) {
      bulkApply.innerHTML = original;
      var ids = (data.ids || []).map(String);
      var shouldLeave = activeFilter && ((activeFilter === 'active') !== !!data.is_active);
      cards().forEach(function (card) {
        if (ids.indexOf(card.getAttribute('data-id')) === -1) return;
        applyCardActive(card, !!data.is_active);
        var c = card.querySelector('[data-xl-check]');
        if (c) c.checked = false;
        if (shouldLeave) removeCard(card, {});
      });
      if (bulkSelect) bulkSelect.value = '';
      syncSelection();
      toast(data.message || 'Updated.');
    }).catch(function (err) {
      bulkApply.innerHTML = original;
      syncSelection();
      toast(err.message, true);
    });
  }

  /* ---------- Events ---------- */
  if (selectAll) {
    selectAll.addEventListener('change', function () {
      checks().forEach(function (c) { c.checked = selectAll.checked; });
      syncSelection();
    });
  }

  root.addEventListener('change', function (ev) {
    var check = ev.target.closest ? ev.target.closest('[data-xl-check]') : null;
    if (check) { syncSelection(); return; }

    var toggle = ev.target.closest ? ev.target.closest('[data-xl-toggle]') : null;
    if (!toggle) return;
    var card = toggle.closest('[data-xl-card]');
    if (!card) return;
    setActive(card, toggle);
  });

  /* The switch moves at once. Flicking it again while the first change is on
     its way is fine: the last position is the one that is saved. */
  function setActive(card, toggle) {
    var desired = toggle.checked;
    applyCardActive(card, desired);
    if (card.xlBusy) return;
    card.xlBusy = true;
    card.classList.add('is-saving');
    var id = card.getAttribute('data-id');
    change(post(window.location.pathname + window.location.search, {
      action: 'toggle', id: id, is_active: desired ? 'true' : 'false'
    }), [id], function (now) { return now === desired; }, {
      is_active: desired, message: desired ? 'Now active.' : 'Now hidden.'
    }).then(function (data) {
      done();
      if (toggle.checked !== desired) { setActive(card, toggle); return; }
      applyCardActive(card, !!data.is_active);
      toast(data.message || 'Updated.');
      if (activeFilter && ((activeFilter === 'active') !== !!data.is_active)) {
        removeCard(card, { toAnchor: toggle });
      }
    }).catch(function (err) {
      done();
      applyCardActive(card, !desired);
      toast(err.message, true);
    });
    function done() { card.xlBusy = false; card.classList.remove('is-saving'); }
  }

  if (bulkForm) {
    bulkForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var action = bulkSelect ? bulkSelect.value : '';
      var picked = selectedChecks();
      if (!picked.length) { toast('Select at least one ' + unit + ' first.', true); return; }
      if (!action) { toast('Choose a bulk action first.', true); if (bulkSelect) bulkSelect.focus(); return; }
      if (action === 'delete') {
        runBulkDelete(picked, bulkApply);
      } else if (action === 'activate' || action === 'deactivate') {
        runBulkToggle(action, picked);
      }
    });
  }

  root.addEventListener('click', function (ev) {
    var del = ev.target.closest ? ev.target.closest('[data-xl-delete]') : null;
    if (del) {
      ev.preventDefault();
      ev.stopPropagation();
      openDeleteConfirm(del, del.closest('[data-xl-card]'));
      return;
    }
    if (ev.target.closest && ev.target.closest('a,button,input,label,select,textarea,[data-xl-delete]')) return;
    var card = ev.target.closest ? ev.target.closest('[data-xl-card]') : null;
    if (!card) return;
    var url = card.getAttribute('data-edit-url');
    if (url) window.location.href = url;
  });

  syncSelection();
  syncCount();
})();
