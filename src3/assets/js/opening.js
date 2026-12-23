// The opening of a page that has no signed-in shell of its own (Draft Fonts, Our story): its film fills the screen, whole the
// first time on this browser and its last seconds on a later visit, and then it leaves. Skip, a click or Escape ends it.
(() => {
'use strict';
const op = document.querySelector('[data-opening]'); if (!op) return;
const name = op.dataset.opening, reel = op.querySelector('[data-reel]'), bar = op.querySelector('[data-reelbar]'), sound = op.querySelector('[data-reelsound]');
let seen = matchMedia('(prefers-reduced-motion:reduce)').matches || document.prerendering || !!location.hash, whole = true;
try { const k = 'ed-open-' + name; seen = seen || !!sessionStorage.getItem(k); sessionStorage.setItem(k, '1'); } catch { /* it plays again next time */ }
if (seen || !reel) { op.remove(); return; }
try { const k = 'ed-reel-2-' + name; whole = !localStorage.getItem(k); localStorage.setItem(k, '1'); } catch { /* it plays whole again */ }
if (navigator.connection?.saveData) whole = false;
const { last, secs } = reel.dataset, html = document.documentElement, was = html.style.overflow;
let over = false;
const end = () => { if (over) return; over = true; clearTimeout(slow); removeEventListener('keydown', key, true); html.style.overflow = was; op.classList.add('gone'); setTimeout(() => { reel.pause(); op.remove(); }, 600); };
const key = e => { if (e.key === 'Escape') end(); };
let slow = setTimeout(end, 3500); // a slow line never holds the page back
html.style.overflow = 'hidden';
reel.addEventListener('playing', () => { clearTimeout(slow); slow = setTimeout(end, (whole ? +secs : secs - last) * 1000 + 1600); op.setAttribute('aria-hidden', 'false'); if (whole) bar.hidden = false; }, { once: true });
sound.addEventListener('click', e => { e.stopPropagation(); reel.muted = !reel.muted; sound.setAttribute('aria-pressed', String(!reel.muted)); sound.setAttribute('aria-label', reel.muted ? sound.dataset.on : sound.dataset.off); });
reel.addEventListener('ended', end); reel.addEventListener('error', end); op.addEventListener('click', end); addEventListener('keydown', key, true);
if (!whole) reel.addEventListener('loadedmetadata', () => { reel.currentTime = +last; }, { once: true });
const size = to => reel.dataset.reel.replace(/\.mp4$/, to + '.mp4');
reel.src = innerHeight > innerWidth ? reel.dataset.tall : innerWidth < 900 ? size('-phone') : innerWidth * devicePixelRatio > 1500 && !(navigator.connection?.downlink < 5) ? size('-wide') : reel.dataset.reel;
reel.play().catch(end);
})();
