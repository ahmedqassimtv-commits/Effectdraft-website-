// effectdraft.com — the opening film. It plays once per visit, silent, over the hero; when it ends (or on Skip,
// Escape or a scroll) it clears and the EffectDraft mark is there underneath. "Watch the film" plays it again with sound.
(() => {
'use strict';
const root = document.documentElement, box = document.getElementById('film');
if (!box) return;
const video = box.querySelector('video'), skip = box.querySelector('[data-skip]'), sound = box.querySelector('[data-sound]'), again = document.getElementById('watchFilm');
const START_LIMIT = 4000; // a slow connection never waits longer than this for the first frame
let open = false, timer = 0, from = null;

const source = () => {
  if (video.src) return;
  // 4K for a screen that can show it, on a connection that can carry it
  const net = navigator.connection;
  video.src = innerHeight > innerWidth ? box.dataset.tall : innerWidth * devicePixelRatio > 2000 && (!net || net.effectiveType === '4g') ? box.dataset.big : box.dataset.wide;
};
// played on purpose, the film has a player's controls: pause, the moment, the quality and full screen
const ctl = box.querySelector('.film-ctl'), fp = ctl.querySelector('[data-fplay]'), fs = ctl.querySelector('[data-fseek]'), ft = ctl.querySelector('[data-ftime]'), fq = ctl.querySelector('[data-fq]'), full = ctl.querySelector('[data-ffull]'), AR = root.lang === 'ar';
const sec = s => '0:' + String(Math.floor(s)).padStart(2, '0'), big = () => video.src.endsWith(box.dataset.big.split('/').pop());
const moment = () => { const d = video.duration || 15; if (!fs.matches(':active')) fs.value = video.currentTime / d * 1000; fs.style.setProperty('--at', video.currentTime / d * 100 + '%'); ft.textContent = `${sec(video.currentTime)} / ${sec(d)}`; };
const follow = () => { moment(); if (open && !ctl.hidden) requestAnimationFrame(follow); };
const look = () => { fp.classList.toggle('paused', video.paused); fp.setAttribute('aria-label', video.paused ? (AR ? 'شغّل' : 'Play') : (AR ? 'وقّف' : 'Pause')); fq.textContent = big() ? '4K' : 'HD'; fq.hidden = video.src.endsWith(box.dataset.tall.split('/').pop()); };
fp.addEventListener('click', () => { if (video.paused) video.play().catch(() => {}); else video.pause(); }); video.addEventListener('play', look); video.addEventListener('pause', look);
fs.addEventListener('input', () => { video.currentTime = fs.value / 1000 * (video.duration || 15); moment(); });
fq.addEventListener('click', () => { const t = video.currentTime, on = !video.paused; video.src = big() ? box.dataset.wide : box.dataset.big; video.currentTime = t; look(); if (on) video.play().catch(() => {}); });
full.hidden = !document.fullscreenEnabled; full.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else box.requestFullscreen().catch(() => {}); });
let rest = 0; const awake = () => { box.classList.remove('idle'); clearTimeout(rest); rest = setTimeout(() => { if (!video.paused && !ctl.hidden) box.classList.add('idle'); }, 2200); }; box.addEventListener('pointermove', awake); box.addEventListener('focusin', awake);
const labels = () => {
  sound.setAttribute('aria-pressed', String(!video.muted));
  sound.setAttribute('aria-label', video.muted ? sound.dataset.on : sound.dataset.off);
};
const close = () => {
  if (!open) return;
  open = false; clearTimeout(timer); if (document.fullscreenElement) document.exitFullscreen(); root.classList.remove('film-on'); dispatchEvent(new Event('ed-film'));
  box.classList.remove('playing'); root.classList.remove('film-first'); root.classList.add('film-done');
  setTimeout(() => { if (open) return; video.pause(); box.hidden = true; root.classList.remove('film-done'); }, 900);
  if (from) { from.focus({ preventScroll: true }); from = null; }
};
const play = async withSound => {
  open = true; box.hidden = false; source();
  video.muted = !withSound; labels(); ctl.hidden = !withSound; look(); if (withSound) { follow(); awake(); }
  if (video.currentTime) video.currentTime = 0;
  timer = setTimeout(close, START_LIMIT);
  try { await video.play(); } catch { close(); }
};
video.addEventListener('playing', () => { clearTimeout(timer); if (open && !box.classList.contains('playing')) { box.classList.add('playing'); root.classList.add('film-on'); dispatchEvent(new Event('ed-film')); } });
// 4K stalls on this connection: go on from the same moment with the lighter file
let stall = 0;
video.addEventListener('waiting', () => { clearTimeout(stall); if (open && video.src.endsWith(box.dataset.big.split('/').pop())) stall = setTimeout(() => { const t = video.currentTime; video.src = box.dataset.wide; video.currentTime = t; video.play().catch(close); }, 900); });
video.addEventListener('playing', () => clearTimeout(stall));
video.addEventListener('ended', close);
video.addEventListener('error', close);
skip.addEventListener('click', close);
sound.addEventListener('click', () => { video.muted = !video.muted; labels(); });
addEventListener('keydown', e => { if (e.key === 'Escape') close(); if (e.key === ' ' && open && !ctl.hidden && !e.target.closest('button,input')) { e.preventDefault(); fp.click(); } });
addEventListener('scroll', () => { if (open && scrollY > innerHeight * .06) close(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!open) return; if (document.hidden) { was = !video.paused; video.pause(); } else if (was) video.play().catch(close); }); let was = true;
again.addEventListener('click', () => { from = again; scrollTo({ top: 0, behavior: 'instant' }); play(true); skip.focus({ preventScroll: true }); });

if (root.classList.contains('film-first')) {
  const net = navigator.connection; // on a metered or slow line the page opens without it; "Watch the film" still plays it
  if (scrollY > 40 || location.hash || net?.saveData || /2g|3g/.test(net?.effectiveType || '')) root.classList.remove('film-first'); else play(false);
}
})();
