// Theme choice (owner decision 2026-12-20): black is the default identity;
// white is an opt-in the visitor picks. The choice is saved in a cookie on
// .effectdraft.com so it travels across every subdomain, mirrored in
// localStorage. This file loads in <head> (CSP forbids inline scripts) so
// the saved theme applies before first paint.
(function () {
  'use strict';
  var KEY = 'ed_theme';
  var read = function () {
    var m = document.cookie.match(/(?:^|;\s*)ed_theme=(light|dark)(?:;|$)/);
    if (m) return m[1];
    try { var v = localStorage.getItem(KEY); if (v === 'light' || v === 'dark') return v; } catch (e) {}
    return 'dark';
  };
  var apply = function (v) {
    // the web apps are dark in both themes (they carry data-theme-lock); the saved choice is kept for the rest of the site
    if (document.documentElement.getAttribute('data-theme-lock')) v = document.documentElement.getAttribute('data-theme-lock');
    document.documentElement.dataset.theme = v;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', v === 'light' ? '#ffffff' : '#09090b');
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.setAttribute('aria-pressed', v === 'light' ? 'true' : 'false');
    });
  };
  document.documentElement.classList.add('js');
  apply(read());
  var save = function (v) {
    // Domain-wide cookie: the same choice on the main site and every
    // subdomain. Not HttpOnly on purpose (this script reads it); it carries
    // no account data, only 'light' or 'dark'.
    document.cookie = KEY + '=' + v + '; Path=/; Domain=.effectdraft.com; Max-Age=31536000; SameSite=Lax; Secure';
    try { localStorage.setItem(KEY, v); } catch (e) {}
  };
  document.addEventListener('DOMContentLoaded', function () {
    apply(read());
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
        var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        var swap = function () { save(next); apply(next); };
        if (!reduced && document.startViewTransition) {
          document.startViewTransition(swap);
        } else if (!reduced) {
          document.documentElement.classList.add('theme-anim');
          swap();
          setTimeout(function () { document.documentElement.classList.remove('theme-anim'); }, 500);
        } else swap();
      });
    });
  });
})();
