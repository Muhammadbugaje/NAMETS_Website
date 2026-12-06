/* Runs in <head> before first paint: applies saved personalisation (theme, colours, text size, language) with no flash. */
(function () {
  var d = document.documentElement;
  function hex(c) { return /^#[0-9a-fA-F]{6}$/.test(c || ''); }
  function ink(c) { var r = parseInt(c.substr(1, 2), 16), g = parseInt(c.substr(3, 2), 16), b = parseInt(c.substr(5, 2), 16); return (0.299 * r + 0.587 * g + 0.114 * b) > 160 ? '#14231c' : '#ffffff'; }
  function apply(p) {
    p = p || {};
    var theme = p.theme || d.getAttribute('data-site-theme') || 'auto';
    if (!p.accent && d.getAttribute('data-site-accent')) p = Object.assign({}, p, { accent: d.getAttribute('data-site-accent') });
    d.setAttribute('data-theme', theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme);
    ['accent', 'glass', 'motion', 'density', 'fontsize'].forEach(function (k) { if (p[k]) d.setAttribute('data-' + k, p[k]); else d.removeAttribute('data-' + k); });
    if (hex(p.custom)) { d.style.setProperty('--n-acc', p.custom); d.style.setProperty('--n-acc-ink', ink(p.custom)); d.setAttribute('data-accent', 'custom'); }
    else { d.style.removeProperty('--n-acc'); d.style.removeProperty('--n-acc-ink'); }
    var l = p.lang || 'en'; d.setAttribute('lang', l); d.setAttribute('dir', l === 'ar' ? 'rtl' : 'ltr');
  }
  window.NoorPrefs = { apply: apply, load: function () { try { return JSON.parse(localStorage.getItem('noor.prefs') || '{}'); } catch (e) { return {}; } } };
  try { apply(window.NoorPrefs.load()); } catch (e) { d.setAttribute('data-theme', 'light'); }
})();
