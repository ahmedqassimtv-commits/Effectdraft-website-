// The agreement at the first sign-in (account.effectdraft.com/agreement/). See src3/fx/agreement.jsx.
(async () => {
'use strict';
const root = document.querySelector('[data-agreement]'), d = JSON.parse(document.getElementById('agr-data').textContent), AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const n = new URLSearchParams(location.search).get('next') || '';
const APP = { home: 'https://effectdraft.com/', account: 'https://account.effectdraft.com/', pdf: 'https://pdf.effectdraft.com/', ai: 'https://ai.effectdraft.com/', quick: 'https://quick.effectdraft.com/', foto: 'https://foto.effectdraft.com/' };
const next = n === 'home' || !n ? d.home : n === 'quick-editor' ? APP.quick + (AR ? 'ar/' : '') + 'editor' : Object.hasOwn(APP, n) ? APP[n] + (AR ? 'ar/' : '') : /^\/(ar\/)?[a-z]+\/$/.test(n) ? n : d.home;
const me = await fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then(r => r.status === 401 ? { out: 1 } : r.json()).catch(() => ({}));
if (me.out) { location.replace(d.signin); return; }
if (me.user && !me.user.mustSign) { location.replace(next); return; }
const name = ((me.user && me.user.name) || '').trim().split(/\s+/)[0] || T('friend', 'صديقي');
const send = async body => {
  const r = await fetch('/api/account/agree', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, lang: AR ? 'ar' : 'en' }) }).catch(() => null);
  if (!r) throw new Error(T('No connection. Try again.', 'مفيش اتصال. جرّب تاني.'));
  if (!r.ok) throw new Error(r.status === 400 ? T('Sign again: that was too short.', 'وقّع تاني: التوقيع كان قصير زيادة.') : T('It was not saved. Try again.', 'ما اتحفظش. جرّب تاني.'));
  window.EDSound?.('sign');
};
const fx = await window.EDFX();
if (!fx) { root.innerHTML = '<p class="agr-msg" role="alert">' + T('This page did not load. Refresh it.', 'الصفحة ما حملتش. حدّثها.') + '</p>'; return; }
fx.mount(root, 'agreement', { t: T, name, links: d.links, apps: d.apps, next, send });
})();
