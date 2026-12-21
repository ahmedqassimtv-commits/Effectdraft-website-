// effectdraft.com — EffectDraft on the web, the signed-in shell (Home, Apps, Files,
// PDFDraft, Create, Discover). Signed-in only: it reads GET /api/me and sends a signed-out
// visitor to sign in. It fills the avatar and the rich account menu (name, email, plan),
// runs the app launcher, the Desktop apps panel, the search popup (apps, PDF tools, quick
// actions and pages, from the index build.py embeds), and the tabs/chips that filter a page.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = $('.edh'); if (!root) return;
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
const ready = () => root.classList.add('ready');
setTimeout(ready, 1500);

fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then(r => {
  if (r.status === 401) { location.href = root.dataset.signin + '?next=' + encodeURIComponent(location.pathname); return null; }
  return r.ok ? r.json() : null;
}).then(j => {
  const u = j && j.user; ready(); if (!u) return;
  const name = (u.name || '').trim(), email = (u.email || '').trim();
  const iniText = (name || email).split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || 'E';
  $$('[data-esw="initial"]').forEach(el => { el.textContent = iniText; if (u.avatar) el.hidden = true; });
  if (u.avatar) $$('[data-esw="avatar"]').forEach(el => { el.src = u.avatar; el.hidden = false; });
  $$('[data-me-name]').forEach(el => { el.textContent = name; });
  $$('[data-me-name-comma]').forEach(el => { el.textContent = name ? (AR ? '،' : ',') : ''; });
  $$('[data-me-email]').forEach(el => { el.textContent = email; });
  const plan = u.owner ? T('Owner', 'المالك')
    : (u.subscription && u.subscription.label) || u.plan || T('Free with your account', 'مجاني بحسابك');
  $$('[data-me-plan]').forEach(el => { el.textContent = plan === 'waitlist' || plan === 'free'
    ? T('Free with your account', 'مجاني بحسابك') : plan; });
  document.dispatchEvent(new CustomEvent('ed-me', { detail: u }));
}).catch(ready);

const press = (list, b) => list.forEach(x => { const on = x === b; x.classList.toggle('on', on);
  x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', String(on)); });

// popups: launcher, Desktop apps, account menu — one open at a time
const pops = [];
function popup(btnSel, popSel) {
  const b = $(btnSel), pop = $(popSel); if (!b || !pop) return;
  const set = open => { pop.hidden = !open; b.setAttribute('aria-expanded', String(open));
    if (open) { pops.forEach(p => { if (p.pop !== pop) p.set(false); }); const sp = $('[data-search-pop]'); if (sp) sp.hidden = true; } };
  pops.push({ pop, set });
  b.addEventListener('click', e => { e.stopPropagation(); set(pop.hidden); });
  pop.addEventListener('click', e => e.stopPropagation());
}
popup('[data-launch]', '[data-pop]');
popup('[data-desktop]', '[data-desk-pop]');
popup('[data-avbtn]', '[data-avmenu]');
document.addEventListener('click', () => pops.forEach(p => p.set(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') pops.forEach(p => p.set(false)); });
const out = $('[data-avout]');
if (out) out.addEventListener('click', () => fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: '{}' })
  .finally(() => { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {}
    location.href = 'https://effectdraft.com/'; }));

// search popup: results as you type, quick actions when empty, arrows + Enter, Ctrl K
const indexEl = $('#edh-index');
let INDEX = []; try { INDEX = JSON.parse(indexEl ? indexEl.textContent : '[]'); } catch {}
const searchInput = $('[data-search]'), searchPop = $('[data-search-pop]');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let sel = -1, shown = [];
function renderSearch(q) {
  if (!searchPop) return;
  pops.forEach(p => p.set(false));
  q = q.trim().toLowerCase();
  shown = q ? INDEX.filter(r => (r.t + ' ' + r.s).toLowerCase().includes(q)).slice(0, 9)
            : INDEX.filter(r => r.k === 'pdf' || r.k === 'quick').slice(0, 6);
  sel = shown.length ? 0 : -1;
  searchPop.innerHTML = (q ? '' : '<p class="edh-sp-h">' + T('Quick actions', 'إجراءات سريعة') + '</p>') +
    (shown.length ? shown.map((r, i) =>
      '<a class="edh-sp-i' + (i === sel ? ' sel' : '') + '" href="' + esc(r.h) + '" data-sp="' + i + '">' +
      '<span class="edh-sp-dot" style="background:' + esc(r.c || '#74AAFF') + '"></span>' +
      '<span class="edh-sp-t"><b>' + esc(r.t) + '</b><span>' + esc(r.s) + '</span></span>' +
      '<span class="edh-sp-k">' + esc({ app: T('App', 'تطبيق'), pdf: 'PDFDraft', quick: 'QuickDraft', page: T('Page', 'صفحة') }[r.k] || '') + '</span></a>').join('')
      : '<p class="edh-sp-none">' + T('Nothing matches that yet. Try an app name, or "merge".', 'مفيش حاجة مطابقة لسه. جرّب اسم تطبيق، أو «ادمج».') + '</p>');
  searchPop.hidden = false;
}
let cat = 'all';
function filterApps(q) {
  const cards = $$('[data-applist] [data-cat]'); if (!cards.length) return;
  q = (q || '').trim().toLowerCase();
  cards.forEach(c => { c.hidden = cat === 'yours' || (cat !== 'all' && c.dataset.cat !== cat) ||
    (q && !c.dataset.name.includes(q)); });
  const em = $('[data-empty]'); if (em) em.hidden = cards.some(c => !c.hidden);
}
if (searchInput && searchPop) {
  searchInput.addEventListener('focus', () => renderSearch(searchInput.value));
  searchInput.addEventListener('input', () => { renderSearch(searchInput.value); filterApps(searchInput.value); });
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault();
      sel = Math.max(0, Math.min(shown.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1)));
      $$('[data-sp]', searchPop).forEach((el, i) => el.classList.toggle('sel', i === sel)); }
    else if (e.key === 'Enter' && shown[sel]) { e.preventDefault(); location.href = shown[sel].h; }
    else if (e.key === 'Escape') searchPop.hidden = true;
  });
  document.addEventListener('click', e => { if (!searchPop.contains(e.target) && e.target !== searchInput) searchPop.hidden = true; });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); searchInput.focus(); searchInput.select(); }
  });
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) { searchInput.value = q0; filterApps(q0); }
}
const chips = $$('.edh-chips [data-filter]');
chips.forEach(b => b.addEventListener('click', () => { cat = b.dataset.filter; press(chips, b);
  filterApps(searchInput ? searchInput.value : ''); }));

// tabs: Home kinds, Create kinds, PDFDraft panes, Files panes
const homeTabs = $$('[data-tab]');
homeTabs.forEach(b => b.addEventListener('click', () => { press(homeTabs, b); const k = b.dataset.tab;
  $$('[data-minis] [data-cat]').forEach(m => { m.hidden = k !== 'all' && m.dataset.cat !== k; }); }));
const ctabs = $$('[data-ctab]');
ctabs.forEach(b => b.addEventListener('click', () => { press(ctabs, b); const k = b.dataset.ctab;
  $$('[data-cards] [data-tabk]').forEach(c => { c.hidden = k !== 'all' && c.dataset.tabk !== k; }); }));
const pdfTabs = $$('[data-pdftab]');
const showPdfPane = k => { pdfTabs.forEach(b => { const on = b.dataset.pdftab === k;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  $$('[data-pdf-pane]').forEach(pn => { pn.hidden = pn.dataset.pdfPane !== k; }); };
pdfTabs.forEach(b => b.addEventListener('click', () => showPdfPane(b.dataset.pdftab)));
window.EDShowPdfPane = showPdfPane;
const fileTabs = $$('[data-files-tab]');
fileTabs.forEach(b => b.addEventListener('click', () => { press(fileTabs, b);
  $$('[data-files-pane]').forEach(pn => { pn.hidden = pn.dataset.filesPane !== b.dataset.filesTab; }); }));

// homepage reveal, same easing and stagger as effectdraft.com
(() => {
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const main = $('.edh-main'); if (!main) return;
const els = [...main.querySelectorAll(':scope > *, .edh-cards > *, .edh-apps > *, .edh-minis > *, .edh-feats > *, .edh-tiles > *')];
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
  { root: main, threshold: 0, rootMargin: '0px 0px -6% 0px' });
els.forEach((el, i) => { el.classList.add('fx'); el.style.setProperty('--d', (i % 8) * 70 + 'ms'); io.observe(el); });
setTimeout(() => els.forEach(el => el.classList.add('in')), 2500);
})();
})();
