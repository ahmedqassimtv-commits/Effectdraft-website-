// Theme choice (owner decision 2026-12-20): black is the default identity;
// white is an opt-in the visitor picks. The choice is saved in a cookie on
// .effectdraft.com so it travels across every subdomain, mirrored in
// localStorage. This file loads in <head> (CSP forbids inline scripts) so
// the saved theme applies before first paint.
(function () {
  // a page change the browser skips (a redirect, a fast second click) is not a fault: the page just opens without the motion
  var quiet = function (v) { if (v) [v.ready, v.finished, v.updateCallbackDone].forEach(function (p) { if (p) p.catch(function () {}); }); };
  // the parts that stay still between two pages carry their names only for that moment (html.vt, see appbar.css and site.css)
  var names = function (on) { document.documentElement.classList.toggle('vt', on); };
  addEventListener('pageswap', function (e) { quiet(e.viewTransition); names(!!e.viewTransition); });
  addEventListener('pagereveal', function (e) { var v = e.viewTransition; quiet(v); names(!!v); if (v) { var off = function () { names(false); }; v.finished.then(off, off); } });
  addEventListener('unhandledrejection', function (e) { if (e.reason instanceof DOMException && /transition/i.test(e.reason.message)) e.preventDefault(); });
  // Menus and panels leave with one short motion. How they open is in ui-kit.css. Less motion: at once.
  window.EDAnimHide = function (el, hide) {
    if (!el) return; clearTimeout(el._edT);
    if (!hide) { el.classList.remove('ed-out'); el.hidden = false; return; }
    if (el.hidden) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-less-motion')) { el.hidden = true; return; }
    el.classList.add('ed-out'); el._edT = setTimeout(function () { el.hidden = true; el.classList.remove('ed-out'); }, 160);
  };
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
  // signed in or not, known before the first paint (ed_in is a readable flag beside the real session): see [data-guest], [data-member]
  if (/(?:^|;\s*)ed_in=1/.test(document.cookie)) document.documentElement.dataset.in = '1';
  // Preferences > Motion, kept in the same kind of cookie so it holds on every EffectDraft address
  var motion = function () { document.documentElement.toggleAttribute('data-less-motion', /(?:^|;\s*)ed_motion=less(?:;|$)/.test(document.cookie)); };
  motion();
  if (/(?:^|;\s*)ed_bar=off(?:;|$)/.test(document.cookie)) document.documentElement.classList.add('ab-off'); // the app strip was folded away
  window.EDPrefs = { sound: function () { return !/(?:^|;\s*)ed_sound=off(?:;|$)/.test(document.cookie); },
    setSound: function (on) { document.cookie = 'ed_sound=' + (on ? 'on' : 'off') + '; Path=/; Domain=.effectdraft.com; Max-Age=31536000; SameSite=Lax; Secure'; },
    theme: read, setTheme: function (v) { save(v); apply(v); }, less: function () { return document.documentElement.hasAttribute('data-less-motion'); },
    setLess: function (on) { document.cookie = 'ed_motion=' + (on ? 'less' : 'full') + '; Path=/; Domain=.effectdraft.com; Max-Age=31536000; SameSite=Lax; Secure'; document.documentElement.toggleAttribute('data-less-motion', on); } };
  // the opening screen with the E shows once per visit; after that a page opens on its own skeleton
  try { if (sessionStorage.getItem('ed-opened')) document.documentElement.classList.add('ed-opened'); else sessionStorage.setItem('ed-opened', '1'); } catch (e) {}
  // the opening film on the home page plays once per visit, and never for someone who asked for less motion or to save data
  try {
    var home = /^\/(ar\/)?(index\.html)?$/.test(location.pathname), calm = window.EDPrefs.less() || matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.connection && navigator.connection.saveData);
    if (home && !calm && !location.hash && !sessionStorage.getItem('ed-film')) { sessionStorage.setItem('ed-film', '1'); document.documentElement.classList.add('film-first'); }
  } catch (e) {}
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
          var r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)), root = document.documentElement;
          root.classList.add('theming'); b.classList.remove('turned'); void b.offsetWidth; b.classList.add('turned');
          var v = document.startViewTransition(swap); quiet(v); var end = function () { root.classList.remove('theming'); }; v.finished.then(end, end);
          v.ready.then(function () { root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + far + 'px at ' + x + 'px ' + y + 'px)'] }, { duration: 620, easing: 'cubic-bezier(.3,.7,.1,1)', pseudoElement: '::view-transition-new(root)' }); }, function () {});
        } else if (!reduced) {
          document.documentElement.classList.add('theme-anim');
          swap();
          setTimeout(function () { document.documentElement.classList.remove('theme-anim'); }, 500);
        } else swap();
      });
    });
  });
})();
