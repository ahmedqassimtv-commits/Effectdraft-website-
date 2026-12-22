// effectdraft.com — the home page: the hero, the flagship steps, EffectDraft Suite window, Draft AI and the fonts specimen.
(() => {
'use strict';
const { $, $$, still } = window.ED || { $: (s, r = document) => r.querySelector(s), $$: (s, r = document) => [...r.querySelectorAll(s)], still: matchMedia('(prefers-reduced-motion: reduce)').matches };
const APPS = window.ED_APPS || [];
const tile = (a, s) => `<svg class="tile" width="${s}" height="${s}" viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" rx="228" fill="${a.c}"/><rect width="1024" height="1024" rx="228" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="8"/><path d="${a.d}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></svg>`;

// A phone's address bar comes and goes while the page is scrolled, and each time it is a resize: only a new width counts.
let wide = innerWidth, tall = innerHeight;
const onResize = fn => addEventListener('resize', () => { if (innerWidth === wide && Math.abs(innerHeight - tall) < 160) return; fn(); });

// hero: the wall of app icons is seen through the EffectDraft mark, which opens up as you scroll.
// The mark is the original opening logo, larger and wider; it is a vector clip-path (crisp at any
// size, no raster mask to pixelate) and the scroll progress is eased frame by frame toward its
// target, so the zoom never jumps or lags behind in steps.
let heroP = 0, puzzle = null; const view = { q: 0, box: [0, 0, 0, 0] }; // what of the wall is seen now
const hero = $('#top'), photo = $('#heroPhoto'), pin = $('#heroPin');
const wall = $('#wall'), copyEl = $('.hero-copy', pin), endEl = $('.hero-end', pin), shadeEl = $('.hero-shade', pin);
// the mark keeps its original size where there is room; between the header and the headline it never touches either
let markSize = 320, markY = innerHeight * .36;
const placeMark = () => { const head = $('#nav')?.offsetHeight || 64, text = copyEl ? copyEl.offsetTop : innerHeight * .7, air = innerHeight < 720 ? 20 : 32, room = text - head - air * 2;
  markSize = Math.max(120, Math.min(innerWidth * (innerWidth < 760 ? .58 : .34), 320, room)); markY = Math.max(head + air + markSize / 2, Math.min(innerHeight * .36, text - air - markSize / 2)); };
placeMark();
const startSize = () => markSize;
let heroSpan = 1, heroTop = 0, targetP = 0, curP = 0, heroRaf = 0, lastT = 0;
const measureHero = () => { heroTop = hero.offsetTop; heroSpan = Math.max(1, hero.offsetHeight - innerHeight); };
const renderHero = p => {
  const start = startSize();
  const size = start * (1 + (Math.max(0, p - .03) ** 2.4) * 48);
  // zoom about a point on the E's middle arm (70% across, 50% down), so the cuts slide off the screen
  const cx = innerWidth / 2 + .2 * start, cy = markY;
  photo.classList.toggle('open', size > Math.max(cy / .117, (innerHeight - cy) / .19, (innerWidth - cx) / .3, cx / .7));
  // the values go straight to the things that use them
  const x = cx - .7 * size, y = cy - .5 * size, X = k => (x + size * k).toFixed(1) + 'px', Y = k => (y + size * k).toFixed(1) + 'px';
  photo.style.clipPath = photo.classList.contains('open') ? 'none' : `polygon(${[[0, 0], [1, 0], [1, .2333], [.4, .3833], [1, .3833], [1, .6167], [.4, .7667], [1, .7667], [1, 1], [0, 1]].map(([i, j]) => X(i) + ' ' + Y(j)).join(',')})`;
  const q = Math.min(1, p / .6), show = (el, o) => { if (el) el.style.opacity = Math.min(1, Math.max(0, o)).toFixed(3); };
  view.box = photo.classList.contains('open') ? [0, 0, innerWidth, innerHeight] : [x, y, x + size, y + size]; view.q = q; wall.style.opacity = Math.max(.28, Math.min(1, 1 - (p - .62) * 2.6)).toFixed(3);
  show(copyEl, 1 - p * 11); if (copyEl) { copyEl.style.visibility = p > .095 ? 'hidden' : ''; copyEl.style.transform = `translateY(${(p * 120).toFixed(1)}px)`; } // the words are gone before the mark reaches them show(endEl, (p - .78) * 5); show(shadeEl, (p - .7) * 4);
  heroP = p; if (puzzle) { puzzle.tick(); puzzle.draw(); }
};
const heroLoop = t => {
  const dt = Math.min(.05, (t - (lastT || t)) / 1000); lastT = t;
  curP += (targetP - curP) * (1 - Math.exp(-dt * 11));
  if (Math.abs(targetP - curP) < .0004) { curP = targetP; heroRaf = 0; lastT = 0; renderHero(curP); return; }
  renderHero(curP);
  heroRaf = requestAnimationFrame(heroLoop);
};
const queueHero = () => {
  targetP = Math.min(1, Math.max(0, (scrollY - heroTop) / heroSpan));
  if (still) { curP = targetP; renderHero(curP); return; }
  if (!heroRaf) { lastT = 0; heroRaf = requestAnimationFrame(heroLoop); }
};
measureHero();
if (!still) { addEventListener('scroll', queueHero, { passive: true }); onResize(() => { placeMark(); measureHero(); queueHero(); }); }
queueHero(); curP = targetP; renderHero(curP);
document.fonts?.ready.then(() => { const was = markSize; placeMark(); renderHero(curP); if (Math.abs(was - markSize) > 1) puzzle.size(); });
// the shine sweep only runs while the hero is on screen
new IntersectionObserver(es => photo.classList.toggle('off', !es[0].isIntersecting)).observe(hero);
// The wall is drawn, not built: each icon is filled as a shape straight onto the screen's own pixels, already turned and
// moved, so its edges are exact on any screen from 720p to 8K. Hundreds of pictures turned by the graphics card came out soft.
// Only the icons that show through the mark are drawn. Each column drifts in its own lane, looping round, a little faster once
// the page moves. The approved look: four columns across the mark, the outer two cut straight by its edges.
puzzle = (() => {
  const c = wall.getContext('2d'), N = APPS.length, glyph = APPS.map(a => new Path2D(a.d)), body = new Path2D(); body.roundRect(0, 0, 1024, 1024, 228);
  let W = 0, H = 0, D = 1, P = 1, gap = 0, T = 1, left = 0, top = 0, raf = 0, last = 0, want = false, d = [], v = [], sprites = null;
  const mod = (a, b) => ((a % b) + b) % b, speed = i => (mod(i, 2) ? 1 : -1) * (11 + (mod(i * 7, 5)) * 2.2); // px a second
  const paint = (g, i) => { g.fillStyle = APPS[i].c; g.fill(body); g.strokeStyle = '#ffffff1f'; g.lineWidth = 8; g.stroke(body); g.save(); g.translate(256, 256); g.scale(2.1333, 2.1333); g.fillStyle = '#101114'; g.fill(glyph[i], 'evenodd'); g.restore(); };
  const size = () => { W = innerWidth; H = pin.offsetHeight || innerHeight; D = Math.min(devicePixelRatio || 1, 3); wall.width = Math.round(W * D); wall.height = Math.round(H * D); P = startSize() / 3.5; gap = Math.min(W, H) * .012; T = P - gap; left = W / 2; top = -H * .2;
    // a dense screen hides the difference: there each icon is one ready picture, which is lighter on a phone's battery
    sprites = D < 2 ? null : APPS.map((_, i) => { const s = document.createElement('canvas'), n = Math.ceil(T * D * 1.08); s.width = s.height = n; const g = s.getContext('2d'); g.scale(n / 1024, n / 1024); paint(g, i); return s; }); draw(); };
  const draw = () => { if (!W) return; const q = view.q, k = 1 + q * .0769, a = (1 - q) * -4 * Math.PI / 180, [x0, y0, x1, y1] = [Math.max(0, view.box[0]), Math.max(0, view.box[1]), Math.min(W, view.box[2]), Math.min(H, view.box[3])];
    c.setTransform(D, 0, 0, D, 0, 0); c.fillStyle = '#0b0b0d'; c.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4); if (x1 <= x0 || y1 <= y0) return;
    const cos = Math.cos(a), sin = Math.sin(a), back = (x, y) => { x = (x - W / 2) / k; y = (y - H / 2) / k; return [x * cos + y * sin, -x * sin + y * cos]; }, pts = [back(x0, y0), back(x1, y0), back(x0, y1), back(x1, y1)];
    const u0 = Math.min(...pts.map(p => p[0])), u1 = Math.max(...pts.map(p => p[0])), v0 = Math.min(...pts.map(p => p[1])), v1 = Math.max(...pts.map(p => p[1]));
    c.save(); c.translate(W / 2, H / 2); c.rotate(a); c.scale(k, k); const s = T / 1024;
    for (let col = Math.floor((u0 - gap / 2) / P); col * P + gap / 2 < u1; col++) { const off = d[mod(col, 64)] || 0, y = top - H / 2 + gap + off;
      for (let r = Math.floor((v0 - y) / P); y + r * P < v1; r++) { const i = mod((col + 64) * 7 + r * 3, N), X = col * P + gap / 2, Y = y + r * P;
        if (sprites) c.drawImage(sprites[i], X, Y, T, T); else { c.save(); c.translate(X, Y); c.scale(s, s); paint(c, i); c.restore(); } } }
    c.restore(); };
  const frame = t => { const dt = Math.min(.05, (t - (last || t)) / 1000); last = t; for (let i = 0; i < 64; i++) { v[i] = (v[i] || 0) + (speed(i) * (.3 + .7 * Math.min(1, heroP / .2)) - (v[i] || 0)) * Math.min(1, dt * 1.5); d[i] = (d[i] || 0) + v[i] * dt; } draw(); raf = requestAnimationFrame(frame); };
  size(); onResize(size);
  return { draw: () => { if (!raf) draw(); }, size,
    tick() { const active = !still && !document.hidden && heroP < .99 && scrollY < heroTop + hero.offsetHeight && !document.documentElement.classList.contains('film-on');
      if (active && !raf) { last = 0; raf = requestAnimationFrame(frame); } else if (!active && raf) { cancelAnimationFrame(raf); raf = 0; } } };
})();
puzzle.tick(); addEventListener('scroll', () => puzzle.tick(), { passive: true });
document.addEventListener('visibilitychange', () => puzzle.tick());
addEventListener('resize', () => { if (innerWidth !== wide || Math.abs(innerHeight - tall) >= 160) { wide = innerWidth; tall = innerHeight; } });
// nothing moves under the film
addEventListener('ed-film', () => puzzle.tick());

// the Nineteen-apps strip: same 60s linear marquee as the CSS animation it
// replaces, but driven here so hovering/selecting eases the speed down to a
// stop (and back up) instead of pausing dead. Owner note 2026-12-20; no
// other motion, colour or layout changes. Without JS the CSS marquee runs.
(() => {
  const strip = document.querySelector('section.strip'), rows = strip ? [...strip.querySelectorAll('.marq')] : [];
  if (still || rows.length < 2) return;
  strip.classList.add('marq-js');
  const SPEED = 46; // pixels a second, the same on every screen
  // one turn of the loop: the exact distance between a chip and its copy, so the seam never shows
  let turn = [], dpr = 1; const measure = () => { dpr = devicePixelRatio || 1; turn = rows.map(r => r.children[r.children.length / 2].offsetLeft - r.children[0].offsetLeft || 1); };
  measure(); const pos = turn.map((w, i) => i % 2 ? -w : 0); // .rev row runs the other way
  addEventListener('resize', () => { const old = turn; measure(); pos.forEach((p, i) => { pos[i] = p / old[i] * turn[i]; }); draw(); }); document.fonts?.ready.then(measure);
  let factor = 1, target = 1, raf = 0, last = 0, visible = false, held = false, hovering = false;
  // whole device pixels: the names stay sharp while they move
  const draw = () => rows.forEach((r, i) => { r.style.transform = `translate3d(${Math.round(pos[i] * dpr) / dpr}px,0,0)`; });
  const frame = t => {
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t;
    factor += (target - factor) * (1 - Math.exp(-dt / .45)); // smooth stop/start, ~0.45s time constant
    if (Math.abs(target - factor) < .001) factor = target;
    rows.forEach((r, i) => {
      pos[i] += (i % 2 ? 1 : -1) * SPEED * factor * dt;
      if (pos[i] <= -turn[i]) pos[i] += turn[i]; else if (pos[i] >= 0) pos[i] -= turn[i];
    });
    draw();
    raf = visible && (factor > 0 || target > 0) ? requestAnimationFrame(frame) : 0;
    if (!raf) last = 0;
  };
  const go = () => { if (visible && !raf) { last = 0; raf = requestAnimationFrame(frame); } };
  const setTarget = () => { target = hovering || held ? 0 : 1; go(); };
  strip.addEventListener('pointerenter', () => { hovering = true; setTarget(); });
  strip.addEventListener('pointerleave', () => { hovering = false; held = false; setTarget(); });
  strip.addEventListener('pointerdown', () => { held = true; setTarget(); });
  addEventListener('pointerup', () => { if (held) { held = false; setTarget(); } });
  strip.addEventListener('focusin', () => { hovering = true; setTarget(); });
  strip.addEventListener('focusout', () => { hovering = false; setTarget(); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; go(); }).observe(strip);
  draw();
})();

// flagships: the screenshot follows the step you are reading
const flag = $('#apps'), shots = $$('#shots img'), steps = $$('.step'), cap = $('#shotCap');
const setStep = i => {
  steps.forEach((s, j) => s.classList.toggle('on', j === i));
  shots.forEach((im, j) => im.classList.toggle('on', j === i));
  cap.textContent = shots[i].dataset.cap;
  flag.style.backgroundColor = `color-mix(in srgb, ${steps[i].dataset.c} 7%, var(--bg))`;
};
const so = new IntersectionObserver(es => es.forEach(e => e.isIntersecting && setStep(+e.target.dataset.i)), { rootMargin: '-45% 0px -45% 0px' });
steps.forEach(s => so.observe(s)); setStep(0);
new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) flag.style.backgroundColor = ''; })).observe(flag);

// EffectDraft Suite window lies back and stands up as it scrolls in
const stage = $('#stage');
let tiltLast = '';
const tilt = () => { const r = stage.getBoundingClientRect(); const v = Math.min(1, Math.max(0, (r.top - innerHeight * .2) / (innerHeight * .7))).toFixed(3);
  if (v !== tiltLast) { tiltLast = v; stage.style.setProperty('--t', v); } };
let tiltQueued=false; if (!still) { addEventListener('scroll', () => { if(!tiltQueued){tiltQueued=true;requestAnimationFrame(()=>{tiltQueued=false;tilt()})} }, { passive: true }); tilt(); } else stage.style.setProperty('--t', 0);

// Draft AI: type a prompt, show the result
const typed = $('#typed'), PROMPTS = JSON.parse(typed.dataset.prompts), genImgs = $$('#gens img');
let pi = 0;
const runPrompt = () => {
  const [txt, , app] = PROMPTS[pi]; $('#typedApp').textContent = app; $('#gensCap').textContent = app;
  genImgs.forEach((im, j) => im.classList.toggle('on', j === pi));
  if (still) { typed.textContent = txt; return; }
  let n = 0; typed.textContent = '';
  const tick = () => { typed.textContent = txt.slice(0, ++n); if (n < txt.length) setTimeout(tick, 34); else setTimeout(() => { pi = (pi + 1) % PROMPTS.length; runPrompt(); }, 3200); };
  tick();
};
const ao = new IntersectionObserver(es => { if (es[0].isIntersecting) { ao.disconnect(); runPrompt(); } }, { threshold: .3 });
ao.observe($('#draft-ai'));

// Draft Fonts specimen: real fonts, one after another
const fWord = $('#fWord'), SPEC = JSON.parse(fWord.dataset.spec);
[...new Set(SPEC.map(s => s[1]))].forEach(f => { const fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.href = '/assets/css/font-previews/' + f.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.css'; document.head.appendChild(fl); });
let fi = 0;
const showFont = () => {
  const [t, f, by, cl, dir] = SPEC[fi];
  fWord.style.opacity = 0;
  setTimeout(() => { fWord.textContent = t; fWord.dir = dir; fWord.style.fontFamily = `'${f}', serif`; $('#fName').textContent = f; $('#fBy').textContent = by; $('#fClass').textContent = cl; fWord.style.opacity = 1; }, still ? 0 : 350);
  fi = (fi + 1) % SPEC.length;
};
showFont(); if (!still) setInterval(showFont, 2400);
})();
