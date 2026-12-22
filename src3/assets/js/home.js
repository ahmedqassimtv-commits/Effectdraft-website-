// effectdraft.com — the home page: the hero, the flagship steps, EffectDraft Suite window, Draft AI and the fonts specimen.
(() => {
'use strict';
const { $, $$, still } = window.ED || { $: (s, r = document) => r.querySelector(s), $$: (s, r = document) => [...r.querySelectorAll(s)], still: matchMedia('(prefers-reduced-motion: reduce)').matches };
const APPS = window.ED_APPS || [];
const tile = (a, s) => `<svg class="tile" width="${s}" height="${s}" viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" rx="228" fill="${a.c}"/><rect width="1024" height="1024" rx="228" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="8"/><path d="${a.d}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></svg>`;

// The wall holds hundreds of icons, so each is one picture, drawn once per app, not a drawing of five parts of its own.
const PICS = new Map(), pic = a => { if (!PICS.has(a.k)) PICS.set(a.k, 'data:image/svg+xml,' + encodeURIComponent(tile(a, 192).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '))); return `<img class="tile" src="${PICS.get(a.k)}" alt="" width="64" height="64" draggable="false">`; };
// A phone's address bar comes and goes while the page is scrolled, and each time it is a resize: only a new width counts.
let wide = innerWidth, tall = innerHeight;
const onResize = fn => addEventListener('resize', () => { if (innerWidth === wide && Math.abs(innerHeight - tall) < 160) return; fn(); });

// hero: the wall of app icons is seen through the EffectDraft mark, which opens up as you scroll.
// The mark is the original opening logo, larger and wider; it is a vector clip-path (crisp at any
// size, no raster mask to pixelate) and the scroll progress is eased frame by frame toward its
// target, so the zoom never jumps or lags behind in steps.
let heroP = 0, puzzle = null;
const hero = $('#top'), photo = $('#heroPhoto'), pin = $('#heroPin');
const wall = $('#wall'), copyEl = $('.hero-copy', pin), endEl = $('.hero-end', pin), shadeEl = $('.hero-shade', pin);
const startSize = () => Math.min(innerWidth * (innerWidth < 760 ? .58 : .34), 320); // original size, unchanged
let heroSpan = 1, heroTop = 0, targetP = 0, curP = 0, heroRaf = 0, lastT = 0;
const measureHero = () => { heroTop = hero.offsetTop; heroSpan = Math.max(1, hero.offsetHeight - innerHeight); };
const renderHero = p => {
  const start = startSize();
  const size = start * (1 + (p ** 2.4) * 46);
  // zoom about a point on the E's middle arm (70% across, 50% down), so the cuts slide off the screen
  const cx = innerWidth / 2 + .2 * start, cy = innerHeight * .36;
  photo.classList.toggle('open', size > Math.max(cy / .117, (innerHeight - cy) / .19, (innerWidth - cx) / .3, cx / .7));
  // the values go straight to the five things that use them: as CSS variables, every icon in the wall had to be worked out again on each frame
  const x = cx - .7 * size, y = cy - .5 * size, X = k => (x + size * k).toFixed(1) + 'px', Y = k => (y + size * k).toFixed(1) + 'px';
  photo.style.clipPath = photo.classList.contains('open') ? 'none' : `polygon(${[[0, 0], [1, 0], [1, .2333], [.4, .3833], [1, .3833], [1, .6167], [.4, .7667], [1, .7667], [1, 1], [0, 1]].map(([i, j]) => X(i) + ' ' + Y(j)).join(',')})`;
  const q = Math.min(1, p / .6), show = (el, o) => { if (el) el.style.opacity = Math.min(1, Math.max(0, o)).toFixed(3); };
  wall.style.transform = `scale(${(1 + q * .0769).toFixed(4)}) rotate(${((1 - q) * -4).toFixed(3)}deg)`; wall.style.opacity = Math.max(.28, Math.min(1, 1 - (p - .62) * 2.6)).toFixed(3);
  show(copyEl, 1 - p * 4); show(endEl, (p - .78) * 5); show(shadeEl, (p - .7) * 4);
  heroP = p; if (puzzle) puzzle.tick();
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
if (!still) { addEventListener('scroll', queueHero, { passive: true }); onResize(() => { measureHero(); queueHero(); }); }
queueHero(); curP = targetP; renderHero(curP);
// the shine sweep only runs while the hero is on screen
new IntersectionObserver(es => photo.classList.toggle('off', !es[0].isIntersecting)).observe(hero);
const fillWall = () => {
  // the approved look: four columns of icons across the mark, the middle two whole and the outer two cut
  // straight by the mark's edges, the icons stacked so each one tucks under the next. Kept the same against
  // the mark on any screen, phone or large monitor.
  const W = innerWidth, H = innerHeight, start = startSize();
  const P = start / 3.5, gap = Math.min(W, H) * .012, colW = P - gap; // more, finer elements inside the same mark
  const half = Math.ceil(W * .7 / P) + 1, cols = half * 2, rows = Math.max(6, Math.ceil(H * 1.4 / (colW + gap)) + 2);
  const left = W / 2 - half * P + gap / 2 - gap, top = -H * .2;
  Object.assign(wall.style, { inset: 'auto', left: left + 'px', top: top + 'px', width: (cols * P + gap) + 'px', height: H * 1.4 + 'px',
    gridTemplateColumns: `repeat(${cols}, ${colW}px)`, gap: gap + 'px', padding: gap + 'px', transformOrigin: `${W / 2 - left}px ${H / 2 - top}px` });
  wall.style.setProperty('--cols', cols);
  // the original opening icon order (not the waitlist email arrangement)
  let h = ''; for (let i = 0; i < cols * rows; i++) { const r = Math.floor(i / cols), c = i % cols; h += pic(APPS[(((c * 7 + r * 3) % APPS.length) + APPS.length) % APPS.length]); }
  wall.innerHTML = h;
};
fillWall(); onResize(fillWall);

// once you start scrolling, each column of icons drifts slowly up or down in its own lane, looping round;
// at the very top the columns keep a slow, subtle idle drift inside the fixed mark (plus a slight
// sideways sway), speeding up gently once scrolling starts.
// While moving, each column is one strip that slides as a whole (twelve moving pieces instead of hundreds),
// laid exactly over the grid, which stays untouched underneath.
puzzle = (() => {
  if (still) return { tick() {}, reset() {} };
  const EXTRA = 6; // capped below: only as many extra rows as the seamless loop actually needs
  let strips = [], cols = 12, H = 0, d = [], v = [], raf = 0, last = 0, want = false, homing = false, elapsed = 0;
  const build = () => {
    const base = [...wall.children].filter(x => x.classList.contains('tile')); cols = +wall.style.getPropertyValue('--cols') || 12;
    const cs = getComputedStyle(wall), gap = parseFloat(cs.columnGap) || 0, rgap = parseFloat(cs.rowGap) || gap;
    const colW = parseFloat(cs.gridTemplateColumns), pad = parseFloat(cs.paddingTop) || 0, padL = parseFloat(cs.paddingLeft) || 0;
    const sy = (parseFloat(cs.gridTemplateRows) || colW) + rgap, baseRows = Math.ceil(base.length / cols);
    const rows = Math.max(baseRows, Math.min(baseRows + EXTRA, Math.ceil(wall.clientHeight / sy) + 1));
    H = rows * sy;
    const svgFor = (r, c) => { const i = r * cols + c; return r < baseRows && base[i] ? base[i].outerHTML : pic(APPS[(i * 7 + r * 3) % APPS.length]); };
    let html = '';
    for (let c = 0; c < cols; c++) {
      let inner = '';
      for (let k = 0; k < 2; k++) for (let r = 0; r < rows; r++) inner += svgFor(r, c).replace('<img ', `<img style="position:absolute;left:0;top:${(k * H + r * sy).toFixed(2)}px" `);
      html += `<div class="strip" style="left:${(padL + c * (colW + gap)).toFixed(2)}px;top:${pad.toFixed(2)}px;width:${colW.toFixed(2)}px;height:${(2 * H).toFixed(2)}px;transform:translateY(${(-H).toFixed(2)}px)">${inner}</div>`;
    }
    wall.insertAdjacentHTML('beforeend', html);
    strips = [...wall.querySelectorAll('.strip')];
    d = Array(cols).fill(0); v = Array(cols).fill(0);
    wall.classList.add('drifting');
  };
  const clear = () => { strips.forEach(x => x.remove()); strips = []; wall.classList.remove('drifting'); };
  const speed = c => (c % 2 ? 1 : -1) * (11 + (c * 7 % 5) * 2.2); // px per second, alternate columns go opposite ways
  const draw = () => { for (let c = 0; c < strips.length; c++) { strips[c].style.transform = `translateY(${((((d[c] % H) + H) % H) - H).toFixed(2)}px)`; } };
  const frame = t => {
    const dt = Math.min(.05, (t - (last || t)) / 1000); last = t; elapsed += dt;
    let moving = false;
    for (let c = 0; c < cols; c++) {
      if (homing) {
        const k = Math.round(d[c] / H) * H, gap = k - d[c];
        d[c] += gap * Math.min(1, dt * 4); if (Math.abs(gap) > .3) moving = true; else d[c] = k;
      } else {
        v[c] += (speed(c) * (.3 + .7 * Math.min(1, heroP / .2)) - v[c]) * Math.min(1, dt * 1.5);
        d[c] += v[c] * dt; moving = true;
      }
    }
    draw();
    if (homing && !moving) { clear(); homing = false; raf = 0; last = 0; return; }
    raf = requestAnimationFrame(frame);
  };
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  return {
    tick() {
      const active = !document.hidden && heroP < .99 && !document.documentElement.classList.contains('film-on'); // idle drift inside the fixed mark, too
      if (active) { if (!want) { if (!strips.length) build(); want = true; homing = false; go(); } }
      else if (want || raf) {
        want = false;
        cancelAnimationFrame(raf); raf = 0;
      }
    },
    prebuild() { if (!strips.length) { build(); draw(); } },
    reset() { cancelAnimationFrame(raf); raf = 0; want = false; homing = false; strips = []; wall.classList.remove('drifting'); }
  };
})();
document.addEventListener('visibilitychange', () => puzzle.tick());
if (!still && 'requestIdleCallback' in window) requestIdleCallback(() => { puzzle.prebuild(); puzzle.tick(); }, { timeout: 800 });
onResize(() => puzzle.reset()); addEventListener('resize', () => { if (innerWidth !== wide || Math.abs(innerHeight - tall) >= 160) { wide = innerWidth; tall = innerHeight; } });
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
