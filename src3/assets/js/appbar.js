// EffectDraft app bar: the nine dots open every app; ⋯ opens more web services, Customize and View all apps.
// Customize hides or shows apps in the bar and is remembered on this browser. Same on every EffectDraft web app.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pairs = [[$$('[data-ab-launch]'), $('[data-ab-pop]')], [$$('[data-ab-more]'), $('[data-ab-more-pop]')]].filter(([b, p]) => b.length && p);
const place = (btn, pop) => { if (!pop.matches('[data-ab-more-pop]')) return; const nav = btn.closest('.ab').getBoundingClientRect(), r = btn.getBoundingClientRect();
  const w = pop.offsetWidth || 220; let x = r.left - nav.left + r.width / 2 - 40; x = Math.max(8, Math.min(x, nav.width - w - 8)); pop.style.left = x + 'px'; };
const set = (i, open, btn) => { const [btns, pop] = pairs[i]; pop.hidden = !open; if (open && btn) place(btn, pop); btns.forEach(b => b.setAttribute('aria-expanded', String(open))); };
pairs.forEach(([btns, pop], i) => {
  btns.forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const open = pop.hidden; pairs.forEach((_, j) => set(j, false)); set(i, open, b); }));
  pop.addEventListener('click', e => e.stopPropagation());
});
document.addEventListener('click', () => pairs.forEach((_, j) => set(j, false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') pairs.forEach((_, j) => set(j, false)); });
const cust = $('[data-ab-customize]'), box = $('[data-ab-cust]');
if (cust && box) cust.addEventListener('click', () => { box.hidden = !box.hidden; cust.setAttribute('aria-expanded', String(!box.hidden)); });
let hide = []; try { hide = JSON.parse(localStorage.getItem('ed-bar-hide') || '[]'); } catch (e) {}
const apply = () => $$('[data-ab-app]').forEach(a => { a.hidden = hide.includes(a.dataset.abApp) && !a.classList.contains('on'); });
$$('[data-ab-show]').forEach(c => { c.checked = !hide.includes(c.dataset.abShow);
  c.addEventListener('change', () => { hide = $$('[data-ab-show]').filter(x => !x.checked).map(x => x.dataset.abShow);
    try { localStorage.setItem('ed-bar-hide', JSON.stringify(hide)); } catch (e) {} apply(); }); });
apply();
})();

// The same smooth wheel as effectdraft.com (smooth.js: ease .085 toward where the wheel is going), for the panels
// that scroll inside the web apps — the page itself does not scroll there, so smooth.js has nothing to move.
(() => {
if (matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(pointer: coarse)').matches) return;
if (!document.querySelector('.edh')) return;
const runs = new WeakMap();
const scroller = el => { for (; el && el !== document.body; el = el.parentElement) {
  if (el.matches('textarea,select,input,.qe-stage')) return null;
  const cs = getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return el; } return null; };
addEventListener('wheel', e => {
  if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  const el = scroller(e.target); if (!el) return;
  const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? el.clientHeight : 1);
  const max = el.scrollHeight - el.clientHeight;
  let r = runs.get(el);
  if (!r) { r = { cur: el.scrollTop, to: el.scrollTop, on: false }; runs.set(el, r); }
  if (!r.on) { r.cur = el.scrollTop; r.to = el.scrollTop; }
  const to = Math.max(0, Math.min(max, r.to + dy));
  if (to === r.to && (to === 0 || to === max)) return; // at the end: let the outer page have it
  e.preventDefault(); r.to = to;
  if (r.on) return; r.on = true;
  const step = () => { r.cur += (r.to - r.cur) * .085; if (Math.abs(r.to - r.cur) < .4) { r.cur = r.to; r.on = false; }
    el.scrollTop = r.cur; if (r.on) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}, { passive: false });
// a scroll the user makes another way (scrollbar, keys) moves the target too
addEventListener('scroll', e => { const r = runs.get(e.target); if (r && !r.on) { r.cur = r.to = e.target.scrollTop; } }, true);
})();
