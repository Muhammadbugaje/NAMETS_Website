/* Impersonation banner collapse/restore (persisted in localStorage).
   Mirrors the NBTE banner behaviour with a NAMETS-specific storage key.
   Also powers the shared profile dropdown and flash message modal/toasts
   used by both the public shell and the Exco dashboard shell. */
(function () {
  "use strict";

  var KEY = "namets:imp-collapsed";
  var FLASH_LIFETIME_MS = 7000;
  var TOAST_FADE_MS = 240;

  function banner() {
    return document.getElementById("impersonation-banner");
  }

  function isMobile() {
    try { return window.matchMedia("(max-width: 720px)").matches; }
    catch (e) { return false; }
  }

  function set(collapsed, save) {
    var el = banner();
    if (!el) return;
    el.classList.toggle("is-collapsed", !!collapsed);
    var toggle = el.querySelector(".imp-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
    if (save) {
      try { localStorage.setItem(KEY, collapsed ? "1" : "0"); } catch (e) {}
    }
  }

  function toggle() {
    var el = banner();
    if (!el) return;
    set(!el.classList.contains("is-collapsed"), true);
  }

  function restore() {
    var el = banner();
    if (!el) return;
    var stored = null;
    try { stored = localStorage.getItem(KEY); } catch (e) {}
    if (stored === "1") { set(true, false); return; }
    if (stored === "0") { set(false, false); return; }
    if (isMobile()) set(true, false);
  }

  /* ====================================================================== */
  /*  PROFILE MENU — click avatar/name pill to reveal account actions       */
  /* ====================================================================== */
  function menuParts(menu) {
    return {
      toggle: menu.querySelector("[data-profile-toggle]"),
      pop: menu.querySelector("[data-profile-pop]")
    };
  }

  function closeMenu(menu, focusToggle) {
    if (!menu) return;
    var parts = menuParts(menu);
    if (parts.pop) parts.pop.hidden = true;
    if (parts.toggle) {
      parts.toggle.setAttribute("aria-expanded", "false");
      if (focusToggle) { try { parts.toggle.focus({ preventScroll: true }); } catch (e) {} }
    }
    menu.classList.remove("is-open");
  }

  function closeAllMenus(except) {
    document.querySelectorAll("[data-profile-menu]").forEach(function (menu) {
      if (menu !== except) closeMenu(menu, false);
    });
  }

  function openMenu(menu) {
    var parts = menuParts(menu);
    if (!parts.pop || !parts.toggle) return;
    closeAllMenus(menu);
    parts.pop.hidden = false;
    parts.toggle.setAttribute("aria-expanded", "true");
    menu.classList.add("is-open");
  }

  function toggleMenu(menu) {
    var parts = menuParts(menu);
    if (!parts.pop || !parts.toggle) return;
    if (parts.pop.hidden) openMenu(menu);
    else closeMenu(menu, false);
  }

  function onDocumentClick(e) {
    var target = e.target;
    if (!target || !target.closest) return;

    var impToggle = target.closest("[data-impersonation-toggle]");
    if (impToggle) {
      e.preventDefault();
      toggle();
      return;
    }

    var trigger = target.closest("[data-profile-toggle]");
    if (trigger) {
      var menu = trigger.closest("[data-profile-menu]");
      if (menu) {
        e.preventDefault();
        toggleMenu(menu);
      }
      return;
    }

    var pop = target.closest("[data-profile-pop]");
    if (pop) {
      // Let links/forms inside the popup work normally; close the panel once
      // an action has been chosen.
      if (target.closest("a, button")) {
        var parentMenu = pop.closest("[data-profile-menu]");
        if (parentMenu) closeMenu(parentMenu, false);
      }
      return;
    }

    closeAllMenus(null);
  }

  function onDocumentKeydown(e) {
    if (e.key !== "Escape") return;

    // Close any open profile menu first.
    var openMenuEl = document.querySelector("[data-profile-menu].is-open");
    if (openMenuEl) {
      closeMenu(openMenuEl, true);
      return;
    }

    // Otherwise dismiss the active flash modal / queued modals.
    if (activeModal) closeModal(activeModal, true);
  }

  /* ====================================================================== */
  /*  FLASH MESSAGES — errors as modal, transient notices as top-right toasts */
  /* ====================================================================== */
  var toastTimers = new WeakMap();
  var modalQueue = [];
  var activeModal = null;

  function toastContainer() {
    var el = document.querySelector("[data-namets-flash-toasts]");
    if (el) return el;
    el = document.createElement("div");
    el.className = "namets-inline-alerts";
    el.setAttribute("data-namets-flash-toasts", "");
    el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
    return el;
  }

  function dismissToast(el) {
    if (!el || el.dataset.leaving === "1") return;
    el.dataset.leaving = "1";
    var timer = toastTimers.get(el);
    if (timer) { clearTimeout(timer); toastTimers.delete(el); }
    el.classList.add("is-leaving");
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, TOAST_FADE_MS);
  }

  function armToast(el) {
    if (!el || el.dataset.flashArmed === "1") return;
    el.dataset.flashArmed = "1";
    var timer = setTimeout(function () { dismissToast(el); }, FLASH_LIFETIME_MS);
    toastTimers.set(el, timer);
  }

  function toastIcon(tag) {
    if (tag.indexOf("success") !== -1) return "fa-check-circle";
    if (tag.indexOf("warning") !== -1) return "fa-exclamation-triangle";
    if (tag.indexOf("error") !== -1 || tag.indexOf("danger") !== -1) return "fa-times-circle";
    return "fa-info-circle";
  }

  function toast(text, type) {
    var tag = String(type || "info").split(" ")[0].toLowerCase();
    if (tag === "danger") tag = "error";
    var container = toastContainer();
    var el = document.createElement("div");
    el.className = "namets-alert namets-alert-" + tag;
    el.setAttribute("role", "status");
    el.setAttribute("data-namets-flash-toast", "");
    el.innerHTML =
      '<div class="namets-alert-icon" aria-hidden="true"><i class="fas ' + toastIcon(tag) + '"></i></div>' +
      '<div class="namets-alert-text"></div>' +
      '<button type="button" class="namets-alert-close" data-namets-flash-dismiss aria-label="Dismiss">' +
      '<i class="fas fa-times"></i></button>';
    el.querySelector(".namets-alert-text").textContent = String(text == null ? "" : text);
    container.appendChild(el);
    armToast(el);
    return el;
  }

  function buildModal(message, opts) {
    opts = opts || {};
    var modal = document.createElement("div");
    modal.className = "namets-flash-modal";
    modal.setAttribute("data-namets-flash-modal", "");
    modal.setAttribute("role", "alertdialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", opts.ariaLabel || "Error");
    modal.innerHTML =
      '<div class="namets-flash-modal-card">' +
        '<div class="namets-flash-modal-icon" aria-hidden="true"><i class="fas fa-times-circle"></i></div>' +
        '<h3></h3>' +
        '<p class="namets-flash-modal-text"></p>' +
        '<button type="button" class="namets-btn namets-btn-primary" data-namets-flash-close>OK</button>' +
      '</div>';
    modal.querySelector("h3").textContent = opts.title || "Something needs your attention";
    modal.querySelector(".namets-flash-modal-text").textContent = String(message == null ? "" : message);
    modal.hidden = true;
    return modal;
  }

  function closeModal(modal, restoreFocus) {
    if (!modal) return;
    if (activeModal === modal) {
      modal.hidden = true;
      modal.classList.remove("is-open");
      activeModal = null;
      if (!modalQueue.length) document.body.classList.remove("namets-flash-open");
      if (restoreFocus && modal._returnFocus) {
        try { modal._returnFocus.focus({ preventScroll: true }); } catch (e) {}
      }
    } else {
      var idx = modalQueue.indexOf(modal);
      if (idx !== -1) modalQueue.splice(idx, 1);
    }
    showNextModal();
  }

  function showModal(modal) {
    if (!modal || !document.body.contains(modal)) return;
    activeModal = modal;
    modal.hidden = false;
    modal.classList.add("is-open");
    document.body.classList.add("namets-flash-open");
    var btn = modal.querySelector("[data-namets-flash-close], [data-namets-flash-dismiss]");
    if (btn) {
      setTimeout(function () {
        try { btn.focus({ preventScroll: true }); } catch (e) {}
      }, 40);
    }
  }

  function showNextModal() {
    if (activeModal) return;
    while (modalQueue.length) {
      var next = modalQueue.shift();
      if (next && document.body.contains(next)) {
        showModal(next);
        return;
      }
      if (next) next.hidden = true;
    }
    document.body.classList.remove("namets-flash-open");
  }

  function queueModal(modal) {
    if (!modal || modal.dataset.flashQueued === "1") return;
    modal.dataset.flashQueued = "1";
    modal.hidden = true;
    modalQueue.push(modal);
    showNextModal();
  }

  function errorModal(message, opts) {
    opts = opts || {};
    var modal = buildModal(message, opts);
    modal._returnFocus = document.activeElement;
    document.body.appendChild(modal);
    queueModal(modal);
    return {
      close: function () { closeModal(modal, true); },
      element: modal
    };
  }

  function notify(text, type) {
    var tag = String(type || "info").split(" ")[0].toLowerCase();
    if (tag === "danger" || tag === "error") {
      return errorModal(text, { title: "Something needs your attention", ariaLabel: "Error" });
    }
    return toast(text, tag);
  }

  function initFlash(root) {
    var scope = root && root.querySelectorAll ? root : document;

    scope.querySelectorAll("[data-namets-flash-toast]").forEach(function (el) {
      armToast(el);
    });

    scope.querySelectorAll("[data-namets-flash-modal]").forEach(function (modal) {
      if (modal.dataset.flashQueued === "1" || modal.dataset.flashDone === "1") return;
      modal._returnFocus = document.activeElement;
      queueModal(modal);
    });
  }

  function onFlashClick(e) {
    var target = e.target;
    if (!target || !target.closest) return;

    var modal = target.closest("[data-namets-flash-modal]");
    if (modal) {
      if (target.closest("[data-namets-flash-close]") || target === modal) {
        e.preventDefault();
        closeModal(modal, true);
      }
      return;
    }

    var dismissBtn = target.closest("[data-namets-flash-dismiss]");
    if (dismissBtn) {
      var toastEl = dismissBtn.closest(".namets-alert");
      if (toastEl) dismissToast(toastEl);
      return;
    }

    var toastBody = target.closest(".namets-alert");
    if (toastBody && !target.closest("a")) {
      dismissToast(toastBody);
    }
  }

  /* ====================================================================== */
  /*  INIT                                                                  */
  /* ====================================================================== */
  function init() {
    restore();
    initFlash(document);
  }

  document.addEventListener("click", onDocumentClick);
  document.addEventListener("click", onFlashClick);
  document.addEventListener("keydown", onDocumentKeydown);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  var api = {
    KEY: KEY,
    isMobile: isMobile,
    set: set,
    toggle: toggle,
    restore: restore
  };
  window.Impersonation = window.Impersonation || api;
  window.NametsImpersonation = api;
  if (window.NAMETS) window.NAMETS.Impersonation = api;

  window.NametsFlash = {
    LIFETIME_MS: FLASH_LIFETIME_MS,
    init: initFlash,
    toast: toast,
    dismiss: dismissToast,
    error: errorModal,
    notify: notify
  };

  try {
    document.addEventListener("namets:content", function () {
      restore();
      closeAllMenus(null);
      initFlash(document);
    });
  } catch (e) {}
})();
