/* Impersonation banner collapse/restore (persisted in localStorage).
   Mirrors the NBTE banner behaviour with a NAMETS-specific storage key. */
(function () {
  "use strict";

  var KEY = "namets:imp-collapsed";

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

  function init() {
    restore();
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest && e.target.closest("[data-impersonation-toggle]");
      if (!trigger) return;
      e.preventDefault();
      toggle();
    });
  }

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
  try {
    document.addEventListener("namets:content", function () { restore(); });
  } catch (e) {}
})();
