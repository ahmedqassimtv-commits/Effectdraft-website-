// effectdraft.com — EffectDraft Suite on the web (account.effectdraft.com/apps/), the Suite's Apps screen.
// Signed-in only: it reads GET /api/me and sends a signed-out visitor to sign in. The category list, the chips
// and both search boxes filter the apps; nothing here installs anything until the apps are released.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = $('.esw'); if (!root) return;

fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then(r => {
  if (r.status === 401) { location.href = root.dataset.signin + '?next=' + encodeURIComponent(location.pathname); return null; }
  return r.ok ? r.json() : null;
}).then(j => {
  const u = j && j.user; if (!u) return;
  const name = (u.name || u.email || '').trim();
  $$('[data-esw="name"]').forEach(el => { el.textContent = name; });
  const ini = $('[data-esw="initial"]'), av = $('[data-esw="avatar"]');
  if (ini) ini.textContent = name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || 'E';
  if (av && u.avatar) { av.src = u.avatar; av.hidden = false; if (ini) ini.hidden = true; }
  const greet = $('[data-esw="greet"]');
  if (greet) { const ar = document.documentElement.lang === 'ar', h = new Date().getHours(), first = name.split(/\s+/)[0];
    const part = h < 12 ? (ar ? 'صباح الخير' : 'Good morning') : h < 18 ? (ar ? 'مساء الخير' : 'Good afternoon') : (ar ? 'مساء الخير' : 'Good evening');
    greet.textContent = first ? part + (ar ? '، ' : ', ') + first : part; }
}).catch(() => {});

let cat = 'all', chip = 'all', q = '';
const apply = () => {
  $$('.esw-row[data-cat]').forEach(r => {
    r.hidden = (cat !== 'all' && r.dataset.cat !== cat) || chip === 'installed' || chip === 'none' || (q && !r.dataset.name.includes(q));
  });
  $$('[data-group]').forEach(g => { g.hidden = !g.querySelector('.esw-row:not([hidden])'); });
  const em = $('[data-empty]'); if (em) em.hidden = !!$('.esw-row:not([hidden])');
};
const press = (sel, b) => $$(sel).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
$$('[data-filter]').forEach(b => b.addEventListener('click', () => { cat = b.dataset.filter; press('[data-filter]', b); apply(); }));
$$('[data-chip]').forEach(b => b.addEventListener('click', () => { chip = b.dataset.chip; press('[data-chip]', b); apply(); }));
// on Home, the top search takes you to Apps with the words already typed
$$('[data-search][data-go]').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter' && i.value.trim()) location.href = i.dataset.go + '?q=' + encodeURIComponent(i.value.trim()); }));
{ const q0 = new URLSearchParams(location.search).get('q'); const box = $('[data-search]:not([data-go])');
  if (q0 && box) setTimeout(() => { box.value = q0; box.dispatchEvent(new Event('input')); }, 0); }
$$('[data-search]:not([data-go])').forEach(i => i.addEventListener('input', () => { q = i.value.trim().toLowerCase(); $$('[data-search]').forEach(o => { if (o !== i) o.value = i.value; }); apply(); }));
})();
