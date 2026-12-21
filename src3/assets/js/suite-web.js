// effectdraft.com — EffectDraft Suite on the web (account.effectdraft.com/apps/).
// Signed-in only: it reads GET /api/me and sends a signed-out visitor to sign in.
// The category list on the left filters the apps; nothing here installs anything yet.
(() => {
'use strict';
const { $, $$ } = window.ED;
const root = $('.esw'); if (!root) return;

fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then(r => {
  if (r.status === 401) { location.href = root.dataset.signin + '?next=' + encodeURIComponent(location.pathname); return null; }
  return r.ok ? r.json() : null;
}).then(j => {
  const u = j && j.user; if (!u) return;
  const name = (u.name || u.email || '').trim();
  $$('[data-esw="name"]').forEach(el => { el.textContent = name; });
  const av = $('[data-esw="avatar"]'), ini = $('[data-esw="initial"]');
  if (ini) ini.textContent = (name[0] || 'E').toUpperCase();
  if (av && u.avatar) { av.src = u.avatar; av.hidden = false; if (ini) ini.hidden = true; }
}).catch(() => {});

const rows = $$('.esw-row[data-cat]');
const groups = $$('.esw-sec[data-group]');
$$('[data-filter]').forEach(b => b.addEventListener('click', () => {
  const cat = b.dataset.filter;
  $$('[data-filter]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  rows.forEach(r => { r.hidden = cat !== 'all' && r.dataset.cat !== cat; });
  groups.forEach(g => { g.hidden = !g.querySelector('.esw-row:not([hidden])'); });
}));
})();

// Your computers: the same list the Suite shows, from /api/license/devices; each one can be signed out here.
(() => {
'use strict';
const { $ } = window.ED; const AR = document.documentElement.lang === 'ar';
const box = $('[data-esw="devices"]'); if (!box) return;
const T = (en, ar) => AR ? ar : en;
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = iso => { try { return new Date(iso).toLocaleDateString(AR ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ''; } };
const load = () => fetch('/api/license/devices', { credentials: 'same-origin', cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
  const list = (j && j.devices) || []; if (!list.length) return;
  box.innerHTML = list.map(d => `<div class="esw-row"><span></span><div><b>${esc(d.name || T('Computer', 'جهاز'))}</b><span class="d">${esc(d.platform)} · ${esc(d.app_id)} ${esc(d.app_version)}</span></div>`
    + `<span class="esw-st">${T('Last seen', 'آخر ظهور')} ${esc(when(d.last_seen_at))}</span>`
    + `<button type="button" class="esw-btn" data-revoke="${esc(d.id)}">${T('Sign out', 'تسجيل الخروج')}</button></div>`).join('');
}).catch(() => {});
box.addEventListener('click', e => { const b = e.target.closest('[data-revoke]'); if (!b) return; b.disabled = true;
  fetch('/api/license/devices/revoke', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: b.dataset.revoke }) })
    .then(r => { if (r.ok) b.closest('.esw-row').remove(); else b.disabled = false; }).catch(() => { b.disabled = false; }); });
load();
})();
