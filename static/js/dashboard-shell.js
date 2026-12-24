
  (function() {
    // ============================================================
    // INLINE ALERTS — show once per session, auto-dismiss in 4s
    // ============================================================
    const ALERTS_STORAGE_KEY = 'namets_shown_alerts_v1';
    const ALERT_LIFETIME_MS = 4000;
    const MAX_REMEMBERED = 100;

    // Load fingerprints we've already shown this session
    let shownFingerprints = [];
    try {
      shownFingerprints = JSON.parse(sessionStorage.getItem(ALERTS_STORAGE_KEY) || '[]');
      if (!Array.isArray(shownFingerprints)) shownFingerprints = [];
    } catch (e) {
      shownFingerprints = [];
    }

    function rememberFingerprint(fp) {
      if (!fp) return;
      shownFingerprints.push(fp);
      // Keep only the last N to avoid unbounded growth
      if (shownFingerprints.length > MAX_REMEMBERED) {
        shownFingerprints = shownFingerprints.slice(-MAX_REMEMBERED);
      }
      try {
        sessionStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(shownFingerprints));
      } catch (e) { /* quota errors — ignore */ }
    }

    function fingerprintFor(el) {
      // Prefer explicit data-fp from server; fall back to building one
      let fp = el.getAttribute('data-fp');
      if (fp) return fp.trim();

      const text = (el.querySelector('.namets-alert-text')?.textContent || '').trim();
      const tagClass = Array.from(el.classList).find(
        c => c.startsWith('namets-alert-') && c !== 'namets-alert-close'
      ) || 'namets-alert-info';
      return tagClass + '::' + text.slice(0, 200);
    }

    function fadeOutAlert(el) {
      if (!el || el.dataset.fading === '1') return;
      el.dataset.fading = '1';
      el.style.transition = 'opacity 0.35s, transform 0.35s, max-height 0.35s, margin 0.35s, padding 0.35s';
      el.style.opacity = '0';
      el.style.transform = 'translateY(-6px)';
      el.style.maxHeight = '0';
      el.style.marginTop = '0';
      el.style.marginBottom = '0';
      el.style.paddingTop = '0';
      el.style.paddingBottom = '0';
      setTimeout(() => el.remove(), 400);
    }

    function handleAlert(el) {
      const fp = fingerprintFor(el);

      // Already shown in this session? Remove immediately, no flash
      if (shownFingerprints.includes(fp)) {
        el.remove();
        return;
      }

      // Mark as shown and start the 4-second dismiss timer
      rememberFingerprint(fp);
      setTimeout(() => fadeOutAlert(el), ALERT_LIFETIME_MS);
    }

    // Process server-rendered alerts on load
    document.querySelectorAll('.namets-alert').forEach(handleAlert);

    // Click anywhere on the banner dismisses it (bigger hit target than just the ✕)
    document.addEventListener('click', function(e) {
      const alertEl = e.target.closest('.namets-alert');
      if (!alertEl) return;
      // Ignore if user clicked a link inside (future-proofing)
      if (e.target.closest('a')) return;
      fadeOutAlert(alertEl);
    });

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

    function closeConfirm(result) {
      cModal.classList.remove('active');
      cModal.setAttribute('aria-hidden', 'true');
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
      if (e.key === 'Enter')  closeConfirm(true);
    });

    // ============================================================
    // PUBLIC API
    // ============================================================
    window.NAMETS = window.NAMETS || {};

    // NAMETS.notify('Saved!', 'success') — inline banner, once, 4s lifetime
    window.NAMETS.notify = function(text, type) {
      let container = document.querySelector('.namets-inline-alerts');
      if (!container) {
        container = document.createElement('div');
        container.className = 'namets-inline-alerts';
        const content = document.querySelector('.dash-content');
        if (content && content.parentNode) {
          content.parentNode.insertBefore(container, content);
        } else {
          document.body.prepend(container);
        }
      }

      const tag = (type || 'info').split(' ')[0];
      const fp = tag + '::' + String(text).slice(0, 200);

      // If we've already shown this exact message this session, skip silently
      if (shownFingerprints.includes(fp)) return;

      const el = document.createElement('div');
      el.className = 'namets-alert namets-alert-' + tag;
      el.setAttribute('data-fp', fp);
      el.setAttribute('role', 'alert');
      el.innerHTML =
        '<div class="namets-alert-icon">' +
          (tag === 'success' ? '<i class="fas fa-check-circle"></i>' :
           tag === 'error'   ? '<i class="fas fa-times-circle"></i>' :
           tag === 'warning' ? '<i class="fas fa-exclamation-triangle"></i>' :
                               '<i class="fas fa-info-circle"></i>') +
        '</div>' +
        '<div class="namets-alert-text"></div>' +
        '<button type="button" class="namets-alert-close" aria-label="Dismiss"><i class="fas fa-times"></i></button>';

      el.querySelector('.namets-alert-text').textContent = text;
      container.appendChild(el);

      handleAlert(el);
    };

    // NAMETS.confirm({ title, message, danger, ... })
    window.NAMETS.confirm = function(opts) {
      opts = opts || {};
      return new Promise(function(resolve) {
        confirmResolve = resolve;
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
