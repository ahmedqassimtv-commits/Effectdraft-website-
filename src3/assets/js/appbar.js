// EffectDraft app bar. The nine dots fold the strip away and bring it back: folded, they wait at the start of the page's own
// header. The three dots open more web services and Customize, which edits the strip where it stands: take an app off, put it
// back, drag it into order. All of it is kept in cookies on .effectdraft.com, so the strip is the same on every address.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.hasAttribute('data-less-motion');
const cookie = (k, v) => { if (v === undefined) { const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; } document.cookie = `${k}=${encodeURIComponent(v)}; Path=/; Domain=.effectdraft.com; Max-Age=31536000; SameSite=Lax; Secure`; };
const bar = $('.ab'), more = $('[data-ab-more]'), pop = $('[data-ab-more-pop]');
if (!bar) return;
const menu = open => { window.EDAnimHide(pop, !open); more.setAttribute('aria-expanded', String(open)); if (!open) return;
  const n = bar.getBoundingClientRect(), r = more.getBoundingClientRect(), w = pop.offsetWidth || 220; pop.style.left = Math.max(8, Math.min(r.left - n.left + r.width / 2 - 40, n.width - w - 8)) + 'px'; };
more.addEventListener('click', e => { e.stopPropagation(); menu(pop.hidden); }); pop.addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', () => { if (!pop.hidden) menu(false); });

// ---------- fold ----------
const dots = $('[data-ab-fold]', bar), head = $('.eds-top,.pd-top,.ft-top,.acx-top') || $('.nav .wrap'), again = dots.cloneNode(true), html = document.documentElement;
again.classList.add('ab-back'); again.setAttribute('aria-expanded', 'false'); again.setAttribute('aria-label', T('Show the app strip', 'اظهر شريط البرامج')); again.title = again.getAttribute('aria-label'); head?.prepend(again);
const folded = () => html.classList.contains('ab-off');
const EASE = 'cubic-bezier(.32,.72,0,1)', TIME = 420; let moving = null;
/** The nine dots travel from `from` to `to` (rectangles in the window): they turn over and dip a little before they settle. */
const fly = (from, to, was, now) => { const g = dots.cloneNode(true); g.removeAttribute('data-ab-fold'); g.className = 'ab-grid ab-fly'; g.setAttribute('aria-hidden', 'true'); g.tabIndex = -1;
  g.style.cssText = `left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px`; document.body.append(g); const dx = from.left - to.left, dy = from.top - to.top, dip = 12;
  g.animate([{ translate: `${dx}px ${dy}px`, color: was, easing: 'cubic-bezier(.4,0,.6,1)' }, { translate: `${dx * .4}px ${dy * .4 + dip}px`, color: now, offset: .45, easing: 'cubic-bezier(.3,.6,.2,1)' }, { translate: '0 0', color: now }], { duration: TIME, fill: 'both' });
  g.firstElementChild.animate([{ rotate: '0deg' }, { rotate: '90deg' }], { duration: TIME, easing: EASE, fill: 'both' }); return g; };
const fold = on => { moving?.(); html.style.overflowAnchor = 'none'; setTimeout(() => { html.style.overflowAnchor = ''; }, 900); const h = bar.offsetHeight || 56, b = on ? again : dots, seen = head && calm() === false; if (pop && !pop.hidden) menu(false);
  if (calm()) { html.classList.toggle('ab-off', on); b.focus({ preventScroll: true }); }
  else { // the strip slides up under the edge of the window, and the page rises with it as one piece
    const parts = seen ? [...head.children].filter(x => x !== again) : [], left = x => x.getBoundingClientRect().left, before = parts.map(left), from = (on ? dots : again).getBoundingClientRect(), was = getComputedStyle(on ? dots : again).color;
    if (on) html.classList.add('ab-fold'); else html.classList.remove('ab-off');
    const up = [{ translate: '0 0' }, { translate: `0 -${h}px` }], o = { duration: TIME, easing: EASE, fill: 'both' }, rest = [...bar.parentElement.children].filter(x => x !== bar && !x.matches('script,dialog,.op,.toast,.ed-toast,.goo,.ab-fly') && x.getClientRects().length);
    const end = Math.max(0, html.scrollHeight - innerHeight - h), less = on ? h - Math.max(0, scrollY - end) : h, part = [up[0], { translate: `0 -${less}px` }]; // at the foot of a page it can only rise by what is left of it
    // what stands in the header makes room for the dots, or closes up after them
    const runs = parts.flatMap((x, i) => { const d = before[i] - left(x); return Math.abs(d) > .5 && x.getClientRects().length ? [x.animate([{ translate: `${d}px 0` }, { translate: '0 0' }], o)] : []; });
    const at = b.getBoundingClientRect(), to = { left: at.left, top: at.top - (on ? h : 0), width: at.width, height: at.height }, now = getComputedStyle(b).color; html.classList.add('ab-fold'); const ghost = at.width ? fly(from, to, was, now) : null;
    if (!on) { html.classList.add('ab-opening'); [...$$('.ab-i', bar)].filter(x => !x.hidden).forEach((x, i) => x.animate([{ opacity: 0, translate: '0 -16px' }, {}], { duration: 420, delay: 90 + i * 34, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' })); }
    const main = [bar, ...rest].map(x => { const k = x === bar || x.contains(head) ? up : part; return x.animate(on ? k : [...k].reverse(), o); }); runs.push(...main); // the strip leaves the layout in the same frame the motion ends, so nothing jumps
    const mine = moving = () => { moving = null; if (on) html.classList.add('ab-off'); html.classList.remove('ab-fold', 'ab-opening'); runs.forEach(a => a.cancel()); ghost?.remove(); b.focus({ preventScroll: true }); }; main[0].finished.then(() => { if (moving === mine) mine(); }, () => {}); }
  cookie('ed_bar', on ? 'off' : 'on'); window.EDSound?.(on ? 'back' : 'open'); };
dots.addEventListener('click', () => fold(true)); again.addEventListener('click', () => fold(false));

// ---------- the apps in the strip: which, and in what order ----------
const items = $('.ab-items', bar), apps = () => $$('[data-ab-app]', items); let hide = (cookie('ed_bar_hide') || (() => { try { return JSON.parse(localStorage.getItem('ed-bar-hide') || '[]').join(','); } catch { return ''; } })()).split(',').filter(Boolean);
const told = () => items.dispatchEvent(new Event('ed-items'));
const keep = () => { cookie('ed_bar_hide', hide.join(',')); cookie('ed_bar_order', apps().map(a => a.dataset.abApp).join(',')); try { localStorage.setItem('ed-bar-hide', JSON.stringify(hide)); } catch { /* the cookie holds it */ } };
const apply = () => { apps().forEach(a => { const off = hide.includes(a.dataset.abApp); a.classList.toggle('off', off); a.hidden = off && !bar.classList.contains('editing') && !a.classList.contains('on'); }); told(); };
const order = cookie('ed_bar_order').split(',').filter(Boolean); if (order.length) [...apps()].sort((a, b) => { const x = order.indexOf(a.dataset.abApp), y = order.indexOf(b.dataset.abApp); return (x < 0 ? 99 : x) - (y < 0 ? 99 : y); }).forEach(a => items.insertBefore(a, more));
apply();
const done = $('[data-ab-done]', bar), note = document.createElement('span'); note.className = 'sr'; note.setAttribute('role', 'status'); bar.append(note);
const slide = (list, change) => { const was = new Map(list.map(a => [a, a.offsetLeft])); change(); if (!calm()) list.forEach(a => { const d = was.get(a) - a.offsetLeft; if (d && !a.classList.contains('held')) a.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.32,.72,0,1)' }); }); };
const edit = on => { bar.classList.toggle('editing', on); done.hidden = !on; menu(false); apply();
  apps().forEach((a, i) => { a.querySelector('.ab-m')?.remove(); a.draggable = false; if (!on) { a.style.removeProperty('--i'); return; } a.style.setProperty('--i', i); if (a.dataset.abApp === 'home') return;
    const m = document.createElement('button'); m.type = 'button'; m.className = 'ab-m'; const say = () => { const off = hide.includes(a.dataset.abApp); m.setAttribute('aria-label', (off ? T('Put back ', 'رجّع ') : T('Take off ', 'شيل ')) + a.textContent.trim()); }; say();
    m.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const k = a.dataset.abApp, off = hide.includes(k); hide = off ? hide.filter(x => x !== k) : [...hide, k]; apply(); say(); keep(); window.EDSound?.(off ? 'on' : 'off'); }); a.append(m); });
  if (on) apps()[1]?.focus(); else { keep(); more.focus(); } window.EDSound?.(on ? 'open' : 'done'); };
$('[data-ab-customize]')?.addEventListener('click', () => edit(true)); done?.addEventListener('click', () => edit(false));
let held = null;
items.addEventListener('click', e => { if (bar.classList.contains('editing') && !e.target.closest('.ab-m')) e.preventDefault(); }, true);
items.addEventListener('pointerdown', e => { const a = e.target.closest('[data-ab-app]'); if (!a || !bar.classList.contains('editing') || e.target.closest('.ab-m') || a.dataset.abApp === 'home' || e.button) return; e.preventDefault(); a.focus({ preventScroll: true }); held = { a, x: e.clientX, at: a.offsetLeft }; a.classList.add('held'); a.setPointerCapture(e.pointerId); });
items.addEventListener('pointermove', e => { if (!held) return; const { a } = held, x = held.at + e.clientX - held.x, mid = x + a.offsetWidth / 2, others = apps().filter(o => o !== a && o.dataset.abApp !== 'home');
  const over = others.find(o => mid > o.offsetLeft && mid < o.offsetLeft + o.offsetWidth); if (over) slide(others, () => { if (over.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) over.before(a); else over.after(a); }); a.style.transform = `translateX(${x - a.offsetLeft}px) scale(1.06)`; });
const drop = () => { if (!held) return; const { a } = held; held = null; a.classList.remove('held'); a.style.transform = ''; keep(); told(); }; items.addEventListener('pointerup', drop); items.addEventListener('pointercancel', drop);
items.addEventListener('keydown', e => { const a = e.target.closest('[data-ab-app]'); if (!a || !bar.classList.contains('editing') || !/^Arrow(Left|Right)$/.test(e.key) || a.dataset.abApp === 'home') return; e.preventDefault(); const list = apps(), i = list.indexOf(a), to = list[i + ((e.key === 'ArrowRight') !== AR ? 1 : -1)]; if (!to || to.dataset.abApp === 'home') return;
  slide(list, () => { if (list.indexOf(to) > i) to.after(a); else to.before(a); }); a.focus(); keep(); note.textContent = T(`${a.querySelector('span').textContent}, place ${apps().indexOf(a) + 1}`, `${a.querySelector('span').textContent}، مكان ${apps().indexOf(a) + 1}`); });
document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!pop.hidden) menu(false); else if (bar.classList.contains('editing')) edit(false); });
// the line under the open app glides to whichever app the pointer or the keyboard is on, and home again
$$('.ab-items').forEach(row => {
  const line = document.createElement('i'), items = $$('.ab-i:not(.more)', row), home = $('.ab-i.on', row); line.className = 'ab-line'; row.append(line); row.classList.add('lined');
  const to = (a, instant) => { if (instant) line.style.transition = 'none'; if (!a || a.hidden) line.style.opacity = 0; else { const w = Math.round(a.querySelector('span').offsetWidth); line.style.transform = `translateX(${a.offsetLeft + Math.round((a.offsetWidth - w) / 2)}px) scaleX(${w})`; line.style.opacity = 1; } if (instant) { void line.offsetWidth; line.style.transition = ''; } };
  let away = 0; const back = () => { clearTimeout(away); away = setTimeout(() => to(home), 90); };
  items.forEach(a => { a.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(away); to(a, line.style.opacity !== '1'); }); a.addEventListener('focus', () => { if (a.matches(':focus-visible')) to(a); }); a.addEventListener('blur', back); });
  row.addEventListener('pointerleave', back); const reset = () => to(home, true); reset(); addEventListener('resize', reset); addEventListener('load', reset); document.fonts?.ready.then(reset); row.addEventListener('ed-items', reset);
});
window.EDBar = { hidden: () => [...hide], set: (k, show) => { hide = hide.filter(x => x !== k); if (!show) hide.push(k); keep(); apply(); } };
})();

// Panels of the web apps glide: a mouse wheel moves in steps, so its steps are joined into one motion that follows the hand
// and settles. It is worked out from time, not frames, so it is the same on a 60 and a 240 Hz screen. A trackpad or a finger
// is already smooth and is left alone. Beside it, the place on the page: a small bar with the apps' colours flowing through it.
(() => {
const html = document.documentElement, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || html.hasAttribute('data-less-motion');
const box = el => { for (; el && el !== document.body && el !== html; el = el.parentElement) { if (el.matches('textarea,select,input,.qe-stage,[contenteditable]')) return null; if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) return el; } return null; };
const runs = new WeakMap();
if (document.querySelector('.edh')) addEventListener('wheel', e => {
  if (e.ctrlKey || e.shiftKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || calm() || matchMedia('(pointer: coarse)').matches) return;
  if (!e.deltaMode && (Math.abs(e.deltaY) < 40 || e.deltaY % 1)) return; // a trackpad
  let el = box(e.target); const dy = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? innerHeight * .9 : 1);
  while (el) { const r = runs.get(el), at = r?.on ? r.to : el.scrollTop, max = el.scrollHeight - el.clientHeight; if (dy > 0 ? at < max - 1 : at > 1) break; if (getComputedStyle(el).overscrollBehaviorY === 'contain') { e.preventDefault(); return; } el = box(el.parentElement); }
  if (!el) return; e.preventDefault();
  let r = runs.get(el); if (!r) runs.set(el, r = { on: false, cur: 0, to: 0, t: 0 }); if (!r.on) r.cur = r.to = el.scrollTop;
  r.to = Math.max(0, Math.min(el.scrollHeight - el.clientHeight, r.to + dy)); if (r.on) return; r.on = true; r.t = performance.now(); el.style.scrollSnapType = 'none';
  const step = now => { if (!r.on) return; const dt = Math.min(.05, (now - r.t) / 1000); r.t = now; r.cur += (r.to - r.cur) * (1 - Math.exp(-dt * 9)); if (Math.abs(r.to - r.cur) < .5) { r.cur = r.to; r.on = false; el.style.scrollSnapType = ''; } el.scrollTop = r.cur; if (r.on) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}, { passive: false });
const stop = el => { const r = runs.get(el); if (r) r.on = false; };
addEventListener('pointerdown', e => { let el = box(e.target); while (el) { stop(el); el = box(el.parentElement); } }, true); addEventListener('keydown', e => { if (/^(Page|Home|End|Arrow| )/.test(e.key)) { const el = box(document.activeElement); if (el) stop(el); } }, true);

if (matchMedia('(pointer: coarse)').matches) return;
const bar = document.createElement('div'), thumb = document.createElement('i'); bar.className = 'sbar'; bar.setAttribute('aria-hidden', 'true'); thumb.innerHTML = '<b></b><b></b>'; bar.append(thumb); document.body.append(bar);
let on = null, gone = 0, grab = null, H = 0, h = 0, last = 0, lastAt = 0;
const size = el => el === html ? { top: document.querySelector('.ab')?.getBoundingClientRect().bottom || 0, h: innerHeight - Math.max(0, document.querySelector('.ab')?.getBoundingClientRect().bottom || 0), x: html.dir === 'rtl' ? 0 : innerWidth } : (r => ({ top: r.top, h: r.height, x: getComputedStyle(el).direction === 'rtl' ? r.left : r.right }))(el.getBoundingClientRect());
const rest = () => { clearTimeout(gone); gone = setTimeout(() => { if (!grab && !bar.matches(':hover')) bar.classList.remove('on'); }, 1100); };
const show = el => { const view = el === html ? innerHeight : el.clientHeight, max = el.scrollHeight - view; if (max < 8 || view < 170) return;
  if (el !== on || !bar.classList.contains('on')) { const r = size(el); on = el; H = r.h - 12; bar.style.cssText = `top:${r.top + 6}px;height:${H}px;left:${r.x}px`; bar.classList.toggle('start', getComputedStyle(el).direction === 'rtl'); h = Math.max(44, Math.min(H * .6, H * view / el.scrollHeight)); thumb.style.height = h + 'px'; bar.classList.add('on'); if (el.closest?.('dialog[open]')) el.closest('dialog').append(bar); else if (bar.parentElement !== document.body) document.body.append(bar); }
  const now = performance.now(), v = Math.min(1, Math.abs(el.scrollTop - lastAt) / Math.max(8, now - last) / 5); if (Math.abs(el.scrollTop - lastAt) > 1) bar.classList.toggle('up', el.scrollTop < lastAt); last = now; lastAt = el.scrollTop;
  thumb.style.transform = `translateY(${(el.scrollTop / max * (H - h)).toFixed(1)}px) scale(${(1 - v * .25).toFixed(3)},${(1 + v * .12).toFixed(3)})`; rest(); };
addEventListener('scroll', e => { const el = e.target === document ? html : e.target; if (el.matches?.('textarea,.ab-items')) return; if (el === html && !document.querySelector('.ab')) return; show(el); }, { capture: true, passive: true });
bar.addEventListener('pointerleave', rest);
thumb.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!on) return; stop(on); grab = { y: e.clientY, at: on.scrollTop }; thumb.setPointerCapture(e.pointerId); bar.classList.add('grab'); });
thumb.addEventListener('pointermove', e => { if (!grab) return; const view = on === html ? innerHeight : on.clientHeight; on.scrollTo({ top: grab.at + (e.clientY - grab.y) / (H - h) * (on.scrollHeight - view), behavior: 'instant' }); });
const free = () => { grab = null; bar.classList.remove('grab'); rest(); }; thumb.addEventListener('pointerup', free); thumb.addEventListener('pointercancel', free);
})();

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
