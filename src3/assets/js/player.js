// The player on the AudioDraft page: a bar that opens into a card, with three pieces of ours really playing.
// After Bencho's "Now playing" (MIT, see /assets/js/fx/LICENSES.txt): one number runs from closed to open and every place, size and
// corner is read off it, so it is one object changing and not eight parts moving at once. The cover is the hinge.
(() => {
'use strict';
const box = document.querySelector('[data-player]'); if (!box) return;
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
const D = JSON.parse(box.querySelector('script').textContent), songs = D.songs, base = new URL(D.base, location.href);
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const SHUT = 92, OPEN = 268, PAD = 14;
const skin = document.createElement('div'); skin.className = 'pl'; skin.dir = 'ltr';
skin.innerHTML = `<button type="button" class="pl-tap" aria-expanded="false"></button><span class="pl-art" aria-hidden="true">${songs.map((s, i) => `<span data-art="${i}">${s.art}</span>`).join('')}</span>
<span class="pl-say" dir="auto"><b></b><small></small></span>
<div class="pl-wave" role="slider" tabindex="0" aria-label="${T('Position in the song', 'المكان في المقطوعة')}" aria-valuemin="0"><canvas></canvas></div><span class="pl-time"><i></i><i></i></span>
<span class="pl-ops"><button type="button" data-go="-1" aria-label="${T('Previous', 'اللي قبلها')}"><svg viewBox="0 0 24 24"><path d="M18.500 6v12L9 12zM6.500 6v12"/></svg></button>
<button type="button" class="lead" data-play aria-pressed="false"><svg viewBox="0 0 24 24"><path class="l"/><path class="r"/></svg></button>
<button type="button" data-go="1" aria-label="${T('Next', 'اللي بعدها')}"><svg viewBox="0 0 24 24"><path d="M5.500 6v12L15 12zM17.500 6v12"/></svg></button></span>`;
box.append(skin);
const $ = s => skin.querySelector(s), tap = $('.pl-tap'), art = $('.pl-art'), say = $('.pl-say'), wave = $('.pl-wave'), cv = $('canvas'), time = $('.pl-time'), ops = $('.pl-ops'), play = $('[data-play]'), [prev, , next] = ops.children;
const audio = new Audio(); audio.preload = 'none'; audio.loop = false;
let n = 0, open = 0, at = 0, mark = 1, W = 360;
/** Runs a number to its end along a curve; asked again on the way, it turns round from where it is. */
const run = (get, set, ms) => { let raf = 0; return to => { cancelAnimationFrame(raf); if (still) return set(to); const from = get(), t0 = performance.now(), step = t => { const k = Math.min(1, (t - t0) / ms); set(mix(from, to, 1 - (1 - k) ** 4)); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }; };
const shape = (a, b, t) => 'M' + a.map((v, i) => mix(v, b[i], t).toFixed(2)).reduce((o, v, i) => o + (i % 2 ? ' ' : i ? 'L' : '') + v, '') + 'Z';
const drawMark = () => { const goo = Math.sin(clamp(mark, 0, 1) * Math.PI); play.querySelector('.l').setAttribute('d', shape([6, 4, 10, 4, 10, 20, 6, 20], [6.5, 4, 13.25, 8, 13.25, 16, 6.5, 20], mark)); play.querySelector('.r').setAttribute('d', shape([14, 4, 18, 4, 18, 20, 14, 20], [13.25, 8, 20, 12, 20, 12, 13.25, 16], mark)); play.firstElementChild.style.transform = `scale(${1 - .13 * goo},${1 + .11 * goo})`; };
const turnMark = run(() => mark, v => { mark = v; drawMark(); }, 300);
const lay = () => { const p = open, s = mix(64, 84, p), late = clamp((p - .55) / .45, 0, 1), row = mix(132, 176, p);
  skin.style.height = mix(SHUT, OPEN, p) + 'px'; skin.style.borderRadius = mix(24, 30, p) + 'px';
  art.style.cssText = `left:${PAD}px;top:${PAD}px;width:${s}px;height:${s}px;border-radius:${mix(13, 17, p)}px`;
  say.style.cssText = `left:${PAD + s + 14}px;top:${PAD}px;height:${s}px;width:${mix(W - PAD * 2 - s - 14 - row, W - PAD * 2 - s - 14, p)}px;--t:${mix(15.5, 18, p)}px`;
  ops.style.cssText = `left:${mix(W - PAD - row / 2, W / 2, p)}px;top:${mix(PAD + 32, OPEN - PAD - 28, p)}px;gap:${mix(4, 18, p)}px;--s:${mix(34, 42, p)}px;--l:${mix(42, 56, p)}px`;
  wave.style.cssText = `left:${PAD}px;right:${PAD}px;top:${mix(SHUT - 7, PAD + 84 + 22, p)}px;height:${mix(3, 44, p)}px`; wave.style.pointerEvents = late > .9 ? 'auto' : 'none'; wave.tabIndex = late > .9 ? 0 : -1;
  time.style.cssText = `left:${PAD}px;right:${PAD}px;top:${PAD + 84 + 22 + 50}px;opacity:${late}`; tap.style.cssText = p > .5 ? `left:${PAD}px;top:${PAD}px;right:${PAD}px;height:84px;border-radius:17px` : 'inset:0;border-radius:24px'; draw(); };
const slide = run(() => open, v => { open = v; lay(); }, 480);
const setOpen = on => { tap.setAttribute('aria-expanded', String(on)); tap.setAttribute('aria-label', on ? T('Make the player small', 'صغّر المشغّل') : T('Open the player', 'افتح المشغّل')); slide(on ? 1 : 0); };
const len = () => songs[n].t;
function draw() { // the real loudness of the song, bar by bar; closed, it is a thin line
  const w = wave.clientWidth, h = wave.clientHeight, k = devicePixelRatio || 1, g = cv.getContext('2d'); if (!w) return; if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); }
  g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); const b = songs[n].w, step = w / b.length, gap = mix(0, step * .42, clamp(open * 2 - 1, 0, 1)), done = at / len() * w, c = songs[n].c;
  b.forEach((v, i) => { const x = i * step, y = mix(h, Math.max(3, v / 100 * h), open), fill = clamp((done - x) / step, 0, 1), box = (x0, ww, col) => { if (ww <= 0) return; g.fillStyle = col; g.beginPath(); g.roundRect(x0, (h - y) / 2, ww, y, Math.min(ww / 2, y / 2, gap ? 3 : 0)); g.fill(); }; box(x, step - gap + (gap ? 0 : .5), '#ffffff2e'); if (fill) box(x, (step - gap) * fill + (gap ? 0 : .5), c); });
  time.children[0].textContent = clock(at); time.children[1].textContent = '−' + clock(Math.max(0, len() - at)); wave.setAttribute('aria-valuemax', Math.round(len())); wave.setAttribute('aria-valuenow', Math.round(at)); wave.setAttribute('aria-valuetext', `${clock(at)} / ${clock(len())}`); }
const load = (i, go) => { n = (i + songs.length) % songs.length; at = 0; const s = songs[n]; say.querySelector('b').textContent = s.name; say.querySelector('small').textContent = s.by; skin.style.setProperty('--c', s.c); art.querySelectorAll('[data-art]').forEach((a, k) => a.classList.toggle('on', k === n)); audio.src = new URL(s.file, base).href; draw(); if (go) audio.play().catch(() => {}); };
const seek = t => { at = clamp(t, 0, len() - .05); if (audio.readyState) audio.currentTime = at; else audio.addEventListener('loadedmetadata', () => { audio.currentTime = at; }, { once: true }); draw(); };
let raf = 0; const follow = () => { at = audio.currentTime; draw(); raf = audio.paused ? 0 : requestAnimationFrame(follow); };
audio.addEventListener('play', () => { play.setAttribute('aria-pressed', 'true'); play.setAttribute('aria-label', T('Pause', 'وقّف')); skin.classList.add('on'); turnMark(0); if (!raf) follow(); });
audio.addEventListener('pause', () => { play.setAttribute('aria-pressed', 'false'); play.setAttribute('aria-label', T('Play', 'شغّل')); skin.classList.remove('on'); turnMark(1); });
audio.addEventListener('ended', () => load(n + 1, true));
audio.addEventListener('error', () => { if (audio.src) say.querySelector('small').textContent = T('Could not load. Try again.', 'ما حملتش. جرّب تاني.'); });
play.addEventListener('click', () => { if (audio.paused) audio.play().catch(() => {}); else audio.pause(); });
prev.addEventListener('click', () => audio.currentTime > 3 ? seek(0) : load(n - 1, !audio.paused)); next.addEventListener('click', () => load(n + 1, !audio.paused));
tap.addEventListener('click', () => setOpen(tap.getAttribute('aria-expanded') !== 'true'));
wave.addEventListener('pointerdown', e => { wave.setPointerCapture(e.pointerId); const to = ev => { const r = wave.getBoundingClientRect(); seek((ev.clientX - r.left) / r.width * len()); }; to(e); wave.addEventListener('pointermove', to); wave.addEventListener('lostpointercapture', () => wave.removeEventListener('pointermove', to), { once: true }); });
wave.addEventListener('keydown', e => { const d = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (d) { e.preventDefault(); seek(at + d); } });
new ResizeObserver(() => { W = skin.clientWidth; lay(); }).observe(box);
W = skin.clientWidth || 360; play.setAttribute('aria-label', T('Play', 'شغّل')); setOpen(false); load(0, false); drawMark(); lay();
window.EDPlayer = { audio };
})();
