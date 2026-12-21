// Smooth scrolling and motion for effectdraft.com. Plain JavaScript, no libraries.
// The page keeps its native scroll position (so sticky sections and anchors still work);
// the mouse wheel only eases toward where it was going. Every element gets its own entrance as it scrolls in.
(() => {
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const touch = matchMedia('(pointer: coarse)').matches;
const root = document.documentElement, rtl = root.dir === 'rtl';
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ---------- smooth wheel ----------
const S = { cur: scrollY, to: scrollY, on: false, self: false, ease: .085 };
const maxY = () => root.scrollHeight - innerHeight;
const clamp = v => Math.max(0, Math.min(maxY(), v));
const canScroll = (el, dy) => {
  for (; el && el !== document.body && el !== root; el = el.parentElement) {
    const cs = getComputedStyle(el);
    if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) {
      if ((dy > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) || (dy < 0 && el.scrollTop > 0)) return true;
    }
    if (el.closest('.dlg')) return true;
  }
  return false;
};
const loop = () => {
  S.cur += (S.to - S.cur) * S.ease;
  if (Math.abs(S.to - S.cur) < .4) { S.cur = S.to; S.on = false; }
  S.self = true; window.scrollTo(0, S.cur);
  if (S.on) requestAnimationFrame(loop);
};
const go = y => { S.to = clamp(y); if (!S.on) { S.on = true; S.cur = scrollY; requestAnimationFrame(loop); } };
if (!still && !touch) {
  root.style.scrollBehavior = 'auto';
  addEventListener('wheel', e => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dy = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
    if (canScroll(e.target, dy)) return;
    e.preventDefault();
    go((S.on ? S.to : scrollY) + dy);
  }, { passive: false });
  // keyboard, scrollbar and find-in-page move the page directly: follow them
  addEventListener('scroll', () => { if (S.self) { S.self = false; return; } if (!S.on) S.cur = S.to = scrollY; }, { passive: true });
  // in-page links glide instead of jumping
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    if (document.body.dataset.router) return; // the fonts page routes on the hash itself
    const id = a.getAttribute('href').slice(1); const el = id ? document.getElementById(id) : null;
    if (!el && id) return;
    e.preventDefault();
    S.ease = .06; go(el ? el.getBoundingClientRect().top + scrollY - 64 : 0);
    setTimeout(() => S.ease = .085, 1600);
    history.replaceState(null, '', id ? '#' + id : location.pathname);
  });
}
window.edSmooth = { to: go };
if (still) return;

// ---------- motion as things scroll into view ----------
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); } }), { threshold: 0, rootMargin: '0px 0px -6% 0px' });
// Downloads/Account only: hero and cards keep their CSS-armed entrance
// (released by .ready, never restarted); the text inside a card joins the
// same motion as Plans once the data is in. Nothing else changes.
const acctPending = el => { const a = el.closest('.acct'); return !!a && (!a.classList.contains('ready') || el.classList.contains('ac-card') || !el.closest('.ac-card')); };
const mark = (el, cls, d) => { if (el.dataset.fx || el.closest('.hero') || acctPending(el)) return; /* the opening stays exactly as it was */ el.dataset.fx = 1; el.classList.remove('reveal'); el.classList.add(cls); if (d != null) el.style.setProperty('--d', d + 'ms'); seen.observe(el); };
const group = (sel, cls, step = 70) => {
  const byParent = new Map();
  $$(sel).forEach(el => { const k = el.parentElement; byParent.set(k, (byParent.get(k) || 0) + 1); mark(el, cls, ((byParent.get(k) - 1) % 8) * step); });
};
const apply = () => {
  // headings: section titles are uncovered line by line by a sky-blue band; page titles open out of an oval.
  // Lines are found by laying the words out once; after the motion the heading goes back to plain text,
  // so it reflows normally on any screen.
  const esc = w => w.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const wordsOf = h => {
    const words = [];
    // in Arabic, keep runs of Latin words (product names) in one piece so their order stays right
    h.textContent.trim().split(/\s+/).forEach(w => { const lat = /[A-Za-z0-9]/.test(w), prev = words[words.length - 1]; if (rtl && lat && prev && /[A-Za-z0-9.،,]$/.test(prev)) words[words.length - 1] += ' ' + w; else words.push(w); });
    return words;
  };
  const linesOf = h => {
    const words = wordsOf(h);
    h.innerHTML = words.map(w => `<span class="mw">${esc(w)}</span>`).join(' ');
    const lines = [];
    let top = null;
    h.querySelectorAll('.mw').forEach(sp => { const t = Math.round(sp.offsetTop); if (t !== top) { lines.push([]); top = t; } lines[lines.length - 1].push(sp.textContent); });
    return lines.map(l => l.join(' '));
  };
  const textMotion = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; textMotion.unobserve(e.target);
    const h = e.target, plain = h.dataset.plain, kind = h.dataset.motion;
    const lines = linesOf(h);
    if (kind === 'sweep') h.innerHTML = lines.map((l, i) => `<span class="sl" style="--d:${i * 150}ms">${esc(l)}<i class="bar" aria-hidden="true"></i></span>`).join('');
    else h.innerHTML = lines.map((l, i) => `<span class="ol" style="--d:${i * 150}ms"><span>${esc(l)}</span></span>`).join('');
    h.classList.remove('wait');
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add('go')));
    setTimeout(() => { h.textContent = plain; h.classList.remove('go'); }, lines.length * 150 + 1700);
  }), { threshold: 0, rootMargin: '0px 0px -8% 0px' });
  const ready = document.fonts ? document.fonts.ready : Promise.resolve();
  $$('main h2, .phero h1, .fx-hero h1, .fam-head h1').forEach(h => {
    if (h.closest('.hero, .dlg, dialog, .esw') || acctPending(h)) return; // the web Suite keeps the app's still headings
    if (h.dataset.fx || h.children.length) return; h.dataset.fx = 1;
    h.classList.remove('reveal');
    h.dataset.plain = h.textContent.trim();
    h.dataset.motion = h.tagName === 'H2' ? 'sweep' : 'oval';
    h.classList.add('tm', 'wait');
    if (getComputedStyle(h).textAlign === 'center') h.classList.add('mid');
    ready.then(() => textMotion.observe(h));
  });
  // small labels draw a line, then the text arrives
  $$('.kicker').forEach(k => { if (!acctPending(k)) { k.classList.add('fx-kick'); mark(k, 'fx'); } });
  // paragraphs come up out of a soft blur
  $$('.lead, .tagline, .crumbs, .note, .strip > p, .foot .base, .shelf-head, .res, .ac-note').forEach(el => mark(el, 'fx', 120));
  // buttons and links settle in one after another
  group('.row > .btn, .row > a, .more, .filters button, .gnav button, .sugg .pill, .wl form, .ac-dl > .btn, .ac-card .btn', 'fx-btn', 60);
  // cards with a rule on top: the rule draws across, then the content rises
  group('.cards3 > div, .cards4 > div, .feat > div, .facts > div, .steps3 > div', 'fx-rule', 90);
  // cards rise and scale in
  group('.plans .plan, .plan, .pipe > div, .layers > div, .box, .pack, .found a, .fcard, .proj, .lang-card, .lic > div, .langs > a, .foot .cols > div', 'fx-card', 70);
  // rows of tables slide in from the reading side
  group('.compare tr, .req tr, .styles .style, .rows .row, .fam .row, .ac-row', 'fx-row', 45);
  // icons pop
  $$('.ahero .tile, .suite .mark, .phero .mark').forEach(el => mark(el, 'fx-pop'));
  // screenshots open from a slit and settle
  $$('.engine .shot, .splash > img, .stage, .shot, .big-icon, .gallery > figure, .gallery > div, .spec, .map, .wl, .prompt, .gens').forEach(el => { if (!el.closest('.gallery') || el.parentElement.classList.contains('gallery')) { if (!el.dataset.fx) { el.dataset.fx = 1; el.classList.remove('reveal'); el.classList.add('wipe'); seen.observe(el); } } });
  // everything else marked reveal
  $$('.reveal').forEach(el => seen.observe(el));
  $$('.apps .app').forEach((el, i) => { el.style.setProperty('--d', `${(i % 8) * 60}ms`); seen.observe(el); });
  $$('.marq').forEach((el, i) => { if (el.dataset.fx) return; el.dataset.fx = 1; el.classList.add('fx-chips'); el.querySelectorAll('.chip-app').forEach((c, j) => c.style.setProperty('--d', `${i * 140 + (j % 10) * 75}ms`)); seen.observe(el); });
};
apply();
// Downloads/Account: run the card-text entrances the moment the data lands
const acctEl = document.querySelector('.acct');
if (acctEl && !acctEl.classList.contains('ready')) new MutationObserver((_, o) => { if (acctEl.classList.contains('ready')) { o.disconnect(); apply(); } }).observe(acctEl, { attributes: true, attributeFilter: ['class'] });
let queued = false;
new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; apply(); }); } }).observe(document.body, { childList: true, subtree: true });

// gentle parallax on anything marked data-speed
const par = $$('[data-speed]');
const drift = () => { for (const el of par) { const r = el.getBoundingClientRect(), mid = r.top + r.height / 2 - innerHeight / 2; el.style.translate = `0 ${(-mid * +el.dataset.speed).toFixed(1)}px`; } };
if (par.length) { addEventListener('scroll', () => requestAnimationFrame(drift), { passive: true }); drift(); }

// on the site's own pages (not an app's or Suite's), the sections take turns through the apps' colours,
// spread evenly around the palette, so their motions are not all one colour
if (!document.documentElement.style.getPropertyValue('--acc')) {
  const pal = (window.ED_APPS || []).map(a => a.c);
  if (pal.length) $$('main > section').forEach((sec, i) => sec.style.setProperty('--mc', pal[(i * 7) % pal.length]));
}

// screenshots lean toward the pointer like a 2.5D picture: the whole page's pointer, eased, at most ~4°.
// On a phone they lean with the scroll instead, flattening as they reach the middle of the screen.
const shots = $$('.shot');
if (shots.length && !still) {
  let mx = 0, my = 0, ex = 0, ey = 0, raf = 0;
  const lean = () => {
    raf = 0;
    ex += (mx - ex) * .08; ey += (my - ey) * .08;
    for (const s of shots) {
      const r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
      const k = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight));
      s.style.setProperty('--ry', (touch ? 0 : ex * 4.3).toFixed(2) + 'deg');
      s.style.setProperty('--rx', (touch ? k * 7 : -ey * 4.3 * (1 - Math.abs(k))).toFixed(2) + 'deg');
    }
    if (!touch && (Math.abs(mx - ex) > .002 || Math.abs(my - ey) > .002)) raf = requestAnimationFrame(lean);
  };
  shots.forEach(s => s.classList.add('lean'));
  if (touch) addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(lean); }, { passive: true });
  else addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; if (!raf) raf = requestAnimationFrame(lean); }, { passive: true });
  lean();
}

// app icons in cards and in the moving rows: the tile leans toward the pointer and its symbol floats above it
if (!still) {
  const reset = h => { const t = h.querySelector('.tile'); h.classList.remove('lean-on'); if (t) ['--trx', '--try', '--tl', '--gx', '--gy'].forEach(v => t.style.removeProperty(v)); };
  document.addEventListener('pointermove', e => {
    const h = e.target.closest?.('.app, .chip-app'); if (!h) return; const t = h.querySelector('.tile'); if (!t) return;
    const r = t.getBoundingClientRect(), hr = h.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (hr.width / 2))), y = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (hr.height / 2)));
    h.classList.add('lean-on');
    t.style.setProperty('--try', (x * 16).toFixed(2) + 'deg'); t.style.setProperty('--trx', (-y * 16).toFixed(2) + 'deg'); t.style.setProperty('--tl', '-3px');
    t.style.setProperty('--gx', (x * 70).toFixed(1) + 'px'); t.style.setProperty('--gy', (y * 70).toFixed(1) + 'px');
  }, { passive: true });
  document.addEventListener('pointerout', e => { const h = e.target.closest?.('.app, .chip-app'); if (h && !h.contains(e.relatedTarget)) reset(h); });
}

// app cards: lit in their own colour where the pointer is, and tilted toward it
document.addEventListener('pointermove', e => {
  const c = e.target.closest?.('.app'); if (!c) return;
  const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
  c.classList.add('tilt');
  c.style.transform = `perspective(900px) rotateX(${((.5 - y) * 7).toFixed(2)}deg) rotateY(${((x - .5) * 9).toFixed(2)}deg) translateY(-4px)`;
}, { passive: true });
document.addEventListener('pointerout', e => { const c = e.target.closest?.('.app'); if (c && !c.contains(e.relatedTarget)) { c.style.transform = ''; c.classList.remove('tilt'); } });
})();
