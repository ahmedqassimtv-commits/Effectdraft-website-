// effectdraft.com — Suite page: put the visitor's system first, and say when downloads are not up yet.
(() => {
'use strict';
const { $, $$ } = window.ED;
const win = /Win/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent);
const row = $('#download'), mac = $('[data-dl=mac]'), pc = $('[data-dl=win]'), note = $('#dlNote');
if (win && row) { row.prepend(pc); pc.classList.remove('ghost'); mac.classList.add('ghost'); }
// check the installers exist on this server; until they do, explain instead of a broken link
$$('[data-dl]').forEach(a => fetch(a.getAttribute('href'), { method: 'HEAD' }).then(r => { if (!r.ok) throw 0; }).catch(() => {
  a.addEventListener('click', e => { e.preventDefault(); note.textContent = note.dataset.soon; note.style.color = 'var(--ink)'; });
}));
// EffectDraft Suite window stands up as it scrolls in
const stage = $('#stage');
if (stage && !window.ED.still) { const tilt = () => { const r = stage.getBoundingClientRect(); stage.style.setProperty('--t', Math.min(1, Math.max(0, (r.top - innerHeight * .25) / (innerHeight * .7))).toFixed(3)); }; addEventListener('scroll', () => requestAnimationFrame(tilt), { passive: true }); tilt(); }
else if (stage) stage.style.setProperty('--t', 0);
})();
