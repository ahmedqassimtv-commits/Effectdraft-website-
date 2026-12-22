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
  video.src = innerHeight > innerWidth ? box.dataset.tall : box.dataset.wide;
};
const labels = () => {
  sound.setAttribute('aria-pressed', String(!video.muted));
  sound.setAttribute('aria-label', video.muted ? sound.dataset.on : sound.dataset.off);
};
const close = () => {
  if (!open) return;
  open = false; clearTimeout(timer);
  box.classList.remove('playing'); root.classList.remove('film-first'); root.classList.add('film-done');
  setTimeout(() => { if (open) return; video.pause(); box.hidden = true; root.classList.remove('film-done'); }, 900);
  if (from) { from.focus({ preventScroll: true }); from = null; }
};
const play = async withSound => {
  open = true; box.hidden = false; source();
  video.muted = !withSound; labels();
  if (video.currentTime) video.currentTime = 0;
  timer = setTimeout(close, START_LIMIT);
  try { await video.play(); } catch { close(); }
};
video.addEventListener('playing', () => { clearTimeout(timer); if (open) box.classList.add('playing'); });
video.addEventListener('ended', close);
video.addEventListener('error', close);
skip.addEventListener('click', close);
sound.addEventListener('click', () => { video.muted = !video.muted; labels(); });
addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
addEventListener('scroll', () => { if (open && scrollY > innerHeight * .06) close(); }, { passive: true });
document.addEventListener('visibilitychange', () => { if (!open) return; if (document.hidden) video.pause(); else video.play().catch(close); });
again.addEventListener('click', () => { from = again; scrollTo({ top: 0, behavior: 'instant' }); play(true); skip.focus({ preventScroll: true }); });

if (root.classList.contains('film-first')) {
  if (scrollY > 40 || location.hash) root.classList.remove('film-first'); else play(false);
}
})();
