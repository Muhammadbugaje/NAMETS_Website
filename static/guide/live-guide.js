/* NAMETS live guides.
 *
 * A guide plays on the real page, in the visitor's own account: a hand glides
 * to the control, taps it or types an example, a voice says what is happening,
 * and the page really moves. At any moment the visitor can pause, step back,
 * change the speed, or take over and do it themselves.
 *
 * It never presses a button that sends, pays, publishes or deletes: those steps
 * are marked `press` and only the visitor can carry them out.
 *
 * Guides are plain data in tours.js. A step is:
 *   at     the page it happens on; the guide goes there by itself ('/app/x*' = any address below)
 *   sel    where to point: a selector or several. 'button::Save' means a button that says Save
 *   via    what to open first when the target is hidden (a menu on a phone)
 *   do     look | tap | type | press      (look is the default)
 *   text   the example to type. It is written over the box, not into it, unless live is set
 *   title, say, optional, missing
 *
 * Use:  NametsGuide.start(id, 'watch' | 'try')   .open()   .end()   ?guide=id
 *       data-guide-open / data-guide-start="id" on any element
 */
(function () {
  'use strict';
  if (window.NametsGuide) return;
  var W = window, D = document;
  var K = { run: 'namets.guide.run', done: 'namets.guide.done', voice: 'namets.guide.voice', speed: 'namets.guide.speed' };
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { /* private window */ } }
  };
  var tours = W.NAMETS_TOURS || [], byId = {};
  tours.forEach(function (t) { byId[t.id] = t; });
  var calm = W.matchMedia('(prefers-reduced-motion: reduce)');
  var phone = function () { return W.innerWidth < 720; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var rich = function (s) { return esc(s).replace(/\*([^*]+)\*/g, '<b>$1</b>'); };
  var path = function (p) { p = String(p == null ? location.pathname : p).split(/[?#]/)[0]; return p.length > 1 ? p.replace(/\/+$/, '') : p; };
  var here = function (at) { return at.slice(-1) === '*' ? path().indexOf(at.slice(0, -1)) === 0 : path() === path(at); };
  var svg = function (d, fill) { return '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; };
  var I = {
    play: svg('<path d="M7 4.5v15l12-7.5z"/>', 1), pause: svg('<path d="M8 5v14M16 5v14" stroke-width="3.4"/>'),
    back: svg('<path d="M15 5l-7 7 7 7"/>'), next: svg('<path d="M9 5l7 7-7 7"/>'), x: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    on: svg('<path d="M4 9.5v5h3.5L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>'),
    off: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M16 9.500l5 5M21 9.500l-5 5"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>'), check: svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
    search: svg('<circle cx="11" cy="11" r="6.500"/><path d="M20 20l-4.200-4.200"/>'),
    hand: '<svg viewBox="0 0 48 56" width="48" height="56" aria-hidden="true"><path d="M17 27V8.500a4.500 4.500 0 0 1 9 0V23l1 .1v-3a4.200 4.200 0 0 1 8.300 0v4l.9.100v-1.500a4 4 0 0 1 8 0V36c0 10-6 16.500-15.500 16.500-7.200 0-11-3-14.500-8.700L5.700 32.700c-2.700-4.600 3-8.300 6.300-4.800z" fill="#fffdf6" stroke="#10271d" stroke-width="2.600" stroke-linejoin="round"/></svg>'
  };

  /* ---------- finding things on the page ---------- */
  function shown(n) {
    if (!n || !n.isConnected) return false;
    var r = n.getBoundingClientRect();
    if (r.width < 3 || r.height < 3 || r.right < 2 || r.left > W.innerWidth - 2) return false;
    for (var e = n; e && e !== D.body; e = e.parentElement) { var c = getComputedStyle(e); if (c.visibility === 'hidden' || c.display === 'none' || +c.opacity === 0) return false; }
    return true;
  }
  function find(sel) {
    var list = [].concat(sel || []);
    for (var i = 0; i < list.length; i++) {
      var part = list[i].split('::'), nodes;
      try { nodes = D.querySelectorAll(part[0]); } catch (e) { continue; }
      for (var j = 0; j < nodes.length && j < 400; j++) {
        if (part[1] && ((nodes[j].getAttribute('aria-label') || '') + ' ' + nodes[j].textContent).toLowerCase().indexOf(part[1].toLowerCase()) < 0) continue;
        if (nodes[j].closest('.lg')) continue;
        if (shown(nodes[j])) return nodes[j];
      }
    }
    return null;
  }

  /* ---------- the stage ---------- */
  var ui = null, run = null, box = null, frame = 0;
  function build() {
    if (ui) return;
    var root = D.createElement('div');
    root.className = 'lg'; root.hidden = true;
    root.innerHTML = '<div class="lg-cover"></div><div class="lg-ring"></div><div class="lg-ghost" aria-hidden="true"></div>' +
      '<div class="lg-hand" aria-hidden="true"><i></i>' + I.hand + '</div>' +
      '<section class="lg-card" role="dialog" aria-modal="false" aria-labelledby="lgTitle" tabindex="-1">' +
      '<div class="lg-track"></div>' +
      '<div class="lg-head"><span class="lg-name"></span><button type="button" data-a="steps" aria-expanded="false" aria-label="All steps">' + I.list + '</button><button type="button" data-a="end" aria-label="Close this guide">' + I.x + '</button></div>' +
      '<ol class="lg-steps" hidden></ol>' +
      '<div class="lg-body" aria-live="polite"><h2 id="lgTitle"></h2><p></p><p class="lg-ask" hidden></p></div>' +
      '<div class="lg-bar"><button type="button" data-a="back" aria-label="Previous step">' + I.back + '</button><button type="button" class="lg-play" data-a="play"></button><button type="button" data-a="next" aria-label="Next step">' + I.next + '</button>' +
      '<button type="button" class="lg-mode" data-a="mode"></button><button type="button" class="lg-speed" data-a="speed" aria-label="Speed"></button><button type="button" data-a="voice"></button></div></section>';
    D.body.appendChild(root);
    var q = function (s) { return root.querySelector(s); };
    ui = { root: root, cover: q('.lg-cover'), ring: q('.lg-ring'), ghost: q('.lg-ghost'), hand: q('.lg-hand'), card: q('.lg-card'), track: q('.lg-track'), name: q('.lg-name'), steps: q('.lg-steps'), title: q('h2'), say: q('.lg-body p'), ask: q('.lg-ask'), play: q('.lg-play'), mode: q('.lg-mode'), speed: q('.lg-speed'), voice: q('[data-a=voice]'), stepsBtn: q('[data-a=steps]') };
    ui.card.addEventListener('click', function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'end') end();
      else if (a === 'back') jump(run.i - 1);
      else if (a === 'next') jump(run.i + 1, true);
      else if (a === 'play') run.ended ? jump(0) : setPlaying(!run.playing);
      else if (a === 'mode') setMode(run.mode === 'watch' ? 'try' : 'watch');
      else if (a === 'speed') { run.speed = { 1: 1.25, 1.25: 1.5, 1.5: 0.75, 0.75: 1 }[run.speed] || 1; store.set(K.speed, run.speed); paint(); }
      else if (a === 'voice') { run.voice = !run.voice; store.set(K.voice, run.voice); hush(); paint(); if (run.voice && !run.ended) speak(run.said, function () {}); }
      else if (a === 'steps') { var open = ui.steps.hidden; ui.steps.hidden = !open; ui.stepsBtn.setAttribute('aria-expanded', open); place(); }
      else if (a === 'go') jump(+b.getAttribute('data-i'));
      else if (a === 'forme') doItForMe();
      else if (a === 'start') start(b.getAttribute('data-id'), b.getAttribute('data-m') || 'watch');
      else if (a === 'picker') { end(); open_(); }
    });
    ui.cover.addEventListener('click', function () {
      if (!run) return;
      if (run.mode === 'watch') setPlaying(!run.playing); else { ui.card.classList.remove('is-nudge'); void ui.card.offsetWidth; ui.card.classList.add('is-nudge'); }
    });
  }

  /* ---------- voice ---------- */
  var synth = W.speechSynthesis, voiceTimer = 0;
  function hush() { clearTimeout(voiceTimer); if (synth) synth.cancel(); }
  function speak(text, then) {
    hush();
    var words = text.split(/\s+/).length, ms = Math.max(1700, 700 + words * 330) / run.speed, over = false;
    var finish = function () { if (over) return; over = true; clearTimeout(voiceTimer); then(); };
    if (!run.voice || !synth || (navigator.userActivation && !navigator.userActivation.hasBeenActive)) { voiceTimer = setTimeout(finish, ms); return; }
    var u = new SpeechSynthesisUtterance(text.replace(/\*/g, '').replace(/ﷺ/g, 'peace be upon him'));
    var vs = synth.getVoices().filter(function (v) { return /^en/i.test(v.lang); });
    var best = vs.filter(function (v) { return /natural|google uk english female|samantha|serena|daniel/i.test(v.name); })[0] || vs.filter(function (v) { return /GB|NG/i.test(v.lang); })[0];
    if (best) u.voice = best;
    u.lang = best ? best.lang : 'en-GB'; u.rate = run.speed;
    u.onend = finish; u.onerror = function (e) { if (e.error !== 'canceled' && e.error !== 'interrupted') { clearTimeout(voiceTimer); voiceTimer = setTimeout(finish, ms); } };
    synth.speak(u);
    voiceTimer = setTimeout(finish, ms * 2 + 3500); // some phones never report the end
  }

  /* ---------- running a guide ---------- */
  var timers = [];
  function later(f, ms) { var t = setTimeout(f, ms); timers.push(t); return t; }
  function clear() { timers.forEach(clearTimeout); timers = []; hush(); }
  function save(i) { if (run) store.set(K.run, { id: run.tour.id, i: i == null ? run.i : i, mode: run.mode, playing: run.playing, t: Date.now() }); }

  function start(id, mode, i, playing) {
    var tour = byId[id]; if (!tour) return false;
    close_(); build(); clear();
    run = { tour: tour, i: -1, mode: mode || 'watch', playing: playing !== false, speed: store.get(K.speed, 1), voice: store.get(K.voice, true), el: null };
    ui.root.hidden = false; D.documentElement.classList.add('lg-on');
    ui.name.textContent = tour.title; ui.steps.hidden = true;
    ui.track.innerHTML = tour.steps.map(function (s, n) { return '<button type="button" data-a="go" data-i="' + n + '" aria-label="Step ' + (n + 1) + ': ' + esc(s.title) + '"><i></i></button>'; }).join('');
    ui.steps.innerHTML = tour.steps.map(function (s, n) { return '<li><button type="button" data-a="go" data-i="' + n + '">' + esc(s.title) + '</button></li>'; }).join('');
    cancelAnimationFrame(frame); box = null; loop();
    W.dispatchEvent(new CustomEvent('namets:guide', { detail: { id: id, state: 'start' } }));
    jump(i || 0);
    ui.card.focus({ preventScroll: true });
    return true;
  }
  function end() {
    clear(); store.del(K.run); cancelAnimationFrame(frame);
    if (run) W.dispatchEvent(new CustomEvent('namets:guide', { detail: { id: run.tour.id, state: 'end' } }));
    run = null;
    if (ui) { ui.root.hidden = true; ui.card.classList.remove('is-end'); }
    D.documentElement.classList.remove('lg-on');
  }

  /* leaving a page also hides it: that must not count as the visitor pausing */
  var leaving = false;
  W.addEventListener('beforeunload', function () { leaving = true; setTimeout(function () { leaving = false; }, 4000); });
  W.addEventListener('pageshow', function () { leaving = false; });
  function go(url) {
    save();
    var e = new CustomEvent('namets:go', { detail: url, cancelable: true });
    if (/^\/app(\/|$)/.test(url) && /^\/app(\/|$)/.test(location.pathname) && !W.dispatchEvent(e)) return; // the app moved without a reload
    location.assign(url);
  }

  function jump(i, skipping) {
    if (!run) return;
    i = Math.max(0, i); clear(); run.ended = false; run.acted = false; run.el = null; run.waiting = false; run.opened = false;
    ui.card.classList.remove('is-end'); ui.ghost.textContent = ''; ui.hand.className = 'lg-hand'; ui.ask.hidden = true;
    if (i >= run.tour.steps.length) return finish();
    run.i = i; run.token = {}; save();
    var s = run.tour.steps[i];
    run.said = s.say;
    ui.title.textContent = s.title; ui.say.innerHTML = rich(s.say);
    paint();
    if (s.at && !here(s.at)) {
      if (s.at.slice(-1) === '*') { if (s.from && !here(s.from)) return go(s.from); }
      else { go(s.at); }
    }
    hunt(s, Date.now() + (s.optional ? 2600 : 9000));
  }

  /* wait for the page and the control, then show it */
  function hunt(s, until) {
    var token = run.token;
    (function look() {
      if (!run || run.token !== token) return;
      var there = !s.at || here(s.at), el = there && s.sel ? find(s.sel) : null;
      if (there && !s.sel && D.readyState !== 'loading') return present(s, null);
      if (el) return present(s, el);
      if (there && s.via && !run.opened) {
        var v = find(s.via);
        if (v) { run.opened = true; until = Date.now() + 5000; return point(v, function () { tap(v); later(look, 650); }); }
      }
      if (Date.now() > until) {
        if (s.optional) return jump(run.i + 1);
        if (s.at && !here(s.at) && s.at.slice(-1) === '*' && s.from) { /* the visitor has to choose where to go */ }
        run.waiting = true; run.el = null;
        ui.ask.hidden = false; ui.ask.innerHTML = rich(s.missing || 'This is not on your page right now. It may need signing in, or there is nothing to show yet.') + ' <button type="button" data-a="next">Skip this step</button>';
        place(); later(look, 900); until = Infinity; return;
      }
      later(look, 160);
    })();
  }

  function into(el) {
    var r = el.getBoundingClientRect(), room = W.innerHeight - (phone() ? 300 : 130);
    if (r.top >= 76 && r.bottom <= room + 60) return 0;
    for (var e = el; e; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') { el.scrollIntoView({ block: 'nearest' }); return 250; }
    var y = W.scrollY + r.top - (r.height > room - 90 ? 90 : Math.max(84, (room - r.height) / 2.4));
    W.scrollTo({ top: Math.max(0, y), behavior: calm.matches ? 'auto' : 'smooth' });
    return calm.matches ? 60 : 620;
  }
  function spot(el) { var r = el.getBoundingClientRect(); return { x: r.left + Math.min(r.width * 0.5, 190), y: r.top + Math.min(r.height * 0.55, 150) }; }
  function point(el, then) {
    run.el = el; ui.ask.hidden = true;
    later(function () {
      if (!run) return;
      ui.hand.classList.add('is-on'); place(); later(then, (calm.matches ? 80 : 900) / run.speed);
    }, into(el));
  }
  function tap(el) {
    ui.hand.classList.remove('is-tap'); void ui.hand.offsetWidth; ui.hand.classList.add('is-tap');
    later(function () { if (el.isConnected) { if (el.focus && el.matches('input,textarea,select')) el.focus({ preventScroll: true }); else el.click(); } }, 260);
  }
  function type(el, s, then) {
    var n = 0, text = s.text || '', set = s.live && Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    (function letter() {
      if (!run) return;
      n++;
      if (set && set.set) { set.set.call(el, text.slice(0, n)); el.dispatchEvent(new Event('input', { bubbles: true })); }
      else ui.ghost.textContent = text.slice(0, n);
      if (n < text.length) later(letter, 62 / run.speed); else later(then, 500);
    })();
  }

  function present(s, el) {
    if (run.waiting) run.waiting = false;
    ui.ask.hidden = true;
    var act = s.do || 'look', token = run.token;
    var same = function (f) { return function () { if (run && run.token === token) f(); }; };
    if (!el) { run.el = null; place(); if (run.mode === 'watch' && run.playing) speak(s.say, same(function () { jump(run.i + 1); })); return; }
    point(el, same(function () {
      if (run.mode === 'try') return attend(s, el, act);
      if (!run.playing) { run.paused = true; return; }
      if (act === 'type') type(el, s, function () {});
      speak(s.say, same(function () {
        if (act === 'tap') { save(run.i + 1); run.acted = true; tap(el); later(function () { jump(run.i + 1); }, 900); }
        else later(function () { jump(run.i + 1); }, 420);
      }));
    }));
  }

  /* the visitor is doing it: wait for the real tap or the real words */
  function attend(s, el, act) {
    if (run.voice) speak(s.say, function () {});
    if (act === 'look') { ask('Press *Next* when you are ready.'); return; }
    ask(act === 'type' ? 'Your turn: type it in the box.' : act === 'press' ? 'Your turn. Press it only if you mean it, or go to the next step.' : 'Your turn: tap it.', act === 'press' ? '' : 'Do it for me');
    later(function () { if (run) ui.hand.classList.add('is-hint'); }, 5000);
  }
  function ask(text, button) {
    ui.ask.hidden = false; ui.ask.innerHTML = rich(text) + (button ? ' <button type="button" data-a="forme">' + button + '</button>' : ''); place();
  }
  function doItForMe() {
    var s = run.tour.steps[run.i], el = run.el; if (!el) return;
    ui.ask.hidden = true;
    if (s.do === 'type') type(el, s, function () { jump(run.i + 1); });
    else { save(run.i + 1); run.acted = true; tap(el); later(function () { jump(run.i + 1); }, 900); }
  }
  D.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-guide-open],[data-guide-start]');
    if (b && !(run && run.el === b)) { e.preventDefault(); b.hasAttribute('data-guide-start') ? start(b.getAttribute('data-guide-start'), b.getAttribute('data-guide-mode') || 'watch') : open_(); return; }
    if (!run || run.mode !== 'try' || run.acted || !run.el || !run.el.contains(e.target)) return;
    var act = run.tour.steps[run.i].do;
    if (act !== 'tap' && act !== 'press') return;
    run.acted = true; save(run.i + 1); later(function () { jump(run.i + 1); }, 800);
  }, true);
  var typed = 0;
  D.addEventListener('input', function (e) {
    if (!run || run.mode !== 'try' || !e.isTrusted || !run.el || !(run.el === e.target || run.el.contains(e.target)) || run.tour.steps[run.i].do !== 'type') return;
    clearTimeout(typed);
    if (String(e.target.value || '').trim().length > 1) typed = setTimeout(function () { if (run && run.mode === 'try' && run.tour.steps[run.i].do === 'type') ask('Good. Press *Next* when you have finished typing.'); }, 700);
  }, true);

  function finish() {
    clear(); store.del(K.run); run.ended = true; run.el = null; run.i = run.tour.steps.length;
    var done = store.get(K.done, []); if (done.indexOf(run.tour.id) < 0) { done.push(run.tour.id); store.set(K.done, done); }
    W.dispatchEvent(new CustomEvent('namets:guide', { detail: { id: run.tour.id, state: 'done' } }));
    var nx = byId[run.tour.next] && allowed(byId[run.tour.next]) ? byId[run.tour.next] : null;
    ui.hand.className = 'lg-hand'; ui.card.classList.add('is-end');
    ui.title.textContent = run.mode === 'watch' ? 'That is all there is to it' : 'You did it yourself';
    ui.say.textContent = run.tour.end || 'You can play this guide again whenever you need it.';
    ui.ask.hidden = false;
    ui.ask.innerHTML = (run.mode === 'watch' ? '<button type="button" class="is-main" data-a="start" data-id="' + run.tour.id + '" data-m="try">Now let me try</button>' : '') +
      (nx ? '<button type="button"' + (run.mode === 'watch' ? '' : ' class="is-main"') + ' data-a="start" data-id="' + nx.id + '">Next: ' + esc(nx.title) + '</button>' : '') + '<button type="button" data-a="picker">All guides</button>';
    paint(); place();
  }

  function setPlaying(v) {
    if (!run || run.ended) return;
    run.playing = v; save();
    if (v) { if (run.mode === 'try') run.mode = 'watch'; jump(run.i); } else { clear(); run.token = {}; paint(); }
  }
  function setMode(m) { if (run.ended) return; run.mode = m; run.playing = true; jump(run.i); }

  function paint() {
    var end_ = run.ended, watch = run.mode === 'watch';
    [].forEach.call(ui.track.children, function (b, n) { b.className = n < run.i ? 'is-past' : n === run.i ? 'is-now' : ''; });
    [].forEach.call(ui.steps.children, function (b, n) { b.className = n < run.i ? 'is-past' : n === run.i ? 'is-now' : ''; });
    ui.play.innerHTML = end_ ? '<span>Again</span>' : watch && run.playing ? I.pause : I.play;
    ui.play.setAttribute('aria-label', end_ ? 'Play again' : watch && run.playing ? 'Pause' : 'Play');
    ui.mode.textContent = watch ? 'Let me do it' : 'Show me';
    ui.mode.hidden = !!end_;
    ui.speed.textContent = run.speed + '×'; ui.voice.innerHTML = run.voice ? I.on : I.off; ui.voice.setAttribute('aria-label', run.voice ? 'Turn the voice off' : 'Turn the voice on');
    ui.root.setAttribute('data-mode', run.mode); ui.root.classList.toggle('is-paused', watch && !run.playing && !end_);
  }

  /* ---------- keep the light, the hand and the card where they belong ---------- */
  function place() {
    if (!run) return;
    var c = ui.card, r = run.el && run.el.isConnected ? run.el.getBoundingClientRect() : null, vw = W.innerWidth, vh = W.innerHeight, h = c.offsetHeight, w = c.offsetWidth;
    if (!r) { c.style.left = (vw - w) / 2 + 'px'; c.style.top = phone() ? vh - h - 10 + 'px' : Math.max(20, (vh - h) / 2) + 'px'; return; }
    if (phone()) { c.style.left = (vw - w) / 2 + 'px'; c.style.top = (r.top + Math.min(r.height, 120) / 2 > vh * 0.56 ? 10 : vh - h - 10) + 'px'; return; }
    var gap = 26, top, left = Math.min(vw - w - 18, Math.max(18, r.left + r.width / 2 - w / 2));
    if (r.bottom + gap + h < vh - 12) top = r.bottom + gap + 30;
    else if (r.top - gap - h > 12) top = r.top - gap - h;
    else { top = Math.min(vh - h - 18, Math.max(18, r.top)); left = r.right + gap + w < vw ? r.right + gap : r.left - gap - w > 0 ? r.left - gap - w : vw - w - 18; if (left === vw - w - 18) top = vh - h - 18; }
    c.style.left = left + 'px'; c.style.top = Math.min(vh - h - 12, top) + 'px';
  }
  function loop() {
    if (!run) return;
    frame = requestAnimationFrame(loop);
    var el = run.el, vw = W.innerWidth, vh = W.innerHeight, to;
    if (el && el.isConnected) {
      var r = el.getBoundingClientRect(), p = 7;
      to = { l: Math.max(4, r.left - p), t: Math.max(4, r.top - p), r: Math.min(vw - 4, r.right + p), b: Math.min(vh - 4, r.bottom + p) };
      if (to.b < to.t + 8) to = { l: to.l, r: to.r, t: Math.min(vh, Math.max(-20, to.t)), b: Math.min(vh, Math.max(-20, to.t)) + 1 };
    } else to = { l: vw / 2, r: vw / 2, t: vh * 0.4, b: vh * 0.4 };
    if (!box) box = to;
    var k = calm.matches ? 1 : 0.2;
    ['l', 't', 'r', 'b'].forEach(function (s) { box[s] = Math.abs(to[s] - box[s]) < 0.4 ? to[s] : box[s] + (to[s] - box[s]) * k; });
    ui.ring.style.cssText = 'left:' + box.l + 'px;top:' + box.t + 'px;width:' + Math.max(0, box.r - box.l) + 'px;height:' + Math.max(0, box.b - box.t) + 'px;' + (el ? '' : 'border-color:transparent');
    ui.cover.style.clipPath = run.mode === 'try' && el ? 'polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,' + [[box.l, box.t], [box.r, box.t], [box.r, box.b], [box.l, box.b], [box.l, box.t]].map(function (q) { return q[0] + 'px ' + q[1] + 'px'; }).join(',') + ')' : '';
    if (el && el.isConnected) {
      var s = spot(el); ui.hand.style.transform = 'translate(' + s.x + 'px,' + s.y + 'px)';
      if (ui.ghost.textContent) { var g = el.getBoundingClientRect(), cs = getComputedStyle(el); ui.ghost.style.cssText = 'left:' + (g.left + parseFloat(cs.borderLeftWidth)) + 'px;top:' + (g.top + parseFloat(cs.borderTopWidth)) + 'px;width:' + el.clientWidth + 'px;height:' + el.clientHeight + 'px;padding:' + cs.padding + ';font:' + cs.font + ';border-radius:' + cs.borderRadius; ui.ghost.classList.toggle('is-tall', el.clientHeight > 70); }
      else ui.ghost.style.cssText = 'display:none';
      if (Math.abs(s.y - (run.y || 0)) > 24) { run.y = s.y; place(); }
    } else ui.ghost.style.cssText = 'display:none';
  }

  /* ---------- choosing a guide ---------- */
  var pick = null, last = null;
  var who = { in: !!W.NAMETS_GUIDE_IN };
  function allowed(t) { return t.who === 'exco' ? !!D.querySelector('#dashSidebar') && (!t.needs || [].concat(t.needs).some(function (n) { return D.querySelector('#dashSidebar a[href="' + n + '"]'); })) : !D.querySelector('#dashSidebar') || !t.appOnly; }
  function list() { return tours.filter(allowed); }
  function relevant(t) { return (t.on || []).some(function (p) { return here(p); }) || here(t.steps[0].at || '-'); }
  function secs(t) { var w = t.steps.reduce(function (n, s) { return n + s.say.split(/\s+/).length; }, 0), m = (w * 0.36 + t.steps.length * 2.4); return m < 55 ? Math.round(m / 5) * 5 + ' sec' : Math.round(m / 60) + ' min'; }
  function row(t, done) {
    return '<li class="' + (done.indexOf(t.id) >= 0 ? 'is-done' : '') + '"><div><strong>' + esc(t.title) + (done.indexOf(t.id) >= 0 ? '<span class="lg-tick" title="Finished">' + I.check + '</span>' : '') + '</strong><span>' + esc(t.sum) + '</span><small>' + t.steps.length + ' steps, ' + secs(t) + '</small></div>' +
      '<div class="lg-go"><button type="button" class="is-main" data-id="' + t.id + '" data-m="watch" aria-label="Show me: ' + esc(t.title) + '">' + I.play + 'Show me</button><button type="button" data-id="' + t.id + '" data-m="try" aria-label="Let me do it: ' + esc(t.title) + '">Let me do it</button></div></li>';
  }
  function match(t, q) { var hay = (t.title + ' ' + t.sum + ' ' + t.group + ' ' + (t.words || '') + ' ' + t.steps.map(function (s) { return s.title; }).join(' ')).toLowerCase(); return q.toLowerCase().split(/\s+/).every(function (w) { return hay.indexOf(w) >= 0; }); }
  function fill(q) {
    var all = list().filter(function (t) { return !q || match(t, q); }), done = store.get(K.done, []), out = '', near = q ? [] : all.filter(relevant);
    if (near.length) out += '<h3>On this page</h3><ul>' + near.map(function (t) { return row(t, done); }).join('') + '</ul>';
    var groups = []; all.forEach(function (t) { if (near.indexOf(t) < 0 && groups.indexOf(t.group) < 0) groups.push(t.group); });
    groups.forEach(function (g) { out += '<h3>' + esc(g) + '</h3><ul>' + all.filter(function (t) { return t.group === g && near.indexOf(t) < 0; }).map(function (t) { return row(t, done); }).join('') + '</ul>'; });
    pick.querySelector('.lg-list').innerHTML = out || '<p class="lg-none">No guide matches that. Try one word, such as “results” or “Quran”, or <a href="/app/ask">ask the team</a>.</p>';
  }
  function open_() {
    if (run && !run.ended) return;
    if (run) end();
    last = D.activeElement;
    if (!pick) {
      pick = D.createElement('div'); pick.className = 'lg lg-pick';
      pick.innerHTML = '<div class="lg-veil"></div><section class="lg-picker" role="dialog" aria-modal="true" aria-label="Live guides"><header class="lg-picker-head"><div><h2>Live guides</h2><p>Watch it done on the real page, or do it yourself with help.</p></div><button type="button" class="lg-x" aria-label="Close">' + I.x + '</button></header>' +
        '<label class="lg-find">' + I.search + '<input type="search" placeholder="What do you want to do?" aria-label="Search the guides"></label><div class="lg-list"></div></section>';
      D.body.appendChild(pick);
      pick.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-id]');
        if (b) start(b.getAttribute('data-id'), b.getAttribute('data-m'));
        else if (e.target.closest('.lg-x') || e.target.classList.contains('lg-veil')) close_();
      });
      pick.querySelector('input').addEventListener('input', function (e) { fill(e.target.value.trim()); });
    }
    pick.hidden = false; pick.querySelector('input').value = ''; fill('');
    D.documentElement.classList.add('lg-picking');
    if (!phone()) pick.querySelector('input').focus(); else pick.querySelector('.lg-x').focus();
  }
  function close_() { if (!pick || pick.hidden) return; pick.hidden = true; D.documentElement.classList.remove('lg-picking'); if (last && last.focus) last.focus({ preventScroll: true }); }

  D.addEventListener('keydown', function (e) {
    var typing = e.target && e.target.matches && e.target.matches('input,textarea,select,[contenteditable]');
    if (pick && !pick.hidden) {
      if (e.key === 'Escape') { e.stopPropagation(); close_(); }
      if (e.key === 'Tab') { var f = [].filter.call(pick.querySelectorAll('button,input,a'), function (n) { return n.offsetWidth; }), a = f[0], z = f[f.length - 1]; if (e.shiftKey && D.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && D.activeElement === z) { e.preventDefault(); a.focus(); } }
      return;
    }
    if (run) {
      if (e.key === 'Escape') { e.stopPropagation(); end(); }
      else if (typing) return;
      else if (e.key === 'ArrowRight' && !run.ended) { e.preventDefault(); jump(run.i + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); jump(run.i - 1); }
      else if (e.key === ' ' && !(e.target.closest && e.target.closest('.lg-card button')) && run.mode === 'watch') { e.preventDefault(); setPlaying(!run.playing); }
      return;
    }
    if (e.key === '?' && !typing) { e.preventDefault(); open_(); }
  }, true);
  W.addEventListener('resize', place);
  D.addEventListener('visibilitychange', function () { if (D.hidden && !leaving && run && run.mode === 'watch' && run.playing && !run.ended) setPlaying(false); });

  W.NametsGuide = { start: start, open: open_, end: end, list: list, all: tours, time: secs, match: match, done: function () { return store.get(K.done, []); }, who: who, running: function () { return !!run; } };
  W.dispatchEvent(new Event('namets:guide-ready'));

  /* carry on after a page load, or start from a link */
  function boot() {
    var asked = /[?&]guide=([\w-]+)/.exec(location.search), kept = store.get(K.run, null);
    if (asked && byId[asked[1]]) { history.replaceState(history.state, '', location.pathname + location.search.replace(/[?&]guide=[\w-]+/, '').replace(/^&/, '?') + location.hash); return start(asked[1], /[?&]try/.test(location.search) ? 'try' : 'watch'); }
    if (kept && byId[kept.id] && Date.now() - kept.t < 30 * 60e3) start(kept.id, kept.mode, kept.i, kept.playing);
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', boot); else boot();
})();
