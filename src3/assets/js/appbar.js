// EffectDraft app bar: the nine dots open every app; ⋯ opens more web services, Customize and View all apps.
// Customize hides or shows apps in the bar and is remembered on this browser. Same on every EffectDraft web app.
// Every menu and panel opens and closes with the same short motion: in, it fades and rises 6px; out, it fades
// and sinks 4px (softer than the way in), then hides. Reduced motion: no movement.
window.EDAnimHide = (el, hide) => {
  if (!el) return; clearTimeout(el._edT);
  if (!hide) { el.classList.remove('ed-out'); el.hidden = false; return; }
  if (el.hidden) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-less-motion')) { el.hidden = true; return; }
  el.classList.add('ed-out'); el._edT = setTimeout(() => { el.hidden = true; el.classList.remove('ed-out'); }, 160);
};
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pairs = [[$$('[data-ab-launch]'), $('[data-ab-pop]')], [$$('[data-ab-more]'), $('[data-ab-more-pop]')]].filter(([b, p]) => b.length && p);
const place = (btn, pop) => { if (!pop.matches('[data-ab-more-pop]')) return; const nav = btn.closest('.ab').getBoundingClientRect(), r = btn.getBoundingClientRect();
  const w = pop.offsetWidth || 220; let x = r.left - nav.left + r.width / 2 - 40; x = Math.max(8, Math.min(x, nav.width - w - 8)); pop.style.left = x + 'px'; };
const set = (i, open, btn) => { const [btns, pop] = pairs[i]; window.EDAnimHide(pop, !open); if (open && btn) place(btn, pop); btns.forEach(b => b.setAttribute('aria-expanded', String(open))); };
pairs.forEach(([btns, pop], i) => {
  btns.forEach(b => b.addEventListener('click', e => { e.stopPropagation(); const open = pop.hidden; pairs.forEach((_, j) => set(j, false)); set(i, open, b); }));
  pop.addEventListener('click', e => e.stopPropagation());
});
document.addEventListener('click', () => pairs.forEach((_, j) => set(j, false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') pairs.forEach((_, j) => set(j, false)); });
const cust = $('[data-ab-customize]'), box = $('[data-ab-cust]');
if (cust && box) cust.addEventListener('click', () => { box.hidden = !box.hidden; cust.setAttribute('aria-expanded', String(!box.hidden)); });
// the choice is a cookie on .effectdraft.com, so the bar is the same on every EffectDraft address
let hide = []; try { const m = document.cookie.match(/(?:^|;\s*)ed_bar_hide=([^;]*)/); hide = m ? decodeURIComponent(m[1]).split(',').filter(Boolean) : JSON.parse(localStorage.getItem('ed-bar-hide') || '[]'); } catch (e) {}
const keep = () => { try { localStorage.setItem('ed-bar-hide', JSON.stringify(hide)); document.cookie = 'ed_bar_hide=' + encodeURIComponent(hide.join(',')) + '; Path=/; Domain=.effectdraft.com; Max-Age=31536000; SameSite=Lax; Secure'; } catch (e) {} };
const apply = () => { $$('[data-ab-app]').forEach(a => { a.hidden = hide.includes(a.dataset.abApp) && !a.classList.contains('on'); }); $$('.ab-items').forEach(r => r.dispatchEvent(new Event('ed-items'))); };
$$('[data-ab-show]').forEach(c => { c.checked = !hide.includes(c.dataset.abShow);
  c.addEventListener('change', () => { hide = $$('[data-ab-show]').filter(x => !x.checked).map(x => x.dataset.abShow);
    keep(); apply(); }); });
apply();
// the line under the open app glides to whichever app the pointer or the keyboard is on, and home again
$$('.ab-items').forEach(row => {
  const line = document.createElement('i'), items = $$('.ab-i:not(.more)', row), home = $('.ab-i.on', row); line.className = 'ab-line'; row.append(line); row.classList.add('lined');
  const to = (a, instant) => { if (instant) line.style.transition = 'none'; if (!a || a.hidden) line.style.opacity = 0; else { const w = Math.round(a.querySelector('span').offsetWidth); line.style.transform = `translateX(${a.offsetLeft + Math.round((a.offsetWidth - w) / 2)}px) scaleX(${w})`; line.style.opacity = 1; } if (instant) { void line.offsetWidth; line.style.transition = ''; } };
  let away = 0; const back = () => { clearTimeout(away); away = setTimeout(() => to(home), 90); };
  items.forEach(a => { a.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(away); to(a, line.style.opacity !== '1'); }); a.addEventListener('focus', () => { if (a.matches(':focus-visible')) to(a); }); a.addEventListener('blur', back); });
  row.addEventListener('pointerleave', back); const reset = () => to(home, true); reset(); addEventListener('resize', reset); addEventListener('load', reset); document.fonts?.ready.then(reset); row.addEventListener('ed-items', reset);
});
window.EDBar = { hidden: () => [...hide], set: (k, show) => { hide = hide.filter(x => x !== k); if (!show) hide.push(k); keep(); apply(); $$('[data-ab-show]').forEach(c => { c.checked = !hide.includes(c.dataset.abShow); }); } };
})();

// Panels inside the web apps scroll with the browser's own scrolling: an eased wheel made them lag behind the mouse.

// Shelves that scroll sideways (Draft Fonts rows), the way a font service's shelves work: arrows at each end that
// page by a screenful, dragging with the mouse, and a sideways swipe on a trackpad. The ordinary wheel keeps
// scrolling the page, so the page never gets stuck on a shelf. Right-to-left pages mirror the arrows.
(() => {
const rails = [...document.querySelectorAll('.rail')]; if (!rails.length) return;
const RTL = document.documentElement.dir === 'rtl';
const chev = d => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const BACK = RTL ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6', FWD = RTL ? 'M15 6l-6 6 6 6' : 'M9 6l6 6-6 6';
const wire = rail => {
  if (rail._edw) return; rail._edw = 1;
  const wrap = document.createElement('div'); wrap.className = 'rail-wrap'; rail.parentNode.insertBefore(wrap, rail); wrap.appendChild(rail);
  const mk = (cls, d, lab) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rail-arrow ' + cls; b.setAttribute('aria-label', lab); b.innerHTML = chev(d); wrap.appendChild(b); return b; };
  const prev = mk('prev', BACK, RTL ? 'السابق' : 'Previous'), next = mk('next', FWD, RTL ? 'التالي' : 'Next');
  const sign = RTL ? -1 : 1; // scrollLeft runs negative in right-to-left pages
  const upd = () => { const x = Math.abs(rail.scrollLeft), max = rail.scrollWidth - rail.clientWidth - 2;
    prev.classList.toggle('off', x <= 2); next.classList.toggle('off', max <= 0 || x >= max); };
  const page = s => { const card = rail.firstElementChild, step = card ? card.getBoundingClientRect().width + 14 : 300;
    const n = Math.max(1, Math.floor((rail.clientWidth + 16) / step)); rail.scrollBy({ left: s * sign * n * step, behavior: 'smooth' }); };
  prev.addEventListener('click', () => page(-1)); next.addEventListener('click', () => page(1));
  rail.addEventListener('scroll', upd, { passive: true }); addEventListener('resize', upd); setTimeout(upd, 60); upd();
  // drag with the mouse (a click on a card or button still works: a drag only starts after 6 px)
  let down = null, moved = false;
  rail.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; down = { x: e.clientX, l: rail.scrollLeft }; moved = false; });
  addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - down.x;
    if (!moved && Math.abs(dx) < 6) return; if (!moved) { moved = true; rail.classList.add('dragging'); }
    rail.scrollLeft = down.l - dx; });
  addEventListener('pointerup', () => { if (!down) return; down = null; if (moved) { rail.classList.remove('dragging');
    rail.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); }, { capture: true, once: true }); } });
  rail.addEventListener('dragstart', e => e.preventDefault());
};
rails.forEach(wire);
new MutationObserver(() => document.querySelectorAll('.rail').forEach(wire)).observe(document.body, { childList: true, subtree: true });
})();

// Coming soon: a click on a tool that is not out yet says so, instead of doing nothing.
(() => {
const AR = document.documentElement.lang === 'ar';
let toast, tid;
const say = msg => { if (!toast) { toast = document.createElement('div'); toast.className = 'ed-toast'; toast.setAttribute('role', 'status'); document.body.appendChild(toast); }
  toast.textContent = msg; requestAnimationFrame(() => toast.classList.add('on')); clearTimeout(tid); tid = setTimeout(() => toast.classList.remove('on'), 2600); };
window.EDToast = say;
document.addEventListener('click', e => {
  const el = e.target.closest('.mw-card[aria-disabled=true],.pt[aria-disabled=true],.cr-card[aria-disabled=true],.edh-card[aria-disabled=true],.fl-si[aria-disabled=true],.pn-pop>span[aria-disabled=true]');
  if (!el) return;
  const name = (el.querySelector('.cr-t,.mw-t,.edh-ct,b,strong,h3') || el).textContent.trim().split('\n')[0].replace(/(Coming soon|Soon|قريبًا|قادم قريبًا)$/,'').trim();
  say(AR ? `${name}: قريبًا. هنبلّغك أول ما يبقى جاهز.` : `${name} is coming soon. We'll let you know when it's ready.`);
});
})();
