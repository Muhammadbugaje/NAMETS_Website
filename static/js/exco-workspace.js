/* NAMETS EXCO workspace — page modules. Loaded after exco-core.js. */
(function () {
  'use strict';
  var XW = window.ExcoWorkspace || window.XW;
  if (!XW) return;
  var esc = XW.esc;
  var api = XW.api;
  var $ = XW.$;
  var $$ = XW.$all;

  function q(sel, root) { return (root || document).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function icon(name) { return '<i class="' + XW.iconClass(name) + '" aria-hidden="true"></i>'; }
  function initials(name) { return XW.initials(name); }
  function empty(ico, title, text) {
    return '<div class="xw-empty"><span class="ico">' + icon(ico) + '</span><strong>' +
      esc(title) + '</strong><span>' + esc(text) + '</span></div>';
  }
  /* Ties each field's visible label to its control, so a tap on the label
     focuses the field and a screen reader can say what it is for. */
  var fieldCount = 0, labelTimer = 0;
  function tieLabels() {
    labelTimer = 0;
    qa('.xw-field > label:not([for])').forEach(function (label) {
      if (label.querySelector('input,select,textarea')) return;
      var control = label.parentNode.querySelector('input:not([type=hidden]),select,textarea');
      if (!control || (control.labels && control.labels.length)) return;
      if (!control.id) control.id = 'xw-control-' + (++fieldCount);
      label.htmlFor = control.id;
    });
    qa('input.xw-input[placeholder]:not([aria-label])').forEach(function (control) {
      if (!control.labels || !control.labels.length) control.setAttribute('aria-label', control.placeholder);
    });
  }
  new MutationObserver(function () {
    if (!labelTimer) labelTimer = setTimeout(tieLabels, 120);
  }).observe(document.documentElement, { childList: true, subtree: true });
  tieLabels();

  function skeleton(rows) {
    var out = '';
    for (var i = 0; i < (rows || 3); i++) {
      out += '<div class="xw-skeleton"><div class="xw-sk-row w40"></div><div class="xw-sk-row w80"></div><div class="xw-sk-row w60"></div></div>';
    }
    return out;
  }
  function stat(label, value, ico, tone) {
    return '<article class="xw-stat ' + (tone || '') + '">' +
      '<div class="xw-stat-head"><span class="xw-stat-icon">' + icon(ico) + '</span></div>' +
      '<div class="xw-stat-body"><strong class="xw-stat-value">' + esc(value) + '</strong>' +
      '<span class="xw-stat-label">' + esc(label) + '</span></div></article>';
  }
  function badge(text, tone) {
    return '<span class="xw-badge ' + (tone || '') + '">' + esc(text) + '</span>';
  }
  function setQuery(params) {
    var url = new URL(location.href);
    Object.keys(params).forEach(function (key) {
      var value = params[key];
      if (value === null || value === undefined || value === '') url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    });
    history.replaceState({}, '', url.pathname + (url.search ? url.search : ''));
  }
  function readQuery(name) {
    return new URL(location.href).searchParams.get(name) || '';
  }
  function debounce(fn, wait) { return XW.debounce(fn, wait); }
  function fmtDate(v) { return XW.fmtDate(v); }
  function fmtDateTime(v) { return XW.fmtDateTime(v); }
  function timeAgo(v) { return XW.timeAgo(v); }
  function userLine(u, cls) {
    if (!u) return '<span class="xw-muted">Unassigned</span>';
    return '<span class="xw-user-line">' + XW.avatarHtml(u, 'sm') + '<span>' + esc(u.name || u.email) +
      (u.title ? '<small>' + esc(u.title) + '</small>' : '') + '</span></span>';
  }
  function newClientId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    } catch (e) {}
    return 'cid-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
  }
  function readFileAsDataUrlSafe(file) {
    return XW.readFileAsDataUrl(file);
  }
  function modalError(handle, message) {
    return XW.errorModal({ friendly: XW.stripHtml(String(message || 'Something went wrong.')) });
  }
  function fieldNotice(message, title) {
    return XW.errorModal({ friendly: String(message || 'Please check the details and try again.') },
      { title: title || 'Please check this', autoDismiss: 5000 });
  }

  /* ====================================================================== */
  /*  MESSAGES                                                              */
  /* ====================================================================== */
  function initMessages(root) {
    var shell = q('.xw-msg-shell', root);
    if (!shell) return;
    var threadList = q('[data-thread-list]', root);
    var conv = q('[data-conversation]', root);
    var convHead = q('[data-conv-head]', root);
    var scroll = q('[data-msg-scroll]', root);
    var composer = q('[data-composer]', root);
    var input = q('[data-msg-input]', root);
    var fileInput = q('[data-msg-files]', root);
    var fileStrip = q('[data-msg-file-strip]', root);
    var sendBtn = q('[data-msg-send]', root);
    var search = q('[data-thread-search]', root);
    var newBtn = q('[data-new-thread]', root);
    var state = {
      threads: [], contacts: [], active: null, detail: null, pending: [],
      outbox: {}, cache: {}, latest: {}, pinned: true,
      booted: false, threadsLoading: false, activeBusy: null,
      activeLoadSeq: 0, done: false, notifiedOffline: false
    };
    var threadsSig = '';
    var messagesSig = '';
    var contactsSeq = 0;

    function threadName(t) {
      return t ? (t.title || t.subject || 'Conversation') : 'Conversation';
    }
    function renderThreads(force) {
      if (!threadList) return;
      if (!state.threads.length) {
        if (force || state.booted || threadsSig !== 'empty') {
          threadsSig = 'empty';
          threadList.innerHTML = state.booted
            ? empty('fa-comments', 'No conversations yet', 'Start a conversation with a member or an office.')
            : skeleton(3).replace(/xw-skeleton/g, 'xw-skeleton');
        }
        return;
      }
      var needle = (search && search.value || '').trim().toLowerCase();
      var rows = state.threads.filter(function (t) {
        if (!needle) return true;
        var hay = [t.title, t.subtitle, (t.last_message || {}).body].join(' ').toLowerCase();
        return hay.indexOf(needle) !== -1;
      });
      var sig = state.active + '|' + needle + '|' + rows.map(function (t) {
        var last = t.last_message || {};
        return [t.id, t.title, t.subtitle, last.id, last.body, t.unread_count,
          t.last_message_at, t.participants && t.participants[0] && t.participants[0].name].join('~');
      }).join('||');
      if (!force && sig === threadsSig) return;
      threadsSig = sig;
      if (!rows.length) {
        threadList.innerHTML = empty('fa-magnifying-glass', 'No matches', 'Try another name or keyword.');
        return;
      }
      threadList.innerHTML = rows.map(function (t) {
        var last = t.last_message || {};
        var other = { name: threadName(t), photo: t.photo || '' };
        return '<button type="button" class="xw-thread-item' + (state.active === t.id ? ' active' : '') +
          (t.unread_count ? ' unread' : '') + '" data-thread-id="' + t.id + '">' +
          XW.avatarHtml(other || { name: threadName(t) }, 'md') +
          '<span class="xw-thread-body"><span class="xw-thread-top"><strong class="xw-thread-title">' +
          esc(threadName(t)) + '</strong><span class="xw-thread-time">' + esc(timeAgo(t.last_message_at)) +
          '</span></span><span class="xw-thread-sub">' + esc(t.subtitle || t.kind_label || '') +
          '</span><span class="xw-thread-meta"><span class="xw-thread-preview">' +
          (last.sender_name ? esc(last.sender_name) + ': ' : '') +
          esc(last.body || 'No messages yet') + '</span>' +
          (t.unread_count ? '<span class="xw-thread-unread">' + t.unread_count + '</span>' : '') +
          '</span></span></button>';
      }).join('');
    }
    function renderHead(t) {
      if (!convHead) return;
      if (!t || !t.id) {
        convHead.innerHTML = '<div class="xw-conv-title"><strong>Messages</strong><small>Select a conversation</small></div>';
        return;
      }
      var other = { name: threadName(t), photo: t.photo || '' };
      convHead.innerHTML =
        '<button type="button" class="xw-back-btn" data-msg-back aria-label="Back to conversations">' +
        icon('fa-arrow-left') + '</button>' + XW.avatarHtml(other, 'md') +
        '<div class="xw-conv-title"><strong>' + esc(threadName(t)) + '</strong><small>' +
        esc(t.subtitle || t.kind_label || '') + '</small></div>' +
        '<div class="xw-conv-actions">' + badge(t.kind === 'group' ? 'Group' : 'Direct', 'muted') + '</div>';
    }
    function attachmentHtml(a) {
      return '<a class="xw-attachment" href="/api/v1/messages/attachments/' + a.id + '" download>' +
        icon('fa-paperclip') + '<span><strong>' + esc(a.filename) + '</strong><small>' +
        esc(XW.fmtSize(a.size)) + '</small></span></a>';
    }
    function messageHtml(m, prev) {
      var mine = !!m.is_mine;
      var sender = (m.sender && typeof m.sender === 'object')
        ? m.sender : { name: m.sender_name || 'Member' };
      var prevSender = prev && prev.sender && typeof prev.sender === 'object'
        ? prev.sender : (prev ? { name: prev.sender_name || '' } : null);
      var day = XW.dayLabel(m.created_at);
      var prevDay = prev ? XW.dayLabel(prev.created_at) : '';
      var out = '';
      if (day !== prevDay) out += '<div class="xw-day-sep"><span>' + esc(day) + '</span></div>';
      var showSender = !mine && (!prev || !prevSender || prev.is_mine ||
        String(prevSender.id || prevSender.name || '') !== String(sender.id || sender.name || ''));
      var meta = m.sending ? ' · sending…' : (m.failed ? ' · not sent' : '');
      out += '<div class="xw-bubble-row' + (mine ? ' mine' : '') + '" data-message-id="' + esc(m.id) + '"' +
        (m.clientId ? ' data-client-id="' + esc(m.clientId) + '"' : '') + '>' +
        (!mine ? XW.avatarHtml(sender, 'sm') : '') +
        '<div class="xw-bubble' + (mine ? ' mine' : '') + (m.sending ? ' sending' : '') + (m.failed ? ' failed' : '') + '">' +
        (showSender ? '<span class="xw-bubble-sender">' + esc(sender.name || 'Member') + '</span>' : '') +
        (m.body ? '<div class="xw-bubble-text">' + esc(m.body).replace(/\n/g, '<br>') + '</div>' : '') +
        (m.attachments && m.attachments.length ? '<div class="xw-bubble-attachments">' +
          m.attachments.map(function (a) {
            return a.id ? attachmentHtml(a) : '<span class="xw-attachment">' + icon('fa-paperclip') +
              '<span><strong>' + esc(a.filename) + '</strong><small>uploading…</small></span></span>';
          }).join('') + '</div>' : '') +
        '<span class="xw-bubble-meta">' + esc(fmtDateTime(m.created_at)) + meta +
        (m.failed ? ' <button type="button" class="xw-bubble-retry" data-retry-msg="' + esc(m.clientId || m.id) +
          '">' + icon('fa-rotate-right') + ' Retry</button>' : '') + '</span></div></div>';
      return out;
    }
    function activeOutbox() {
      return state.outbox[state.active] || [];
    }
    function visibleMessages() {
      var rows = ((state.detail && state.detail.messages) || []).slice();
      var pending = activeOutbox();
      if (!pending.length) return rows;
      var seen = {};
      var seenClient = {};
      rows.forEach(function (m) {
        if (m.id != null) seen[m.id] = true;
        if (m.client_id) seenClient[m.client_id] = true;
        if (m.clientId) seenClient[m.clientId] = true;
      });
      return rows.concat(pending.filter(function (m) {
        return !seen[m.id] && !(m.clientId && seenClient[m.clientId]);
      }));
    }
    function renderMessages(forceBottom) {
      if (!scroll) return;
      if (!state.active) {
        messagesSig = 'empty';
        scroll.innerHTML = '<div class="xw-conv-empty">' + icon('fa-comments') +
          '<strong>Choose a conversation</strong><span>Your messages stay in sync across devices.</span></div>';
        return;
      }
      var rows = visibleMessages();
      var loading = state.detail && state.detail.loading && !rows.length;
      if (loading) {
        messagesSig = 'loading';
        scroll.innerHTML = '<div class="xw-conv-loading">' + skeleton(2) + '</div>';
        return;
      }
      if (!rows.length) {
        messagesSig = 'none';
        scroll.innerHTML = '<div class="xw-conv-empty">' + icon('fa-seedling') +
          '<strong>Say salaam</strong><span>This is the beginning of your conversation.</span></div>';
        return;
      }
      var sig = rows.map(function (m) {
        return [m.id, m.sending ? 's' : '', m.failed ? 'f' : '',
          (m.body || '').length, (m.attachments || []).length].join(':');
      }).join('|');
      if (sig === messagesSig && !forceBottom) return;
      messagesSig = sig;
      scroll.innerHTML = rows.map(function (m, i) { return messageHtml(m, rows[i - 1]); }).join('');
      if (forceBottom || state.pinned) {
        scroll.scrollTop = scroll.scrollHeight;
      }
    }
    function mergeMessages(base, incoming) {
      var list = [];
      var byId = {};
      var byClient = {};
      (base || []).concat(incoming || []).forEach(function (m) {
        if (!m) return;
        // Optimistic bubbles live in state.outbox until the server echoes a
        // real numeric message (matched by client_id), never in the cache.
        if (typeof m.id === 'string') return;
        var cid = m.client_id || m.clientId || '';
        if (cid && byClient[cid] != null) {
          list[byClient[cid]] = Object.assign({}, list[byClient[cid]], m);
          return;
        }
        if (m.id != null && byId[m.id] != null) {
          list[byId[m.id]] = Object.assign({}, list[byId[m.id]], m);
          return;
        }
        var idx = list.length;
        list.push(m);
        if (m.id != null) byId[m.id] = idx;
        if (cid) byClient[cid] = idx;
      });
      list.sort(function (a, b) {
        var at = String(a.created_at || '');
        var bt = String(b.created_at || '');
        if (at !== bt) return at < bt ? -1 : 1;
        return Number(a.id || 0) - Number(b.id || 0);
      });
      return list;
    }
    function maxMessageId(rows) {
      var max = 0;
      (rows || []).forEach(function (m) {
        var n = Number(m && m.id);
        if (isFinite(n) && n > max) max = n;
      });
      return max;
    }
    function cacheThread(id, thread, messages, latestId) {
      state.cache[id] = {
        thread: thread,
        messages: messages,
        latestId: Math.max(Number(latestId || 0), maxMessageId(messages))
      };
      state.latest[id] = state.cache[id].latestId;
    }
    function renderCachedThread(id) {
      var cached = state.cache[id];
      if (cached) {
        state.detail = { thread: cached.thread, messages: cached.messages.slice(), loading: false };
        state.latest[id] = cached.latestId;
      } else {
        var thread = state.threads.find(function (t) { return t.id === id; }) ||
          { id: id, title: 'Conversation', subtitle: '', kind: 'direct' };
        state.detail = { thread: thread, messages: [], loading: true };
        state.latest[id] = 0;
      }
      renderHead(state.detail.thread);
      messagesSig = '';
      renderMessages(!!cached);
    }
    function openThread(id, push) {
      id = Number(id);
      if (!id) return;
      state.active = id;
      shell.classList.add('has-open');
      state.pinned = true;
      state.activeLoadSeq++;
      renderThreads();
      if (push) setQuery({ thread: id });
      renderCachedThread(id);
      fetchThread(id, !state.cache[id], false);
    }
    function fetchThread(id, full, quiet) {
      var seq = ++state.activeLoadSeq;
      state.activeBusy = seq;
      var after = full ? 0 : (state.latest[id] || 0);
      var url = '/messages/threads/' + id + (after ? '?after=' + after : '');
      return api(url).then(function (data) {
        if (seq !== state.activeLoadSeq || state.active !== id) return;
        var incoming = data.messages || [];
        var base = full ? [] : ((state.cache[id] && state.cache[id].messages) || []);
        var merged = mergeMessages(base, incoming);
        // If the live poller echoed a message that was previously in the
        // outbox (e.g. the POST response was lost), clear that optimistic row
        // so it never shows twice.
        if (incoming.length && (state.outbox[id] || []).length) {
          var echoed = {};
          incoming.forEach(function (m) { if (m.client_id) echoed[m.client_id] = true; });
          state.outbox[id] = state.outbox[id].filter(function (m) { return !echoed[m.clientId]; });
        }
        var latest = Math.max(Number(data.latest_id || 0), maxMessageId(merged));
        cacheThread(id, data.thread, merged, latest);
        if (state.active === id) {
          state.detail = { thread: data.thread, messages: merged, loading: false };
          renderHead(data.thread);
          renderMessages(false);
        }
        if (data.thread) {
          var idx = state.threads.findIndex(function (t) { return t.id === Number(id); });
          if (idx !== -1) state.threads[idx] = data.thread;
          else state.threads.unshift(data.thread);
          renderThreads();
        }
      }).catch(function (err) {
        if (seq !== state.activeLoadSeq || state.active !== id) return;
        if (err && /abort|cancel/i.test(err.message || '')) return;
        if (!quiet) {
          var hasCache = !!state.cache[id];
          if (!hasCache) {
            state.detail = { thread: state.detail && state.detail.thread, messages: [], loading: false };
            scroll.innerHTML = '<div class="xw-conv-empty">' + icon('fa-triangle-exclamation') +
              '<strong>Conversation could not load</strong><span>' + esc(XW.friendlyErrorText(err)) + '</span>' +
              '<button type="button" class="xw-btn subtle small" data-retry-thread="' + id + '">' +
              icon('fa-rotate-right') + ' Try again</button></div>';
            messagesSig = 'error';
            XW.errorModal(err, { title: 'Conversation could not load', autoDismiss: 6500 });
          }
        }
      }).finally(function () {
        if (state.activeBusy === seq) state.activeBusy = null;
      });
    }
    function refreshActive() {
      if (!state.active || state.activeBusy) return Promise.resolve();
      return fetchThread(state.active, false, true);
    }
    function loadThreads(silent) {
      if (state.threadsLoading) return Promise.resolve();
      state.threadsLoading = true;
      return api('/messages/threads').then(function (data) {
        state.threads = data.results || [];
        state.booted = true;
        renderThreads();
        return data;
      }).catch(function (err) {
        state.booted = state.booted || !!silent;
        if (!silent) {
          if (!state.threads.length) {
            threadsSig = 'error';
            threadList.innerHTML = '<div class="xw-conv-empty">' + icon('fa-triangle-exclamation') +
              '<strong>Conversations could not load</strong><span>' + esc(XW.friendlyErrorText(err)) + '</span>' +
              '<button type="button" class="xw-btn subtle small" data-retry-threads>' +
              icon('fa-rotate-right') + ' Try again</button></div>';
          }
          XW.errorModal(err, { title: 'Conversations could not load', autoDismiss: 6500 });
        }
      }).finally(function () { state.threadsLoading = false; });
    }
    function renderFileStrip() {
      if (!fileStrip) return;
      fileStrip.innerHTML = state.pending.map(function (f, i) {
        return '<span class="xw-file-chip">' + icon('fa-file') + '<span>' + esc(f.name) + '</span>' +
          '<button type="button" data-remove-file="' + i + '" aria-label="Remove file">' +
          icon('fa-times') + '</button></span>';
      }).join('');
    }
    function autoResize() {
      if (!input) return;
      input.style.height = 'auto';
      input.style.height = Math.min(130, Math.max(44, input.scrollHeight || 44)) + 'px';
    }
    async function deliver(threadId, optimistic, body, files) {
      optimistic.sending = true;
      optimistic.failed = false;
      if (state.active === threadId) renderMessages(false);
      try {
        // client_id makes retries idempotent: a timeout after the server
        // saved the message simply returns the existing row on retry.
        var payload = { body: body, attachments: [], client_id: optimistic.clientId || '' };
        if (files && files.length) {
          var urls = await Promise.all(files.map(function (f) { return XW.readFileAsDataUrl(f); }));
          payload.attachments = files.map(function (f, i) {
            return { filename: f.name, data_url: urls[i] };
          });
        }
        var res = await api('/messages/threads/' + threadId + '/messages', { method: 'POST', body: payload });
        var msg = res.message;
        if (msg && !msg.client_id && optimistic.clientId) msg.client_id = optimistic.clientId;
        var outbox = state.outbox[threadId] || [];
        state.outbox[threadId] = outbox.filter(function (m) { return m.clientId !== optimistic.clientId; });
        var cached = state.cache[threadId];
        if (cached) {
          cached.messages = mergeMessages(cached.messages, [msg]);
          cached.latestId = Math.max(Number(cached.latestId || 0), Number(msg.id || 0));
          state.latest[threadId] = cached.latestId;
        }
        if (state.active === threadId) {
          if (!state.detail) state.detail = { thread: null, messages: [] };
          state.detail.messages = mergeMessages(state.detail.messages || [], [msg]);
          state.detail.loading = false;
          renderMessages(false);
        }
        XW.refreshMessageBadges();
        loadThreads(true);
      } catch (err) {
        optimistic.sending = false;
        optimistic.failed = true;
        if (state.active === threadId) renderMessages(false);
        XW.errorModal(err, { title: 'Message not sent', autoDismiss: 6500 });
      }
    }
    async function send() {
      if (!state.active) return;
      var threadId = state.active;
      var body = (input.value || '').trim();
      if (!body && !state.pending.length) return;
      var files = state.pending.slice();
      var clientId = 'tmp-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
      var optimistic = {
        id: clientId, clientId: clientId, is_mine: true, sender: { name: 'You' }, body: body,
        created_at: new Date().toISOString(), attachments: files.map(function (f) {
          return { filename: f.name, size: f.size };
        }), sending: true, files: files
      };
      if (!state.outbox[threadId]) state.outbox[threadId] = [];
      state.outbox[threadId].push(optimistic);
      input.value = '';
      autoResize();
      state.pending = [];
      renderFileStrip();
      state.pinned = true;
      if (state.active === threadId) renderMessages(true);
      if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
      await deliver(threadId, optimistic, body, files);
    }
    function openComposer() {
      var picked = [];
      var mode = 'direct';
      var body = '<div class="xw-compose-tabs">' +
        '<button type="button" class="xw-tab active" data-mode="direct">' + icon('fa-user') + ' Direct</button>' +
        '<button type="button" class="xw-tab" data-mode="group">' + icon('fa-users') + ' Group</button></div>' +
        '<div class="xw-field"><label>Find people</label><input class="xw-input" data-contact-search placeholder="Search by name, email or matric number"></div>' +
        '<div class="xw-picked-chips" data-picked></div>' +
        '<div class="xw-contact-list" data-contact-list>' + skeleton(3) + '</div>' +
        '<div class="xw-field" data-group-subject hidden><label>Group subject</label>' +
        '<input class="xw-input" data-group-subject-input maxlength="180" placeholder="e.g. Welfare committee"></div>' +
        '';
      var handle = XW.openModal({
        title: 'New conversation', subtitle: 'Direct messages and group threads',
        body: body,
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-create-thread disabled>' + icon('fa-paper-plane') + ' Start conversation</button>',
        onOpen: function (h) {
          var list = q('[data-contact-list]', h.body);
          var searchEl = q('[data-contact-search]', h.body);
          var pickedEl = q('[data-picked]', h.body);
          var subjectWrap = q('[data-group-subject]', h.body);
          var go = q('[data-create-thread]', h.foot);
          var closed = false;
          var listSeq = 0;
          h.overlay.addEventListener('click', function (e) { if (e.target.closest('[data-modal-close]')) closed = true; });
          document.addEventListener('keydown', function escClose(e) {
            if (e.key === 'Escape') { closed = true; document.removeEventListener('keydown', escClose); }
          });
          function renderPicked() {
            pickedEl.innerHTML = picked.map(function (p) {
              return '<span class="xw-picked-chip">' + esc(p.name) + '<button type="button" data-unpick="' + p.id + '" aria-label="Remove">' + icon('fa-times') + '</button></span>';
            }).join('');
            go.disabled = mode === 'direct' ? picked.length !== 1 : picked.length < 1;
          }
          function renderContacts(rows) {
            if (!rows.length) { list.innerHTML = empty('fa-user-slash', 'No people found', 'Try a different search.'); return; }
            list.innerHTML = rows.map(function (u) {
              var on = picked.some(function (p) { return p.id === u.id; });
              return '<button type="button" class="xw-contact' + (on ? ' picked' : '') + '" data-contact-id="' + u.id + '">' +
                XW.avatarHtml(u, 'sm') + '<span class="txt"><strong>' + esc(u.name) + '</strong><small>' +
                esc(u.title || u.email) + '</small></span><span class="pick">' + icon(on ? 'fa-check' : 'fa-plus') + '</span></button>';
            }).join('');
          }
          function loadContacts(term) {
            var seq = ++listSeq;
            list.innerHTML = skeleton(2);
            api('/messages/contacts' + (term ? '?q=' + encodeURIComponent(term) : '')).then(function (data) {
              if (closed || seq !== listSeq) return;
              state.contacts = data.results || [];
              renderContacts(state.contacts);
            }).catch(function (err) {
              if (closed || seq !== listSeq) return;
              list.innerHTML = empty('fa-triangle-exclamation', 'Could not load people', XW.friendlyErrorText(err));
              XW.errorModal(err, { title: 'People could not load', autoDismiss: 6000 });
            });
          }
          loadContacts('');
          searchEl.addEventListener('input', debounce(function () { if (!closed) loadContacts(searchEl.value.trim()); }, 220));
          h.body.addEventListener('click', function (e) {
            var modeBtn = e.target.closest('[data-mode]');
            if (modeBtn) {
              mode = modeBtn.getAttribute('data-mode');
              qa('[data-mode]', h.body).forEach(function (b) { b.classList.toggle('active', b === modeBtn); });
              subjectWrap.hidden = mode !== 'group';
              if (mode === 'direct' && picked.length > 1) picked = picked.slice(0, 1);
              renderPicked(); renderContacts(state.contacts);
              return;
            }
            var contact = e.target.closest('[data-contact-id]');
            if (contact) {
              var id = Number(contact.getAttribute('data-contact-id'));
              var person = state.contacts.find(function (u) { return u.id === id; });
              if (!person) return;
              var at = picked.findIndex(function (p) { return p.id === id; });
              if (at !== -1) picked.splice(at, 1);
              else {
                if (mode === 'direct') picked = [person];
                else picked.push(person);
              }
              renderPicked(); renderContacts(state.contacts);
              return;
            }
            var unpick = e.target.closest('[data-unpick]');
            if (unpick) {
              var uid = Number(unpick.getAttribute('data-unpick'));
              picked = picked.filter(function (p) { return p.id !== uid; });
              renderPicked(); renderContacts(state.contacts);
            }
          });
          go.addEventListener('click', async function () {
            XW.setBusy(go, true, 'Starting…');
            try {
              var payload = mode === 'direct'
                ? { kind: 'direct', user_id: picked[0].id }
                : { kind: 'group', participant_ids: picked.map(function (p) { return p.id; }),
                    subject: (q('[data-group-subject-input]', h.body).value || '').trim() };
              var res = await api('/messages/threads', { method: 'POST', body: payload });
              h.close();
              loadThreads(true);
              if (res.thread) {
                cacheThread(res.thread.id, res.thread, [], 0);
                var idx = state.threads.findIndex(function (t) { return t.id === res.thread.id; });
                if (idx === -1) state.threads.unshift(res.thread);
                renderThreads(true);
                openThread(res.thread.id, true);
              }
            } catch (err) {
              modalError(h, XW.friendlyErrorText(err));
              XW.setBusy(go, false);
            }
          });
        }
      });
    }

    if (threadList) threadList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-thread-id]');
      if (btn) openThread(btn.getAttribute('data-thread-id'), true);
    });
    if (search) search.addEventListener('input', debounce(function () { renderThreads(true); }, 120));
    if (newBtn) newBtn.addEventListener('click', openComposer);
    if (composer) composer.addEventListener('submit', function (e) { e.preventDefault(); send(); });
    if (input) {
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
      });
      input.addEventListener('input', autoResize);
      autoResize();
    }
    if (fileInput) fileInput.addEventListener('change', function () {
      state.pending = state.pending.concat(Array.prototype.slice.call(fileInput.files || []).slice(0, 5 - state.pending.length));
      fileInput.value = '';
      renderFileStrip();
    });
    if (scroll) scroll.addEventListener('scroll', function () {
      state.pinned = (scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight) < 90;
    }, { passive: true });
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-msg-back]')) {
        shell.classList.remove('has-open');
        state.active = null; state.detail = null;
        state.activeLoadSeq++;
        setQuery({ thread: null });
        messagesSig = '';
        renderHead(null); renderMessages(); renderThreads();
        return;
      }
      var remove = e.target.closest('[data-remove-file]');
      if (remove) {
        state.pending.splice(Number(remove.getAttribute('data-remove-file')), 1);
        renderFileStrip();
        return;
      }
      if (e.target.closest('[data-retry-threads]')) {
        state.booted = false;
        threadsSig = '';
        threadList.innerHTML = skeleton(3);
        loadThreads(false).then(autoOpenInitial);
        return;
      }
      var retryThread = e.target.closest('[data-retry-thread]');
      if (retryThread) {
        var tid = Number(retryThread.getAttribute('data-retry-thread'));
        state.active = tid;
        renderCachedThread(tid);
        fetchThread(tid, true, false);
        return;
      }
      var retryMsg = e.target.closest('[data-retry-msg]');
      if (retryMsg && state.active) {
        var cid = retryMsg.getAttribute('data-retry-msg');
        var pending = state.outbox[state.active] || [];
        var failed = pending.find(function (m) { return m.clientId === cid; });
        if (failed && !failed.sending) deliver(state.active, failed, failed.body, failed.files || []);
      }
    });
    function autoOpenInitial() {
      if (state.active) return;
      var initial = readQuery('thread');
      if (initial) openThread(initial, false);
      else if (document.documentElement.getAttribute('data-device') !== 'mobile' && state.threads.length) {
        openThread(state.threads[0].id, false);
      }
    }
    loadThreads(false).then(autoOpenInitial);
    api('/messages/contacts').then(function (d) { state.contacts = d.results || []; }).catch(function () {});
    XW.poll(function () {
      if (state.done) return Promise.resolve();
      return loadThreads(true).then(function () { return refreshActive(); });
    }, 5000);
    XW.onCleanup(function () { state.done = true; state.activeLoadSeq++; });
  }

  /* ====================================================================== */
  /*  WORK DESK / TASKS                                                     */
  /* ====================================================================== */
  function initTasks(root) {
    var board = q('[data-task-board]', root);
    if (!board) return;
    var statsEl = q('[data-task-stats]', root);
    var searchEl = q('[data-task-search]', root);
    var priorityEl = q('[data-task-priority]', root);
    var scopeEl = q('[data-task-scope]', root);
    var newBtn = q('[data-task-new]', root);
    var importBtn = q('[data-task-import]', root);
    var exportBtn = q('[data-task-export]', root);
    var templateBtn = q('[data-task-template]', root);
    var colPicker = q('[data-task-col-picker]', root);
    var colLabel = q('[data-task-col-trigger-label]', root);
    var colIcon = q('[data-task-col-trigger-icon]', root);
    var state = { rows: [], meta: null, people: [], loading: true, col: 'all', filters: { q: '', priority: '', scope: '' } };
    var boardSig = '', statsSig = '', loadingPromise = null;
    var COLUMNS = [
      { key: 'pending', label: 'To do', dot: 'pending', icon: 'fa-inbox' },
      { key: 'in_progress', label: 'In progress', dot: 'progress', icon: 'fa-spinner' },
      { key: 'completed', label: 'Completed', dot: 'done', icon: 'fa-circle-check' },
      { key: 'cancelled', label: 'Cancelled', dot: 'muted', icon: 'fa-ban' }
    ];

    function priorityBadge(t) {
      return '<span class="xw-prio ' + esc(t.priority) + '">' + esc(t.priority_label || t.priority) + '</span>';
    }
    function dueLabel(t) {
      if (!t.deadline) return '<span class="xw-muted">No deadline</span>';
      var late = t.is_overdue && t.status !== 'completed' && t.status !== 'cancelled';
      return '<span class="' + (late ? 'xw-danger-text' : '') + '">' + icon('fa-clock') + ' ' +
        esc(fmtDate(t.deadline)) + '</span>';
    }
    function renderStats() {
      if (!statsEl) return;
      var s = (state.meta && state.meta.stats) || {};
      var sig = [s.pending, s.in_progress, s.overdue, s.completed].join('|');
      if (sig === statsSig) return;
      statsSig = sig;
      statsEl.innerHTML =
        stat('Open tasks', (Number(s.pending || 0) + Number(s.in_progress || 0)), 'fa-list-check', '') +
        stat('In progress', s.in_progress || 0, 'fa-spinner', 'info') +
        stat('Overdue', s.overdue || 0, 'fa-triangle-exclamation', 'warn') +
        stat('Completed', s.completed || 0, 'fa-circle-check', 'gold');
    }
    function filtered() {
      var f = state.filters;
      return state.rows.filter(function (t) {
        if (f.priority && t.priority !== f.priority) return false;
        if (f.scope === 'mine' && !(t.assigned_to && t.assigned_to.id)) return false;
        if (f.scope === 'office' && !t.assigned_office) return false;
        if (f.scope === 'overdue' && !t.is_overdue) return false;
        if (f.q) {
          var hay = [t.title, t.description, t.assignee_label, t.category_label].join(' ').toLowerCase();
          if (hay.indexOf(f.q.toLowerCase()) === -1) return false;
        }
        return true;
      });
    }
    function card(t) {
      var done = t.status === 'completed';
      return '<article class="xw-task-card' + (t.is_overdue && !done ? ' is-overdue' : '') +
        '" draggable="true" data-task-id="' + t.id + '" tabindex="0" role="button" aria-label="Open task ' + esc(t.title) + '">' +
        '<div class="xw-task-top">' + priorityBadge(t) +
        (t.has_proof ? '<span class="xw-badge success" title="Completion proof attached">' + icon('fa-paperclip') + '</span>' : '') +
        '</div><strong class="xw-task-title">' + esc(t.title) + '</strong>' +
        (t.description ? '<p class="xw-task-desc">' + esc(t.description).slice(0, 150) + '</p>' : '') +
        '<div class="xw-task-meta">' + userLine(t.assigned_to || { name: t.assignee_label, title: t.assigned_office ? t.assigned_office.name : '' }) + '</div>' +
        '<div class="xw-task-foot"><span class="xw-task-due">' + dueLabel(t) + '</span>' +
        '<span class="xw-badge muted">' + esc(t.category_label || t.category) + '</span></div>' +
        '<div class="xw-progress" title="' + t.progress + '% complete"><i style="width:' + t.progress + '%"></i></div>' +
        '</article>';
    }
    function paintColTrigger() {
      var meta = COLUMNS.filter(function (c) { return c.key === state.col; })[0];
      if (colLabel) colLabel.textContent = meta ? meta.label : 'All columns';
      if (colIcon) colIcon.className = 'fas ' + (meta ? meta.icon : 'fa-table-columns');
    }
    function openColPicker() {
      var rows = filtered();
      var opts = [{ value: 'all', label: 'All columns', description: 'See every status stacked together', icon: 'fa-table-columns', count: rows.length }];
      COLUMNS.forEach(function (col) {
        var n = rows.filter(function (t) { return t.status === col.key; }).length;
        var desc = col.key === 'pending' ? 'Tasks waiting to start' : col.key === 'in_progress' ? 'Work currently underway' : col.key === 'completed' ? 'Finished tasks' : 'Cancelled tasks';
        opts.push({ value: col.key, label: col.label, description: desc, icon: col.icon, count: n });
      });
      XW.openPicker({
        eyebrow: 'Work Desk', title: 'Choose a task column', subtitle: 'Focus on one status or see every column together.',
        icon: 'fa-table-columns', value: state.col, searchable: false, options: opts,
        onSelect: function (value) { state.col = value; paintColTrigger(); renderBoard(); }
      });
    }
    function renderBoard() {
      if (!board) return;
      paintColTrigger();
      var rows = filtered();
      var cols = COLUMNS.filter(function (col) { return state.col === 'all' || state.col === col.key; });
      board.classList.toggle('is-filtered', state.col !== 'all');
      var sig = state.col + '|' + JSON.stringify(state.filters) + '|' + rows.map(function (t) {
        return [t.id, t.status, t.progress, t.priority, t.title, t.deadline, t.is_overdue,
          t.assignee_label, t.assigned_to && t.assigned_to.id, t.has_proof,
          t.assigned_office && t.assigned_office.id].join('~');
      }).join('||');
      if (sig === boardSig) return;
      boardSig = sig;
      board.innerHTML = cols.map(function (col) {
        var items = rows.filter(function (t) { return t.status === col.key; });
        return '<section class="xw-task-col" data-task-col="' + col.key + '">' +
          '<header class="xw-task-col-head"><span class="dot ' + col.dot + '"></span><strong>' +
          esc(col.label) + '</strong><span class="count">' + items.length + '</span></header>' +
          '<div class="xw-task-col-body">' +
          (items.length ? items.map(card).join('') : '<p class="xw-task-col-empty">' + (state.col === 'all' ? 'Drop tasks here' : 'No tasks in this column') + '</p>') +
          '</div></section>';
      }).join('');
    }
    function render() {
      renderStats();
      renderBoard();
      var canManage = state.meta && state.meta.can_manage;
      if (newBtn) newBtn.hidden = !canManage;
      if (importBtn) importBtn.hidden = !canManage;
      if (exportBtn) exportBtn.hidden = !canManage;
      if (templateBtn) templateBtn.hidden = !canManage;
    }
    function load(silent) {
      if (loadingPromise && silent) return loadingPromise;
      if (!silent) { boardSig = ''; board.innerHTML = skeleton(2); }
      var run = api('/tasks?limit=300&meta=1').then(function (data) {
        if (!data.meta) {
          return api('/tasks/meta').then(function (meta) { data.meta = meta; return data; });
        }
        return data;
      }).then(function (data) {
        state.rows = data.results || [];
        state.meta = data.meta;
        state.loading = false;
        render();
        if (!silent) {
          var deep = readQuery('task');
          if (deep) {
            var found = state.rows.find(function (t) { return String(t.id) === String(deep); });
            if (found) openTask(found);
          }
        }
      }).catch(function (err) {
        state.loading = false;
        if (!silent) {
          boardSig = '';
          board.innerHTML = '<div class="xw-empty"><span class="ico">' + icon('fa-triangle-exclamation') +
            '</span><strong>Work Desk could not load</strong><span>' + esc(XW.friendlyErrorText(err)) +
            '</span><button type="button" class="xw-btn subtle small" data-task-retry>' +
            icon('fa-rotate-right') + ' Try again</button></div>';
          XW.errorModal(err, { title: 'Work Desk could not load', autoDismiss: 6500 });
        }
      }).finally(function () {
        if (loadingPromise === run) loadingPromise = null;
      });
      loadingPromise = run;
      return run;
    }
    function refreshPeople() {
      if (state.people.length) return Promise.resolve(state.people);
      return api('/tasks/people').then(function (data) {
        state.people = data.results || [];
        return state.people;
      }).catch(function () { return []; });
    }
    function taskForm(t, canEdit) {
      t = t || {};
      var assigneeId = t.assigned_to && t.assigned_to.id ? t.assigned_to.id : '';
      var officeId = t.assigned_office && t.assigned_office.id ? t.assigned_office.id : '';
      var statuses = (state.meta && state.meta.statuses) || [];
      var priorities = (state.meta && state.meta.priorities) || [];
      var categories = (state.meta && state.meta.categories) || [];
      var offices = (state.meta && state.meta.offices) || [];
      var dis = canEdit ? '' : ' disabled';
      function opts(rows, value) {
        return rows.map(function (o) {
          return '<option value="' + esc(o.value) + '"' + (String(o.value) === String(value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
        }).join('');
      }
      var peopleOpts = state.people.map(function (p) {
        return '<option value="' + p.id + '"' + (String(p.id) === String(assigneeId) ? ' selected' : '') + '>' +
          esc(p.name) + (p.title ? ' · ' + esc(p.title) : '') + '</option>';
      }).join('');
      return '<div class="xw-form-grid" data-task-form>' +
        '<div class="xw-field span-2"><label>Task title</label><input class="xw-input" name="title" maxlength="200" required value="' + esc(t.title || '') + '"' + dis + '></div>' +
        '<div class="xw-field span-2"><label>Description</label><textarea class="xw-textarea" name="description" rows="4"' + dis + '>' + esc(t.description || '') + '</textarea></div>' +
        '<div class="xw-field"><label>Assign to person</label><select class="xw-select" name="assigned_to"' + dis + '><option value="">— None —</option>' + peopleOpts + '</select></div>' +
        '<div class="xw-field"><label>…or to an office</label><select class="xw-select" name="assigned_office"' + dis + '><option value="">— None —</option>' +
        offices.map(function (o) { return '<option value="' + o.id + '"' + (String(o.id) === String(officeId) ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="xw-field"><label>Deadline</label><input class="xw-input" type="datetime-local" name="deadline" value="' + esc(XW.toLocalInput(t.deadline)) + '"' + dis + '></div>' +
        '<div class="xw-field"><label>Priority</label><select class="xw-select" name="priority"' + dis + '>' + opts(priorities, t.priority || 'medium') + '</select></div>' +
        '<div class="xw-field"><label>Category</label><select class="xw-select" name="category"' + dis + '>' + opts(categories, t.category || 'general') + '</select></div>' +
        '<div class="xw-field"><label>Status</label><select class="xw-select" name="status"' + dis + '>' + opts(statuses, t.status || 'pending') + '</select></div>' +
        '<div class="xw-field"><label>Progress <span data-progress-label>' + (t.progress || 0) + '%</span></label><input class="xw-input" type="range" min="0" max="100" step="5" name="progress" value="' + (t.progress || 0) + '"' + dis + '></div>' +
        '</div>' +
        (t.id ? '<div class="xw-task-proof-row"><span>' + icon('fa-paperclip') + ' Completion proof</span>' +
          (t.has_proof ? '<a class="xw-btn ghost small" href="/api/v1/tasks/' + t.id + '/proof">Download proof</a>' : '<span class="xw-muted">None attached</span>') +
          (canEdit ? '<label class="xw-btn subtle small">Upload proof<input type="file" data-task-proof hidden></label>' : '') +
          '</div>' : '');
    }
    function openTask(t) {
      var isNew = !t || !t.id;
      var draftClientId = isNew ? newClientId() : '';
      refreshPeople().then(function () {
        var canEdit = isNew ? true : !!t.can_edit;
        var handle = XW.openModal({
          title: isNew ? 'New task' : (t.title || 'Task'),
          subtitle: isNew ? 'Assign work to a person or an office' : (t.status_label + ' · ' + t.assignee_label),
          size: 'wide',
          body: taskForm(t, canEdit),
          footer: '<button type="button" class="xw-btn ghost" data-modal-close>Close</button>' +
            (t && t.can_delete ? '<button type="button" class="xw-btn danger" data-task-delete>' + icon('fa-trash') + ' Delete</button>' : '') +
            (!isNew && t.status !== 'completed' && t.can_complete ? '<button type="button" class="xw-btn subtle" data-task-complete>' + icon('fa-check') + ' Mark complete</button>' : '') +
            (canEdit ? '<button type="button" class="xw-btn primary" data-task-save>' + icon('fa-floppy-disk') + ' Save task</button>' : ''),
          onOpen: function (h) {
            var form = q('[data-task-form]', h.body);
            var range = q('input[name="progress"]', form);
            if (range) range.addEventListener('input', function () {
              var lbl = q('[data-progress-label]', form);
              if (lbl) lbl.textContent = range.value + '%';
            });
            var proofInput = q('[data-task-proof]', h.body);
            if (proofInput) proofInput.addEventListener('change', async function () {
              if (!proofInput.files.length) return;
              var fd = new FormData();
              fd.append('proof', proofInput.files[0]);
              XW.setBusy(q('[data-task-save]', h.foot), true, 'Uploading…');
              try {
                await api('/tasks/' + t.id + '/proof', { method: 'POST', body: fd });
                XW.toast('Proof uploaded.', 'success');
                h.close(); load(true);
              } catch (err) { modalError(h, XW.friendlyErrorText(err)); XW.setBusy(q('[data-task-save]', h.foot), false); }
            });
            var saveBtn = q('[data-task-save]', h.foot);
            if (saveBtn) saveBtn.addEventListener('click', async function () {
              var data = {
                title: (q('[name="title"]', form).value || '').trim(),
                description: (q('[name="description"]', form).value || '').trim(),
                assigned_to: q('[name="assigned_to"]', form).value || '',
                assigned_office: q('[name="assigned_office"]', form).value || '',
                deadline: q('[name="deadline"]', form).value ? new Date(q('[name="deadline"]', form).value).toISOString() : '',
                priority: q('[name="priority"]', form).value,
                category: q('[name="category"]', form).value,
                status: q('[name="status"]', form).value,
                progress: Number(q('[name="progress"]', form).value || 0)
              };
              if (!data.title) { modalError(h, 'Give the task a title.'); return; }
              if (!data.assigned_to && !data.assigned_office) { modalError(h, 'Assign the task to a person or an office.'); return; }
              if (data.assigned_to && data.assigned_office) { modalError(h, 'Choose a person OR an office, not both.'); return; }
              if (!isNew) data.id = t.id;
              else data.client_id = draftClientId;
              XW.setBusy(saveBtn, true, 'Saving…');
              try {
                await api('/tasks', { method: 'POST', body: data });
                h.close();
                XW.toast(isNew ? 'Task created.' : 'Task updated.', 'success');
                load(true);
              } catch (err) {
                var msg = XW.friendlyErrorText(err);
                if (!err || !err.status || Number(err.status) >= 500) {
                  msg += ' Your task details are still here — press Save task to retry safely.';
                }
                modalError(h, msg);
                XW.setBusy(saveBtn, false);
              }
            });
            var completeBtn = q('[data-task-complete]', h.foot);
            if (completeBtn) completeBtn.addEventListener('click', async function () {
              XW.setBusy(completeBtn, true, 'Completing…');
              try {
                await api('/tasks/' + t.id + '/status', { method: 'POST', body: { status: 'completed', progress: 100 } });
                h.close(); XW.toast('Task completed.', 'success'); load(true);
              } catch (err) { modalError(h, XW.friendlyErrorText(err)); XW.setBusy(completeBtn, false); }
            });
            var deleteBtn = q('[data-task-delete]', h.foot);
            if (deleteBtn) deleteBtn.addEventListener('click', async function () {
              var yes = await XW.confirm({ title: 'Delete task', message: 'Delete “' + t.title + '”? This cannot be undone.', danger: true, confirmText: 'Delete' });
              if (!yes) return;
              XW.setBusy(deleteBtn, true, 'Deleting…');
              try {
                await api('/tasks/' + t.id + '/delete', { method: 'POST' });
                h.close(); XW.toast('Task deleted.', 'success'); load(true);
              } catch (err) { modalError(h, XW.friendlyErrorText(err)); XW.setBusy(deleteBtn, false); }
            });
          }
        });
      });
    }
    function setStatus(id, status) {
      var t = state.rows.find(function (r) { return r.id === Number(id); });
      if (!t || t.status === status) return;
      var previous = t.status;
      t.status = status;
      if (status === 'completed') t.progress = 100;
      renderBoard();
      api('/tasks/' + id + '/status', { method: 'POST', body: { status: status, progress: status === 'completed' ? 100 : t.progress } })
        .then(function () { XW.toast('Task moved to ' + status.replace('_', ' ') + '.', 'success'); load(true); })
        .catch(function (err) { t.status = previous; renderBoard(); XW.toastError(err); });
    }
    function openImport() {
      var handle = XW.openModal({
        title: 'Import tasks from CSV', subtitle: 'Preview first — nothing is written until you confirm.',
        body: '<div class="xw-alert info">' + icon('fa-circle-info') +
          '<span>Columns: title, description, assigned_to_email, assigned_office, deadline, priority, category, status, progress. Download the template if you are unsure.</span></div>' +
          '<div class="xw-field"><label>CSV file</label><input class="xw-input" type="file" accept=".csv,text/csv" data-import-file></div>' +
          '<div class="xw-field"><label>If a task already exists</label><select class="xw-select" data-import-mode>' +
          '<option value="merge">Import anyway</option><option value="skip">Skip duplicates</option></select></div>' +
          '<div data-import-preview></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn subtle" data-import-preview-btn>' + icon('fa-eye') + ' Preview</button>' +
          '<button type="button" class="xw-btn primary" data-import-confirm disabled>' + icon('fa-file-import') + ' Import tasks</button>',
        onOpen: function (h) {
          var token = '';
          var fileEl = q('[data-import-file]', h.body);
          var modeEl = q('[data-import-mode]', h.body);
          var previewEl = q('[data-import-preview]', h.body);
          var previewBtn = q('[data-import-preview-btn]', h.foot);
          var confirmBtn = q('[data-import-confirm]', h.foot);
          previewBtn.addEventListener('click', async function () {
            if (!fileEl.files.length) { modalError(h, 'Choose a CSV file first.'); return; }
            var fd = new FormData();
            fd.append('file', fileEl.files[0]);
            XW.setBusy(previewBtn, true, 'Reading…');
            try {
              var res = await api('/tasks/import/preview', { method: 'POST', body: fd });
              token = res.token;
              var p = res.preview || {};
              previewEl.innerHTML = '<div class="xw-preview-stat"><strong>' + (p.valid || 0) + '</strong><span>ready</span></div>' +
                '<div class="xw-preview-stat"><strong>' + (p.invalid || 0) + '</strong><span>need attention</span></div>' +
                (p.errors && p.errors.length ? '<div class="xw-alert warn">' + icon('fa-triangle-exclamation') +
                  '<span>' + p.errors.slice(0, 5).map(function (x) { return esc(x.title || '') + ': ' + esc((x.errors || []).join(', ')); }).join('<br>') + '</span></div>' : '');
              confirmBtn.disabled = !(p.valid > 0);
              XW.toast('Preview ready.', 'success');
            } catch (err) { modalError(h, XW.friendlyErrorText(err)); }
            finally { XW.setBusy(previewBtn, false); }
          });
          confirmBtn.addEventListener('click', async function () {
            XW.setBusy(confirmBtn, true, 'Importing…');
            try {
              var res = await api('/tasks/import/confirm', { method: 'POST', body: { token: token, mode: modeEl.value } });
              h.close();
              var r = res.result || {};
              XW.toast('Imported ' + (r.inserted || 0) + ' tasks' + (r.skipped ? ', skipped ' + r.skipped : '') + '.', 'success');
              load(true);
            } catch (err) { modalError(h, XW.friendlyErrorText(err)); XW.setBusy(confirmBtn, false); }
          });
        }
      });
      return handle;
    }

    if (searchEl) searchEl.addEventListener('input', debounce(function () { state.filters.q = searchEl.value.trim(); renderBoard(); }, 120));
    if (priorityEl) priorityEl.addEventListener('change', function () { state.filters.priority = priorityEl.value; renderBoard(); });
    if (scopeEl) scopeEl.addEventListener('change', function () { state.filters.scope = scopeEl.value; renderBoard(); });
    if (colPicker) colPicker.addEventListener('click', openColPicker);
    if (newBtn) newBtn.addEventListener('click', function () { openTask(null); });
    if (importBtn) importBtn.addEventListener('click', openImport);
    if (exportBtn) exportBtn.addEventListener('click', function () { XW.downloadUrl('/tasks/export'); });
    if (templateBtn) templateBtn.addEventListener('click', function () { XW.downloadUrl('/tasks/import/template'); });
    board.addEventListener('click', function (e) {
      if (e.target.closest('[data-task-retry]')) { load(false); return; }
      var cardEl = e.target.closest('[data-task-id]');
      if (!cardEl) return;
      var t = state.rows.find(function (r) { return r.id === Number(cardEl.getAttribute('data-task-id')); });
      if (t) openTask(t);
    });
    board.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var cardEl = e.target.closest('[data-task-id]');
      if (!cardEl) return;
      e.preventDefault();
      var t = state.rows.find(function (r) { return r.id === Number(cardEl.getAttribute('data-task-id')); });
      if (t) openTask(t);
    });
    var dragId = null;
    board.addEventListener('dragstart', function (e) {
      var cardEl = e.target.closest('[data-task-id]');
      if (!cardEl) return;
      dragId = cardEl.getAttribute('data-task-id');
      cardEl.classList.add('dragging');
      try { e.dataTransfer.setData('text/plain', dragId); e.dataTransfer.effectAllowed = 'move'; } catch (err) {}
    });
    board.addEventListener('dragend', function (e) {
      var cardEl = e.target.closest('[data-task-id]');
      if (cardEl) cardEl.classList.remove('dragging');
      qa('.xw-task-col', board).forEach(function (c) { c.classList.remove('drag-over'); });
      dragId = null;
    });
    board.addEventListener('dragover', function (e) {
      var col = e.target.closest('[data-task-col]');
      if (!col) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      qa('.xw-task-col', board).forEach(function (c) { c.classList.toggle('drag-over', c === col); });
    });
    board.addEventListener('dragleave', function (e) {
      var col = e.target.closest('[data-task-col]');
      if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
    });
    board.addEventListener('drop', function (e) {
      var col = e.target.closest('[data-task-col]');
      if (!col) return;
      e.preventDefault();
      col.classList.remove('drag-over');
      var id = dragId || e.dataTransfer.getData('text/plain');
      if (id) setStatus(id, col.getAttribute('data-task-col'));
    });
    load(false);
    XW.poll(function () {
      if (document.querySelector('.xw-modal-overlay.open')) return;
      return load(true);
    }, 30000);
  }

  /* ====================================================================== */
  /*  MEMOS — list                                                          */
  /* ====================================================================== */
  var MEMO_STATUS_TONE = {
    draft: 'muted', awaiting: 'warn', returned: 'warn', published: 'success',
    rejected: 'danger', cancelled: 'muted'
  };
  function memoStatus(m) { return badge(m.status_label || m.status, MEMO_STATUS_TONE[m.status] || 'muted'); }
  function memoPriority(m) {
    return m.priority && m.priority !== 'normal'
      ? '<span class="xw-prio ' + esc(m.priority) + '">' + esc(m.priority_label || m.priority) + '</span>' : '';
  }
  function initMemos(root) {
    var list = q('[data-memo-list]', root);
    if (!list) return;
    var searchEl = q('[data-memo-search]', root);
    var pickerBtn = q('[data-memo-picker]', root);
    var pickerLabel = q('[data-memo-trigger-label]', root);
    var pickerIcon = q('[data-memo-trigger-icon]', root);
    var pickerCount = q('[data-memo-trigger-count]', root);
    var BOXES = [
      { value: 'inbox', label: 'Inbox', icon: 'fa-inbox', description: 'Memos sent to you and your offices', countKey: 'inbox_unread' },
      { value: 'approvals', label: 'Approvals', icon: 'fa-signature', description: 'Memos waiting for your signature', countKey: 'approvals_pending' },
      { value: 'sent', label: 'Sent', icon: 'fa-paper-plane', description: 'Memos you drafted or sent', countKey: 'drafts' },
      { value: 'all', label: 'All memos', icon: 'fa-layer-group', description: 'Everything you are allowed to see', countKey: '' }
    ];
    var state = { box: readQuery('box') || 'inbox', q: '', counts: {}, items: [], loaded: false };
    var memoLoadSeq = 0;
    var memoListBusy = false;
    if (!BOXES.some(function (b) { return b.value === state.box; })) state.box = 'inbox';

    function boxMeta(key) {
      return BOXES.filter(function (b) { return b.value === key; })[0] || BOXES[0];
    }
    function countFor(key) {
      var meta = boxMeta(key);
      return meta.countKey ? Number(state.counts[meta.countKey] || 0) : 0;
    }
    function renderCounts() {
      var meta = boxMeta(state.box);
      if (pickerLabel) pickerLabel.textContent = meta.label;
      if (pickerIcon) pickerIcon.className = 'fas ' + meta.icon;
      if (pickerCount) {
        var value = countFor(state.box);
        pickerCount.textContent = value > 99 ? '99+' : String(value);
        pickerCount.hidden = !value;
      }
    }
    function render() {
      renderCounts();
      if (!state.items.length) {
        list.innerHTML = empty('fa-envelope-open-text', 'Nothing here yet',
          state.box === 'sent' ? 'Memos you create will appear here.' : 'New memos and approval requests will appear here.');
        return;
      }
      list.innerHTML = state.items.map(function (m) {
        var unread = m.recipient_state && !m.recipient_state.read_at && m.status === 'published';
        var needs = m.can_approve && m.status === 'awaiting';
        return '<a class="xw-memo-card' + (unread ? ' unread' : '') + '" href="/dashboard/memos/' + m.id + '/">' +
          '<span class="xw-memo-ico' + (m.kind === 'external' ? ' gold' : '') + '">' + icon(m.kind === 'external' ? 'fa-globe' : 'fa-envelope') + '</span>' +
          '<span class="xw-memo-main"><span class="xw-memo-tags">' + memoStatus(m) + memoPriority(m) +
          badge(m.kind_label || m.kind, 'muted') + (needs ? badge('Needs you', 'gold') : '') + '</span>' +
          '<strong>' + esc(m.subject) + '</strong><p>' + esc(m.body_preview || '') + '</p>' +
          '<span class="xw-memo-meta">' + esc(m.sender.name) + ' · ' + esc(m.audience_label || '') + ' · ' + esc(timeAgo(m.created_at)) + '</span></span>' +
          '<span class="xw-memo-side"><strong>' + esc(m.reference) + '</strong><small>' +
          (m.attachments && m.attachments.length ? icon('fa-paperclip') + ' ' + m.attachments.length : '') +
          '</small>' + (unread ? '<span class="xw-thread-unread">New</span>' : '') + '</span></a>';
      }).join('');
    }
    function load(silent) {
      if (silent && memoListBusy) return Promise.resolve();
      memoListBusy = true;
      var seq = ++memoLoadSeq;
      if (!silent) list.innerHTML = skeleton(4);
      var url = '/memos?box=' + encodeURIComponent(state.box);
      if (state.q) url += '&q=' + encodeURIComponent(state.q);
      return api(url).then(function (data) {
        if (seq !== memoLoadSeq) return;
        state.items = data.results || [];
        state.counts = data.counts || {};
        state.loaded = true;
        renderCounts(); render();
      }).catch(function (err) {
        if (seq !== memoLoadSeq) return;
        if (!silent || !state.items.length) {
          list.innerHTML = '<div class="xw-empty"><span class="ico">' + icon('fa-triangle-exclamation') +
            '</span><strong>Memos could not load</strong><span>' + esc(XW.friendlyErrorText(err)) +
            '</span><button type="button" class="xw-btn subtle small" data-memo-retry>' +
            icon('fa-rotate-right') + ' Try again</button></div>';
        }
        if (!silent) XW.errorModal(err, { title: 'Memos could not load' });
      }).finally(function () { if (seq === memoLoadSeq) memoListBusy = false; });
    }
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-memo-retry]')) load(false);
    });
    function openBoxPicker() {
      XW.openPicker({
        eyebrow: 'Correspondence', title: 'Choose a memo box',
        subtitle: 'Jump between your inbox, approvals, sent and all memos.',
        icon: 'fa-inbox', value: state.box, searchable: false,
        options: BOXES.map(function (b) {
          var n = countFor(b.value);
          return { value: b.value, label: b.label, description: b.description, icon: b.icon, count: n ? n : null };
        }),
        onSelect: function (value) {
          state.box = value;
          setQuery({ box: value === 'inbox' ? null : value });
          renderCounts();
          load(false);
        }
      });
    }
    if (pickerBtn) pickerBtn.addEventListener('click', openBoxPicker);
    if (searchEl) searchEl.addEventListener('input', debounce(function () {
      state.q = searchEl.value.trim(); load(true);
    }, 250));
    load(false);
    XW.poll(function () { load(true); }, 45000);
  }

  /* ====================================================================== */
  /*  MEMOS — create / edit                                                 */
  /* ====================================================================== */
  function initMemoForm(root) {
    var form = q('[data-memo-form]', root);
    if (!form) return;
    var memoId = root.getAttribute('data-memo-id') || '';
    var state = {
      memo: null, meta: null, contacts: [], targetIds: [], external: [],
      files: [], removed: [], submitting: false, permissions: null,
      clientId: newClientId()
    };
    var errorBox = q('[data-memo-form-error]', form);
    var kindInputs = qa('input[name="kind"]', form);
    var visibilityInputs = qa('input[name="visibility"]', form);
    var internalBox = q('[data-kind-internal]', form);
    var externalBox = q('[data-kind-external]', form);
    var pickedEl = q('[data-memo-picked]', form);
    var contactsEl = q('[data-memo-recipients]', form);
    var contactSearch = q('[data-recipient-search]', form);
    var externalList = q('[data-external-list]', form);
    var filesEl = q('[data-memo-files-list]', form);
    var fileInput = q('[data-memo-files]', form);
    var saveBtn = q('[data-memo-save]', form);
    var submitBtn = q('[data-memo-save-submit]', form);

    function showError(msg) {
      fieldNotice(msg, 'Check your memo');
    }
    function clearError() { if (errorBox) errorBox.hidden = true; }
    function kind() {
      var checked = kindInputs.find(function (r) { return r.checked; });
      return checked ? checked.value : 'internal';
    }
    function visibility() {
      var checked = visibilityInputs.find(function (r) { return r.checked; });
      return checked ? checked.value : 'selected';
    }
    function setKind(value) {
      kindInputs.forEach(function (r) { r.checked = r.value === value; });
      if (internalBox) internalBox.hidden = value !== 'internal';
      if (externalBox) externalBox.hidden = value !== 'external';
      qa('[data-kind-choice]', form).forEach(function (el) {
        el.classList.toggle('active', el.getAttribute('data-kind-choice') === value);
      });
    }
    function setVisibility(value) {
      visibilityInputs.forEach(function (r) { r.checked = r.value === value; });
      var selected = q('[data-visibility-selected]', form);
      var all = q('[data-visibility-all]', form);
      if (selected) selected.hidden = value !== 'selected';
      if (all) all.hidden = value !== 'all_exco';
      qa('[data-visibility-choice]', form).forEach(function (el) {
        var on = el.getAttribute('data-visibility-choice') === value;
        el.classList.toggle('active', on);
        el.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function renderPicked() {
      if (!pickedEl) return;
      if (!state.targetIds.length) {
        pickedEl.innerHTML = '<span class="xw-muted small">No recipients chosen yet.</span>';
        return;
      }
      pickedEl.innerHTML = state.targetIds.map(function (id) {
        var u = state.contacts.find(function (x) { return x.id === id; }) || { id: id, name: 'Recipient ' + id };
        return '<span class="xw-picked-chip">' + esc(u.name) + '<button type="button" data-unpick="' + id + '" aria-label="Remove recipient">' + icon('fa-times') + '</button></span>';
      }).join('');
    }
    function renderContacts(rows) {
      if (!contactsEl) return;
      if (!rows.length) { contactsEl.innerHTML = '<p class="xw-muted small">No matching members.</p>'; return; }
      contactsEl.innerHTML = rows.map(function (u) {
        var on = state.targetIds.indexOf(u.id) !== -1;
        return '<button type="button" class="xw-contact' + (on ? ' picked' : '') + '" data-memo-contact="' + u.id + '">' +
          XW.avatarHtml(u, 'sm') + '<span class="txt"><strong>' + esc(u.name) + '</strong><small>' + esc(u.title || u.email) + '</small></span>' +
          '<span class="pick">' + icon(on ? 'fa-check' : 'fa-plus') + '</span></button>';
      }).join('');
    }
    function searchContacts(term) {
      if (!contactsEl) return;
      contactsEl.innerHTML = skeleton(2);
      api('/memos/recipients?kind=internal' + (term ? '&q=' + encodeURIComponent(term) : '')).then(function (data) {
        state.contacts = data.results || [];
        renderContacts(state.contacts);
      }).catch(function (err) {
        contactsEl.innerHTML = '<div class="xw-empty"><span class="ico">' + icon('fa-triangle-exclamation') +
          '</span><strong>People could not load</strong><span>' + esc(XW.friendlyErrorText(err)) +
          '</span><button type="button" class="xw-btn subtle small" data-memo-recipients-retry>' +
          icon('fa-rotate-right') + ' Try again</button></div>';
      });
    }
    function renderExternal() {
      if (!externalList) return;
      if (!state.external.length) {
        externalList.innerHTML = '<p class="xw-muted small">No external recipients added yet.</p>';
        return;
      }
      externalList.innerHTML = state.external.map(function (row, i) {
        return '<div class="xw-external-row" data-ext-row="' + i + '">' +
          '<input class="xw-input" data-ext-field="organisation" placeholder="Organisation / institution" value="' + esc(row.organisation || '') + '" maxlength="200">' +
          '<input class="xw-input" data-ext-field="name" placeholder="Contact person" value="' + esc(row.name || '') + '" maxlength="120">' +
          '<input class="xw-input" type="email" data-ext-field="email" placeholder="Email (optional)" value="' + esc(row.email || '') + '" maxlength="160">' +
          '<input class="xw-input" data-ext-field="address" placeholder="Address (optional)" value="' + esc(row.address || '') + '" maxlength="240">' +
          '<button type="button" class="xw-btn danger small" data-ext-remove="' + i + '">' + icon('fa-times') + '</button></div>';
      }).join('');
    }
    function renderFiles() {
      if (!filesEl) return;
      var existing = (state.memo && state.memo.attachments) || [];
      filesEl.innerHTML = existing.map(function (a) {
        return '<span class="xw-file-chip">' + icon('fa-paperclip') + '<span>' + esc(a.filename) + '</span>' +
          '<button type="button" data-memo-att-delete="' + a.id + '" aria-label="Remove attachment">' + icon('fa-times') + '</button></span>';
      }).join('') + state.files.map(function (f, i) {
        return '<span class="xw-file-chip">' + icon('fa-file') + '<span>' + esc(f.name) + '</span>' +
          '<button type="button" data-memo-file-remove="' + i + '" aria-label="Remove file">' + icon('fa-times') + '</button></span>';
      }).join('');
    }
    function applyPermissions() {
      var p = state.permissions || {};
      kindInputs.forEach(function (r) {
        if (r.value === 'internal' && p.can_send_internal === false) r.disabled = true;
        if (r.value === 'external' && p.can_send_external === false) r.disabled = true;
      });
      qa('[data-kind-choice]', form).forEach(function (el) {
        var k = el.getAttribute('data-kind-choice');
        var allowed = k === 'internal' ? p.can_send_internal !== false : p.can_send_external !== false;
        el.classList.toggle('disabled', !allowed);
        var note = q('[data-kind-reason]', el);
        if (note) note.textContent = allowed ? '' : (k === 'internal' ? p.internal_reason : p.external_reason) || 'Not available for your office.';
      });
      if (!memoId) {
        if (p.can_send_internal === false && p.can_send_external !== false) setKind('external');
        else setKind('internal');
      }
      var signatories = (state.meta && state.meta.signatories) || {};
      var missing = Object.keys(signatories).filter(function (role) {
        return signatories[role] && !signatories[role].has_signature;
      });
      var warn = q('[data-memo-signatory-warning]', form);
      if (warn) {
        warn.hidden = !missing.length;
        if (missing.length) q('span', warn).textContent =
          'Missing signature: ' + missing.map(function (r) { return signatories[r].title || r; }).join(', ') +
          '. Add a signature in Profile before that office can approve.';
      }
    }
    function fill(memo) {
      state.memo = memo;
      if (memo.client_id) state.clientId = memo.client_id;
      var subject = q('[name="subject"]', form);
      var body = q('[name="body"]', form);
      var priority = q('[name="priority"]', form);
      var ack = q('[name="requires_acknowledgment"]', form);
      if (subject) subject.value = memo.subject || '';
      if (body) body.value = memo.body || '';
      if (priority) priority.value = memo.priority || 'normal';
      if (ack) ack.checked = !!memo.requires_acknowledgment;
      setKind(memo.kind || 'internal');
      setVisibility(memo.visibility || 'selected');
      state.targetIds = (memo.target_users || []).map(function (u) { return u.id; });
      (memo.internal_recipients || []).forEach(function (u) {
        if (state.targetIds.indexOf(u.id) === -1) state.targetIds.push(u.id);
      });
      state.external = (memo.external_recipients || []).map(function (r) {
        return { organisation: r.organisation || '', name: r.name || '', email: r.email || '', address: r.address || '' };
      });
      state.contacts = (memo.target_users || []).concat(memo.internal_recipients || []).filter(function (u, i, arr) {
        return arr.findIndex(function (x) { return x.id === u.id; }) === i;
      });
      renderPicked(); renderExternal(); renderFiles(); renderContacts(state.contacts);
      var titleEl = q('[data-memo-form-title]', root);
      if (titleEl) titleEl.textContent = 'Edit ' + memo.reference;
    }
    async function save(submitAfter) {
      if (state.submitting) return;
      clearError();
      var subject = (q('[name="subject"]', form).value || '').trim();
      var body = (q('[name="body"]', form).value || '').trim();
      var k = kind();
      if (!subject) { showError('Give the memo a subject.'); return; }
      if (!body) { showError('Write the memo body.'); return; }
      if (k === 'internal' && visibility() === 'selected' && !state.targetIds.length) {
        showError('Choose at least one recipient, or address all Exco members.');
        return;
      }
      if (k === 'external') {
        var invalid = state.external.some(function (r) { return !r.organisation.trim(); });
        if (invalid) { showError('Every external recipient needs an organisation.'); return; }
        if (submitAfter && !state.external.length) { showError('Add at least one external organisation before submitting.'); return; }
      }
      var payload = {
        kind: k, subject: subject, body: body,
        priority: q('[name="priority"]', form).value,
        visibility: k === 'internal' ? visibility() : 'selected',
        requires_acknowledgment: q('[name="requires_acknowledgment"]', form).checked,
        target_user_ids: k === 'internal' && visibility() === 'selected' ? state.targetIds : [],
        external_recipients: k === 'external' ? state.external.map(function (r) {
          return { organisation: r.organisation.trim(), name: r.name.trim(), email: r.email.trim(), address: r.address.trim() };
        }) : [],
        client_id: state.clientId || ''
      };
      state.submitting = true;
      XW.setBusy(submitAfter ? submitBtn : saveBtn, true, submitAfter ? 'Submitting…' : 'Saving…');
      try {
        // One atomic request saves the memo, its attachments and (optionally)
        // submits it, so a lost response can be retried safely with the same
        // client_id instead of creating duplicates or half-saved memos.
        var attachments = [];
        for (var i = 0; i < state.files.length; i++) {
          var f = state.files[i];
          attachments.push({
            filename: f.name,
            content_type: f.type || 'application/octet-stream',
            data: await XW.readFileAsDataUrl(f)
          });
        }
        if (attachments.length) payload.attachments = attachments;
        if (submitAfter) payload.submit = true;
        var res = memoId
          ? await api('/memos/' + memoId, { method: 'POST', body: payload })
          : await api('/memos', { method: 'POST', body: payload });
        var id = res.memo.id;
        state.clientId = res.memo.client_id || state.clientId;
        XW.toast(submitAfter ? 'Memo submitted for approval.' : 'Draft saved.', 'success');
        location.href = '/dashboard/memos/' + id + '/';
      } catch (err) {
        state.submitting = false;
        XW.setBusy(submitAfter ? submitBtn : saveBtn, false);
        if (memoId && err && Number(err.status) === 404) {
          XW.errorModal(err, { title: submitAfter ? 'Memo could not be submitted' : 'Memo could not be saved' });
          return;
        }
        var fail = err;
        if (!err || !err.status || Number(err.status) >= 500) {
          fail = {
            status: err && err.status,
            friendly: (err && err.friendly) || XW.friendlyErrorText(err) || 'The server could not complete that request.',
            details: (err && err.details) || [],
            data: err && err.data
          };
          fail.friendly += ' Your draft is safe in this form — press ' +
            (submitAfter ? 'Save & submit for approval' : 'Save draft') + ' to retry safely.';
        }
        XW.errorModal(fail, { title: submitAfter ? 'Memo could not be submitted' : 'Memo could not be saved' });
      }
    }

    form.addEventListener('click', function (e) {
      var choice = e.target.closest('[data-kind-choice]');
      if (choice) { setKind(choice.getAttribute('data-kind-choice')); return; }
      var vchoice = e.target.closest('[data-visibility-choice]');
      if (vchoice) { setVisibility(vchoice.getAttribute('data-visibility-choice')); return; }
      var contact = e.target.closest('[data-memo-contact]');
      if (contact) {
        var id = Number(contact.getAttribute('data-memo-contact'));
        var at = state.targetIds.indexOf(id);
        if (at === -1) state.targetIds.push(id); else state.targetIds.splice(at, 1);
        renderPicked(); renderContacts(state.contacts);
        return;
      }
      var unpick = e.target.closest('[data-unpick]');
      if (unpick) {
        state.targetIds = state.targetIds.filter(function (x) { return x !== Number(unpick.getAttribute('data-unpick')); });
        renderPicked(); renderContacts(state.contacts); return;
      }
      if (e.target.closest('[data-memo-recipients-retry]')) {
        searchContacts(contactSearch ? contactSearch.value.trim() : '');
        return;
      }
      if (e.target.closest('[data-external-add]')) {
        if (state.external.length >= 25) { XW.toast('At most 25 external recipients.', 'warn'); return; }
        state.external.push({ organisation: '', name: '', email: '', address: '' });
        renderExternal(); return;
      }
      var removeExt = e.target.closest('[data-ext-remove]');
      if (removeExt) { state.external.splice(Number(removeExt.getAttribute('data-ext-remove')), 1); renderExternal(); return; }
      var removeFile = e.target.closest('[data-memo-file-remove]');
      if (removeFile) { state.files.splice(Number(removeFile.getAttribute('data-memo-file-remove')), 1); renderFiles(); return; }
      var delAtt = e.target.closest('[data-memo-att-delete]');
      if (delAtt && memoId) {
        XW.confirm({ title: 'Remove attachment', message: 'Remove this attachment from the memo?', danger: true, confirmText: 'Remove' })
          .then(function (yes) {
            if (!yes) return;
            return api('/memos/' + memoId + '/attachments/' + delAtt.getAttribute('data-memo-att-delete') + '/delete', { method: 'POST' })
              .then(function (res) { state.memo = res.memo; renderFiles(); XW.toast('Attachment removed.', 'success'); });
          }).catch(XW.toastError);
      }
    });
    form.addEventListener('input', function (e) {
      var row = e.target.closest('[data-ext-row]');
      if (row) {
        var i = Number(row.getAttribute('data-ext-row'));
        var field = e.target.getAttribute('data-ext-field');
        if (field && state.external[i]) state.external[i][field] = e.target.value;
      }
    });
    if (contactSearch) contactSearch.addEventListener('input', debounce(function () { searchContacts(contactSearch.value.trim()); }, 250));
    if (fileInput) fileInput.addEventListener('change', function () {
      state.files = state.files.concat(Array.prototype.slice.call(fileInput.files || []));
      fileInput.value = ''; renderFiles();
    });
    if (saveBtn) saveBtn.addEventListener('click', function () { save(false); });
    if (submitBtn) submitBtn.addEventListener('click', function () { save(true); });

    Promise.all([
      api('/memos/meta'),
      memoId ? api('/memos/' + memoId) : Promise.resolve(null)
    ]).then(function (res) {
      state.meta = res[0];
      state.permissions = (res[0] && res[0].permissions) || {};
      applyPermissions();
      if (res[1]) fill(res[1].memo);
      else searchContacts('');
    }).catch(function (err) {
      XW.errorModal(err, { title: 'Memo editor could not load' });
    });
  }

  /* ====================================================================== */
  /*  MEMOS — detail / approvals                                            */
  /* ====================================================================== */
  function initMemoDetail(root) {
    var wrap = q('[data-memo-detail]', root);
    if (!wrap) return;
    var memoId = root.getAttribute('data-memo-id');
    var state = { memo: null, loading: true, busy: '' };
    var feedback = q('[data-memo-feedback]', root);
    var initialMarkup = wrap.innerHTML;

    function notice(text, tone) {
      if (!feedback) return;
      feedback.hidden = false;
      feedback.className = 'xw-alert ' + (tone || 'info');
      feedback.innerHTML = icon(tone === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-info') + '<span></span>';
      q('span', feedback).textContent = text;
    }
    function actionButton(action, label, ico, cls, disabled) {
      return '<button type="button" class="xw-btn ' + (cls || 'ghost') + ' small" data-memo-action="' + action + '"' +
        (disabled ? ' disabled' : '') + '>' + icon(ico) + ' ' + esc(label) + '</button>';
    }
    function renderHead(m) {
      var head = q('[data-memo-head]', root);
      if (!head) return;
      head.innerHTML = '<div class="xw-head-main"><span class="xw-eyebrow">' + esc(m.reference) + ' · ' +
        esc(m.kind_label) + '</span><h1>' + esc(m.subject) + '</h1><p>' + esc(m.sender.name) + ' · ' +
        esc(fmtDateTime(m.created_at)) + ' · ' + esc(m.audience_label || '') + '</p>' +
        '<div class="xw-row">' + memoStatus(m) + memoPriority(m) +
        (m.requires_acknowledgment ? badge('Acknowledgment required', 'warn') : '') +
        (m.status === 'published' ? badge('Issued', 'success') : '') + '</div></div>' +
        '<div class="xw-head-actions">' +
        (m.can_edit ? '<a class="xw-btn subtle small" href="/dashboard/memos/' + m.id + '/edit/">' + icon('fa-pen') + ' Edit</a>' : '') +
        (m.can_submit ? actionButton('submit', m.status === 'returned' ? 'Resubmit' : 'Submit', 'fa-paper-plane', 'primary') : '') +
        (m.can_publish ? actionButton('publish', 'Publish', 'fa-bullhorn', 'gold') : '') +
        (m.can_acknowledge ? actionButton('acknowledge', 'Acknowledge', 'fa-check', 'subtle') : '') +
        '</div>';
    }
    function renderBody(m) {
      var body = q('[data-memo-body]', root);
      if (!body) return;
      var atts = (m.attachments || []).map(function (a) {
        return '<a class="xw-attach-item" href="/api/v1/memos/' + m.id + '/attachments/' + a.id + '" download>' +
          icon('fa-paperclip') + '<span class="name">' + esc(a.filename) + '</span><span class="size">' +
          esc(XW.fmtSize(a.size)) + '</span></a>';
      }).join('');
      var external = (m.external_recipients || []).map(function (r) {
        return '<div class="xw-external-row xw-external-view"><strong>' + esc(r.organisation || '') + '</strong><span>' +
          esc(r.name || '') + (r.email ? ' · ' + esc(r.email) : '') + '</span><span class="xw-muted">' +
          esc(r.address || '') + '</span></div>';
      }).join('');
      body.innerHTML = '<article class="xw-card xw-memo-card-body"><div class="xw-memo-body">' +
        esc(m.body || '') + '</div>' +
        (atts ? '<div class="xw-attach-list"><h3 class="xw-panel-title">' + icon('fa-paperclip') + ' Attachments</h3>' + atts + '</div>' : '') +
        (external ? '<div class="xw-attach-list xw-external-list"><h3 class="xw-panel-title">' + icon('fa-globe') + ' External recipients</h3>' + external + '</div>' : '') +
        '</article>';
    }
    function renderMeta(m) {
      var meta = q('[data-memo-meta]', root);
      if (!meta) return;
      var rows = [
        ['Kind', m.kind_label], ['Priority', m.priority_label], ['Status', m.status_label],
        ['Audience', m.audience_label || '—'], ['Created', fmtDateTime(m.created_at)],
        ['Submitted', m.submitted_at ? fmtDateTime(m.submitted_at) : '—'],
        ['Published', m.published_at ? fmtDateTime(m.published_at) : '—'],
        ['Recipients', String(m.recipient_count || 0)],
        ['Read', String(m.read_count || 0)],
        ['Acknowledged', String(m.acknowledged_count || 0)]
      ];
      meta.classList.add('xw-meta-rows');
      meta.innerHTML = rows.map(function (r) {
        return '<div class="xw-meta-row"><span>' + esc(r[0]) + '</span><strong>' + esc(r[1]) + '</strong></div>';
      }).join('');
    }
    function renderApprovals(m) {
      var box = q('[data-memo-approvals]', root);
      if (!box) return;
      var roles = m.required_roles || [];
      var holders = m.approval_holders || {};
      var stateMap = m.approval_status || {};
      var timeline = (m.approvals || []).slice().sort(function (a, b) {
        return String(a.decided_at || '').localeCompare(String(b.decided_at || ''));
      }).map(function (a) {
        var tone = a.decision === 'approved' ? 'approved' : a.decision === 'returned' ? 'returned' : 'rejected';
        return '<div class="xw-timeline-item"><span class="xw-timeline-dot ' + tone + '">' +
          icon(a.decision === 'approved' ? 'fa-check' : a.decision === 'returned' ? 'fa-rotate-left' : 'fa-times') +
          '</span><div class="xw-timeline-body"><strong>' + esc(a.role_title || a.role) + ' · ' +
          esc(a.decision) + '</strong><span>' + esc(a.approver_name || '') +
          (a.decided_at ? ' · ' + esc(fmtDateTime(a.decided_at)) : '') + '</span>' +
          (a.note ? '<p>' + esc(a.note) + '</p>' : '') + '</div></div>';
      }).join('');
      var rolesHtml = roles.map(function (r) {
        var st = stateMap[r] || {};
        var roleInfo = holders[r] || {};
        var decision = st.decision || 'pending';
        var tone = decision === 'approved' ? 'success' : decision === 'pending' ? 'warn' : 'danger';
        return '<div class="xw-rule-card"><div class="xw-row between"><strong>' + esc(roleInfo.title || r) + '</strong>' +
          badge(decision === 'pending' ? 'Awaiting' : decision, tone) + '</div>' +
          '<p class="xw-muted small">' + (roleInfo.holders || []).map(function (h) {
            return esc(h.name) + (h.has_signature ? ' ✓' : ' (no signature)');
          }).join(' · ') + '</p>' +
          (st.approver_name ? '<p class="xw-muted small">' + esc(st.approver_name) + (st.decided_at ? ' · ' + esc(fmtDateTime(st.decided_at)) : '') + '</p>' : '') +
          (st.note ? '<p class="xw-notice">' + esc(st.note) + '</p>' : '') + '</div>';
      }).join('');
      var decisionBox = '';
      if (m.can_approve && m.status === 'awaiting') {
        var pending = m.pending_roles_for_me || [];
        decisionBox = '<div class="xw-card xw-decision-box" data-decision-box><h3 class="xw-panel-title">' + icon('fa-gavel') + ' Your decision</h3>' +
          (pending.length > 1 ? '<div class="xw-field"><label>Signing as</label><select class="xw-select" data-decision-role>' +
            pending.map(function (r) { return '<option value="' + esc(r) + '">' + esc((holders[r] || {}).title || r) + '</option>'; }).join('') + '</select></div>' :
            '<p class="xw-muted small">Signing as <strong>' + esc(((holders[pending[0]] || {}).title) || pending[0] || '') + '</strong></p>') +
          '<div class="xw-field"><label>Note (shared with the sender)</label><textarea class="xw-textarea" rows="3" data-decision-note placeholder="Add context for this decision…"></textarea></div>' +
          '<div class="xw-row"><button type="button" class="xw-btn primary" data-memo-decision="approved">' + icon('fa-check') + ' Approve</button>' +
          '<button type="button" class="xw-btn subtle" data-memo-decision="returned">' + icon('fa-rotate-left') + ' Return for revision</button>' +
          '<button type="button" class="xw-btn danger" data-memo-decision="rejected">' + icon('fa-times') + ' Reject</button></div></div>';
      }
      var signOff = rolesHtml
        ? '<div class="xw-signoff-list">' + rolesHtml + '</div>'
        : '<p class="xw-muted small xw-signoff-none">No signatories required for this memo.</p>';
      box.innerHTML = '<div class="xw-card xw-signoff-card"><h3 class="xw-panel-title">' + icon('fa-signature') + ' Sign-off trail</h3>' +
        signOff +
        (timeline ? '<div class="xw-timeline">' + timeline + '</div>' : '') + '</div>' + decisionBox;
    }
    function renderActions(m) {
      var box = q('[data-memo-actions]', root);
      if (!box) return;
      var buttons = [];
      if (m.can_cancel) buttons.push(actionButton('cancel', m.status === 'draft' ? 'Cancel draft' : 'Cancel memo', 'fa-ban', 'danger'));
      if (m.is_recipient) buttons.push(actionButton('archive', (m.recipient_state && m.recipient_state.is_archived) ? 'Unarchive' : 'Archive', 'fa-box-archive', 'ghost'));
      if (m.can_export) {
        buttons.push('<button type="button" class="xw-btn ghost small" data-memo-download="pdf">' + icon('fa-file-pdf') + ' PDF</button>');
        buttons.push('<button type="button" class="xw-btn ghost small" data-memo-download="docx">' + icon('fa-file-word') + ' DOCX</button>');
        buttons.push('<button type="button" class="xw-btn ghost small" data-memo-preview>' + icon('fa-eye') + ' Preview</button>');
      }
      box.innerHTML = buttons.join('');
    }
    function render() {
      var m = state.memo;
      if (!m) return;
      renderHead(m); renderBody(m); renderMeta(m); renderApprovals(m); renderActions(m);
      var loading = q('[data-memo-loading]', root);
      if (loading) loading.hidden = true;
    }
    function load(silent) {
      return api('/memos/' + memoId).then(function (data) {
        state.memo = data.memo;
        var loading = q('[data-memo-loading]', root);
        if (loading) loading.hidden = true;
        render();
        if (state.memo.is_recipient && state.memo.recipient_state && !state.memo.recipient_state.read_at) {
          api('/memos/' + memoId + '/read', { method: 'POST' }).catch(function () {});
        }
      }).catch(function (err) {
        if (!state.memo) {
          wrap.classList.add('is-error');
          wrap.innerHTML = '<div class="xw-card xw-memo-error-card"><div class="xw-empty"><span class="ico">' + icon('fa-triangle-exclamation') +
            '</span><strong>Memo could not load</strong><span>' + esc(XW.friendlyErrorText(err)) +
            '</span><button type="button" class="xw-btn subtle small" data-memo-detail-retry>' +
            icon('fa-rotate-right') + ' Try again</button></div></div>';
        }
        if (!silent) XW.errorModal(err, { title: 'Memo could not load' });
      });
    }
    async function act(action) {
      if (state.busy) return;
      var m = state.memo;
      if (action === 'cancel') {
        var yes = await XW.confirm({ title: 'Cancel memo', message: 'Cancel ' + m.reference + '? It can no longer be edited or published.', danger: true, confirmText: 'Cancel memo' });
        if (!yes) return;
      }
      if (action === 'archive') {
        state.busy = action;
        try {
          var next = !(m.recipient_state && m.recipient_state.is_archived);
          await api('/memos/' + memoId + '/archive', { method: 'POST', body: { archived: next } });
          XW.toast(next ? 'Memo archived.' : 'Memo returned to inbox.', 'success');
          load(true);
        } catch (err) { XW.toastError(err); }
        finally { state.busy = ''; }
        return;
      }
      state.busy = action;
      try {
        await api('/memos/' + memoId + '/' + action, { method: 'POST' });
        var messages = {
          submit: m.status === 'returned' ? 'Memo resubmitted for a fresh approval round.' : 'Memo submitted for approval.',
          publish: 'Memo published and delivered.', acknowledge: 'Receipt acknowledged.',
          cancel: 'Memo cancelled.'
        };
        XW.toast(messages[action] || 'Memo updated.', 'success');
        await load(true);
      } catch (err) { XW.toastError(err); }
      finally { state.busy = ''; }
    }
    async function decide(decision) {
      var m = state.memo;
      var box = q('[data-decision-box]', root);
      if (!box) return;
      var roleEl = q('[data-decision-role]', box);
      var noteEl = q('[data-decision-note]', box);
      var role = roleEl ? roleEl.value : (m.pending_roles_for_me || [])[0] || '';
      if (decision !== 'approved') {
        var yes = await XW.confirm({
          title: decision === 'returned' ? 'Return memo' : 'Reject memo',
          message: decision === 'returned' ? 'Send this memo back to the sender for revision?' : 'Reject this memo? This closes the approval round.',
          danger: decision === 'rejected', confirmText: decision === 'returned' ? 'Return' : 'Reject'
        });
        if (!yes) return;
      }
      var btn = q('[data-memo-decision="' + decision + '"]', box);
      XW.setBusy(btn, true, 'Saving…');
      try {
        await api('/memos/' + memoId + '/decision', {
          method: 'POST',
          body: { decision: decision, role: role || undefined, note: (noteEl && noteEl.value || '').trim() }
        });
        XW.toast('Decision recorded.', 'success');
        await load(true);
      } catch (err) { XW.toastError(err); XW.setBusy(btn, false); }
    }
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-memo-detail-retry]')) {
        wrap.classList.remove('is-error');
        wrap.innerHTML = initialMarkup;
        load(false);
        return;
      }
      var action = e.target.closest('[data-memo-action]');
      if (action) { act(action.getAttribute('data-memo-action')); return; }
      var decision = e.target.closest('[data-memo-decision]');
      if (decision) { decide(decision.getAttribute('data-memo-decision')); return; }
      var dl = e.target.closest('[data-memo-download]');
      if (dl) {
        var format = dl.getAttribute('data-memo-download');
        XW.downloadUrl('/memos/' + memoId + '/' + format);
        return;
      }
      if (e.target.closest('[data-memo-preview]')) {
        XW.apiBlob('/memos/' + memoId + '/pdf').then(function (blob) {
          var url = URL.createObjectURL(blob);
          window.open(url, '_blank', 'noopener');
          setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        }).catch(XW.toastError);
      }
    });
    load(false);
  }

  /* ====================================================================== */
  /*  NOTIFICATIONS                                                         */
  /* ====================================================================== */
  var NOTIF_ICONS = {
    announcement: 'fa-bullhorn', event: 'fa-calendar-day', membership: 'fa-user-plus',
    tutor_app: 'fa-chalkboard-teacher', islamiyya: 'fa-book-quran', lostfound: 'fa-magnifying-glass',
    qa: 'fa-circle-question', gallery: 'fa-images', general: 'fa-circle-info', message: 'fa-comment-dots',
    task: 'fa-list-check', proposal: 'fa-gavel', vote: 'fa-check-to-slot', nomination: 'fa-user-tie',
    oath: 'fa-handshake', handover: 'fa-arrow-right-arrow-left', governance: 'fa-landmark',
    shop_order: 'fa-bag-shopping', booking: 'fa-ticket', free_claim: 'fa-gift',
    form_purchase: 'fa-file-invoice', equipment: 'fa-screwdriver-wrench', cbt: 'fa-brain',
    resource: 'fa-book-open'
  };
  function initNotifications(root) {
    var list = q('[data-notif-list]', root);
    if (!list) return;
    var markAll = q('[data-notif-mark-all]', root);
    var moreBtn = q('[data-notif-more]', root);
    var filterBtn = q('[data-notif-picker]', root);
    var typeBtn = q('[data-notif-type-picker]', root);
    var filterLabel = q('[data-notif-trigger-label]', root);
    var filterIcon = q('[data-notif-trigger-icon]', root);
    var typeLabel = q('[data-notif-type-trigger-label]', root);
    var typeIcon = q('[data-notif-type-trigger-icon]', root);
    var statsEl = q('[data-notif-stats]', root);
    var state = { items: [], unread: 0, filter: 'all', type: '', offset: 0, limit: 25, done: false, loading: false };
    var TYPE_OPTIONS = [
      ['', 'All types', 'fa-layer-group', 'Every notification type'],
      ['announcement', 'Announcements', 'fa-bullhorn', 'Association announcements'],
      ['event', 'Events', 'fa-calendar-day', 'Upcoming events and reminders'],
      ['message', 'Messages', 'fa-comment-dots', 'Direct message alerts'],
      ['task', 'Tasks', 'fa-list-check', 'Task assignments and updates'],
      ['memo', 'Memos', 'fa-file-signature', 'Memo approvals and replies'],
      ['proposal', 'Proposals', 'fa-gavel', 'Governance proposals'],
      ['vote', 'Votes', 'fa-check-to-slot', 'Ballots and voting reminders'],
      ['governance', 'Governance', 'fa-landmark', 'Association governance updates'],
      ['general', 'General', 'fa-circle-info', 'Everything else']
    ];

    function linkFor(item) {
      var link = item.link || '';
      if (!link) return '/dashboard/notifications/';
      if (link === '/dashboard' || link === '/notifications' || link === '/dashboard/notifications') return '/dashboard/notifications/';
      if (link.indexOf('/dashboard/') === 0) return link;
      if (link.indexOf('/messages') === 0) return '/dashboard/messages/' + (link.indexOf('?') !== -1 ? link.slice(link.indexOf('?')) : '');
      if (link.indexOf('/tasks') === 0) return '/dashboard/tasks/' + (link.indexOf('?') !== -1 ? link.slice(link.indexOf('?')) : '');
      if (link.indexOf('/memos') === 0) return '/dashboard/memos/' + (link.indexOf('?') !== -1 ? link.slice(link.indexOf('?')) : '');
      if (link.indexOf('/islam-studio') === 0) return '/dashboard/islam-studio/' + (link.indexOf('?') !== -1 ? link.slice(link.indexOf('?')) : '');
      if (link.indexOf('/cbt-studio') === 0) return '/dashboard/cbt-studio/';
      if (link.indexOf('/exco') === 0) return '/dashboard/';
      if (link.indexOf('/app/') === 0) return link;
      if (link.indexOf('/api/') === 0) return link;
      // Pages of this portal keep their address; only the public site lives under /app.
      if (/\/admin(\/|$)/.test(link) || /^\/(governance|ict|settings|importers|accounts|core|business\/dashboard)(\/|$)/.test(link)) return link;
      if (link.charAt(0) === '/') return '/app' + link;
      return link;
    }
    function visible() {
      return state.items.filter(function (n) {
        if (state.filter === 'unread' && n.is_read) return false;
        if (state.type && n.notification_type !== state.type) return false;
        return true;
      });
    }
    function renderStats() {
      if (!statsEl) return;
      statsEl.innerHTML = stat('Unread', state.unread, 'fa-bell', 'gold') +
        stat('Showing', visible().length, 'fa-list', 'info') +
        stat('Total loaded', state.items.length, 'fa-layer-group', '');
    }
    function paintTriggers() {
      if (filterLabel) filterLabel.textContent = state.filter === 'unread' ? 'Unread only' : 'All notifications';
      if (filterIcon) filterIcon.className = 'fas ' + (state.filter === 'unread' ? 'fa-envelope-open-text' : 'fa-inbox');
      var meta = TYPE_OPTIONS.filter(function (t) { return t[0] === state.type; })[0] || TYPE_OPTIONS[0];
      if (typeLabel) typeLabel.textContent = meta[1];
      if (typeIcon) typeIcon.className = 'fas ' + meta[2];
    }
    function openFilterPicker() {
      XW.openPicker({
        eyebrow: 'Notifications', title: 'Choose what to show', icon: 'fa-bell',
        value: state.filter, searchable: false,
        options: [
          { value: 'all', label: 'All notifications', description: 'Everything in your inbox', icon: 'fa-inbox', count: state.items.length },
          { value: 'unread', label: 'Unread only', description: 'Notifications you have not read yet', icon: 'fa-envelope-open-text', count: state.unread }
        ],
        onSelect: function (value) { state.filter = value; render(); }
      });
    }
    function openTypePicker() {
      XW.openPicker({
        eyebrow: 'Notifications', title: 'Filter by notification type', icon: 'fa-filter',
        value: state.type, options: TYPE_OPTIONS.map(function (t) {
          return { value: t[0], label: t[1], description: t[3], icon: t[2] };
        }),
        onSelect: function (value) { state.type = value; render(); }
      });
    }
    function render() {
      var rows = visible();
      if (!rows.length) {
        list.innerHTML = empty('fa-bell-slash', 'All clear', 'No notifications match this view.');
      } else {
        list.innerHTML = rows.map(function (n) {
          var ico = NOTIF_ICONS[n.notification_type] || 'fa-circle-info';
          return '<article class="xw-notif-item' + (n.is_read ? '' : ' unread') + '" data-notif-id="' + n.id + '">' +
            '<span class="xw-notif-ico">' + icon(ico) + '</span><div class="xw-notif-body">' +
            '<div class="xw-notif-meta"><strong>' + esc(n.title) + '</strong><span>' + esc(timeAgo(n.created_at)) + '</span></div>' +
            '<p>' + esc(n.message) + '</p><div class="xw-notif-actions">' +
            '<button type="button" class="xw-btn ghost small" data-notif-open="' + n.id + '">Open</button>' +
            (!n.is_read ? '<button type="button" class="xw-btn subtle small" data-notif-read="' + n.id + '">Mark read</button>' : '') +
            '</div></div></article>';
        }).join('');
      }
      paintTriggers();
      if (moreBtn) {
        moreBtn.hidden = state.done;
        moreBtn.disabled = state.loading;
      }
      renderStats();
    }
    function load(reset) {
      if (state.loading) return;
      state.loading = true;
      if (reset) { state.items = []; state.offset = 0; state.done = false; list.innerHTML = skeleton(4); }
      api('/notifications?limit=' + state.limit + '&offset=' + state.offset).then(function (data) {
        state.items = state.items.concat(data.results || []);
        state.unread = data.unread_count || 0;
        state.offset += (data.results || []).length;
        state.done = (data.results || []).length < state.limit;
        state.loading = false;
        render();
        XW.refreshBadges();
      }).catch(function (err) {
        state.loading = false;
        list.innerHTML = empty('fa-triangle-exclamation', 'Notifications could not load', XW.friendlyErrorText(err));
        XW.toastError(err);
      });
    }
    function markRead(id) {
      return api('/notifications/' + id + '/read', { method: 'POST' }).then(function (data) {
        var n = state.items.find(function (x) { return x.id === Number(id); });
        if (n) n.is_read = true;
        state.unread = data.unread;
        render(); XW.refreshBadges();
      }).catch(XW.toastError);
    }
    list.addEventListener('click', function (e) {
      var open = e.target.closest('[data-notif-open]');
      var read = e.target.closest('[data-notif-read]');
      if (read) { e.preventDefault(); markRead(read.getAttribute('data-notif-read')); return; }
      if (open) {
        var id = open.getAttribute('data-notif-open');
        var item = state.items.find(function (n) { return n.id === Number(id); });
        if (!item) return;
        var go = function () { location.href = linkFor(item); };
        if (!item.is_read) markRead(id).then(go); else go();
        return;
      }
      var card = e.target.closest('[data-notif-id]');
      if (card) {
        var n = state.items.find(function (x) { return x.id === Number(card.getAttribute('data-notif-id')); });
        if (!n) return;
        var run = function () { location.href = linkFor(n); };
        if (!n.is_read) markRead(n.id).then(run); else run();
      }
    });
    if (filterBtn) filterBtn.addEventListener('click', openFilterPicker);
    if (typeBtn) typeBtn.addEventListener('click', openTypePicker);
    if (markAll) markAll.addEventListener('click', async function () {
      XW.setBusy(markAll, true, 'Marking…');
      try {
        await api('/notifications/read-all', { method: 'POST' });
        state.items.forEach(function (n) { n.is_read = true; });
        state.unread = 0;
        render(); XW.refreshBadges();
        XW.toast('All notifications marked read.', 'success');
      } catch (err) { XW.toastError(err); }
      finally { XW.setBusy(markAll, false); }
    });
    if (moreBtn) moreBtn.addEventListener('click', function () { load(false); });
    load(true);
    XW.poll(function () { load(true); }, 30000);
  }

  /* ====================================================================== */
  /*  SETTINGS HUB                                                          */
  /* ====================================================================== */
  var ACCENT_OPTIONS = [
    ['emerald', 'Emerald'], ['gold', 'Gold'], ['sapphire', 'Sapphire'],
    ['teal', 'Teal'], ['violet', 'Violet'], ['rose', 'Rose']
  ];
  var ACCENT_PRESETS_UI = [
    { value: 'emerald', label: 'Emerald', hex: '#0F3D2E', desc: 'Signature NAMETS green' },
    { value: 'gold', label: 'Royal Gold', hex: '#7a5a12', desc: 'Warm gold accents' },
    { value: 'sapphire', label: 'Sapphire', hex: '#173a6b', desc: 'Calm ocean blue' },
    { value: 'teal', label: 'Teal', hex: '#0d5554', desc: 'Fresh blue-green' },
    { value: 'violet', label: 'Violet', hex: '#43307a', desc: 'Deep royal violet' },
    { value: 'rose', label: 'Rose', hex: '#7d2338', desc: 'Bold burgundy rose' }
  ];
  var GOLD_PRESETS_UI = [
    { value: 'gold', label: 'Classic Gold', hex: '#C8A951', desc: 'The NAMETS signature gold' },
    { value: 'bronze', label: 'Warm Bronze', hex: '#B0783F', desc: 'Earthy metallic bronze' },
    { value: 'champagne', label: 'Champagne', hex: '#D9BC63', desc: 'Soft celebratory shine' },
    { value: 'emerald', label: 'Emerald Leaf', hex: '#2F8F6B', desc: 'Green-tinted highlights' },
    { value: 'sapphire', label: 'Lapis Blue', hex: '#4A78C2', desc: 'Cool sapphire highlights' },
    { value: 'rose', label: 'Rose Copper', hex: '#C06C84', desc: 'Soft copper rose' }
  ];
  var SETTINGS_TABS = [
    { value: 'appearance', label: 'Appearance', desc: 'Theme, accent, gold icons, density', icon: 'fa-palette' },
    { value: 'site', label: 'Site & rules', desc: 'Identity, application windows, print', icon: 'fa-globe' },
    { value: 'memo', label: 'Memo routing', desc: 'Sending policy and rank rules', icon: 'fa-shield-halved' },
    { value: 'mosque', label: 'Mosque showcase', desc: 'Cover, slides and info', icon: 'fa-mosque' },
    { value: 'data', label: 'Data tools', desc: 'Import, export and backups', icon: 'fa-database' }
  ];
  function hexToRgb(v) {
    var h = String(v || '').replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [15, 61, 46];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function mixHex(a, b, amt) {
    var x = hexToRgb(a), y = hexToRgb(b);
    function p(n) { return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0'); }
    return '#' + p(x[0] + (y[0] - x[0]) * amt) + p(x[1] + (y[1] - x[1]) * amt) + p(x[2] + (y[2] - x[2]) * amt);
  }
  function cleanHex(v) {
    var raw = String(v || '').trim();
    if (raw && raw.charAt(0) !== '#') raw = '#' + raw;
    return /^#[0-9a-fA-F]{6}$/.test(raw) ? raw.toUpperCase() : '';
  }
  function initSettings(root) {
    var nav = q('[data-settings-tabs]', root);
    var body = q('[data-settings-panel]', root);
    var pickerBtn = q('[data-settings-picker]', root);
    if (!body) return;
    var initialTab = readQuery('tab') || 'appearance';
    if (!SETTINGS_TABS.some(function (t) { return t.value === initialTab; })) initialTab = 'appearance';
    var state = { tab: initialTab, profile: null, loaded: {} };
    var caps = {
      site: 'can_manage_settings', memo: 'can_manage_memo_policy',
      mosque: 'can_manage_mosque', roles: 'can_assign_offices'
    };
    function allowed(tab) {
      if (tab === 'appearance' || tab === 'data') return true;
      return !!(state.profile && state.profile[caps[tab]]);
    }
    function feedback(text, tone) {
      var el = q('[data-settings-feedback]', root);
      if (!el) { XW.toast(text, tone || 'info'); return; }
      el.hidden = false;
      el.className = 'xw-alert ' + (tone || 'info');
      el.innerHTML = icon(tone === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-info') + '<span></span>';
      q('span', el).textContent = text;
      clearTimeout(el._t);
      el._t = setTimeout(function () { el.hidden = true; }, 6000);
    }
    function paintPicker() {
      var meta = SETTINGS_TABS.filter(function (t) { return t.value === state.tab; })[0] || SETTINGS_TABS[0];
      var label = q('[data-settings-trigger-label]', root);
      var ico = q('[data-settings-trigger-icon]', root);
      if (label) label.textContent = meta.label;
      if (ico) ico.className = 'fas ' + meta.icon;
    }
    function openSettingsPicker() {
      XW.openPicker({
        eyebrow: 'Settings', title: 'Choose a settings section',
        subtitle: 'Appearance, site rules, memo routing, mosque and data tools.',
        icon: 'fa-sliders', value: state.tab, searchable: false,
        options: SETTINGS_TABS.filter(function (t) { return allowed(t.value); }).map(function (t) {
          return { value: t.value, label: t.label, description: t.desc, icon: t.icon };
        }),
        onSelect: choose
      });
    }
    function choose(tab) {
      if (!allowed(tab)) tab = 'appearance';
      state.tab = tab;
      setQuery({ tab: tab === 'appearance' ? null : tab });
      qa('[data-settings-tab]', root).forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-settings-tab') === tab);
      });
      paintPicker();
      renderPanel(tab);
    }
    function optionRows(options, value) {
      return options.map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(value) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('');
    }
    function switchRow(name, label, hint, checked) {
      return '<label class="xw-switch-row"><span><strong>' + esc(label) + '</strong><small>' + esc(hint || '') +
        '</small></span><input type="checkbox" data-site-field="' + esc(name) + '"' + (checked ? ' checked' : '') +
        '><span class="xw-switch" aria-hidden="true"></span></label>';
    }
    function field(name, label, value, type, extra) {
      return '<div class="xw-field"><label>' + esc(label) + '</label><input class="xw-input" data-site-field="' +
        esc(name) + '" type="' + (type || 'text') + '" value="' + esc(value == null ? '' : value) + '" ' +
        (extra || '') + '></div>';
    }
    /* -------- appearance -------- */
    function renderAppearance() {
      body.innerHTML = skeleton(3);
      api('/settings').then(function (data) {
        var ui = data.ui || {};
        var prefs = data.prefs || {};
        var notes = prefs.notifications || {};
        var current = Object.assign({
          theme: 'auto', accent: 'emerald', accent_custom: '', gold: 'gold', gold_custom: '',
          density: 'comfortable', motion: 'on', layout: 'rail'
        }, ui);
        if (!ACCENT_PRESETS_UI.some(function (p) { return p.value === current.accent; }) && current.accent !== 'custom') current.accent = 'emerald';
        if (!GOLD_PRESETS_UI.some(function (p) { return p.value === current.gold; }) && current.gold !== 'custom') current.gold = 'gold';
        if (!cleanHex(current.accent_custom)) current.accent_custom = '#166E4E';
        if (!cleanHex(current.gold_custom)) current.gold_custom = '#C8A951';

        function currentAccentHex() {
          if (current.accent === 'custom') return cleanHex(current.accent_custom) || '#166E4E';
          var p = ACCENT_PRESETS_UI.filter(function (x) { return x.value === current.accent; })[0] || ACCENT_PRESETS_UI[0];
          return p.hex;
        }
        function currentGoldHex() {
          if (current.gold === 'custom') return cleanHex(current.gold_custom) || '#C8A951';
          var p = GOLD_PRESETS_UI.filter(function (x) { return x.value === current.gold; })[0] || GOLD_PRESETS_UI[0];
          return p.hex;
        }
        function accentCard(p) {
          var active = current.accent === p.value;
          return '<button type="button" class="xw-swap' + (active ? ' active' : '') + '" data-accent-value="' + esc(p.value) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            '<span class="xw-swap-check"><i class="fas fa-check"></i></span>' +
            '<span class="xw-swap-visual" style="background:' + mixHex(p.hex, '#ffffff', 0.86) + '">' +
            '<span class="bar" style="background:' + p.hex + '"></span>' +
            '<span class="stack"><i style="background:' + p.hex + ';opacity:.28"></i><i style="background:' + p.hex + ';opacity:.14"></i></span>' +
            '<span class="dot" style="background:' + currentGoldHex() + '"></span></span>' +
            '<strong>' + esc(p.label) + '</strong><small>' + esc(p.desc) + '</small></button>';
        }
        function goldCard(p) {
          var active = current.gold === p.value;
          return '<button type="button" class="xw-swap' + (active ? ' active' : '') + '" data-gold-value="' + esc(p.value) + '" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            '<span class="xw-swap-check"><i class="fas fa-check"></i></span>' +
            '<span class="xw-swap-visual" style="background:' + mixHex(p.hex, '#ffffff', 0.84) + '">' +
            '<span class="bar" style="background:' + p.hex + '"></span>' +
            '<span class="stack"><i style="background:' + p.hex + ';opacity:.32"></i><i style="background:' + p.hex + ';opacity:.16"></i></span>' +
            '<span class="dot" style="background:#17261e"></span></span>' +
            '<strong>' + esc(p.label) + '</strong><small>' + esc(p.desc) + '</small></button>';
        }
        function customCard(kind, label, desc) {
          var isAccent = kind === 'accent';
          var val = current[kind + '_custom'];
          var hex = cleanHex(val) || (isAccent ? '#166E4E' : '#C8A951');
          var active = current[kind] === 'custom';
          return '<button type="button" class="xw-swap' + (active ? ' active' : '') + '" data-' + kind + '-value="custom" aria-pressed="' + (active ? 'true' : 'false') + '">' +
            '<span class="xw-swap-check"><i class="fas fa-check"></i></span>' +
            '<span class="xw-swap-visual" style="background:' + mixHex(hex, '#ffffff', 0.86) + '">' +
            '<span class="bar" style="background:' + hex + '"></span>' +
            '<span class="stack"><i style="background:' + hex + ';opacity:.28"></i><i style="background:' + hex + ';opacity:.14"></i></span>' +
            '<span class="dot" style="background:' + (isAccent ? currentGoldHex() : hex) + '"></span></span>' +
            '<strong>' + label + ' <i class="fas fa-sliders"></i></strong><small>' + desc + '</small></button>';
        }
        function switchRowPref(name, label, hint, checked) {
          return '<label class="xw-switch-row"><span class="meta"><strong>' + esc(label) + '</strong><small>' + esc(hint) + '</small></span>' +
            '<span class="xw-switch"><input type="checkbox" data-notify-field="' + name + '"' + (checked ? ' checked' : '') + '><span aria-hidden="true"></span></span></label>';
        }
        function uiChip(value) { return '<span>' + esc(value) + '</span>'; }
        body.innerHTML =
          '<section class="xw-card xw-appearance-card">' +
            '<div class="xw-card-head"><div><h2><i class="fas fa-palette"></i> Appearance studio</h2>' +
            '<p>Shape your workspace with a theme, accent colour and gold menu icons. Changes preview live and sync across devices.</p></div>' +
            '<span class="xw-badge green"><i class="fas fa-wand-magic-sparkles"></i> Live preview</span></div>' +
            '<div class="xw-appearance-grid">' +
              '<div class="xw-appearance-main">' +
                '<div class="xw-appearance-block">' +
                  '<div class="xw-appearance-label"><strong>Theme</strong><small>Choose light, dark or follow your device.</small></div>' +
                  '<div class="xw-choice-grid xw-choice-grid-3" data-ui-group="theme">' +
                    ['auto', 'light', 'dark'].map(function (o) {
                      var label = o === 'auto' ? 'Auto' : o === 'light' ? 'Light' : 'Dark';
                      var hint = o === 'auto' ? 'Follow device' : o === 'light' ? 'Bright surfaces' : 'Low-light comfort';
                      return '<button type="button" class="xw-choice' + (current.theme === o ? ' active' : '') + '" data-ui-value="' + o + '">' +
                        '<strong><i class="fas fa-' + (o === 'auto' ? 'circle-half-stroke' : o === 'light' ? 'sun' : 'moon') + '"></i> ' + label + '</strong><small>' + hint + '</small></button>';
                    }).join('') +
                  '</div>' +
                '</div>' +
                '<div class="xw-appearance-block">' +
                  '<div class="xw-appearance-label"><strong>Accent colour</strong><small>Used for primary buttons, active states and highlights.</small></div>' +
                  '<div class="xw-swap-grid" data-accent-grid>' +
                    ACCENT_PRESETS_UI.map(accentCard).join('') + customCard('accent', 'Custom colour', 'Pick any HEX colour') +
                  '</div>' +
                  '<div class="xw-custom-row" data-accent-custom-row>' +
                    '<span class="xw-color-pick"><input type="color" data-color="accent" value="' + esc(cleanHex(current.accent_custom) || '#166E4E') + '" aria-label="Pick custom accent colour"></span>' +
                    '<input class="xw-hex-input" data-hex="accent" value="' + esc(cleanHex(current.accent_custom) || '#166E4E') + '" maxlength="7" placeholder="#166E4E" aria-label="Custom accent HEX code">' +
                    '<span class="xw-muted small">Type a 6-digit HEX code, e.g. #166E4E</span>' +
                  '</div>' +
                '</div>' +
                '<div class="xw-appearance-block">' +
                  '<div class="xw-appearance-label"><strong>Menu icons &amp; gold highlights</strong><small>Colours the sidebar, bottom dock and menu icons.</small></div>' +
                  '<div class="xw-swap-grid" data-gold-grid>' +
                    GOLD_PRESETS_UI.map(goldCard).join('') + customCard('gold', 'Custom colour', 'Pick any HEX colour') +
                  '</div>' +
                  '<div class="xw-custom-row" data-gold-custom-row>' +
                    '<span class="xw-color-pick"><input type="color" data-color="gold" value="' + esc(cleanHex(current.gold_custom) || '#C8A951') + '" aria-label="Pick custom menu icon colour"></span>' +
                    '<input class="xw-hex-input" data-hex="gold" value="' + esc(cleanHex(current.gold_custom) || '#C8A951') + '" maxlength="7" placeholder="#C8A951" aria-label="Custom menu icon HEX code">' +
                    '<span class="xw-muted small">Type a 6-digit HEX code, e.g. #C8A951</span>' +
                  '</div>' +
                '</div>' +
                '<div class="xw-appearance-block">' +
                  '<div class="xw-appearance-label"><strong>Layout &amp; motion</strong><small>Fine-tune spacing, density and animation.</small></div>' +
                  '<div class="xw-form-grid xw-form-grid-3">' +
                    '<div class="xw-field"><label>Density</label><select class="xw-select" data-ui-select="density">' +
                    optionRows([['comfortable', 'Comfortable'], ['compact', 'Compact'], ['roomy', 'Roomy']], current.density) + '</select></div>' +
                    '<div class="xw-field"><label>Motion</label><select class="xw-select" data-ui-select="motion">' +
                    optionRows([['on', 'On'], ['off', 'Reduced']], current.motion) + '</select></div>' +
                    '<div class="xw-field"><label>Layout</label><select class="xw-select" data-ui-select="layout">' +
                    optionRows([['rail', 'Sidebar rail'], ['wide', 'Wide content'], ['compact', 'Compact']], current.layout) + '</select></div>' +
                  '</div>' +
                '</div>' +
                '<div class="xw-appearance-block">' +
                  '<div class="xw-appearance-label"><strong>Notifications</strong><small>Choose which alerts you want to receive.</small></div>' +
                  '<div class="xw-stack-tight">' +
                    switchRowPref('prayer', 'Prayer-time alerts', 'Gentle reminders at each prayer.', notes.prayer) +
                    switchRowPref('announcements', 'Announcements', 'New association announcements.', notes.announcements) +
                    switchRowPref('events', 'Events', 'Upcoming events and reminders.', notes.events) +
                    switchRowPref('reminders', 'Personal reminders', 'Tasks, memos and follow-ups.', notes.reminders) +
                    switchRowPref('islam', 'Study Hub', 'New lessons and certificate updates.', notes.islam) +
                  '</div>' +
                '</div>' +
              '</div>' +
              '<aside class="xw-appearance-side">' +
                '<div class="xw-theme-preview" data-theme-preview>' +
                  '<div class="xw-theme-preview-side">' +
                    '<b><i class="fas fa-house"></i> Dashboard</b>' +
                    '<b class="on"><i class="fas fa-comment-dots"></i> Messages</b>' +
                    '<b><i class="fas fa-list-check"></i> Tasks</b>' +
                    '<b><i class="fas fa-file-signature"></i> Memos</b>' +
                    '<b><i class="fas fa-bell"></i> Notifications</b>' +
                  '</div>' +
                  '<div class="xw-theme-preview-main">' +
                    '<span class="xw-pv-title">Assalamu Alaikum</span>' +
                    '<div class="xw-pv-chips"><span>Active accent</span><span class="gold"><i class="fas fa-star"></i> Gold icons</span></div>' +
                    '<div class="xw-row"><span class="xw-pv-btn"><i class="fas fa-bell"></i> Primary action</span></div>' +
                    '<p class="xw-muted small" style="margin:0">Sidebar, dock and highlights follow your palette.</p>' +
                  '</div>' +
                '</div>' +
                '<ul class="xw-appearance-notes">' +
                  '<li><i class="fas fa-circle-check"></i> Your choices override the admin defaults.</li>' +
                  '<li><i class="fas fa-circle-check"></i> Saved to your profile and synced across devices.</li>' +
                  '<li><i class="fas fa-circle-check"></i> Administrators set organisation-wide defaults in Site &amp; rules.</li>' +
                '</ul>' +
              '</aside>' +
            '</div>' +
            '<div class="xw-savebar">' +
              '<div class="meta"><strong>Looks good?</strong>Preview updates instantly; save to keep this palette on every device.</div>' +
              '<button type="button" class="xw-btn primary" data-appearance-save><i class="fas fa-floppy-disk"></i> Save appearance</button>' +
            '</div>' +
          '</section>';

        function paintSwaps() {
          qa('[data-accent-value]', body).forEach(function (b) {
            var on = b.getAttribute('data-accent-value') === current.accent;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          qa('[data-gold-value]', body).forEach(function (b) {
            var on = b.getAttribute('data-gold-value') === current.gold;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          var acRow = q('[data-accent-custom-row]', body);
          if (acRow) acRow.hidden = current.accent !== 'custom';
          var gcRow = q('[data-gold-custom-row]', body);
          if (gcRow) gcRow.hidden = current.gold !== 'custom';
          var aHex = cleanHex(current.accent_custom) || '#166E4E';
          var gHex = cleanHex(current.gold_custom) || '#C8A951';
          var acVisual = q('[data-accent-value="custom"] .xw-swap-visual', body);
          if (acVisual) {
            acVisual.style.background = mixHex(aHex, '#ffffff', 0.86);
            var acBar = q('.bar', acVisual); if (acBar) acBar.style.background = aHex;
            qa('.stack i', acVisual).forEach(function (el, i) { el.style.background = aHex; el.style.opacity = i === 0 ? '.28' : '.14'; });
            var acDot = q('.dot', acVisual); if (acDot) acDot.style.background = currentGoldHex();
          }
          var gcVisual = q('[data-gold-value="custom"] .xw-swap-visual', body);
          if (gcVisual) {
            gcVisual.style.background = mixHex(gHex, '#ffffff', 0.86);
            var gcBar = q('.bar', gcVisual); if (gcBar) gcBar.style.background = gHex;
            qa('.stack i', gcVisual).forEach(function (el, i) { el.style.background = gHex; el.style.opacity = i === 0 ? '.28' : '.14'; });
          }
          qa('[data-accent-grid] .xw-swap-visual .dot', body).forEach(function (dot) {
            if (dot.closest('[data-accent-value="custom"]')) return;
            dot.style.background = currentGoldHex();
          });
          var aColor = q('[data-color="accent"]', body); if (aColor) aColor.value = aHex;
          var aInput = q('[data-hex="accent"]', body);
          if (aInput && document.activeElement !== aInput) aInput.value = aHex;
          var gColor = q('[data-color="gold"]', body); if (gColor) gColor.value = gHex;
          var gInput = q('[data-hex="gold"]', body);
          if (gInput && document.activeElement !== gInput) gInput.value = gHex;
        }
        function paintPreview() {
          var pv = q('[data-theme-preview]', body);
          if (!pv) return;
          var accent = currentAccentHex(), gold = currentGoldHex();
          var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
          var dark = current.theme === 'dark' || (current.theme === 'auto' && prefersDark);
          pv.style.setProperty('--pv-accent', accent);
          pv.style.setProperty('--pv-gold', gold);
          pv.style.setProperty('--pv-soft', mixHex(accent, '#ffffff', 0.86));
          pv.style.setProperty('--pv-gold-soft', mixHex(gold, '#ffffff', 0.84));
          pv.style.setProperty('--pv-gold-ink', mixHex(gold, '#2a1f05', 0.5));
          pv.style.setProperty('--pv-surface', dark ? '#11231b' : '#ffffff');
          pv.style.setProperty('--pv-text', dark ? '#eaf3ee' : '#1c2b23');
        }
        function preview() { XW.applyUiPrefs(current); paintSwaps(); paintPreview(); }

        qa('[data-ui-group]', body).forEach(function (group) {
          group.addEventListener('click', function (e) {
            var b = e.target.closest('[data-ui-value]');
            if (!b) return;
            qa('[data-ui-value]', group).forEach(function (x) { x.classList.toggle('active', x === b); });
            current[group.getAttribute('data-ui-group')] = b.getAttribute('data-ui-value');
            preview();
          });
        });
        var accentGrid = q('[data-accent-grid]', body);
        if (accentGrid) accentGrid.addEventListener('click', function (e) {
          var b = e.target.closest('[data-accent-value]');
          if (!b) return;
          current.accent = b.getAttribute('data-accent-value');
          preview();
        });
        var goldGrid = q('[data-gold-grid]', body);
        if (goldGrid) goldGrid.addEventListener('click', function (e) {
          var b = e.target.closest('[data-gold-value]');
          if (!b) return;
          current.gold = b.getAttribute('data-gold-value');
          preview();
        });
        qa('[data-color]', body).forEach(function (input) {
          input.addEventListener('input', function () {
            var key = input.getAttribute('data-color');
            var hex = cleanHex(input.value);
            if (!hex) return;
            if (key === 'accent') current.accent_custom = hex; else current.gold_custom = hex;
            preview();
          });
        });
        qa('[data-hex]', body).forEach(function (input) {
          input.addEventListener('input', function () {
            var key = input.getAttribute('data-hex');
            var hex = cleanHex(input.value);
            var row = input.closest('.xw-custom-row');
            if (row) row.classList.toggle('is-invalid', !hex);
            if (hex) {
              if (key === 'accent') current.accent_custom = hex; else current.gold_custom = hex;
              preview();
            }
          });
          input.addEventListener('blur', function () {
            var key = input.getAttribute('data-hex');
            var fallback = key === 'accent' ? '#166E4E' : '#C8A951';
            var hex = cleanHex(input.value) || (key === 'accent' ? cleanHex(current.accent_custom) : cleanHex(current.gold_custom)) || fallback;
            if (key === 'accent') current.accent_custom = hex; else current.gold_custom = hex;
            input.value = hex;
            var row = input.closest('.xw-custom-row');
            if (row) row.classList.remove('is-invalid');
            preview();
          });
        });
        qa('[data-ui-select]', body).forEach(function (sel) {
          sel.addEventListener('change', function () {
            current[sel.getAttribute('data-ui-select')] = sel.value; preview();
          });
        });
        q('[data-appearance-save]', body).addEventListener('click', async function (e) {
          var btn = e.currentTarget;
          var notifications = {};
          qa('[data-notify-field]', body).forEach(function (input) {
            notifications[input.getAttribute('data-notify-field')] = input.checked;
          });
          if (current.accent === 'custom' && !cleanHex(current.accent_custom)) current.accent = 'emerald';
          if (current.gold === 'custom' && !cleanHex(current.gold_custom)) current.gold = 'gold';
          XW.setBusy(btn, true, 'Saving…');
          try {
            var res = await api('/settings', { method: 'POST', body: { ui: current, notifications: notifications } });
            var savedUi = (res && res.ui) || current;
            XW.rememberUiPrefs(savedUi);
            feedback('Appearance saved. Your workspace will look like this on every device.', 'success');
            XW.toast('Appearance saved.', 'success');
          } catch (err) { XW.errorModal(err); }
          finally { XW.setBusy(btn, false); }
        });
        paintSwaps();
        paintPreview();
      }).catch(function (err) {
        body.innerHTML = empty('fa-triangle-exclamation', 'Appearance could not load', XW.friendlyErrorText(err));
        XW.errorModal(err, { title: 'Appearance could not load', autoDismiss: 6500 });
      });
    }
    /* Shows the real homepage loader, unsaved choices included, at desktop
       and phone size. Each screen is the live page scaled down. */
    function loaderPreview(style, speed) {
      var src = '/app/loader-preview?style=' + encodeURIComponent(style) + '&speed=' + encodeURIComponent(speed);
      function screen(label, w, h) {
        return '<figure class="xw-lp-fig" style="--w:' + w + ';--h:' + h + '"><div class="xw-lp-screen"><iframe title="' + label +
          ' loader preview" src="' + esc(src) + '" width="' + w + '" height="' + h + '"></iframe></div><figcaption>' + label + '</figcaption></figure>';
      }
      var el = document.createElement('div');
      el.className = 'xw-lp';
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'Loader animation preview');
      el.innerHTML = '<div class="xw-lp-box"><div class="xw-lp-head"><h2>Homepage animation</h2>' +
        '<button type="button" class="xw-btn" data-lp-replay>' + icon('fa-rotate-right') + ' Replay</button>' +
        '<button type="button" class="xw-btn primary" data-lp-close>Close</button></div>' +
        '<div class="xw-lp-row">' + screen('Desktop', 1280, 800) + screen('Phone', 390, 844) + '</div></div>';
      var opener = document.activeElement;
      function fit() {
        qa('.xw-lp-fig', el).forEach(function (f) {
          var box = q('.xw-lp-screen', f);
          q('iframe', f).style.transform = 'scale(' + box.clientWidth / Number(f.style.getPropertyValue('--w')) + ')';
        });
      }
      function close() {
        window.removeEventListener('resize', fit);
        document.removeEventListener('keydown', onKey);
        el.remove();
        if (opener && opener.focus) opener.focus();
      }
      function onKey(e) { if (e.key === 'Escape') close(); }
      document.body.appendChild(el);
      fit();
      window.addEventListener('resize', fit);
      document.addEventListener('keydown', onKey);
      el.addEventListener('click', function (e) { if (e.target === el) close(); });
      q('[data-lp-close]', el).addEventListener('click', close);
      q('[data-lp-replay]', el).addEventListener('click', function () {
        qa('iframe', el).forEach(function (f) { f.src = src; });
      });
      q('[data-lp-close]', el).focus();
    }
    /* -------- site & rules -------- */
    function renderSite() {
      body.innerHTML = skeleton(3);
      api('/admin/settings/site').then(function (data) {
        var s = data.settings || {};
        body.innerHTML = '<section class="xw-card"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
          icon('fa-globe') + ' Site & rules</h2><p class="xw-muted">Public identity, application windows and print defaults.</p></div></div>' +
          '<div class="xw-form-grid">' +
          field('site_name', 'Site name', s.site_name) + field('site_tagline', 'Tagline', s.site_tagline) +
          field('support_email', 'Support email', s.support_email, 'email') +
          '<div class="xw-field"><label>Default theme</label><select class="xw-select" data-site-field="default_theme">' +
          optionRows([['auto', 'Follow device'], ['light', 'Light'], ['dark', 'Dark']], s.default_theme) + '</select></div>' +
          '<div class="xw-field"><label>Default accent</label><select class="xw-select" data-site-field="default_accent">' +
          optionRows(ACCENT_OPTIONS.concat([['custom', 'Custom colour']]), s.default_accent) + '</select></div>' +
          '<div class="xw-field"><label>Default accent colour (custom)</label><div class="xw-color-row">' +
          '<span class="xw-color-pick"><input type="color" data-site-color="default_accent_custom" value="' + esc(cleanHex(s.default_accent_custom) || '#166E4E') + '" aria-label="Pick default accent colour"></span>' +
          '<input class="xw-hex-input" data-site-field="default_accent_custom" value="' + esc(s.default_accent_custom || '') + '" maxlength="7" placeholder="#166E4E"></div></div>' +
          '<div class="xw-field"><label>Default menu icon colour</label><select class="xw-select" data-site-field="default_gold">' +
          optionRows(GOLD_PRESETS_UI.map(function (g) { return [g.value, g.label]; }).concat([['custom', 'Custom colour']]), s.default_gold) + '</select></div>' +
          '<div class="xw-field"><label>Default menu icon colour (custom)</label><div class="xw-color-row">' +
          '<span class="xw-color-pick"><input type="color" data-site-color="default_gold_custom" value="' + esc(cleanHex(s.default_gold_custom) || '#C8A951') + '" aria-label="Pick default menu icon colour"></span>' +
          '<input class="xw-hex-input" data-site-field="default_gold_custom" value="' + esc(s.default_gold_custom || '') + '" maxlength="7" placeholder="#C8A951"></div></div>' +
          '<div class="xw-field"><label>Default density</label><select class="xw-select" data-site-field="default_density">' +
          optionRows([['comfortable', 'Comfortable'], ['compact', 'Compact'], ['roomy', 'Roomy']], s.default_density) + '</select></div>' +
          '<div class="xw-field"><label>Default layout</label><select class="xw-select" data-site-field="default_layout">' +
          optionRows([['rail', 'Rail'], ['wide', 'Wide'], ['compact', 'Compact']], s.default_layout) + '</select></div>' +
          '<div class="xw-field"><label>Motion</label><select class="xw-select" data-site-field="default_motion">' +
          optionRows([['on', 'On'], ['off', 'Reduced']], s.default_motion) + '</select></div>' +
          '<div class="xw-field"><label>Hero style</label><select class="xw-select" data-site-field="hero_style">' +
          optionRows([['slides', 'Slides'], ['glass', 'Liquid glass']], s.hero_style) + '</select></div>' +
          field('hero_glass_headline', 'Glass hero headline', s.hero_glass_headline) +
          field('hero_glass_text', 'Glass hero text', s.hero_glass_text) +
          '<div class="xw-field"><label>Homepage loader</label><select class="xw-select" data-site-field="loader_style">' +
          optionRows([['mix', 'A different one each time'], ['night', 'The Kaaba at night'], ['dawn', 'The Kaaba at dawn'], ['lanterns', 'Lanterns'], ['pattern', 'Gold star pattern']], s.loader_style) + '</select>' +
          '<button type="button" class="xw-btn" data-loader-preview style="margin-top:8px">' + icon('fa-play') + ' Preview animation</button></div>' +
          field('loader_speed', 'Loader speed (%)', s.loader_speed, 'number', 'min="50" max="200" step="10"') +
          field('loader_fast_ms', 'Fast network threshold (ms)', s.loader_fast_ms, 'number', 'min="20" max="5000" step="10"') +
          field('loader_slow_ms', 'Slow network threshold (ms)', s.loader_slow_ms, 'number', 'min="60" max="10000" step="10"') +
          field('loader_fast_seconds', 'Fast network hold (s)', s.loader_fast_seconds, 'number', 'min="0.9" max="6" step="0.1"') +
          field('loader_slow_seconds', 'Slow network hold (s)', s.loader_slow_seconds, 'number', 'min="0.9" max="6" step="0.1"') +
          field('print_motto', 'Print motto', s.print_motto) +
          field('print_footer', 'Print footer', s.print_footer) +
          '</div><div class="xw-stack" style="margin-top:14px">' +
          switchRow('loader_enabled', 'Homepage load animation', 'Show the branded cube or sweep on homepage load/refresh.', s.loader_enabled) +
          switchRow('loader_adaptive', 'Network-adaptive timing', 'Slow networks stretch the loader; fast networks shorten it.', s.loader_adaptive) +
          switchRow('membership_applications_open', 'Membership applications', 'Accept new member applications.', s.membership_applications_open) +
          switchRow('tutor_applications_open', 'Tutor applications', 'Let students apply to tutor.', s.tutor_applications_open) +
          switchRow('islamiyya_registration_open', 'Islamiyya registration', 'Open the Islamiyya intake.', s.islamiyya_registration_open) +
          switchRow('tutor_evaluations_open', 'Tutor evaluations', 'Students may evaluate tutors.', s.tutor_evaluations_open) +
          switchRow('islamic_pattern', 'Islamic pattern', 'Decorative texture on public heroes.', s.islamic_pattern) +
          switchRow('show_bismillah', 'Bismillah on public pages', 'Show the opening line above page titles.', s.show_bismillah) +
          switchRow('watermark_enabled', 'Printed watermark', 'Faint crest behind printed pages.', s.watermark_enabled) +
          switchRow('browser_notifications_enabled', 'Browser notifications', 'Master switch for prayer-time alerts.', s.browser_notifications_enabled) +
          '</div><div class="xw-row" style="margin-top:18px"><button type="button" class="xw-btn primary" data-site-save>' +
          icon('fa-floppy-disk') + ' Save site & rules</button></div></section>';
        qa('[data-site-color]', body).forEach(function (input) {
          input.addEventListener('input', function () {
            var target = q('[data-site-field="' + input.getAttribute('data-site-color') + '"]', body);
            if (target) target.value = String(input.value || '').toUpperCase();
          });
        });
        qa('[data-site-field]', body).forEach(function (input) {
          if (input.classList.contains('xw-hex-input')) {
            input.addEventListener('input', function () {
              var picker = q('[data-site-color="' + input.getAttribute('data-site-field') + '"]', body);
              var hex = cleanHex(input.value);
              if (picker && hex) picker.value = hex;
            });
          }
        });
        q('[data-loader-preview]', body).addEventListener('click', function () {
          loaderPreview(q('[data-site-field="loader_style"]', body).value, Number(q('[data-site-field="loader_speed"]', body).value) || 100);
        });
        q('[data-site-save]', body).addEventListener('click', async function (e) {
          var payload = {};
          qa('[data-site-field]', body).forEach(function (input) {
            var key = input.getAttribute('data-site-field');
            if (input.type === 'checkbox') payload[key] = input.checked;
            else if (input.type === 'number') payload[key] = Number(input.value || 0);
            else payload[key] = input.value;
          });
          XW.setBusy(e.currentTarget, true, 'Saving…');
          try {
            await api('/admin/settings/site', { method: 'POST', body: payload });
            feedback('Site and rules saved.', 'success');
            XW.toast('Site and rules saved.', 'success');
          } catch (err) { XW.errorModal(err); }
          finally { XW.setBusy(e.currentTarget, false); }
        });
      }).catch(function (err) {
        body.innerHTML = empty('fa-triangle-exclamation', 'Site settings could not load', XW.friendlyErrorText(err));
        XW.errorModal(err, { title: 'Site settings could not load', autoDismiss: 6500 });
      });
    }
    /* -------- memo routing -------- */
    function ruleCard(rule) {
      return '<article class="xw-rule-card" data-rule-id="' + rule.id + '"><div class="xw-row between"><strong>' +
        esc(rule.label) + '</strong>' + badge(rule.is_active ? 'Active' : 'Paused', rule.is_active ? 'success' : 'muted') + '</div>' +
        '<p class="xw-muted small">' + esc(rule.kind_label || rule.kind) + ' · ' +
        (rule.sender_office_name ? 'from ' + esc(rule.sender_office_name) : 'any sender') +
        ' (rank ≥ ' + (rule.sender_min_rank || 0) + ') → ' +
        (rule.recipient_office_name ? esc(rule.recipient_office_name) : 'any recipient') +
        ' (rank ≥ ' + (rule.recipient_min_rank || 0) + ')</p>' +
        '<div class="xw-rule-actions">' + (rule.allow ? badge('Allowed', 'success') : badge('Blocked', 'danger')) +
        '<button type="button" class="xw-btn ghost small" data-rule-edit="' + rule.id + '">' + icon('fa-pen') + ' Edit</button>' +
        '<button type="button" class="xw-btn danger small" data-rule-delete="' + rule.id + '">' + icon('fa-trash') + '</button></div></article>';
    }
    function renderMemo() {
      body.innerHTML = skeleton(3);
      api('/admin/memo-policy').then(function (data) {
        var policy = data.policy || {};
        var rules = data.rules || [];
        body.innerHTML = '<section class="xw-card"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
          icon('fa-shield-halved') + ' Memo sending policy</h2><p class="xw-muted">Who may send internal and external memos.</p></div></div>' +
          '<div class="xw-stack">' +
          switchRow('allow_exco_internal', 'Exco internal memos', 'Exco members can send internal memos.', policy.allow_exco_internal) +
          switchRow('allow_exco_external', 'Exco external memos', 'Exco members can send external memos.', policy.allow_exco_external) +
          switchRow('allow_office_internal', 'Office internal memos', 'Office holders can send internal memos.', policy.allow_office_internal) +
          switchRow('allow_office_external', 'Office external memos', 'Office holders can send external memos.', policy.allow_office_external) +
          '</div><div class="xw-row" style="margin-top:16px"><button type="button" class="xw-btn primary" data-policy-save>' +
          icon('fa-floppy-disk') + ' Save policy</button></div></section>' +
          '<section class="xw-card" style="margin-top:18px"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
          icon('fa-route') + ' Routing rules</h2><p class="xw-muted">Rank- and office-based exceptions applied before the policy.</p></div>' +
          '<button type="button" class="xw-btn subtle small" data-rule-new>' + icon('fa-plus') + ' Add rule</button></div>' +
          '<div class="xw-stack" data-rule-list>' + (rules.length ? rules.map(ruleCard).join('') :
            empty('fa-route', 'No routing rules', 'The base policy above applies to every memo.')) + '</div></section>';
        q('[data-policy-save]', body).addEventListener('click', async function (e) {
          var payload = {};
          qa('[data-site-field]', body).forEach(function (input) { payload[input.getAttribute('data-site-field')] = input.checked; });
          XW.setBusy(e.currentTarget, true, 'Saving…');
          try {
            await api('/admin/memo-policy', { method: 'POST', body: payload });
            feedback('Memo policy saved.', 'success'); XW.toast('Memo policy saved.', 'success');
          } catch (err) { XW.errorModal(err); }
          finally { XW.setBusy(e.currentTarget, false); }
        });
        function openRule(rule) {
          rule = rule || {};
          var offices = data.offices || [];
          var kinds = data.kinds || [];
          var h = XW.openModal({
            title: rule.id ? 'Edit routing rule' : 'New routing rule',
            body: '<div class="xw-form-grid">' +
              '<div class="xw-field span-2"><label>Label</label><input class="xw-input" data-rule-field="label" value="' + esc(rule.label || '') + '" maxlength="120"></div>' +
              '<div class="xw-field"><label>Memo kind</label><select class="xw-select" data-rule-field="kind">' +
              kinds.map(function (k) { return '<option value="' + esc(k.value) + '"' + (rule.kind === k.value ? ' selected' : '') + '>' + esc(k.label) + '</option>'; }).join('') + '</select></div>' +
              '<div class="xw-field"><label>Verdict</label><select class="xw-select" data-rule-field="allow">' +
              '<option value="1"' + (rule.allow !== false ? ' selected' : '') + '>Allow</option><option value="0"' + (rule.allow === false ? ' selected' : '') + '>Block</option></select></div>' +
              '<div class="xw-field"><label>Sender office</label><select class="xw-select" data-rule-field="sender_office"><option value="">Any office</option>' +
              offices.map(function (o) { return '<option value="' + o.id + '"' + (String(rule.sender_office) === String(o.id) ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</select></div>' +
              '<div class="xw-field"><label>Sender min rank</label><input class="xw-input" type="number" min="0" max="99" data-rule-field="sender_min_rank" value="' + (rule.sender_min_rank || 0) + '"></div>' +
              '<div class="xw-field"><label>Recipient office</label><select class="xw-select" data-rule-field="recipient_office"><option value="">Any office</option>' +
              offices.map(function (o) { return '<option value="' + o.id + '"' + (String(rule.recipient_office) === String(o.id) ? ' selected' : '') + '>' + esc(o.name) + '</option>'; }).join('') + '</select></div>' +
              '<div class="xw-field"><label>Recipient min rank</label><input class="xw-input" type="number" min="0" max="99" data-rule-field="recipient_min_rank" value="' + (rule.recipient_min_rank || 0) + '"></div>' +
              '<div class="xw-field"><label>Priority</label><input class="xw-input" type="number" min="0" max="99" data-rule-field="priority" value="' + (rule.priority || 0) + '"></div>' +
              '<label class="xw-check span-2"><input type="checkbox" data-rule-field="is_active"' + (rule.is_active !== false ? ' checked' : '') + '> Active</label>' +
              '</div>',
            footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
              '<button type="button" class="xw-btn primary" data-rule-save>' + icon('fa-floppy-disk') + ' Save rule</button>',
            onOpen: function (handle) {
              q('[data-rule-save]', handle.foot).addEventListener('click', async function (e) {
                var payload = { id: rule.id || undefined };
                qa('[data-rule-field]', handle.body).forEach(function (input) {
                  var key = input.getAttribute('data-rule-field');
                  if (input.type === 'checkbox') payload[key] = input.checked;
                  else if (input.type === 'number') payload[key] = Number(input.value || 0);
                  else payload[key] = input.value;
                });
                XW.setBusy(e.currentTarget, true, 'Saving…');
                try {
                  await api('/admin/memo-rules', { method: 'POST', body: payload });
                  handle.close(); feedback('Routing rule saved.', 'success'); renderMemo();
                } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(e.currentTarget, false); }
              });
            }
          });
        }
        q('[data-rule-new]', body).addEventListener('click', function () { openRule(null); });
        body.addEventListener('click', function (e) {
          var edit = e.target.closest('[data-rule-edit]');
          if (edit) {
            var rule = rules.find(function (r) { return r.id === Number(edit.getAttribute('data-rule-edit')); });
            if (rule) openRule(rule);
            return;
          }
          var del = e.target.closest('[data-rule-delete]');
          if (del) {
            var rid = del.getAttribute('data-rule-delete');
            XW.confirm({ title: 'Delete rule', message: 'Remove this routing rule?', danger: true, confirmText: 'Delete' })
              .then(function (yes) {
                if (!yes) return;
                return api('/admin/memo-rules/' + rid + '/delete', { method: 'POST' })
                  .then(function () { XW.toast('Rule deleted.', 'success'); renderMemo(); });
              }).catch(XW.toastError);
          }
        });
      }).catch(function (err) {
        body.innerHTML = empty('fa-triangle-exclamation', 'Memo policy could not load', XW.friendlyErrorText(err));
        XW.errorModal(err, { title: 'Memo policy could not load', autoDismiss: 6500 });
      });
    }
    /* -------- mosque showcase -------- */
    function renderMosque() {
      body.innerHTML = skeleton(3);
      api('/admin/mosque').then(function (data) {
        var info = data.info || {};
        var photos = data.photos || [];
        var cover = data.cover || {};
        var slides = data.slides || [];
        body.innerHTML = '<section class="xw-card"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
          icon('fa-mosque') + ' Mosque showcase</h2><p class="xw-muted">The cover photo and active slides rotate on the public mosque page.</p></div></div>' +
          '<div class="xw-mosque-gallery"><article class="xw-photo-card"><div class="thumb">' +
          (cover.url ? '<img src="' + esc(cover.url) + '" alt="Mosque cover">' : '<span class="xw-muted">No cover photo</span>') +
          '</div><div class="meta"><strong>Cover</strong><span>' + esc(cover.caption || 'Front-page card') + '</span></div></article>' +
          (slides.length ? slides.slice(0, 3).map(function (p) {
            return '<article class="xw-photo-card"><div class="thumb"><img src="' + esc(p.url) + '" alt="' + esc(p.caption || 'Mosque slide') + '"></div>' +
              '<div class="meta"><strong>' + esc(p.caption || 'Slide') + '</strong><span>Slideshow</span></div></article>';
          }).join('') : '<article class="xw-photo-card"><div class="thumb"><span class="xw-muted">No slides yet</span></div><div class="meta"><strong>Slideshow</strong><span>Add photos below</span></div></article>') +
          '</div><div class="xw-form-grid" style="margin-top:16px">' +
          field('location', 'Location', info.location) +
          field('imam_name', 'Imam / contact name', info.imam_name) +
          field('contact_email', 'Contact email', info.contact_email, 'email') +
          field('contact_phone', 'Contact phone', info.contact_phone) +
          '<div class="xw-field span-2"><label>Description</label><textarea class="xw-textarea" rows="3" data-site-field="description">' + esc(info.description || '') + '</textarea></div>' +
          '</div><div class="xw-row" style="margin-top:14px"><button type="button" class="xw-btn primary" data-mosque-info-save>' +
          icon('fa-floppy-disk') + ' Save mosque info</button></div></section>' +
          '<section class="xw-card" style="margin-top:18px"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
          icon('fa-upload') + ' Upload photo</h2><p class="xw-muted">JPG, PNG, GIF or WebP up to 12 MB.</p></div></div>' +
          '<div class="xw-form-grid"><div class="xw-field"><label>Photo</label><input class="xw-input" type="file" accept="image/*" data-mosque-file></div>' +
          '<div class="xw-field"><label>Kind</label><select class="xw-select" data-mosque-kind><option value="slide">Slideshow</option><option value="cover">Cover</option></select></div>' +
          '<div class="xw-field"><label>Caption</label><input class="xw-input" data-mosque-caption maxlength="200"></div>' +
          '<div class="xw-field"><label>Order</label><input class="xw-input" type="number" min="0" max="999" value="0" data-mosque-order></div>' +
          '<label class="xw-check"><input type="checkbox" data-mosque-active checked> Published</label></div>' +
          '<div class="xw-row" style="margin-top:14px"><button type="button" class="xw-btn gold" data-mosque-upload>' +
          icon('fa-upload') + ' Upload photo</button></div></section>' +
          '<section class="xw-card" style="margin-top:18px"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
          icon('fa-images') + ' Photo library</h2><p class="xw-muted">' + photos.length + ' photo' + (photos.length === 1 ? '' : 's') + '</p></div></div>' +
          '<div class="xw-mosque-gallery" data-mosque-photos>' + (photos.length ? photos.map(function (p) {
            return '<article class="xw-photo-card" data-photo-id="' + p.id + '"><div class="thumb">' +
              (p.url ? '<img src="' + esc(p.url) + '" alt="' + esc(p.caption || p.filename) + '">' : '') + '</div>' +
              '<span class="tag">' + esc(p.kind_label || p.kind) + (p.is_active ? '' : ' · paused') + '</span>' +
              '<div class="meta"><strong>' + esc(p.caption || p.filename) + '</strong><span>' + esc(XW.fmtSize(p.size)) + '</span></div>' +
              '<div class="xw-photo-actions"><button type="button" class="xw-btn ghost small" data-photo-edit="' + p.id + '">' +
              icon('fa-pen') + ' Edit</button><button type="button" class="xw-btn danger small" data-photo-delete="' + p.id + '">' +
              icon('fa-trash') + '</button></div></article>';
          }).join('') : empty('fa-images', 'No photos yet', 'Upload the first cover or slideshow photo.')) + '</div></section>';
        q('[data-mosque-info-save]', body).addEventListener('click', async function (e) {
          var payload = {};
          qa('[data-site-field]', body).forEach(function (input) { payload[input.getAttribute('data-site-field')] = input.value; });
          XW.setBusy(e.currentTarget, true, 'Saving…');
          try {
            await api('/admin/mosque/info', { method: 'POST', body: payload });
            feedback('Mosque information saved.', 'success'); XW.toast('Mosque information saved.', 'success');
          } catch (err) { XW.errorModal(err); }
          finally { XW.setBusy(e.currentTarget, false); }
        });
        q('[data-mosque-upload]', body).addEventListener('click', async function (e) {
          var file = q('[data-mosque-file]', body).files[0];
          if (!file) { feedback('Choose an image first.', 'danger'); return; }
          var fd = new FormData();
          fd.append('image', file);
          fd.append('kind', q('[data-mosque-kind]', body).value);
          fd.append('caption', q('[data-mosque-caption]', body).value);
          fd.append('order', q('[data-mosque-order]', body).value);
          fd.append('is_active', q('[data-mosque-active]', body).checked ? '1' : '0');
          XW.setBusy(e.currentTarget, true, 'Uploading…');
          try {
            await api('/admin/mosque/photos', { method: 'POST', body: fd });
            XW.toast('Photo uploaded.', 'success'); renderMosque();
          } catch (err) { XW.errorModal(err); XW.setBusy(e.currentTarget, false); }
        });
        body.addEventListener('click', function (e) {
          var edit = e.target.closest('[data-photo-edit]');
          if (edit) {
            var photo = photos.find(function (p) { return p.id === Number(edit.getAttribute('data-photo-edit')); });
            if (!photo) return;
            var h = XW.openModal({
              title: 'Edit photo', subtitle: photo.filename,
              body: '<div class="xw-form-grid"><div class="xw-field"><label>Kind</label><select class="xw-select" data-photo-field="kind">' +
                '<option value="slide"' + (photo.kind === 'slide' ? ' selected' : '') + '>Slideshow</option>' +
                '<option value="cover"' + (photo.kind === 'cover' ? ' selected' : '') + '>Cover</option></select></div>' +
                '<div class="xw-field"><label>Order</label><input class="xw-input" type="number" data-photo-field="order" value="' + (photo.order || 0) + '"></div>' +
                '<div class="xw-field span-2"><label>Caption</label><input class="xw-input" data-photo-field="caption" value="' + esc(photo.caption || '') + '"></div>' +
                '<label class="xw-check"><input type="checkbox" data-photo-field="is_active"' + (photo.is_active ? ' checked' : '') + '> Published</label></div>',
              footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
                '<button type="button" class="xw-btn primary" data-photo-save>Save</button>',
              onOpen: function (handle) {
                q('[data-photo-save]', handle.foot).addEventListener('click', async function (ev) {
                  var payload = {};
                  qa('[data-photo-field]', handle.body).forEach(function (input) {
                    var key = input.getAttribute('data-photo-field');
                    payload[key] = input.type === 'checkbox' ? input.checked : (input.type === 'number' ? Number(input.value || 0) : input.value);
                  });
                  XW.setBusy(ev.currentTarget, true, 'Saving…');
                  try {
                    await api('/admin/mosque/photos/' + photo.id, { method: 'POST', body: payload });
                    handle.close(); XW.toast('Photo updated.', 'success'); renderMosque();
                  } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(ev.currentTarget, false); }
                });
              }
            });
            return;
          }
          var del = e.target.closest('[data-photo-delete]');
          if (del) {
            XW.confirm({ title: 'Delete photo', message: 'Remove this photo from the mosque showcase?', danger: true, confirmText: 'Delete' })
              .then(function (yes) {
                if (!yes) return;
                return api('/admin/mosque/photos/' + del.getAttribute('data-photo-delete') + '/delete', { method: 'POST' })
                  .then(function () { XW.toast('Photo deleted.', 'success'); renderMosque(); });
              }).catch(XW.toastError);
          }
        });
      }).catch(function (err) {
        body.innerHTML = empty('fa-triangle-exclamation', 'Mosque showcase could not load', XW.friendlyErrorText(err));
        XW.errorModal(err, { title: 'Mosque showcase could not load', autoDismiss: 6500 });
      });
    }
    /* -------- data -------- */
    function renderData() {
      body.innerHTML = '<section class="xw-card"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
        icon('fa-database') + ' Import & export</h2><p class="xw-muted">Move data in and out of NAMETS with a preview before anything is written.</p></div></div>' +
        '<div class="xw-module-grid">' +
        '<a class="xw-module-card" href="/dashboard/datahub/"><div class="xw-module-head"><span class="xw-module-ico">' +
        icon('fa-box-archive') + '</span><div><strong>DataHub</strong><span>ZIP archive by category</span></div></div>' +
        '<p>Export whole categories or preview a ZIP import row by row.</p></a>' +
        '<a class="xw-module-card" href="/dashboard/tasks/"><div class="xw-module-head"><span class="xw-module-ico">' +
        icon('fa-list-check') + '</span><div><strong>Work Desk CSV</strong><span>Tasks import & export</span></div></div>' +
        '<p>Download tasks, import a CSV template, or export the current board.</p></a>' +
        '<button type="button" class="xw-module-card" data-settings-tasks-export><div class="xw-module-head"><span class="xw-module-ico">' +
        icon('fa-file-csv') + '</span><div><strong>Export tasks now</strong><span>CSV snapshot</span></div></div>' +
        '<p>Download every task visible to you.</p></button>' +
        '</div></section>';
      var btn = q('[data-settings-tasks-export]', body);
      if (btn) btn.addEventListener('click', function () { XW.downloadUrl('/tasks/export'); });
    }
    function renderPanel(tab) {
      if (tab === 'appearance') renderAppearance();
      else if (tab === 'site') renderSite();
      else if (tab === 'memo') renderMemo();
      else if (tab === 'mosque') renderMosque();
      else if (tab === 'data') renderData();
    }
    api('/workspace/profile').then(function (data) {
      state.profile = data.profile || {};
      qa('[data-settings-tab]', root).forEach(function (b) {
        var tab = b.getAttribute('data-settings-tab');
        b.hidden = !allowed(tab);
      });
      if (nav) nav.addEventListener('click', function (e) {
        var b = e.target.closest('[data-settings-tab]');
        if (b) choose(b.getAttribute('data-settings-tab'));
      });
      if (pickerBtn) pickerBtn.addEventListener('click', openSettingsPicker);
      choose(state.tab);
    }).catch(function (err) {
      body.innerHTML = empty('fa-triangle-exclamation', 'Settings could not load', XW.friendlyErrorText(err));
      XW.errorModal(err, { title: 'Settings could not load', autoDismiss: 6500 });
    });
  }

  /* ====================================================================== */
  /*  ROLES                                                                 */
  /* ====================================================================== */
  function initRoles(root) {
    var wrap = q('[data-roles-wrap]', root);
    if (!wrap) return;
    var state = { data: null, q: '' };
    function permGroups(perms) {
      var groups = {};
      (perms || []).forEach(function (code) {
        var parts = String(code).split('.');
        var app = parts.length > 1 ? parts[0] : 'general';
        var action = parts.length > 1 ? parts[1] : parts[0];
        if (!groups[app]) groups[app] = [];
        groups[app].push(action.replace(/_/g, ' '));
      });
      return Object.keys(groups).sort().map(function (app) {
        return '<div class="xw-perm-group"><strong>' + esc(app) + '</strong><span class="xw-perm-list">' +
          groups[app].sort().map(function (p) { return '<span class="xw-perm-code">' + esc(p) + '</span>'; }).join('') + '</span></div>';
      }).join('');
    }
    function render() {
      var d = state.data;
      if (!d) return;
      var totals = d.totals || {};
      var needle = state.q.toLowerCase();
      var offices = (d.offices || []).filter(function (o) {
        if (!needle) return true;
        return [o.name, o.description, (o.holders || []).map(function (h) { return h.name; }).join(' ')]
          .join(' ').toLowerCase().indexOf(needle) !== -1;
      });
      var stats = q('[data-role-stats]', root);
      if (stats) stats.innerHTML = stat('Offices', totals.offices || 0, 'fa-building', '') +
        stat('Holders', totals.holders || 0, 'fa-user-tag', 'gold') +
        stat('Members', totals.members || 0, 'fa-users', 'info') +
        stat('Exco', totals.exco || 0, 'fa-landmark', 'purple');
      wrap.innerHTML = offices.length ? offices.map(function (o) {
        var rawIcon = String(o.icon || '').trim();
        var isFa = /^(fa[srlbdt]?\s|fa-)/.test(rawIcon);
        var icoHtml = isFa ? icon(rawIcon) : (rawIcon || icon('fa-user-tie'));
        return '<article class="xw-role-card"><div class="xw-role-top"><span class="xw-role-ico">' +
          icoHtml + '</span><div class="xw-role-main"><strong>' + esc(o.name) + '</strong><span>' +
          esc(o.description || '') + '</span></div>' + (o.is_protected ? badge('Protected', 'gold') : '') + '</div>' +
          '<div class="xw-rank-form"><label>Rank</label><input class="xw-input sm" type="number" min="0" max="99" value="' +
          (o.rank || 0) + '" data-rank-office="' + o.id + '"><button type="button" class="xw-btn subtle small" data-rank-save="' +
          o.id + '">Save</button><span class="xw-muted small">Higher = more senior</span></div>' +
          '<div class="xw-row">' + badge((o.holders || []).length + ' holder' + ((o.holders || []).length === 1 ? '' : 's'), 'muted') +
          (o.is_custom_dashboard ? badge('Custom dashboard', 'info') : '') +
          (o.can_manage_all_offices ? badge('Manages all offices', 'success') : '') + '</div>' +
          '<div class="xw-perm-groups">' + (permGroups(o.permissions) || '<p class="xw-muted small">No permissions linked.</p>') + '</div>' +
          ((o.holders || []).length ? '<div class="xw-user-line-wrap">' + o.holders.map(function (h) {
            return '<span class="xw-user-line">' + XW.avatarHtml(h, 'sm') + '<span>' + esc(h.name) +
              '<small>' + esc(h.label || h.email || '') + '</small></span></span>';
          }).join('') + '</div>' : '<p class="xw-muted small">No active holder. Assign one in Governance.</p>') +
          '</article>';
      }).join('') : empty('fa-key', 'No offices found', 'Try a different search.');
    }
    function load() {
      wrap.innerHTML = skeleton(3);
      api('/admin/roles').then(function (data) { state.data = data; render(); })
        .catch(function (err) {
          wrap.innerHTML = empty('fa-triangle-exclamation', 'Role map could not load', XW.friendlyErrorText(err));
          XW.toastError(err);
        });
    }
    var search = q('[data-role-search]', root);
    if (search) search.addEventListener('input', debounce(function () { state.q = search.value.trim(); render(); }, 120));
    root.addEventListener('click', async function (e) {
      var save = e.target.closest('[data-rank-save]');
      if (!save) return;
      var id = save.getAttribute('data-rank-save');
      var input = q('[data-rank-office="' + id + '"]', root);
      XW.setBusy(save, true, '');
      try {
        await api('/admin/roles/rank', { method: 'POST', body: { office_id: Number(id), rank: Number(input.value || 0) } });
        var office = (state.data.offices || []).find(function (o) { return o.id === Number(id); });
        if (office) office.rank = Number(input.value || 0);
        XW.toast('Rank updated.', 'success');
      } catch (err) { XW.toastError(err); }
      finally { XW.setBusy(save, false); }
    });
    load();
  }

  /* ====================================================================== */
  /*  EXECUTIVES                                                            */
  /* ====================================================================== */
  function initExecutives(root) {
    var grid = q('[data-exec-grid]', root);
    if (!grid) return;
    var yearPicker = q('[data-exec-year-picker]', root);
    var yearLabel = q('[data-exec-year-label]', root);
    var state = { data: { years: [], results: [] }, year: '', q: '' };
    function renderYears() {
      if (!yearLabel) return;
      var years = state.data.years || [];
      var current = years.filter(function (y) { return String(y.id) === String(state.year); })[0];
      yearLabel.textContent = current ? current.year_label : 'All years';
    }
    function openYearPicker() {
      var years = state.data.years || [];
      var total = (state.data.results || []).length;
      var opts = [{ value: '', label: 'All years', description: 'Every executive across sessions', icon: 'fa-layer-group', count: total }];
      years.forEach(function (y) {
        opts.push({ value: String(y.id), label: y.year_label, description: y.description || 'Session year', icon: 'fa-calendar-days', count: y.count || 0 });
      });
      XW.openPicker({
        eyebrow: 'Community', title: 'Choose a session year', subtitle: 'Filter the executive gallery by session.',
        icon: 'fa-calendar-days', value: state.year, searchable: years.length > 6, options: opts,
        footer: { label: 'New session year', icon: 'fa-plus', onClick: function () { openYear(null); } },
        onSelect: function (value) { state.year = value; render(); }
      });
    }
    function render() {
      renderYears();
      var rows = (state.data.results || []).filter(function (x) {
        if (state.year && String(x.year_id) !== String(state.year)) return false;
        if (state.q) {
          var hay = [x.name, x.role, x.year, x.bio].join(' ').toLowerCase();
          if (hay.indexOf(state.q.toLowerCase()) === -1) return false;
        }
        return true;
      });
      grid.innerHTML = rows.length ? rows.map(function (x) {
        return '<article class="xw-exec-card' + (x.is_active ? '' : ' inactive') + '"><div class="xw-exec-head">' +
          (x.photo ? '<img class="xw-exec-photo" src="' + esc(x.photo) + '" alt="' + esc(x.name) + '">' :
            '<span class="xw-avatar xl">' + esc(initials(x.name)) + '</span>') +
          '<div><strong>' + esc(x.name) + '</strong><span>' + esc(x.role) + '</span><small>' +
          esc(x.year || '') + '</small></div>' + (x.is_active ? '' : badge('Archived', 'muted')) + '</div>' +
          '<p class="xw-exec-bio">' + esc(x.bio || x.manifesto || '') + '</p>' +
          (x.contribution_summary ? '<p class="xw-muted small">' + esc(x.contribution_summary) + '</p>' : '') +
          '<div class="xw-row"><button type="button" class="xw-btn ghost small" data-exec-edit="' + x.id + '">' +
          icon('fa-pen') + ' Edit</button>' + (x.is_active
            ? '<button type="button" class="xw-btn danger small" data-exec-archive="' + x.id + '">' + icon('fa-box-archive') + ' Archive</button>'
            : '<button type="button" class="xw-btn small" data-exec-restore="' + x.id + '">' + icon('fa-rotate-left') + ' Restore</button>') +
          '</div></article>';
      }).join('') : empty('fa-user-tie', 'No executives found', 'Add the first executive for this session.');
      var count = q('[data-exec-count]', root);
      if (count) count.textContent = rows.length + ' executive' + (rows.length === 1 ? '' : 's');
    }
    function load() {
      grid.innerHTML = skeleton(3);
      api('/admin/community/executives').then(function (data) { state.data = data; render(); })
        .catch(function (err) {
          grid.innerHTML = empty('fa-triangle-exclamation', 'Executives could not load', XW.friendlyErrorText(err));
          XW.toastError(err);
        });
    }
    function execForm(x) {
      x = x || {};
      var years = state.data.years || [];
      return '<div class="xw-form-grid"><div class="xw-field"><label>Name</label><input class="xw-input" data-exec-field="name" value="' + esc(x.name || '') + '" maxlength="160"></div>' +
        '<div class="xw-field"><label>Role</label><input class="xw-input" data-exec-field="role" value="' + esc(x.role || '') + '" maxlength="160"></div>' +
        '<div class="xw-field"><label>Session year</label><select class="xw-select" data-exec-field="year_id"><option value="">— None —</option>' +
        years.map(function (y) { return '<option value="' + y.id + '"' + (String(y.id) === String(x.year_id) ? ' selected' : '') + '>' + esc(y.year_label) + '</option>'; }).join('') + '</select></div>' +
        '<div class="xw-field"><label>Display order</label><input class="xw-input" type="number" data-exec-field="display_order" value="' + (x.display_order || 0) + '"></div>' +
        '<div class="xw-field span-2"><label>Bio</label><textarea class="xw-textarea" rows="3" data-exec-field="bio">' + esc(x.bio || '') + '</textarea></div>' +
        '<div class="xw-field span-2"><label>Manifesto</label><textarea class="xw-textarea" rows="3" data-exec-field="manifesto">' + esc(x.manifesto || '') + '</textarea></div>' +
        '<div class="xw-field span-2"><label>Contributions</label><textarea class="xw-textarea" rows="2" data-exec-field="contributions">' + esc(x.contributions || '') + '</textarea></div>' +
        '<div class="xw-field span-2"><label>Contribution summary</label><input class="xw-input" data-exec-field="contribution_summary" value="' + esc(x.contribution_summary || '') + '"></div>' +
        '<div class="xw-field"><label>Portrait</label><input class="xw-input" type="file" accept="image/*" data-exec-photo></div>' +
        '<label class="xw-check"><input type="checkbox" data-exec-field="is_active"' + (x.is_active !== false ? ' checked' : '') + '> Active</label></div>' +
        '';
    }
    function openExec(x) {
      var h = XW.openModal({
        title: x ? 'Edit executive' : 'New executive', size: 'wide', body: execForm(x),
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-exec-save>' + icon('fa-floppy-disk') + ' Save</button>',
        onOpen: function (handle) {
          q('[data-exec-save]', handle.foot).addEventListener('click', async function (e) {
            var fd = new FormData();
            if (x && x.id) fd.append('id', x.id);
            qa('[data-exec-field]', handle.body).forEach(function (input) {
              var key = input.getAttribute('data-exec-field');
              fd.append(key, input.type === 'checkbox' ? (input.checked ? '1' : '0') : input.value);
            });
            var photo = q('[data-exec-photo]', handle.body);
            if (photo && photo.files[0]) fd.append('photo', photo.files[0]);
            XW.setBusy(e.currentTarget, true, 'Saving…');
            try {
              await api('/admin/community/executive/save', { method: 'POST', body: fd });
              handle.close(); XW.toast('Executive saved.', 'success'); load();
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(e.currentTarget, false); }
          });
        }
      });
    }
    function openYear(y) {
      y = y || {};
      var h = XW.openModal({
        title: y.id ? 'Edit session year' : 'New session year',
        body: '<div class="xw-form-grid"><div class="xw-field"><label>Year label</label><input class="xw-input" data-year-field="year_label" value="' + esc(y.year_label || '') + '" placeholder="2026/2027"></div>' +
          '<div class="xw-field"><label>Display order</label><input class="xw-input" type="number" data-year-field="display_order" value="' + (y.display_order || 0) + '"></div>' +
          '<div class="xw-field span-2"><label>Description</label><textarea class="xw-textarea" rows="2" data-year-field="description">' + esc(y.description || '') + '</textarea></div>' +
          '<label class="xw-check"><input type="checkbox" data-year-field="is_active"' + (y.is_active !== false ? ' checked' : '') + '> Active</label></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-year-save>Save year</button>',
        onOpen: function (handle) {
          q('[data-year-save]', handle.foot).addEventListener('click', async function (e) {
            var payload = { id: y.id || undefined };
            qa('[data-year-field]', handle.body).forEach(function (input) {
              var key = input.getAttribute('data-year-field');
              payload[key] = input.type === 'checkbox' ? input.checked : (input.type === 'number' ? Number(input.value || 0) : input.value);
            });
            XW.setBusy(e.currentTarget, true, 'Saving…');
            try {
              await api('/admin/community/year/save', { method: 'POST', body: payload });
              handle.close(); XW.toast('Session year saved.', 'success'); load();
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(e.currentTarget, false); }
          });
        }
      });
    }
    var search = q('[data-exec-search]', root);
    if (search) search.addEventListener('input', debounce(function () { state.q = search.value.trim(); render(); }, 120));
    if (yearPicker) yearPicker.addEventListener('click', openYearPicker);
    var newBtn = q('[data-exec-new]', root);
    if (newBtn) newBtn.addEventListener('click', function () { openExec(null); });
    root.addEventListener('click', function (e) {
      var edit = e.target.closest('[data-exec-edit]');
      if (edit) {
        var x = (state.data.results || []).find(function (r) { return r.id === Number(edit.getAttribute('data-exec-edit')); });
        if (x) openExec(x);
        return;
      }
      var archive = e.target.closest('[data-exec-archive]');
      if (archive) {
        XW.confirm({ title: 'Archive executive', message: 'Move this executive out of the public list?', danger: true, confirmText: 'Archive' })
          .then(function (yes) {
            if (!yes) return;
            return api('/admin/community/executive/' + archive.getAttribute('data-exec-archive') + '/delete', { method: 'POST' })
              .then(function () { XW.toast('Executive archived.', 'success'); load(); });
          }).catch(XW.toastError);
        return;
      }
      var restore = e.target.closest('[data-exec-restore]');
      if (restore) {
        XW.setBusy(restore, true);
        api('/admin/community/executive/' + restore.getAttribute('data-exec-restore') + '/delete?restore=true', { method: 'POST' })
          .then(function () { XW.toast('Executive is back in the public list.', 'success'); load(); })
          .catch(function (err) { XW.setBusy(restore, false); XW.toastError(err); });
      }
    });
    load();
  }

  /* ====================================================================== */
  /*  ISLAM CENTER STUDIO                                                   */
  /* ====================================================================== */
  function initIslamStudio(root) {
    var body = q('[data-islam-panel]', root);
    if (!body) return;
    var pickerBtn = q('[data-islam-picker]', root);
    var TAB_OPTIONS = [
      { value: 'overview', label: 'Overview', description: 'Counts, modules and learning paths', icon: 'fa-chart-pie' },
      { value: 'content', label: 'Content', description: 'Author modules, units and quizzes', icon: 'fa-book-quran' },
      { value: 'videos', label: 'Videos', description: 'Tutorial videos and lesson video guides', icon: 'fa-video' },
      { value: 'learners', label: 'Learners', description: 'Follow enrolled learners and progress', icon: 'fa-user-graduate' },
      { value: 'certificates', label: 'Certificates', description: 'Review, approve and award certificates', icon: 'fa-certificate' }
    ];
    function paintTrigger() {
      var meta = TAB_OPTIONS.filter(function (t) { return t.value === state.tab; })[0] || TAB_OPTIONS[0];
      var label = q('[data-islam-trigger-label]', root);
      var ico = q('[data-islam-trigger-icon]', root);
      if (label) label.textContent = meta.label;
      if (ico) ico.className = 'fas ' + meta.icon;
    }
    var initialTab = readQuery('tab') || 'overview';
    if (initialTab === 'design') { window.location.replace('/dashboard/certificate-studio/'); return; }
    if (!TAB_OPTIONS.some(function (t) { return t.value === initialTab; })) initialTab = 'overview';
    var state = {
      tab: initialTab, overview: null,
      certFilters: { status: '', kind: '', requested: '' },
      certs: [], learners: [], moduleSlug: null
    };
    var CERT_TONE = { pending: 'warn', approved: 'success', rejected: 'danger', revoked: 'muted' };

    function retryBox(title, text) {
      return '<div class="xw-empty xis-retry"><span class="ico">' + icon('fa-rotate-right') + '</span><strong>' +
        esc(title) + '</strong><span>' + esc(text) + '</span>' +
        '<button type="button" class="xw-btn subtle small" data-islam-retry>' + icon('fa-rotate-right') + ' Try again</button></div>';
    }
    function failLoad(err, title, host, retryTitle) {
      XW.errorModal(err, { title: title || 'This part of the Islam Studio could not load', autoDismiss: 6500 });
      var target = host || body;
      if (target) {
        target.innerHTML = retryBox(retryTitle || 'Could not load this right now',
          err && err.status === 403 ? 'Your account does not have access to this part of the Islam Studio.'
            : 'Something went wrong while loading. Check your connection and try again.');
      }
    }
    function tabHead(iconName, title, text, actions) {
      return '<div class="xis-tabhead"><div class="xis-tabhead-main"><span class="xis-tabhead-ico">' +
        icon(iconName) + '</span><div><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p></div></div>' +
        (actions ? '<div class="xis-tabhead-actions">' + actions + '</div>' : '') + '</div>';
    }
    function choose(tab) {
      if (!TAB_OPTIONS.some(function (t) { return t.value === tab; })) tab = 'overview';
      state.tab = tab;
      state.moduleSlug = null;
      setQuery({ tab: tab === 'overview' ? null : tab });
      paintTrigger();
      if (tab === 'overview') renderOverview();
      else if (tab === 'content') renderContent();
      else if (tab === 'videos') renderVideos();
      else if (tab === 'learners') renderLearners();
      else if (tab === 'certificates') renderCertificates();
    }
    function loadOverview() {
      return api('/admin/islam/overview').then(function (data) {
        state.overview = data;
        return data;
      });
    }

    /* -------- overview -------- */
    function moduleCard(m) {
      return '<button type="button" class="xw-module-card xis-module-card" data-islam-module="' + esc(m.slug) + '">' +
        '<div class="xw-module-head"><span class="xw-module-ico">' + icon(m.icon || 'fa-book') + '</span>' +
        '<div><strong>' + esc(m.title) + '</strong><span>' + esc(m.kind || m.audience || 'Module') + '</span></div>' +
        badge(m.enabled ? 'Live' : 'Draft', m.enabled ? 'success' : 'muted') + '</div>' +
        (m.subtitle ? '<p>' + esc(m.subtitle) + '</p>' : '') +
        '<div class="xw-module-foot"><span>' + icon('fa-book-open') + ' ' + (m.unit_count || 0) + ' units</span>' +
        '<span>' + icon('fa-circle-check') + ' ' + (m.published_units || 0) + ' published</span>' +
        '<span>' + icon('fa-circle-question') + ' ' + (m.quiz_count || 0) + ' quizzes</span></div>' +
        '<span class="xis-module-go">' + icon('fa-arrow-right') + '</span></button>';
    }
    function pathTone(level) {
      var lv = String(level || '').toLowerCase();
      if (lv.indexOf('begin') !== -1 || lv.indexOf('found') !== -1) return 'success';
      if (lv.indexOf('adv') !== -1) return 'danger';
      if (lv.indexOf('inter') !== -1) return 'gold';
      return 'muted';
    }
    function renderOverview() {
      body.innerHTML = skeleton(3);
      loadOverview().then(function (d) {
        if (!q('[data-islam-panel]', root) || state.tab !== 'overview') return;
        var c = d.counts || {};
        var modules = d.modules || [];
        var paths = d.paths || [];
        body.innerHTML =
          '<section class="xis-hero">' +
            '<div class="xis-hero-copy">' +
              '<span class="xw-eyebrow">Islam Center · Study Hub</span>' +
              '<h2>Studio overview</h2>' +
              '<p>Author modules and units, follow learner progress, and manage certificates from one calm workspace.</p>' +
              '<div class="xis-hero-actions">' +
                '<button type="button" class="xw-btn primary small" data-islam-new-module>' + icon('fa-plus') + ' New module</button>' +
                '<button type="button" class="xw-btn subtle small" data-islam-goto="content">' + icon('fa-folder-tree') + ' Manage content</button>' +
                '<button type="button" class="xw-btn ghost small" data-islam-goto="certificates">' + icon('fa-award') + ' Certificates</button>' +
                '<a class="xw-btn ghost small" href="/dashboard/certificate-studio/">' + icon('fa-pen-ruler') + ' Certificate Studio</a>' +
              '</div>' +
            '</div>' +
            '<div class="xis-hero-pills">' +
              '<span class="xis-hero-pill">' + icon('fa-book-quran') + '<strong>' + (c.modules || 0) + '</strong><small>Modules</small></span>' +
              '<span class="xis-hero-pill">' + icon('fa-book-open') + '<strong>' + (c.published_units || 0) + '</strong><small>Published units</small></span>' +
              '<span class="xis-hero-pill">' + icon('fa-user-graduate') + '<strong>' + (c.learners || 0) + '</strong><small>Active learners</small></span>' +
            '</div>' +
          '</section>' +
          '<div class="xw-stat-grid">' +
            stat('Modules', c.modules || 0, 'fa-book-quran', '') +
            stat('Published units', c.published_units || 0, 'fa-book-open', 'gold') +
            stat('Learners', c.learners || 0, 'fa-user-graduate', 'info') +
            stat('Certificates pending', c.certificates_pending || 0, 'fa-certificate', 'warn') +
          '</div>' +
          '<div class="xw-grid-2 xis-overview-grid">' +
            '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' +
              icon('fa-layer-group') + ' Modules</h2><p class="xw-muted">Open a module to edit its units, lessons and quizzes.</p></div>' +
              '<button type="button" class="xw-btn subtle small" data-islam-new-module>' + icon('fa-plus') + ' Module</button></div>' +
              '<div class="xw-module-grid">' + (modules.length ? modules.map(moduleCard).join('') :
                empty('fa-book-quran', 'No modules yet', 'Create the first Study Hub module.')) + '</div></section>' +
            '<div class="xis-side-stack">' +
              '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-route') +
                ' Learning paths</h2><p class="xw-muted">Structured tracks shown on the public Study Hub.</p></div></div>' +
                (paths.length ? '<div class="xis-path-list">' + paths.map(function (p) {
                  var lv = String(p.level || p.kind || 'General').replace(/_/g, ' ');
                  return '<div class="xis-path-row"><div class="xis-path-main"><strong>' + esc(p.title || p.slug) + '</strong><small>' +
                    (p.module_count || 0) + ' module' + ((p.module_count || 0) === 1 ? '' : 's') +
                    (p.est_weeks ? ' · ' + p.est_weeks + ' weeks' : '') + '</small></div>' +
                    '<div class="xis-path-meta">' + badge(lv, pathTone(lv)) +
                    badge(p.is_published ? 'Published' : 'Draft', p.is_published ? 'success' : 'muted') + '</div></div>';
                }).join('') + '</div>' : '<p class="xw-muted xis-muted-block">No learning paths defined yet.</p>') + '</section>' +
              '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-hands-praying') +
                ' Study Hub library</h2></div></div><div class="xis-mini-stats">' +
                '<div class="xis-mini-stat"><span>' + icon('fa-book') + '</span><strong>' + (c.surahs || 0) + '</strong><small>Qur\'an surahs</small></div>' +
                '<div class="xis-mini-stat"><span>' + icon('fa-scroll') + '</span><strong>' + (c.hadith || 0) + '</strong><small>Hadith</small></div>' +
                '<div class="xis-mini-stat"><span>' + icon('fa-hands-praying') + '</span><strong>' + (c.duas || 0) + '</strong><small>Duas</small></div>' +
              '</div></section>' +
            '</div>' +
          '</div>';
      }).catch(function (err) {
        failLoad(err, 'Islam Studio overview could not load', body, 'Overview unavailable');
      });
    }

    /* -------- content -------- */
    function moduleForm(m) {
      m = m || {};
      var kinds = [['module', 'Module'], ['path', 'Path'], ['collection', 'Collection']];
      return '<div class="xw-form-grid">' +
        '<div class="xw-field span-2"><label>Title</label><input class="xw-input" data-module-field="title" value="' + esc(m.title || '') + '" maxlength="160"></div>' +
        '<div class="xw-field"><label>Slug</label><input class="xw-input" data-module-field="slug" value="' + esc(m.slug || '') + '" placeholder="study-level-1"></div>' +
        '<div class="xw-field"><label>Kind</label><select class="xw-select" data-module-field="kind">' +
        kinds.map(function (k) { return '<option value="' + k[0] + '"' + (m.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class="xw-field span-2"><label>Subtitle</label><input class="xw-input" data-module-field="subtitle" value="' + esc(m.subtitle || '') + '"></div>' +
        '<div class="xw-field span-2"><label>Description</label><textarea class="xw-textarea" rows="3" data-module-field="description_md">' + esc(m.description_md || '') + '</textarea></div>' +
        '<div class="xw-field"><label>Icon class</label><input class="xw-input" data-module-field="icon" value="' + esc(m.icon || 'fa-book-quran') + '"></div>' +
        '<div class="xw-field"><label>Accent</label><input class="xw-input" data-module-field="accent" value="' + esc(m.accent || 'emerald') + '"></div>' +
        '<div class="xw-field"><label>Audience</label><input class="xw-input" data-module-field="audience" value="' + esc(m.audience || '') + '"></div>' +
        '<div class="xw-field"><label>Order</label><input class="xw-input" type="number" data-module-field="order" value="' + (m.order || 0) + '"></div>' +
        '<div class="xw-field"><label>Est. minutes</label><input class="xw-input" type="number" data-module-field="est_minutes" value="' + (m.est_minutes || 0) + '"></div>' +
        '<label class="xw-check"><input type="checkbox" data-module-field="enabled"' + (m.enabled ? ' checked' : '') + '> Published</label></div>';
    }
    function openModule(m) {
      var h = XW.openModal({
        title: m ? 'Edit module' : 'New module', size: 'wide', body: moduleForm(m),
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-module-save>Save module</button>',
        onOpen: function (handle) {
          q('[data-module-save]', handle.foot).addEventListener('click', async function (e) {
            var payload = {};
            qa('[data-module-field]', handle.body).forEach(function (input) {
              var key = input.getAttribute('data-module-field');
              payload[key] = input.type === 'checkbox' ? input.checked : (input.type === 'number' ? Number(input.value || 0) : input.value);
            });
            if (m && m.id) payload.id = m.id;
            XW.setBusy(e.currentTarget, true, 'Saving…');
            try {
              await api('/admin/islam/module/save', { method: 'POST', body: payload });
              handle.close(); XW.toast('Module saved.', 'success');
              state.overview = null; choose('overview');
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(e.currentTarget, false); }
          });
        }
      });
    }
    function unitForm(u) {
      u = u || {};
      return '<div class="xw-form-grid"><div class="xw-field span-2"><label>Title</label><input class="xw-input" data-unit-field="title" value="' + esc(u.title || '') + '" maxlength="200"></div>' +
        '<div class="xw-field"><label>Slug</label><input class="xw-input" data-unit-field="slug" value="' + esc(u.slug || '') + '"></div>' +
        '<div class="xw-field"><label>Order</label><input class="xw-input" type="number" data-unit-field="order" value="' + (u.order || 0) + '"></div>' +
        '<div class="xw-field span-2"><label>Summary</label><input class="xw-input" data-unit-field="summary" value="' + esc(u.summary || '') + '"></div>' +
        '<div class="xw-field span-2"><label>Body (Markdown)</label><textarea class="xw-textarea" rows="9" data-unit-field="body_md">' + esc(u.body_md || '') + '</textarea></div>' +
        '<div class="xw-field"><label>Content type</label><select class="xw-select" data-unit-field="content_type">' +
        ['lesson', 'reading', 'video', 'quiz', 'practice'].map(function (k) { return '<option value="' + k + '"' + (u.content_type === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
        '<div class="xw-field"><label>Language</label><select class="xw-select" data-unit-field="language">' +
        ['en', 'ar', 'ha', 'yo', 'ig'].map(function (k) { return '<option value="' + k + '"' + (u.language === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
        '<div class="xw-field"><label>Est. minutes</label><input class="xw-input" type="number" data-unit-field="est_minutes" value="' + (u.est_minutes || 0) + '"></div>' +
        '<label class="xw-check"><input type="checkbox" data-unit-field="is_published"' + (u.is_published ? ' checked' : '') + '> Published</label></div>';
    }
    function openUnit(moduleSlug, u) {
      XW.openModal({
        title: u ? 'Edit unit' : 'New unit', subtitle: moduleSlug, size: 'wide', body: unitForm(u),
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          (u && u.id ? '<button type="button" class="xw-btn danger" data-unit-delete>' + icon('fa-trash') + ' Delete</button>' : '') +
          '<button type="button" class="xw-btn primary" data-unit-save>Save unit</button>',
        onOpen: function (handle) {
          q('[data-unit-save]', handle.foot).addEventListener('click', async function (e) {
            var payload = { module: moduleSlug };
            if (u && u.id) payload.id = u.id;
            qa('[data-unit-field]', handle.body).forEach(function (input) {
              var key = input.getAttribute('data-unit-field');
              payload[key] = input.type === 'checkbox' ? input.checked : (input.type === 'number' ? Number(input.value || 0) : input.value);
            });
            XW.setBusy(e.currentTarget, true, 'Saving…');
            try {
              await api('/admin/islam/unit/save', { method: 'POST', body: payload });
              handle.close(); XW.toast('Unit saved.', 'success');
              state.overview = null; openModulePanel(moduleSlug);
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(e.currentTarget, false); }
          });
          var del = q('[data-unit-delete]', handle.foot);
          if (del) del.addEventListener('click', async function () {
            var yes = await XW.confirm({ title: 'Delete unit', message: 'Delete “' + u.title + '”?', danger: true, confirmText: 'Delete' });
            if (!yes) return;
            try {
              await api('/admin/islam/unit/' + u.id + '/delete', { method: 'POST' });
              handle.close(); XW.toast('Unit deleted.', 'success');
              state.overview = null; openModulePanel(moduleSlug);
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); }
          });
        }
      });
    }
    function openModulePanel(slug) {
      state.moduleSlug = slug;
      body.innerHTML = skeleton(3);
      api('/admin/islam/module/' + encodeURIComponent(slug)).then(function (d) {
        if (state.tab !== 'content' || state.moduleSlug !== slug) return;
        var m = d.module || {};
        var units = d.units || [];
        body.innerHTML = '<div class="xis-tabhead"><div class="xis-tabhead-main">' +
          '<button type="button" class="xw-btn ghost small icon" data-islam-back title="All modules" aria-label="All modules">' + icon('fa-arrow-left') + '</button>' +
          '<span class="xis-tabhead-ico">' + icon(m.icon || 'fa-book') + '</span><div><h2>' + esc(m.title || 'Module') + '</h2><p>' +
          esc(m.subtitle || m.kind || 'Module units and lessons') + '</p></div></div><div class="xis-tabhead-actions">' +
          '<button type="button" class="xw-btn ghost small" data-islam-edit-module>' + icon('fa-pen') + ' Edit module</button>' +
          '<button type="button" class="xw-btn primary small" data-unit-new>' + icon('fa-plus') + ' Add unit</button></div></div>' +
          '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-list-check') +
          ' Units</h2><p class="xw-muted">' + units.length + ' unit' + (units.length === 1 ? '' : 's') + ' · published lessons appear in the Study Hub in order.</p></div>' +
          (m.enabled ? badge('Live', 'success') : badge('Draft', 'muted')) + '</div>' +
          '<div class="xw-cert-rows">' + (units.length ? units.map(function (u) {
            return '<div class="xw-cert-row" data-unit-row="' + u.id + '"><span class="xw-cert-ico">' + icon('fa-book-open') + '</span>' +
              '<div class="xw-cert-main"><strong>' + esc(u.title) + '</strong><span>' + esc(u.summary || 'No summary yet') + '</span></div>' +
              badge(u.is_published ? 'Published' : 'Draft', u.is_published ? 'success' : 'muted') +
              '<span class="xw-muted small xis-unit-kind">' + (u.quiz ? 'Quiz' : 'Reading') + '</span>' +
              '<button type="button" class="xw-btn ghost small" data-unit-edit="' + u.id + '">' + icon('fa-pen') + ' Edit</button></div>';
          }).join('') : empty('fa-book', 'No units yet', 'Add the first lesson for this module.')) + '</div></section>';
        body._module = m; body._units = units; body._moduleSlug = slug;
        var newBtn = q('[data-unit-new]', body);
        if (newBtn) newBtn.addEventListener('click', function () { openUnit(slug, null); });
        var editBtn = q('[data-islam-edit-module]', body);
        if (editBtn) editBtn.addEventListener('click', function () { openModule(m); });
        var backBtn = q('[data-islam-back]', body);
        if (backBtn) backBtn.addEventListener('click', function () { choose('content'); });
      }).catch(function (err) {
        failLoad(err, 'This module could not load', body, 'Module unavailable');
      });
    }
    function renderContent() {
      body.innerHTML = skeleton(3);
      loadOverview().then(function (d) {
        if (state.tab !== 'content') return;
        var modules = d.modules || [];
        body.innerHTML = tabHead('fa-folder-tree', 'Content library',
          'Modules, units and quizzes published to the Study Hub.',
          '<button type="button" class="xw-btn primary small" data-islam-new-module>' + icon('fa-plus') + ' New module</button>') +
          '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-book-quran') +
          ' All modules</h2><p class="xw-muted">' + modules.length + ' module' + (modules.length === 1 ? '' : 's') +
          ' in the Study Hub catalogue.</p></div>' + badge(modules.filter(function (m) { return m.enabled; }).length + ' live', 'success') + '</div>' +
          '<div class="xw-module-grid">' + (modules.length ? modules.map(moduleCard).join('') :
            empty('fa-book-quran', 'No modules yet', 'Create your first module.')) + '</div></section>';
      }).catch(function (err) {
        failLoad(err, 'Content library could not load', body, 'Content unavailable');
      });
    }

    /* -------- videos (tutorials + lesson guides) -------- */
    function videoRow(v) {
      var unit = v.unit ? (v.unit.module_title || v.unit.module_slug || '') + ' · ' + (v.unit.title || '') : '';
      var sec = (v.section_index != null)
        ? 'Section ' + (Number(v.section_index) + 1) + (v.section_title ? ' — ' + v.section_title : '') : '';
      return '<article class="xw-cert-row xis-video-row" data-video-id="' + v.id + '">' +
        '<span class="xis-video-thumb">' + (v.thumbnail_url
          ? '<img src="' + esc(v.thumbnail_url) + '" alt="" loading="lazy">'
          : '<i class="fas fa-video"></i>') + '</span>' +
        '<div class="xw-cert-main"><strong>' + esc(v.title) + '</strong><span>' +
          esc(v.kind === 'lesson' ? 'Lesson video' : 'Tutorial video') + ' · ' + esc(v.provider_label || v.provider) +
          (v.category ? ' · ' + esc(v.category) : '') + (v.duration_label ? ' · ' + esc(v.duration_label) : '') +
          (unit ? ' · ' + esc(unit) : '') + (sec ? ' · ' + esc(sec) : '') + '</span></div>' +
        badge(v.is_published ? 'Published' : 'Draft', v.is_published ? 'success' : 'muted') +
        (v.is_featured ? badge('Featured', 'gold') : '') +
        '<a class="xw-btn ghost small" href="' + esc(v.url) + '" target="_blank" rel="noopener noreferrer" title="Open link">' + icon('fa-arrow-up-right-from-square') + '</a>' +
        '<button type="button" class="xw-btn ghost small" data-video-edit="' + v.id + '">' + icon('fa-pen') + ' Edit</button>' +
        '<button type="button" class="xw-btn ghost small" data-video-delete="' + v.id + '" title="Delete">' + icon('fa-trash') + '</button>' +
        '</article>';
    }
    function renderVideos() {
      body.innerHTML = skeleton(3);
      api('/admin/islam/videos').then(function (d) {
        if (state.tab !== 'videos') return;
        state.videos = d.results || [];
        state.videoUnits = d.units || [];
        state.videoCategories = d.categories || [];
        var tutorials = state.videos.filter(function (v) { return v.kind !== 'lesson'; });
        var lessons = state.videos.filter(function (v) { return v.kind === 'lesson'; });
        body.innerHTML = tabHead('fa-video', 'Tutorial & lesson videos',
          'Add screen recordings for the Guide page and per-section visual guides for Study Hub lessons. Every video needs a thumbnail.',
          '<button type="button" class="xw-btn primary small" data-video-new>' + icon('fa-plus') + ' New video</button>') +
          '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-clapperboard') +
          ' Tutorial videos</h2><p class="xw-muted">Shown on the Student Guide and the dedicated Tutorial Videos page.</p></div>' +
          badge(tutorials.length + ' total', 'gold') + '</div><div class="xw-cert-rows">' +
          (tutorials.length ? tutorials.map(videoRow).join('') :
            empty('fa-video', 'No tutorial videos yet', 'Add a YouTube, Drive or Cloudinary recording with a thumbnail.')) + '</div></section>' +
          '<section class="xw-card xis-panel" style="margin-top:18px"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-book-open') +
          ' Lesson & section guides</h2><p class="xw-muted">Attached to a Study Hub lesson or a specific section inside it.</p></div>' +
          badge(lessons.length + ' total', 'gold') + '</div><div class="xw-cert-rows">' +
          (lessons.length ? lessons.map(videoRow).join('') :
            empty('fa-book-open', 'No lesson videos yet', 'Choose “Lesson / section video” when adding a video.')) + '</div></section>';
      }).catch(function (err) {
        failLoad(err, 'Videos could not load', body, 'Videos unavailable');
      });
    }
    function openVideoForm(v) {
      v = v || {};
      var units = state.videoUnits || [];
      var cats = state.videoCategories || [];
      var kind = v.kind || 'tutorial';
      var bodyHtml = '<div class="xw-form-grid">' +
        '<div class="xw-field"><label>Type</label><select class="xw-select" data-video-field="kind">' +
          '<option value="tutorial"' + (kind !== 'lesson' ? ' selected' : '') + '>Tutorial video (Guide page)</option>' +
          '<option value="lesson"' + (kind === 'lesson' ? ' selected' : '') + '>Lesson / section video (Study Hub)</option>' +
        '</select></div>' +
        '<div class="xw-field"><label>Category</label><input class="xw-input" list="xisVideoCats" data-video-field="category" value="' + esc(v.category || 'Getting started') + '" placeholder="Getting started">' +
          '<datalist id="xisVideoCats">' + cats.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist></div>' +
        '<div class="xw-field span-2"><label>Title</label><input class="xw-input" data-video-field="title" value="' + esc(v.title || '') + '" maxlength="220"></div>' +
        '<div class="xw-field span-2"><label>Video link (YouTube, Google Drive, Cloudinary, Telegram/WhatsApp)</label>' +
          '<input class="xw-input" data-video-field="url" value="' + esc(v.url || '') + '" placeholder="https://www.youtube.com/watch?v=… or https://drive.google.com/file/d/…"></div>' +
        '<div class="xw-field span-2"><label>Description</label><textarea class="xw-textarea" rows="3" data-video-field="description">' + esc(v.description || '') + '</textarea></div>' +
        '<div class="xw-field"><label>Labels (comma separated)</label><input class="xw-input" data-video-field="labels" value="' + esc((v.labels || []).join(', ')) + '" placeholder="account, profile, tutorial"></div>' +
        '<div class="xw-field"><label>Duration label</label><input class="xw-input" data-video-field="duration_label" value="' + esc(v.duration_label || '') + '" placeholder="2:15"></div>' +
        '<div class="xw-field span-2" data-video-thumb-field><label>Thumbnail ' + (v.id ? '(leave empty to keep current)' : '(required — JPG, PNG, GIF or WebP)') + '</label>' +
          '<input class="xw-input" type="file" accept="image/jpeg,image/png,image/gif,image/webp" data-video-file="thumbnail">' +
          (v.thumbnail_url ? '<small class="xw-muted">Current: <img src="' + esc(v.thumbnail_url) + '" alt="" style="height:34px;border-radius:6px;vertical-align:middle"></small>' : '') + '</div>' +
        '<div class="xw-field" data-video-lesson-field><label>Lesson</label><select class="xw-select" data-video-field="unit_id">' +
          '<option value="">— choose a lesson —</option>' +
          units.map(function (u) {
            var val = String(u.id);
            return '<option value="' + val + '"' + (String(v.unit && v.unit.id) === val ? ' selected' : '') + '>' +
              esc((u.module_title || u.module_slug) + ' · ' + u.title) + '</option>';
          }).join('') + '</select></div>' +
        '<div class="xw-field" data-video-lesson-field><label>Section number (blank = whole lesson; 1 = first section)</label>' +
          '<input class="xw-input" type="number" min="1" data-video-field="section_index" value="' + (v.section_index != null ? Number(v.section_index) + 1 : '') + '"></div>' +
        '<div class="xw-field" data-video-lesson-field><label>Section title (optional label)</label>' +
          '<input class="xw-input" data-video-field="section_title" value="' + esc(v.section_title || '') + '"></div>' +
        '<div class="xw-field"><label>Order</label><input class="xw-input" type="number" data-video-field="order" value="' + (v.order || 0) + '"></div>' +
        '<div class="xw-field"><label>Visibility</label><label class="xw-check"><input type="checkbox" data-video-field="is_published"' + (v.id ? (v.is_published ? ' checked' : '') : ' checked') + '> Published</label>' +
          '<label class="xw-check"><input type="checkbox" data-video-field="is_featured"' + (v.is_featured ? ' checked' : '') + '> Featured</label></div>' +
        '</div>';
      XW.openModal({
        title: v.id ? 'Edit video' : 'New video', size: 'wide', body: bodyHtml,
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-video-save>' + icon('fa-save') + ' Save video</button>',
        onOpen: function (handle) {
          var kindSel = q('[data-video-field="kind"]', handle.body);
          function syncKind() {
            var isLesson = kindSel && kindSel.value === 'lesson';
            qa('[data-video-lesson-field]', handle.body).forEach(function (el) { el.hidden = !isLesson; });
          }
          if (kindSel) kindSel.addEventListener('change', syncKind);
          syncKind();
          q('[data-video-save]', handle.foot).addEventListener('click', async function (e) {
            var btn = e.currentTarget;
            var fd = new FormData();
            if (v.id) fd.append('id', String(v.id));
            qa('[data-video-field]', handle.body).forEach(function (input) {
              var key = input.getAttribute('data-video-field');
              if (input.type === 'checkbox') { fd.append(key, input.checked ? '1' : '0'); return; }
              if (key === 'section_index') {
                var sv = String(input.value || '').trim();
                if (sv) { fd.append(key, sv); fd.append('section_one_based', '1'); }
                return;
              }
              fd.append(key, input.value || '');
            });
            var fileInput = q('[data-video-file="thumbnail"]', handle.body);
            if (fileInput && fileInput.files && fileInput.files[0]) fd.append('thumbnail', fileInput.files[0]);
            if (!fd.get('title')) { modalError(handle, 'A title is required.'); return; }
            if (!fd.get('url')) { modalError(handle, 'A video link is required.'); return; }
            if (!v.id && !(fileInput && fileInput.files && fileInput.files[0])) {
              modalError(handle, 'A thumbnail image is required.'); return;
            }
            XW.setBusy(btn, true, 'Saving…');
            try {
              await api('/admin/islam/videos/save', { method: 'POST', body: fd });
              handle.close(); XW.toast('Video saved.', 'success');
              state.overview = null; renderVideos();
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(btn, false); }
          });
        }
      });
    }

    /* -------- learners -------- */
    function renderLearners() {
      body.innerHTML = tabHead('fa-user-graduate', 'Learners',
        'Follow progress, streaks and certificates across the Study Hub.',
        '<button type="button" class="xw-btn ghost small" data-islam-goto="certificates">' + icon('fa-award') + ' Certificates</button>') +
        '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-users') +
        ' Learner progress</h2><p class="xw-muted">Search by name, email or matric number.</p></div></div>' +
        '<div class="xw-toolbar xis-toolbar"><div class="xw-search">' + icon('fa-magnifying-glass') +
        '<input class="xw-input" data-learner-search placeholder="Search name, email or matric number"></div></div>' +
        '<div class="xw-table-wrap" data-learner-table>' + skeleton(4) + '</div></section>';
      function render(rows) {
        var table = q('[data-learner-table]', body);
        if (!table) return;
        if (!rows.length) {
          table.innerHTML = empty('fa-user-graduate', 'No learners found', 'Progress appears once students start a unit.');
          return;
        }
        table.innerHTML = '<table class="xw-table"><thead><tr><th>Learner</th><th>Level</th><th>Units</th><th>XP</th><th>Streak</th><th>Certificates</th></tr></thead><tbody>' +
          rows.map(function (u) {
            return '<tr><td><span class="xw-user-line">' + XW.avatarHtml({ name: u.name }, 'sm') + '<span class="txt"><strong>' +
              esc(u.name) + '</strong><small>' + esc(u.email) + '</small></span></span></td><td>' + badge('Level ' + (u.level || 1), 'gold') + '</td><td>' +
              (u.completed || 0) + '/' + (u.started || 0) + '</td><td>' + esc(u.xp || 0) + '</td><td>' + esc(u.streak || 0) + ' days</td><td>' +
              (u.certificates || 0) + (u.certificates_pending ? ' ' + badge(u.certificates_pending + ' pending', 'warn') : '') + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
      var reqSeq = 0;
      function load(term) {
        var table = q('[data-learner-table]', body);
        if (!table) return;
        var seq = ++reqSeq;
        table.innerHTML = skeleton(3);
        api('/admin/islam/learners' + (term ? '?q=' + encodeURIComponent(term) : '')).then(function (d) {
          if (seq !== reqSeq) return;
          render(d.results || []);
        }).catch(function (err) {
          if (seq !== reqSeq) return;
          failLoad(err, 'Learner progress could not load', q('[data-learner-table]', body), 'Learners could not load');
        });
      }
      var search = q('[data-learner-search]', body);
      if (search) search.addEventListener('input', debounce(function () { load(search.value.trim()); }, 250));
      load('');
    }

    /* -------- certificates -------- */
    function certRow(c) {
      var status = c.status || 'pending';
      return '<article class="xw-cert-row" data-cert-id="' + c.id + '"><span class="xw-cert-ico">' + icon('fa-certificate') + '</span>' +
        '<div class="xw-cert-main"><strong>' + esc((c.owner && (c.owner.name || c.owner.email)) || 'Learner') + '</strong><span>' +
        esc(c.number || '') + ' · ' + esc(c.level_title || c.kind_label || '') + '</span></div>' +
        badge(status, CERT_TONE[status] || 'muted') + (c.requested ? badge('Requested', 'gold') : '') +
        '<div class="xw-cert-actions">' +
        ((c.can_decide != null ? c.can_decide : (status === 'pending' && c.can_decide !== false)) ? '<button type="button" class="xw-btn ghost small" data-cert-decide="' + c.id + '">' +
          icon('fa-gavel') + ' Decide</button>' :
          (status === 'pending' ? '<span class="xw-muted small xw-cert-wait">' + esc(c.requested ? 'Awaiting sign-off' : 'Waiting for learner request') + '</span>' : '')) +
        '<button type="button" class="xw-btn ghost small" data-cert-preview="' + c.id + '" title="Preview" aria-label="Preview">' + icon('fa-eye') + '</button>' +
        (c.ready_to_download ? '<button type="button" class="xw-btn subtle small" data-cert-download="' + c.id + '" title="Download" aria-label="Download">' + icon('fa-download') + '</button>' : '') +
        '</div></article>';
    }
    function renderCertificates() {
      body.innerHTML = skeleton(3);
      var url = '/admin/islam/certificates?status=' + encodeURIComponent(state.certFilters.status) +
        '&kind=' + encodeURIComponent(state.certFilters.kind) + '&requested=' + (state.certFilters.requested ? '1' : '');
      api(url).then(function (d) {
        if (state.tab !== 'certificates') return;
        state.certs = d.results || [];
        body.innerHTML = tabHead('fa-certificate', 'Certificates',
          'Award and review certificates. Dual sign-off from the Wakeel and Secretary General unlocks downloads.',
          (d.can_manage ? '<button type="button" class="xw-btn primary small" data-cert-award>' + icon('fa-plus') + ' Award certificate</button>' : '') +
          '<a class="xw-btn ghost small" href="/dashboard/certificate-studio/">' + icon('fa-pen-ruler') + ' Open Certificate Studio</a>') +
          '<div class="xw-stat-grid">' + stat('Certificates', d.count || 0, 'fa-certificate', '') +
          stat('Pending', (d.results || []).filter(function (c) { return c.status === 'pending'; }).length, 'fa-hourglass-half', 'warn') +
          stat('Ready', (d.results || []).filter(function (c) { return c.ready_to_download; }).length, 'fa-circle-check', 'gold') + '</div>' +
          '<section class="xw-card xis-panel"><div class="xw-card-head"><div><h2 class="xw-panel-title">' + icon('fa-award') +
          ' Recent certificates</h2><p class="xw-muted">Filter by status or kind, then preview or download.</p></div></div>' +
          '<div class="xw-toolbar xis-toolbar"><select class="xw-select sm" data-cert-status><option value="">All statuses</option>' +
          ['pending', 'approved', 'rejected', 'revoked'].map(function (s) { return '<option value="' + s + '"' + (state.certFilters.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
          '</select><select class="xw-select sm" data-cert-kind><option value="">All kinds</option>' +
          [['study', 'Study Hub (all)'], ['module', 'Module'], ['path', 'Path'], ['final', 'Final assessment'], ['award', 'Award / appreciation']].map(function (k) {
            return '<option value="' + k[0] + '"' + (state.certFilters.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>';
          }).join('') +
          '</select><label class="xw-check"><input type="checkbox" data-cert-requested' +
          (state.certFilters.requested ? ' checked' : '') + '> Requested only</label></div>' +
          '<div class="xw-cert-rows">' + (state.certs.length ? state.certs.map(certRow).join('') :
            empty('fa-certificate', 'No certificates yet', 'Award one manually or wait for learner requests.')) + '</div></section>';
        var st = q('[data-cert-status]', body);
        if (st) st.addEventListener('change', function (e) { state.certFilters.status = e.target.value; renderCertificates(); });
        var kd = q('[data-cert-kind]', body);
        if (kd) kd.addEventListener('change', function (e) { state.certFilters.kind = e.target.value; renderCertificates(); });
        var rq = q('[data-cert-requested]', body);
        if (rq) rq.addEventListener('change', function (e) { state.certFilters.requested = e.target.checked; renderCertificates(); });
        var award = q('[data-cert-award]', body);
        if (award) award.addEventListener('click', openAward);
      }).catch(function (err) {
        failLoad(err, 'Certificates could not load', body, 'Certificates unavailable');
      });
    }
    function previewCert(id) {
      XW.apiBlob('/admin/islam/certificate/' + id + '/preview').then(function (blob) {
        var url = URL.createObjectURL(blob);
        XW.openModal({
          title: 'Certificate preview', subtitle: 'Watermarked until both offices approve', size: 'wide',
          body: '<iframe class="xw-pdf-frame" src="' + url + '" title="Certificate preview"></iframe>',
          footer: '<button type="button" class="xw-btn ghost" data-modal-close>Close</button>',
          onClose: function () { URL.revokeObjectURL(url); }
        });
      }).catch(function (err) {
        XW.errorModal(err, { title: 'Certificate preview could not be generated' });
      });
    }
    function openDecide(id) {
      var cert = state.certs.find(function (c) { return c.id === Number(id); });
      if (!cert) return;
      var isAward = cert.is_award || cert.kind === 'award';
      var labels = { approved: 'Approve', rejected: 'Reject', revoked: 'Revoke', approve: 'Approve', reject: 'Reject', revoke: 'Revoke' };
      var options = (cert.decision_options && cert.decision_options.length)
        ? cert.decision_options
        : (isAward ? (cert.status === 'approved' ? ['revoked'] : ['approved', 'rejected'])
                   : (cert.status === 'approved' ? ['revoked'] : ['approved', 'rejected']));
      var roleLabels = { wakeel: 'Wakeel', secretary_general: 'Secretary General' };
      var roles = cert.sign_roles || [];
      function roleLabel(r) { return roleLabels[r] || String(r || '').replace(/_/g, ' '); }
      var roleField = roles.length > 1 ? '<div class="xw-field" data-cert-role-field><label>Sign as</label>' +
        '<select class="xw-select" data-cert-role>' + roles.map(function (r) {
          return '<option value="' + esc(r) + '">' + esc(roleLabel(r)) + '</option>';
        }).join('') + '</select></div>' : '';
      XW.openModal({
        title: isAward ? 'Verify award certificate' : 'Certificate sign-off',
        subtitle: cert.number + (cert.kind_label ? ' · ' + cert.kind_label : ''),
        body: '<div class="xw-field"><label>Decision</label><select class="xw-select" data-cert-decision>' +
          options.map(function (o) {
            return '<option value="' + esc(o) + '">' + esc(labels[o] || o) + '</option>';
          }).join('') + '</select></div>' + roleField +
          '<div class="xw-field"><label>Note</label><textarea class="xw-textarea" rows="3" data-cert-note placeholder="Optional note for the record"></textarea></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-cert-decide-save>Record decision</button>',
        onOpen: function (handle) {
          var decisionSel = q('[data-cert-decision]', handle.body);
          var roleWrap = q('[data-cert-role-field]', handle.body);
          function syncRole() {
            if (roleWrap) roleWrap.hidden = String(decisionSel.value || '').indexOf('approv') !== 0;
          }
          if (decisionSel) decisionSel.addEventListener('change', syncRole);
          syncRole();
          q('[data-cert-decide-save]', handle.foot).addEventListener('click', async function (e) {
            var btn = e.currentTarget;
            XW.setBusy(btn, true, 'Saving…');
            try {
              var decision = decisionSel ? decisionSel.value : 'approved';
              var note = q('[data-cert-note]', handle.body).value.trim();
              var roleEl = q('[data-cert-role]', handle.body);
              var payload = { decision: decision, note: note };
              if (roleEl && String(decision).indexOf('approv') === 0) payload.role = roleEl.value;
              if (isAward) {
                // Awards are verified in one step; the dual sign-off endpoint
                // is only for Study Hub certificates and rejects awards.
                var res = await api('/admin/islam/certificate-awards/verify', { method: 'POST', body: {
                  ids: [Number(id)], decision: decision, note: note
                } });
                if (!res.updated) {
                  var skipped = (res.skipped_rows || [])[0];
                  throw new Error((skipped && skipped.reason) || 'That decision could not be recorded for this certificate.');
                }
              } else {
                await api('/admin/islam/certificate/' + id + '/decide', { method: 'POST', body: payload });
              }
              handle.close(); XW.toast('Decision recorded.', 'success'); renderCertificates();
            } catch (err) {
              modalError(handle, XW.friendlyErrorText(err));
              XW.setBusy(btn, false);
            }
          });
        }
      });
    }
    function openAward() {
      var picked = null;
      XW.openModal({
        title: 'Award certificate', subtitle: 'Choose a learner and a level — active learners appear right away.',
        body: '<div class="xw-field"><label>Find learner</label><input class="xw-input" data-award-search placeholder="Name, email or matric number" autocomplete="off"></div>' +
          '<div class="xw-contact-list" data-award-results><p class="xw-muted small">Loading learners…</p></div>' +
          '<div class="xw-form-grid"><div class="xw-field"><label>Level</label><select class="xw-select" data-award-level>' +
          [1, 2, 3, 4, 5, 6].map(function (l) { return '<option value="' + l + '">Level ' + l + '</option>'; }).join('') + '</select></div>' +
          '<div class="xw-field"><label>Note</label><input class="xw-input" data-award-note placeholder="Optional note"></div></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn primary" data-award-save disabled>' + icon('fa-certificate') + ' Award</button>',
        onOpen: function (handle) {
          var results = q('[data-award-results]', handle.body);
          var search = q('[data-award-search]', handle.body);
          var save = q('[data-award-save]', handle.foot);
          var learners = [];
          var reqSeq = 0;
          function renderRows() {
            results.innerHTML = learners.map(function (u) {
              var passed = (u.passed_levels || []);
              var certs = (u.certificates || []).map(function (c) { return c.level; });
              return '<button type="button" class="xw-contact' + (picked && picked.id === u.id ? ' picked' : '') + '" data-award-user="' + u.id + '">' +
                XW.avatarHtml({ name: u.name }, 'sm') + '<span class="txt"><strong>' + esc(u.name) + '</strong><small>' + esc(u.email) +
                ' · passed ' + (passed.join(', ') || 'none') + (certs.length ? ' · certificates L' + certs.join(', L') : '') + '</small></span><span class="pick">' +
                icon(picked && picked.id === u.id ? 'fa-check' : 'fa-plus') + '</span></button>';
            }).join('');
            save.disabled = !picked;
          }
          function load(term) {
            var seq = ++reqSeq;
            results.innerHTML = skeleton(2);
            api('/admin/islam/certificate-learners?q=' + encodeURIComponent(term || '')).then(function (d) {
              if (seq !== reqSeq) return;
              learners = d.results || [];
              if (!learners.length) {
                results.innerHTML = empty('fa-user-slash', term ? 'No learners found' : 'No active learners yet',
                  term ? 'Try another name, email or matric number.' : 'Learners appear here as soon as their profiles exist.');
              } else {
                renderRows();
              }
            }).catch(function (err) {
              if (seq !== reqSeq) return;
              results.innerHTML = '<p class="xw-muted small">' + icon('fa-circle-info') + ' Could not load learners — check your connection and type to retry.</p>';
              modalError(handle, XW.friendlyErrorText(err));
            });
          }
          var runSearch = debounce(function () { load(search.value.trim()); }, 260);
          search.addEventListener('input', runSearch);
          results.addEventListener('click', function (e) {
            var b = e.target.closest('[data-award-user]');
            if (!b) return;
            picked = learners.find(function (u) { return u.id === Number(b.getAttribute('data-award-user')); });
            renderRows();
          });
          load('');
          setTimeout(function () { try { search.focus({ preventScroll: true }); } catch (e) {} }, 80);
          save.addEventListener('click', async function () {
            if (!picked) return;
            XW.setBusy(save, true, 'Awarding…');
            try {
              await api('/admin/islam/certificates/award', { method: 'POST', body: {
                user_id: picked.id, level: Number(q('[data-award-level]', handle.body).value),
                note: q('[data-award-note]', handle.body).value.trim()
              } });
              handle.close(); XW.toast('Certificate created.', 'success'); renderCertificates();
            } catch (err) {
              if (err.data && err.data.code === 'override_required') {
                var yes = await XW.confirm({ title: 'Override needed', message: XW.friendlyErrorText(err) || 'This learner has not passed the level. Award anyway?', danger: true, confirmText: 'Award anyway' });
                if (yes) {
                  try {
                    await api('/admin/islam/certificates/award', { method: 'POST', body: {
                      user_id: picked.id, level: Number(q('[data-award-level]', handle.body).value),
                      note: q('[data-award-note]', handle.body).value.trim(), confirm_override: true
                    } });
                    handle.close(); XW.toast('Certificate created with override.', 'success'); renderCertificates();
                  } catch (err2) { modalError(handle, XW.friendlyErrorText(err2)); XW.setBusy(save, false); }
                } else XW.setBusy(save, false);
                return;
              }
              modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(save, false);
            }
          });
        }
      });
    }

    if (pickerBtn) pickerBtn.addEventListener('click', function () {
      XW.openPicker({
        eyebrow: 'Islam Center', title: 'Choose a studio section',
        subtitle: 'Modules, learners and certificates in one glass picker.',
        icon: 'fa-compass', value: state.tab, searchable: false, options: TAB_OPTIONS,
        onSelect: choose
      });
    });
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-islam-retry]')) {
        if (state.tab === 'content' && state.moduleSlug) openModulePanel(state.moduleSlug);
        else choose(state.tab);
        return;
      }
      var goTab = e.target.closest('[data-islam-goto]');
      if (goTab) { choose(goTab.getAttribute('data-islam-goto')); return; }
      if (e.target.closest('[data-islam-new-module]')) { openModule(null); return; }
      if (e.target.closest('[data-video-new]')) { openVideoForm(null); return; }
      var vEdit = e.target.closest('[data-video-edit]');
      if (vEdit) {
        var vid = state.videos && state.videos.find(function (x) { return x.id === Number(vEdit.getAttribute('data-video-edit')); });
        if (vid) openVideoForm(vid);
        return;
      }
      var vDel = e.target.closest('[data-video-delete]');
      if (vDel) {
        var dv = state.videos && state.videos.find(function (x) { return x.id === Number(vDel.getAttribute('data-video-delete')); });
        if (dv) {
          XW.confirm({ title: 'Delete video', message: 'Delete “' + dv.title + '”? This also removes it from lessons and the Guide.', danger: true, confirmText: 'Delete' }).then(function (yes) {
            if (!yes) return;
            api('/admin/islam/videos/' + dv.id + '/delete', { method: 'POST' }).then(function () {
              XW.toast('Video deleted.', 'success'); renderVideos();
            }).catch(function (err) { XW.toastError(err); });
          });
        }
        return;
      }
      var mod = e.target.closest('[data-islam-module]');
      if (mod) { openModulePanel(mod.getAttribute('data-islam-module')); return; }
      var edit = e.target.closest('[data-unit-edit]');
      if (edit && body._units && body._moduleSlug) {
        var u = body._units.find(function (x) { return x.id === Number(edit.getAttribute('data-unit-edit')); });
        if (u) openUnit(body._moduleSlug, u);
        return;
      }
      var prev = e.target.closest('[data-cert-preview]');
      if (prev) { previewCert(prev.getAttribute('data-cert-preview')); return; }
      var dl = e.target.closest('[data-cert-download]');
      if (dl) { XW.downloadUrl('/admin/islam/certificate/' + dl.getAttribute('data-cert-download') + '/download'); return; }
      var dec = e.target.closest('[data-cert-decide]');
      if (dec) openDecide(dec.getAttribute('data-cert-decide'));
    });
    choose(state.tab);
  }
  /* ====================================================================== */
  /*  CBT STUDIO                                                            */
  /* ====================================================================== */
  function initCbtStudio(root) {
    var wrap = q('[data-cbt-wrap]', root);
    if (!wrap) return;
    var state = { overview: null, questions: [], filters: { q: '', course: '', difficulty: '' } };

    function renderOverview() {
      var d = state.overview;
      var s = d.stats || {};
      var diff = d.difficulty || {};
      var courses = d.courses || [];
      var total = (Number(diff.easy || 0) + Number(diff.medium || 0) + Number(diff.hard || 0)) || 1;
      var low = d.low_performers || [];
      wrap.innerHTML = '<div class=\"xw-stat-grid\">' +
        stat('Courses', s.courses || 0, 'fa-graduation-cap', '') +
        stat('Questions', s.questions || 0, 'fa-circle-question', 'gold') +
        stat('Attempts', s.attempts || 0, 'fa-chart-line', 'info') +
        stat('Needs review', s.needs_review || 0, 'fa-triangle-exclamation', 'warn') + '</div>' +
        '<div class=\"xw-grid-2\"><section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' +
        icon('fa-chart-simple') + ' Difficulty spread</h2></div></div><div class=\"xw-bars\">' +
        [['easy', 'Easy', 'success'], ['medium', 'Medium', 'gold'], ['hard', 'Hard', 'danger']].map(function (r) {
          var value = Number(diff[r[0]] || 0);
          return '<div class=\"xw-bar-row\"><span>' + r[1] + '</span><div class=\"xw-bar\"><i class=\"' + r[2] +
            '\" style=\"width:' + Math.round(value / total * 100) + '%\"></i></div><strong>' + value + '</strong></div>';
        }).join('') + '</div></section>' +
        '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-book') +
        ' Courses</h2></div></div><div class=\"xw-stack\">' + (courses.length ? courses.map(function (c) {
          return '<div class=\"xw-meta-row\"><span><strong>' + esc(c.name || c.title || c.code) + '</strong><small class=\"xw-muted\"> · ' +
            (c.questions || 0) + ' questions</small></span><label class=\"xw-switch-row compact\"><input type=\"checkbox\" data-course-toggle=\"' +
            c.id + '\"' + (c.is_active ? ' checked' : '') + '><span class=\"xw-switch\" aria-hidden=\"true\"></span></label></div>';
        }).join('') : '<p class=\"xw-muted\">No courses yet.</p>') + '</div></section></div>' +
        '<section class=\"xw-card\" style=\"margin-top:18px\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' +
        icon('fa-triangle-exclamation') + ' Questions needing review</h2><p class=\"xw-muted\">Lowest correct rates first.</p></div></div>' +
        '<div class=\"xw-table-wrap\">' + (low.length ? '<table class=\"xw-table\"><thead><tr><th>Question</th><th>Course</th><th>Attempts</th><th>Correct</th></tr></thead><tbody>' +
          low.map(function (qrow) {
            return '<tr><td>' + esc(qrow.text) + '</td><td>' + esc(qrow.course || '') + '</td><td>' + (qrow.attempts || 0) +
              '</td><td><span class=\"xw-badge ' + ((qrow.correct_pct || 0) < 40 ? 'danger' : 'warn') + '\">' + (qrow.correct_pct || 0) + '%</span></td></tr>';
          }).join('') + '</tbody></table>' : empty('fa-circle-check', 'Nothing to review', 'Question performance looks healthy.')) + '</div></section>';
      qa('[data-course-toggle]', wrap).forEach(function (input) {
        input.addEventListener('change', function () {
          api('/admin/cbt/course/' + input.getAttribute('data-course-toggle') + '/toggle', {
            method: 'POST', body: { is_active: input.checked }
          }).then(function () { XW.toast('Course ' + (input.checked ? 'activated' : 'paused') + '.', 'success'); })
            .catch(function (err) { input.checked = !input.checked; XW.toastError(err); });
        });
      });
    }
    function renderQuestions() {
      var f = state.filters;
      wrap.innerHTML = '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-circle-question') +
        ' Question bank</h2><p class=\"xw-muted\">Toggle a question off to hide it from new attempts.</p></div>' +
        '<button type=\"button\" class=\"xw-btn ghost small\" data-cbt-overview>' + icon('fa-arrow-left') + ' Overview</button></div>' +
        '<div class=\"xw-toolbar\"><div class=\"xw-search\">' + icon('fa-magnifying-glass') +
        '<input class=\"xw-input\" data-cbt-search value=\"' + esc(f.q) + '\" placeholder=\"Search questions\"></div>' +
        '<select class=\"xw-select sm\" data-cbt-course><option value=\"\">All courses</option>' +
        ((state.overview && state.overview.courses) || []).map(function (c) {
          return '<option value=\"' + c.id + '\"' + (String(f.course) === String(c.id) ? ' selected' : '') + '>' + esc(c.name) + '</option>';
        }).join('') + '</select><select class=\"xw-select sm\" data-cbt-difficulty><option value=\"\">All levels</option>' +
        ['easy', 'medium', 'hard'].map(function (x) { return '<option value=\"' + x + '\"' + (f.difficulty === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') +
        '</select></div><div data-cbt-question-list>' + skeleton(4) + '</div></section>';
      q('[data-cbt-overview]', wrap).addEventListener('click', renderOverview);
      var search = q('[data-cbt-search]', wrap);
      search.addEventListener('input', debounce(function () { f.q = search.value.trim(); loadQuestions(); }, 250));
      q('[data-cbt-course]', wrap).addEventListener('change', function (e) { f.course = e.target.value; loadQuestions(); });
      q('[data-cbt-difficulty]', wrap).addEventListener('change', function (e) { f.difficulty = e.target.value; loadQuestions(); });
      loadQuestions();
      function loadQuestions() {
        var list = q('[data-cbt-question-list]', wrap);
        if (!list) return;
        var url = '/admin/cbt/questions?q=' + encodeURIComponent(f.q) + '&course=' + encodeURIComponent(f.course) + '&difficulty=' + encodeURIComponent(f.difficulty);
        api(url).then(function (d) {
          var rows = d.results || [];
          if (!rows.length) { list.innerHTML = empty('fa-circle-question', 'No questions found', 'Try another filter.'); return; }
          list.innerHTML = '<div class=\"xw-table-wrap\"><table class=\"xw-table\"><thead><tr><th>Question</th><th>Course</th><th>Level</th><th>Attempts</th><th>Correct</th><th>Live</th></tr></thead><tbody>' +
            rows.map(function (qrow) {
              return '<tr><td>' + esc(qrow.text) + '</td><td>' + esc(qrow.course || '') + '</td><td>' + badge(qrow.difficulty, qrow.difficulty === 'hard' ? 'danger' : qrow.difficulty === 'medium' ? 'warn' : 'success') +
                '</td><td>' + (qrow.attempts || 0) + '</td><td>' + (qrow.correct_pct == null ? '—' : qrow.correct_pct + '%') +
                '</td><td><label class=\"xw-switch-row compact\"><input type=\"checkbox\" data-question-toggle=\"' + qrow.id + '\"' +
                (qrow.is_active ? ' checked' : '') + '><span class=\"xw-switch\" aria-hidden=\"true\"></span></label></td></tr>';
            }).join('') + '</tbody></table></div>';
          qa('[data-question-toggle]', list).forEach(function (input) {
            input.addEventListener('change', function () {
              api('/admin/cbt/question/' + input.getAttribute('data-question-toggle') + '/toggle', {
                method: 'POST', body: { is_active: input.checked }
              }).then(function () { XW.toast('Question updated.', 'success'); })
                .catch(function (err) { input.checked = !input.checked; XW.toastError(err); });
            });
          });
        }).catch(function (err) {
          list.innerHTML = empty('fa-triangle-exclamation', 'Questions could not load', XW.friendlyErrorText(err));
          XW.errorModal(err, { title: 'Questions could not load', autoDismiss: 6500 });
        });
      }
    }
    wrap.innerHTML = skeleton(3);
    api('/admin/cbt/overview').then(function (d) {
      state.overview = d;
      renderOverview();
    }).catch(function (err) {
      wrap.innerHTML = empty('fa-lock', 'CBT studio unavailable', err.status === 403 ? 'You do not manage CBT.' : XW.friendlyErrorText(err));
      XW.errorModal(err, { title: 'CBT Studio could not load', autoDismiss: 6500 });
    });
    var qbtn = q('[data-cbt-questions]', root);
    if (qbtn) qbtn.addEventListener('click', function () {
      if (state.overview) renderQuestions();
      else wrap.innerHTML = empty('fa-circle-question', 'Overview not loaded', 'Refresh the page and try again.');
    });
  }

  /* ====================================================================== */
  /*  DATAHUB — dataset import / export jobs                                */
  /* ====================================================================== */
  function initDatahub(root) {
    var box = q('[data-dataset-tools]', root);
    if (!box) return;
    var state = { datasets: [], jobs: [], busy: false };

    function jobRow(j) {
      var tone = j.status === 'succeeded' ? 'success' : j.status === 'failed' ? 'danger' : j.status === 'ready' ? 'warn' : 'muted';
      var detail = j.kind === 'export'
        ? (j.rows_total || 0) + ' rows'
        : (j.rows_inserted || 0) + ' added · ' + (j.rows_updated || 0) + ' updated · ' + (j.rows_failed || 0) + ' failed';
      return '<div class=\"xw-cert-row\"><span class=\"xw-cert-ico\">' + icon(j.kind === 'export' ? 'fa-file-export' : 'fa-file-import') +
        '</span><div class=\"xw-cert-main\"><strong>' + esc(j.dataset) + ' · ' + esc(j.kind) + '</strong><span>' + detail +
        ' · ' + esc(timeAgo(j.created_at)) + '</span></div>' + badge(j.status_label || j.status, tone) +
        (j.download_url ? '<button type=\"button\" class=\"xw-btn subtle small\" data-job-download=\"' + esc(j.download_url) + '\">' +
          icon('fa-download') + ' CSV</button>' : '') + '</div>';
    }
    function renderJobs() {
      var list = q('[data-job-list]', box);
      if (!list) return;
      list.innerHTML = state.jobs.length ? state.jobs.map(jobRow).join('') :
        empty('fa-clock-rotate-left', 'No jobs yet', 'Exports and imports appear here.');
      qa('[data-job-download]', list).forEach(function (btn) {
        btn.addEventListener('click', function () { XW.downloadUrl(btn.getAttribute('data-job-download')); });
      });
    }
    function loadJobs() {
      return api('/admin/data/jobs?limit=20').then(function (d) { state.jobs = d.results || []; renderJobs(); })
        .catch(function () {});
    }
    function renderDatasets() {
      var grid = q('[data-dataset-grid]', box);
      grid.innerHTML = state.datasets.map(function (ds) {
        return '<article class=\"xw-module-card\"><div class=\"xw-module-head\"><span class=\"xw-module-ico\">' +
          icon('fa-table') + '</span><div><strong>' + esc(ds.label) + '</strong><span>' + (ds.total || 0) + ' rows</span></div></div>' +
          '<p>' + esc(ds.description || '') + '</p><div class=\"xw-module-foot\"><button type=\"button\" class=\"xw-btn subtle small\" data-dataset-export=\"' +
          esc(ds.key) + '\">' + icon('fa-file-export') + ' Export CSV</button>' +
          (ds.importable ? '<button type=\"button\" class=\"xw-btn ghost small\" data-dataset-import=\"' + esc(ds.key) + '\">' +
            icon('fa-file-import') + ' Import</button>' : '<span class=\"xw-muted small\">Read-only</span>') + '</div></article>';
      }).join('');
      qa('[data-dataset-export]', grid).forEach(function (btn) {
        btn.addEventListener('click', async function () {
          if (state.busy) return;
          state.busy = true;
          XW.setBusy(btn, true, 'Building…');
          try {
            var job = await api('/admin/data/export', { method: 'POST', body: { dataset: btn.getAttribute('data-dataset-export') } });
            XW.toast('Export ready.', 'success');
            if (job.download_url) XW.downloadUrl(job.download_url);
            loadJobs();
          } catch (err) { XW.toastError(err); }
          finally { state.busy = false; XW.setBusy(btn, false); }
        });
      });
      qa('[data-dataset-import]', grid).forEach(function (btn) {
        btn.addEventListener('click', function () { openImport(btn.getAttribute('data-dataset-import')); });
      });
    }
    function openImport(key) {
      var ds = state.datasets.find(function (d) { return d.key === key; }) || { label: key };
      var h = XW.openModal({
        title: 'Import ' + ds.label, subtitle: 'Preview first — nothing is written until you confirm.',
        body: '<div class=\"xw-field\"><label>CSV file (max 8 MB)</label><input class=\"xw-input\" type=\"file\" accept=\".csv,text/csv\" data-data-file></div>' +
          '<div data-data-preview></div>',
        footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Cancel</button>' +
          '<button type=\"button\" class=\"xw-btn subtle\" data-data-preview-btn>' + icon('fa-eye') + ' Preview</button>' +
          '<button type=\"button\" class=\"xw-btn primary\" data-data-confirm disabled>' + icon('fa-file-import') + ' Import</button>',
        onOpen: function (handle) {
          var fileEl = q('[data-data-file]', handle.body);
          var previewEl = q('[data-data-preview]', handle.body);
          var previewBtn = q('[data-data-preview-btn]', handle.foot);
          var confirmBtn = q('[data-data-confirm]', handle.foot);
          var jobId = null;
          var preview = null;
          previewBtn.addEventListener('click', async function () {
            if (!fileEl.files.length) { modalError(handle, 'Choose a CSV file first.'); return; }
            var fd = new FormData();
            fd.append('dataset', key);
            fd.append('file', fileEl.files[0]);
            XW.setBusy(previewBtn, true, 'Reading…');
            try {
              var res = await api('/admin/data/import/preview', { method: 'POST', body: fd });
              jobId = res.job.id;
              preview = res.preview || {};
              var counts = preview.counts || {};
              previewEl.innerHTML = '<div class=\"xw-preview-stat\"><strong>' + (preview.rows_total || 0) + '</strong><span>rows</span></div>' +
                '<div class=\"xw-preview-stat\"><strong>' + (counts.new || 0) + '</strong><span>new</span></div>' +
                '<div class=\"xw-preview-stat\"><strong>' + (counts.update || 0) + '</strong><span>updates</span></div>' +
                '<div class=\"xw-preview-stat\"><strong>' + ((counts.error || 0) + (counts.duplicate || 0)) + '</strong><span>skipped</span></div>' +
                (preview.errors && preview.errors.length ? '<div class=\"xw-alert warn\">' + icon('fa-triangle-exclamation') + '<span>' +
                  preview.errors.slice(0, 5).map(function (x) { return 'Row ' + x.row + ': ' + esc(x.error); }).join('<br>') + '</span></div>' : '');
              confirmBtn.disabled = !(preview.rows_total > 0);
              XW.toast('Preview ready.', 'success');
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); }
            finally { XW.setBusy(previewBtn, false); }
          });
          confirmBtn.addEventListener('click', async function () {
            if (!jobId) return;
            XW.setBusy(confirmBtn, true, 'Importing…');
            try {
              var res = await api('/admin/data/import/' + jobId + '/confirm', { method: 'POST', body: { mode: 'merge' } });
              handle.close();
              var r = res.result || {};
              XW.toast('Imported ' + (r.inserted || 0) + ' new, updated ' + (r.updated || 0) + '.', 'success');
              loadJobs();
            } catch (err) { modalError(handle, XW.friendlyErrorText(err)); XW.setBusy(confirmBtn, false); }
          });
        }
      });
    }
    box.innerHTML = skeleton(3);
    api('/admin/data/datasets').then(function (d) {
      state.datasets = d.datasets || [];
      box.innerHTML = '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' +
        icon('fa-database') + ' Dataset tools</h2><p class=\"xw-muted\">Spreadsheet import and export for every core table, with a preview before writes.</p></div></div>' +
        '<div class=\"xw-module-grid\" data-dataset-grid></div></section>' +
        '<section class=\"xw-card\" style=\"margin-top:18px\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' +
        icon('fa-clock-rotate-left') + ' Recent jobs</h2></div><button type=\"button\" class=\"xw-btn ghost small\" data-jobs-refresh>' +
        icon('fa-rotate') + ' Refresh</button></div><div class=\"xw-cert-rows\" data-job-list></div></section>';
      renderDatasets();
      loadJobs();
      q('[data-jobs-refresh]', box).addEventListener('click', loadJobs);
    }).catch(function (err) {
      box.innerHTML = empty('fa-lock', 'Data tools unavailable', err.status === 403 ? 'DataHub is restricted to super administrators.' : XW.friendlyErrorText(err));
      XW.errorModal(err, { title: 'DataHub could not load', autoDismiss: 6500 });
    });
  }

  /* ====================================================================== */
  /*  EXECUTIVE HOME                                                        */
  /* ====================================================================== */
  function initHome(root) {
    var dataEl = root.querySelector('#homeChartsData');
    var configs = [];
    if (dataEl) {
      try { configs = JSON.parse(dataEl.textContent || '[]') || []; } catch (e) { configs = []; }
    }
    if (!configs.length || typeof Chart === 'undefined') return;
    var instances = [];

    function cssVar(name, fallback) {
      try {
        var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
      } catch (e) { return fallback; }
    }
    function palette() {
      return [
        cssVar('--xw-gold', '#C8A951'),
        cssVar('--xw-accent-600', '#166e4e'),
        '#3b82c4', '#8a6d1a', '#6b4ba3', '#c05621', '#b43a55', '#0d7a72'
      ];
    }
    function destroyCharts() {
      instances.forEach(function (c) { try { c.destroy(); } catch (e) {} });
      instances = [];
    }
    function renderCharts() {
      destroyCharts();
      var muted = cssVar('--xw-muted', '#74857b');
      var text = cssVar('--xw-text-2', '#46564d');
      var border = cssVar('--xw-border', 'rgba(15,61,46,.10)');
      var surface = cssVar('--xw-surface', '#ffffff');
      try {
        Chart.defaults.color = muted;
        Chart.defaults.font.family = cssVar('--xw-font', "'Inter', sans-serif");
      } catch (e) {}
      configs.forEach(function (cfg) {
        var canvas = root.querySelector('#homeChart-' + cfg.key);
        if (!canvas) return;
        var isDoughnut = cfg.type === 'doughnut';
        var colors = palette();
        var values = Array.isArray(cfg.data) ? cfg.data : [];
        var dataset = {
          data: values,
          backgroundColor: values.map(function (_, i) { return colors[i % colors.length]; }),
          borderColor: isDoughnut ? surface : 'transparent',
          borderWidth: isDoughnut ? 2 : 0,
          borderRadius: isDoughnut ? 0 : 7,
          maxBarThickness: 30,
          hoverOffset: 4
        };
        var legend = isDoughnut ? {
          display: true, position: 'bottom',
          labels: {
            boxWidth: 9, boxHeight: 9, usePointStyle: true, pointStyle: 'circle',
            padding: 12, color: text, font: { size: 10, weight: '600' }
          }
        } : { display: false };
        var options = {
          responsive: true, maintainAspectRatio: false,
          cutout: isDoughnut ? '62%' : undefined,
          indexAxis: cfg.horizontal ? 'y' : 'x',
          layout: { padding: { top: 2, right: 4, bottom: 0, left: 0 } },
          plugins: {
            legend: legend,
            tooltip: {
              padding: 9, cornerRadius: 10, displayColors: isDoughnut,
              backgroundColor: 'rgba(12,30,22,.92)'
            }
          },
          scales: isDoughnut ? {} : {
            x: {
              beginAtZero: true, border: { display: false },
              grid: { color: border, drawTicks: false },
              ticks: { precision: 0, color: muted, font: { size: 10, weight: '600' }, maxRotation: 0, autoSkip: cfg.horizontal }
            },
            y: {
              beginAtZero: true, border: { display: false },
              grid: { color: border, drawTicks: false },
              ticks: { precision: 0, color: muted, font: { size: 10, weight: '600' }, autoSkip: !cfg.horizontal }
            }
          }
        };
        try {
          instances.push(new Chart(canvas, {
            type: cfg.type || 'bar',
            data: { labels: cfg.labels || [], datasets: [dataset] },
            options: options
          }));
        } catch (e) {}
      });
    }

    renderCharts();
    var observer = null;
    if (typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var attr = list[i].attributeName;
          if (attr === 'data-theme' || attr === 'data-accent' || attr === 'data-gold' || attr === 'data-density') {
            renderCharts();
            return;
          }
        }
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-accent', 'data-gold', 'data-density']
      });
    }
    XW.onCleanup(function () {
      if (observer) { try { observer.disconnect(); } catch (e) {} }
      destroyCharts();
    });
  }

  /* ====================================================================== */
  /*  CERTIFICATE STUDIO                                                    */
  /*  Canva-style editable canvas designs, named design gallery, bulk       */
  /*  profile-group awards, verification and ICT publishing.               */
  /* ====================================================================== */
  function initCertificateStudio(root) {
    var body = q('[data-cert-panel]', root);
    if (!body) return;
    var pickerBtn = q('[data-cert-picker]', root);
    var pickerLabel = q('[data-cert-picker-label]', root);
    var modeLabel = q('[data-cert-mode-label]', root);
    var headActions = q('[data-cert-head-actions]', root);

    var FONT_STACKS = {
      serif: '"Cormorant Garamond", Georgia, "Times New Roman", serif',
      sans: '"Inter", "DM Sans", Arial, sans-serif',
      display: '"Playfair Display", Georgia, "Times New Roman", serif',
      arabic: '"Amiri", "Scheherazade New", "Noto Naskh Arabic", "Times New Roman", serif',
      modern: '"Montserrat", "Inter", Arial, sans-serif',
      editorial: '"Lora", Georgia, serif',
      roman: '"Cinzel", "Playfair Display", Georgia, serif',
      script: '"Great Vibes", "Cormorant Garamond", cursive'
    };
    var FONT_OPTIONS = [
      ['display', 'Display · Playfair'], ['serif', 'Serif · Cormorant'],
      ['modern', 'Modern · Montserrat'], ['editorial', 'Editorial · Lora'],
      ['roman', 'Roman · Cinzel'], ['script', 'Script · Great Vibes'],
      ['sans', 'Sans · Inter'], ['arabic', 'Arabic · Amiri']
    ];
    var FONT_KEYS = FONT_OPTIONS.map(function (f) { return f[0]; });
    var SEAL_STYLE_OPTIONS = [
      ['classic', 'Classic · beaded ring'],
      ['rosette', 'Rosette · petal ring'],
      ['laurel', 'Laurel · leafy wreath']
    ];
    var PALETTES = [
      { name: 'Emerald & Gold', accent: '#0f5132', gold: '#b28a3f', ink: '#17352b', muted: '#5d6d65', paper: '#fbf7ec', border: 'ornate' },
      { name: 'Royal Navy', accent: '#12294a', gold: '#b28a3f', ink: '#1a2b45', muted: '#5d6b7d', paper: '#f8f5ec', border: 'guilloche' },
      { name: 'Desert Sand', accent: '#6b4f1d', gold: '#b28a3f', ink: '#3a2d17', muted: '#7a6a50', paper: '#f8efd9', border: 'arabesque' },
      { name: 'Midnight', accent: '#101a2e', gold: '#d4af5a', ink: '#f4ecd8', muted: '#b9c2d4', paper: '#0f1a2b', border: 'art_deco' },
      { name: 'Sage', accent: '#4b6b58', gold: '#a98d55', ink: '#2b3a32', muted: '#6a7a70', paper: '#f4f6ef', border: 'minimal' },
      { name: 'Maroon', accent: '#6b1f2a', gold: '#c9a227', ink: '#3a1b20', muted: '#7c5a5f', paper: '#fbf3e8', border: 'laurel' },
      { name: 'Sapphire', accent: '#1d4e89', gold: '#c7a44a', ink: '#142b47', muted: '#5a6f88', paper: '#f5f8fc', border: 'editorial' },
      { name: 'Rose Ivory', accent: '#8a3b52', gold: '#c49a6c', ink: '#472733', muted: '#7c6270', paper: '#fdf6f1', border: 'double' },
      { name: 'Amber', accent: '#8a4b12', gold: '#c08a2e', ink: '#402810', muted: '#7b6040', paper: '#fbf2e1', border: 'geometric' },
      { name: 'Indigo', accent: '#2b2d6e', gold: '#c7a44a', ink: '#1c1d47', muted: '#5a5b88', paper: '#f6f5fb', border: 'geometric' },
      { name: 'Dark Emerald', accent: '#0b2b21', gold: '#d4af5a', ink: '#f3ead2', muted: '#a8c0b4', paper: '#0c2a21', border: 'art_deco' },
      { name: 'Sky', accent: '#2b6a9a', gold: '#c7a44a', ink: '#17334d', muted: '#5b7489', paper: '#f2f9fd', border: 'double' }
    ];
    var TRANSLATION_FIELDS = [
      ['title', 'Certificate title'], ['subtitle', 'Subtitle'],
      ['certifies_label', 'Certifies label'], ['presented_label', 'Presented label'],
      ['award_label', 'Award label'], ['body_template', 'Body template'],
      ['footer_text', 'Footer text'], ['footer_note', 'Footer note'],
      ['wakeel_title', 'Wakeel title'], ['secretary_general_title', 'Secretary General title']
    ];
    var BORDER_STYLES = [
      ['ornate', 'Ornate'], ['double', 'Double rule'], ['geometric', 'Geometric'],
      ['minimal', 'Minimal'], ['art_deco', 'Art deco'], ['laurel', 'Laurel wreath'],
      ['guilloche', 'Guilloche'], ['arabesque', 'Arabesque'], ['editorial', 'Editorial bands']
    ];
    var BORDER_VALUES = BORDER_STYLES.map(function (b) { return b[0]; });
    var IMAGE_ASSET_OPTIONS = [
      ['', 'Uploaded image'], ['logo', 'NAMETS crest'], ['mark', 'NAMETS mark'],
      ['mssn', 'MSSN logo'], ['seal', 'NAMETS seal'], ['watermark', 'Watermark crest']
    ];
    var IMAGE_PLACEMENT_OPTIONS = [
      ['free', 'Free / dragged'],
      ['header-center', 'Header · centre'], ['header-left', 'Header · left'], ['header-right', 'Header · right'],
      ['lockup-left', 'Lockup · left crest'], ['lockup-right', 'Lockup · right crest'],
      ['side-left', 'Side · left'], ['side-right', 'Side · right'],
      ['watermark-left', 'Watermark · left'], ['watermark-right', 'Watermark · right'],
      ['watermark-top', 'Watermark · top centre'], ['watermark-center', 'Watermark · centre'],
      ['watermark-full', 'Watermark · full page']
    ];
    var IMAGE_PLACEMENT_VALUES = IMAGE_PLACEMENT_OPTIONS.map(function (p) { return p[0]; });
    var LOGO_POSITION_OPTIONS = [
      ['top-center', 'Top centre'], ['top-left', 'Top left'], ['top-right', 'Top right'],
      ['watermark', 'Use as watermark']
    ];
    var MSSN_POSITION_OPTIONS = [
      ['none', 'None'], ['beside', 'Beside NAMETS crest'], ['top-right', 'Top right'],
      ['side-left', 'Left side'], ['side-right', 'Right side']
    ];
    var WATERMARK_POSITION_OPTIONS = [
      ['none', 'None'], ['left', 'Left'], ['right', 'Right'],
      ['top-center', 'Top centre'], ['center', 'Centre']
    ];
    var WATERMARK_ASSET_OPTIONS = [
      ['logo', 'NAMETS crest'], ['mssn', 'MSSN crest'], ['watermark', 'NAMETS watermark']
    ];
    var sealSeq = 0;
    var TOKEN_OPTIONS = [
      ['name', 'Recipient name'], ['email', 'Email address'], ['matric_number', 'Matric number'],
      ['department', 'Department'], ['level', 'Level'], ['kind', 'Member type'],
      ['office', 'Office / role'], ['role_title', 'Role title'], ['award_title', 'Award title'],
      ['category', 'Category key'], ['category_label', 'Category label'], ['reason', 'Citation / reason'],
      ['date', 'Current date'], ['issued_on', 'Issued date'],
      ['organisation', 'Organisation'], ['score', 'Score'], ['level_title', 'Study level title'],
      ['verify_url', 'Verification URL'], ['group_label', 'Recipient group']
    ];
    var ROLE_OPTIONS = [
      ['wakeel', 'Wakeel'], ['secretary_general', 'Secretary General'], ['ict_head', 'ICT Head'],
      ['president', 'President'], ['coordinator', 'Coordinator'], ['custom', 'Custom signatory']
    ];
    var CATEGORY_TITLES = {
      appreciation: 'Certificate of Appreciation', service: 'Certificate of Service',
      volunteer: 'Certificate of Volunteer Service', participation: 'Certificate of Participation',
      leadership: 'Certificate of Leadership', excellence: 'Certificate of Excellence',
      completion: 'Certificate of Completion', custom: 'Certificate of Recognition'
    };
    var LAYER_META = {
      text: { label: 'Text', icon: 'fa-font' }, token: { label: 'Merge field', icon: 'fa-tags' },
      shape: { label: 'Shape', icon: 'fa-shapes' }, image: { label: 'Image', icon: 'fa-image' },
      signature: { label: 'Signature', icon: 'fa-signature' }, seal: { label: 'Seal', icon: 'fa-stamp' },
      qr: { label: 'QR code', icon: 'fa-qrcode' }
    };
    var SECTIONS = [
      { value: 'designs', label: 'Design library', icon: 'fa-swatchbook', description: 'Browse every certificate design, open one to edit, or start a new blank design' },
      { value: 'canvas', label: 'Canvas editor', icon: 'fa-pen-ruler', description: 'Edit certificate layers, colours, fonts and wording like a design tool' },
      { value: 'generate', label: 'Generate awards', icon: 'fa-users-viewfinder', description: 'Issue awards to a whole profile group in one batch' },
      { value: 'verify', label: 'Verify & publish', icon: 'fa-clipboard-check', description: 'Approve awards and publish them to profiles + public showcase' }
    ];
    var STATUS_TONE = { pending: 'amber', approved: 'green', rejected: 'red', revoked: 'grey' };
    var SECTION = (readQuery('section') || 'designs').toLowerCase();
    if (!SECTIONS.some(function (s) { return s.value === SECTION; })) SECTION = 'designs';

    var state = {
      boot: null, section: SECTION, designs: [], designId: null, designName: '', designDescription: '',
      isDefault: false, isSiteDefault: false, config: null, savedJson: '', loadedName: '', loadedDesc: '',
      defaultDesignId: null, defaultDesignName: '', defaultIsSaved: false, canSetDefault: false,
      selectedLayerId: null, zoom: 1, history: [], future: [], editingBase: false,
      designQuery: '', saving: false, previewing: false, blobUrls: [], gen: null, ver: null
    };

    function canEdit() { return !!(state.boot && state.boot.can_design); }
    function toast(msg, tone) { XW.toast(msg, tone || 'success'); }
    function errorText(err) { return XW.friendlyErrorText(err); }
    function toErr(err) { XW.toastError(err); }
    function num(v, d) { var n = parseFloat(v); return isFinite(n) ? n : d; }
    function r1(v) { return Math.round(v * 10) / 10; }
    function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    function safeCol(v, fallback) {
      var s = String(v == null ? '' : v).trim();
      return /^#[0-9a-fA-F]{6}$/.test(s) ? s.toLowerCase() : (fallback || '');
    }
    function clone(obj) { return JSON.parse(JSON.stringify(obj == null ? {} : obj)); }
    function enc(v) { return encodeURIComponent(v == null ? '' : String(v)); }
    function safeFile(text, fallback) {
      var out = String(text || '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70);
      return out || fallback || 'certificate';
    }
    function hexLum(value) {
      var h = safeCol(value, '#0f5132').slice(1);
      var r = parseInt(h.slice(0, 2), 16) / 255;
      var g = parseInt(h.slice(2, 4), 16) / 255;
      var b = parseInt(h.slice(4, 6), 16) / 255;
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    }
    function inkOn(value) { return hexLum(value) > 0.62 ? '#10231a' : '#ffffff'; }
    function currentPaperHex() {
      var cfg = state.config || {};
      var cv = cfg.canvas || {};
      return safeCol(cv.background_color, '') || safeCol(cfg.paper_color, '#fbf7ec');
    }
    function paperIsDark() { return hexLum(currentPaperHex()) < 0.4; }
    function canvasOrientation(cv) {
      var w = num(cv && cv.width, 1123), h = num(cv && cv.height, 794);
      return w >= h ? 'landscape' : 'portrait';
    }
    function canvasUnit(cv) {
      var landscape = canvasOrientation(cv) === 'landscape';
      return num(cv && cv.width, landscape ? 1123 : 794) / (landscape ? 1123 : 794);
    }
    function defaultBriefFromDesigns(designs) {
      var list = designs || [];
      var site = list.filter(function (d) { return d && d.is_site_default; })[0];
      if (site) return site;
      var classic = list.filter(function (d) { return d && d.is_default && d.template === 'classic'; })[0];
      if (classic) return classic;
      return list.filter(function (d) { return d && d.is_default; })[0] || list[0] || null;
    }
    function syncDefaultFromDesigns(designs) {
      var brief = defaultBriefFromDesigns(designs);
      state.defaultIsSaved = !!(brief && brief.is_site_default);
      state.defaultDesignId = brief ? brief.id : null;
      state.defaultDesignName = brief ? brief.name : '';
      if (state.boot) {
        state.boot.default_design_id = state.defaultDesignId;
        state.boot.default_design_name = state.defaultDesignName;
        state.boot.default_is_saved = state.defaultIsSaved;
      }
    }
    function debounce(fn, wait) { return XW.debounce(fn, wait); }
    function layerById(id) {
      var cv = state.config && state.config.canvas;
      if (!cv || !cv.layers || !id) return null;
      for (var i = 0; i < cv.layers.length; i++) if (cv.layers[i].id === id) return cv.layers[i];
      return null;
    }
    function selectedLayer() { return layerById(state.selectedLayerId); }
    function normalizeConfig(raw) {
      var cfg = clone(raw || {});
      var cv = cfg.canvas && typeof cfg.canvas === 'object' ? cfg.canvas : {};
      var orientation = cfg.orientation === 'portrait' ? 'portrait' : 'landscape';
      cfg.orientation = orientation;
      cfg.language = String(cfg.language || 'en').trim() || 'en';
      if (!cfg.translations || typeof cfg.translations !== 'object' || Array.isArray(cfg.translations)) cfg.translations = {};
      if (FONT_KEYS.indexOf(cfg.title_font) === -1) cfg.title_font = 'display';
      if (FONT_KEYS.indexOf(cfg.body_font) === -1) cfg.body_font = 'serif';
      if (['classic', 'rosette', 'laurel'].indexOf(cfg.seal_style) === -1) cfg.seal_style = 'classic';
      var size = orientation === 'portrait' ? [794, 1123] : [1123, 794];
      cv.width = clamp(Math.round(num(cv.width, size[0])), 300, 4000);
      cv.height = clamp(Math.round(num(cv.height, size[1])), 300, 4000);
      cv.show_border = cv.show_border !== false;
      cv.background_color = safeCol(cv.background_color, '');
      /* Certificate numbers belong in the database/details views only — never
         on the printed canvas. Drop legacy number layers and wording here. */
      cv.layers = Array.isArray(cv.layers) ? cv.layers.filter(function (l) {
        if (!l || typeof l !== 'object') return false;
        if (String(l.id || '') === 'number') return false;
        var lt = String(l.type || '').toLowerCase();
        var rawText = String(l.text || '').toLowerCase();
        if (lt === 'text' || lt === 'token') {
          if (rawText.indexOf('certificate no.') !== -1) return false;
          if (rawText.replace(/\s+/g, '') === '{number}') return false;
          if (lt === 'token' && l.token === 'number') return false;
        }
        return true;
      }) : [];
      cv.layers.forEach(function (l, i) {
        l.x = num(l.x, 0); l.y = num(l.y, 0); l.w = num(l.w, 160); l.h = num(l.h, 48);
        l.rotation = num(l.rotation, 0); l.opacity = num(l.opacity, 1);
        l.z = num(l.z, i + 1);
        if (!l.id) l.id = 'layer-' + (i + 1);
        if (String(l.type || '') === 'seal' && ['classic', 'rosette', 'laurel'].indexOf(l.style) === -1) {
          l.style = cfg.seal_style;
        }
      });
      cfg.canvas = cv;
      return cfg;
    }
    function ensureCanvas() {
      if (!state.config) state.config = normalizeConfig((state.boot && state.boot.design) || {});
      if (!state.config.canvas) state.config.canvas = normalizeConfig({}).canvas;
      return state.config.canvas;
    }
    function sampleToken(key) {
      var map = (state.boot && state.boot.sample_tokens) || {};
      var v = map[key];
      return v == null ? '' : String(v);
    }
    function resolvePreviewText(text) {
      return String(text == null ? '' : text).replace(/\{([a-zA-Z0-9_]+)\}/g, function (_m, key) {
        if (key === 'role_title') return sampleToken('role_title') || sampleToken('office');
        if (key === 'issued_on') return sampleToken('issued_on') || sampleToken('date');
        return sampleToken(key);
      });
    }
    var PREVIEW_OVERLAY = {
      title: 'title', subtitle: 'subtitle', certifies: 'certifies_label',
      presented: 'presented_label', body: 'body_template', footer: 'footer_text',
      'footer-note': 'footer_note'
    };
    var BASE_LAYER_FIELDS = {
      title: 'title', subtitle: 'subtitle', certifies: 'certifies_label',
      presented: 'presented_label', body: 'body_template', footer: 'footer_text',
      'footer-note': 'footer_note'
    };
    var CFG_LAYER_SYNC = {
      certifies_label: 'certifies', presented_label: 'presented',
      body_template: 'body', footer_note: 'footer-note'
    };
    function currentLanguage() { return String((state.config && state.config.language) || 'en').trim() || 'en'; }
    function languageOptions() {
      var list = ((state.boot && state.boot.languages) || []).map(function (l) { return [l.value, l.label]; });
      return list.length ? list : [['en', 'English']];
    }
    function explicitTranslation(field) {
      var cfg = state.config || {}, lang = currentLanguage();
      var row = cfg.translations && cfg.translations[lang];
      return row && typeof row === 'object' ? String(row[field] || '').trim() : '';
    }
    function builtinTranslation(lang, field) {
      var all = (state.boot && state.boot.translations) || {};
      var row = all[lang];
      return row && typeof row === 'object' ? String(row[field] || '').trim() : '';
    }
    function localizedFieldValue(field) {
      var cfg = state.config || {}, lang = currentLanguage();
      if (lang === 'en') return '';
      if (field === 'presented_label') {
        var award = explicitTranslation('award_label');
        if (award) return award;
      }
      var explicit = explicitTranslation(field);
      if (explicit) return explicit;
      var def = (state.boot && state.boot.defaults) || {};
      var stored = String(cfg[field] == null ? '' : cfg[field]).trim();
      if (stored) {
        var defVal = String(def[field] == null ? '' : def[field]).trim();
        var known = ((state.boot && state.boot.localized_english) || {})[field] || [];
        var isEnglishWording = stored === defVal || known.indexOf(stored) !== -1;
        if (!isEnglishWording) return stored;
      }
      if (field === 'presented_label') {
        var builtAward = builtinTranslation(lang, 'award_label');
        if (builtAward) return builtAward;
      }
      var built = builtinTranslation(lang, field);
      return built || stored || '';
    }
    function effectiveLayerText(layer) {
      if (!layer) return '';
      if (currentLanguage() !== 'en' && PREVIEW_OVERLAY[layer.id]) {
        var loc = localizedFieldValue(PREVIEW_OVERLAY[layer.id]);
        if (loc) return loc;
      }
      return layer.text || '';
    }
    function previewLayerText(layer) {
      var raw = effectiveLayerText(layer);
      if (layer.type === 'token' && layer.token && raw.indexOf('{') === -1) raw = '{' + layer.token + '}';
      var out = resolvePreviewText(raw);
      if (layer.uppercase) out = out.toUpperCase();
      return out;
    }
    function signatoryFor(role) {
      var map = (state.boot && state.boot.signatories) || {};
      return map[role] || {};
    }
    function qrSvg(content, fg, bg) {
      var text = String(content || 'NAMETS');
      var seed = 2166136261;
      for (var i = 0; i < text.length; i++) { seed ^= text.charCodeAt(i); seed = Math.imul(seed, 16777619) >>> 0; }
      function rnd() { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; }
      var n = 21, rects = '';
      function inFinder(r, c, r0, c0) { return r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7; }
      function finderCell(r, c, r0, c0) {
        var dr = r - r0, dc = c - c0;
        if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
        return dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      }
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          var on;
          if (inFinder(r, c, 0, 0)) on = finderCell(r, c, 0, 0);
          else if (inFinder(r, c, 0, n - 7)) on = finderCell(r, c, 0, n - 7);
          else if (inFinder(r, c, n - 7, 0)) on = finderCell(r, c, n - 7, 0);
          else if ((r === 7 && c < 8) || (c === 7 && r < 8) || (r === 7 && c > n - 9) || (c === n - 8 && r < 8) || (r === n - 8 && c < 8) || (c === 7 && r > n - 9)) on = false;
          else on = rnd() > 0.53;
          if (on) rects += '<rect x="' + c + '" y="' + r + '" width="1.04" height="1.04"/>';
        }
      }
      return '<svg class="xcs-qr-svg" viewBox="0 0 21 21" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
        '<rect width="21" height="21" fill="' + safeCol(bg, '#ffffff') + '"/><g fill="' + safeCol(fg, '#10231a') + '">' + rects + '</g></svg>';
    }
    function shapeSvg(layer) {
      var w = Math.max(1, num(layer.w, 100)), h = Math.max(1, num(layer.h, 40));
      var fill = safeCol(layer.fill, 'none') || 'none';
      var stroke = safeCol(layer.stroke, 'none') || 'none';
      var sw = Math.max(0, num(layer.stroke_width, 0));
      var shape = String(layer.shape || 'rect').toLowerCase();
      var common = 'fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + sw + '"';
      var inner = '';
      if (shape === 'line') {
        var lineCol = stroke !== 'none' ? stroke : (fill !== 'none' ? fill : '#b28a3f');
        inner = '<line x1="0" y1="' + (h / 2) + '" x2="' + w + '" y2="' + (h / 2) + '" stroke="' + lineCol +
          '" stroke-width="' + Math.max(1, num(layer.stroke_width, 1.5)) + '" stroke-linecap="round"/>';
      } else if (shape === 'ellipse') {
        inner = '<ellipse cx="' + (w / 2) + '" cy="' + (h / 2) + '" rx="' + Math.max(0.5, w / 2 - sw / 2) +
          '" ry="' + Math.max(0.5, h / 2 - sw / 2) + '" ' + common + '/>';
      } else if (shape === 'diamond') {
        inner = '<polygon points="' + (w / 2) + ',0 ' + w + ',' + (h / 2) + ' ' + (w / 2) + ',' + h + ' 0,' + (h / 2) + '" ' + common + '/>';
      } else if (shape === 'round') {
        var rad = Math.min(num(layer.radius, 14), w / 2, h / 2);
        inner = '<rect x="' + (sw / 2) + '" y="' + (sw / 2) + '" width="' + Math.max(0, w - sw) + '" height="' + Math.max(0, h - sw) +
          '" rx="' + rad + '" ' + common + '/>';
      } else {
        inner = '<rect x="' + (sw / 2) + '" y="' + (sw / 2) + '" width="' + Math.max(0, w - sw) + '" height="' + Math.max(0, h - sw) + '" ' + common + '/>';
      }
      return '<svg class="xcs-svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true">' + inner + '</svg>';
    }
    function signatureInner(layer) {
      var sig = signatoryFor(layer.role || 'wakeel');
      var name = String(layer.signer_name || sig.name || '').trim();
      var title = String(layer.title || sig.title || '').trim();
      if (currentLanguage() !== 'en') {
        var role = layer.role === 'secretary_general' ? 'secretary_general' : 'wakeel';
        var locTitle = localizedFieldValue(role === 'secretary_general' ? 'secretary_general_title' : 'wakeel_title');
        var defaultTitle = role === 'secretary_general' ? 'Secretary General' : 'Wakeel';
        if (locTitle && (!title || title === defaultTitle || /^(wakeel|secretary general)$/i.test(title))) title = locTitle;
      }
      var lineCol = safeCol(layer.line_color, '#b28a3f');
      var textCol = safeCol(layer.text_color, '#17352b');
      var html = '<span class="xcs-sig-above">';
      if (sig.signature_png) {
        html += '<img class="xcs-sig-img"' + (paperIsDark() ? ' style="filter:brightness(0) invert(1) sepia(.4);opacity:.95;"' : '') +
          ' src="data:image/png;base64,' + esc(sig.signature_png) + '" alt="">';
      } else {
        html += '<span class="xcs-sig-script" style="color:' + lineCol + '">Signature pending</span>';
      }
      html += '</span>';
      if (layer.show_line !== false) html += '<span class="xcs-sig-line" style="background:' + lineCol + '"></span>';
      html += '<span class="xcs-sig-below" style="color:' + textCol + '">';
      if (layer.show_name !== false && name) html += '<strong>' + esc(name) + '</strong>';
      if (layer.show_title !== false && title) html += '<small class="xcs-sig-title">' + esc(title) + '</small>';
      if (layer.show_date) html += '<small class="xcs-sig-date">Signed 21 Dec 2026</small>';
      html += '</span>';
      return html;
    }
    function sealStarPoints(cx, cy, r, points, inner, rotDeg) {
      var out = [];
      for (var i = 0; i < points * 2; i++) {
        var rr = i % 2 === 0 ? r : r * inner;
        var ang = (rotDeg + i * 180 / points) * Math.PI / 180;
        out.push((cx + Math.cos(ang) * rr).toFixed(2) + ',' + (cy + Math.sin(ang) * rr).toFixed(2));
      }
      return out.join(' ');
    }
    function sealArcSize(text, base, maxDeg) {
      var arc = (maxDeg / 180) * Math.PI * 78.5;
      var est = Math.max(1, String(text || '').length) * base * 0.62;
      if (est > arc) base *= arc / est;
      return Math.max(4, Math.round(base * 10) / 10);
    }
    function sealInner(layer) {
      var accent = safeCol(layer.color, safeCol(state.config && state.config.accent_color, '#0f5132'));
      var gold = safeCol(layer.ring_color, safeCol(state.config && state.config.gold_color, '#b28a3f'));
      var ink = inkOn(accent);
      var cx = 100, cy = 100, r = 94;
      var topText = String(layer.text || 'NAMETS').toUpperCase();
      var bottomText = String(layer.subtext || 'OFFICIAL SEAL').toUpperCase();
      var style = String(layer.style || (state.config && state.config.seal_style) || 'classic').toLowerCase();
      if (['classic', 'rosette', 'laurel'].indexOf(style) === -1) style = 'classic';
      sealSeq += 1;
      var uid = 'xcs-seal-' + sealSeq + '-' + String(layer.id || 'seal').replace(/[^a-zA-Z0-9_-]/g, '');
      var topSize = sealArcSize(topText, 0.175 * r, 168);
      var bottomSize = sealArcSize(bottomText, 0.135 * r, 150);
      var topPath = 'M ' + (cx - 78.5) + ' ' + cy + ' A 78.5 78.5 0 0 1 ' + (cx + 78.5) + ' ' + cy;
      var bottomPath = 'M ' + (cx - 78.5) + ' ' + cy + ' A 78.5 78.5 0 0 0 ' + (cx + 78.5) + ' ' + cy;
      var detail = '';
      if (style === 'rosette') {
        for (var pi = 0; pi < 20; pi++) {
          var pang = 360 * pi / 20;
          var pr = pang * Math.PI / 180;
          var px = cx + Math.cos(pr) * r * 0.742, py = cy + Math.sin(pr) * r * 0.742;
          detail += '<ellipse cx="' + px.toFixed(2) + '" cy="' + py.toFixed(2) + '" rx="' + (r * 0.064).toFixed(2) +
            '" ry="' + (r * 0.026).toFixed(2) + '" fill="' + gold + '" opacity="0.92" transform="rotate(' +
            (pang + 90).toFixed(1) + ' ' + px.toFixed(2) + ' ' + py.toFixed(2) + ')"/>';
        }
        for (var ri = 0; ri < 12; ri++) {
          var rang = 360 * ri / 12 + 15;
          var rrad = rang * Math.PI / 180;
          var rxp = cx + Math.cos(rrad) * r * 0.46, ryp = cy + Math.sin(rrad) * r * 0.46;
          detail += '<ellipse cx="' + rxp.toFixed(2) + '" cy="' + ryp.toFixed(2) + '" rx="' + (r * 0.046).toFixed(2) +
            '" ry="' + (r * 0.02).toFixed(2) + '" fill="' + gold + '" opacity="0.8" transform="rotate(' +
            (rang + 90).toFixed(1) + ' ' + rxp.toFixed(2) + ' ' + ryp.toFixed(2) + ')"/>';
        }
      } else if (style === 'laurel') {
        [1, -1].forEach(function (dir) {
          for (var li = 0; li < 9; li++) {
            var deg = (dir > 0 ? 62 : 118) + dir * (li * 17);
            var rad = deg * Math.PI / 180;
            var lx = cx + Math.cos(rad) * r * 0.756, ly = cy + Math.sin(rad) * r * 0.756;
            detail += '<ellipse cx="' + lx.toFixed(2) + '" cy="' + ly.toFixed(2) + '" rx="' + (r * 0.078).toFixed(2) +
              '" ry="' + (r * 0.03).toFixed(2) + '" fill="' + gold + '" opacity="0.9" transform="rotate(' +
              (deg + 90).toFixed(1) + ' ' + lx.toFixed(2) + ' ' + ly.toFixed(2) + ')"/>';
          }
        });
        detail += '<circle cx="' + cx + '" cy="' + (cy + r * 0.756).toFixed(2) + '" r="' + (r * 0.035).toFixed(2) + '" fill="' + gold + '"/>';
      } else {
        for (var i = 0; i < 36; i++) {
          var ang = 2 * Math.PI * i / 36;
          detail += '<circle cx="' + (cx + Math.cos(ang) * r * 0.735).toFixed(2) + '" cy="' +
            (cy + Math.sin(ang) * r * 0.735).toFixed(2) + '" r="' + (r * 0.012).toFixed(2) + '" fill="' + gold + '"/>';
        }
      }
      var starFill = hexLum(accent) < 0.62 ? gold : ink;
      return '<div class="xcs-seal"><svg class="xcs-seal-svg" viewBox="0 0 200 200" role="img" aria-label="' +
        esc((topText + ' official seal').toLowerCase()) + '">' +
        '<defs><path id="' + uid + '-top" d="' + topPath + '"/><path id="' + uid + '-bottom" d="' + bottomPath + '"/></defs>' +
        '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + gold + '" stroke-width="' + (r * 0.075).toFixed(2) + '"/>' +
        '<circle cx="100" cy="100" r="' + (r * 0.965).toFixed(2) + '" fill="none" stroke="' + gold + '" stroke-width="' + (r * 0.022).toFixed(2) + '"/>' +
        '<circle cx="100" cy="100" r="' + (r * 0.705).toFixed(2) + '" fill="none" stroke="' + gold + '" stroke-width="' + (r * 0.022).toFixed(2) + '"/>' +
        detail +
        '<circle cx="100" cy="100" r="' + (r * 0.665).toFixed(2) + '" fill="' + accent + '"/>' +
        '<circle cx="100" cy="100" r="' + (r * 0.595).toFixed(2) + '" fill="none" stroke="' + gold + '" stroke-width="' + (r * 0.024).toFixed(2) + '"/>' +
        '<polygon points="' + sealStarPoints(100, 88.25, r * 0.27, 8, 0.44, -90) + '" fill="' + starFill + '"/>' +
        '<line x1="' + (100 - r * 0.22).toFixed(2) + '" y1="' + (100 + r * 0.17).toFixed(2) + '" x2="' +
          (100 + r * 0.22).toFixed(2) + '" y2="' + (100 + r * 0.17).toFixed(2) + '" stroke="' + gold + '" stroke-width="' + (r * 0.018).toFixed(2) + '"/>' +
        '<text x="100" y="' + (100 + r * 0.31 + r * 0.105 * 0.35).toFixed(2) + '" text-anchor="middle" font-family="\'Playfair Display\', Georgia, serif" font-size="' +
          (r * 0.105).toFixed(2) + '" font-weight="600" letter-spacing="0.5" fill="' + ink + '">VERIFIED</text>' +
        '<text font-family="\'Playfair Display\', Georgia, serif" font-size="' + topSize + '" font-weight="700" letter-spacing="0.4" fill="' + gold + '">' +
          '<textPath href="#' + uid + '-top" startOffset="50%" text-anchor="middle">' + esc(topText) + '</textPath></text>' +
        '<text font-family="\'Cormorant Garamond\', Georgia, serif" font-size="' + bottomSize + '" font-weight="600" letter-spacing="0.4" fill="' + gold + '">' +
          '<textPath href="#' + uid + '-bottom" startOffset="50%" text-anchor="middle">' + esc(bottomText) + '</textPath></text>' +
        '</svg></div>';
    }
    function layerInnerHtml(layer) {
      var t = layer.type;
      if (t === 'text' || t === 'token') {
        var text = previewLayerText(layer);
        var align = ['left', 'center', 'right'].indexOf(layer.align) !== -1 ? layer.align : 'center';
        var just = align === 'left' ? 'flex-start' : (align === 'right' ? 'flex-end' : 'center');
        var lang = currentLanguage();
        var fontKey = (lang === 'ar' && layer.font !== 'script') ? 'arabic' : (layer.font || 'serif');
        var isRtl = lang === 'ar' || layer.font === 'arabic';
        var st = 'font-family:' + String(FONT_STACKS[fontKey] || FONT_STACKS.serif).replace(/"/g, "'") + ';font-size:' + clamp(num(layer.size, 24), 6, 180) +
          'px;color:' + safeCol(layer.color, '#17352b') + ';font-weight:' + (layer.bold ? '800' : '500') +
          ';font-style:' + (layer.italic ? 'italic' : 'normal') + ';text-align:' + align +
          ';letter-spacing:' + num(layer.letter_spacing, 0) + 'px;line-height:' + num(layer.line_height, 1.25) +
          ';background:' + (safeCol(layer.bg_color, '') || 'transparent') + ';justify-content:' + just + ';' +
          (isRtl ? 'direction:rtl;' : '');
        var inner = text ? esc(text) : (layer.hide_if_empty ? '' : '<span class="xcs-ph">Empty text layer</span>');
        return '<div class="xcs-ltext" style="' + st + '"><span>' + inner + '</span></div>';
      }
      if (t === 'shape') return shapeSvg(layer);
      if (t === 'image') {
        var src = layer.src || ((state.boot && state.boot.image_assets || {})[layer.asset] || '');
        if (!src) return '<div class="xcs-img-ph">' + icon('fa-image') + '<span>No image</span></div>';
        var fit = layer.fit === 'cover' ? 'cover' : (layer.fit === 'fill' ? 'fill' : 'contain');
        var wmPlacement = String(layer.placement || '').indexOf('watermark') === 0;
        var wm = (layer.asset === 'watermark' || wmPlacement) && num(layer.opacity, 1) >= 0.99 ? 'opacity:.10;' : '';
        var alt = layer.asset === 'mssn' ? 'MSSN logo' : (layer.asset ? layer.asset + ' artwork' : 'Uploaded artwork');
        return '<img class="xcs-img" src="' + esc(src) + '" alt="' + esc(alt) + '" draggable="false" style="object-fit:' + fit + ';' + wm + '">';
      }
      if (t === 'signature') return signatureInner(layer);
      if (t === 'seal') return sealInner(layer);
      if (t === 'qr') {
        var content = resolvePreviewText(layer.content || '{verify_url}');
        return qrSvg(content, layer.fg || '#10231a', layer.bg || '#ffffff');
      }
      return '';
    }
    function layerPosStyle(layer) {
      var op = clamp(num(layer.opacity, 1), 0, 1);
      return 'left:' + num(layer.x, 0) + 'px;top:' + num(layer.y, 0) + 'px;width:' + Math.max(4, num(layer.w, 40)) +
        'px;height:' + Math.max(4, num(layer.h, 20)) + 'px;transform:rotate(' + num(layer.rotation, 0) + 'deg);opacity:' +
        op + ';z-index:' + Math.round(num(layer.z, 1)) + ';';
    }
    function borderHtml() {
      var d = state.config || {};
      var cv = ensureCanvas();
      var style = BORDER_VALUES.indexOf(d.border_style) !== -1 ? d.border_style : 'ornate';
      var g = safeCol(d.gold_color, '#b28a3f'), a = safeCol(d.accent_color, '#0f5132');
      var m = canvasOrientation(cv) === 'landscape' ? 24 : 28;
      return '<div class="xcs-border xcs-border-' + style + '" style="--bd-gold:' + g + ';--bd-accent:' + a +
        ';--bd-m:' + m + '" aria-hidden="true"></div>';
    }
    function sortedLayers(cv) {
      var layers = (cv && cv.layers) || [];
      return layers.map(function (l, i) { return { l: l, i: i }; })
        .sort(function (x, y) { return (num(x.l.z, 0) - num(y.l.z, 0)) || (x.i - y.i); })
        .map(function (o) { return o.l; });
    }
    function handlesHtml(layer) {
      var sides = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
      return sides.map(function (d) {
        return '<span class="xcs-handle xcs-handle-' + d + '" data-cs-handle="resize-' + d + '" title="Drag to resize"></span>';
      }).join('') + '<span class="xcs-handle xcs-handle-rotate" data-cs-handle="rotate" title="Drag to rotate"></span>';
    }
    function layerPrintable(layer) {
      if (!layer) return false;
      var lid = String(layer.id || '');
      if (lid === 'number') return false;
      var lt = String(layer.type || '').toLowerCase();
      var raw = String(layer.text || '').toLowerCase();
      if ((lt === 'text' || lt === 'token') && raw.indexOf('certificate no.') !== -1) return false;
      return true;
    }
    function miniPreviewHtml(config) {
      var cfg = normalizeConfig(clone(config || state.config || {}));
      var cv = cfg.canvas;
      var W = num(cv.width, 1123), H = num(cv.height, 794);
      var bg = safeCol(cv.background_color, '') || safeCol(cfg.paper_color, '#fbf7ec');
      var prev = state.config;
      state.config = cfg;
      var layersHtml = sortedLayers(cv).filter(layerPrintable).map(function (layer) {
        return '<div class="xcs-layer xcs-t-' + esc(layer.type) + '" style="' + layerPosStyle(layer) + '">' + layerInnerHtml(layer) + '</div>';
      }).join('');
      var border = cv.show_border !== false ? borderHtml() : '';
      state.config = prev;
      return '<div class="xcs-mini"><div class="xcs-mini-canvas" data-mini="' + W + ':' + H + '">' +
        '<div class="xcs-stage xcs-stage-mini" style="width:' + W + 'px;height:' + H + 'px;background:' + bg + '">' +
        border + layersHtml + '</div></div></div>';
    }
    function paintMinis(scope) {
      qa('[data-mini]', scope || document).forEach(function (holder) {
        var inner = q('.xcs-stage-mini', holder);
        if (!inner) return;
        var parts = String(holder.getAttribute('data-mini') || '1123:794').split(':');
        var W = num(parts[0], 1123), H = num(parts[1], 794);
        var width = holder.clientWidth || 240;
        var scale = width / Math.max(1, W);
        inner.style.transform = 'scale(' + scale + ')';
        holder.style.height = Math.round(H * scale) + 'px';
      });
    }
    /* ----- design state, history & dirty tracking ------------------------ */
    function snapshot() { try { return JSON.stringify(state.config); } catch (e) { return ''; } }
    function isDirty() {
      if (!state.config) return false;
      if (state.designId == null) return true;
      return snapshot() !== state.savedJson || state.designName !== state.loadedName ||
        state.designDescription !== state.loadedDesc;
    }
    function markDirty() {
      var el = q('[data-cs-dirty]', body);
      if (el) {
        if (state.designId == null) { el.textContent = 'New · not saved yet'; el.className = 'xcs-dirty is-warn'; }
        else if (!canEdit()) { el.textContent = 'View only'; el.className = 'xcs-dirty'; }
        else if (isDirty()) { el.textContent = 'Unsaved changes'; el.className = 'xcs-dirty is-warn'; }
        else { el.textContent = 'All changes saved'; el.className = 'xcs-dirty'; }
      }
      paintChrome();
    }
    function pushHistory() {
      if (!state.config) return;
      var snap = snapshot();
      if (state.history[state.history.length - 1] === snap) return;
      state.history.push(snap);
      if (state.history.length > 50) state.history.shift();
      state.future = [];
      paintUndoButtons();
    }
    function paintUndoButtons() {
      var u = q('[data-cs-undo]', body), r = q('[data-cs-redo]', body);
      if (u) u.disabled = !state.history.length;
      if (r) r.disabled = !state.future.length;
    }
    function beginEdit() { if (!state.editingBase) { pushHistory(); state.editingBase = true; } }
    function endEdit() { state.editingBase = false; }
    function applySnapshot(snap) {
      try { state.config = JSON.parse(snap); } catch (e) { return; }
      if (!layerById(state.selectedLayerId)) state.selectedLayerId = null;
      state.editingBase = false;
      paintStage(); paintLayers(); paintProps(); paintCanvasBar(); markDirty();
    }
    function undo() {
      if (!state.history.length) return;
      state.future.push(snapshot());
      applySnapshot(state.history.pop());
    }
    function redo() {
      if (!state.future.length) return;
      state.history.push(snapshot());
      applySnapshot(state.future.pop());
    }
    function loadDesign(brief) {
      var b = brief || {};
      state.designId = b.id != null ? b.id : null;
      state.designName = b.name || 'Untitled design';
      state.designDescription = b.description || '';
      state.isDefault = !!b.is_default;
      state.isSiteDefault = !!b.is_site_default;
      state.config = normalizeConfig(clone(b.config || (state.boot && state.boot.defaults) || {}));
      state.savedJson = b.id != null ? snapshot() : '';
      state.loadedName = state.designName;
      state.loadedDesc = state.designDescription;
      state.selectedLayerId = null;
      state.history = []; state.future = []; state.editingBase = false;
    }
    function applySavedBrief(brief, designs) {
      if (Array.isArray(designs)) {
        state.designs = designs;
        if (state.boot) state.boot.designs = designs;
        syncDefaultFromDesigns(designs);
      }
      if (!brief) return;
      state.designId = brief.id;
      state.designName = brief.name || '';
      state.designDescription = brief.description || '';
      state.isDefault = !!brief.is_default;
      state.isSiteDefault = !!brief.is_site_default;
      state.config = normalizeConfig(clone(brief.config || {}));
      state.savedJson = snapshot();
      state.loadedName = state.designName;
      state.loadedDesc = state.designDescription;
      state.history = []; state.future = []; state.editingBase = false;
      if (!layerById(state.selectedLayerId)) state.selectedLayerId = null;
    }
    function refreshDesigns() {
      return api('/admin/islam/certificate-designs').then(function (d) {
        state.designs = d.designs || [];
        if (state.boot) state.boot.designs = state.designs;
        syncDefaultFromDesigns(state.designs);
        return state.designs;
      });
    }
    function clampLayer(layer) {
      if (!layer) return;
      layer.x = r1(num(layer.x, 0)); layer.y = r1(num(layer.y, 0));
      layer.w = r1(clamp(num(layer.w, 40), 4, 4000)); layer.h = r1(clamp(num(layer.h, 20), 4, 4000));
      layer.rotation = r1(num(layer.rotation, 0));
      layer.opacity = clamp(num(layer.opacity, 1), 0, 1);
      if (layer.type === 'text' || layer.type === 'token') {
        layer.size = clamp(num(layer.size, 24), 6, 180);
        layer.letter_spacing = clamp(num(layer.letter_spacing, 0), 0, 20);
        layer.line_height = clamp(num(layer.line_height, 1.25), 0.8, 2.2);
      }
      if (layer.type === 'shape') {
        layer.stroke_width = clamp(num(layer.stroke_width, 0), 0, 30);
        layer.radius = clamp(num(layer.radius, 14), 0, 200);
      }
    }
    function ensureUniqueLayerId(base) {
      var id = base, n = 1;
      while (layerById(id)) { n += 1; id = base + '-' + n; }
      return id;
    }
    function nextZ() {
      var cv = ensureCanvas(), max = 0;
      (cv.layers || []).forEach(function (l) { max = Math.max(max, num(l.z, 0)); });
      return max + 1;
    }
    function makeLayer(type) {
      var cv = ensureCanvas();
      var W = num(cv.width, 1123), H = num(cv.height, 794);
      var cfg = state.config || {};
      var accent = safeCol(cfg.accent_color, '#0f5132');
      var ink = safeCol(cfg.ink_color, '#17352b');
      var gold = safeCol(cfg.gold_color, '#b28a3f');
      var base = {
        id: ensureUniqueLayerId('l-' + type + '-' + Math.random().toString(36).slice(2, 7)),
        type: type, name: '', x: Math.round(W * 0.25), y: Math.round(H * 0.42),
        w: Math.round(W * 0.5), h: 60, rotation: 0, opacity: 1, z: nextZ()
      };
      if (type === 'text') return Object.assign(base, {
        text: 'New text', token: '', font: 'serif', size: 26, color: ink, align: 'center',
        bold: false, italic: false, uppercase: false, letter_spacing: 0, line_height: 1.25,
        bg_color: '', hide_if_empty: false
      });
      if (type === 'token') return Object.assign(base, {
        text: '{name}', token: 'name', font: 'display', size: 40, color: accent, align: 'center',
        bold: true, italic: false, uppercase: false, letter_spacing: 0, line_height: 1.15,
        bg_color: '', hide_if_empty: false
      });
      if (type === 'shape') return Object.assign(base, {
        w: Math.round(W * 0.42), h: 6, y: Math.round(H * 0.36), shape: 'line',
        fill: gold, stroke: gold, stroke_width: 2, radius: 14
      });
      if (type === 'image') return Object.assign(base, {
        w: 84, h: 84, x: Math.round(W / 2 - 42), y: Math.round(H * 0.08),
        asset: 'logo', src: '', fit: 'contain', placement: 'free'
      });
      if (type === 'signature') return Object.assign(base, {
        w: 250, h: 118, x: Math.round(W * 0.12), y: Math.round(H - 220), role: 'wakeel',
        signer_name: '', title: 'Wakeel', show_line: true, show_name: true, show_title: true,
        show_date: false, line_color: gold, text_color: ink
      });
      if (type === 'seal') return Object.assign(base, {
        w: 86, h: 86, x: Math.round(W - 146), y: Math.round(H - 160), text: 'NAMETS',
        subtext: 'OFFICIAL SEAL', color: accent, ring_color: gold
      });
      return Object.assign(base, {
        w: 80, h: 80, x: 44, y: Math.round(H - 146), content: '{verify_url}',
        fg: '#10231a', bg: '#ffffff'
      });
    }

    /* ----- branding layers: NAMETS / MSSN crests + watermarks -------------- */
    function brandLayer(kind) {
      var cv = ensureCanvas();
      var layers = (cv.layers || []).slice().sort(function (a, b) { return num(a.z, 0) - num(b.z, 0); });
      for (var i = 0; i < layers.length; i++) {
        var l = layers[i];
        if (!l || l.type !== 'image') continue;
        var placement = String(l.placement || '').toLowerCase();
        var name = String(l.name || '').toLowerCase();
        if (kind === 'logo') {
          if (l.id === 'logo' || name === 'namets crest' ||
              ((l.asset === 'logo' || l.asset === 'mark') && /^(header|lockup)/.test(placement) && !/watermark/.test(placement))) return l;
        } else if (kind === 'mssn') {
          if (placement.indexOf('watermark') === 0) continue;
          if (l.id === 'mssn' || name.indexOf('mssn') === 0 || l.asset === 'mssn') return l;
        } else if (kind === 'watermark') {
          if (l.id === 'watermark' || name.indexOf('watermark') !== -1 || placement.indexOf('watermark') === 0) return l;
        }
      }
      return null;
    }
    function ensureBrandLayer(kind) {
      var found = brandLayer(kind);
      if (found) return found;
      var cv = ensureCanvas();
      var layer = makeLayer('image');
      layer.id = ensureUniqueLayerId(kind === 'watermark' ? 'watermark' : kind);
      layer.name = kind === 'logo' ? 'NAMETS crest' : (kind === 'mssn' ? 'MSSN logo' : 'Background watermark');
      layer.asset = kind === 'watermark' ? 'watermark' : kind;
      layer.placement = 'free';
      layer.fit = 'contain';
      if (kind === 'watermark') {
        layer.opacity = 0.075;
      } else {
        layer.w = kind === 'mssn' ? 56 : 58;
        layer.h = layer.w;
        layer.y = 40;
        layer.x = Math.round((num(cv.width, 1123) - layer.w) / 2);
      }
      cv.layers.push(layer);
      return layer;
    }
    function imageSizeForAsset(asset, cv) {
      var landscape = canvasOrientation(cv) === 'landscape';
      var u = canvasUnit(cv);
      if (asset === 'seal') return (landscape ? 78 : 86) * u;
      if (asset === 'watermark') {
        return clamp(num(state.config && state.config.watermark_size, landscape ? 460 : 420), 160, 720) * u;
      }
      return (landscape ? 58 : 64) * u;
    }
    function layoutLockup(cv) {
      var cfg = state.config || {};
      var logo = brandLayer('logo'), mssn = brandLayer('mssn');
      if (!logo || !mssn) return;
      var W = num(cv.width, 1123), H = num(cv.height, 794);
      var u = canvasUnit(cv);
      var landscape = canvasOrientation(cv) === 'landscape';
      var logoSize = imageSizeForAsset(logo.asset || 'logo', cv);
      var mssnSize = Math.max(20, logoSize - 2 * u);
      var gap = 18 * u;
      var total = logoSize + mssnSize + gap;
      var mode = String(cfg.logo_position || 'top-center');
      var left = mode === 'top-left' ? 48 * u : (mode === 'top-right' ? W - 48 * u - total : (W - total) / 2);
      var y = (landscape ? 40 : 48) * u;
      var mssnFirst = mode === 'top-right';
      if (mssnFirst) {
        mssn.x = left; mssn.y = y + u; mssn.w = mssnSize; mssn.h = mssnSize; mssn.placement = 'lockup-left';
        logo.x = left + mssnSize + gap; logo.y = y; logo.w = logoSize; logo.h = logoSize; logo.placement = 'lockup-right';
      } else {
        logo.x = left; logo.y = y; logo.w = logoSize; logo.h = logoSize; logo.placement = 'lockup-left';
        mssn.x = left + logoSize + gap; mssn.y = y + u; mssn.w = mssnSize; mssn.h = mssnSize; mssn.placement = 'lockup-right';
      }
      logo.opacity = 1; mssn.opacity = 1;
      logo.fit = 'contain'; mssn.fit = 'contain';
      if (!H) return;
    }
    function applyPlacementGeometry(layer, placement) {
      if (!layer || !placement || placement === 'free') {
        if (layer) layer.placement = 'free';
        return;
      }
      var cv = ensureCanvas();
      var W = num(cv.width, 1123), H = num(cv.height, 794);
      var u = canvasUnit(cv);
      var landscape = canvasOrientation(cv) === 'landscape';
      layer.placement = placement;
      layer.fit = 'contain';
      if (placement.indexOf('watermark') === 0) {
        var size = clamp(num(state.config && state.config.watermark_size, landscape ? 460 : 420), 160, 720) * u;
        if (placement === 'watermark-full') {
          size = Math.min(W, H) * 0.92;
          layer.x = (W - size) / 2; layer.y = (H - size) / 2;
        } else if (placement === 'watermark-left') {
          layer.x = 38 * u; layer.y = (H - size) / 2 - 6 * u;
        } else if (placement === 'watermark-right') {
          layer.x = W - 38 * u - size; layer.y = (H - size) / 2 - 6 * u;
        } else if (placement === 'watermark-top') {
          layer.x = (W - size) / 2; layer.y = 26 * u;
        } else {
          layer.x = (W - size) / 2; layer.y = (H - size) / 2;
        }
        layer.w = size; layer.h = size;
        if (num(layer.opacity, 1) >= 0.99) layer.opacity = 0.075;
        return;
      }
      if (placement === 'side-left' || placement === 'side-right') {
        // Side crests sit in the empty margin beside the body lane (x < 134),
        // so they never collide with text, signatures, QR or seal lanes.
        var side = (landscape ? 88 : 90) * u;
        var inset = (landscape ? 46 : 44) * u;
        var sideCy = (landscape ? 481 : 584) * u;
        layer.w = side; layer.h = side;
        layer.x = placement === 'side-left' ? inset : W - inset - side;
        layer.y = sideCy - side / 2;
        if (num(layer.opacity, 1) < 0.99) layer.opacity = 1;
        return;
      }
      if (placement === 'lockup-left' || placement === 'lockup-right') {
        layoutLockup(cv);
        return;
      }
      var hsize = imageSizeForAsset(layer.asset, cv);
      layer.w = hsize; layer.h = hsize;
      layer.y = (landscape ? 40 : 48) * u;
      if (placement === 'header-left') layer.x = 48 * u;
      else if (placement === 'header-right') layer.x = W - 48 * u - hsize;
      else layer.x = (W - hsize) / 2;
      if (num(layer.opacity, 1) < 0.99) layer.opacity = 1;
    }
    function ensureTypeLayer(type) {
      var cv = ensureCanvas();
      var found = (cv.layers || []).filter(function (l) { return l && l.type === type; })[0];
      if (found) return found;
      var layer = makeLayer(type);
      layer.id = ensureUniqueLayerId(type);
      layer.opacity = 1;
      cv.layers.push(layer);
      return layer;
    }
    function applyBranding(key) {
      var cfg = state.config || {};
      var cv = ensureCanvas();
      var logo = brandLayer('logo'), mssn = brandLayer('mssn'), wm = brandLayer('watermark');
      var logoMode = String(cfg.logo_position || 'top-center');
      var mssnMode = String(cfg.mssn_logo || 'none');
      var wmMode = String(cfg.watermark_position || 'none');
      if (logoMode === 'watermark') {
        if (wmMode === 'none') { wmMode = 'center'; cfg.watermark_position = 'center'; }
        if (cfg.watermark_asset === 'logo') cfg.watermark_asset = 'watermark';
      }
      var showLogo = cfg.show_logo !== false && logoMode !== 'watermark';
      if (showLogo) {
        logo = logo || ensureBrandLayer('logo');
        logo.opacity = 1;
        applyPlacementGeometry(logo, logoMode === 'top-left' ? 'header-left' : (logoMode === 'top-right' ? 'header-right' : 'header-center'));
      } else if (logo) {
        logo.opacity = 0;
      }
      if (mssnMode === 'none') {
        if (mssn) mssn.opacity = 0;
      } else {
        mssn = mssn || ensureBrandLayer('mssn');
        mssn.opacity = 1;
        if (mssnMode === 'beside') {
          if (showLogo) layoutLockup(cv);
          else applyPlacementGeometry(mssn, 'header-center');
        } else if (mssnMode === 'top-right') {
          applyPlacementGeometry(mssn, (showLogo && logoMode === 'top-right') ? 'header-left' : 'header-right');
        } else {
          applyPlacementGeometry(mssn, mssnMode);
        }
      }
      if (wmMode === 'none') {
        if (wm) wm.opacity = 0;
      } else {
        wm = wm || ensureBrandLayer('watermark');
        if (cfg.watermark_asset) wm.asset = String(cfg.watermark_asset);
        wm.opacity = 0.075;
        applyPlacementGeometry(wm, 'watermark-' + (wmMode === 'top-center' ? 'top' : wmMode));
      }
      if (key === 'show_seal' || key === 'seal') {
        var seal = ensureTypeLayer('seal');
        seal.opacity = cfg.show_seal === false ? 0 : 1;
      }
      if (key === 'show_qr' || key === 'qr') {
        var qr = ensureTypeLayer('qr');
        qr.opacity = cfg.show_qr === false ? 0 : 1;
      }
    }

    /* ----- small form builders ------------------------------------------- */
    function fld(label, control, span) {
      return '<div class="xw-field xcs-pf' + (span ? ' span-2' : '') + '"><label>' + esc(label) + '</label>' + control + '</div>';
    }
    function pText(attr, label, value, opts) {
      opts = opts || {};
      return fld(label, '<input class="xw-input sm" type="text" ' + attr + ' value="' + esc(value == null ? '' : value) +
        '"' + (opts.max ? ' maxlength="' + opts.max + '"' : '') + (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') + '>', opts.span);
    }
    function pArea(attr, label, value, opts) {
      opts = opts || {};
      return fld(label, '<textarea class="xw-textarea xcs-ta" rows="' + (opts.rows || 3) + '" ' + attr +
        (opts.max ? ' maxlength="' + opts.max + '"' : '') + (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') + '>' +
        esc(value == null ? '' : value) + '</textarea>', opts.span);
    }
    function pNum(attr, label, value, opts) {
      opts = opts || {};
      return fld(label, '<input class="xw-input sm" type="number" ' + attr + ' data-num="1" value="' + num(value, 0) + '"' +
        (opts.min != null ? ' min="' + opts.min + '"' : '') + (opts.max != null ? ' max="' + opts.max + '"' : '') +
        (opts.step != null ? ' step="' + opts.step + '"' : '') + '>', opts.span);
    }
    function pSelect(attr, label, options, value, opts) {
      opts = opts || {};
      var html = '<select class="xw-select sm" ' + attr + '>' + options.map(function (o) {
        var v = Array.isArray(o) ? o[0] : o.value, l = Array.isArray(o) ? o[1] : o.label;
        return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('') + '</select>';
      return fld(label, html, opts.span);
    }
    function pToggle(attr, label, checked) {
      return '<label class="xw-check xcs-check"><input type="checkbox" ' + attr + (checked ? ' checked' : '') + '> ' + esc(label) + '</label>';
    }
    function pColor(attr, label, value, opts) {
      opts = opts || {};
      var key = opts.key || '';
      var v = safeCol(value, '');
      var sw = v || (opts.swatchFallback || '#ffffff');
      return '<div class="xw-field xcs-pf' + (opts.span ? ' span-2' : '') + '"><label>' + esc(label) + '</label><div class="xcs-color">' +
        '<input type="color" ' + attr + '-color="' + esc(key) + '" value="' + sw + '" aria-label="' + esc(label) + ' picker">' +
        '<input class="xw-input sm" type="text" ' + attr + '="' + esc(key) + '" data-hex="' + (opts.allowBlank ? 'optional' : 'required') +
        '" value="' + esc(v) + '" placeholder="' + (opts.allowBlank ? 'None' : '#000000') + '" maxlength="7" spellcheck="false">' +
        (opts.allowBlank ? '<button type="button" class="xcs-clear" ' + attr + '-clear="' + esc(key) + '" title="Clear colour" aria-label="Clear colour">' +
          icon('fa-xmark') + '</button>' : '') +
        '</div></div>';
    }
    function canvasColorAttrs(key) { return 'data-cfg'; }
    /* ----- canvas editor: markup + painting ------------------------------ */
    function renderCanvasSection() {
      if (!state.config) loadDesign((state.boot && state.boot.designs || [])[0] || { config: state.boot && state.boot.design });
      body.innerHTML =
        '<div class="xcs-shell" data-cs-shell>' +
          '<div class="xcs-bar">' +
            '<div class="xcs-bar-main">' +
              '<button type="button" class="xcs-back" data-cs-library title="Back to design library" aria-label="Back to design library">' + icon('fa-arrow-left') + '</button>' +
              '<span class="xcs-ico">' + icon('fa-pen-ruler') + '</span>' +
              '<div class="xcs-bar-txt">' +
                '<input class="xcs-name-input" data-cs-name maxlength="120" aria-label="Design name" value="' + esc(state.designName) + '">' +
                '<span class="xcs-bar-sub"><span class="xw-badge gold" data-cs-origin></span><span class="xcs-dirty" data-cs-dirty></span>' +
                '<span class="xcs-default-chip" data-cs-default-chip></span></span>' +
              '</div>' +
            '</div>' +
            '<div class="xcs-bar-actions">' +
              '<button type="button" class="xw-btn ghost small icon" data-cs-undo title="Undo" aria-label="Undo">' + icon('fa-rotate-left') + '</button>' +
              '<button type="button" class="xw-btn ghost small icon" data-cs-redo title="Redo" aria-label="Redo">' + icon('fa-rotate-right') + '</button>' +
              '<span class="xcs-bar-sep" aria-hidden="true"></span>' +
              '<span data-cs-bar-actions></span>' +
            '</div>' +
          '</div>' +
          (canEdit() ? '' : '<div class="xw-alert warn xcs-readonly">' + icon('fa-lock') + '<span>View only — your account can preview and export designs, but not edit or save them.</span></div>') +
          '<div class="xcs-body">' +
            '<aside class="xcs-side xcs-layers-pane">' +
              '<div class="xcs-pane-head"><strong>' + icon('fa-layer-group') + ' Layers</strong><span class="xw-muted xw-small" data-cs-layer-count></span></div>' +
              (canEdit() ? '<div class="xcs-import">' +
                '<input type="file" accept="image/png,image/jpeg,image/webp" data-cs-upload-any hidden>' +
                '<button type="button" class="xcs-upload-card" data-cs-import-image>' + icon('fa-file-arrow-up') +
                '<span>Import image<small>PNG, JPG or WebP · adds as a new layer</small></span></button>' +
                '</div>' +
                '<div class="xcs-add-grid">' + Object.keys(LAYER_META).map(function (type) {
                var m = LAYER_META[type];
                return '<button type="button" class="xcs-add-btn" data-cs-add="' + type + '" title="Add ' + esc(m.label) + '">' +
                  icon(m.icon) + '<span>' + esc(m.label) + '</span></button>';
              }).join('') + '</div>' : '') +
              '<div class="xcs-layer-list" data-cs-layers></div>' +
              '<p class="xw-muted xcs-side-empty">' + icon('fa-arrows-up-down') + ' Front layers are at the top. Drag layers or use the arrows to change order.</p>' +
            '</aside>' +
            '<div class="xcs-stage-pane">' +
              '<div class="xcs-stage-tools">' +
                '<span class="xw-muted xcs-hint">' + icon('fa-up-down-left-right') + ' Drag to move · 8 handles resize · top handle rotates · double-click text to edit</span>' +
                '<div class="xcs-zoom">' +
                  '<button type="button" data-cs-zoom="-1" aria-label="Zoom out">−</button>' +
                  '<span data-cs-zoom-label>100%</span>' +
                  '<button type="button" data-cs-zoom="1" aria-label="Zoom in">+</button>' +
                  '<button type="button" class="xcs-zoom-fit" data-cs-zoom="fit">Fit</button>' +
                '</div>' +
              '</div>' +
              '<div class="xcs-stage-scroll" data-cs-scroll>' +
                '<div class="xcs-stage-holder" data-cs-stage-holder><div class="xcs-stage" data-cs-stage></div></div>' +
              '</div>' +
            '</div>' +
            '<aside class="xcs-side xcs-props-pane"><div data-cs-props></div></aside>' +
          '</div>' +
        '</div>';
      attachCanvasEvents();
      syncEditingMode(true);
      paintStage(); paintLayers(); paintProps(); paintCanvasBar();
      requestAnimationFrame(function () { autoFitZoom(); });
    }

    function syncEditingMode(editing) {
      try {
        root.classList.toggle('xcs-editing', !!editing);
        document.body.classList.toggle('xcs-canvas-focus', !!editing);
      } catch (e) {}
    }

    function barActionsHtml() {
      if (!state.boot || state.section !== 'canvas') return '';
      var html = '';
      if (canEdit()) {
        var customExisting = state.designId != null && !state.isDefault;
        html += '<button type="button" class="xw-btn small" data-head-action="save" title="' +
          (customExisting ? 'Update this custom design' : 'Save your canvas as a new named design') + '">' +
          icon('fa-floppy-disk') + ' ' + (customExisting ? 'Save changes' : (state.isDefault ? 'Save as new…' : 'Save design')) + '</button>';
        if (customExisting) {
          html += '<button type="button" class="xw-btn ghost small" data-head-action="save-as">' + icon('fa-copy') + ' Save as new…</button>';
        }
        if (state.canSetDefault && state.designId != null && !state.isSiteDefault) {
          html += '<button type="button" class="xw-btn ghost small" data-head-action="set-default" title="Save this template as the studio default">' +
            icon('fa-thumbtack') + ' Set as default</button>';
        }
      }
      html += '<button type="button" class="xw-btn ghost small" data-head-action="preview-pdf">' + icon('fa-file-pdf') + ' Preview PDF</button>';
      html += '<button type="button" class="xw-btn ghost small" data-head-action="export-png">' + icon('fa-image') + ' Export PNG</button>';
      return html;
    }

    function paintCanvasBar() {
      var origin = q('[data-cs-origin]', body);
      if (origin) {
        if (state.designId == null) { origin.textContent = 'New design'; origin.className = 'xw-badge blue'; }
        else if (state.isSiteDefault) { origin.textContent = 'Site default · editable'; origin.className = 'xw-badge gold'; }
        else if (state.isDefault) { origin.textContent = 'Built-in preset · read-only'; origin.className = 'xw-badge gold'; }
        else { origin.textContent = 'Custom design'; origin.className = 'xw-badge green'; }
      }
      var chip = q('[data-cs-default-chip]', body);
      if (chip) {
        chip.textContent = (state.defaultIsSaved ? 'Saved default · ' : 'Default · ') +
          (state.defaultDesignName || 'Classic Emerald');
        chip.title = state.defaultIsSaved
          ? 'Super admin default — “Reset to default” restores this saved template.'
          : 'Built-in default — a super admin can save any template as the studio default.';
      }
      var nameInput = q('[data-cs-name]', body);
      if (nameInput && document.activeElement !== nameInput) nameInput.value = state.designName;
      var descInput = q('[data-cs-desc]', body);
      if (descInput && document.activeElement !== descInput) descInput.value = state.designDescription;
      var count = q('[data-cs-layer-count]', body);
      if (count) { var n = (ensureCanvas().layers || []).length; count.textContent = n + (n === 1 ? ' layer' : ' layers'); }
      var bar = q('.xcs-bar', body);
      if (bar) bar.classList.toggle('is-readonly', !canEdit());
      paintUndoButtons();
      var barActs = q('[data-cs-bar-actions]', body);
      if (barActs) barActs.innerHTML = barActionsHtml();
      var d = q('[data-cs-dirty]', body);
      if (d) {
        if (state.designId == null) { d.textContent = 'New · not saved yet'; d.className = 'xcs-dirty is-warn'; }
        else if (!canEdit()) { d.textContent = 'View only'; d.className = 'xcs-dirty'; }
        else if (isDirty()) { d.textContent = 'Unsaved changes'; d.className = 'xcs-dirty is-warn'; }
        else { d.textContent = 'All changes saved'; d.className = 'xcs-dirty'; }
      }
      paintChrome();
    }

    function paintZoomLabel() {
      var lbl = q('[data-cs-zoom-label]', body);
      if (lbl) lbl.textContent = Math.round(state.zoom * 100) + '%';
      if (state.boot && modeLabel && state.section === 'canvas') paintChrome();
    }

    function paintStage() {
      var wrap = q('[data-cs-stage-holder]', body);
      var stage = q('[data-cs-stage]', body);
      if (!wrap || !stage) return;
      var cv = ensureCanvas();
      var W = num(cv.width, 1123), H = num(cv.height, 794);
      wrap.style.width = Math.round(W * state.zoom) + 'px';
      wrap.style.height = Math.round(H * state.zoom) + 'px';
      stage.style.width = W + 'px';
      stage.style.height = H + 'px';
      stage.style.transform = 'scale(' + state.zoom + ')';
      var bg = safeCol(cv.background_color, '') || safeCol(state.config.paper_color, '#fbf7ec');
      stage.style.background = bg;
      var layers = sortedLayers(cv).filter(layerPrintable);
      var selected = state.selectedLayerId;
      var html = cv.show_border !== false ? borderHtml() : '';
      html += layers.map(function (layer) {
        var sel = layer.id === selected;
        return '<div class="xcs-layer xcs-t-' + esc(layer.type) + (sel ? ' is-selected' : '') + '" data-cs-layer="' + esc(layer.id) + '" style="' + layerPosStyle(layer) + '">' +
          layerInnerHtml(layer) + (sel && canEdit() ? handlesHtml(layer) : '') + '</div>';
      }).join('');
      if (!layers.length) html += '<div class="xcs-stage-empty">' + icon('fa-layer-group') + '<strong>Blank canvas</strong><span>Add text, shapes, images or merge fields from the Layers panel.</span></div>';
      stage.innerHTML = html;
      paintZoomLabel();
    }

    function paintLayers() {
      var host = q('[data-cs-layers]', body);
      if (!host) return;
      var cv = ensureCanvas();
      var layers = (cv.layers || []).slice().sort(function (a, b) {
        return (num(b.z, 0) - num(a.z, 0)) || ((cv.layers.indexOf(a)) - (cv.layers.indexOf(b)));
      });
      if (!layers.length) {
        host.innerHTML = '<p class="xcs-side-empty">No layers yet. Add a layer above to start composing your certificate.</p>';
        return;
      }
      host.innerHTML = layers.map(function (layer, idx) {
        var meta = LAYER_META[layer.type] || { label: layer.type, icon: 'fa-square' };
        var label = layer.name || (layer.type === 'token' || layer.type === 'text' ? (effectiveLayerText(layer) || meta.label) : meta.label);
        var isFront = idx === 0, isBack = idx === layers.length - 1;
        return '<div class="xcs-lyr' + (layer.id === state.selectedLayerId ? ' is-active' : '') + '" data-cs-pick="' + esc(layer.id) + '" data-cs-drag-id="' + esc(layer.id) + '"' +
          (canEdit() ? ' draggable="true"' : '') + ' role="button" tabindex="0">' +
          '<span class="xcs-lyr-grip" title="Drag to reorder">' + icon('fa-grip-vertical') + '</span>' +
          '<span class="xcs-lyr-ico">' + icon(meta.icon) + '</span>' +
          '<span class="xcs-lyr-txt"><strong>' + esc(String(label).slice(0, 34)) + '</strong><small>' + esc(meta.label) + '</small></span>' +
          (canEdit() ? '<span class="xcs-lyr-acts">' +
            '<button type="button" class="xcs-lyr-act" data-cs-z="forward" data-cs-z-id="' + esc(layer.id) + '" title="Bring forward" aria-label="Bring forward"' + (isFront ? ' disabled' : '') + '>' + icon('fa-chevron-up') + '</button>' +
            '<button type="button" class="xcs-lyr-act" data-cs-z="backward" data-cs-z-id="' + esc(layer.id) + '" title="Send backward" aria-label="Send backward"' + (isBack ? ' disabled' : '') + '>' + icon('fa-chevron-down') + '</button>' +
            '<button type="button" class="xcs-lyr-act" data-cs-dup="' + esc(layer.id) + '" title="Duplicate layer" aria-label="Duplicate layer">' + icon('fa-clone') + '</button>' +
            '<button type="button" class="xcs-lyr-act danger" data-cs-laydel="' + esc(layer.id) + '" title="Delete layer" aria-label="Delete layer">' + icon('fa-trash') + '</button>' +
            '</span>' : '') +
          '</div>';
      }).join('');
    }

    function paletteActive(p) {
      var cfg = state.config || {};
      return safeCol(cfg.accent_color, '') === p.accent && safeCol(cfg.gold_color, '') === p.gold &&
        safeCol(cfg.paper_color, '') === p.paper && safeCol(cfg.ink_color, '') === p.ink;
    }
    function applyPalette(index) {
      if (!canEdit()) return;
      var p = PALETTES[index];
      if (!p) return;
      var cfg = state.config || {}, cv = ensureCanvas();
      pushHistory();
      var map = {};
      function addMap(from, to) { var f = safeCol(from, ''); if (f && f !== to) map[f] = to; }
      addMap(cfg.accent_color, p.accent); addMap(cfg.gold_color, p.gold);
      addMap(cfg.ink_color, p.ink); addMap(cfg.muted_color, p.muted);
      addMap(cfg.paper_color, p.paper); addMap(cv.background_color, p.paper);
      ['#0f5132', '#12294a', '#6b4f1d', '#101a2e', '#4b6b58', '#6b1f2a', '#1d4e89', '#8a3b52', '#8a4b12', '#2b2d6e', '#0b2b21', '#2b6a9a'].forEach(function (a) {
        if (a === p.accent) return;
        if (safeCol(cfg.accent_color, '') === a) map[a] = p.accent;
      });
      ['#b28a3f', '#d4af5a', '#c9a227', '#c7a44a', '#c49a6c', '#c08a2e', '#a98d55'].forEach(function (g) {
        if (g === p.gold) return;
        if (safeCol(cfg.gold_color, '') === g) map[g] = p.gold;
      });
      ['#17352b', '#1a2b45', '#3a2d17', '#f4ecd8', '#2b3a32', '#3a1b20', '#142b47', '#472733', '#402810', '#1c1d47', '#f3ead2', '#17334d'].forEach(function (c) {
        if (c === p.ink) return;
        if (safeCol(cfg.ink_color, '') === c) map[c] = p.ink;
      });
      function remap(hex) { var h = safeCol(hex, ''); return h && map[h] ? map[h] : hex; }
      cfg.accent_color = p.accent; cfg.gold_color = p.gold; cfg.ink_color = p.ink;
      cfg.muted_color = p.muted; cfg.paper_color = p.paper; cfg.border_style = p.border;
      cv.background_color = p.paper;
      (cv.layers || []).forEach(function (layer) {
        ['color', 'bg_color', 'fill', 'stroke', 'line_color', 'text_color', 'ring_color'].forEach(function (key) {
          if (layer[key] && safeCol(layer[key], '')) layer[key] = remap(layer[key]);
        });
      });
      markDirty();
      paintStage(); paintLayers(); paintProps();
    }
    function translationFieldsHtml() {
      var lang = currentLanguage();
      if (lang === 'en') {
        return '<p class="xw-muted xcs-fine"><i class="fas fa-language"></i> English is the base language. Pick another language above to add translated wording and switch Arabic canvas text to right-to-left Amiri.</p>';
      }
      var opts = languageOptions();
      var langLabel = (opts.filter(function (o) { return o[0] === lang; })[0] || [lang, lang])[1];
      var rows = TRANSLATION_FIELDS.map(function (pair) {
        var field = pair[0];
        var exp = explicitTranslation(field);
        var eff = localizedFieldValue(field) || '';
        return '<div class="xcs-trans-row"><label>' + esc(pair[1]) + '</label>' +
          '<input class="xw-input sm" type="text" data-cfg-trans="' + esc(field) + '" data-cfg-trans-lang="' + esc(lang) + '" value="' + esc(exp) +
          '" placeholder="' + esc(eff || 'Built-in translation') + '" maxlength="' + (field === 'body_template' || field === 'award_label' ? 700 : 200) + '" autocomplete="off"></div>';
      }).join('');
      return '<p class="xw-muted xcs-fine"><i class="fas fa-language"></i> Wording for <strong>' + esc(langLabel) +
        '</strong>. Leave a field blank to keep the built-in translation; typing overrides just that line.</p><div class="xcs-trans-list">' + rows + '</div>';
    }
    function designPropsHtml() {
      var cfg = state.config, cv = ensureCanvas();
      var dis = canEdit() ? '' : ' disabled';
      var lang = currentLanguage();
      var palettesHtml = PALETTES.map(function (p, i) {
        return '<button type="button" class="xcs-palette-btn' + (paletteActive(p) ? ' is-active' : '') + '" data-cs-palette="' + i +
          '" title="Apply the ' + esc(p.name) + ' palette"><span class="xcs-palette-swatches"><i style="background:' + p.accent +
          '"></i><i style="background:' + p.gold + '"></i><i style="background:' + p.paper + '"></i></span><span>' + esc(p.name) + '</span></button>';
      }).join('');
      var sealStyleBtns = SEAL_STYLE_OPTIONS.map(function (o) {
        var st = o[0];
        return '<button type="button" class="xcs-seal-style' + ((cfg.seal_style || 'classic') === st ? ' is-active' : '') + '" data-cs-seal-style="' + st +
          '" title="' + esc(o[1]) + '">' + icon(st === 'classic' ? 'fa-circle-dot' : (st === 'rosette' ? 'fa-sun' : 'fa-leaf')) +
          '<span>' + esc(o[1].split(' · ')[0]) + '</span></button>';
      }).join('');
      var addBtns = Object.keys(LAYER_META).map(function (type) {
        var m = LAYER_META[type];
        return '<button type="button" class="xcs-add-btn" data-cs-add="' + type + '" title="Add ' + esc(m.label) + '">' +
          icon(m.icon) + '<span>' + esc(m.label) + '</span></button>';
      }).join('');
      return '<div class="xcs-props-head"><div><span class="xw-eyebrow">Design &amp; canvas</span><h3>Studio settings</h3></div></div>' +
        '<p class="xcs-props-lead">Select a layer on the canvas to edit it, or adjust components, background, palette, fonts and language here.</p>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-shapes') + ' Components</h4>' +
        (canEdit() ? '<span class="xcs-subhead">Add a component</span><div class="xcs-add-grid">' + addBtns + '</div>' : '') +
        '<div class="xcs-prop-checks">' + pToggle('data-cfg="show_logo"', 'NAMETS crest', cfg.show_logo !== false) +
          pToggle('data-cfg="show_seal"', 'Official seal', cfg.show_seal !== false) +
          pToggle('data-cfg="show_qr"', 'Verification QR', cfg.show_qr !== false) + '</div>' +
        '<div class="xcs-prop-grid">' +
          pSelect('data-cfg="logo_position"', 'NAMETS crest', LOGO_POSITION_OPTIONS, cfg.logo_position || 'top-center') +
          pSelect('data-cfg="mssn_logo"', 'MSSN crest', MSSN_POSITION_OPTIONS, cfg.mssn_logo || 'none') +
        '</div>' +
        '<details class="xcs-details"><summary>' + icon('fa-droplet') + ' Watermark</summary>' +
        '<div class="xcs-prop-grid">' +
          pSelect('data-cfg="watermark_position"', 'Watermark side', WATERMARK_POSITION_OPTIONS, cfg.watermark_position || 'none') +
          pSelect('data-cfg="watermark_asset"', 'Watermark artwork', WATERMARK_ASSET_OPTIONS, cfg.watermark_asset || 'logo') +
          pNum('data-cfg="watermark_size" data-cfg-num="1"', 'Watermark size (px)', cfg.watermark_size || 420, { min: 160, max: 720, step: 10, span: true }) +
        '</div></details>' +
        '<p class="xw-muted xcs-fine"><i class="fas fa-hand-pointer"></i> Crests and watermarks are ordinary image layers: these presets move them into place, then you can drag, resize or replace them on the canvas.</p>' +
        '</div>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-fill-drip') + ' Background</h4>' +
        '<div class="xcs-prop-grid">' +
          pSelect('data-cfg="border_style"', 'Border style', BORDER_STYLES, cfg.border_style || 'ornate') +
        '</div>' +
        '<div class="xcs-prop-checks">' + pToggle('data-cfg="show_border"', 'Show decorative border', cv.show_border !== false) + '</div>' +
        '<div class="xcs-prop-grid">' +
          pColor('data-cfg', 'Canvas background', cv.background_color, { key: 'background_color', allowBlank: true, swatchFallback: '#fbf7ec' }) +
          pColor('data-cfg', 'Paper colour', cfg.paper_color, { key: 'paper_color', swatchFallback: '#fbf7ec' }) +
        '</div>' +
        '<span class="xcs-subhead">Gold-accent palettes</span>' +
        '<div class="xcs-palettes">' + palettesHtml + '</div>' +
        '<div class="xcs-prop-grid">' +
          pColor('data-cfg', 'Accent', cfg.accent_color, { key: 'accent_color', swatchFallback: '#0f5132' }) +
          pColor('data-cfg', 'Gold', cfg.gold_color, { key: 'gold_color', swatchFallback: '#b28a3f' }) +
          pColor('data-cfg', 'Ink', cfg.ink_color, { key: 'ink_color', swatchFallback: '#17352b' }) +
          pColor('data-cfg', 'Muted ink', cfg.muted_color, { key: 'muted_color', swatchFallback: '#5d6d65' }) +
        '</div></div>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-font') + ' Typography &amp; seal</h4>' +
        '<div class="xcs-prop-grid">' +
          pSelect('data-cfg="title_font"', 'Title font', FONT_OPTIONS, cfg.title_font || 'display') +
          pSelect('data-cfg="body_font"', 'Body font', FONT_OPTIONS, cfg.body_font || 'serif') +
        '</div>' +
        '<p class="xw-muted xcs-fine">Changing title or body font restyles the matching title, name and body layers on this canvas. Every layer can also pick its own font from Layer properties.</p>' +
        '<span class="xcs-subhead">Official seal style</span>' +
        '<div class="xcs-seal-styles">' + sealStyleBtns + '</div>' +
        '<p class="xw-muted xcs-fine"><i class="fas fa-stamp"></i> The round seal is the official NAMETS stamp, not a watermark. Pick its ring style here, then select the seal on the canvas to edit its lettering.</p>' +
        '</div>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-language') + ' Language &amp; wording</h4>' +
        '<div class="xcs-prop-grid">' + pSelect('data-cfg="language"', 'Certificate language', languageOptions(), lang) + '</div>' +
        translationFieldsHtml() +
        '<details class="xcs-details"><summary>' + icon('fa-bookmark') + ' Base (English) wording &amp; Study Hub layout</summary>' +
        '<p class="xw-muted xcs-details-note">Stored base wording. When another language is active the translation fields above take priority; these values are used for English and as fallback.</p>' +
        '<div class="xcs-prop-grid">' +
          pText('data-cfg="title" data-cfg-limit="200"', 'Certificate title', cfg.title, { span: true, max: 200 }) +
          pText('data-cfg="subtitle" data-cfg-limit="200"', 'Subtitle', cfg.subtitle, { span: true, max: 200 }) +
          pText('data-cfg="footer_text" data-cfg-limit="200"', 'Footer text', cfg.footer_text, { span: true, max: 200 }) +
          pText('data-cfg="wakeel_title" data-cfg-limit="120"', 'Wakeel title', cfg.wakeel_title, { max: 120 }) +
          pText('data-cfg="secretary_general_title" data-cfg-limit="120"', 'Secretary General title', cfg.secretary_general_title, { max: 120 }) +
        '</div></details></div>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-crop-simple') + ' Page &amp; details</h4>' +
        '<div class="xcs-prop-grid">' +
          pSelect('data-cfg="orientation"', 'Orientation', [['landscape', 'Landscape (1123 × 794)'], ['portrait', 'Portrait (794 × 1123)']], cfg.orientation || 'landscape') +
          pNum('data-cfg="width" data-cfg-num="1"', 'Width (px)', cv.width, { min: 300, max: 4000 }) +
          pNum('data-cfg="height" data-cfg-num="1"', 'Height (px)', cv.height, { min: 300, max: 4000 }) +
        '</div>' +
        fld('Description', '<textarea class="xw-textarea xcs-ta" rows="2" data-cs-desc maxlength="240" placeholder="What is this design for?"' + dis + '>' + esc(state.designDescription || '') + '</textarea>', true) +
        '<p class="xw-muted xcs-fine"><i class="fas fa-hashtag"></i> Certificate numbers are never printed on the canvas — they stay in the database, verification and details views.</p>' +
        '</div>' +
        '<div class="xcs-props-quick">' +
        '<button type="button" class="xw-btn ghost small" data-head-action="preview-pdf">' + icon('fa-file-pdf') + ' Preview PDF</button>' +
        '<button type="button" class="xw-btn ghost small" data-head-action="export-png">' + icon('fa-image') + ' Export PNG</button>' +
        '</div>';
    }

    function layerTypeFields(layer) {
      var t = layer.type;
      if (t === 'text' || t === 'token') {
        var html = '';
        if (t === 'token') {
          html += pSelect('data-prop="token"', 'Merge token', TOKEN_OPTIONS, layer.token || 'name', { span: true }) +
            pArea('data-prop="text"', 'Token text (combine tokens with words)', effectiveLayerText(layer) || ('{' + (layer.token || 'name') + '}'), { rows: 2, max: 700, span: true }) +
            '<p class="xw-muted xcs-fine"><i class="fas fa-wand-magic-sparkles"></i> Example with sample profile: <strong>' + esc(previewLayerText(layer)) + '</strong></p>';
        } else {
          html += pArea('data-prop="text"', 'Text', effectiveLayerText(layer), { rows: 3, max: 700, span: true });
          if (currentLanguage() !== 'en') {
            html += '<p class="xw-muted xcs-fine"><i class="fas fa-language"></i> Editing this line updates the ' +
              esc((languageOptions().filter(function (o) { return o[0] === currentLanguage(); })[0] || [currentLanguage(), currentLanguage()])[1]) +
              ' translation on the canvas. The base English wording is unchanged.</p>';
          }
        }
        html += '<div class="xcs-prop-grid">' +
          pSelect('data-prop="font"', 'Font', FONT_OPTIONS, layer.font || 'serif') +
          pSelect('data-prop="align"', 'Alignment', [['left', 'Left'], ['center', 'Center'], ['right', 'Right']], layer.align || 'center') +
          pNum('data-prop="size" data-num="1"', 'Font size (px)', layer.size, { min: 6, max: 180 }) +
          pNum('data-prop="line_height" data-num="1" data-step="0.05"', 'Line height', layer.line_height, { min: 0.8, max: 2.2, step: 0.05 }) +
          pNum('data-prop="letter_spacing" data-num="1" data-step="0.1"', 'Letter spacing', layer.letter_spacing, { min: 0, max: 20, step: 0.1 }) +
          '</div>' +
          pColor('data-prop', 'Text colour', layer.color, { key: 'color', swatchFallback: '#17352b' }) +
          pColor('data-prop', 'Background strip', layer.bg_color, { key: 'bg_color', allowBlank: true }) +
          '<div class="xcs-prop-checks">' + pToggle('data-prop="bold"', 'Bold', layer.bold) + pToggle('data-prop="italic"', 'Italic', layer.italic) +
          pToggle('data-prop="uppercase"', 'Uppercase', layer.uppercase) + pToggle('data-prop="hide_if_empty"', 'Hide if empty', layer.hide_if_empty) + '</div>';
        return html;
      }
      if (t === 'shape') {
        return '<div class="xcs-prop-grid">' +
          pSelect('data-prop="shape"', 'Shape', [['rect', 'Rectangle'], ['round', 'Rounded rectangle'], ['ellipse', 'Ellipse'], ['line', 'Line'], ['diamond', 'Diamond']], layer.shape || 'rect', { span: true }) +
          '</div>' +
          pColor('data-prop', 'Fill', layer.fill, { key: 'fill', allowBlank: true }) +
          pColor('data-prop', 'Stroke', layer.stroke, { key: 'stroke', allowBlank: true }) +
          '<div class="xcs-prop-grid">' +
          pNum('data-prop="stroke_width" data-num="1"', 'Stroke width', layer.stroke_width, { min: 0, max: 30, step: 0.5 }) +
          pNum('data-prop="radius" data-num="1"', 'Corner radius', layer.radius, { min: 0, max: 200 }) +
          '</div>';
      }
      if (t === 'image') {
        return '<div class="xcs-prop-grid">' +
          pSelect('data-prop="asset"', 'Built-in artwork', IMAGE_ASSET_OPTIONS, layer.asset || '', { span: true }) +
          pSelect('data-prop="placement"', 'Placement preset', IMAGE_PLACEMENT_OPTIONS, layer.placement || 'free', { span: true }) +
          pSelect('data-prop="fit"', 'Fit', [['contain', 'Contain'], ['cover', 'Cover'], ['fill', 'Stretch']], layer.fit || 'contain', { span: true }) +
          '</div>' +
          '<p class="xw-muted xcs-fine"><i class="fas fa-hand-pointer"></i> Drag the crest anywhere to fine-tune it. Choosing a header, lockup, side or watermark preset repositions it for you; dragging switches the preset to free.</p>' +
          '<div class="xw-field xcs-pf"><label>Upload image (PNG, JPG or WebP under 1.5 MB)</label>' +
          '<div class="xcs-upload-row"><input type="file" accept="image/png,image/jpeg,image/webp" data-cs-upload>' +
          (layer.src ? '<button type="button" class="xw-btn ghost small" data-cs-imgclear>' + icon('fa-xmark') + ' Remove upload</button>' : '') + '</div>' +
          (layer.src ? '<div class="xcs-img-preview"><img src="' + esc(layer.src) + '" alt="Uploaded preview"></div>' : '') +
          '<p class="xw-muted xcs-fine">Uploads replace the built-in artwork; choose “Uploaded image” to clear the preset. All crest assets are transparent PNGs, so no white box is printed.</p></div>';
      }
      if (t === 'signature') {
        var sig = signatoryFor(layer.role || 'wakeel');
        return '<div class="xcs-prop-grid">' +
          pSelect('data-prop="role"', 'Signatory role', ROLE_OPTIONS, layer.role || 'wakeel', { span: true }) +
          pText('data-prop="title"', 'Title under name', layer.title, { span: true, max: 120 }) +
          pText('data-prop="signer_name"', 'Name override (optional)', layer.signer_name, { span: true, max: 120, placeholder: sig.name || 'Uses current office holder' }) +
          '</div>' +
          '<p class="xw-muted xcs-fine"><i class="fas fa-signature"></i> Current holder: <strong>' + esc(sig.name || 'Not assigned yet') + '</strong>' +
          (sig.has_signature ? ' · signature on file' : ' · signature pending') + '</p>' +
          '<div class="xcs-prop-checks">' + pToggle('data-prop="show_line"', 'Signature line', layer.show_line !== false) +
          pToggle('data-prop="show_name"', 'Show name', layer.show_name !== false) +
          pToggle('data-prop="show_title"', 'Show title', layer.show_title !== false) +
          pToggle('data-prop="show_date"', 'Show signing date', layer.show_date) + '</div>' +
          '<div class="xcs-prop-grid">' +
          pColor('data-prop', 'Line colour', layer.line_color, { key: 'line_color', swatchFallback: '#b28a3f' }) +
          pColor('data-prop', 'Text colour', layer.text_color, { key: 'text_color', swatchFallback: '#17352b' }) +
          '</div>';
      }
      if (t === 'seal') {
        var sealStyle = ['classic', 'rosette', 'laurel'].indexOf(layer.style) !== -1 ? layer.style : (state.config.seal_style || 'classic');
        return '<p class="xw-muted xcs-fine"><i class="fas fa-stamp"></i> This is the official round NAMETS seal — the gold ring reads the top text and “VERIFIED” sits at its centre. It is not a watermark; hide it from Components in Studio settings.</p>' +
          '<div class="xcs-prop-grid">' +
          pSelect('data-prop="style"', 'Seal style', SEAL_STYLE_OPTIONS, sealStyle, { span: true }) +
          pText('data-prop="text"', 'Top ring text', layer.text, { span: true, max: 48 }) +
          pText('data-prop="subtext"', 'Bottom ring text', layer.subtext, { span: true, max: 60 }) +
          '</div>' +
          '<div class="xcs-prop-grid">' +
          pColor('data-prop', 'Seal disc', layer.color, { key: 'color', swatchFallback: '#0f5132' }) +
          pColor('data-prop', 'Ring & lettering', layer.ring_color, { key: 'ring_color', swatchFallback: '#b28a3f' }) +
          '</div>';
      }
      if (t === 'qr') {
        return pArea('data-prop="content"', 'QR content or URL template', layer.content, { rows: 2, span: true, max: 400, placeholder: '{verify_url}' }) +
          '<p class="xw-muted xcs-fine"><i class="fas fa-qrcode"></i> Tokens like <code>{verify_url}</code> and <code>{number}</code> resolve per certificate when issued.</p>' +
          '<div class="xcs-prop-grid">' +
          pColor('data-prop', 'Modules', layer.fg, { key: 'fg', swatchFallback: '#10231a' }) +
          pColor('data-prop', 'Background', layer.bg, { key: 'bg', swatchFallback: '#ffffff' }) +
          '</div>';
      }
      return '';
    }

    function layerPropsHtml(layer) {
      var meta = LAYER_META[layer.type] || { label: layer.type, icon: 'fa-square' };
      var dis = canEdit() ? '' : ' disabled';
      return '<div class="xcs-props-head">' +
        '<div><span class="xw-eyebrow">' + icon(meta.icon) + ' ' + esc(meta.label) + '</span><h3>Layer properties</h3></div>' +
        '<button type="button" class="xw-btn ghost small" data-cs-deselect title="Back to canvas settings">' + icon('fa-sliders') + ' Design</button>' +
        '</div>' +
        pText('data-prop="name"', 'Layer name (optional)', layer.name, { span: true, max: 80, placeholder: meta.label }) +
        '<div class="xcs-props-sec"><h4>' + icon('fa-up-down-left-right') + ' Position &amp; size</h4>' +
        '<div class="xcs-prop-grid">' +
        pNum('data-prop="x" data-num="1"', 'X', layer.x, { step: 1 }) +
        pNum('data-prop="y" data-num="1"', 'Y', layer.y, { step: 1 }) +
        pNum('data-prop="w" data-num="1"', 'Width', layer.w, { min: 4, step: 1 }) +
        pNum('data-prop="h" data-num="1"', 'Height', layer.h, { min: 4, step: 1 }) +
        pNum('data-prop="rotation" data-num="1"', 'Rotation°', layer.rotation, { min: -360, max: 360, step: 1 }) +
        pNum('data-prop="opacity" data-num="1" data-step="0.05"', 'Opacity (0–1)', layer.opacity, { min: 0, max: 1, step: 0.05 }) +
        '</div>' +
        '<div class="xcs-prop-actions">' +
        '<button type="button" class="xw-btn ghost small" data-cs-center="x" title="Centre horizontally">' + icon('fa-arrows-left-right') + ' Centre X</button>' +
        '<button type="button" class="xw-btn ghost small" data-cs-center="y" title="Centre vertically">' + icon('fa-arrows-up-down') + ' Centre Y</button>' +
        '</div></div>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-pen') + ' Content &amp; style</h4>' + layerTypeFields(layer) + '</div>' +
        '<div class="xcs-props-sec"><h4>' + icon('fa-layer-group') + ' Arrange</h4>' +
        '<div class="xcs-prop-actions">' +
        '<button type="button" class="xw-btn ghost small" data-cs-z="front" title="Bring to front">' + icon('fa-angles-up') + ' Front</button>' +
        '<button type="button" class="xw-btn ghost small" data-cs-z="forward" title="Bring forward">' + icon('fa-chevron-up') + ' Forward</button>' +
        '<button type="button" class="xw-btn ghost small" data-cs-z="backward" title="Send backward">' + icon('fa-chevron-down') + ' Backward</button>' +
        '<button type="button" class="xw-btn ghost small" data-cs-z="back" title="Send to back">' + icon('fa-angles-down') + ' Back</button>' +
        '</div>' +
        '<div class="xcs-prop-actions">' +
        '<button type="button" class="xw-btn subtle small" data-cs-dup="' + esc(layer.id) + '">' + icon('fa-clone') + ' Duplicate layer</button>' +
        '<button type="button" class="xw-btn danger small" data-cs-laydel="' + esc(layer.id) + '">' + icon('fa-trash') + ' Delete layer</button>' +
        '</div></div>';
    }

    function paintProps() {
      var host = q('[data-cs-props]', body);
      if (!host) return;
      var layer = selectedLayer();
      host.innerHTML = layer ? layerPropsHtml(layer) : designPropsHtml();
      if (!canEdit()) {
        qa('input,select,textarea,button', host).forEach(function (el) {
          if (el.hasAttribute('data-head-action')) return;
          if (el.tagName === 'BUTTON' && /preview|export|design/i.test(el.getAttribute('data-head-action') || '')) return;
          if (el.tagName === 'SUMMARY') return;
          el.disabled = true;
        });
      }
    }
    /* ----- canvas editor: interaction ------------------------------------ */
    function findLayerEl(id) {
      var stage = q('[data-cs-stage]', body);
      if (!stage) return null;
      var rows = qa('[data-cs-layer]', stage);
      for (var i = 0; i < rows.length; i++) if (rows[i].getAttribute('data-cs-layer') === id) return rows[i];
      return null;
    }
    function syncPropValues(layer) {
      var host = q('[data-cs-props]', body);
      if (!host || !layer) return;
      ['x', 'y', 'w', 'h', 'rotation', 'opacity'].forEach(function (key) {
        var input = q('[data-prop="' + key + '"]', host);
        if (!input || document.activeElement === input) return;
        var v = layer[key];
        input.value = key === 'opacity' ? Math.round(num(v, 1) * 100) / 100 : r1(num(v, 0));
      });
    }
    function selectLayer(id) {
      if (state.selectedLayerId === id) return;
      state.selectedLayerId = id || null;
      state.editingBase = false;
      paintStage(); paintLayers(); paintProps();
    }
    function addLayer(type) {
      if (!canEdit()) { toast('You do not have permission to edit designs.', 'warn'); return; }
      if (!LAYER_META[type]) return;
      pushHistory();
      var layer = makeLayer(type);
      ensureCanvas().layers.push(layer);
      state.selectedLayerId = layer.id;
      markDirty();
      paintStage(); paintLayers(); paintProps();
      var host = q('[data-cs-props]', body);
      if (host && (window.matchMedia('(max-width: 980px)').matches || document.documentElement.getAttribute('data-device') === 'mobile')) {
        host.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
    function duplicateLayer(id) {
      if (!canEdit()) return;
      var layer = layerById(id);
      if (!layer) return;
      pushHistory();
      var copy = clone(layer);
      copy.id = ensureUniqueLayerId('l-' + copy.type + '-' + Math.random().toString(36).slice(2, 7));
      copy.x = num(copy.x, 0) + 18; copy.y = num(copy.y, 0) + 18;
      copy.z = nextZ();
      copy.name = layer.name ? (layer.name + ' copy').slice(0, 80) : '';
      ensureCanvas().layers.push(copy);
      state.selectedLayerId = copy.id;
      markDirty();
      paintStage(); paintLayers(); paintProps();
    }
    function deleteLayer(id) {
      if (!canEdit()) return;
      var cv = ensureCanvas();
      var idx = -1;
      cv.layers.forEach(function (l, i) { if (l.id === id) idx = i; });
      if (idx === -1) return;
      pushHistory();
      cv.layers.splice(idx, 1);
      if (state.selectedLayerId === id) state.selectedLayerId = null;
      markDirty();
      paintStage(); paintLayers(); paintProps();
    }
    function moveZ(order, id) {
      if (!canEdit()) return;
      var layer = id ? layerById(id) : selectedLayer();
      if (!layer) return;
      var cv = ensureCanvas();
      var layers = cv.layers;
      pushHistory();
      var ordered = layers.slice().sort(function (a, b) {
        return (num(a.z, 0) - num(b.z, 0)) || (layers.indexOf(a) - layers.indexOf(b));
      });
      var i = ordered.indexOf(layer), j = i;
      if (order === 'front') j = ordered.length - 1;
      else if (order === 'back') j = 0;
      else if (order === 'forward') j = Math.min(ordered.length - 1, i + 1);
      else if (order === 'backward') j = Math.max(0, i - 1);
      if (j !== i) { ordered.splice(i, 1); ordered.splice(j, 0, layer); }
      ordered.forEach(function (l, idx) { l.z = idx + 1; });
      markDirty();
      paintStage(); paintLayers();
    }
    function reorderLayerTo(dragId, targetId) {
      if (!canEdit() || !dragId || !targetId || dragId === targetId) return;
      var cv = ensureCanvas(), layers = cv.layers;
      var ordered = layers.slice().sort(function (a, b) {
        return (num(a.z, 0) - num(b.z, 0)) || (layers.indexOf(a) - layers.indexOf(b));
      });
      var from = -1, to = -1;
      ordered.forEach(function (l, idx) { if (l.id === dragId) from = idx; if (l.id === targetId) to = idx; });
      if (from === -1 || to === -1 || from === to) return;
      pushHistory();
      var moved = ordered.splice(from, 1)[0];
      ordered.splice(to, 0, moved);
      ordered.forEach(function (l, idx) { l.z = idx + 1; });
      markDirty();
      paintStage(); paintLayers();
    }
    function centerLayer(axis) {
      if (!canEdit()) return;
      var layer = selectedLayer();
      if (!layer) return;
      var cv = ensureCanvas();
      pushHistory();
      if (axis === 'x') layer.x = r1((num(cv.width, 1123) - num(layer.w, 0)) / 2);
      else layer.y = r1((num(cv.height, 794) - num(layer.h, 0)) / 2);
      clampLayer(layer);
      markDirty();
      paintStage(); paintProps();
    }
    function zoomStep(dir) {
      if (dir === 'fit') { autoFitZoom(); return; }
      state.zoom = clamp(Math.round(state.zoom * (dir > 0 ? 1.12 : 0.89) * 100) / 100, 0.25, 2);
      paintStage();
    }
    function autoFitZoom() {
      var scroll = q('[data-cs-scroll]', body);
      if (!scroll) return;
      var cv = ensureCanvas();
      var avail = scroll.clientWidth - 28;
      if (avail > 0 && num(cv.width, 1123) > avail) {
        state.zoom = Math.max(0.25, Math.floor((avail / num(cv.width, 1123)) * 100) / 100);
      } else {
        state.zoom = 1;
      }
      paintStage();
    }
    function currentFieldValue(scope, key) {
      if (scope === 'layer') { var l = selectedLayer(); return l ? l[key] : ''; }
      var cv = ensureCanvas();
      if (['width', 'height', 'background_color', 'show_border', 'border_style', 'orientation'].indexOf(key) !== -1) {
        return key === 'orientation' ? state.config.orientation : (key === 'border_style' ? state.config.border_style : cv[key]);
      }
      return (state.config || {})[key];
    }
    function readFieldValue(el) {
      if (el.hasAttribute('data-num') || el.hasAttribute('data-cfg-num') || el.type === 'number') {
        var n = parseFloat(el.value);
        return isFinite(n) ? n : 0;
      }
      return el.value;
    }
    function applyField(scope, key, value) {
      if (scope === 'trans') {
        var cfgT = state.config, langT = currentLanguage();
        var all = cfgT.translations && typeof cfgT.translations === 'object' && !Array.isArray(cfgT.translations) ? cfgT.translations : {};
        var row = all[langT] && typeof all[langT] === 'object' ? all[langT] : {};
        var txt = String(value == null ? '' : value).trim();
        if (txt) row[key] = txt; else delete row[key];
        if (Object.keys(row).length) all[langT] = row; else delete all[langT];
        cfgT.translations = all;
        markDirty(); paintStage(); paintLayers();
        return;
      }
      if (scope === 'layer') {
        var layer = selectedLayer();
        if (!layer) return;
        if (key === 'token') {
          layer.token = String(value || 'name');
          if (!layer.text || /^\{[a-zA-Z0-9_]+\}$/.test(layer.text)) layer.text = '{' + layer.token + '}';
          var ta = q('[data-prop="text"]', q('[data-cs-props]', body));
          if (ta && document.activeElement !== ta) ta.value = layer.text;
        } else if (key === 'asset') {
          layer.asset = String(value || '');
          if (layer.asset) layer.src = '';
          clampLayer(layer);
          markDirty();
          paintStage(); paintLayers(); paintProps();
          return;
        } else if (key === 'placement') {
          var placement = IMAGE_PLACEMENT_VALUES.indexOf(String(value)) !== -1 ? String(value) : 'free';
          applyPlacementGeometry(layer, placement);
          clampLayer(layer);
          markDirty();
          paintStage(); paintLayers(); paintProps();
          return;
        } else if (key === 'fit') {
          layer.fit = ['contain', 'cover', 'fill'].indexOf(value) !== -1 ? value : 'contain';
        } else if (key === 'text' && currentLanguage() !== 'en' && PREVIEW_OVERLAY[layer.id]) {
          applyField('trans', PREVIEW_OVERLAY[layer.id], value);
          return;
        } else if (key === 'text') {
          layer.text = String(value == null ? '' : value);
          var baseField = BASE_LAYER_FIELDS[layer.id];
          if (baseField && String(value || '').trim()) (state.config)[baseField] = String(value).trim();
        } else if (key === 'align' || key === 'font' || key === 'shape' || key === 'role' || key === 'style') {
          layer[key] = String(value || '');
        } else {
          layer[key] = value;
        }
        clampLayer(layer);
        markDirty();
        paintStage();
        if (['name', 'text', 'token', 'role', 'asset', 'shape'].indexOf(key) !== -1) paintLayers();
        if (key === 'token' || key === 'text') {
          var sample = q('.xcs-fine strong', q('[data-cs-props]', body));
          if (sample) sample.textContent = previewLayerText(layer);
        }
        return;
      }
      var cfg = state.config, cv = ensureCanvas();
      if (key === 'language') {
        var lang = String(value || 'en');
        if (!languageOptions().some(function (o) { return o[0] === lang; })) return;
        if (cfg.language === lang) return;
        cfg.language = lang;
        markDirty();
        paintStage(); paintLayers(); paintProps();
        return;
      }
      if (key === 'title_font' || key === 'body_font') {
        if (FONT_KEYS.indexOf(String(value)) === -1) return;
        cfg[key] = String(value);
        var titleIds = ['title', 'name', 'role-title', 'level'];
        (cv.layers || []).forEach(function (l) {
          var lid = String(l.id || '');
          if (key === 'title_font' && (titleIds.indexOf(lid) !== -1 || (l.type === 'token' && (l.token === 'name' || l.token === 'level_title' || l.token === 'role_title')))) {
            l.font = String(value);
          }
          if (key === 'body_font' && (lid === 'body' || /body|citation/i.test(lid))) l.font = String(value);
        });
        markDirty();
        paintStage(); paintProps();
        return;
      }
      if (key === 'seal_style') {
        if (['classic', 'rosette', 'laurel'].indexOf(String(value)) === -1) return;
        cfg.seal_style = String(value);
        (cv.layers || []).forEach(function (l) { if (l.type === 'seal') l.style = cfg.seal_style; });
        markDirty();
        paintStage(); paintProps();
        return;
      }
      if (key === 'orientation') {
        var orient = value === 'portrait' ? 'portrait' : 'landscape';
        if (cfg.orientation === orient) return;
        cfg.orientation = orient;
        var sizes = (state.boot && state.boot.canvas_sizes) || {};
        var pair = sizes[orient] || (orient === 'portrait' ? [794, 1123] : [1123, 794]);
        cv.width = pair[0]; cv.height = pair[1];
        applyBranding('orientation');
        markDirty();
        paintStage(); paintProps();
        requestAnimationFrame(function () { autoFitZoom(); });
        return;
      }
      if (key === 'width' || key === 'height') {
        cv[key] = clamp(Math.round(num(value, key === 'width' ? 1123 : 794)), 300, 4000);
        markDirty(); paintStage();
        return;
      }
      if (key === 'background_color') {
        cv.background_color = safeCol(value, '');
        markDirty(); paintStage();
        return;
      }
      if (key === 'show_border') { cv.show_border = !!value; markDirty(); paintStage(); return; }
      if (key === 'border_style') {
        if (BORDER_VALUES.indexOf(value) === -1) return;
        cfg.border_style = value; markDirty(); paintStage(); paintProps();
        return;
      }
      if (key === 'paper_color' || key === 'accent_color' || key === 'gold_color' || key === 'ink_color' || key === 'muted_color') {
        var c = safeCol(value, '');
        if (!c) return;
        cfg[key] = c; markDirty(); paintStage();
        return;
      }
      if (key === 'logo_position' || key === 'mssn_logo' || key === 'watermark_position' || key === 'watermark_asset') {
        var allowed = key === 'logo_position' ? LOGO_POSITION_OPTIONS
          : (key === 'mssn_logo' ? MSSN_POSITION_OPTIONS
            : (key === 'watermark_position' ? WATERMARK_POSITION_OPTIONS : WATERMARK_ASSET_OPTIONS));
        if (!allowed.some(function (o) { return o[0] === String(value); })) return;
        cfg[key] = String(value);
        applyBranding(key);
        markDirty();
        paintStage(); paintLayers(); paintProps();
        return;
      }
      if (key === 'watermark_size') {
        cfg.watermark_size = clamp(Math.round(num(value, 420)), 160, 720);
        applyBranding(key);
        markDirty();
        paintStage(); paintLayers();
        return;
      }
      if (key === 'show_logo' || key === 'show_seal' || key === 'show_qr') {
        cfg[key] = !!value;
        applyBranding(key);
        markDirty();
        paintStage(); paintLayers(); paintProps();
        return;
      }
      if (key === 'title' || key === 'subtitle' || key === 'wakeel_title' || key === 'secretary_general_title' || key === 'footer_text') {
        if (key !== 'footer_text' && !String(value == null ? '' : value).trim()) return;
        var cleanVal = String(value == null ? '' : value).trim();
        cfg[key] = cleanVal;
        (cv.layers || []).forEach(function (l) {
          if (key === 'title' && l.id === 'title') l.text = cleanVal;
          if (key === 'subtitle' && l.id === 'subtitle') l.text = cleanVal;
          if (key === 'footer_text' && l.id === 'footer') l.text = cleanVal;
          if (key === 'wakeel_title' && l.id === 'sig-wakeel') l.title = cleanVal;
          if (key === 'secretary_general_title' && l.id === 'sig-sg') l.title = cleanVal;
        });
        markDirty(); paintStage(); paintLayers();
        return;
      }
      if (key === 'body_template' || key === 'certifies_label' || key === 'presented_label' || key === 'footer_note') {
        if (key === 'body_template' && String(value || '').indexOf('{') === -1) return;
        var syncedVal = String(value == null ? '' : value).trim();
        cfg[key] = syncedVal;
        var syncId = CFG_LAYER_SYNC[key];
        if (syncId) {
          (cv.layers || []).forEach(function (l) { if (l.id === syncId && l.text !== syncedVal) l.text = syncedVal; });
        }
        markDirty(); paintStage(); paintLayers();
        return;
      }
      cfg[key] = value;
      markDirty();
    }
    function fieldInfo(el) {
      if (!el || !el.getAttribute) return null;
      if (el.hasAttribute('data-cfg-trans')) return { scope: 'trans', key: el.getAttribute('data-cfg-trans') };
      if (el.hasAttribute('data-cfg')) return { scope: 'cfg', key: el.getAttribute('data-cfg') };
      if (el.hasAttribute('data-prop')) return { scope: 'layer', key: el.getAttribute('data-prop') };
      if (el.hasAttribute('data-cfg-color')) return { scope: 'cfg', key: el.getAttribute('data-cfg-color'), color: true };
      if (el.hasAttribute('data-prop-color')) return { scope: 'layer', key: el.getAttribute('data-prop-color'), color: true };
      return null;
    }
    function onField(el, evtType) {
      var info = fieldInfo(el);
      if (!info) return;
      if (!canEdit()) { return; }
      var scope = info.scope, key = info.key;
      var isInput = evtType === 'input';
      if (info.color) {
        if (isInput && !state.editingBase) { pushHistory(); state.editingBase = true; }
        if (!isInput) state.editingBase = false;
        var val = /^#[0-9a-fA-F]{6}$/.test(el.value) ? el.value.toLowerCase() : el.value;
        var txt = el.parentNode.querySelector('input[data-hex]');
        if (txt) txt.value = val;
        applyField(scope, key, val);
        return;
      }
      if (el.type === 'checkbox') {
        if (!isInput) { pushHistory(); applyField(scope, key, el.checked); state.editingBase = false; }
        return;
      }
      if (el.tagName === 'SELECT') {
        if (!isInput) { pushHistory(); applyField(scope, key, el.value); state.editingBase = false; }
        return;
      }
      if (el.hasAttribute('data-hex')) {
        var raw = String(el.value || '').trim().toLowerCase();
        var optional = el.getAttribute('data-hex') === 'optional';
        var valid = /^#[0-9a-f]{6}$/.test(raw) || (optional && raw === '');
        if (valid) {
          if (!state.editingBase) { pushHistory(); state.editingBase = true; }
          var picker = el.parentNode.querySelector('input[type=color]');
          if (picker && /^#[0-9a-f]{6}$/.test(raw)) picker.value = raw;
          el.classList.remove('is-invalid');
          applyField(scope, key, raw);
        } else {
          el.classList.toggle('is-invalid', !isInput);
          if (!isInput) {
            el.value = safeCol(currentFieldValue(scope, key), '');
            el.classList.remove('is-invalid');
          }
        }
        if (!isInput) state.editingBase = false;
        return;
      }
      if (!isInput) {
        if (!state.editingBase) { pushHistory(); applyField(scope, key, readFieldValue(el)); }
        state.editingBase = false;
        if (scope === 'cfg' && ['title', 'subtitle', 'wakeel_title', 'secretary_general_title'].indexOf(key) !== -1 &&
            !String(el.value || '').trim()) {
          el.value = (state.config || {})[key] || '';
        }
        return;
      }
      if (!state.editingBase) { pushHistory(); state.editingBase = true; }
      applyField(scope, key, readFieldValue(el));
    }
    function handleUpload(file, forceNew) {
      if (!file || !canEdit()) return;
      if (!/^image\/(png|jpeg|webp)$/i.test(file.type)) { toast('Choose a PNG, JPG or WebP image.', 'warn'); return; }
      if (file.size > 1.6 * 1024 * 1024) { toast('Keep image uploads under 1.5 MB.', 'warn'); return; }
      var layer = selectedLayer();
      var asNew = !!forceNew || !layer || layer.type !== 'image';
      XW.readFileAsDataUrl(file).then(function (url) {
        pushHistory();
        if (asNew) {
          var cv = ensureCanvas();
          layer = makeLayer('image');
          layer.asset = '';
          layer.src = url;
          layer.fit = 'contain';
          layer.placement = 'free';
          layer.name = 'Imported image';
          layer.w = 220; layer.h = 220;
          layer.x = Math.round((num(cv.width, 1123) - layer.w) / 2);
          layer.y = Math.round((num(cv.height, 794) - layer.h) / 2);
          cv.layers.push(layer);
          state.selectedLayerId = layer.id;
          markDirty();
          paintStage(); paintLayers(); paintProps();
          toast('Image imported as a new layer.', 'success');
        } else {
          layer.src = url; layer.asset = ''; layer.fit = layer.fit || 'contain';
          markDirty();
          paintStage(); paintLayers(); paintProps();
          toast('Image added to the layer.', 'success');
        }
      }).catch(function (err) { XW.toastError(err || String(err)); });
    }
    function attachStagePointer() {
      var scroll = q('[data-cs-scroll]', body);
      if (!scroll) return;
      scroll.addEventListener('pointerdown', function (e) {
        if (e.button != null && e.button !== 0) return;
        var handleEl = e.target.closest('[data-cs-handle]');
        var layerEl = e.target.closest('[data-cs-layer]');
        if (!handleEl && state.selectedLayerId && document.elementsFromPoint) {
          /* Selected layer handles can sit under a higher layer's transparent hit-box.
             Prefer the handle when the pointer is on one, so resize/rotate always works. */
          var stack = document.elementsFromPoint(e.clientX, e.clientY) || [];
          for (var si = 0; si < stack.length; si++) {
            var hitHandle = stack[si].closest ? stack[si].closest('[data-cs-handle]') : null;
            if (!hitHandle) continue;
            var owner = hitHandle.closest('[data-cs-layer]');
            if (owner && owner.getAttribute('data-cs-layer') === state.selectedLayerId) {
              handleEl = hitHandle;
              layerEl = owner;
              break;
            }
          }
        }
        if (!layerEl) {
          if (state.selectedLayerId) selectLayer(null);
          return;
        }
        var id = layerEl.getAttribute('data-cs-layer');
        var layer = layerById(id);
        if (!layer) return;
        var mode = handleEl ? handleEl.getAttribute('data-cs-handle') : 'move';
        if (state.selectedLayerId !== id) selectLayer(id);
        if (!canEdit()) return;
        var stage = q('[data-cs-stage]', body);
        var el = findLayerEl(id);
        if (!stage || !el) return;
        e.preventDefault();
        var rect = stage.getBoundingClientRect();
        var factor = rect.width / Math.max(1, num(ensureCanvas().width, 1123));
        var startX = e.clientX, startY = e.clientY;
        var orig = {
          x: num(layer.x, 0), y: num(layer.y, 0), w: num(layer.w, 100), h: num(layer.h, 40),
          rotation: num(layer.rotation, 0)
        };
        var cx = orig.x + orig.w / 2, cy = orig.y + orig.h / 2;
        var histLen = state.history.length;
        pushHistory();
        var moved = false;
        function onMove(ev) {
          ev.preventDefault();
          var dx = (ev.clientX - startX) / factor, dy = (ev.clientY - startY) / factor;
          if (!moved && Math.sqrt(dx * dx + dy * dy) * factor < 2) return;
          moved = true;
          if (mode === 'move') {
            if (layer.type === 'image' && layer.placement && layer.placement !== 'free') layer.placement = 'free';
            layer.x = r1(orig.x + dx); layer.y = r1(orig.y + dy);
            el.style.left = layer.x + 'px'; el.style.top = layer.y + 'px';
          } else if (mode.indexOf('resize-') === 0) {
            var dir = mode.slice(7);
            var theta = orig.rotation * Math.PI / 180;
            var cosT = Math.cos(theta), sinT = Math.sin(theta);
            var ldx = dx * cosT + dy * sinT;
            var ldy = -dx * sinT + dy * cosT;
            var nw = orig.w, nh = orig.h, shiftX = 0, shiftY = 0;
            if (dir.indexOf('e') !== -1) { nw = Math.max(12, orig.w + ldx); shiftX = (nw - orig.w) / 2; }
            if (dir.indexOf('w') !== -1) { nw = Math.max(12, orig.w - ldx); shiftX = -(nw - orig.w) / 2; }
            if (dir.indexOf('s') !== -1) { nh = Math.max(10, orig.h + ldy); shiftY = (nh - orig.h) / 2; }
            if (dir.indexOf('n') !== -1) { nh = Math.max(10, orig.h - ldy); shiftY = -(nh - orig.h) / 2; }
            if (ev.shiftKey && (dir === 'se' || dir === 'sw' || dir === 'ne' || dir === 'nw')) {
              var ratio = orig.w / Math.max(1, orig.h);
              if (Math.abs(ldx) > Math.abs(ldy) || true) { nh = Math.max(10, nw / ratio); }
              if (dir.indexOf('s') !== -1) shiftY = (nh - orig.h) / 2;
              else if (dir.indexOf('n') !== -1) shiftY = -(nh - orig.h) / 2;
            }
            var cdx = shiftX * cosT - shiftY * sinT;
            var cdy = shiftX * sinT + shiftY * cosT;
            layer.w = r1(nw); layer.h = r1(nh);
            layer.x = r1(cx + cdx - nw / 2); layer.y = r1(cy + cdy - nh / 2);
            el.style.left = layer.x + 'px'; el.style.top = layer.y + 'px';
            el.style.width = layer.w + 'px'; el.style.height = layer.h + 'px';
            el.innerHTML = layerInnerHtml(layer) + handlesHtml(layer);
          } else if (mode === 'rotate') {
            var px = (ev.clientX - rect.left) / factor - cx;
            var py = (ev.clientY - rect.top) / factor - cy;
            var deg = Math.atan2(py, px) * 180 / Math.PI + 90;
            if (ev.shiftKey) deg = Math.round(deg / 15) * 15;
            deg = Math.round(deg);
            while (deg > 180) deg -= 360;
            while (deg < -180) deg += 360;
            layer.rotation = deg;
            el.style.transform = 'rotate(' + deg + 'deg)';
          }
          clampLayer(layer);
          syncPropValues(layer);
        }
        function onUp() {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          if (!moved) {
            if (state.history.length > histLen) state.history.pop();
            paintUndoButtons();
            return;
          }
          markDirty();
          paintStage(); paintLayers();
          syncPropValues(layer);
        }
        window.addEventListener('pointermove', onMove, { passive: false });
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      });
      scroll.addEventListener('dblclick', function (e) {
        var layerEl = e.target.closest('[data-cs-layer]');
        if (!layerEl) return;
        var layer = layerById(layerEl.getAttribute('data-cs-layer'));
        if (!layer || (layer.type !== 'text' && layer.type !== 'token')) return;
        if (state.selectedLayerId !== layer.id) selectLayer(layer.id);
        var ta = q('[data-cs-props] [data-prop="text"]', body);
        if (ta) {
          var narrow = window.matchMedia('(max-width: 980px)').matches || document.documentElement.getAttribute('data-device') === 'mobile';
          if (narrow) ta.scrollIntoView({ block: 'center', behavior: 'smooth' });
          ta.focus();
          if (ta.select) { try { ta.select(); } catch (err) {} }
        }
      });
    }
    function attachCanvasEvents() {
      var shell = q('[data-cs-shell]', body);
      if (!shell) return;
      shell.addEventListener('click', function (e) {
        var btn;
        if ((btn = e.target.closest('[data-cs-undo]'))) { undo(); return; }
        if ((btn = e.target.closest('[data-cs-redo]'))) { redo(); return; }
        if ((btn = e.target.closest('[data-head-action]'))) { handleHeadAction(btn.getAttribute('data-head-action'), btn); return; }
        if ((btn = e.target.closest('[data-cs-library]'))) { chooseSection('designs'); return; }
        if ((btn = e.target.closest('[data-cs-import-image]'))) {
          var picker = q('[data-cs-upload-any]', shell);
          if (picker) picker.click();
          return;
        }
        if ((btn = e.target.closest('[data-cs-palette]'))) { applyPalette(Number(btn.getAttribute('data-cs-palette'))); return; }
        if ((btn = e.target.closest('[data-cs-seal-style]'))) {
          if (!canEdit()) return;
          pushHistory();
          applyField('cfg', 'seal_style', btn.getAttribute('data-cs-seal-style'));
          return;
        }
        if ((btn = e.target.closest('[data-cs-add]'))) { addLayer(btn.getAttribute('data-cs-add')); return; }
        if ((btn = e.target.closest('[data-cs-dup]'))) { e.stopPropagation(); duplicateLayer(btn.getAttribute('data-cs-dup')); return; }
        if ((btn = e.target.closest('[data-cs-laydel]'))) { e.stopPropagation(); deleteLayer(btn.getAttribute('data-cs-laydel')); return; }
        if ((btn = e.target.closest('[data-cs-z]'))) {
          e.stopPropagation();
          moveZ(btn.getAttribute('data-cs-z'), btn.getAttribute('data-cs-z-id'));
          return;
        }
        if ((btn = e.target.closest('[data-cs-pick]'))) { selectLayer(btn.getAttribute('data-cs-pick')); return; }
        if ((btn = e.target.closest('[data-cs-deselect]'))) { selectLayer(null); return; }
        if ((btn = e.target.closest('[data-cs-center]'))) { centerLayer(btn.getAttribute('data-cs-center')); return; }
        if ((btn = e.target.closest('[data-cs-zoom]'))) { zoomStep(btn.getAttribute('data-cs-zoom')); return; }
        if ((btn = e.target.closest('[data-cs-imgclear]'))) {
          var l = selectedLayer();
          if (l && canEdit()) { pushHistory(); l.src = ''; markDirty(); paintStage(); paintLayers(); paintProps(); }
          return;
        }
        if ((btn = e.target.closest('[data-cfg-clear]'))) {
          if (!canEdit()) return;
          pushHistory();
          applyField('cfg', btn.getAttribute('data-cfg-clear'), '');
          paintProps();
          return;
        }
        if ((btn = e.target.closest('[data-prop-clear]'))) {
          if (!canEdit()) return;
          pushHistory();
          applyField('layer', btn.getAttribute('data-prop-clear'), '');
          paintProps();
          return;
        }
      });
      shell.addEventListener('input', function (e) {
        var el = e.target;
        if (el.hasAttribute('data-cs-name')) { state.designName = el.value; markDirty(); return; }
        if (el.hasAttribute('data-cs-desc')) { state.designDescription = el.value; markDirty(); return; }
        onField(el, 'input');
      });
      shell.addEventListener('change', function (e) {
        var el = e.target;
        if (el.hasAttribute('data-cs-upload')) { handleUpload(el.files && el.files[0]); el.value = ''; return; }
        if (el.hasAttribute('data-cs-upload-any')) { handleUpload(el.files && el.files[0], true); el.value = ''; return; }
        if (el.hasAttribute('data-cs-name')) {
          if (!el.value.trim()) { state.designName = state.loadedName || 'Untitled design'; el.value = state.designName; }
          else state.designName = el.value.trim();
          markDirty(); return;
        }
        if (el.hasAttribute('data-cs-desc')) { state.designDescription = String(el.value || '').trim(); markDirty(); return; }
        onField(el, 'change');
      });
      var dragId = null;
      shell.addEventListener('dragstart', function (e) {
        var row = e.target.closest ? e.target.closest('[data-cs-drag-id]') : null;
        if (!row || !canEdit()) { if (e.preventDefault) e.preventDefault(); return; }
        dragId = row.getAttribute('data-cs-drag-id');
        row.classList.add('is-dragging');
        try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); } catch (err) {}
      });
      shell.addEventListener('dragover', function (e) {
        var row = e.target.closest ? e.target.closest('[data-cs-drag-id]') : null;
        if (!dragId || !row || row.getAttribute('data-cs-drag-id') === dragId) return;
        e.preventDefault();
        qa('.xcs-lyr.is-dragover', shell).forEach(function (r) { if (r !== row) r.classList.remove('is-dragover'); });
        row.classList.add('is-dragover');
      });
      shell.addEventListener('drop', function (e) {
        var row = e.target.closest ? e.target.closest('[data-cs-drag-id]') : null;
        if (!dragId || !row) return;
        e.preventDefault();
        var target = row.getAttribute('data-cs-drag-id');
        var from = dragId;
        dragId = null;
        qa('.xcs-lyr', shell).forEach(function (r) { r.classList.remove('is-dragging', 'is-dragover'); });
        reorderLayerTo(from, target);
      });
      shell.addEventListener('dragend', function () {
        dragId = null;
        qa('.xcs-lyr', shell).forEach(function (r) { r.classList.remove('is-dragging', 'is-dragover'); });
      });
      shell.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var row = e.target.closest ? e.target.closest('.xcs-lyr') : null;
        if (row && (e.target === row || e.target.classList.contains('xcs-lyr-txt'))) {
          e.preventDefault();
          selectLayer(row.getAttribute('data-cs-pick'));
        }
      });
      attachStagePointer();
    }
    /* ----- preview, PNG export & save flows -------------------------------- */
    function revokeBlobs() {
      (state.blobUrls || []).forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
      state.blobUrls = [];
    }
    XW.onCleanup(revokeBlobs);
    XW.onCleanup(function () { syncEditingMode(false); });

    function loadImage(src) {
      return new Promise(function (resolve) {
        if (!src) { resolve(null); return; }
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { resolve(null); };
        img.src = src;
      });
    }
    function roundRectPath(c, x, y, w, h, r) {
      var rr = Math.max(0, Math.min(r, w / 2, h / 2));
      c.beginPath();
      c.moveTo(x + rr, y);
      c.lineTo(x + w - rr, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rr);
      c.lineTo(x + w, y + h - rr);
      c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      c.lineTo(x + rr, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rr);
      c.lineTo(x, y + rr);
      c.quadraticCurveTo(x, y, x + rr, y);
      c.closePath();
    }
    function drawWrappedText(c, text, layer, W) {
      var lines = String(text || '').split('\n'), out = [];
      var lh = Math.max(1, num(layer.line_height, 1.25)) * num(layer.size, 24);
      for (var i = 0; i < lines.length; i++) {
        var words = lines[i].split(/\s+/), cur = '';
        for (var w = 0; w < words.length; w++) {
          var test = cur ? cur + ' ' + words[w] : words[w];
          if (c.measureText(test).width <= W || !cur) cur = test;
          else { out.push(cur); cur = words[w]; }
        }
        out.push(cur);
      }
      return { lines: out, lh: lh };
    }
    function cDiamond(c, x, y, r, fill, stroke, lw) {
      c.beginPath(); c.moveTo(x, y + r); c.lineTo(x + r, y); c.lineTo(x, y - r); c.lineTo(x - r, y); c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
    }
    function cStar(c, cx, cy, r, points, inner, fill, stroke, lw, rot) {
      var start = rot == null ? -Math.PI / 2 : rot;
      c.beginPath();
      for (var i = 0; i < points * 2; i++) {
        var rr = i % 2 === 0 ? r : r * inner;
        var ang = start + i * Math.PI / points;
        var px = cx + Math.cos(ang) * rr, py = cy + Math.sin(ang) * rr;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
    }
    function cLeaf(c, x, y, rx, ry, angle, color) {
      c.save(); c.translate(x, y); c.rotate(-angle * Math.PI / 180);
      c.beginPath(); c.ellipse(0, 0, Math.abs(rx), Math.abs(ry), 0, 0, Math.PI * 2);
      c.fillStyle = color; c.fill(); c.restore();
    }
    function drawRoundSeal(c, cx, cy, r, accentHex, goldHex, text, subtext, style) {
      var accent = safeCol(accentHex, '#0f5132'), gold = safeCol(goldHex, '#b28a3f');
      var ink = inkOn(accent);
      style = String(style || 'classic').toLowerCase();
      if (['classic', 'rosette', 'laurel'].indexOf(style) === -1) style = 'classic';
      function ring(radius, lw) {
        c.beginPath(); c.arc(cx, cy, radius, 0, Math.PI * 2);
        c.strokeStyle = gold; c.lineWidth = lw; c.stroke();
      }
      function petal(x, y, rx, ry, deg, alpha) {
        c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.rotate((deg + 90) * Math.PI / 180);
        c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        c.fillStyle = gold; c.fill(); c.restore();
      }
      c.save();
      ring(r, Math.max(1.3, r * 0.075));
      ring(r * 0.965, Math.max(0.45, r * 0.022));
      ring(r * 0.705, Math.max(0.45, r * 0.022));
      if (style === 'rosette') {
        for (var pi = 0; pi < 20; pi++) {
          var pang = 360 * pi / 20, pr = pang * Math.PI / 180;
          petal(cx + Math.cos(pr) * r * 0.742, cy + Math.sin(pr) * r * 0.742, r * 0.064, r * 0.026, pang, 0.92);
        }
        for (var ri = 0; ri < 12; ri++) {
          var rang = 360 * ri / 12 + 15, rrad = rang * Math.PI / 180;
          petal(cx + Math.cos(rrad) * r * 0.46, cy + Math.sin(rrad) * r * 0.46, r * 0.046, r * 0.02, rang, 0.8);
        }
      } else if (style === 'laurel') {
        [1, -1].forEach(function (dir) {
          for (var li = 0; li < 9; li++) {
            var deg = (dir > 0 ? 62 : 118) + dir * (li * 17), rad = deg * Math.PI / 180;
            petal(cx + Math.cos(rad) * r * 0.756, cy + Math.sin(rad) * r * 0.756, r * 0.078, r * 0.03, deg, 0.9);
          }
        });
        c.fillStyle = gold;
        c.beginPath(); c.arc(cx, cy + r * 0.756, r * 0.035, 0, Math.PI * 2); c.fill();
      } else {
        c.fillStyle = gold;
        for (var i = 0; i < 36; i++) {
          var ang = 2 * Math.PI * i / 36;
          c.beginPath();
          c.arc(cx + Math.cos(ang) * r * 0.735, cy + Math.sin(ang) * r * 0.735, Math.max(0.45, r * 0.012), 0, Math.PI * 2);
          c.fill();
        }
      }
      c.fillStyle = accent;
      c.beginPath(); c.arc(cx, cy, r * 0.665, 0, Math.PI * 2); c.fill();
      ring(r * 0.595, Math.max(0.45, r * 0.024));
      cStar(c, cx, cy - r * 0.125, r * 0.27, 8, 0.44, hexLum(accent) < 0.62 ? gold : ink, null, 0, -Math.PI / 2);
      c.strokeStyle = gold; c.lineWidth = Math.max(0.4, r * 0.018);
      c.beginPath(); c.moveTo(cx - r * 0.22, cy + r * 0.17); c.lineTo(cx + r * 0.22, cy + r * 0.17); c.stroke();
      c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.font = '600 ' + Math.max(3.5, r * 0.105) + 'px "Playfair Display", Georgia, serif';
      c.fillText('VERIFIED', cx, cy + r * 0.31 + r * 0.105 * 0.35);
      function arcText(txt, radius, font, size, top, maxDeg, spacing) {
        txt = String(txt || '').toUpperCase().trim();
        if (!txt) return;
        c.font = font.replace('%S', size.toFixed(2));
        var widths = [], total = 0;
        for (var k = 0; k < txt.length; k++) {
          var w = c.measureText(txt.charAt(k)).width + size * spacing;
          widths.push(w); total += w;
        }
        var maxLen = (maxDeg * Math.PI / 180) * radius;
        if (total > maxLen && total > 0) {
          var scale = maxLen / total;
          size *= scale; total *= scale;
          widths = widths.map(function (w) { return w * scale; });
          c.font = font.replace('%S', size.toFixed(2));
        }
        var span = radius ? total / radius : 0;
        var theta = top ? Math.PI / 2 + span / 2 : -Math.PI / 2 - span / 2;
        var step = top ? -1 : 1;
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        for (var j = 0; j < txt.length; j++) {
          theta += step * (widths[j] / radius) / 2;
          var px = cx + Math.cos(theta) * radius;
          var py = cy - Math.sin(theta) * radius;
          var rot = top ? -(theta - Math.PI / 2) : -(theta + Math.PI / 2);
          c.save(); c.translate(px, py); c.rotate(rot);
          c.fillStyle = gold;
          c.fillText(txt.charAt(j), 0, size * 0.33);
          c.restore();
          theta += step * (widths[j] / radius) / 2;
        }
      }
      arcText(text || 'NAMETS', r * 0.835, '700 %Spx "Playfair Display", Georgia, serif',
        Math.max(4, r * 0.175), true, 168, 0.16);
      arcText(subtext || 'OFFICIAL SEAL', r * 0.835, '600 %Spx "Cormorant Garamond", Georgia, serif',
        Math.max(3.4, r * 0.135), false, 150, 0.10);
      c.restore();
    }
    function drawCanvasLayer(c, layer, assets, cfg) {
      c.save();
      c.translate(num(layer.x, 0) + num(layer.w, 0) / 2, num(layer.y, 0) + num(layer.h, 0) / 2);
      c.rotate((num(layer.rotation, 0) * Math.PI) / 180);
      c.globalAlpha = clamp(num(layer.opacity, 1), 0, 1);
      c.translate(-num(layer.w, 0) / 2, -num(layer.h, 0) / 2);
      var W = Math.max(4, num(layer.w, 40)), H = Math.max(4, num(layer.h, 20));
      var t = layer.type;
      var lang = String((cfg && cfg.language) || (state.config && state.config.language) || 'en');
      if (t === 'text' || t === 'token') {
        if (layer.bg_color && /^#[0-9a-f]{6}$/i.test(layer.bg_color)) {
          c.fillStyle = layer.bg_color; roundRectPath(c, 0, 0, W, H, 6); c.fill();
        }
        var txt = previewLayerText(layer);
        if (txt) {
          var align = layer.align === 'left' ? 'left' : (layer.align === 'right' ? 'right' : 'center');
          var fontKey = (lang === 'ar' && layer.font !== 'script') ? 'arabic' : (layer.font || 'serif');
          c.font = (layer.italic ? 'italic ' : '') + (layer.bold ? '800 ' : '500 ') +
            clamp(num(layer.size, 24), 6, 180) + 'px ' + (FONT_STACKS[fontKey] || FONT_STACKS.serif);
          c.fillStyle = safeCol(layer.color, '#17352b') || '#17352b';
          c.textAlign = align; c.textBaseline = 'middle';
          try { c.direction = lang === 'ar' ? 'rtl' : 'ltr'; } catch (e) {}
          if ('letterSpacing' in c) c.letterSpacing = num(layer.letter_spacing, 0) + 'px';
          var wrapped = drawWrappedText(c, txt, layer, W);
          var total = wrapped.lines.length * wrapped.lh;
          var startY = H / 2 - total / 2 + wrapped.lh / 2;
          var tx = align === 'left' ? 0 : (align === 'right' ? W : W / 2);
          for (var i = 0; i < wrapped.lines.length; i++) {
            c.fillText(wrapped.lines[i], tx, startY + i * wrapped.lh);
          }
        }
      } else if (t === 'shape') {
        var shape = String(layer.shape || 'rect').toLowerCase();
        var fill = /^#[0-9a-f]{6}$/i.test(layer.fill || '') ? layer.fill : null;
        var stroke = /^#[0-9a-f]{6}$/i.test(layer.stroke || '') ? layer.stroke : null;
        var sw = Math.max(0, num(layer.stroke_width, 0));
        c.fillStyle = fill || 'transparent'; c.strokeStyle = stroke || 'transparent'; c.lineWidth = sw;
        if (shape === 'line') {
          c.strokeStyle = stroke || fill || '#b28a3f'; c.lineWidth = Math.max(1, num(layer.stroke_width, 1.5));
          c.lineCap = 'round'; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.stroke();
        } else if (shape === 'ellipse') {
          c.beginPath(); c.ellipse(W / 2, H / 2, Math.max(0.5, W / 2 - sw / 2), Math.max(0.5, H / 2 - sw / 2), 0, 0, Math.PI * 2);
          if (fill) c.fill(); if (stroke && sw > 0) c.stroke();
        } else if (shape === 'diamond') {
          c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W, H / 2); c.lineTo(W / 2, H); c.lineTo(0, H / 2); c.closePath();
          if (fill) c.fill(); if (stroke && sw > 0) c.stroke();
        } else if (shape === 'round') {
          roundRectPath(c, sw / 2, sw / 2, Math.max(0, W - sw), Math.max(0, H - sw), Math.min(num(layer.radius, 14), W / 2, H / 2));
          if (fill) c.fill(); if (stroke && sw > 0) c.stroke();
        } else {
          if (fill) c.fillRect(sw / 2, sw / 2, Math.max(0, W - sw), Math.max(0, H - sw));
          if (stroke && sw > 0) c.strokeRect(sw / 2, sw / 2, Math.max(0, W - sw), Math.max(0, H - sw));
        }
      } else if (t === 'image') {
        var img = assets[layer.asset || 'src:' + (layer.src || '').slice(-64)] || null;
        if (!img && layer.src) img = assets['src:' + layer.src.slice(-64)] || null;
        if (!img && layer.asset && state.boot && state.boot.image_assets) img = assets[state.boot.image_assets[layer.asset] || layer.asset] || null;
        if (img && img.naturalWidth) {
          var wmLayer = layer.asset === 'watermark' || String(layer.placement || '').indexOf('watermark') === 0;
          if (wmLayer && num(layer.opacity, 1) >= 0.99) c.globalAlpha *= 0.10;
          var fit = layer.fit === 'cover' ? 'cover' : (layer.fit === 'fill' ? 'fill' : 'contain');
          var iw = img.naturalWidth, ih = img.naturalHeight;
          if (fit === 'fill') c.drawImage(img, 0, 0, W, H);
          else {
            var sc = fit === 'cover' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
            var dw = iw * sc, dh = ih * sc;
            c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
            c.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh); c.restore();
          }
        }
      } else if (t === 'signature') {
        var sig = signatoryFor(layer.role || 'wakeel');
        var name = String(layer.signer_name || sig.name || '').trim();
        var title = String(layer.title || sig.title || '').trim();
        if (lang !== 'en') {
          var roleKey = layer.role === 'secretary_general' ? 'secretary_general' : 'wakeel';
          var locTitle = localizedFieldValue(roleKey === 'secretary_general' ? 'secretary_general_title' : 'wakeel_title');
          var defaultTitle = roleKey === 'secretary_general' ? 'Secretary General' : 'Wakeel';
          if (locTitle && (!title || title === defaultTitle || /^(wakeel|secretary general)$/i.test(title))) title = locTitle;
        }
        var lineCol = safeCol(layer.line_color, '#b28a3f'), textCol = safeCol(layer.text_color, '#17352b');
        var pad = Math.min(24, H * 0.16);
        var lineY = layer.show_line !== false ? H - pad - (title ? 30 : 18) : H - 4;
        if (sig.signature_png) {
          var simg = assets['sig:' + sig.signature_png.slice(-48)];
          if (simg) {
            var ssc = Math.min((W - 16) / simg.naturalWidth, Math.max(10, (lineY - 6) / Math.max(1, simg.naturalHeight)));
            if (ssc > 0) {
              c.save();
              if (paperIsDark()) {
                try { c.filter = 'brightness(0) invert(1) sepia(0.4)'; } catch (e) {}
              }
              c.drawImage(simg, (W - simg.naturalWidth * ssc) / 2, Math.max(0, lineY - simg.naturalHeight * ssc - 4), simg.naturalWidth * ssc, simg.naturalHeight * ssc);
              c.restore();
            }
          }
        } else {
          c.fillStyle = lineCol; c.font = 'italic 600 ' + Math.max(10, Math.min(18, H * 0.14)) + 'px Georgia, serif';
          c.textAlign = 'center'; c.textBaseline = 'alphabetic';
          c.fillText('Signature pending', W / 2, Math.max(14, lineY - 8));
        }
        if (layer.show_line !== false) {
          c.strokeStyle = lineCol; c.lineWidth = 1.4; c.beginPath(); c.moveTo(6, lineY); c.lineTo(W - 6, lineY); c.stroke();
        }
        var ty = lineY + 15;
        c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        if (layer.show_name !== false && name) {
          c.fillStyle = textCol; c.font = '700 13px Inter, Arial, sans-serif';
          c.fillText(name, W / 2, ty); ty += 14;
        }
        if (layer.show_title !== false && title) {
          c.fillStyle = textCol; c.font = '500 10.5px Inter, Arial, sans-serif';
          c.fillText(title, W / 2, ty); ty += 13;
        }
        if (layer.show_date) {
          c.fillStyle = textCol; c.font = '500 9.5px Inter, Arial, sans-serif';
          c.fillText('Signed 21 Dec 2026', W / 2, ty);
        }
      } else if (t === 'seal') {
        var col = safeCol(layer.color, '#0f5132'), ring = safeCol(layer.ring_color, '#b28a3f');
        drawRoundSeal(c, W / 2, H / 2, Math.min(W, H) / 2, col, ring,
          layer.text || 'NAMETS', layer.subtext || 'OFFICIAL SEAL',
          layer.style || (cfg && cfg.seal_style) || 'classic');
      } else if (t === 'qr') {
        var content = resolvePreviewText(layer.content || '{verify_url}') || 'NAMETS';
        var fg = safeCol(layer.fg, '#10231a'), bg = safeCol(layer.bg, '#ffffff');
        c.fillStyle = bg; c.fillRect(0, 0, W, H);
        var n = 21, cell = Math.min(W, H) / n, ox = (W - cell * n) / 2, oy = (H - cell * n) / 2;
        var seed = 2166136261;
        for (var si = 0; si < content.length; si++) { seed ^= content.charCodeAt(si); seed = Math.imul(seed, 16777619) >>> 0; }
        function rnd() { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; }
        function inFinder(r, cc, r0, c0) { return r >= r0 && r < r0 + 7 && cc >= c0 && cc < c0 + 7; }
        function finderCell(r, cc, r0, c0) {
          var dr = r - r0, dc = cc - c0;
          if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
          return dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        }
        c.fillStyle = fg;
        for (var r = 0; r < n; r++) for (var cc = 0; cc < n; cc++) {
          var on;
          if (inFinder(r, cc, 0, 0)) on = finderCell(r, cc, 0, 0);
          else if (inFinder(r, cc, 0, n - 7)) on = finderCell(r, cc, 0, n - 7);
          else if (inFinder(r, cc, n - 7, 0)) on = finderCell(r, cc, n - 7, 0);
          else if ((r === 7 && cc < 8) || (cc === 7 && r < 8) || (r === 7 && cc > n - 9) || (cc === n - 8 && r < 8) || (r === n - 8 && cc < 8) || (cc === 7 && r > n - 9)) on = false;
          else on = rnd() > 0.53;
          if (on) c.fillRect(ox + cc * cell, oy + r * cell, cell * 1.04, cell * 1.04);
        }
      }
      c.restore();
    }
    function drawCanvasBorder(c, cfg, W, H) {
      var cv = cfg.canvas || {};
      if (cv.show_border === false) return;
      var gold = safeCol(cfg.gold_color, '#b28a3f'), accent = safeCol(cfg.accent_color, '#0f5132');
      var style = BORDER_VALUES.indexOf(cfg.border_style) !== -1 ? cfg.border_style : 'ornate';
      var landscape = W >= H;
      var u = W / (landscape ? 1123 : 794);
      var m = landscape ? 24 : 28;
      function P(v) { return v * u; }
      function rgba(hex, alpha) {
        var h = safeCol(hex, '#0f5132').slice(1);
        return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + alpha + ')';
      }
      function frame(inset, lw, color) {
        c.strokeStyle = color; c.lineWidth = Math.max(0.35, lw * u);
        c.strokeRect(P(inset), P(inset), W - 2 * P(inset), H - 2 * P(inset));
      }
      var goldSoft = rgba(gold, 0.6), accentSoft = rgba(accent, 0.35);
      var corners = [[P(m), P(m), 1, 1], [W - P(m), P(m), -1, 1], [P(m), H - P(m), 1, -1], [W - P(m), H - P(m), -1, -1]];
      var cx = W / 2;
      function withCorner(corner, fn) {
        c.save(); c.translate(corner[0], corner[1]); c.scale(corner[2], corner[3]); fn(); c.restore();
      }
      c.save();
      if (style === 'minimal') {
        frame(m, 1.1, gold); frame(m + 5, 0.45, accentSoft);
        for (var mi = 0; mi < 2; mi++) {
          var cyM = mi === 0 ? P(m) : H - P(m);
          c.strokeStyle = gold; c.lineWidth = Math.max(0.6, 0.9 * u);
          c.beginPath(); c.moveTo(cx - P(40), cyM); c.lineTo(cx - P(8), cyM);
          c.moveTo(cx + P(8), cyM); c.lineTo(cx + P(40), cyM); c.stroke();
          cDiamond(c, cx, cyM, P(3.6), accent, gold, Math.max(0.5, 0.6 * u));
        }
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            c.strokeStyle = accent; c.lineWidth = Math.max(0.8, 1.5 * u);
            c.beginPath(); c.moveTo(P(12), P(12)); c.lineTo(P(24), P(12));
            c.moveTo(P(12), P(12)); c.lineTo(P(12), P(24)); c.stroke();
          });
        });
        c.restore(); return;
      }
      if (style === 'double') {
        frame(m + 1, 2.4, accent); frame(m + 8, 0.9, gold); frame(m + 14, 0.45, goldSoft);
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            cDiamond(c, P(23), P(23), P(5), accent, gold, Math.max(0.6, 0.8 * u));
            cDiamond(c, P(23), P(23), P(1.8), gold, null, 0);
            c.strokeStyle = gold; c.lineWidth = Math.max(0.5, 0.7 * u);
            c.beginPath(); c.moveTo(P(23), P(31)); c.lineTo(P(23), P(47));
            c.moveTo(P(31), P(23)); c.lineTo(P(47), P(23)); c.stroke();
          });
        });
        [H - P(m + 8), P(m + 8)].forEach(function (cy) {
          cDiamond(c, cx, cy, P(4.4), accent, gold, Math.max(0.5, 0.7 * u));
          c.fillStyle = gold;
          [12, 20].forEach(function (dx) {
            c.beginPath(); c.arc(cx - P(dx), cy, P(1.15), 0, Math.PI * 2); c.fill();
            c.beginPath(); c.arc(cx + P(dx), cy, P(1.15), 0, Math.PI * 2); c.fill();
          });
        });
        c.restore(); return;
      }
      if (style === 'geometric') {
        frame(m + 1, 2.0, accent); frame(m + 8, 1.0, gold); frame(m + 18, 0.45, goldSoft);
        var band = P(m + 13), step = P(30), x = P(m + 40);
        while (x <= W - P(m + 40)) {
          cDiamond(c, x, band, P(3.0), gold, null, 0);
          cDiamond(c, x, H - band, P(3.0), gold, null, 0);
          x += step;
        }
        var y = P(m + 40);
        while (y <= H - P(m + 40)) {
          cDiamond(c, band, y, P(3.0), gold, null, 0);
          cDiamond(c, W - band, y, P(3.0), gold, null, 0);
          y += step;
        }
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            c.strokeStyle = accent; c.lineWidth = Math.max(1.0, 2.2 * u);
            c.beginPath(); c.moveTo(P(20), P(20)); c.lineTo(P(54), P(20));
            c.moveTo(P(20), P(20)); c.lineTo(P(20), P(54)); c.stroke();
            cDiamond(c, P(31), P(31), P(7), null, gold, Math.max(0.6, 1.0 * u));
            cDiamond(c, P(31), P(31), P(2.8), accent, null, 0);
            c.fillStyle = gold; c.beginPath(); c.arc(P(48), P(48), P(1.8), 0, Math.PI * 2); c.fill();
            cDiamond(c, P(48), P(31), P(2.2), gold, null, 0);
            cDiamond(c, P(31), P(48), P(2.2), gold, null, 0);
          });
        });
        [H - P(m + 8), P(m + 8)].forEach(function (cy) {
          cStar(c, cx, cy, P(7), 8, 0.45, accent, gold, Math.max(0.5, 0.8 * u));
          cDiamond(c, cx, cy, P(2.2), gold, null, 0);
        });
        c.restore(); return;
      }
      if (style === 'art_deco') {
        frame(m + 1, 2.0, accent); frame(m + 7, 0.9, gold); frame(m + 16, 0.4, goldSoft);
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            c.strokeStyle = gold; c.lineWidth = Math.max(0.6, 1.0 * u);
            for (var i = 0; i < 5; i++) {
              var inset = 12 + i * 8;
              c.beginPath(); c.moveTo(P(inset), P(16 + i * 8)); c.lineTo(P(16 + i * 8), P(inset));
              c.moveTo(P(inset + 8), P(14 + i * 4)); c.lineTo(P(14 + i * 4), P(inset + 8)); c.stroke();
            }
            [20, 35, 50, 65, 80].forEach(function (angle) {
              var rad = angle * Math.PI / 180;
              c.beginPath(); c.moveTo(P(12), P(12));
              c.lineTo(P(12) + Math.cos(rad) * P(52), P(12) + Math.sin(rad) * P(52)); c.stroke();
            });
            c.strokeStyle = accent; c.lineWidth = Math.max(1.2, 2.4 * u);
            c.beginPath(); c.moveTo(P(12), P(12)); c.lineTo(P(48), P(12));
            c.moveTo(P(12), P(12)); c.lineTo(P(12), P(48)); c.stroke();
            cDiamond(c, P(30), P(30), P(5), accent, gold, Math.max(0.5, 0.7 * u));
            cDiamond(c, P(30), P(30), P(1.8), gold, null, 0);
          });
        });
        [[H - P(m + 7), -1], [P(m + 7), 1]].forEach(function (pair) {
          var cy = pair[0], flip = pair[1];
          c.strokeStyle = gold; c.lineWidth = Math.max(0.6, 0.9 * u);
          [0, 1, 2].forEach(function (k) {
            var half = P(18 + k * 12);
            c.beginPath(); c.moveTo(cx - half, cy); c.lineTo(cx - P(10), cy);
            c.moveTo(cx + P(10), cy); c.lineTo(cx + half, cy); c.stroke();
          });
          cStar(c, cx, cy, P(7.5), 8, 0.42, accent, gold, Math.max(0.5, 0.7 * u));
          cDiamond(c, cx, cy, P(2.2), gold, null, 0);
        });
        c.restore(); return;
      }
      if (style === 'guilloche') {
        frame(m + 1, 2.2, accent); frame(m + 8, 0.9, gold); frame(m + 20, 0.45, accentSoft);
        var band2 = P(m + 14), step2 = P(14), rad = P(6.2);
        var gx = P(m + 26);
        while (gx <= W - P(m + 26)) {
          [band2, H - band2].forEach(function (cy) {
            c.strokeStyle = (Math.round(gx / step2) % 2 === 0) ? gold : accent;
            c.lineWidth = Math.max(0.35, 0.55 * u);
            c.beginPath(); c.arc(gx, cy, rad, 0, Math.PI * 2); c.stroke();
            c.fillStyle = accent; c.beginPath(); c.arc(gx, cy, P(1.25), 0, Math.PI * 2); c.fill();
          });
          gx += step2;
        }
        var gy = P(m + 26);
        while (gy <= H - P(m + 26)) {
          [band2, W - band2].forEach(function (bx) {
            c.strokeStyle = (Math.round(gy / step2) % 2 === 0) ? gold : accent;
            c.lineWidth = Math.max(0.35, 0.55 * u);
            c.beginPath(); c.arc(bx, gy, rad, 0, Math.PI * 2); c.stroke();
            c.fillStyle = accent; c.beginPath(); c.arc(bx, gy, P(1.25), 0, Math.PI * 2); c.fill();
          });
          gy += step2;
        }
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            c.fillStyle = safeCol(cv.background_color, '') || safeCol(cfg.paper_color, '#fbf7ec');
            c.beginPath(); c.arc(P(14), P(14), P(13), 0, Math.PI * 2); c.fill();
            c.strokeStyle = accent; c.lineWidth = Math.max(0.7, 1.2 * u);
            c.beginPath(); c.arc(P(14), P(14), P(11), 0, Math.PI * 2); c.stroke();
            cStar(c, P(14), P(14), P(6.5), 8, 0.42, gold, null, 0);
          });
        });
        [H - P(m + 14), P(m + 14)].forEach(function (cy) {
          c.fillStyle = safeCol(cv.background_color, '') || safeCol(cfg.paper_color, '#fbf7ec');
          c.beginPath(); c.arc(cx, cy, P(15), 0, Math.PI * 2); c.fill();
          c.strokeStyle = gold; c.lineWidth = Math.max(0.6, 0.9 * u);
          c.beginPath(); c.arc(cx, cy, P(14), 0, Math.PI * 2); c.stroke();
          cStar(c, cx, cy, P(8.5), 12, 0.54, accent, null, 0);
          c.fillStyle = gold; c.beginPath(); c.arc(cx, cy, P(2.4), 0, Math.PI * 2); c.fill();
        });
        c.restore(); return;
      }
      if (style === 'laurel') {
        frame(m + 1, 2.0, accent); frame(m + 8, 0.8, gold);
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            c.strokeStyle = gold; c.lineWidth = Math.max(0.6, 1.0 * u);
            c.beginPath(); c.moveTo(P(5), P(8));
            c.bezierCurveTo(P(20), P(10), P(38), P(24), P(50), P(48)); c.stroke();
            [[13, 10, 20, 9], [20, 13, 24, 10], [27, 17, 28, 10], [33, 22, 32, 10], [38, 28, 38, 9], [42, 35, 44, 9], [45, 42, 50, 8]].forEach(function (leaf) {
              cLeaf(c, P(leaf[0]), P(leaf[1]), P(leaf[3]), P(3.8), -leaf[2] + 90, gold);
              cLeaf(c, P(leaf[0] + 2), P(leaf[1] - 2), P(leaf[3] * 0.82), P(3.1), -leaf[2] + 58, accent);
            });
            c.fillStyle = gold; c.beginPath(); c.arc(P(54), P(54), P(2.1), 0, Math.PI * 2); c.fill();
            cDiamond(c, P(54), P(54), P(4.6), null, gold, Math.max(0.5, 0.7 * u));
          });
        });
        [[H - P(m + 8), false], [P(m + 8), true]].forEach(function (pair) {
          var cy = pair[0];
          c.strokeStyle = gold; c.lineWidth = Math.max(0.55, 0.8 * u);
          c.beginPath(); c.moveTo(cx - P(42), cy); c.lineTo(cx - P(9), cy);
          c.moveTo(cx + P(9), cy); c.lineTo(cx + P(42), cy); c.stroke();
          cDiamond(c, cx, cy, P(5.6), accent, gold, Math.max(0.5, 0.7 * u));
          cDiamond(c, cx, cy, P(1.9), gold, null, 0);
          cLeaf(c, cx - P(50), cy, P(8), P(3.2), 25, gold);
          cLeaf(c, cx + P(50), cy, P(8), P(3.2), 155, gold);
        });
        c.restore(); return;
      }
      if (style === 'arabesque') {
        frame(m + 1, 2.4, accent); frame(m + 8, 1.1, gold); frame(m + 15, 0.45, goldSoft);
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            [0, 45].forEach(function (rot) {
              c.save(); c.translate(P(29), P(29)); c.rotate(rot * Math.PI / 180);
              c.strokeStyle = gold; c.lineWidth = Math.max(0.55, 0.9 * u);
              c.strokeRect(-P(15) / 2, -P(15) / 2, P(15), P(15)); c.restore();
            });
            cStar(c, P(29), P(29), P(9.5), 8, 0.52, accent, gold, Math.max(0.5, 0.7 * u));
            c.fillStyle = gold; c.beginPath(); c.arc(P(29), P(29), P(2), 0, Math.PI * 2); c.fill();
            cDiamond(c, P(53), P(53), P(4.2), gold, null, 0);
            cDiamond(c, P(53), P(15), P(2.4), accent, null, 0);
            cDiamond(c, P(15), P(53), P(2.4), accent, null, 0);
            c.strokeStyle = gold; c.lineWidth = Math.max(0.5, 0.75 * u);
            c.beginPath(); c.moveTo(P(46), P(15)); c.lineTo(P(68), P(15));
            c.moveTo(P(15), P(46)); c.lineTo(P(15), P(68)); c.stroke();
          });
        });
        [H - P(m + 8), P(m + 8)].forEach(function (cy) {
          cStar(c, cx, cy, P(9), 8, 0.52, accent, gold, Math.max(0.5, 0.7 * u));
          cDiamond(c, cx, cy, P(2.4), gold, null, 0);
          c.strokeStyle = gold; c.lineWidth = Math.max(0.55, 0.8 * u);
          [14, 20].forEach(function (d) {
            c.beginPath(); c.moveTo(cx - P(d + 14), cy); c.lineTo(cx - P(d), cy);
            c.moveTo(cx + P(d), cy); c.lineTo(cx + P(d + 14), cy); c.stroke();
          });
          cDiamond(c, cx - P(42), cy, P(2.8), gold, null, 0);
          cDiamond(c, cx + P(42), cy, P(2.8), gold, null, 0);
        });
        c.restore(); return;
      }
      if (style === 'ornate') {
        frame(m + 1, 2.8, accent); frame(m + 8, 1.1, gold); frame(m + 14, 0.45, goldSoft);
        corners.forEach(function (corner) {
          withCorner(corner, function () {
            c.strokeStyle = gold; c.lineWidth = Math.max(0.55, 0.9 * u);
            [12, 18].forEach(function (rad) {
              c.beginPath(); c.arc(P(18), P(18), P(rad), -Math.PI / 2, 0); c.stroke();
            });
            c.fillStyle = accent; c.beginPath(); c.arc(P(18), P(18), P(4.6), 0, Math.PI * 2); c.fill();
            cDiamond(c, P(18), P(18), P(6.4), null, gold, Math.max(0.5, 0.8 * u));
            c.fillStyle = gold; c.beginPath(); c.arc(P(18), P(18), P(1.6), 0, Math.PI * 2); c.fill();
            cLeaf(c, P(34), P(12), P(9), P(3.2), -15, gold);
            cLeaf(c, P(12), P(34), P(9), P(3.2), -75, gold);
            cLeaf(c, P(43), P(12), P(8), P(2.8), -15, accent);
            cLeaf(c, P(12), P(43), P(8), P(2.8), -75, accent);
            c.strokeStyle = gold; c.lineWidth = Math.max(0.5, 0.75 * u);
            c.beginPath(); c.moveTo(P(30), P(12)); c.lineTo(P(58), P(12));
            c.moveTo(P(12), P(30)); c.lineTo(P(12), P(58)); c.stroke();
          });
        });
        [[P(m + 8), 1], [H - P(m + 8), -1]].forEach(function (pair) {
          var cy = pair[0], flip = pair[1];
          cStar(c, cx, cy, P(8), 8, 0.46, accent, gold, Math.max(0.5, 0.7 * u));
          cDiamond(c, cx, cy, P(2.2), gold, null, 0);
          c.strokeStyle = gold; c.lineWidth = Math.max(0.55, 0.8 * u);
          [16, 24].forEach(function (d) {
            c.beginPath(); c.moveTo(cx - P(d + 24), cy); c.lineTo(cx - P(d), cy);
            c.moveTo(cx + P(d), cy); c.lineTo(cx + P(d + 24), cy); c.stroke();
          });
          cDiamond(c, cx - P(58), cy, P(3.2), gold, null, 0);
          cDiamond(c, cx + P(58), cy, P(3.2), gold, null, 0);
          cLeaf(c, cx - P(72), cy, P(8), P(3), 25 * flip, gold);
          cLeaf(c, cx + P(72), cy, P(8), P(3), 155 * flip, gold);
        });
        c.restore(); return;
      }
      // editorial — modern asymmetric bands and accent rules
      var left = P(m), right = W - P(m), bottom = P(m), top = H - P(m), band3 = P(7);
      c.fillStyle = accent;
      c.fillRect(left, top - band3, right - left, band3);
      c.fillRect(left, bottom, right - left, band3);
      c.fillStyle = gold;
      c.fillRect(left, top - band3 - P(3.2), right - left, P(1.3));
      c.fillRect(left, bottom + band3 + P(2.0), right - left, P(1.3));
      c.fillStyle = accent;
      c.fillRect(left, bottom + band3 + P(2), P(2.6), top - bottom - band3 * 2 - P(4));
      c.fillStyle = gold;
      c.fillRect(right - P(1.8), bottom + band3 + P(2), P(1.8), top - bottom - band3 * 2 - P(4));
      c.fillStyle = gold;
      c.fillRect(left + P(10), bottom, P(4), P(4));
      c.fillRect(right - P(12), top - band3 - P(12), P(4), P(4));
      c.restore();
    }
    function renderConfigToCanvas(cfg, scale) {
      var cv = cfg.canvas || {};
      var W = num(cv.width, 1123), H = num(cv.height, 794);
      var assetsList = [], seen = {};
      var sigs = (state.boot && state.boot.signatories) || {};
      function addAsset(key, src) {
        if (!src || seen[src]) return;
        seen[src] = true; assetsList.push({ key: key, src: src });
      }
      sortedLayers(cv).filter(layerPrintable).forEach(function (l) {
        if (l.type === 'image') {
          var src = l.src || (((state.boot && state.boot.image_assets) || {})[l.asset] || '');
          if (src) addAsset(l.asset ? l.asset : 'src:' + src.slice(-64), src);
          if (l.asset && state.boot && state.boot.image_assets && state.boot.image_assets[l.asset] && l.asset !== 'watermark') {
            addAsset('src:' + src.slice(-64), src);
          }
        } else if (l.type === 'signature') {
          var sig = sigs[l.role || 'wakeel'] || {};
          if (sig.signature_png) addAsset('sig:' + sig.signature_png.slice(-48), 'data:image/png;base64,' + sig.signature_png);
        }
      });
      var fontsReady = (document.fonts && document.fonts.ready)
        ? document.fonts.ready.catch(function () {}) : Promise.resolve();
      return fontsReady.then(function () {
        return Promise.all(assetsList.map(function (a) {
          return loadImage(a.src).then(function (img) { return { key: a.key, img: img }; });
        }));
      }).then(function (loaded) {
        var assets = {};
        loaded.forEach(function (it) { if (it.img) assets[it.key] = it.img; });
        var out = document.createElement('canvas');
        out.width = Math.round(W * scale); out.height = Math.round(H * scale);
        var c = out.getContext('2d');
        c.scale(scale, scale);
        c.fillStyle = safeCol(cv.background_color, '') || safeCol(cfg.paper_color, '#fbf7ec');
        c.fillRect(0, 0, W, H);
        drawCanvasBorder(c, cfg, W, H);
        sortedLayers(cv).filter(layerPrintable).forEach(function (layer) { drawCanvasLayer(c, layer, assets, cfg); });
        return out;
      });
    }
    function exportPng(btn) {
      if (!canEdit()) { toast('You do not have permission to export.', 'warn'); return; }
      var cfg = clone(state.config);
      var name = safeFile(state.designName || 'certificate-design', 'certificate');
      XW.setBusy(btn, true, 'Rendering…');
      renderConfigToCanvas(cfg, 2).then(function (canvas) {
        return new Promise(function (resolve) {
          if (canvas.toBlob) canvas.toBlob(resolve, 'image/png');
          else resolve(null);
        }).then(function (blob) {
          if (!blob) { XW.errorModal({ friendly: 'Could not render the PNG in this browser. Try exporting again or use the PDF preview.' }, { title: 'PNG export failed' }); return; }
          var url = URL.createObjectURL(blob);
          state.blobUrls.push(url);
          var a = document.createElement('a');
          a.href = url; a.download = name + '.png';
          document.body.appendChild(a); a.click(); a.remove();
          toast('PNG exported at 2× resolution.', 'success');
        });
      }).catch(function (err) { XW.toastError(err || 'PNG export failed.'); })
        .then(function () { XW.setBusy(btn, false); });
    }
    function previewPdf(btn) {
      var cfg = clone(state.config);
      var name = state.designName || 'Certificate design';
      revokeBlobs();
      var handle = XW.openModal({
        title: 'Certificate PDF preview', subtitle: name, size: 'xl',
        body: '<div class="xcs-pdfwrap"><div class="xcs-pdf-load"><i class="fas fa-spinner fa-spin"></i><span>Rendering preview with sample recipient data…</span></div></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Close</button>' +
          '<button type="button" class="xw-btn" data-cs-pdfdl>' + icon('fa-download') + ' Download PDF</button>'
      });
      XW.setBusy(btn, true, 'Rendering…');
      XW.apiBlob('/admin/islam/certificate-designs/preview', {
        method: 'POST', body: { config: cfg, filename: safeFile(name, 'certificate-design') + '.pdf' }
      }).then(function (blob) {
        var url = URL.createObjectURL(blob);
        state.blobUrls.push(url);
        var wrap = q('.xcs-pdfwrap', handle.body);
        if (wrap) {
          wrap.innerHTML = '';
          var frame = document.createElement('iframe');
          frame.className = 'xcs-pdf'; frame.title = 'Certificate PDF preview';
          frame.src = url + '#view=FitH&toolbar=1';
          wrap.appendChild(frame);
        }
        var dl = q('[data-cs-pdfdl]', handle.overlay);
        if (dl) dl.onclick = function () {
          var a = document.createElement('a');
          a.href = url; a.download = safeFile(name, 'certificate-design') + '.pdf';
          document.body.appendChild(a); a.click(); a.remove();
        };
      }).catch(function (err) {
        try { handle.close(); } catch (e) {}
        XW.errorModal(err, { title: 'Preview could not be generated' });
      }).then(function () { XW.setBusy(btn, false); });
    }

    function saveDesign(btn) {
      if (!canEdit()) { toast('You do not have permission to save designs.', 'warn'); return; }
      if (state.designId != null && state.isDefault) { saveAsNew(btn, true); return; }
      var name = String(state.designName || '').trim();
      if (!name) { toast('Give your design a name before saving.', 'warn'); return; }
      var payload = { name: name, description: String(state.designDescription || '').trim(), config: clone(state.config) };
      var isUpdate = state.designId != null && !state.isDefault;
      var path = isUpdate ? '/admin/islam/certificate-designs/' + state.designId : '/admin/islam/certificate-designs';
      XW.setBusy(btn, true, 'Saving…');
      api(path, { method: 'POST', body: payload }).then(function (data) {
        applySavedBrief(data.design, data.designs);
        if (data.design && data.design.name === name && state.loadedName !== name && isUpdate) {
          state.loadedName = name; state.designName = name;
        }
        paintStage(); paintLayers(); paintProps(); paintCanvasBar(); paintChrome();
        toast(isUpdate ? 'Design updated. Issued certificates keep their frozen snapshot.' : 'Saved as a new named design.', 'success');
      }).catch(toErr).then(function () { XW.setBusy(btn, false); });
    }
    function saveAsNew(btn, duplicateOnly) {
      if (!canEdit()) { toast('You do not have permission to create designs.', 'warn'); return; }
      var baseName = String(state.designName || 'Untitled design').trim() || 'Untitled design';
      var suggested = duplicateOnly ? baseName + ' copy' : (state.designId == null ? baseName : baseName + ' — new');
      if (suggested.length > 118) suggested = suggested.slice(0, 118);
      var handle = XW.openModal({
        title: 'Save as a new design',
        subtitle: 'The original design is never overwritten — this creates a separate named copy.',
        body: '<div class="xcs-form">' +
          '<div class="xw-field"><label for="xcsSaveAsName">New design name</label>' +
          '<input class="xw-input" id="xcsSaveAsName" type="text" maxlength="120" value="' + esc(suggested) + '" autocomplete="off"></div>' +
          '<div class="xw-field"><label for="xcsSaveAsDesc">Description <span class="xw-muted">(optional)</span></label>' +
          '<textarea class="xw-textarea" id="xcsSaveAsDesc" rows="2" maxlength="240">' + esc(state.designDescription || '') + '</textarea></div>' +
          '<div class="xw-alert info xcs-inline-alert">' + icon('fa-circle-info') +
          '<span>Everything currently on the canvas — layers, colours and wording — is copied into the new design.</span></div></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn" data-cs-saveas-go>' + icon('fa-copy') + ' Save as new design</button>'
      });
      var input = q('#xcsSaveAsName', handle.overlay);
      setTimeout(function () { if (input) { input.focus(); input.select(); } }, 90);
      var go = q('[data-cs-saveas-go]', handle.overlay);
      function submit() {
        var name = String(input && input.value || '').trim();
        var desc = String((q('#xcsSaveAsDesc', handle.overlay) || {}).value || '').trim();
        if (!name) { fieldNotice('Give the new design a name before saving.', 'Name needed'); return; }
        XW.setBusy(go, true, 'Saving copy…');
        api('/admin/islam/certificate-designs', {
          method: 'POST', body: { name: name, description: desc, config: clone(state.config) }
        }).then(function (data) {
          applySavedBrief(data.design, data.designs);
          handle.close();
          paintStage(); paintLayers(); paintProps(); paintCanvasBar(); paintChrome();
          toast('Saved “' + name + '” as a new design. The original is untouched.', 'success');
        }).catch(function (err) {
          modalError(handle, XW.friendlyErrorText(err));
        }).then(function () { XW.setBusy(go, false); });
      }
      if (go) go.addEventListener('click', submit);
      if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    }
    function openDesign(brief) {
      if (!brief) return;
      function enterCanvas() {
        loadDesign(brief);
        chooseSection('canvas');
        paintHeadActions();
      }
      if (isDirty() && state.config) {
        XW.confirm({ title: 'Discard unsaved changes?', message: 'Your unsaved canvas edits will be replaced by “' + brief.name + '”. The saved designs stay as they are.', confirmText: 'Open design' })
          .then(function (yes) {
            if (!yes) return;
            enterCanvas();
          });
        return;
      }
      enterCanvas();
    }
    function duplicateNamedDesign(brief, btn) {
      var base = brief.name || 'Certificate';
      var suggested = (base + ' copy').slice(0, 120);
      var handle = XW.openModal({
        title: 'Duplicate design', subtitle: 'Creates a new editable copy; “' + base + '” is not modified.',
        body: '<div class="xcs-form"><div class="xw-field"><label for="xcsDupName">Name for the new design</label>' +
          '<input class="xw-input" id="xcsDupName" type="text" maxlength="120" value="' + esc(suggested) + '"></div></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn" data-cs-dup-go>' + icon('fa-clone') + ' Duplicate</button>'
      });
      var input = q('#xcsDupName', handle.overlay);
      var go = q('[data-cs-dup-go]', handle.overlay);
      function submit() {
        var name = String(input && input.value || '').trim();
        if (!name) { fieldNotice('Give the copy a name before duplicating.', 'Name needed'); return; }
        XW.setBusy(go, true, 'Duplicating…');
        api('/admin/islam/certificate-designs/' + brief.id + '/duplicate', { method: 'POST', body: { name: name } })
          .then(function (data) {
            state.designs = data.designs || state.designs;
            if (state.boot) state.boot.designs = state.designs;
            handle.close();
            renderDesigns();
            toast('Created “' + name + '” as a separate design.', 'success');
          }).catch(function (err) {
            modalError(handle, XW.friendlyErrorText(err));
          }).then(function () { XW.setBusy(go, false); });
      }
      if (go) go.addEventListener('click', submit);
      if (input) input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
    }
    function deleteNamedDesign(brief) {
      var handle = XW.openModal({
        title: 'Delete design', subtitle: brief.name,
        body: '<p class="xcs-modal-copy">Delete “' + esc(brief.name) + '” permanently? Certificates already generated from it keep their frozen snapshot, but this design will no longer be available for new batches.</p>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Keep design</button>' +
          '<button type="button" class="xw-btn danger-solid" data-cs-del-go>' + icon('fa-trash') + ' Delete design</button>'
      });
      var go = q('[data-cs-del-go]', handle.overlay);
      if (go) go.addEventListener('click', function () {
        XW.setBusy(go, true, 'Deleting…');
        api('/admin/islam/certificate-designs/' + brief.id + '/delete', { method: 'POST', body: {} })
          .then(function (data) {
            state.designs = data.designs || [];
            if (state.boot) state.boot.designs = state.designs;
            syncDefaultFromDesigns(state.designs);
            if (state.designId === brief.id) {
              var first = state.designs[0];
              if (first) loadDesign(first);
              state.designId = first ? first.id : null;
              state.designName = first ? first.name : 'Untitled design';
              state.designDescription = first ? first.description || '' : '';
              state.isDefault = first ? !!first.is_default : false;
              state.isSiteDefault = first ? !!first.is_site_default : false;
              state.savedJson = first ? snapshot() : '';
              state.loadedName = state.designName; state.loadedDesc = state.designDescription;
              state.selectedLayerId = null;
            }
            handle.close();
            if (state.section === 'designs') renderDesigns();
            else if (state.section === 'canvas') renderCanvasSection();
            paintChrome();
            toast('Design deleted.', 'success');
          }).catch(function (err) {
            modalError(handle, XW.friendlyErrorText(err));
          }).then(function () { XW.setBusy(go, false); });
      });
    }
    function setSiteDefault(brief, btn) {
      if (!brief) return;
      XW.confirm({
        title: 'Save as the default template?',
        message: '“' + brief.name + '” becomes the template the studio opens with, and “Reset to default” will always restore it. Existing certificates keep their frozen snapshots.',
        confirmText: 'Set as default'
      }).then(function (yes) {
        if (!yes) return;
        XW.setBusy(btn, true, 'Saving…');
        api('/admin/islam/certificate-designs/' + brief.id + '/set-default', { method: 'POST', body: {} })
          .then(function (data) {
            state.designs = data.designs || state.designs;
            if (state.boot) state.boot.designs = state.designs;
            state.defaultDesignId = data.default_design_id != null ? data.default_design_id : brief.id;
            state.defaultDesignName = data.default_design_name || brief.name;
            state.defaultIsSaved = true;
            state.canSetDefault = true;
            if (state.boot) {
              state.boot.default_design_id = state.defaultDesignId;
              state.boot.default_design_name = state.defaultDesignName;
              state.boot.default_is_saved = true;
            }
            if (data.design && state.designId === brief.id) {
              state.isSiteDefault = !!data.design.is_site_default;
            }
            paintCanvasBar(); paintHeadActions();
            if (state.section === 'designs') paintDesignCards();
            toast('“' + brief.name + '” is now the default template. Reset to default restores it.', 'success');
          }).catch(function (err) {
            if (err && err.status === 403) toast('Only a super admin can set the default template.', 'warn');
            else toErr(err);
          }).then(function () { XW.setBusy(btn, false); });
      });
    }
    function resetToDefault(btn) {
      var brief = state.defaultDesignId != null ? designById(state.defaultDesignId) : null;
      if (!brief) { toast('The saved default is unavailable. Refreshing designs…', 'warn'); refreshDesigns().then(renderDesigns).catch(toErr); return; }
      XW.confirm({
        title: 'Reset to the default template?',
        message: 'The canvas will reload “' + brief.name + '”' + (state.defaultIsSaved ? ' (the default saved by the super admin)' : ' (the built-in default)') +
          '. Any unsaved edits on the canvas are discarded; other saved designs are untouched.',
        confirmText: 'Reset canvas'
      }).then(function (yes) {
        if (!yes) return;
        loadDesign(brief);
        state.section = 'canvas';
        setQuery({ section: null });
        renderCanvasSection();
        paintChrome();
        toast('Canvas reset to the default template “' + brief.name + '”.', 'success');
      });
    }
    function newDesignFromScratch() {
      if (!canEdit()) { toast('You do not have permission to create designs.', 'warn'); return; }
      var templateCfg = null;
      var first = state.designs[0];
      if (first && first.config) {
        templateCfg = clone(first.config);
        if (templateCfg.canvas) {
          templateCfg.canvas.width = 1123; templateCfg.canvas.height = 794;
          templateCfg.canvas.layers = [
            { id: 'nw-border-hero', type: 'shape', shape: 'line', x: 392, y: 128, w: 340, h: 6, rotation: 0, opacity: 1, z: 2, fill: '#b28a3f', stroke: '#b28a3f', stroke_width: 2, radius: 14 },
            { id: 'nw-eyebrow', type: 'text', text: 'NAMETS', x: 411, y: 150, w: 300, h: 34, rotation: 0, opacity: 1, z: 3, font: 'sans', size: 18, color: '#b28a3f', align: 'center', bold: true, italic: false, uppercase: true, letter_spacing: 4, line_height: 1.2, bg_color: '', hide_if_empty: false },
            { id: 'nw-title', type: 'text', text: 'Certificate of Appreciation', x: 161, y: 196, w: 800, h: 78, rotation: 0, opacity: 1, z: 4, font: 'display', size: 46, color: '#17352b', align: 'center', bold: true, italic: false, uppercase: false, letter_spacing: 0, line_height: 1.15, bg_color: '', hide_if_empty: false },
            { id: 'nw-name', type: 'token', token: 'name', text: '{name}', x: 261, y: 312, w: 600, h: 64, rotation: 0, opacity: 1, z: 5, font: 'display', size: 44, color: '#0f5132', align: 'center', bold: true, italic: false, uppercase: false, letter_spacing: 0, line_height: 1.15, bg_color: '', hide_if_empty: false },
            { id: 'nw-reason', type: 'token', token: 'reason', text: '{reason}', x: 261, y: 404, w: 600, h: 84, rotation: 0, opacity: 1, z: 6, font: 'serif', size: 19, color: '#5d6d65', align: 'center', bold: false, italic: true, uppercase: false, letter_spacing: 0, line_height: 1.4, bg_color: '', hide_if_empty: true }
          ];
        }
      } else {
        templateCfg = normalizeConfig(clone((state.boot && state.boot.defaults) || {}));
      }
      loadDesign({ id: null, name: 'Untitled design', description: '', config: templateCfg });
      state.savedJson = '';
      state.loadedName = 'Untitled design'; state.loadedDesc = '';
      state.section = 'canvas';
      setQuery({ section: null });
      renderCanvasSection();
      paintChrome();
      toast('Blank design created — edit the canvas and save it as a new design.', 'success');
    }
    /* ----- named designs gallery ------------------------------------------ */
    function designMatches(d, needle) {
      if (!needle) return true;
      var hay = (d.name + ' ' + (d.description || '') + ' ' + (d.template || '')).toLowerCase();
      return needle.split(/\s+/).every(function (part) { return !part || hay.indexOf(part) !== -1; });
    }
    function designCardHtml(d) {
      var custom = !d.is_default;
      var inUse = state.section === 'canvas' && state.designId === d.id;
      var tags = '<span class="xw-badge green">Custom</span>';
      if (!custom) tags = '<span class="xw-badge gold">Built-in preset</span>';
      if (d.is_site_default) tags = '<span class="xw-badge gold"><i class="fas fa-thumbtack"></i> Site default</span>' + (custom ? '<span class="xw-badge green">Custom</span>' : '');
      return '<article class="xcs-dcard' + (inUse ? ' is-current' : '') + (d.is_site_default ? ' is-site-default' : '') + '" data-design-id="' + d.id + '">' +
        '<button type="button" class="xcs-dcard-preview" data-cs-open-design="' + d.id + '" title="Open ' + esc(d.name) + ' in the canvas editor" aria-label="Open ' + esc(d.name) + '">' +
          miniPreviewHtml(d.config || {}) +
          '<span class="xcs-dcard-open">' + icon('fa-pen-ruler') + ' Open in editor</span>' +
        '</button>' +
        '<div class="xcs-dcard-body">' +
          '<div class="xcs-dcard-title"><strong title="' + esc(d.name) + '">' + esc(d.name) + '</strong>' +
            '<span class="xcs-dcard-tags">' + tags +
            (inUse ? '<span class="xw-badge blue">On canvas</span>' : '') + '</span></div>' +
          '<p class="xcs-dcard-desc">' + esc(d.description || 'No description yet — add one from the canvas editor.') + '</p>' +
          '<div class="xcs-dcard-meta">' +
            '<span>' + icon('fa-layer-group') + ' ' + num(d.layer_count, 0) + ' layers</span>' +
            '<span>' + icon('fa-crop-simple') + ' ' + esc(d.orientation === 'portrait' ? 'Portrait' : 'Landscape') + '</span>' +
            '<span>' + icon('fa-clock') + ' ' + esc(timeAgo(d.updated_at || d.created_at) || '—') + '</span>' +
          '</div>' +
          '<div class="xcs-dcard-actions">' +
            '<button type="button" class="xw-btn small" data-cs-open-design="' + d.id + '">' + icon('fa-pen-ruler') + (canEdit() ? ' Edit' : ' View') + '</button>' +
            '<button type="button" class="xw-btn ghost small" data-cs-use-design="' + d.id + '" title="Use this design to generate awards">' + icon('fa-users-viewfinder') + ' Generate</button>' +
            '<button type="button" class="xw-btn ghost small icon" data-cs-dupe-design="' + d.id + '" title="Duplicate as a new design" aria-label="Duplicate ' + esc(d.name) + '">' + icon('fa-clone') + '</button>' +
            (state.canSetDefault && !d.is_site_default ? '<button type="button" class="xw-btn ghost small icon" data-cs-default-design="' + d.id + '" title="Set as the default template" aria-label="Set ' + esc(d.name) + ' as default">' + icon('fa-thumbtack') + '</button>' : '') +
            (custom && !d.is_site_default ? '<button type="button" class="xw-btn ghost small icon xcs-danger-ghost" data-cs-del-design="' + d.id + '" title="Delete design" aria-label="Delete ' + esc(d.name) + '">' + icon('fa-trash') + '</button>' : '') +
          '</div>' +
        '</div>' +
      '</article>';
    }
    function paintDesignCards() {
      var grid = q('[data-cs-design-grid]', body);
      if (!grid) return;
      var needle = String(state.designQuery || '').trim().toLowerCase();
      var list = (state.designs || []).filter(function (d) { return designMatches(d, needle); });
      var countEl = q('[data-cs-design-count]', body);
      if (countEl) countEl.textContent = list.length + ' of ' + (state.designs || []).length + ' design' + ((state.designs || []).length === 1 ? '' : 's');
      if (!list.length) {
        grid.innerHTML = '<div class="xcs-gallery-empty">' + icon('fa-swatchbook') +
          '<strong>No designs match “' + esc(state.designQuery) + '”</strong>' +
          '<span>Try a different word, or clear the search to see every saved design.</span>' +
          '<button type="button" class="xw-btn ghost small" data-cs-design-clear>Clear search</button></div>';
        return;
      }
      grid.innerHTML = list.map(designCardHtml).join('');
      requestAnimationFrame(function () { paintMinis(grid); });
    }
    function greetingWord() {
      var h = new Date().getHours();
      if (h < 12) return 'Good morning';
      if (h < 17) return 'Good afternoon';
      return 'Good evening';
    }
    function renderDesigns() {
      var designs = state.designs || [];
      var customCount = designs.filter(function (d) { return !d.is_default; }).length;
      var defaultDesign = defaultBriefFromDesigns(designs);
      var userName = String((state.boot && state.boot.user_name) || '').trim();
      var firstName = userName.split(/[\s@._-]+/)[0] || '';
      var greet = greetingWord() + (firstName ? ', ' + firstName : '');
      body.innerHTML =
        '<div class="xcs-gallery">' +
          '<div class="xcs-gallery-head">' +
            '<div class="xcs-gallery-intro">' +
              '<div class="xcs-hero-greet">' +
                '<span class="xcs-hero-avatar">' + icon('fa-swatchbook') + '</span>' +
                '<div><span class="xw-eyebrow">Certificate Studio</span>' +
                '<h2>' + esc(greet) + ' — choose a design to start</h2></div>' +
              '</div>' +
              '<p><strong>' + designs.length + '</strong> certificate design' + (designs.length === 1 ? '' : 's') + ' ready to use — ' +
                (designs.length - customCount) + ' built-in presets and ' + customCount + ' custom. Open any design on the canvas to make it yours, duplicate a preset, or send one straight to bulk award generation.</p>' +
              '<div class="xcs-gallery-stats">' +
                '<span class="xcs-pill">' + icon('fa-swatchbook') + ' <strong>' + designs.length + '</strong> saved</span>' +
                '<span class="xcs-pill">' + icon('fa-gem') + ' <strong>' + (designs.length - customCount) + '</strong> presets</span>' +
                '<span class="xcs-pill">' + icon('fa-wand-magic-sparkles') + ' <strong>' + customCount + '</strong> custom</span>' +
                (defaultDesign ? '<span class="xcs-pill xcs-pill-default">' + icon('fa-thumbtack') + ' Default: <strong>' + esc(defaultDesign.name) + '</strong></span>' : '') +
              '</div>' +
            '</div>' +
            '<div class="xcs-gallery-controls">' +
              '<div class="xw-search xcs-gallery-search"><span class="xw-search-ico">' + icon('fa-magnifying-glass') + '</span>' +
                '<input class="xw-input" type="search" data-cs-design-q placeholder="Search ' + designs.length + ' designs…" value="' + esc(state.designQuery || '') + '" aria-label="Search designs"></div>' +
              (canEdit() ? '<button type="button" class="xw-btn" data-cs-new-design>' + icon('fa-plus') + ' New blank design</button>' +
                '<input type="file" accept="image/png,image/jpeg,image/webp" data-cs-upload-library hidden>' +
                '<button type="button" class="xw-btn ghost" data-cs-library-upload>' + icon('fa-file-arrow-up') + ' Upload &amp; design</button>' : '') +
            '</div>' +
          '</div>' +
          '<div class="xcs-gallery-bar"><span class="xw-muted xw-small" data-cs-design-count></span>' +
            '<span class="xw-muted xw-small">' + icon('fa-circle-info') + ' Built-in presets stay read-only — duplicate one to make it yours. A super admin can pin any design as the default template.</span></div>' +
          '<div class="xcs-gallery-grid" data-cs-design-grid></div>' +
        '</div>';
      paintDesignCards();
      paintChrome();
    }
    function designById(id) {
      var want = Number(id);
      return (state.designs || []).filter(function (d) { return Number(d.id) === want; })[0] || null;
    }
    function handleDesignAction(action, id) {
      var brief = designById(id);
      if (!brief) { toast('That design is no longer available. Refreshing…', 'warn'); refreshDesigns().then(renderDesigns).catch(toErr); return; }
      if (action === 'open') { openDesign(brief); return; }
      if (action === 'use') {
        state.gen = defaultGenState();
        state.gen.designSource = 'saved';
        state.gen.designId = brief.id;
        chooseSection('generate');
        return;
      }
      if (action === 'dupe') { duplicateNamedDesign(brief); return; }
      if (action === 'default') { setSiteDefault(brief); return; }
      if (action === 'del') { deleteNamedDesign(brief); return; }
    }
    /* ----- bulk award generation ------------------------------------------ */
    function defaultGenState() {
      var designs = state.designs || [];
      var pick = null;
      if (state.designId != null && !state.isDefault) pick = state.designId;
      if (pick == null) {
        var saved = designs.filter(function (d) { return !d.is_default; })[0] || designs[0];
        pick = saved ? saved.id : null;
      }
      var g = {
        designSource: 'saved', designId: pick, liveName: '', category: 'appreciation', custom: '',
        title: 'Certificate of Appreciation', titleTouched: false, reason: '', skipExisting: true,
        group: 'members', scope: 'group', q: '', recipients: [], count: 0, groupLabel: '',
        loading: false, selected: {}, result: null, _req: 0, _loadedGroup: ''
      };
      return g;
    }
    function currentGen() {
      if (!state.gen) state.gen = defaultGenState();
      return state.gen;
    }
    function autoGenTitle(gen) {
      gen = gen || currentGen();
      if (gen.category === 'custom') return String(gen.custom || '').trim() || 'Certificate of Recognition';
      return CATEGORY_TITLES[gen.category] || 'Certificate of Appreciation';
    }
    function genDisplayTitle(gen) {
      gen = gen || currentGen();
      var typed = String(gen.title || '').trim();
      if (gen.titleTouched && typed) return typed;
      return autoGenTitle(gen);
    }
    function genDesignLabel(gen) {
      gen = gen || currentGen();
      if (gen.designSource === 'live') return 'Live canvas' + (String(gen.liveName || '').trim() ? ': ' + String(gen.liveName).trim() : '');
      var d = designById(gen.designId);
      return d ? d.name : 'No saved design selected';
    }
    function genLiveConfig(gen) {
      return { config: clone(state.config || (state.boot && state.boot.designs && state.boot.designs[0] && state.boot.designs[0].config) || {}),
               name: String(gen.liveName || '').trim() || state.designName || 'Custom canvas' };
    }
    function genSelectedIds(gen) {
      gen = gen || currentGen();
      var seen = {}, ids = [];
      (gen.recipients || []).forEach(function (r) { if (gen.selected[r.id] && !seen[r.id]) { seen[r.id] = true; ids.push(r.id); } });
      Object.keys(gen.selected).forEach(function (k) {
        var id = Number(k);
        if (gen.selected[k] && !seen[id]) { seen[id] = true; ids.push(id); }
      });
      return ids;
    }
    function groupByKey(key) {
      var groups = (state.boot && state.boot.groups) || [];
      for (var i = 0; i < groups.length; i++) if (groups[i].key === key) return groups[i];
      return null;
    }
    function paintGenDesign() {
      var gen = currentGen();
      var d = designById(gen.designId);
      var live = gen.designSource === 'live';
      var pick = q('[data-gen-pick="design"]', body);
      if (pick) {
        pick.classList.toggle('is-live', live);
        var lab = q('[data-gen-design-label]', pick);
        if (lab) lab.textContent = live ? 'Live canvas' : (d ? d.name : 'Choose a design');
        var sub = q('[data-gen-design-sub]', pick);
        if (sub) sub.textContent = live ? 'Uses the canvas exactly as edited now — saved designs are untouched' : (d ? (d.layer_count + ' layers · ' + (d.is_site_default ? 'Site default' : (d.is_default ? 'Built-in preset' : 'Custom design'))) : 'Pick from your saved designs');
      }
      var toggle = q('[data-gen-live-toggle]', body);
      if (toggle) {
        toggle.innerHTML = live ? icon('fa-bookmark') + ' Use a saved design' : icon('fa-pen-ruler') + ' Use live canvas';
        toggle.classList.toggle('is-on', live);
      }
      var miniHost = q('[data-gen-design-mini]', body);
      if (miniHost) {
        if (!live && d) {
          miniHost.innerHTML = miniPreviewHtml(d.config || {});
          requestAnimationFrame(function () { paintMinis(miniHost); });
        } else {
          miniHost.innerHTML = miniPreviewHtml(state.config || (d && d.config) || {});
          requestAnimationFrame(function () { paintMinis(miniHost); });
        }
      }
      var liveFields = q('[data-gen-live-fields]', body);
      if (liveFields) liveFields.hidden = !live;
      var liveName = q('[data-gen-live-name]', body);
      if (liveName && document.activeElement !== liveName) liveName.value = gen.liveName || state.designName || '';
      var catBtn = q('[data-gen-pick="category"]', body);
      if (catBtn) {
        var catLabel = CATEGORY_TITLES[gen.category] || gen.category;
        if (gen.category === 'custom' && String(gen.custom || '').trim()) catLabel = String(gen.custom).trim();
        var cl = q('[data-gen-cat-label]', catBtn);
        if (cl) cl.textContent = catLabel;
      }
      var customWrap = q('[data-gen-custom-wrap]', body);
      if (customWrap) customWrap.hidden = gen.category !== 'custom';
      var customInput = q('[data-gen-custom]', body);
      if (customInput && document.activeElement !== customInput) customInput.value = gen.custom || '';
      var titleInput = q('[data-gen-title]', body);
      if (titleInput && document.activeElement !== titleInput) titleInput.value = genDisplayTitle(gen);
      var reasonInput = q('[data-gen-reason]', body);
      if (reasonInput && document.activeElement !== reasonInput) reasonInput.value = gen.reason || '';
      var skipInput = q('[data-gen-skip]', body);
      if (skipInput) skipInput.checked = gen.skipExisting !== false;
      paintGenGroup();
    }
    function paintGenGroup() {
      var gen = currentGen();
      var meta = groupByKey(gen.group);
      var btn = q('[data-gen-pick="group"]', body);
      if (btn) {
        var gl = q('[data-gen-group-label]', btn);
        if (gl) gl.textContent = (meta && meta.label) || gen.groupLabel || gen.group;
        var gs = q('[data-gen-group-sub]', btn);
        if (gs) gs.textContent = (meta ? (meta.count + ' profiles') : '') + ((meta && meta.description) ? ' · ' + meta.description : '');
      }
      qa('[data-gen-scope]', body).forEach(function (el) {
        var active = el.getAttribute('data-gen-scope') === gen.scope;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      paintGenerateSummary();
    }
    function paintGenerateSummary() {
      var gen = currentGen();
      var ids = genSelectedIds(gen);
      var total = gen.scope === 'selected' ? ids.length : (gen.count || 0);
      var sum = q('[data-gen-summary]', body);
      if (sum) {
        var design = gen.designSource === 'live' ? (genLiveConfig(gen).name + ' (live canvas)') : genDesignLabel(gen);
        var grp = (groupByKey(gen.group) || {}).label || gen.groupLabel || gen.group;
        sum.innerHTML =
          '<div class="xcs-summary-count"><span class="xcs-summary-num">' + total + '</span><span>recipient' + (total === 1 ? '' : 's') +
            (gen.scope === 'selected' ? ' selected' : ' in ' + esc(grp)) + '</span></div>' +
          '<ul class="xcs-summary-list">' +
            '<li>' + icon('fa-award') + '<span><strong>' + esc(genDisplayTitle(gen)) + '</strong><small>' + esc(gen.category === 'custom' ? 'Custom category' : (gen.category + ' · ' + (CATEGORY_TITLES[gen.category] || ''))) + '</small></span></li>' +
            '<li>' + icon('fa-palette') + '<span><strong>' + esc(design) + '</strong><small>Design used for this batch</small></span></li>' +
          '</ul>';
      }
      var btn = q('[data-gen-generate]', body);
      if (btn && !btn.classList.contains('is-busy')) {
        btn.innerHTML = icon('fa-wand-magic-sparkles') + ' Generate ' + (total || '') + ' certificate' + (total === 1 ? '' : 's');
        btn.disabled = total <= 0 || (gen.designSource === 'saved' && !designById(gen.designId));
      }
      var metaBox = q('[data-gen-people-meta]', body);
      if (metaBox) {
        if (gen.loading) metaBox.innerHTML = '<span class="xw-muted xw-small">' + icon('fa-spinner fa-spin') + ' Loading profiles…</span>';
        else if (gen.scope === 'selected') {
          metaBox.innerHTML = '<span class="xcs-pill">' + icon('fa-user-check') + ' <strong>' + ids.length + '</strong> selected</span>' +
            '<span class="xw-muted xw-small">' + ((gen.q || '').trim() ? 'Search results filtered' : ('Showing ' + Math.min(300, gen.recipients.length) + ' of ' + gen.count)) + '</span>' +
            '<span class="xcs-meta-actions">' +
              '<button type="button" class="xcs-link" data-gen-selectall>' + icon('fa-check-double') + ' Select all shown</button>' +
              (ids.length ? '<button type="button" class="xcs-link" data-gen-clear>Clear</button>' : '') +
            '</span>';
        } else {
          metaBox.innerHTML = '<span class="xcs-pill green">' + icon('fa-users') + ' All <strong>' + gen.count + '</strong> profile' + (gen.count === 1 ? '' : 's') + '</span>' +
            '<span class="xw-muted xw-small">' + ((gen.q || '').trim() ? 'Search only filters this preview — the whole group still receives the award.' : ('Every active profile in ' + esc((groupByKey(gen.group) || {}).label || gen.group) + ' gets a certificate.')) + '</span>';
        }
      }
    }
    function peopleRowsHtml(gen) {
      if (gen.loading) return skeleton(3);
      if (!gen.recipients.length) {
        return '<div class="xcs-people-empty">' + icon('fa-user-slash') + '<strong>No profiles found</strong><span>Try a different search word or choose another group.</span></div>';
      }
      var selectable = gen.scope === 'selected';
      var rows = gen.recipients.slice(0, 300).map(function (r) {
        var checked = !!gen.selected[r.id];
        var sub = [r.kind_label || r.kind, r.department, r.matric_number].filter(Boolean).join(' · ');
        var extra = [r.office || r.role_title, r.level ? 'Level ' + r.level : ''].filter(Boolean).join(' · ');
        var inner = '<span class="xcs-avatar" aria-hidden="true">' + esc(initials(r.name || r.email)) + '</span>' +
          '<span class="xcs-person-txt"><strong>' + esc(r.name || r.email) + '</strong><small>' + esc(r.email) + '</small>' +
          (sub ? '<small class="xcs-person-sub">' + esc(sub) + '</small>' : '') +
          (extra ? '<small class="xcs-person-sub">' + esc(extra) + '</small>' : '') + '</span>';
        if (selectable) {
          return '<label class="xcs-person is-selectable' + (checked ? ' is-checked' : '') + '">' +
            '<input type="checkbox" data-gen-person="' + r.id + '"' + (checked ? ' checked' : '') + '>' + inner +
            '<span class="xcs-person-state">' + (checked ? icon('fa-circle-check') : '') + '</span></label>';
        }
        return '<div class="xcs-person is-preview" data-gen-person-row="' + r.id + '">' + inner +
          '<span class="xw-badge green xcs-person-badge">' + icon('fa-check') + ' Will receive</span></div>';
      }).join('');
      var note = gen.count > gen.recipients.length
        ? '<p class="xcs-people-note">' + icon('fa-circle-info') + ' Showing ' + gen.recipients.length + ' of ' + gen.count + ' matching profiles — refine with search to find someone specific.</p>'
        : '';
      return rows + note;
    }
    function paintGenPeople() {
      var gen = currentGen();
      var host = q('[data-gen-people]', body);
      if (host) host.innerHTML = peopleRowsHtml(gen);
      var qInput = q('[data-gen-q]', body);
      if (qInput && document.activeElement !== qInput) qInput.value = gen.q || '';
      paintGenerateSummary();
    }
    function loadGenRecipients() {
      var gen = currentGen();
      var req = ++gen._req;
      gen.loading = true;
      gen._loadedGroup = gen.group;
      paintGenPeople();
      return api('/admin/islam/certificate-recipients?group=' + enc(gen.group) + '&q=' + enc((gen.q || '').trim()) + '&limit=300')
        .then(function (data) {
          if (req !== gen._req) return;
          gen.loading = false;
          gen.recipients = data.results || [];
          gen.count = data.count != null ? data.count : gen.recipients.length;
          gen.groupLabel = data.group_label || gen.groupLabel;
          var start = gen.recipients[0];
          if (start && !gen.reason && gen._groupChanged) { /* keep reason user-authored */ }
          paintGenGroup();
          paintGenPeople();
          paintChrome();
        }).catch(function (err) {
          if (req !== gen._req) return;
          gen.loading = false;
          gen.recipients = [];
          paintGenPeople();
          XW.errorModal(err, { title: 'Profiles could not load' });
        });
    }
    function renderGenerate() {
      var gen = currentGen();
      var groups = (state.boot && state.boot.groups) || [];
      var cats = (state.boot && state.boot.categories) || [];
      var catLabel = gen.category === 'custom' && String(gen.custom || '').trim() ? String(gen.custom).trim() : (CATEGORY_TITLES[gen.category] || gen.category);
      body.innerHTML =
        '<div class="xcs-gen">' +
          '<div class="xcs-gen-grid">' +
            '<section class="xcs-card">' +
              '<div class="xcs-card-head"><span class="xcs-step">1</span><div><h3>Design &amp; award details</h3>' +
                '<p>Choose a saved design or use the live canvas, then name the award.</p></div></div>' +
              '<div class="xcs-card-body">' +
                '<div class="xw-field"><label>Award design</label>' +
                  '<div class="xcs-pick-row">' +
                    '<button type="button" class="xw-picker-trigger xcs-pick" data-gen-pick="design" aria-haspopup="dialog">' +
                      '<span class="ico">' + icon('fa-palette') + '</span><span class="txt"><small>Saved design</small><strong data-gen-design-label>Choose a design</strong><small data-gen-design-sub></small></span>' +
                      '<span class="chev">' + icon('fa-chevron-down') + '</span></button>' +
                    '<button type="button" class="xw-btn ghost small xcs-live-toggle" data-gen-live-toggle>' + icon('fa-pen-ruler') + ' Use live canvas</button>' +
                  '</div>' +
                  '<div class="xcs-gen-mini" data-gen-design-mini></div>' +
                '</div>' +
                '<div class="xcs-gen-live" data-gen-live-fields hidden>' +
                  '<div class="xw-field"><label>Label stored on this batch (design name)</label>' +
                    '<input class="xw-input" type="text" data-gen-live-name maxlength="120" value="' + esc(gen.liveName || state.designName || '') + '" placeholder="e.g. Appreciation — gold edition"></div>' +
                  '<p class="xcs-hint">' + icon('fa-circle-info') + ' Generates from the canvas exactly as it looks now without saving or overwriting any design. ' +
                    '<button type="button" class="xcs-link" data-gen-open-canvas>Open the canvas editor</button> to keep editing, or save it as a new named design first.</p>' +
                '</div>' +
                '<div class="xcs-form-2">' +
                  '<div class="xw-field"><label>Award category</label>' +
                    '<button type="button" class="xw-picker-trigger xcs-pick" data-gen-pick="category" aria-haspopup="dialog">' +
                      '<span class="ico">' + icon('fa-award') + '</span><span class="txt"><small>Category</small><strong data-gen-cat-label>' + esc(catLabel) + '</strong></span>' +
                      '<span class="chev">' + icon('fa-chevron-down') + '</span></button></div>' +
                  '<div class="xw-field" data-gen-custom-wrap hidden><label>Custom category name</label>' +
                    '<input class="xw-input" type="text" data-gen-custom maxlength="80" value="' + esc(gen.custom || '') + '" placeholder="e.g. Certificate of Leadership"></div>' +
                '</div>' +
                '<div class="xw-field"><label for="xcsGenTitle">Certificate title</label>' +
                  '<input class="xw-input" id="xcsGenTitle" type="text" data-gen-title maxlength="120" value="' + esc(genDisplayTitle(gen)) + '">' +
                  '<span class="hint">Printed on every certificate and recorded on each recipient’s profile. Edit it freely — e.g. “Certificate of Appreciation” or “Certificate of Service”.</span></div>' +
                '<div class="xw-field"><label for="xcsGenReason">Citation / reason <span class="xw-muted">(optional)</span></label>' +
                  '<textarea class="xw-textarea" id="xcsGenReason" data-gen-reason rows="3" maxlength="1200" placeholder="e.g. For outstanding service as an Islamiyya tutor during the 2026 session.">' + esc(gen.reason || '') + '</textarea>' +
                  '<span class="hint">Shown on the public showcase card and stored with each award.</span></div>' +
                '<label class="xw-check xcs-skip"><input type="checkbox" data-gen-skip' + (gen.skipExisting !== false ? ' checked' : '') + '> ' +
                  'Skip profiles who already hold this exact award <span class="xw-muted">(same title + category, not revoked)</span></label>' +
              '</div>' +
            '</section>' +
            '<section class="xcs-card">' +
              '<div class="xcs-card-head"><span class="xcs-step">2</span><div><h3>Recipients from profiles</h3>' +
                '<p>Pull names, emails, departments and offices straight from member profiles.</p></div></div>' +
              '<div class="xcs-card-body">' +
                '<div class="xw-field"><label>Profile group</label>' +
                  '<button type="button" class="xw-picker-trigger xcs-pick" data-gen-pick="group" aria-haspopup="dialog">' +
                    '<span class="ico">' + icon('fa-users') + '</span><span class="txt"><small>Recipient group</small><strong data-gen-group-label></strong><small data-gen-group-sub></small></span>' +
                    '<span class="chev">' + icon('fa-chevron-down') + '</span></button></div>' +
                '<div class="xcs-scope-row" role="group" aria-label="Recipient scope">' +
                  '<button type="button" class="xcs-scope" data-gen-scope="group" aria-pressed="true">' +
                    '<span class="xcs-scope-ico">' + icon('fa-users') + '</span><strong>Whole group</strong><small>Every active profile in this group</small></button>' +
                  '<button type="button" class="xcs-scope" data-gen-scope="selected" aria-pressed="false">' +
                    '<span class="xcs-scope-ico">' + icon('fa-user-check') + '</span><strong>Pick people</strong><small>Choose specific profiles from the list</small></button>' +
                '</div>' +
                '<div class="xw-search"><span class="xw-search-ico">' + icon('fa-magnifying-glass') + '</span>' +
                  '<input class="xw-input" type="search" data-gen-q placeholder="Search this group by name, email, matric or department…" value="' + esc(gen.q || '') + '" aria-label="Search profiles in this group"></div>' +
                '<div class="xcs-people-meta" data-gen-people-meta></div>' +
                '<div class="xcs-people" data-gen-people></div>' +
              '</div>' +
            '</section>' +
          '</div>' +
          '<div class="xcs-gen-submit">' +
            '<div class="xcs-gen-summary" data-gen-summary></div>' +
            '<div class="xcs-gen-actions">' +
              '<button type="button" class="xw-btn ghost" data-gen-reset>' + icon('fa-rotate-left') + ' Reset form</button>' +
              '<button type="button" class="xw-btn gold" data-gen-generate>' + icon('fa-wand-magic-sparkles') + ' Generate certificates</button>' +
            '</div>' +
          '</div>' +
          '<div data-gen-result></div>' +
        '</div>';
      paintGenDesign();
      paintGenGroup();
      paintGenPeople();
      paintGenResult();
      loadGenRecipients();
      paintChrome();
    }
    function paintGenResult() {
      var host = q('[data-gen-result]', body);
      if (!host) return;
      var gen = currentGen();
      var res = gen.result;
      if (!res) { host.innerHTML = ''; return; }
      var certs = res.certificates || [];
      var ids = certs.map(function (c) { return c.id; });
      var skipped = res.skipped_rows || [];
      host.innerHTML =
        '<section class="xcs-result card-reveal">' +
          '<div class="xcs-result-head">' +
            '<span class="xcs-result-ico">' + icon('fa-circle-check') + '</span>' +
            '<div><span class="xw-eyebrow">Batch generated · pending verification</span>' +
              '<h3>' + res.created + ' certificate' + (res.created === 1 ? '' : 's') + ' created for ' + esc(res.group_label || res.group) + '</h3>' +
              '<p><strong>' + esc(res.title) + '</strong> · ' + esc(res.category_label || res.category) + ' · design: ' + esc(res.design_name || '—') +
                ' · batch <code>' + esc(res.batch_id || '') + '</code></p></div>' +
          '</div>' +
          '<div class="xcs-result-stats">' +
            '<span class="xcs-stat green">' + icon('fa-file-circle-plus') + ' <strong>' + res.created + '</strong> created</span>' +
            '<span class="xcs-stat amber">' + icon('fa-hourglass-half') + ' <strong>' + res.created + '</strong> awaiting verification</span>' +
            '<span class="xcs-stat">' + icon('fa-forward') + ' <strong>' + res.skipped + '</strong> skipped</span>' +
          '</div>' +
          (certs.length ? '<div class="xcs-result-people">' + certs.slice(0, 18).map(function (c) {
            var o = c.owner || {};
            return '<span class="xcs-result-chip" title="' + esc(c.number) + '"><span class="xcs-avatar sm">' + esc(initials(o.name || c.user || '')) + '</span>' +
              '<span><strong>' + esc(o.name || c.user || 'Recipient') + '</strong><small>' + esc(c.number) + '</small></span></span>';
          }).join('') + (certs.length > 18 ? '<span class="xcs-stat">+' + (certs.length - 18) + ' more</span>' : '') + '</div>' : '') +
          (skipped.length ? '<details class="xcs-details xcs-skips"><summary>' + icon('fa-forward') + ' ' + res.skipped + ' skipped profile' + (res.skipped === 1 ? '' : 's') + '</summary>' +
            '<ul>' + skipped.map(function (s) { return '<li><strong>' + esc(s.name || ('#' + s.id)) + '</strong> — ' + esc(s.reason || 'skipped') + '</li>'; }).join('') + '</ul></details>' : '') +
          '<div class="xcs-result-actions">' +
            '<button type="button" class="xw-btn" data-gen-goto-verify' + (ids.length ? '' : ' disabled') + '>' + icon('fa-clipboard-check') + ' Verify &amp; publish these ' + ids.length + '</button>' +
            (ids.length ? '<button type="button" class="xw-btn ghost" data-gen-export="pdf">' + icon('fa-file-pdf') + ' Export batch PDF</button>' +
              '<button type="button" class="xw-btn ghost" data-gen-export="zip">' + icon('fa-file-zipper') + ' Export batch ZIP</button>' : '') +
          '</div>' +
          '<p class="xcs-hint">' + icon('fa-circle-info') + ' Awards stay pending and are not visible on profiles or the public showcase until verified. Publishing is done by the ICT Officer in Verify &amp; publish.</p>' +
        '</section>';
    }
    function generateAwards(btn) {
      var gen = currentGen();
      var title = genDisplayTitle(gen);
      if (!title) { toast('Enter a certificate title.', 'warn'); return; }
      if (gen.category === 'custom' && !String(gen.custom || '').trim()) {
        toast('Enter a name for the custom award category.', 'warn');
        return;
      }
      if (gen.designSource === 'saved' && !designById(gen.designId)) {
        toast('Choose a saved design, or switch to the live canvas.', 'warn');
        return;
      }
      var payload = {
        group: gen.group,
        design_id: gen.designSource === 'saved' ? gen.designId : null,
        category: gen.category,
        title: title,
        reason: String(gen.reason || '').trim(),
        skip_existing: gen.skipExisting !== false
      };
      if (gen.category === 'custom') {
        payload.custom_category = String(gen.custom || '').trim();
        payload.category_custom = payload.custom_category;
      }
      if (gen.designSource === 'live') {
        payload.config = genLiveConfig(gen).config;
        payload.design_name = genLiveConfig(gen).name;
      }
      if (gen.scope === 'selected') {
        var ids = genSelectedIds(gen);
        if (!ids.length) { toast('Select at least one profile, or switch to Whole group.', 'warn'); return; }
        payload.user_ids = ids;
      }
      XW.setBusy(btn, true, 'Generating…');
      api('/admin/islam/certificate-awards/generate', { method: 'POST', body: payload }).then(function (data) {
        gen.result = data;
        paintGenResult();
        paintGenerateSummary();
        toast(data.created + ' certificate' + (data.created === 1 ? '' : 's') + ' generated and queued for verification.', 'success');
      }).catch(toErr).then(function () { XW.setBusy(btn, false); paintGenerateSummary(); });
    }
    /* ----- verify, publish & export ---------------------------------------- */
    function defaultVer() {
      return {
        status: '', kind: 'award', published: '', q: '', rows: [], count: 0,
        loading: false, selected: {}, _req: 0, loaded: false
      };
    }
    function currentVer() {
      if (!state.ver) state.ver = defaultVer();
      return state.ver;
    }
    function canPublish() { return !!(state.boot && state.boot.can_publish); }

    function openCertPreview(cert, btn) {
      revokeBlobs();
      var handle = XW.openModal({
        title: 'Certificate preview', subtitle: (cert.title || 'Certificate') + ' · ' + (cert.number || ''), size: 'xl',
        body: '<div class="xcs-pdfwrap"><div class="xcs-pdf-load"><i class="fas fa-spinner fa-spin"></i><span>Rendering certificate PDF…</span></div></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Close</button>' +
          (cert.ready_to_download
            ? '<button type="button" class="xw-btn" data-cs-certdl>' + icon('fa-download') + ' Download PDF</button>'
            : '<span class="xw-muted xcs-foot-note">' + icon('fa-lock') + ' Download unlocks after verification' + (cert.kind === 'award' ? '' : ' (dual sign-off)') + '.</span>')
      });
      XW.setBusy(btn, true, 'Loading…');
      XW.apiBlob('/admin/islam/certificate/' + cert.id + '/preview').then(function (blob) {
        var url = URL.createObjectURL(blob);
        state.blobUrls.push(url);
        var wrap = q('.xcs-pdfwrap', handle.body);
        if (wrap) {
          wrap.innerHTML = '';
          var frame = document.createElement('iframe');
          frame.className = 'xcs-pdf'; frame.title = 'Certificate PDF';
          frame.src = url + '#view=FitH&toolbar=1';
          wrap.appendChild(frame);
        }
        var dl = q('[data-cs-certdl]', handle.overlay);
        if (dl) dl.onclick = function () { downloadCert(cert, dl); };
      }).catch(function (err) {
        try { handle.close(); } catch (e) {}
        XW.errorModal(err, { title: 'Certificate preview could not be generated' });
      }).then(function () { XW.setBusy(btn, false); });
    }
    function downloadCert(cert, btn) {
      XW.setBusy(btn, true, 'Preparing…');
      XW.apiBlob('/admin/islam/certificate/' + cert.id + '/download').then(function (blob) {
        var url = URL.createObjectURL(blob);
        state.blobUrls.push(url);
        var a = document.createElement('a');
        a.href = url; a.download = safeFile((cert.number || 'certificate') + '-' + ((cert.owner && cert.owner.name) || 'recipient'), 'certificate') + '.pdf';
        document.body.appendChild(a); a.click(); a.remove();
        toast('Downloading ' + cert.number + '.pdf', 'success');
      }).catch(toErr).then(function () { XW.setBusy(btn, false); });
    }
    function exportCertificates(ids, fmt, btn, label) {
      if (!ids || !ids.length) { toast('Select at least one certificate to export.', 'warn'); return; }
      var ext = fmt === 'zip' ? 'zip' : (fmt === 'csv' ? 'csv' : 'pdf');
      XW.setBusy(btn, true, 'Exporting…');
      XW.apiBlob('/admin/islam/certificate-awards/export', {
        method: 'POST', body: { ids: ids, format: fmt }
      }).then(function (blob) {
        var url = URL.createObjectURL(blob);
        state.blobUrls.push(url);
        var a = document.createElement('a');
        a.href = url; a.download = 'namets-certificates.' + ext;
        document.body.appendChild(a); a.click(); a.remove();
        toast('Exported ' + ids.length + ' certificate' + (ids.length === 1 ? '' : 's') + ' as ' + (label || ext.toUpperCase()) + '.', 'success');
      }).catch(toErr).then(function () { XW.setBusy(btn, false); });
    }

    function verSelectedIds() {
      var ver = currentVer();
      return (ver.rows || []).filter(function (r) { return ver.selected[r.id]; }).map(function (r) { return r.id; });
    }
    function verRowById(id) {
      var ver = currentVer();
      for (var i = 0; i < ver.rows.length; i++) if (ver.rows[i].id === Number(id)) return ver.rows[i];
      return null;
    }
    function verFilterLabel(kind) {
      var ver = currentVer();
      if (kind === 'status') return ver.status ? (ver.status.charAt(0).toUpperCase() + ver.status.slice(1)) : 'All statuses';
      if (kind === 'kind') return ver.kind === 'award' ? 'Awards' : (ver.kind === 'module' || ver.kind === 'path' || ver.kind === 'final' ? 'Study Hub' : 'All kinds');
      if (kind === 'published') return ver.published === 'published' ? 'Published' : (ver.published === 'unpublished' ? 'Not published' : 'Any visibility');
      return '';
    }
    function verStatusTone(status) {
      return status === 'approved' ? 'green' : (status === 'pending' ? 'amber' : (status === 'rejected' ? 'red' : 'grey'));
    }
    function certActionsHtml(c) {
      var ver = currentVer();
      var isAward = c.is_award || (c.kind || '') === 'award';
      var approved = c.status === 'approved';
      var html = '<button type="button" class="xw-btn ghost small icon" data-ver-preview="' + c.id + '" title="Preview certificate PDF" aria-label="Preview ' + esc(c.number) + '">' + icon('fa-eye') + '</button>';
      html += '<button type="button" class="xw-btn ghost small icon" data-ver-download="' + c.id + '" title="' + (c.ready_to_download ? 'Download PDF' : 'Download unlocks after verification') + '" aria-label="Download ' + esc(c.number) + '"' + (c.ready_to_download ? '' : ' disabled') + '>' + icon('fa-download') + '</button>';
      if (isAward) {
        if (c.status === 'pending') {
          html += '<button type="button" class="xw-btn small xcs-approve-btn" data-ver-decide="approve" data-ver-id="' + c.id + '">' + icon('fa-check') + ' Approve</button>';
          html += '<button type="button" class="xw-btn ghost small xcs-danger-ghost" data-ver-decide="reject" data-ver-id="' + c.id + '">' + icon('fa-xmark') + ' Reject</button>';
        } else if (approved) {
          html += '<button type="button" class="xw-btn ghost small xcs-danger-ghost" data-ver-decide="revoke" data-ver-id="' + c.id + '" title="Revoke this award">' + icon('fa-ban') + ' Revoke</button>';
        }
      }
      if (approved && canPublish()) {
        html += c.is_published
          ? '<button type="button" class="xw-btn ghost small" data-ver-publish="0" data-ver-id="' + c.id + '" title="Remove from public showcase">' + icon('fa-eye-slash') + ' Unpublish</button>'
          : '<button type="button" class="xw-btn gold small" data-ver-publish="1" data-ver-id="' + c.id + '" title="Publish to profile + public showcase">' + icon('fa-bullhorn') + ' Publish</button>';
      }
      return html;
    }
    function certRowHtml(c) {
      var ver = currentVer();
      var o = c.owner || {};
      var isAward = c.is_award || (c.kind || '') === 'award';
      var checked = !!ver.selected[c.id];
      var title = c.title || c.award_title || (isAward ? 'Award certificate' : 'Study Hub certificate');
      var metaBits = [];
      if (c.category_label && isAward) metaBits.push(c.category_label);
      if (c.group_label && isAward) metaBits.push(c.group_label);
      if (c.design_name) metaBits.push('Design: ' + c.design_name);
      if (!isAward) {
        if (c.level_title) metaBits.push(c.level_title);
        if (c.module) metaBits.push(c.module);
        if (c.path) metaBits.push(c.path);
      }
      var sub = [o.email, o.matric_number, o.department].filter(Boolean).join(' · ');
      var office = [o.office, o.role_title].filter(Boolean).join(' · ');
      var issued = c.issued_at || c.created_at;
      return '<article class="xcs-crow' + (checked ? ' is-selected' : '') + '" data-ver-row="' + c.id + '">' +
        '<label class="xcs-crow-check" title="Select certificate"><input type="checkbox" data-ver-pick="' + c.id + '" aria-label="Select ' + esc(c.number) + '"' + (checked ? ' checked' : '') + '></label>' +
        '<div class="xcs-crow-who">' +
          '<span class="xcs-avatar" aria-hidden="true">' + esc(initials(o.name || c.user || '?')) + '</span>' +
          '<span class="xcs-crow-who-txt"><strong>' + esc(o.name || c.user || 'Recipient') + '</strong>' +
            (sub ? '<small>' + esc(sub) + '</small>' : '') +
            (office ? '<small>' + icon('fa-user-tie') + ' ' + esc(office) + '</small>' : '') +
          '</span>' +
        '</div>' +
        '<div class="xcs-crow-cert">' +
          '<div class="xcs-crow-title"><strong>' + esc(title) + '</strong>' +
            (isAward ? '<span class="xw-badge gold">Award</span>' : '<span class="xw-badge blue">Study Hub</span>') + '</div>' +
          '<div class="xcs-crow-meta"><code>' + esc(c.number) + '</code>' + (metaBits.length ? ' · ' + esc(metaBits.join(' · ')) : '') + '</div>' +
          (c.reason ? '<p class="xcs-crow-reason">“' + esc(String(c.reason).slice(0, 180)) + (String(c.reason).length > 180 ? '…' : '') + '”</p>' : '') +
          (isAward ? '' : '<div class="xcs-crow-note">' + icon('fa-stamp') + ' Study Hub dual sign-off (Wakeel + Secretary General)</div>') +
        '</div>' +
        '<div class="xcs-crow-status">' +
          '<span class="xw-badge ' + verStatusTone(c.status) + '">' + esc(c.status || 'pending') + '</span>' +
          (c.status === 'approved'
            ? (c.is_published
              ? '<span class="xw-badge green xcs-pub-badge">' + icon('fa-globe') + ' Published</span>'
              : '<span class="xw-badge grey xcs-pub-badge">' + icon('fa-eye-slash') + ' Not published</span>')
            : '<span class="xcs-pub-muted">' + (c.is_published ? 'Published' : '—') + '</span>') +
          '<small class="xcs-crow-date">' + icon('fa-clock') + ' ' + esc(issued ? (fmtDate(issued) || '') : '—') + '</small>' +
        '</div>' +
        '<div class="xcs-crow-actions">' + certActionsHtml(c) + '</div>' +
      '</article>';
    }
    function verBulkCounts() {
      var ver = currentVer();
      var sel = ver.rows.filter(function (r) { return ver.selected[r.id]; });
      var awardSel = sel.filter(function (r) { return r.is_award || r.kind === 'award'; });
      return {
        all: sel.length,
        pending: awardSel.filter(function (r) { return r.status === 'pending'; }).length,
        approved: awardSel.filter(function (r) { return r.status === 'approved'; }).length,
        pub: sel.filter(function (r) { return r.status === 'approved' && !r.is_published; }).length,
        unpub: sel.filter(function (r) { return r.is_published; }).length,
        ids: sel.map(function (r) { return r.id; })
      };
    }
    function paintVerify() {
      var ver = currentVer();
      qa('[data-ver-filter]', body).forEach(function (el) {
        var key = el.getAttribute('data-ver-filter');
        var lbl = q('[data-ver-label]', el);
        if (lbl) lbl.textContent = verFilterLabel(key);
      });
      var count = q('[data-ver-count]', body);
      if (count) count.textContent = ver.loading ? 'Loading certificates…' : (ver.rows.length + (ver.rows.length === 1 ? ' certificate' : ' certificates') + (ver.count > ver.rows.length ? ' (showing first ' + ver.rows.length + ')' : ''));
      var qInput = q('[data-ver-q]', body);
      if (qInput && document.activeElement !== qInput) qInput.value = ver.q || '';
      var bulk = q('[data-ver-bulk]', body);
      if (bulk) {
        var bc = verBulkCounts();
        var n = ver.rows.length;
        var expIds = bc.ids.length ? bc.ids : ver.rows.map(function (r) { return r.id; });
        var expLabel = bc.ids.length ? ('selected (' + bc.all + ')') : ('shown (' + n + ')');
        bulk.innerHTML =
          '<div class="xcs-bulk-info">' +
            '<label class="xw-check xcs-bulk-all"><input type="checkbox" data-ver-pick-all' + (n && bc.all === n ? ' checked' : '') + (n ? '' : ' disabled') + '> <span>' + (bc.all ? bc.all + ' selected' : 'Select all shown') + '</span></label>' +
          '</div>' +
          '<div class="xcs-bulk-actions">' +
            '<button type="button" class="xw-btn small xcs-approve-btn" data-ver-bulk-decide="approve"' + (bc.pending ? '' : ' disabled') + '>' + icon('fa-check-double') + ' Approve' + (bc.pending ? ' (' + bc.pending + ')' : '') + '</button>' +
            '<button type="button" class="xw-btn ghost small xcs-danger-ghost" data-ver-bulk-decide="reject"' + (bc.pending ? '' : ' disabled') + '>' + icon('fa-xmark') + ' Reject</button>' +
            '<button type="button" class="xw-btn ghost small xcs-danger-ghost" data-ver-bulk-decide="revoke"' + (bc.approved ? '' : ' disabled') + '>' + icon('fa-ban') + ' Revoke</button>' +
            (canPublish()
              ? '<span class="xcs-bulk-sep" aria-hidden="true"></span>' +
                '<button type="button" class="xw-btn gold small" data-ver-bulk-publish="1"' + (bc.pub ? '' : ' disabled') + '>' + icon('fa-bullhorn') + ' Publish' + (bc.pub ? ' (' + bc.pub + ')' : '') + '</button>' +
                '<button type="button" class="xw-btn ghost small" data-ver-bulk-publish="0"' + (bc.unpub ? '' : ' disabled') + '>' + icon('fa-eye-slash') + ' Unpublish</button>'
              : '') +
            '<span class="xcs-bulk-sep" aria-hidden="true"></span>' +
            '<button type="button" class="xw-btn ghost small" data-ver-export="pdf"' + (expIds.length ? '' : ' disabled') + ' title="Export ' + esc(expLabel) + ' as a merged PDF">' + icon('fa-file-pdf') + ' PDF</button>' +
            '<button type="button" class="xw-btn ghost small" data-ver-export="zip"' + (expIds.length ? '' : ' disabled') + ' title="Export ' + esc(expLabel) + ' as a ZIP of PDFs">' + icon('fa-file-zipper') + ' ZIP</button>' +
            '<button type="button" class="xw-btn ghost small" data-ver-export="csv"' + (expIds.length ? '' : ' disabled') + ' title="Export ' + esc(expLabel) + ' as CSV">' + icon('fa-file-csv') + ' CSV</button>' +
            '<span class="xw-muted xcs-export-note">' + icon('fa-circle-info') + ' Export ' + esc(expLabel) + '</span>' +
          '</div>';
      }
      var stats = q('[data-ver-stats]', body);
      if (stats) {
        var rows = ver.rows || [];
        var cnt = { pending: 0, approved: 0, published: 0, ready: 0 };
        rows.forEach(function (r) {
          if (r.status === 'pending') cnt.pending += 1;
          if (r.status === 'approved') cnt.approved += 1;
          if (r.status === 'approved' && r.is_published) cnt.published += 1;
          if (r.ready_to_download) cnt.ready += 1;
        });
        stats.innerHTML =
          '<span class="xcs-stat amber">' + icon('fa-hourglass-half') + ' <strong>' + cnt.pending + '</strong> pending</span>' +
          '<span class="xcs-stat green">' + icon('fa-circle-check') + ' <strong>' + cnt.approved + '</strong> approved</span>' +
          '<span class="xcs-stat blue">' + icon('fa-globe') + ' <strong>' + cnt.published + '</strong> published</span>' +
          '<span class="xcs-stat">' + icon('fa-download') + ' <strong>' + cnt.ready + '</strong> download-ready</span>';
      }
      var host = q('[data-ver-list]', body);
      if (host) {
        if (!canManage()) {
          host.innerHTML = '<div class="xcs-gallery-empty">' + icon('fa-lock') +
            '<strong>Verification desk needs certificate manager access</strong>' +
            '<span>Your account can explore and preview designs, but verifying, publishing and exporting certificates is limited to certificate managers and the ICT Officer.</span></div>';
        } else if (ver.loading) {
          host.innerHTML = skeleton(4);
        } else if (!ver.rows.length) {
          host.innerHTML = '<div class="xcs-gallery-empty">' + icon('fa-clipboard-check') +
            '<strong>No certificates match these filters</strong>' +
            '<span>' + (ver.kind === 'award' ? 'Generate awards from the Generate section, or widen the filters above to see Study Hub certificates too.' : 'Try clearing the search or changing the filters above.') + '</span>' +
            '<button type="button" class="xw-btn ghost small" data-ver-refresh>' + icon('fa-rotate') + ' Refresh</button></div>';
        } else {
          host.innerHTML = ver.rows.map(certRowHtml).join('');
        }
      }
      if (state.boot && state.section === 'verify') paintChrome();
    }
    function renderVerify() {
      var ver = currentVer();
      body.innerHTML =
        '<div class="xcs-ver">' +
          '<div class="xcs-ver-top">' +
            '<div class="xcs-ver-intro"><span class="xw-eyebrow">Verification desk</span>' +
              '<h2>Verify awards, publish to profiles &amp; showcase</h2>' +
              '<p>Approve or reject generated awards, export batches as PDF, ZIP or CSV, and — as ICT Officer — publish approved certificates to each member’s profile and the public dashboard certificate section.</p>' +
              '<div class="xcs-ver-stats" data-ver-stats></div>' +
            '</div>' +
            '<div class="xcs-ver-filters">' +
              '<button type="button" class="xw-picker-trigger xcs-filter" data-ver-filter="status" aria-haspopup="dialog">' +
                '<span class="ico">' + icon('fa-filter') + '</span><span class="txt"><small>Status</small><strong data-ver-label="status">All statuses</strong></span><span class="chev">' + icon('fa-chevron-down') + '</span></button>' +
              '<button type="button" class="xw-picker-trigger xcs-filter" data-ver-filter="kind" aria-haspopup="dialog">' +
                '<span class="ico">' + icon('fa-certificate') + '</span><span class="txt"><small>Kind</small><strong data-ver-label="kind">Awards</strong></span><span class="chev">' + icon('fa-chevron-down') + '</span></button>' +
              '<button type="button" class="xw-picker-trigger xcs-filter" data-ver-filter="published" aria-haspopup="dialog">' +
                '<span class="ico">' + icon('fa-globe') + '</span><span class="txt"><small>Visibility</small><strong data-ver-label="published">Any visibility</strong></span><span class="chev">' + icon('fa-chevron-down') + '</span></button>' +
              '<div class="xw-search xcs-ver-search"><span class="xw-search-ico">' + icon('fa-magnifying-glass') + '</span>' +
                '<input class="xw-input" type="search" data-ver-q placeholder="Search name, email, number, title, reason…" aria-label="Search certificates"></div>' +
              '<button type="button" class="xw-btn ghost icon" data-ver-refresh title="Refresh list" aria-label="Refresh certificates">' + icon('fa-rotate') + '</button>' +
            '</div>' +
          '</div>' +
          (!canPublish()
            ? '<div class="xw-alert info xcs-pub-note">' + icon('fa-circle-info') + '<span>You can generate, verify, preview and export certificates here. Publishing approved certificates to profiles and the public showcase is reserved for the ICT Officer.</span></div>'
            : '<div class="xw-alert success xcs-pub-note">' + icon('fa-bullhorn') + '<span>You can publish approved certificates. Published certificates appear on the member’s profile and in the <strong>Certificates</strong> section of the public dashboard; unpublished ones stay private to the member and staff.</span></div>') +
          '<div class="xcs-bulk" data-ver-bulk></div>' +
          '<div class="xcs-ver-listhead"><span class="xw-muted xw-small" data-ver-count></span>' +
            '<span class="xw-muted xw-small xcs-ver-tip">' + icon('fa-lightbulb') + ' Preview works for every certificate; download unlocks once verification is complete.</span></div>' +
          '<div class="xcs-ver-list" data-ver-list></div>' +
        '</div>';
      paintVerify();
      paintChrome();
      loadVerify();
    }
    function loadVerify() {
      var ver = currentVer();
      if (!canManage()) { ver.loading = false; paintVerify(); return Promise.resolve(); }
      var req = ++ver._req;
      ver.loading = true;
      paintVerify();
      var qs = '?status=' + enc(ver.status || '') + '&kind=' + enc(ver.kind || '') + '&published=' + enc(ver.published || '') + '&q=' + enc((ver.q || '').trim());
      return api('/admin/islam/certificates' + qs).then(function (data) {
        if (req !== ver._req) return;
        ver.loading = false; ver.loaded = true;
        ver.rows = data.results || [];
        ver.count = data.count || 0;
        var alive = {};
        ver.rows.forEach(function (r) { alive[r.id] = true; });
        Object.keys(ver.selected).forEach(function (k) { if (!alive[k]) delete ver.selected[k]; });
        paintVerify();
      }).catch(function (err) {
        if (req !== ver._req) return;
        ver.loading = false;
        paintVerify();
        XW.errorModal(err, { title: 'Certificates could not load' });
      });
    }
    function applyCertUpdates(results) {
      var ver = currentVer();
      (results || []).forEach(function (updated) {
        if (!updated || updated.id == null) return;
        for (var i = 0; i < ver.rows.length; i++) {
          if (ver.rows[i].id === updated.id) {
            Object.assign(ver.rows[i], updated);
            if (updated.kind) ver.rows[i].is_award = updated.is_award != null ? updated.is_award : (updated.kind === 'award');
            break;
          }
        }
      });
      if (!ver.rows.length || results && results.length) paintVerify();
    }
    function skippedSummary(data) {
      var parts = [];
      if (data.updated != null) parts.push(data.updated + ' updated');
      if (data.skipped) {
        var rows = data.skipped_rows || [];
        var reason = rows.length ? ' — ' + rows.slice(0, 2).map(function (r) { return r.reason || 'skipped'; }).join('; ') : '';
        parts.push(data.skipped + ' skipped' + reason);
      }
      return parts.join(' · ');
    }
    function verifyDecision(ids, decision, btn) {
      if (!ids || !ids.length) { toast('Select at least one pending award.', 'warn'); return; }
      var titles = { approve: 'Approve certificate' + (ids.length > 1 ? 's' : ''), reject: 'Reject certificate' + (ids.length > 1 ? 's' : ''), revoke: 'Revoke certificate' + (ids.length > 1 ? 's' : '') };
      var copy = {
        approve: 'Approving freezes the certificate design snapshot, marks it issued and notifies each recipient. They will be able to view and download it from their profile immediately.',
        reject: 'Rejected awards are not issued and do not appear on profiles. You can include an optional reason for the audit trail.',
        revoke: 'Revoking removes the award from the profile, unpublishes it and notifies the recipient. Issued certificates are kept for audit.'
      }[decision];
      var handle = XW.openModal({
        title: titles[decision] + ' (' + ids.length + ')',
        subtitle: 'The decision is recorded in the audit log and recipients are notified.',
        body: '<div class="xcs-form"><p class="xcs-modal-copy">' + esc(copy) + '</p>' +
          '<div class="xw-field"><label for="xcsNote">Note <span class="xw-muted">(optional)</span></label>' +
          '<textarea class="xw-textarea" id="xcsNote" rows="3" maxlength="1000" placeholder="' + (decision === 'reject' ? 'Reason for declining…' : decision === 'revoke' ? 'Reason for revoking…' : 'Internal verification note…') + '"></textarea></div></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn' + (decision === 'approve' ? ' xcs-approve-btn' : ' danger-solid') + '" data-cs-ver-go>' +
          icon(decision === 'approve' ? 'fa-check' : 'fa-triangle-exclamation') + ' ' + (decision === 'approve' ? 'Approve' : decision === 'reject' ? 'Reject' : 'Revoke') + '</button>'
      });
      var go = q('[data-cs-ver-go]', handle.overlay);
      if (go) go.addEventListener('click', function () {
        var note = String((q('#xcsNote', handle.overlay) || {}).value || '').trim();
        XW.setBusy(go, true, 'Saving…');
        api('/admin/islam/certificate-awards/verify', { method: 'POST', body: { ids: ids, decision: decision, note: note } })
          .then(function (data) {
            handle.close();
            applyCertUpdates(data.results || []);
            ids.forEach(function (id) { delete currentVer().selected[id]; });
            paintVerify();
            toast((decision === 'approve' ? 'Approved: ' : decision === 'reject' ? 'Rejected: ' : 'Revoked: ') + skippedSummary(data), data.updated ? 'success' : 'warn');
          }).catch(function (err) {
            modalError(handle, XW.friendlyErrorText(err));
          }).then(function () { XW.setBusy(go, false); });
      });
    }
    function publishDecision(ids, published, btn) {
      if (!canPublish()) { toast('Only the ICT Officer or an authorised publisher can publish certificates.', 'warn'); return; }
      if (!ids || !ids.length) { toast('Select at least one approved certificate.', 'warn'); return; }
      var verb = published ? 'Publish' : 'Unpublish';
      var copy = published
        ? 'Published certificates appear on each member’s profile and in the Certificates section of the public dashboard, including a public PDF preview. The member is notified.'
        : 'Unpublishing removes the certificate from the public dashboard showcase. The member keeps it privately on their profile.';
      var handle = XW.openModal({
        title: verb + ' ' + ids.length + ' certificate' + (ids.length === 1 ? '' : 's'),
        subtitle: published ? 'ICT Officer publishing' : 'Remove from public showcase',
        body: '<div class="xcs-form"><p class="xcs-modal-copy">' + esc(copy) + '</p></div>',
        footer: '<button type="button" class="xw-btn ghost" data-modal-close>Cancel</button>' +
          '<button type="button" class="xw-btn' + (published ? ' gold' : '') + '" data-cs-pub-go>' + icon(published ? 'fa-bullhorn' : 'fa-eye-slash') + ' ' + verb + '</button>'
      });
      var go = q('[data-cs-pub-go]', handle.overlay);
      if (go) go.addEventListener('click', function () {
        XW.setBusy(go, true, published ? 'Publishing…' : 'Unpublishing…');
        api('/admin/islam/certificate-awards/publish', { method: 'POST', body: { ids: ids, published: published } })
          .then(function (data) {
            handle.close();
            applyCertUpdates(data.results || []);
            ids.forEach(function (id) { delete currentVer().selected[id]; });
            paintVerify();
            toast(verb + 'ed: ' + skippedSummary(data), data.updated ? 'success' : 'warn');
          }).catch(function (err) {
            modalError(handle, XW.friendlyErrorText(err));
          }).then(function () { XW.setBusy(go, false); });
      });
    }
    /* ----- section chrome, pickers & event wiring -------------------------- */
    function canManage() { return !!(state.boot && state.boot.can_manage); }
    function sectionMeta() {
      return SECTIONS.filter(function (s) { return s.value === state.section; })[0] || SECTIONS[0];
    }
    function paintHeadActions() {
      if (!headActions || !state.boot) return;
      var html = '';
      if (state.section === 'canvas') {
        if (canEdit()) {
          var customExisting = state.designId != null && !state.isDefault;
          html += '<button type="button" class="xw-btn small" data-head-action="save" title="' +
            (customExisting ? 'Update this custom design' : 'Save your canvas as a new named design') + '">' +
            icon('fa-floppy-disk') + ' ' + (customExisting ? 'Save changes' : (state.isDefault ? 'Save as new…' : 'Save design')) + '</button>';
          if (customExisting) {
            html += '<button type="button" class="xw-btn ghost small" data-head-action="save-as">' + icon('fa-copy') + ' Save as new…</button>';
          }
          if (state.canSetDefault && state.designId != null && !state.isSiteDefault) {
            html += '<button type="button" class="xw-btn ghost small" data-head-action="set-default" title="Save this template as the studio default">' +
              icon('fa-thumbtack') + ' Set as default</button>';
          }
          if (state.defaultDesignId != null) {
            html += '<button type="button" class="xw-btn ghost small" data-head-action="reset-default" title="Reload the saved default template">' +
              icon('fa-rotate-left') + ' Reset to default</button>';
          }
        }
        html += '<button type="button" class="xw-btn ghost small" data-head-action="preview-pdf">' + icon('fa-file-pdf') + ' Preview PDF</button>';
        html += '<button type="button" class="xw-btn ghost small" data-head-action="export-png">' + icon('fa-image') + ' Export PNG</button>';
      } else if (state.section === 'designs') {
        if (canEdit()) html += '<button type="button" class="xw-btn small" data-head-action="new-design">' + icon('fa-plus') + ' New blank design</button>';
      } else if (state.section === 'generate') {
        html += '<button type="button" class="xw-btn ghost small" data-head-action="open-canvas">' + icon('fa-pen-ruler') + ' Open canvas</button>';
      } else if (state.section === 'verify') {
        html += '<button type="button" class="xw-btn ghost small" data-head-action="refresh-verify">' + icon('fa-rotate') + ' Refresh</button>';
      }
      headActions.innerHTML = html;
    }
    function paintChrome() {
      if (!state.boot) return;
      var meta = sectionMeta();
      if (pickerLabel) pickerLabel.textContent = meta.label;
      if (pickerBtn) pickerBtn.setAttribute('aria-label', 'Studio section: ' + meta.label + ' — change section');
      if (modeLabel) {
        var txt;
        if (state.section === 'canvas') {
          var n = (ensureCanvas().layers || []).length;
          txt = (canEdit() ? (state.designId == null ? 'New design' : 'Editing “' + (state.designName || 'Untitled') + '”') : 'View only') +
            ' · ' + n + (n === 1 ? ' layer' : ' layers') + ' · ' + Math.round(state.zoom * 100) + '%';
        } else if (state.section === 'designs') {
          txt = (state.designs || []).length + ' saved designs · built-in presets stay read-only';
        } else if (state.section === 'generate') {
          var gen = currentGen();
          txt = gen.scope === 'selected'
            ? genSelectedIds(gen).length + ' selected profile' + (genSelectedIds(gen).length === 1 ? '' : 's')
            : (gen.count || 0) + ' profiles in ' + ((groupByKey(gen.group) || {}).label || gen.group);
        } else {
          var ver = currentVer();
          txt = ver.loading ? 'Loading certificates…' : (ver.rows.length + (ver.rows.length === 1 ? ' certificate' : ' certificates') + ' shown' + (canPublish() ? ' · ICT publisher access' : ' · publishing is ICT Officer only'));
        }
        modeLabel.textContent = txt;
      }
      paintHeadActions();
      var barActs = q('[data-cs-bar-actions]', body);
      if (barActs) barActs.innerHTML = barActionsHtml();
    }
    function chooseSection(section) {
      if (!SECTIONS.some(function (s) { return s.value === section; })) section = 'canvas';
      state.section = section;
      syncEditingMode(false);
      setQuery({ section: section === 'canvas' ? null : section });
      try { window.scrollTo(0, 0); } catch (e) {}
      paintChrome();
      if (section === 'canvas') renderCanvasSection();
      else if (section === 'designs') {
        renderDesigns();
        refreshDesigns().then(function () { if (state.section === 'designs') paintDesignCards(); }).catch(function () {});
      } else if (section === 'generate') renderGenerate();
      else if (section === 'verify') renderVerify();
    }
    function openSectionPicker() {
      if (!state.boot) return;
      XW.openPicker({
        title: 'Certificate Studio', eyebrow: 'Jump to section', icon: 'fa-compass',
        subtitle: 'Design editable canvases, build named designs, generate awards in bulk, then verify and publish.',
        value: state.section,
        searchable: false,
        options: SECTIONS.map(function (s) {
          var badge = '';
          if (s.value === 'designs') badge = (state.designs || []).length + ' saved';
          if (s.value === 'generate') badge = (currentGen().count || 0) + ' profiles';
          if (s.value === 'verify') badge = (state.ver && state.ver.rows ? state.ver.rows.length : 0) + ' shown';
          return { value: s.value, label: s.label, description: s.description, icon: s.icon, badge: badge, active: s.value === state.section };
        }),
        onSelect: function (value) { chooseSection(value); }
      });
    }
    function handleHeadAction(action, btn) {
      if (action === 'save') { saveDesign(btn); return; }
      if (action === 'save-as') { saveAsNew(btn); return; }
      if (action === 'set-default') {
        var current = state.designId != null ? designById(state.designId) : null;
        if (current) setSiteDefault(current, btn);
        else toast('Save this canvas as a named design first, then set it as the default.', 'warn');
        return;
      }
      if (action === 'reset-default') { resetToDefault(btn); return; }
      if (action === 'preview-pdf') { previewPdf(btn); return; }
      if (action === 'export-png') { exportPng(btn); return; }
      if (action === 'new-design') { newDesignFromScratch(); return; }
      if (action === 'open-canvas') { chooseSection('canvas'); return; }
      if (action === 'refresh-verify') { loadVerify(); return; }
    }

    function pickGenDesign(btn) {
      var gen = currentGen();
      var designs = state.designs || [];
      if (!designs.length) { toast('No saved designs yet — save your canvas first.', 'warn'); return; }
      XW.openPicker({
        title: 'Choose a certificate design', eyebrow: 'Award design', icon: 'fa-palette',
        subtitle: 'Saved designs are used exactly as stored. Switch to the live canvas to use unsaved editor changes without overwriting anything.',
        value: gen.designSource === 'saved' && gen.designId != null ? String(gen.designId) : '',
        options: designs.map(function (d) {
          var desc = num(d.layer_count, 0) + ' layers · ' + (d.is_site_default ? 'Site default' : (d.is_default ? 'Built-in preset' : 'Custom design')) + ' · ' + (d.orientation === 'portrait' ? 'Portrait' : 'Landscape');
          return {
            value: String(d.id), label: d.name, icon: d.is_site_default ? 'fa-thumbtack' : 'fa-palette',
            description: desc,
            badge: d.is_site_default ? 'Default' : (d.is_default ? 'Preset' : 'Custom'),
            active: gen.designSource === 'saved' && Number(gen.designId) === Number(d.id)
          };
        }),
        onSelect: function (value) {
          gen.designId = Number(value);
          gen.designSource = 'saved';
          paintGenDesign();
          paintChrome();
        }
      });
    }
    function pickGenCategory(btn) {
      var gen = currentGen();
      var cats = (state.boot && state.boot.categories) || [];
      XW.openPicker({
        title: 'Award category', eyebrow: 'Recognition type', icon: 'fa-award',
        subtitle: 'The category groups the award in exports and on profiles; the title is what prints on the certificate.',
        value: gen.category,
        options: cats.map(function (c) {
          var label = CATEGORY_TITLES[c.value] || c.label || c.value;
          return { value: c.value, label: label, icon: c.value === 'custom' ? 'fa-pen' : 'fa-award', description: c.label || '', active: c.value === gen.category };
        }),
        onSelect: function (value) {
          gen.category = value;
          if (!gen.titleTouched) gen.title = autoGenTitle(gen);
          paintGenDesign();
          paintGenGroup();
          paintChrome();
        }
      });
    }
    function pickGenGroup(btn) {
      var gen = currentGen();
      var groups = (state.boot && state.boot.groups) || [];
      XW.openPicker({
        title: 'Recipient group', eyebrow: 'Pull from profiles', icon: 'fa-users',
        subtitle: 'Names, emails, departments and offices are read straight from member profiles.',
        value: gen.group,
        options: groups.map(function (g) {
          return {
            value: g.key, label: g.label, description: g.description || '', icon: g.icon || 'fa-users',
            count: g.count, active: g.key === gen.group
          };
        }),
        onSelect: function (value) {
          if (gen.group === value) return;
          gen.group = value;
          gen.selected = {};
          gen.q = '';
          gen.recipients = [];
          gen.count = 0;
          gen.result = null;
          paintGenGroup();
          paintGenPeople();
          paintGenResult();
          loadGenRecipients();
        }
      });
    }
    function pickVerFilter(key, btn) {
      var ver = currentVer();
      var defs = {
        status: [
          ['', 'All statuses', 'Every certificate in the system'],
          ['pending', 'Pending', 'Generated awards waiting for verification'],
          ['approved', 'Approved', 'Verified and issued certificates'],
          ['rejected', 'Rejected', 'Declined award requests'],
          ['revoked', 'Revoked', 'Withdrawn awards']
        ],
        kind: [
          ['award', 'Awards', 'Certificates of appreciation, service, volunteering and more'],
          ['', 'All kinds', 'Awards plus Study Hub certificates'],
          ['module', 'Study Hub · Module', 'Study Hub module certificates'],
          ['path', 'Study Hub · Path', 'Study Hub learning-path certificates'],
          ['final', 'Study Hub · Final', 'Study Hub final certificates']
        ],
        published: [
          ['', 'Any visibility', 'Published and unpublished certificates'],
          ['published', 'Published', 'Visible on the member profile and public dashboard'],
          ['unpublished', 'Not published', 'Private to the member and staff']
        ]
      };
      XW.openPicker({
        title: 'Filter: ' + key, eyebrow: 'Verification filters', icon: 'fa-filter',
        subtitle: 'Narrow down the certificates shown below.',
        value: ver[key] || '',
        options: defs[key].map(function (d) {
          return { value: d[0], label: d[1], description: d[2], icon: 'fa-circle-dot', active: (ver[key] || '') === d[0] };
        }),
        onSelect: function (value) {
          if ((ver[key] || '') === value) return;
          ver[key] = value;
          ver.selected = {};
          paintVerify();
          loadVerify();
        }
      });
    }
    function onBodyClick(e) {
      var el;
      if ((el = e.target.closest('[data-cs-open-design]'))) { handleDesignAction('open', el.getAttribute('data-cs-open-design')); return; }
      if ((el = e.target.closest('[data-cs-use-design]'))) { handleDesignAction('use', el.getAttribute('data-cs-use-design')); return; }
      if ((el = e.target.closest('[data-cs-dupe-design]'))) { handleDesignAction('dupe', el.getAttribute('data-cs-dupe-design')); return; }
      if ((el = e.target.closest('[data-cs-default-design]'))) { handleDesignAction('default', el.getAttribute('data-cs-default-design')); return; }
      if ((el = e.target.closest('[data-cs-del-design]'))) { handleDesignAction('del', el.getAttribute('data-cs-del-design')); return; }
      if ((el = e.target.closest('[data-cs-new-design]'))) { newDesignFromScratch(); return; }
      if ((el = e.target.closest('[data-cs-library-upload]'))) {
        var uf = q('[data-cs-upload-library]', body);
        if (uf) uf.click();
        return;
      }
      if ((el = e.target.closest('[data-cs-design-clear]'))) {
        state.designQuery = '';
        var dq = q('[data-cs-design-q]', body);
        if (dq) dq.value = '';
        paintDesignCards();
        return;
      }
      if ((el = e.target.closest('[data-gen-pick]'))) {
        var which = el.getAttribute('data-gen-pick');
        if (which === 'design') pickGenDesign(el);
        else if (which === 'category') pickGenCategory(el);
        else if (which === 'group') pickGenGroup(el);
        return;
      }
      if ((el = e.target.closest('[data-gen-live-toggle]'))) {
        var gen = currentGen();
        if (gen.designSource === 'live') {
          gen.designSource = 'saved';
          if (!designById(gen.designId)) {
            var d0 = (state.designs || [])[0];
            gen.designId = d0 ? d0.id : null;
          }
        } else {
          gen.designSource = 'live';
          if (!String(gen.liveName || '').trim()) gen.liveName = state.designName || 'Custom canvas';
          if (!state.config) ensureCanvas();
        }
        paintGenDesign();
        paintChrome();
        return;
      }
      if ((el = e.target.closest('[data-gen-open-canvas]'))) { chooseSection('canvas'); return; }
      if ((el = e.target.closest('[data-gen-scope]'))) {
        var gen2 = currentGen();
        var scope = el.getAttribute('data-gen-scope') === 'selected' ? 'selected' : 'group';
        if (gen2.scope !== scope) {
          gen2.scope = scope;
          paintGenGroup();
          paintGenPeople();
          paintChrome();
        }
        return;
      }
      if ((el = e.target.closest('[data-gen-selectall]'))) {
        var gen3 = currentGen();
        if (gen3.scope !== 'selected') { gen3.scope = 'selected'; }
        (gen3.recipients || []).forEach(function (r) { gen3.selected[r.id] = true; });
        paintGenGroup(); paintGenPeople(); paintChrome();
        return;
      }
      if ((el = e.target.closest('[data-gen-clear]'))) {
        currentGen().selected = {};
        paintGenPeople(); paintChrome();
        return;
      }
      if ((el = e.target.closest('[data-gen-reset]'))) {
        state.gen = defaultGenState();
        renderGenerate();
        return;
      }
      if ((el = e.target.closest('[data-gen-generate]'))) { generateAwards(el); return; }
      if ((el = e.target.closest('[data-gen-export]'))) {
        var res = currentGen().result;
        if (!res) return;
        var ids = (res.certificates || []).map(function (c) { return c.id; });
        exportCertificates(ids, el.getAttribute('data-gen-export'), el);
        return;
      }
      if ((el = e.target.closest('[data-gen-goto-verify]'))) {
        var res2 = currentGen().result;
        var newIds = {};
        ((res2 && res2.certificates) || []).forEach(function (c) { newIds[c.id] = true; });
        state.ver = defaultVer();
        state.ver.kind = '';
        state.ver.status = 'pending';
        state.ver.selected = newIds;
        chooseSection('verify');
        return;
      }
      if ((el = e.target.closest('[data-ver-filter]'))) { pickVerFilter(el.getAttribute('data-ver-filter'), el); return; }
      if ((el = e.target.closest('[data-ver-refresh]'))) { loadVerify(); return; }
      if ((el = e.target.closest('[data-ver-preview]'))) {
        var c1 = verRowById(el.getAttribute('data-ver-preview'));
        if (c1) openCertPreview(c1, el);
        return;
      }
      if ((el = e.target.closest('[data-ver-download]'))) {
        var c2 = verRowById(el.getAttribute('data-ver-download'));
        if (c2) downloadCert(c2, el);
        return;
      }
      if ((el = e.target.closest('[data-ver-decide]'))) {
        verifyDecision([Number(el.getAttribute('data-ver-id'))], el.getAttribute('data-ver-decide'), el);
        return;
      }
      if ((el = e.target.closest('[data-ver-publish]'))) {
        publishDecision([Number(el.getAttribute('data-ver-id'))], el.getAttribute('data-ver-publish') === '1', el);
        return;
      }
      if ((el = e.target.closest('[data-ver-bulk-decide]'))) {
        var dec = el.getAttribute('data-ver-bulk-decide');
        var ver = currentVer();
        var pickIds = ver.rows.filter(function (r) {
          if (!ver.selected[r.id]) return false;
          var award = r.is_award || r.kind === 'award';
          if (!award) return false;
          if (dec === 'approve' || dec === 'reject') return r.status === 'pending';
          return r.status === 'approved';
        }).map(function (r) { return r.id; });
        verifyDecision(pickIds, dec, el);
        return;
      }
      if ((el = e.target.closest('[data-ver-bulk-publish]'))) {
        var pub = el.getAttribute('data-ver-bulk-publish') === '1';
        var ver2 = currentVer();
        var pubIds = ver2.rows.filter(function (r) {
          if (!ver2.selected[r.id]) return false;
          return pub ? (r.status === 'approved' && !r.is_published) : !!r.is_published;
        }).map(function (r) { return r.id; });
        publishDecision(pubIds, pub, el);
        return;
      }
      if ((el = e.target.closest('[data-ver-export]'))) {
        var ver3 = currentVer();
        var sel = verSelectedIds();
        var exportIds = sel.length ? sel : ver3.rows.map(function (r) { return r.id; });
        exportCertificates(exportIds, el.getAttribute('data-ver-export'), el);
        return;
      }
      if ((el = e.target.closest('[data-cert-retry]'))) { bootStudio(); return; }
    }
    function onBodyChange(e) {
      var el = e.target;
      if (el.hasAttribute && el.hasAttribute('data-cs-upload-library')) {
        var libFile = el.files && el.files[0];
        el.value = '';
        if (libFile) {
          if (!canEdit()) { toast('You do not have permission to create designs.', 'warn'); return; }
          newDesignFromScratch();
          handleUpload(libFile, true);
        }
        return;
      }
      if (el.hasAttribute && el.hasAttribute('data-gen-person')) {
        var gen = currentGen();
        var id = Number(el.getAttribute('data-gen-person'));
        if (gen.scope === 'selected') {
          if (el.checked) gen.selected[id] = true; else delete gen.selected[id];
          var row = el.closest('.xcs-person');
          if (row) {
            row.classList.toggle('is-checked', !!el.checked);
            var stateEl = q('.xcs-person-state', row);
            if (stateEl) stateEl.innerHTML = el.checked ? icon('fa-circle-check') : '';
          }
          paintGenerateSummary();
          paintChrome();
        }
        return;
      }
      if (el.hasAttribute && el.hasAttribute('data-gen-skip')) {
        currentGen().skipExisting = !!el.checked;
        return;
      }
      if (el.hasAttribute && el.hasAttribute('data-ver-pick')) {
        var ver = currentVer();
        var vid = Number(el.getAttribute('data-ver-pick'));
        if (el.checked) ver.selected[vid] = true; else delete ver.selected[vid];
        var rowEl = el.closest('.xcs-crow');
        if (rowEl) rowEl.classList.toggle('is-selected', !!el.checked);
        paintVerify();
        return;
      }
      if (el.hasAttribute && el.hasAttribute('data-ver-pick-all')) {
        var ver2 = currentVer();
        if (el.checked) ver2.rows.forEach(function (r) { ver2.selected[r.id] = true; });
        else ver2.selected = {};
        paintVerify();
        return;
      }
    }
    function onBodyInput(e) {
      var el = e.target;
      if (!el.hasAttribute) return;
      if (el.hasAttribute('data-cs-design-q')) {
        state.designQuery = el.value || '';
        paintDesignCards();
        return;
      }
      if (el.hasAttribute('data-gen-title')) {
        var gen = currentGen();
        gen.title = el.value || '';
        gen.titleTouched = !!String(el.value || '').trim();
        paintGenerateSummary();
        paintChrome();
        return;
      }
      if (el.hasAttribute('data-gen-reason')) {
        currentGen().reason = el.value || '';
        return;
      }
      if (el.hasAttribute('data-gen-custom')) {
        var gen2 = currentGen();
        gen2.custom = el.value || '';
        if (!gen2.titleTouched) {
          gen2.title = autoGenTitle(gen2);
          var t = q('[data-gen-title]', body);
          if (t) t.value = gen2.title;
        }
        paintGenDesign();
        paintGenerateSummary();
        return;
      }
      if (el.hasAttribute('data-gen-live-name')) {
        var gen3 = currentGen();
        gen3.liveName = el.value || '';
        paintGenerateSummary();
        return;
      }
      if (el.hasAttribute('data-gen-q')) {
        currentGen().q = el.value || '';
        debGenSearch();
        return;
      }
      if (el.hasAttribute('data-ver-q')) {
        currentVer().q = el.value || '';
        debVerSearch();
        return;
      }
    }
    var debGenSearch = debounce(function () {
      if (state.section === 'generate') loadGenRecipients();
    }, 280);
    var debVerSearch = debounce(function () {
      if (state.section === 'verify' && canManage()) loadVerify();
    }, 300);

    function bootStudio() {
      body.innerHTML = '<div class="xw-skeleton" style="height:260px"></div>';
      api('/admin/islam/certificate-studio').then(function (boot) {
        state.boot = boot;
        state.designs = boot.designs || [];
        state.defaultDesignId = boot.default_design_id != null ? boot.default_design_id : null;
        state.defaultDesignName = boot.default_design_name || '';
        state.defaultIsSaved = !!boot.default_is_saved;
        state.canSetDefault = !!boot.can_set_default;
        if (state.defaultDesignId == null) syncDefaultFromDesigns(state.designs);
        var initial = null;
        if (!state.designId && !state.config) {
          var wanted = boot.default_design_id != null ? boot.default_design_id : boot.design_id;
          initial = (state.designs.filter(function (d) { return Number(d.id) === Number(wanted); })[0]) ||
            state.designs[0] || null;
          if (initial) {
            loadDesign(initial);
          } else {
            state.config = normalizeConfig(clone(boot.design || boot.defaults || {}));
            state.savedJson = ''; state.loadedName = ''; state.loadedDesc = '';
          }
        }
        chooseSection(state.section);
      }).catch(function (err) {
        body.innerHTML = '<div class="xcs-boot-error"><span class="xcs-boot-ico">' + icon('fa-lock') + '</span>' +
          '<h3>Could not open the Certificate Studio</h3><p>We could not load your designs right now. Check your connection and try again.</p>' +
          '<button type="button" class="xw-btn" data-cert-retry>' + icon('fa-rotate-right') + ' Try again</button></div>';
        XW.errorModal(err, { title: 'Could not open the Certificate Studio', autoDismiss: 0 });
      });
    }

    if (pickerBtn) pickerBtn.addEventListener('click', openSectionPicker);
    if (headActions) headActions.addEventListener('click', function (e) {
      var el = e.target.closest('[data-head-action]');
      if (!el) return;
      handleHeadAction(el.getAttribute('data-head-action'), el);
    });
    body.addEventListener('click', onBodyClick);
    body.addEventListener('change', onBodyChange);
    body.addEventListener('input', onBodyInput);
    bootStudio();
  }
  XW.registerPage('certificate-studio', initCertificateStudio);

  /* ====================================================================== */
  /*  PAGE REGISTRY                                                         */
  /* ====================================================================== */
  XW.registerPage('home', initHome);
  XW.registerPage('messages', initMessages);
  XW.registerPage('tasks', initTasks);
  XW.registerPage('memos', initMemos);
  XW.registerPage('memo-form', initMemoForm);
  XW.registerPage('memo-detail', initMemoDetail);
  XW.registerPage('notifications', initNotifications);
  XW.registerPage('settings', initSettings);
  XW.registerPage('roles', initRoles);
  XW.registerPage('executives', initExecutives);
  XW.registerPage('islam-studio', initIslamStudio);
  XW.registerPage('cbt-studio', initCbtStudio);
  XW.registerPage('datahub', initDatahub);
})();
