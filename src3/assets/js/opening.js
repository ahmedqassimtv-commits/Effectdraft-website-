// The opening of a web app that has no signed-in shell of its own (Draft Fonts): it plays once in a visit, then leaves.
(() => {
'use strict';
const op = document.querySelector('[data-opening]'); if (!op) return;
const k = 'ed-open-' + op.dataset.opening; let seen = matchMedia('(prefers-reduced-motion:reduce)').matches || document.prerendering || !!location.hash;
try { seen = seen || !!sessionStorage.getItem(k); sessionStorage.setItem(k, '1'); } catch { /* it plays again next time */ }
if (seen) { op.remove(); return; }
setTimeout(() => { op.classList.add('gone'); setTimeout(() => op.remove(), 600); }, 1750);
})();
