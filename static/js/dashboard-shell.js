
  (function() {
    // ============================================================
    // GLOBAL CONFIRM MODAL
    // ============================================================
    const cModal   = document.getElementById('nametsConfirmModal');
    const cIcon    = document.getElementById('nametsConfirmIcon');
    const cTitle   = document.getElementById('nametsConfirmTitle');
    const cText    = document.getElementById('nametsConfirmText');
    const cOk      = document.getElementById('nametsConfirmOk');
    const cCancel  = document.getElementById('nametsConfirmCancel');
    let confirmResolve = null;
    let confirmFrom = null;

    function closeConfirm(result) {
      cModal.classList.remove('active');
      cModal.setAttribute('aria-hidden', 'true');
      if (confirmFrom && confirmFrom.isConnected) confirmFrom.focus({ preventScroll: true });
      confirmFrom = null;
      if (confirmResolve) { confirmResolve(result); confirmResolve = null; }
    }
    cOk.addEventListener('click', function() { closeConfirm(true); });
    cCancel.addEventListener('click', function() { closeConfirm(false); });
    cModal.addEventListener('click', function(e) {
      if (e.target === cModal) closeConfirm(false);
    });

    document.addEventListener('keydown', function(e) {
      if (!cModal.classList.contains('active')) return;
      if (e.key === 'Escape') closeConfirm(false);
      // Enter presses the button that is focused; only answer for it when none is.
      if (e.key === 'Enter' && !cModal.contains(document.activeElement)) { e.preventDefault(); closeConfirm(true); }
      if (e.key === 'Tab') {
        e.preventDefault();
        (document.activeElement === cOk ? cCancel : cOk).focus();
      }
    });

    // ============================================================
    // PUBLIC API
    // ============================================================
    window.NAMETS = window.NAMETS || {};

    // NAMETS.notify('Saved!', 'success') — shared top-right toast (7s) or
    // modal popup for errors; powered by impersonation.js when available.
    window.NAMETS.notify = function(text, type) {
      if (window.NametsFlash && typeof window.NametsFlash.notify === 'function') {
        return window.NametsFlash.notify(text, type);
      }
      const tag = String(type || 'info').split(' ')[0];
      let container = document.querySelector('[data-namets-flash-toasts]');
      if (!container) {
        container = document.createElement('div');
        container.className = 'namets-inline-alerts';
        container.setAttribute('data-namets-flash-toasts', '');
        document.body.appendChild(container);
      }
      const el = document.createElement('div');
      el.className = 'namets-alert namets-alert-' + tag;
      el.setAttribute('role', 'status');
      el.innerHTML =
        '<div class="namets-alert-icon" aria-hidden="true">' +
          (tag === 'success' ? '<i class="fas fa-check-circle"></i>' :
           tag === 'error'   ? '<i class="fas fa-times-circle"></i>' :
           tag === 'warning' ? '<i class="fas fa-exclamation-triangle"></i>' :
                               '<i class="fas fa-info-circle"></i>') +
        '</div>' +
        '<div class="namets-alert-text"></div>' +
        '<button type="button" class="namets-alert-close" data-namets-flash-dismiss aria-label="Dismiss"><i class="fas fa-times"></i></button>';
      el.querySelector('.namets-alert-text').textContent = text;
      container.appendChild(el);
      setTimeout(function () {
        el.classList.add('is-leaving');
        setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 240);
      }, 7000);
    };

    // NAMETS.confirm({ title, message, danger, ... })
    window.NAMETS.confirm = function(opts) {
      opts = opts || {};
      return new Promise(function(resolve) {
        if (confirmResolve) confirmResolve(false);
        confirmResolve = resolve;
        confirmFrom = document.activeElement;
        const isDanger = !!opts.danger;
        cIcon.className = 'namets-modal-icon ' + (isDanger ? 'error' : 'question');
        cIcon.textContent = isDanger ? '!' : '?';
        cTitle.textContent = opts.title || 'Confirm';
        cText.textContent = opts.message || 'Are you sure?';
        cOk.textContent = opts.confirmText || 'Confirm';
        cCancel.textContent = opts.cancelText || 'Cancel';
        cOk.className = 'namets-btn ' + (isDanger ? 'namets-btn-danger' : 'namets-btn-primary');
        cModal.classList.add('active');
        cModal.setAttribute('aria-hidden', 'false');
        setTimeout(function() { (isDanger ? cCancel : cOk).focus({ preventScroll: true }); }, 30);
      });
    };

    // ============================================================
    // SIDEBAR
    // ============================================================
    const sidebar  = document.getElementById('dashSidebar');
    const toggle   = document.getElementById('dashToggle');
    const overlay  = document.getElementById('dashSidebarOverlay');

    function openSidebar() {
      sidebar.classList.add('open');
      overlay.classList.add('show');
      toggle.setAttribute('aria-expanded', 'true');
    }
    function closeSidebar() {
      sidebar.classList.remove('open');
      overlay.classList.remove('show');
      toggle.setAttribute('aria-expanded', 'false');
    }

    toggle.addEventListener('click', function() {
      sidebar.classList.contains('open') ? closeSidebar() : openSidebar();
    });
    overlay.addEventListener('click', closeSidebar);
    document.addEventListener('click', function(e) {
      if (window.innerWidth <= 768 && sidebar.classList.contains('open') &&
          !sidebar.contains(e.target) && !toggle.contains(e.target)) {
        closeSidebar();
      }
    });

    // ── Clocks ──
    function updateClocks() {
      const now = new Date();
      const timeStr = now.toLocaleTimeString();
      const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
      const topEl = document.getElementById('topbarClock');
      const clockEl = document.getElementById('sidebarClock');
      const dateEl = document.getElementById('sidebarDate');
      if (topEl) topEl.textContent = timeStr;
      if (clockEl) clockEl.textContent = timeStr;
      if (dateEl) dateEl.textContent = dateStr;
    }
    updateClocks();
    setInterval(updateClocks, 1000);

    // ── Collapsible sidebar nav groups, state persisted per-browser ──
    document.querySelectorAll('.nav-group').forEach(function(group) {
      const key = 'nametsNavGroup_' + group.dataset.navGroup;
      const toggleBtn = group.querySelector('.nav-group-toggle');
      if (!toggleBtn) return;
      const isCollapsed = localStorage.getItem(key) === 'collapsed';
      if (isCollapsed) group.classList.add('collapsed');

      toggleBtn.addEventListener('click', function() {
        group.classList.toggle('collapsed');
        localStorage.setItem(key, group.classList.contains('collapsed') ? 'collapsed' : 'open');
      });
    });
  })();

  // ============================================================
  // UNREAD BADGES — notifications (bell) & messages (envelope)
  // ============================================================
  function updateNotificationBadge() {
    if (document.visibilityState !== 'visible') return;
    const badge = document.getElementById('bellBadge');
    if (!badge) return;
    fetch('/api/v1/notifications?limit=1', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(r => r.json())
      .then(data => {
        const count = Number((data && (data.unread_count != null ? data.unread_count : 0)) || 0);
        if (count > 0) {
          badge.textContent = count > 99 ? '99+' : count;
          badge.style.display = 'block';
        } else {
          badge.style.display = 'none';
        }
      })
      .catch(() => {});
  }

  function updateMessageBadge() {
    if (document.visibilityState !== 'visible') return;
    const badge = document.getElementById('msgBadge');
    if (!badge) return;
    fetch('/api/v1/messages/unread-count', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(r => r.json())
      .then(data => {
        const count = Number((data && (data.unread != null ? data.unread : data.count)) || 0);
        if (count > 0) {
          badge.textContent = count > 99 ? '99+' : count;
          badge.style.display = 'block';
        } else {
          badge.style.display = 'none';
        }
      })
      .catch(() => {});
  }

  document.addEventListener('DOMContentLoaded', function() {
    updateNotificationBadge();
    updateMessageBadge();
  });
  document.addEventListener('visibilitychange', function() {
    updateNotificationBadge();
    updateMessageBadge();
  });
  setInterval(updateNotificationBadge, 30000);
  setInterval(updateMessageBadge, 30000);

  // ============================================================
  // SIDEBAR SCROLL MEMORY — when you navigate to a new page, the
  // menu returns to exactly where you left it instead of jumping
  // to the top, so familiar items stay where your hand expects them.
  // ============================================================
  (function () {
    var sidebar = document.getElementById('dashSidebar');
    if (!sidebar) return;
    var KEY = 'namets-dash-sidebar-scroll';
    try {
      var saved = parseInt(localStorage.getItem(KEY) || '', 10);
      if (!Number.isNaN(saved) && saved > 0) {
        sidebar.scrollTop = saved;
      } else {
        var active = sidebar.querySelector('.sidebar-nav a.active');
        if (active) active.scrollIntoView({ block: 'center' });
      }
    } catch (e) {}
    var ticking = false;
    sidebar.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        try { localStorage.setItem(KEY, String(sidebar.scrollTop)); } catch (e) {}
      });
    }, { passive: true });
  })();
