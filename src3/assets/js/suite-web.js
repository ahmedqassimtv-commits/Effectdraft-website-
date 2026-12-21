// effectdraft.com — EffectDraft on the web, the signed-in pages (Home, Apps, Files, Create, Discover).
// Signed-in only: it reads GET /api/me and sends a signed-out visitor to sign in. It fills the avatar,
// lifts the opening mark, and runs the tabs, chips and search that filter what is on the page.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = $('.edh'); if (!root) return;
const ready = () => root.classList.add('ready');
setTimeout(ready, 1500); // never keep the mark up longer than this

fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then(r => {
  if (r.status === 401) { location.href = root.dataset.signin + '?next=' + encodeURIComponent(location.pathname); return null; }
  return r.ok ? r.json() : null;
}).then(j => {
  const u = j && j.user; ready(); if (!u) return;
  const name = (u.name || u.email || '').trim();
  const ini = $('[data-esw="initial"]'), av = $('[data-esw="avatar"]');
  if (ini) ini.textContent = name.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || 'E';
  if (av && u.avatar) { av.src = u.avatar; av.hidden = false; if (ini) ini.hidden = true; }
}).catch(ready);

const press = (list, b) => list.forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', String(on)); });

// Home: the tabs pick a kind of app
const tabs = $$('[data-tab]');
tabs.forEach(b => b.addEventListener('click', () => { press(tabs, b); const k = b.dataset.tab;
  $$('[data-minis] [data-cat]').forEach(m => { m.hidden = k !== 'all' && m.dataset.cat !== k; }); }));

// Apps: chips and search
let cat = 'all', q = '';
const apply = () => { const cards = $$('[data-applist] [data-cat]'); if (!cards.length) return;
  cards.forEach(c => { c.hidden = cat === 'yours' || (cat !== 'all' && c.dataset.cat !== cat) || (q && !c.dataset.name.includes(q)); });
  const em = $('[data-empty]'); if (em) em.hidden = cards.some(c => !c.hidden); };
const chips = $$('.edh-chips [data-filter]');
chips.forEach(b => b.addEventListener('click', () => { cat = b.dataset.filter; press(chips, b); apply(); }));
$$('[data-search]').forEach(i => {
  i.addEventListener('keydown', e => { if (e.key === 'Enter' && i.dataset.go && i.value.trim()) location.href = i.dataset.go + '?q=' + encodeURIComponent(i.value.trim()); });
  if (!i.dataset.go) i.addEventListener('input', () => { q = i.value.trim().toLowerCase(); apply(); });
});
{ const q0 = new URLSearchParams(location.search).get('q'), box = $('[data-search]:not([data-go])');
  if (q0 && box) { box.value = q0; q = q0.toLowerCase(); apply(); } }

// Create: the tabs pick a kind of action
const ctabs = $$('[data-ctab]');
ctabs.forEach(b => b.addEventListener('click', () => { press(ctabs, b); const k = b.dataset.ctab;
  $$('[data-cards] [data-tabk]').forEach(c => { c.hidden = k !== 'all' && c.dataset.tabk !== k; }); }));
})();

// the app launcher in the header
(() => {
const b = document.querySelector('[data-launch]'), pop = document.querySelector('[data-pop]'); if (!b || !pop) return;
const set = open => { pop.hidden = !open; b.setAttribute('aria-expanded', String(open)); };
b.addEventListener('click', e => { e.stopPropagation(); set(pop.hidden); });
document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target)) set(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
})();
