/**
 * NAMETS exco actions: one behaviour for every list and form in the dashboard.
 *
 *  - Small actions (delete, approve, show or hide, bulk) happen in place. The
 *    page that comes back from the server is merged into the one on screen, so
 *    rows, totals and badges always show what is really saved, and the message
 *    is always the server's own.
 *  - When an answer is lost on the way, the page is read again before anything
 *    is said. It never claims a failure it has not seen.
 *  - Saving a form shows that it is working and cannot be sent twice.
 *
 * Opt out with data-native on a link or form.
 */
(function () {
  'use strict';
  var content = document.querySelector('.dash-content');
  if (window.ExcoActions || !content) return;

  var WAIT_MS = 45000;
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- what the server sent, so changes made by scripts are left alone ---------- */
  var served = new WeakMap();
  function attrsOf(el) {
    var out = {};
    for (var i = 0; i < el.attributes.length; i++) out[el.attributes[i].name] = el.attributes[i].value;
    return out;
  }
  function remember(root) {
    served.set(root, attrsOf(root));
    for (var n = root.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 1) remember(n);
      else if (n.nodeType === 3) served.set(n, n.nodeValue);
    }
  }
  remember(content);
  foldFilters();
  document.addEventListener('namets:content', function () { remember(content); foldFilters(); });

  /* On a phone a long filter form pushes the list off the screen, so only the
     search box stays out and the rest opens from one button (styles: .xa-fold). */
  function foldFilters() {
    content.querySelectorAll('form').forEach(function (form) {
      if ((form.getAttribute('method') || 'get').toLowerCase() !== 'get' || form.classList.contains('xa-fold')) return;
      var extras = form.querySelectorAll('select, input[type=date]');
      if (extras.length < 2) return;
      var used = 0;
      extras.forEach(function (el) {
        if (el.value && !(el.tagName === 'SELECT' && el.selectedIndex === 0)) used += 1;
        while (el.parentElement !== form && el.parentElement.querySelectorAll('select, input:not([type=hidden])').length === 1) el = el.parentElement;
        el.classList.add('xa-extra');
      });
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'xa-filters';
      button.setAttribute('aria-expanded', 'false');
      button.innerHTML = '<i class="fas fa-sliders" aria-hidden="true"></i> <span></span>';
      button.lastChild.textContent = used ? 'More filters (' + used + ' on)' : 'More filters';
      button.addEventListener('click', function () {
        button.setAttribute('aria-expanded', String(form.classList.toggle('xa-open')));
      });
      form.classList.add('xa-fold');
      form.appendChild(button);
    });
  }

  /* ---------- merging ---------- */
  var SKIP = /^(SCRIPT|STYLE|CANVAS|IFRAME|TEMPLATE)$/;
  function known(el) { return Array.prototype.filter.call(el.children, function (c) { return served.has(c) && !c.xaLeaving; }); }
  function sig(el, attrs) { return el.tagName + '.' + String(attrs['class'] || '').trim().split(/\s+/)[0] + '#' + (attrs.id || ''); }
  function keyOf(el) {
    var box = el.querySelector('input[type=checkbox][value]:not([value=on])');
    if (box) return 'v' + box.value;
    if (el.dataset && el.dataset.id) return 'd' + el.dataset.id;
    var real = 'form[action]:not([action=""]),a[href]:not([href^="#"]):not([href^="javascript"])';
    var link = el.matches(real) ? el : el.querySelector(real);
    if (link) return 'u' + (link.getAttribute('action') || link.getAttribute('href')).split('?')[0];
    return 't' + el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60);
  }
  function group(list, attrs) {
    var g = {};
    list.forEach(function (el) { var s = sig(el, attrs(el)); (g[s] = g[s] || []).push(el); });
    return g;
  }
  function texts(el) {
    return Array.prototype.filter.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); });
  }
  function mark(el) {
    var spot = el.closest('tr,[class*=card],[class*=stat],li,.badge-sm') || el;
    if (calm || spot === content || spot.offsetHeight > 400) return;
    spot.classList.remove('xa-changed'); void spot.offsetWidth; spot.classList.add('xa-changed');
    setTimeout(function () { spot.classList.remove('xa-changed'); }, 1200);
  }

  function merge(live, next, note) {
    var was = served.get(live) || attrsOf(live);
    var now = attrsOf(next);
    Object.keys(was).concat(Object.keys(now)).forEach(function (name) {
      if (was[name] === now[name]) return;
      if (now[name] === undefined) live.removeAttribute(name); else live.setAttribute(name, now[name]);
      if (name === 'value' && 'value' in live) live.value = now[name] || '';
    });
    served.set(live, now);
    if (live.type === 'checkbox' || live.type === 'radio') {
      if (live.checked !== next.hasAttribute('checked')) {
        live.checked = next.hasAttribute('checked');
        note.unticked = live;
      }
    }

    var a = texts(live).filter(function (n) { return served.has(n); });
    var b = texts(next);
    if (a.length === b.length) {
      a.forEach(function (n, i) {
        if (served.get(n).trim() === b[i].nodeValue.trim()) return;
        n.nodeValue = b[i].nodeValue; served.set(n, n.nodeValue); mark(live);
      });
    } else if (!next.children.length && !live.children.length) {
      live.textContent = next.textContent; remember(live); mark(live);
    } else {
      note.reload = true;
    }

    var olds = group(known(live), function (el) { return served.get(el); });
    var pairs = new Map();
    var fresh = Array.prototype.slice.call(next.children);
    var news = group(fresh, attrsOf);
    Object.keys(olds).forEach(function (s) {
      var o = olds[s], n = news[s] || [];
      if (o.length === 1 && n.length === 1 && !/^(TR|LI)\./.test(s)) { pairs.set(n[0], o[0]); return; }
      var byKey = {};
      n.forEach(function (el) { var k = keyOf(el); (byKey[k] = byKey[k] || []).push(el); });
      o.forEach(function (el) {
        var match = (byKey[keyOf(el)] || []).shift();
        if (match) pairs.set(match, el); else leave(el);
      });
    });
    var before = null;
    fresh.forEach(function (el) {
      var mine = pairs.get(el);
      if (mine) { if (!SKIP.test(el.tagName)) merge(mine, el, note); before = mine; return; }
      if (SKIP.test(el.tagName)) return;
      var copy = document.importNode(el, true);
      if (copy.matches('button,input,canvas,[data-xl-list]') || copy.querySelector('button,input,canvas')) note.reload = true;
      live.insertBefore(copy, before ? before.nextSibling : live.firstChild);
      remember(copy); before = copy;
      if (!calm && copy.animate) copy.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    });
  }

  function leave(el) {
    el.xaLeaving = true;
    el.style.pointerEvents = 'none';
    if (calm || !el.animate || !el.offsetHeight) { el.remove(); return; }
    var h = el.offsetHeight;
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(18px)' }],
      { duration: 190, easing: 'ease-in', fill: 'forwards' }).onfinish = function () {
      if (el.tagName === 'TR') { el.remove(); return; }
      el.style.overflow = 'hidden'; el.style.boxSizing = 'border-box'; el.style.minHeight = '0';
      el.animate([{ height: h + 'px' }, { height: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0 }],
        { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' }).onfinish = function () { el.remove(); };
    };
  }

  /* ---------- messages ---------- */
  function say(text, type) { window.NAMETS.notify(text, type); }
  function flashOf(doc) {
    var layer = doc.querySelector('[data-namets-flash-layer]');
    return layer && layer.querySelector('[data-namets-flash-toast],[data-namets-flash-modal]') ? layer : null;
  }
  function showFlash(layer) {
    if (!layer) return;
    var old = document.querySelector('[data-namets-flash-layer]');
    layer = document.importNode(layer, true);
    if (old) old.replaceWith(layer); else content.before(layer);
    if (window.NametsFlash) window.NametsFlash.init(layer);
  }
  /* The server hands out a message once, so take it along to the next page. */
  function go(url, layer) {
    try {
      if (layer) sessionStorage.setItem('xa:flash', layer.outerHTML);
      if (new URL(url, location.href).pathname === location.pathname) {
        sessionStorage.setItem('xa:scroll', JSON.stringify([location.pathname, window.scrollY]));
      }
    } catch (e) {}
    if (new URL(url, location.href).href === location.href) location.reload(); else location.assign(url);
  }
  try {
    var kept = sessionStorage.getItem('xa:flash');
    if (kept) {
      sessionStorage.removeItem('xa:flash');
      var held = new DOMParser().parseFromString(kept, 'text/html');
      if (!flashOf(document)) window.addEventListener('DOMContentLoaded', function () { showFlash(flashOf(held)); });
    }
    var spot = JSON.parse(sessionStorage.getItem('xa:scroll') || 'null');
    sessionStorage.removeItem('xa:scroll');
    if (spot && spot[0] === location.pathname) window.scrollTo(0, spot[1]);
  } catch (e) {}

  /* ---------- busy ---------- */
  var bar = document.getElementById('dashProgress');
  function progress(on) {
    if (!bar) return;
    bar.style.opacity = on ? '1' : '0';
    bar.style.width = on ? '70%' : '100%';
    if (!on) setTimeout(function () { bar.style.width = '0%'; }, 260);
  }
  function busy(el, on) {
    progress(on);
    if (!el) return;
    el.classList.toggle('xa-busy', on);
    if (on) el.setAttribute('aria-busy', 'true'); else el.removeAttribute('aria-busy');
  }

  /* ---------- talking to the server ---------- */
  function token() {
    var m = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/);
    var meta = document.querySelector('meta[name="csrf-token"]');
    return m ? decodeURIComponent(m[1]) : (meta && meta.content) || '';
  }
  function load(url, options) {
    var ctl = new AbortController();
    var timer = setTimeout(function () { ctl.abort(); }, WAIT_MS);
    options = Object.assign({ credentials: 'same-origin', cache: 'no-store', signal: ctl.signal }, options || {});
    return fetch(url, options).then(function (res) {
      var file = /attachment/i.test(res.headers.get('content-disposition') || '');
      return (file ? res.blob() : res.text()).then(function (body) {
        clearTimeout(timer);
        return { res: res, file: file ? body : null, doc: file ? null : new DOMParser().parseFromString(body, 'text/html') };
      });
    }, function (e) { clearTimeout(timer); throw e; });
  }
  function save(got) {
    var name = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(got.res.headers.get('content-disposition') || '');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(got.file);
    a.download = name ? decodeURIComponent(name[1]) : 'download';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
  }
  function put(doc, layer) {
    var note = {};
    merge(content, doc.querySelector('.dash-content'), note);
    if (note.reload) { go(location.href, layer); return; }
    showFlash(layer);
    // Counters such as "3 selected" listen for this.
    if (note.unticked && /ids$/.test(note.unticked.name || '')) note.unticked.dispatchEvent(new Event('change', { bubbles: true }));
    content.querySelectorAll('.modal-overlay.active').forEach(function (box) { box.classList.remove('active'); });
    var bar = content.querySelector('#bulkBar');
    var ticked = Array.prototype.some.call(content.querySelectorAll('.row-check:checked, .row-select:checked, .row-checkbox:checked'), function (box) {
      for (var el = box; el && el !== content; el = el.parentElement) if (el.xaLeaving) return false;
      return true;
    });
    if (bar && !ticked) bar.classList.remove('active');
  }
  /* No clear answer: read the page again and show what is there. */
  function look() {
    return load(location.href).then(function (got) {
      if (!got.res.ok || !got.doc || !got.doc.querySelector('.dash-content')) throw new Error('no page');
      put(got.doc, null);
      say('The answer got lost on the way, so this page was read again. It now shows what is saved.', 'warning');
    }).catch(function () {
      say('The connection dropped, so it is not clear whether that was saved. Refresh this page when you are back online.', 'error');
    });
  }

  var running = false;
  function act(url, body, el) {
    if (running) return Promise.resolve();
    running = true;
    busy(el, true);
    if (token()) body.set('csrfmiddlewaretoken', token());
    return load(url, { method: 'POST', body: body }).then(function (got) {
      if (got.file) { save(got); return; }
      var res = got.res, end = new URL(res.url || url, location.href);
      if (/\/(login|namets-exco)\b/.test(end.pathname)) { location.assign(location.href); return; }
      if (res.status === 403) {
        var why = got.doc.querySelector('body > p');
        say(/csrf/i.test(got.doc.body.textContent) || !why
          ? 'This page has been open too long. Refresh it, then try again.' : why.textContent.trim(), 'error');
        return;
      }
      if (!res.ok || !got.doc.querySelector('.dash-content')) return look();
      var layer = flashOf(got.doc);
      if (end.pathname !== location.pathname) { go(end.href, layer); return; }
      if (end.search === location.search) { put(got.doc, layer); return; }
      // The list came back without the filter or page being looked at: ask for that view.
      return load(location.href).then(function (view) { put(view.doc, layer); }, function () { go(location.href, layer); });
    }, look).catch(look).then(function () { running = false; busy(el, false); shut(el); });
  }

  /* ---------- which forms can happen in place ---------- */
  function small(form) {
    return content.contains(form) && (form.getAttribute('method') || '').toLowerCase() === 'post' &&
      !form.getAttribute('target') && !form.closest('[data-native]') &&
      Array.prototype.every.call(form.elements, function (e) {
        return /^(hidden|checkbox|radio|submit|button|select-one|fieldset|output)$/.test(e.type);
      });
  }
  /* A page's own pop-up has done its job once the answer is in. */
  function shut(el) {
    var box = el && el.closest('[class*=modal],[id$=Modal]');
    while (box && box.parentElement && box.parentElement.closest('[class*=modal],[id$=Modal]')) box = box.parentElement.closest('[class*=modal],[id$=Modal]');
    if (!box) return;
    box.classList.remove('active', 'show', 'open', 'is-open');
    if (box.style.display && box.style.display !== 'none') box.style.display = 'none';
    document.body.style.overflow = '';
  }
  /* Not form.action: a field named "action" would answer in its place. The same goes for target. */
  function addressOf(form, by) {
    return new URL((by && by.getAttribute('formaction')) || form.getAttribute('action') || location.href, location.href).href;
  }
  function bodyOf(form, by) {
    var body = new FormData(form);
    if (by && by.name) body.append(by.name, by.value);
    return body;
  }
  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (ev.defaultPrevented || !content.contains(form) || (form.getAttribute('method') || '').toLowerCase() !== 'post') return;
    if (form.xaSent) { ev.preventDefault(); return; }
    if (small(form)) {
      ev.preventDefault();
      act(addressOf(form, ev.submitter), bodyOf(form, ev.submitter), ev.submitter || form);
      return;
    }
    if (form.getAttribute('target') || form.closest('[data-native]')) return;
    if (document.getElementById('impersonation-banner')) {
      ev.preventDefault();
      say('You are viewing as someone else, which is for looking only. Return to your own account to make changes.', 'error');
      return;
    }
    var key = form.querySelector('[name=csrfmiddlewaretoken]');
    if (key && token()) key.value = token();
    form.xaSent = true;
    setTimeout(function () { busy(ev.submitter, true); }, 0);
    // A download leaves this page open, so free the button again.
    setTimeout(function () { form.xaSent = false; busy(ev.submitter, false); }, WAIT_MS);
  });
  window.addEventListener('pageshow', function () {
    progress(false);
    document.querySelectorAll('.xa-busy').forEach(function (el) { busy(el, false); });
    document.querySelectorAll('form').forEach(function (f) { f.xaSent = false; });
  });
  /* Older page scripts ask first and then call form.submit(), which sends no event. */
  var plain = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function () {
    if (small(this)) { act(addressOf(this), bodyOf(this), this.querySelector('[type=submit]')); return; }
    progress(content.contains(this));
    plain.call(this);
  };

  /* ---------- asking first ---------- */
  function nameNear(el) {
    if (el.dataset.name) return el.dataset.name;
    var box = el.closest('tr,li,[class*=card],[class*=item]');
    var t = box && box !== content && box.querySelector('h2,h3,h4,h5,strong,[class*=title],[class*=name],td:not(:has(input))');
    return t ? t.textContent.replace(/\s+/g, ' ').trim().slice(0, 90) : '';
  }
  function askDelete(link) {
    var name = nameNear(link);
    var url = link.href;
    var open = true;
    var answer = window.NAMETS.confirm({
      title: name ? 'Delete “' + name + '”?' : 'Delete this?',
      message: 'This cannot be undone.', danger: true, confirmText: 'Delete', cancelText: 'Keep it'
    });
    var words = document.getElementById('nametsConfirmText');
    // The server's own warning, and whether deleting is allowed at all.
    load(url).then(function (got) {
      if (!open || !got.res.ok || !got.doc) return;
      var page = got.doc.querySelector('.dash-content');
      if (page && !page.querySelector('form[method=post]')) {
        document.getElementById('nametsConfirmCancel').click();
        showFlash(flashOf(got.doc));
        return;
      }
      var warn = page && page.querySelector('.warning,.warn');
      var text = warn ? warn.textContent.replace(/\s+/g, ' ').trim() : '';
      if (text) words.textContent = text;
    }, function () {});
    answer.then(function (yes) {
      open = false;
      if (!yes) return;
      var body = new FormData();
      body.append('csrfmiddlewaretoken', token());
      act(url, body, link);
    });
  }

  document.addEventListener('click', function (ev) {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0 || !ev.target.closest) return;
    var el = ev.target.closest('a,button,input[type=submit]');
    if (!el || !content.contains(el) || el.closest('[data-native],[data-xl-delete]')) return;
    var link = el.tagName === 'A' ? el : null;
    if (link && /\/delete\/?$/.test(link.pathname) && link.getAttribute('href').charAt(0) !== '#') {
      ev.preventDefault(); ev.stopPropagation();
      if (!running) askDelete(link);
      return;
    }
    var ask = el.getAttribute('data-confirm');
    var more = el.getAttribute('data-confirm-more') || '';
    var yesWord = el.getAttribute('data-confirm-yes');
    var danger = el.hasAttribute('data-danger');
    // A bulk button names the action and how many rows it will touch.
    var pick = ask !== null && el.form && el.form.querySelector('select[name*=action]');
    if (pick && !el.xaSure) {
      var count = Array.prototype.filter.call(el.form.elements, function (e) { return e.type === 'checkbox' && /id/.test(e.name) && e.checked; }).length;
      if (!pick.value || !count) {
        ev.preventDefault(); ev.stopPropagation();
        say(pick.value ? 'Tick at least one row first.' : 'Choose an action first.', 'warning');
        return;
      }
      yesWord = pick.selectedOptions[0].textContent.replace(/[^\p{L}\p{N}\s&-]/gu, '').replace(/\s+/g, ' ').trim();
      if (pick.value === 'send_email') el.xaSure = true;  // has its own preview
      danger = /delete|remove/.test(pick.value);
      ask = yesWord + '?';
      more = (count === 1 ? '1 row is ticked.' : count + ' rows are ticked.') + (danger ? ' This cannot be undone.' : '');
    }
    if (!ask && !(link && link.hasAttribute('data-post'))) return;
    if (el.xaSure) { el.xaSure = false; return; }
    ev.preventDefault(); ev.stopPropagation();
    var words = el.textContent.replace(/\s+/g, ' ').trim();
    var ready = ask ? window.NAMETS.confirm({
      title: ask, message: more, danger: danger, confirmText: yesWord || (/\p{L}/u.test(words) ? words : 'Yes')
    }) : Promise.resolve(true);
    ready.then(function (yes) {
      if (!yes) return;
      if (link) {
        var body = new FormData();
        body.append('csrfmiddlewaretoken', token());
        act(link.href, body, link);
      } else { el.xaSure = true; el.click(); }
    });
  }, true);

  /* ---------- a form that came back with a problem: go to it ---------- */
  window.addEventListener('DOMContentLoaded', function () {
    var wrong = content.querySelector('.errorlist,.field-error,.invalid-feedback:not(:empty),[class*=form-error]:not(:empty)');
    if (!wrong || !wrong.offsetParent) return;
    wrong.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    var box = wrong.closest('div,p,td');
    var field = box && box.querySelector('input:not([type=hidden]),select,textarea');
    if (field) field.focus({ preventScroll: true });
  });

  window.ExcoActions = { act: act, merge: put };

  /* A page address typed as ordinary words ("Ramadan Lecture 1") is tidied into one the site accepts. */
  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (!el || el.name !== 'slug' || !el.value) return;
    el.value = el.value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9_\s-]/g, '').trim().replace(/[\s-]+/g, '-');
  });
})();
