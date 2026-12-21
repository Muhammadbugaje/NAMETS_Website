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
  function modalError(handle, message) {
    var box = q('[data-modal-error]', handle.body);
    if (!box) {
      box = document.createElement('div');
      box.className = 'xw-alert';
      box.setAttribute('data-modal-error', '1');
      box.innerHTML = icon('fa-triangle-exclamation') + '<span></span>';
      handle.body.prepend(box);
    }
    q('span', box).textContent = message || 'Something went wrong.';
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
    var state = { threads: [], contacts: [], active: null, detail: null, pending: [], sending: false };

    function threadName(t) {
      return t ? (t.title || t.subject || 'Conversation') : 'Conversation';
    }
    function renderThreads() {
      if (!threadList) return;
      if (!state.threads.length) {
        threadList.innerHTML = empty('fa-comments', 'No conversations yet', 'Start a conversation with a member or an office.');
        return;
      }
      var needle = (search && search.value || '').trim().toLowerCase();
      var rows = state.threads.filter(function (t) {
        if (!needle) return true;
        var hay = [t.title, t.subtitle, (t.last_message || {}).body].join(' ').toLowerCase();
        return hay.indexOf(needle) !== -1;
      });
      if (!rows.length) {
        threadList.innerHTML = empty('fa-magnifying-glass', 'No matches', 'Try another name or keyword.');
        return;
      }
      threadList.innerHTML = rows.map(function (t) {
        var last = t.last_message || {};
        var other = (t.participants || []).filter(function (p) { return p; })[0];
        return '<button type="button" class="xw-thread-item' + (state.active === t.id ? ' active' : '') +
          '" data-thread-id="' + t.id + '">' + XW.avatarHtml(other || { name: threadName(t) }, 'md') +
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
      var other = ((t && t.participants) || [])[0] || { name: threadName(t) };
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
      out += '<div class="xw-bubble-row' + (mine ? ' mine' : '') + '" data-message-id="' + m.id + '">' +
        (!mine ? XW.avatarHtml(sender, 'sm') : '') +
        '<div class="xw-bubble' + (mine ? ' mine' : '') + (m.sending ? ' sending' : '') + (m.failed ? ' failed' : '') + '">' +
        (showSender ? '<span class="xw-bubble-sender">' + esc(sender.name || 'Member') + '</span>' : '') +
        (m.body ? '<div class="xw-bubble-text">' + esc(m.body).replace(/\n/g, '<br>') + '</div>' : '') +
        (m.attachments && m.attachments.length ? '<div class="xw-bubble-attachments">' +
          m.attachments.map(function (a) {
            return a.id ? attachmentHtml(a) : '<span class="xw-attachment">' + icon('fa-paperclip') +
              '<span><strong>' + esc(a.filename) + '</strong><small>uploading…</small></span></span>';
          }).join('') + '</div>' : '') +
        '<span class="xw-bubble-meta">' + esc(fmtDateTime(m.created_at)) +
        (m.sending ? ' · sending…' : '') + (m.failed ? ' · not sent' : '') + '</span></div></div>';
      return out;
    }
    function renderMessages() {
      if (!scroll) return;
      if (!state.detail) {
        scroll.innerHTML = '<div class="xw-conv-empty">' + icon('fa-comments') +
          '<strong>Choose a conversation</strong><span>Your messages stay in sync across devices.</span></div>';
        return;
      }
      var rows = state.detail.messages || [];
      if (!rows.length) {
        scroll.innerHTML = '<div class="xw-conv-empty">' + icon('fa-seedling') +
          '<strong>Say salaam</strong><span>This is the beginning of your conversation.</span></div>';
        return;
      }
      scroll.innerHTML = rows.map(function (m, i) { return messageHtml(m, rows[i - 1]); }).join('');
      scroll.scrollTop = scroll.scrollHeight;
    }
    function openThread(id, push) {
      if (!id) return;
      state.active = Number(id);
      shell.classList.add('has-open');
      renderThreads();
      loadThread(id, false).then(function () {
        if (push) setQuery({ thread: id });
      });
    }
    function loadThreads(silent) {
      return api('/messages/threads').then(function (data) {
        state.threads = data.results || [];
        renderThreads();
        return data;
      }).catch(function (err) {
        if (!silent) XW.toastError(err);
      });
    }
    function loadThread(id, silent) {
      return api('/messages/threads/' + id).then(function (data) {
        var prevLast = state.detail && state.detail.messages.length
          ? state.detail.messages[state.detail.messages.length - 1].id : null;
        var nextLast = data.messages.length ? data.messages[data.messages.length - 1].id : null;
        var focused = document.activeElement === input;
        state.detail = data;
        if (!silent || (!focused && (!input || !input.value.trim())) || prevLast !== nextLast) {
          renderHead(data.thread);
          renderMessages();
        }
        api('/messages/threads/' + id + '/read', { method: 'POST' }).catch(function () {});
        XW.refreshMessageBadges();
        var idx = state.threads.findIndex(function (t) { return t.id === Number(id); });
        if (idx !== -1 && data.thread) state.threads[idx] = data.thread;
        renderThreads();
      }).catch(function (err) {
        if (!silent) {
          XW.toastError(err);
          state.detail = null;
          renderHead(null);
          renderMessages();
        }
      });
    }
    function renderFileStrip() {
      if (!fileStrip) return;
      fileStrip.innerHTML = state.pending.map(function (f, i) {
        return '<span class="xw-file-chip">' + icon('fa-file') + '<span>' + esc(f.name) + '</span>' +
          '<button type="button" data-remove-file="' + i + '" aria-label="Remove file">' +
          icon('fa-times') + '</button></span>';
      }).join('');
    }
    async function send() {
      if (state.sending || !state.active) return;
      var body = (input.value || '').trim();
      if (!body && !state.pending.length) return;
      state.sending = true;
      XW.setBusy(sendBtn, true, '');
      var files = state.pending.slice();
      var optimistic = {
        id: 'tmp-' + Date.now(), is_mine: true, sender: { name: 'You' }, body: body,
        created_at: new Date().toISOString(), attachments: files.map(function (f) {
          return { filename: f.name, size: f.size };
        }), sending: true
      };
      if (!state.detail) state.detail = { thread: null, messages: [] };
      state.detail.messages.push(optimistic);
      renderMessages();
      input.value = '';
      state.pending = [];
      renderFileStrip();
      try {
        var payload = { body: body, attachments: [] };
        for (var i = 0; i < files.length; i++) {
          payload.attachments.push({ filename: files[i].name, data_url: await XW.readFileAsDataUrl(files[i]) });
        }
        var res = await api('/messages/threads/' + state.active + '/messages', { method: 'POST', body: payload });
        var idx = state.detail.messages.findIndex(function (m) { return m.id === optimistic.id; });
        if (idx !== -1) state.detail.messages[idx] = res.message;
        renderMessages();
        loadThreads(true);
        XW.refreshMessageBadges();
      } catch (err) {
        optimistic.sending = false; optimistic.failed = true;
        renderMessages();
        XW.toastError(err);
      } finally {
        state.sending = false;
        XW.setBusy(sendBtn, false);
        if (input) input.focus();
      }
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
        '<div class="xw-alert" data-modal-error hidden></div>';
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
          var errorBox = q('[data-modal-error]', h.body);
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
                XW.avatarHtml(u, 'sm') + '<span><strong>' + esc(u.name) + '</strong><small>' +
                esc(u.title || u.email) + '</small></span><span class="pick">' + icon(on ? 'fa-check' : 'fa-plus') + '</span></button>';
            }).join('');
          }
          function loadContacts(term) {
            list.innerHTML = skeleton(2);
            api('/messages/contacts' + (term ? '?q=' + encodeURIComponent(term) : '')).then(function (data) {
              state.contacts = data.results || [];
              renderContacts(state.contacts);
            }).catch(function (err) { list.innerHTML = empty('fa-triangle-exclamation', 'Could not load people', err.message); });
          }
          loadContacts('');
          searchEl.addEventListener('input', debounce(function () { loadContacts(searchEl.value.trim()); }, 220));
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
            errorBox.hidden = true;
            XW.setBusy(go, true, 'Starting…');
            try {
              var payload = mode === 'direct'
                ? { kind: 'direct', user_id: picked[0].id }
                : { kind: 'group', participant_ids: picked.map(function (p) { return p.id; }),
                    subject: (q('[data-group-subject-input]', h.body).value || '').trim() };
              var res = await api('/messages/threads', { method: 'POST', body: payload });
              h.close();
              await loadThreads(true);
              openThread(res.thread.id, true);
            } catch (err) {
              errorBox.hidden = false;
              modalError(h, err.message);
              XW.setBusy(go, false);
            }
          });
        }
      });
    }

    threadList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-thread-id]');
      if (btn) openThread(btn.getAttribute('data-thread-id'), true);
    });
    if (search) search.addEventListener('input', debounce(renderThreads, 150));
    if (newBtn) newBtn.addEventListener('click', openComposer);
    if (composer) composer.addEventListener('submit', function (e) { e.preventDefault(); send(); });
    if (input) input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); }
    });
    if (fileInput) fileInput.addEventListener('change', function () {
      state.pending = state.pending.concat(Array.prototype.slice.call(fileInput.files || []).slice(0, 5 - state.pending.length));
      fileInput.value = '';
      renderFileStrip();
    });
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-msg-back]')) {
        shell.classList.remove('has-open');
        state.active = null; state.detail = null;
        setQuery({ thread: null });
        renderHead(null); renderMessages(); renderThreads();
      }
      var remove = e.target.closest('[data-remove-file]');
      if (remove) {
        state.pending.splice(Number(remove.getAttribute('data-remove-file')), 1);
        renderFileStrip();
      }
    });
    XW.onCleanup(function () {});
    var initial = readQuery('thread');
    Promise.all([loadThreads(false), api('/messages/contacts').then(function (d) { state.contacts = d.results || []; }).catch(function () {})])
      .then(function () {
        if (initial) openThread(initial, false);
        else if (document.documentElement.getAttribute('data-device') !== 'mobile' && state.threads.length) {
          openThread(state.threads[0].id, false);
        }
      });
    XW.poll(function () {
      loadThreads(true);
      if (state.active && !state.sending) loadThread(state.active, true);
    }, 9000);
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
      if (!silent) board.innerHTML = skeleton(2);
      return Promise.all([api('/tasks?limit=300'), api('/tasks/meta')]).then(function (res) {
        state.rows = res[0].results || [];
        state.meta = res[1];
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
        board.innerHTML = empty('fa-triangle-exclamation', 'Work Desk could not load', err.message);
        XW.toastError(err);
      });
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
              } catch (err) { modalError(h, err.message); XW.setBusy(q('[data-task-save]', h.foot), false); }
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
              XW.setBusy(saveBtn, true, 'Saving…');
              try {
                await api('/tasks', { method: 'POST', body: data });
                h.close();
                XW.toast(isNew ? 'Task created.' : 'Task updated.', 'success');
                load(true);
              } catch (err) { modalError(h, err.message); XW.setBusy(saveBtn, false); }
            });
            var completeBtn = q('[data-task-complete]', h.foot);
            if (completeBtn) completeBtn.addEventListener('click', async function () {
              XW.setBusy(completeBtn, true, 'Completing…');
              try {
                await api('/tasks/' + t.id + '/status', { method: 'POST', body: { status: 'completed', progress: 100 } });
                h.close(); XW.toast('Task completed.', 'success'); load(true);
              } catch (err) { modalError(h, err.message); XW.setBusy(completeBtn, false); }
            });
            var deleteBtn = q('[data-task-delete]', h.foot);
            if (deleteBtn) deleteBtn.addEventListener('click', async function () {
              var yes = await XW.confirm({ title: 'Delete task', message: 'Delete “' + t.title + '”? This cannot be undone.', danger: true, confirmText: 'Delete' });
              if (!yes) return;
              XW.setBusy(deleteBtn, true, 'Deleting…');
              try {
                await api('/tasks/' + t.id + '/delete', { method: 'POST' });
                h.close(); XW.toast('Task deleted.', 'success'); load(true);
              } catch (err) { modalError(h, err.message); XW.setBusy(deleteBtn, false); }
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
            } catch (err) { modalError(h, err.message); }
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
            } catch (err) { modalError(h, err.message); XW.setBusy(confirmBtn, false); }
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
    XW.poll(function () { load(true); }, 30000);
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
    var state = { box: readQuery('box') || 'inbox', q: '', counts: {}, items: [] };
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
      if (!silent) list.innerHTML = skeleton(4);
      var url = '/memos?box=' + encodeURIComponent(state.box);
      if (state.q) url += '&q=' + encodeURIComponent(state.q);
      return api(url).then(function (data) {
        state.items = data.results || [];
        state.counts = data.counts || {};
        renderCounts(); render();
      }).catch(function (err) {
        list.innerHTML = empty('fa-triangle-exclamation', 'Memos could not load', err.message);
        XW.toastError(err);
      });
    }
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
      files: [], removed: [], submitting: false, permissions: null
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
      if (!errorBox) { XW.toast(msg, 'error'); return; }
      errorBox.hidden = false;
      q('span', errorBox).textContent = msg;
      errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
          XW.avatarHtml(u, 'sm') + '<span><strong>' + esc(u.name) + '</strong><small>' + esc(u.title || u.email) + '</small></span>' +
          '<span class="pick">' + icon(on ? 'fa-check' : 'fa-plus') + '</span></button>';
      }).join('');
    }
    function searchContacts(term) {
      if (!contactsEl) return;
      contactsEl.innerHTML = skeleton(2);
      api('/memos/recipients?kind=internal' + (term ? '&q=' + encodeURIComponent(term) : '')).then(function (data) {
        state.contacts = data.results || [];
        renderContacts(state.contacts);
      }).catch(function (err) { contactsEl.innerHTML = '<p class="xw-danger-text">' + esc(err.message) + '</p>'; });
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
        }) : []
      };
      state.submitting = true;
      XW.setBusy(submitAfter ? submitBtn : saveBtn, true, submitAfter ? 'Submitting…' : 'Saving…');
      try {
        var res = memoId
          ? await api('/memos/' + memoId, { method: 'POST', body: payload })
          : await api('/memos', { method: 'POST', body: payload });
        var id = res.memo.id;
        for (var i = 0; i < state.files.length; i++) {
          var f = state.files[i];
          await api('/memos/' + id + '/attachments', {
            method: 'POST',
            body: { filename: f.name, content_type: f.type || 'application/octet-stream', data: await XW.readFileAsDataUrl(f) }
          });
        }
        if (submitAfter) {
          await api('/memos/' + id + '/submit', { method: 'POST' });
          XW.toast('Memo submitted for approval.', 'success');
        } else {
          XW.toast('Draft saved.', 'success');
        }
        location.href = '/dashboard/memos/' + id + '/';
      } catch (err) {
        showError(err.message);
        XW.toastError(err);
        state.submitting = false;
        XW.setBusy(submitAfter ? submitBtn : saveBtn, false);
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
      showError(err.message);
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
        return '<div class="xw-external-row"><strong>' + esc(r.organisation || '') + '</strong><span>' +
          esc(r.name || '') + (r.email ? ' · ' + esc(r.email) : '') + '</span><span class="xw-muted">' +
          esc(r.address || '') + '</span></div>';
      }).join('');
      body.innerHTML = '<article class="xw-card"><div class="xw-memo-body">' +
        esc(m.body || '').replace(/\n/g, '<br>') + '</div>' +
        (atts ? '<div class="xw-attach-list"><h3 class="xw-panel-title">' + icon('fa-paperclip') + ' Attachments</h3>' + atts + '</div>' : '') +
        (external ? '<div class="xw-attach-list"><h3 class="xw-panel-title">' + icon('fa-globe') + ' External recipients</h3>' + external + '</div>' : '') +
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
      box.innerHTML = '<div class="xw-card"><h3 class="xw-panel-title">' + icon('fa-signature') + ' Sign-off trail</h3>' +
        (rolesHtml || '<p class="xw-muted">No signatories required for this memo.</p>') +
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
        render();
        if (state.memo.is_recipient && state.memo.recipient_state && !state.memo.recipient_state.read_at) {
          api('/memos/' + memoId + '/read', { method: 'POST' }).catch(function () {});
        }
      }).catch(function (err) {
        wrap.innerHTML = empty('fa-triangle-exclamation', 'Memo could not load', err.message);
        XW.toastError(err);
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
        list.innerHTML = empty('fa-triangle-exclamation', 'Notifications could not load', err.message);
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
          } catch (err) { feedback(err.message, 'danger'); }
          finally { XW.setBusy(btn, false); }
        });
        paintSwaps();
        paintPreview();
      }).catch(function (err) { body.innerHTML = empty('fa-triangle-exclamation', 'Appearance could not load', err.message); });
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
          field('print_motto', 'Print motto', s.print_motto) +
          field('print_footer', 'Print footer', s.print_footer) +
          '</div><div class="xw-stack" style="margin-top:14px">' +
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
          } catch (err) { feedback(err.message, 'danger'); }
          finally { XW.setBusy(e.currentTarget, false); }
        });
      }).catch(function (err) { body.innerHTML = empty('fa-triangle-exclamation', 'Site settings could not load', err.message); });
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
          } catch (err) { feedback(err.message, 'danger'); }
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
              '</div><div class="xw-alert" data-modal-error hidden></div>',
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
                } catch (err) { modalError(handle, err.message); XW.setBusy(e.currentTarget, false); }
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
      }).catch(function (err) { body.innerHTML = empty('fa-triangle-exclamation', 'Memo policy could not load', err.message); });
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
          } catch (err) { feedback(err.message, 'danger'); }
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
          } catch (err) { feedback(err.message, 'danger'); XW.setBusy(e.currentTarget, false); }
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
                  } catch (err) { modalError(handle, err.message); XW.setBusy(ev.currentTarget, false); }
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
      }).catch(function (err) { body.innerHTML = empty('fa-triangle-exclamation', 'Mosque showcase could not load', err.message); });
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
      body.innerHTML = empty('fa-triangle-exclamation', 'Settings could not load', err.message);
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
          wrap.innerHTML = empty('fa-triangle-exclamation', 'Role map could not load', err.message);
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
          icon('fa-pen') + ' Edit</button><button type="button" class="xw-btn danger small" data-exec-archive="' + x.id + '">' +
          icon('fa-box-archive') + ' Archive</button></div></article>';
      }).join('') : empty('fa-user-tie', 'No executives found', 'Add the first executive for this session.');
      var count = q('[data-exec-count]', root);
      if (count) count.textContent = rows.length + ' executive' + (rows.length === 1 ? '' : 's');
    }
    function load() {
      grid.innerHTML = skeleton(3);
      api('/admin/community/executives').then(function (data) { state.data = data; render(); })
        .catch(function (err) {
          grid.innerHTML = empty('fa-triangle-exclamation', 'Executives could not load', err.message);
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
        '<div class="xw-alert" data-modal-error hidden></div>';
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
            } catch (err) { modalError(handle, err.message); XW.setBusy(e.currentTarget, false); }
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
            } catch (err) { modalError(handle, err.message); XW.setBusy(e.currentTarget, false); }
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
      { value: 'learners', label: 'Learners', description: 'Follow enrolled learners and progress', icon: 'fa-user-graduate' },
      { value: 'certificates', label: 'Certificates', description: 'Review, approve and award certificates', icon: 'fa-certificate' },
      { value: 'design', label: 'Design', description: 'Certificate template and live PDF preview', icon: 'fa-palette' }
    ];
    function paintTrigger() {
      var meta = TAB_OPTIONS.filter(function (t) { return t.value === state.tab; })[0] || TAB_OPTIONS[0];
      var label = q('[data-islam-trigger-label]', root);
      var ico = q('[data-islam-trigger-icon]', root);
      if (label) label.textContent = meta.label;
      if (ico) ico.className = 'fas ' + meta.icon;
    }
    var initialTab = readQuery('tab') || 'overview';
    if (!TAB_OPTIONS.some(function (t) { return t.value === initialTab; })) initialTab = 'overview';
    var state = { tab: initialTab, overview: null, certFilters: { status: '', kind: '', requested: '' }, certs: [], learners: [], design: null };
    var CERT_TONE = { pending: 'warn', approved: 'success', rejected: 'danger', revoked: 'muted' };

    function choose(tab) {
      if (!TAB_OPTIONS.some(function (t) { return t.value === tab; })) tab = 'overview';
      state.tab = tab;
      setQuery({ tab: tab === 'overview' ? null : tab });
      paintTrigger();
      if (tab === 'overview') renderOverview();
      else if (tab === 'content') renderContent();
      else if (tab === 'learners') renderLearners();
      else if (tab === 'certificates') renderCertificates();
      else if (tab === 'design') renderDesign();
    }
    function loadOverview() {
      return api('/admin/islam/overview').then(function (data) {
        state.overview = data;
        return data;
      });
    }
    function renderOverview() {
      body.innerHTML = skeleton(3);
      loadOverview().then(function (d) {
        var c = d.counts || {};
        var modules = d.modules || [];
        body.innerHTML = '<div class=\"xw-stat-grid\">' +
          stat('Modules', c.modules || 0, 'fa-book-quran', '') +
          stat('Published units', c.published_units || 0, 'fa-book-open', 'gold') +
          stat('Learners', c.learners || 0, 'fa-user-graduate', 'info') +
          stat('Certificates pending', c.certificates_pending || 0, 'fa-certificate', 'warn') +
          '</div>' +
          '<div class=\"xw-grid-2\"><section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' +
          icon('fa-layer-group') + ' Modules</h2><p class=\"xw-muted\">Tap a module to edit its units.</p></div>' +
          '<button type=\"button\" class=\"xw-btn subtle small\" data-islam-new-module>' + icon('fa-plus') + ' Module</button></div>' +
          '<div class=\"xw-module-grid\">' + (modules.length ? modules.map(function (m) {
            return '<button type=\"button\" class=\"xw-module-card\" data-islam-module=\"' + esc(m.slug) + '\"><div class=\"xw-module-head\">' +
              '<span class=\"xw-module-ico\">' + icon(m.icon || 'fa-book') + '</span><div><strong>' + esc(m.title) + '</strong><span>' +
              esc(m.kind || m.audience || '') + '</span></div>' + badge(m.enabled ? 'Live' : 'Draft', m.enabled ? 'success' : 'muted') +
              '</div><p>' + esc(m.subtitle || '') + '</p><div class=\"xw-module-foot\"><span>' + (m.unit_count || 0) + ' units</span><span>' +
              (m.published_units || 0) + ' published</span><span>' + (m.quiz_count || 0) + ' quizzes</span></div></button>';
          }).join('') : empty('fa-book-quran', 'No modules yet', 'Create the first Study Hub module.')) + '</div></section>' +
          '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-route') +
          ' Learning paths</h2></div></div><div class=\"xw-stack\">' + ((d.paths || []).length ? (d.paths || []).map(function (p) {
            return '<div class=\"xw-meta-row\"><span>' + esc(p.title || p.slug) + '</span><strong>' +
              esc(p.level || p.kind || '') + '</strong></div>';
          }).join('') : '<p class=\"xw-muted\">No learning paths defined.</p>') + '</div>' +
          '<div class=\"xw-stat-grid\" style=\"margin-top:16px\">' + stat('Qur\'an', (c.surahs || 0) + ' surahs', 'fa-book', '') +
          stat('Hadith', c.hadith || 0, 'fa-scroll', 'gold') + stat('Duas', c.duas || 0, 'fa-hands-praying', 'info') + '</div></section></div>';
      }).catch(function (err) {
        body.innerHTML = empty('fa-lock', 'Studio unavailable', err.status === 403 ? 'You do not manage the Islam Center.' : err.message);
      });
    }
    /* -------- content -------- */
    function moduleForm(m) {
      m = m || {};
      var kinds = [['module', 'Module'], ['path', 'Path'], ['collection', 'Collection']];
      return '<div class=\"xw-form-grid\">' +
        '<div class=\"xw-field span-2\"><label>Title</label><input class=\"xw-input\" data-module-field=\"title\" value=\"' + esc(m.title || '') + '\" maxlength=\"160\"></div>' +
        '<div class=\"xw-field\"><label>Slug</label><input class=\"xw-input\" data-module-field=\"slug\" value=\"' + esc(m.slug || '') + '\" placeholder=\"study-level-1\"></div>' +
        '<div class=\"xw-field\"><label>Kind</label><select class=\"xw-select\" data-module-field=\"kind\">' +
        kinds.map(function (k) { return '<option value=\"' + k[0] + '\"' + (m.kind === k[0] ? ' selected' : '') + '>' + k[1] + '</option>'; }).join('') + '</select></div>' +
        '<div class=\"xw-field span-2\"><label>Subtitle</label><input class=\"xw-input\" data-module-field=\"subtitle\" value=\"' + esc(m.subtitle || '') + '\"></div>' +
        '<div class=\"xw-field span-2\"><label>Description</label><textarea class=\"xw-textarea\" rows=\"3\" data-module-field=\"description_md\">' + esc(m.description_md || '') + '</textarea></div>' +
        '<div class=\"xw-field\"><label>Icon class</label><input class=\"xw-input\" data-module-field=\"icon\" value=\"' + esc(m.icon || 'fa-book-quran') + '\"></div>' +
        '<div class=\"xw-field\"><label>Accent</label><input class=\"xw-input\" data-module-field=\"accent\" value=\"' + esc(m.accent || 'emerald') + '\"></div>' +
        '<div class=\"xw-field\"><label>Audience</label><input class=\"xw-input\" data-module-field=\"audience\" value=\"' + esc(m.audience || '') + '\"></div>' +
        '<div class=\"xw-field\"><label>Order</label><input class=\"xw-input\" type=\"number\" data-module-field=\"order\" value=\"' + (m.order || 0) + '\"></div>' +
        '<div class=\"xw-field\"><label>Est. minutes</label><input class=\"xw-input\" type=\"number\" data-module-field=\"est_minutes\" value=\"' + (m.est_minutes || 0) + '\"></div>' +
        '<label class=\"xw-check\"><input type=\"checkbox\" data-module-field=\"enabled\"' + (m.enabled ? ' checked' : '') + '> Published</label></div>';
    }
    function openModule(m) {
      var h = XW.openModal({
        title: m ? 'Edit module' : 'New module', size: 'wide', body: moduleForm(m),
        footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Cancel</button>' +
          '<button type=\"button\" class=\"xw-btn primary\" data-module-save>Save module</button>',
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
            } catch (err) { modalError(handle, err.message); XW.setBusy(e.currentTarget, false); }
          });
        }
      });
    }
    function unitForm(u, moduleSlug) {
      u = u || {};
      return '<div class=\"xw-form-grid\"><div class=\"xw-field span-2\"><label>Title</label><input class=\"xw-input\" data-unit-field=\"title\" value=\"' + esc(u.title || '') + '\" maxlength=\"200\"></div>' +
        '<div class=\"xw-field\"><label>Slug</label><input class=\"xw-input\" data-unit-field=\"slug\" value=\"' + esc(u.slug || '') + '\"></div>' +
        '<div class=\"xw-field\"><label>Order</label><input class=\"xw-input\" type=\"number\" data-unit-field=\"order\" value=\"' + (u.order || 0) + '\"></div>' +
        '<div class=\"xw-field span-2\"><label>Summary</label><input class=\"xw-input\" data-unit-field=\"summary\" value=\"' + esc(u.summary || '') + '\"></div>' +
        '<div class=\"xw-field span-2\"><label>Body (Markdown)</label><textarea class=\"xw-textarea\" rows=\"9\" data-unit-field=\"body_md\">' + esc(u.body_md || '') + '</textarea></div>' +
        '<div class=\"xw-field\"><label>Content type</label><select class=\"xw-select\" data-unit-field=\"content_type\">' +
        ['lesson', 'reading', 'video', 'quiz', 'practice'].map(function (k) { return '<option value=\"' + k + '\"' + (u.content_type === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
        '<div class=\"xw-field\"><label>Language</label><select class=\"xw-select\" data-unit-field=\"language\">' +
        ['en', 'ar', 'ha', 'yo', 'ig'].map(function (k) { return '<option value=\"' + k + '\"' + (u.language === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') + '</select></div>' +
        '<div class=\"xw-field\"><label>Est. minutes</label><input class=\"xw-input\" type=\"number\" data-unit-field=\"est_minutes\" value=\"' + (u.est_minutes || 0) + '\"></div>' +
        '<label class=\"xw-check\"><input type=\"checkbox\" data-unit-field=\"is_published\"' + (u.is_published ? ' checked' : '') + '> Published</label></div>';
    }
    function openUnit(moduleSlug, u) {
      var h = XW.openModal({
        title: u ? 'Edit unit' : 'New unit', subtitle: moduleSlug, size: 'wide', body: unitForm(u, moduleSlug),
        footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Cancel</button>' +
          (u && u.id ? '<button type=\"button\" class=\"xw-btn danger\" data-unit-delete>' + icon('fa-trash') + ' Delete</button>' : '') +
          '<button type=\"button\" class=\"xw-btn primary\" data-unit-save>Save unit</button>',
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
              handle.close(); XW.toast('Unit saved.', 'success'); openModulePanel(moduleSlug);
            } catch (err) { modalError(handle, err.message); XW.setBusy(e.currentTarget, false); }
          });
          var del = q('[data-unit-delete]', handle.foot);
          if (del) del.addEventListener('click', async function () {
            var yes = await XW.confirm({ title: 'Delete unit', message: 'Delete “' + u.title + '”?', danger: true, confirmText: 'Delete' });
            if (!yes) return;
            try {
              await api('/admin/islam/unit/' + u.id + '/delete', { method: 'POST' });
              handle.close(); XW.toast('Unit deleted.', 'success'); openModulePanel(moduleSlug);
            } catch (err) { modalError(handle, err.message); }
          });
        }
      });
    }
    function openModulePanel(slug) {
      body.innerHTML = skeleton(3);
      api('/admin/islam/module/' + encodeURIComponent(slug)).then(function (d) {
        var m = d.module || {};
        var units = d.units || [];
        body.innerHTML = '<div class=\"xw-row between\" style=\"margin-bottom:14px\"><button type=\"button\" class=\"xw-btn ghost small\" data-islam-back>' +
          icon('fa-arrow-left') + ' All modules</button><button type=\"button\" class=\"xw-btn subtle small\" data-islam-edit-module>' +
          icon('fa-pen') + ' Edit module</button></div><section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' +
          icon(m.icon || 'fa-book') + ' ' + esc(m.title) + '</h2><p class=\"xw-muted\">' + esc(m.subtitle || '') + '</p></div>' +
          '<button type=\"button\" class=\"xw-btn primary small\" data-unit-new>' + icon('fa-plus') + ' Unit</button></div>' +
          '<div class=\"xw-cert-rows\">' + (units.length ? units.map(function (u) {
            return '<div class=\"xw-cert-row\" data-unit-row=\"' + u.id + '\"><span class=\"xw-cert-ico\">' + icon('fa-book-open') + '</span>' +
              '<div class=\"xw-cert-main\"><strong>' + esc(u.title) + '</strong><span>' + esc(u.summary || '') + '</span></div>' +
              badge(u.is_published ? 'Published' : 'Draft', u.is_published ? 'success' : 'muted') +
              '<span class=\"xw-muted small\">' + (u.quiz ? 'Quiz' : 'Reading') + '</span>' +
              '<button type=\"button\" class=\"xw-btn ghost small\" data-unit-edit=\"' + u.id + '\">' + icon('fa-pen') + '</button></div>';
          }).join('') : empty('fa-book', 'No units yet', 'Add the first lesson for this module.')) + '</div></section>';
        body._module = m; body._units = units; body._moduleSlug = slug;
        q('[data-unit-new]', body).addEventListener('click', function () { openUnit(slug, null); });
        q('[data-islam-edit-module]', body).addEventListener('click', function () { openModule(m); });
        q('[data-islam-back]', body).addEventListener('click', function () { choose('content'); });
      }).catch(function (err) { body.innerHTML = empty('fa-triangle-exclamation', 'Module could not load', err.message); });
    }
    function renderContent() {
      body.innerHTML = skeleton(3);
      loadOverview().then(function (d) {
        var modules = d.modules || [];
        body.innerHTML = '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-folder-tree') +
          ' Content library</h2><p class=\"xw-muted\">Modules, units and quizzes published to the Study Hub.</p></div>' +
          '<button type=\"button\" class=\"xw-btn subtle small\" data-islam-new-module>' + icon('fa-plus') + ' New module</button></div>' +
          '<div class=\"xw-module-grid\">' + (modules.length ? modules.map(function (m) {
            return '<button type=\"button\" class=\"xw-module-card\" data-islam-module=\"' + esc(m.slug) + '\"><div class=\"xw-module-head\">' +
              '<span class=\"xw-module-ico\">' + icon(m.icon || 'fa-book') + '</span><div><strong>' + esc(m.title) + '</strong><span>' +
              esc(m.subtitle || '') + '</span></div>' + badge(m.enabled ? 'Live' : 'Draft', m.enabled ? 'success' : 'muted') + '</div>' +
              '<div class=\"xw-module-foot\"><span>' + (m.unit_count || 0) + ' units</span><span>' + (m.published_units || 0) + ' published</span></div></button>';
          }).join('') : empty('fa-book-quran', 'No modules yet', 'Create your first module.')) + '</div></section>';
      }).catch(function (err) { body.innerHTML = empty('fa-lock', 'Content unavailable', err.message); });
    }
    /* -------- learners -------- */
    function renderLearners() {
      body.innerHTML = '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-user-graduate') +
        ' Learners</h2><p class=\"xw-muted\">Progress across the Study Hub.</p></div></div>' +
        '<div class=\"xw-toolbar\"><div class=\"xw-search\">' + icon('fa-magnifying-glass') +
        '<input class=\"xw-input\" data-learner-search placeholder=\"Search name, email or matric number\"></div></div>' +
        '<div class=\"xw-table-wrap\" data-learner-table>' + skeleton(4) + '</div></section>';
      function render(rows) {
        var table = q('[data-learner-table]', body);
        if (!rows.length) { table.innerHTML = empty('fa-user-graduate', 'No learners found', 'Progress appears once students start a unit.'); return; }
        table.innerHTML = '<table class=\"xw-table\"><thead><tr><th>Learner</th><th>Level</th><th>Units</th><th>XP</th><th>Streak</th><th>Certificates</th></tr></thead><tbody>' +
          rows.map(function (u) {
            return '<tr><td><span class=\"xw-user-line\">' + XW.avatarHtml({ name: u.name }, 'sm') + '<span><strong>' +
              esc(u.name) + '</strong><small>' + esc(u.email) + '</small></span></span></td><td>' + esc(u.level || 1) + '</td><td>' +
              (u.completed || 0) + '/' + (u.started || 0) + '</td><td>' + esc(u.xp || 0) + '</td><td>' + esc(u.streak || 0) + ' days</td><td>' +
              (u.certificates || 0) + (u.certificates_pending ? ' · ' + badge(u.certificates_pending + ' pending', 'warn') : '') + '</td></tr>';
          }).join('') + '</tbody></table>';
      }
      function load(term) {
        q('[data-learner-table]', body).innerHTML = skeleton(3);
        api('/admin/islam/learners' + (term ? '?q=' + encodeURIComponent(term) : '')).then(function (d) { render(d.results || []); })
          .catch(function (err) { q('[data-learner-table]', body).innerHTML = empty('fa-triangle-exclamation', 'Learners could not load', err.message); });
      }
      var search = q('[data-learner-search]', body);
      if (search) search.addEventListener('input', debounce(function () { load(search.value.trim()); }, 250));
      load('');
    }
    /* -------- certificates -------- */
    function certRow(c) {
      var status = c.status || 'pending';
      return '<article class=\"xw-cert-row\" data-cert-id=\"' + c.id + '\"><span class=\"xw-cert-ico\">' + icon('fa-certificate') + '</span>' +
        '<div class=\"xw-cert-main\"><strong>' + esc((c.owner && (c.owner.name || c.owner.email)) || 'Learner') + '</strong><span>' +
        esc(c.number || '') + ' · ' + esc(c.level_title || c.kind_label || '') + '</span></div>' +
        badge(status, CERT_TONE[status] || 'muted') + (c.requested ? badge('Requested', 'gold') : '') +
        '<div class=\"xw-cert-actions\">' +
        (status === 'pending' && c.can_decide !== false ? '<button type=\"button\" class=\"xw-btn ghost small\" data-cert-decide=\"' + c.id + '\">' +
          icon('fa-gavel') + ' Decide</button>' : '') +
        '<button type=\"button\" class=\"xw-btn ghost small\" data-cert-preview=\"' + c.id + '\">' + icon('fa-eye') + '</button>' +
        (c.ready_to_download ? '<button type=\"button\" class=\"xw-btn subtle small\" data-cert-download=\"' + c.id + '\">' + icon('fa-download') + '</button>' : '') +
        '</div></article>';
    }
    function renderCertificates() {
      body.innerHTML = skeleton(3);
      var url = '/admin/islam/certificates?status=' + encodeURIComponent(state.certFilters.status) +
        '&kind=' + encodeURIComponent(state.certFilters.kind) + '&requested=' + (state.certFilters.requested ? '1' : '');
      api(url).then(function (d) {
        state.certs = d.results || [];
        body.innerHTML = '<div class=\"xw-stat-grid\">' + stat('Certificates', d.count || 0, 'fa-certificate', '') +
          stat('Pending', (d.results || []).filter(function (c) { return c.status === 'pending'; }).length, 'fa-hourglass-half', 'warn') +
          stat('Ready', (d.results || []).filter(function (c) { return c.ready_to_download; }).length, 'fa-circle-check', 'gold') + '</div>' +
          '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-award') +
          ' Certificates</h2><p class=\"xw-muted\">Dual sign-off: Wakeel and Secretary General.</p></div>' +
          (d.can_manage ? '<button type=\"button\" class=\"xw-btn primary small\" data-cert-award>' + icon('fa-plus') + ' Award certificate</button>' : '') +
          '</div><div class=\"xw-toolbar\"><select class=\"xw-select sm\" data-cert-status><option value=\"\">All statuses</option>' +
          ['pending', 'approved', 'rejected', 'revoked'].map(function (s) { return '<option value=\"' + s + '\"' + (state.certFilters.status === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
          '</select><select class=\"xw-select sm\" data-cert-kind><option value=\"\">All kinds</option><option value=\"study\">Study</option>' +
          '<option value=\"memorization\">Memorization</option></select><label class=\"xw-check\"><input type=\"checkbox\" data-cert-requested' +
          (state.certFilters.requested ? ' checked' : '') + '> Requested only</label></div>' +
          '<div class=\"xw-cert-rows\">' + (state.certs.length ? state.certs.map(certRow).join('') :
            empty('fa-certificate', 'No certificates', 'Award one manually or wait for learner requests.')) + '</div></section>';
        q('[data-cert-status]', body).addEventListener('change', function (e) { state.certFilters.status = e.target.value; renderCertificates(); });
        q('[data-cert-kind]', body).addEventListener('change', function (e) { state.certFilters.kind = e.target.value; renderCertificates(); });
        q('[data-cert-requested]', body).addEventListener('change', function (e) { state.certFilters.requested = e.target.checked; renderCertificates(); });
        var award = q('[data-cert-award]', body);
        if (award) award.addEventListener('click', openAward);
      }).catch(function (err) {
        body.innerHTML = empty('fa-lock', 'Certificates unavailable', err.status === 403 ? 'You do not manage certificates.' : err.message);
      });
    }
    function previewCert(id) {
      XW.apiBlob('/admin/islam/certificate/' + id + '/preview').then(function (blob) {
        var url = URL.createObjectURL(blob);
        XW.openModal({
          title: 'Certificate preview', subtitle: 'Watermarked until both offices approve', size: 'wide',
          body: '<iframe class=\"xw-pdf-frame\" src=\"' + url + '\" title=\"Certificate preview\"></iframe>',
          footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Close</button>',
          onClose: function () { URL.revokeObjectURL(url); }
        });
      }).catch(XW.toastError);
    }
    function openDecide(id) {
      var cert = state.certs.find(function (c) { return c.id === Number(id); });
      if (!cert) return;
      var h = XW.openModal({
        title: 'Certificate decision', subtitle: cert.number,
        body: '<div class=\"xw-field\"><label>Decision</label><select class=\"xw-select\" data-cert-decision>' +
          '<option value=\"approved\">Approve</option><option value=\"rejected\">Reject</option><option value=\"revoked\">Revoke</option></select></div>' +
          '<div class=\"xw-field\"><label>Note</label><textarea class=\"xw-textarea\" rows=\"3\" data-cert-note></textarea></div>',
        footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Cancel</button>' +
          '<button type=\"button\" class=\"xw-btn primary\" data-cert-decide-save>Record decision</button>',
        onOpen: function (handle) {
          q('[data-cert-decide-save]', handle.foot).addEventListener('click', async function (e) {
            XW.setBusy(e.currentTarget, true, 'Saving…');
            try {
              await api('/admin/islam/certificate/' + id + '/decide', { method: 'POST', body: {
                decision: q('[data-cert-decision]', handle.body).value,
                note: q('[data-cert-note]', handle.body).value.trim()
              } });
              handle.close(); XW.toast('Decision recorded.', 'success'); renderCertificates();
            } catch (err) { modalError(handle, err.message); XW.setBusy(e.currentTarget, false); }
          });
        }
      });
    }
    function openAward() {
      var picked = null;
      var h = XW.openModal({
        title: 'Award certificate', subtitle: 'Search a learner and choose their level.',
        body: '<div class=\"xw-field\"><label>Find learner</label><input class=\"xw-input\" data-award-search placeholder=\"Name, email or matric number\"></div>' +
          '<div class=\"xw-contact-list\" data-award-results><p class=\"xw-muted small\">Start typing to search learners.</p></div>' +
          '<div class=\"xw-form-grid\"><div class=\"xw-field\"><label>Level</label><select class=\"xw-select\" data-award-level>' +
          [1, 2, 3, 4, 5, 6].map(function (l) { return '<option value=\"' + l + '\">Level ' + l + '</option>'; }).join('') + '</select></div>' +
          '<div class=\"xw-field\"><label>Note</label><input class=\"xw-input\" data-award-note placeholder=\"Optional note\"></div></div>' +
          '<div class=\"xw-alert\" data-modal-error hidden></div>',
        footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Cancel</button>' +
          '<button type=\"button\" class=\"xw-btn primary\" data-award-save disabled>' + icon('fa-certificate') + ' Award</button>',
        onOpen: function (handle) {
          var results = q('[data-award-results]', handle.body);
          var search = q('[data-award-search]', handle.body);
          var save = q('[data-award-save]', handle.foot);
          var learners = [];
          function renderRows() {
            results.innerHTML = learners.map(function (u) {
              var certs = (u.certificates || []).map(function (c) { return c.level; });
              return '<button type=\"button\" class=\"xw-contact' + (picked && picked.id === u.id ? ' picked' : '') + '\" data-award-user=\"' + u.id + '\">' +
                XW.avatarHtml({ name: u.name }, 'sm') + '<span><strong>' + esc(u.name) + '</strong><small>' + esc(u.email) +
                ' · passed ' + ((u.passed_levels || []).join(', ') || 'none') + '</small></span><span class=\"pick\">' +
                icon(picked && picked.id === u.id ? 'fa-check' : 'fa-plus') + '</span></button>';
            }).join('');
            save.disabled = !picked;
          }
          search.addEventListener('input', debounce(function () {
            var term = search.value.trim();
            if (term.length < 2) { results.innerHTML = '<p class=\"xw-muted small\">Keep typing…</p>'; return; }
            results.innerHTML = skeleton(2);
            api('/admin/islam/certificate-learners?q=' + encodeURIComponent(term)).then(function (d) {
              learners = d.results || [];
              if (!learners.length) results.innerHTML = empty('fa-user-slash', 'No learners found', 'Try another search.');
              else renderRows();
            }).catch(function (err) { results.innerHTML = '<p class=\"xw-danger-text\">' + esc(err.message) + '</p>'; });
          }, 260));
          results.addEventListener('click', function (e) {
            var b = e.target.closest('[data-award-user]');
            if (!b) return;
            picked = learners.find(function (u) { return u.id === Number(b.getAttribute('data-award-user')); });
            renderRows();
          });
          save.addEventListener('click', async function () {
            if (!picked) return;
            XW.setBusy(save, true, 'Awarding…');
            try {
              var res = await api('/admin/islam/certificates/award', { method: 'POST', body: {
                user_id: picked.id, level: Number(q('[data-award-level]', handle.body).value),
                note: q('[data-award-note]', handle.body).value.trim()
              } });
              handle.close(); XW.toast('Certificate created.', 'success'); renderCertificates();
            } catch (err) {
              if (err.data && err.data.code === 'override_required') {
                var yes = await XW.confirm({ title: 'Override needed', message: err.message || 'This learner has not passed the level. Award anyway?', danger: true, confirmText: 'Award anyway' });
                if (yes) {
                  try {
                    await api('/admin/islam/certificates/award', { method: 'POST', body: {
                      user_id: picked.id, level: Number(q('[data-award-level]', handle.body).value),
                      note: q('[data-award-note]', handle.body).value.trim(), confirm_override: true
                    } });
                    handle.close(); XW.toast('Certificate created with override.', 'success'); renderCertificates();
                  } catch (err2) { modalError(handle, err2.message); XW.setBusy(save, false); }
                } else XW.setBusy(save, false);
                return;
              }
              modalError(handle, err.message); XW.setBusy(save, false);
            }
          });
        }
      });
    }
    /* -------- design -------- */
    function renderDesign() {
      body.innerHTML = skeleton(3);
      api('/admin/islam/certificate-design').then(function (d) {
        state.design = d;
        var design = d.design || {};
        var enums = d.enums || {};
        var templates = d.templates || [];
        function selectRow(name, label, values, current) {
          return '<div class=\"xw-field\"><label>' + esc(label) + '</label><select class=\"xw-select\" data-design-field=\"' + name + '\">' +
            values.map(function (v) { return '<option value=\"' + esc(v) + '\"' + (String(current) === String(v) ? ' selected' : '') + '>' +
              esc(String(v).replace(/_/g, ' ')) + '</option>'; }).join('') + '</select></div>';
        }
        function colorRow(name, label, current) {
          return '<div class=\"xw-field\"><label>' + esc(label) + '</label><input class=\"xw-input\" type=\"color\" data-design-field=\"' + name +
            '\" value=\"' + esc(current || '#ffffff') + '\"></div>';
        }
        function textRow(name, label, current, rows) {
          return '<div class=\"xw-field span-2\"><label>' + esc(label) + '</label>' +
            (rows ? '<textarea class=\"xw-textarea\" rows=\"' + rows + '\" data-design-field=\"' + name + '\">' + esc(current || '') + '</textarea>' :
              '<input class=\"xw-input\" data-design-field=\"' + name + '\" value=\"' + esc(current || '') + '\">') + '</div>';
        }
        var toggles = [['show_logo', 'Logo'], ['show_seal', 'Seal'], ['show_qr', 'QR code'], ['show_score', 'Score'], ['show_number', 'Certificate number']];
        body.innerHTML = '<section class=\"xw-card\"><div class=\"xw-card-head\"><div><h2 class=\"xw-panel-title\">' + icon('fa-palette') +
          ' Certificate design</h2><p class=\"xw-muted\">Ten presets, then fine-tune every detail. Preview before saving.</p></div></div>' +
          '<div class=\"xw-form-grid\">' +
          '<div class=\"xw-field span-2\"><label>Template preset</label><select class=\"xw-select\" data-design-field=\"template\">' +
          templates.map(function (t) { return '<option value=\"' + esc(t.id) + '\"' + (design.template === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select></div>' +
          selectRow('orientation', 'Orientation', enums.orientation || ['landscape', 'portrait'], design.orientation) +
          selectRow('border_style', 'Border', enums.border_style || ['ornate', 'double', 'geometric', 'minimal'], design.border_style) +
          selectRow('logo_position', 'Logo position', enums.logo_position || ['top-center', 'top-left', 'watermark'], design.logo_position) +
          selectRow('signature_style', 'Signature style', enums.signature_style || ['line', 'underline'], design.signature_style) +
          colorRow('paper_color', 'Paper', design.paper_color) + colorRow('ink_color', 'Ink', design.ink_color) +
          colorRow('muted_color', 'Muted text', design.muted_color) + colorRow('accent_color', 'Accent', design.accent_color) +
          colorRow('gold_color', 'Gold', design.gold_color) +
          textRow('title', 'Title', design.title) + textRow('subtitle', 'Subtitle', design.subtitle) +
          textRow('certifies_label', 'Certifies label', design.certifies_label) + textRow('presented_label', 'Presented label', design.presented_label) +
          textRow('body_template', 'Body template', design.body_template, 3) +
          textRow('arabic_bismillah', 'Bismillah', design.arabic_bismillah) + textRow('arabic_line', 'Arabic line', design.arabic_line) +
          textRow('wakeel_title', 'Wakeel title', design.wakeel_title) + textRow('secretary_general_title', 'Secretary General title', design.secretary_general_title) +
          textRow('footer_text', 'Footer', design.footer_text) + textRow('footer_note', 'Footer note', design.footer_note, 2) +
          '</div><div class=\"xw-stack\" style=\"margin-top:12px\">' + toggles.map(function (t) {
            return '<label class=\"xw-switch-row\"><span><strong>' + t[1] + '</strong></span><input type=\"checkbox\" data-design-field=\"' + t[0] +
              '\"' + (design[t[0]] ? ' checked' : '') + '><span class=\"xw-switch\" aria-hidden=\"true\"></span></label>';
          }).join('') + '</div>' +
          '<div class=\"xw-row\" style=\"margin-top:18px\"><button type=\"button\" class=\"xw-btn primary\" data-design-save>' + icon('fa-floppy-disk') +
          ' Save design</button><button type=\"button\" class=\"xw-btn subtle\" data-design-preview>' + icon('fa-eye') + ' Preview PDF</button>' +
          '<button type=\"button\" class=\"xw-btn ghost\" data-design-reset>Reset to default</button></div></section>';
        function currentConfig() {
          var config = {};
          qa('[data-design-field]', body).forEach(function (input) {
            var key = input.getAttribute('data-design-field');
            if (input.type === 'checkbox') config[key] = input.checked;
            else config[key] = input.value;
          });
          return config;
        }
        q('[data-design-save]', body).addEventListener('click', async function (e) {
          XW.setBusy(e.currentTarget, true, 'Saving…');
          try {
            var res = await api('/admin/islam/certificate-design/save', { method: 'POST', body: { config: currentConfig() } });
            XW.toast('Certificate design saved.', 'success');
            XW.setBusy(e.currentTarget, false);
          } catch (err) {
            var msg = err.message;
            if (err.data && err.data.errors) msg += ' ' + Object.keys(err.data.errors).map(function (k) { return k + ': ' + err.data.errors[k]; }).join('; ');
            XW.toast(msg, 'error');
            XW.setBusy(e.currentTarget, false);
          }
        });
        q('[data-design-preview]', body).addEventListener('click', function (e) {
          XW.setBusy(e.currentTarget, true, 'Rendering…');
          XW.apiBlob('/admin/islam/certificate-design/preview', { method: 'POST', body: { config: currentConfig() } }).then(function (blob) {
            var url = URL.createObjectURL(blob);
            XW.openModal({
              title: 'Design preview', subtitle: 'A4 render with sample learner', size: 'wide',
              body: '<iframe class=\"xw-pdf-frame\" src=\"' + url + '\" title=\"Design preview\"></iframe>',
              footer: '<button type=\"button\" class=\"xw-btn ghost\" data-modal-close>Close</button>',
              onClose: function () { URL.revokeObjectURL(url); }
            });
            XW.setBusy(e.currentTarget, false);
          }).catch(function (err) { XW.toastError(err); XW.setBusy(e.currentTarget, false); });
        });
        q('[data-design-reset]', body).addEventListener('click', async function () {
          var yes = await XW.confirm({ title: 'Reset design', message: 'Restore the default certificate design?', danger: true, confirmText: 'Reset' });
          if (!yes) return;
          try {
            await api('/admin/islam/certificate-design/reset', { method: 'POST' });
            XW.toast('Design reset.', 'success'); renderDesign();
          } catch (err) { XW.toastError(err); }
        });
      }).catch(function (err) {
        body.innerHTML = empty('fa-lock', 'Design unavailable', err.status === 403 ? 'You cannot edit certificate design.' : err.message);
      });
    }

    if (pickerBtn) pickerBtn.addEventListener('click', function () {
      XW.openPicker({
        eyebrow: 'Islam Center', title: 'Choose a studio section',
        subtitle: 'Modules, learners, certificates and design in one glass picker.',
        icon: 'fa-compass', value: state.tab, searchable: false, options: TAB_OPTIONS,
        onSelect: choose
      });
    });
    root.addEventListener('click', function (e) {
      if (e.target.closest('[data-islam-new-module]')) { openModule(null); return; }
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
          return '<div class=\"xw-meta-row\"><span><strong>' + esc(c.name) + '</strong><small class=\"xw-muted\"> · ' +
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
        }).catch(function (err) { list.innerHTML = empty('fa-triangle-exclamation', 'Questions could not load', err.message); });
      }
    }
    wrap.innerHTML = skeleton(3);
    api('/admin/cbt/overview').then(function (d) {
      state.overview = d;
      renderOverview();
    }).catch(function (err) {
      wrap.innerHTML = empty('fa-lock', 'CBT studio unavailable', err.status === 403 ? 'You do not manage CBT.' : err.message);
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
          '<div data-data-preview></div><div class=\"xw-alert\" data-modal-error hidden></div>',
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
            } catch (err) { modalError(handle, err.message); }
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
            } catch (err) { modalError(handle, err.message); XW.setBusy(confirmBtn, false); }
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
      box.innerHTML = empty('fa-lock', 'Data tools unavailable', err.status === 403 ? 'DataHub is restricted to super administrators.' : err.message);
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
