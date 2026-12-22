// effectdraft.com — Suite page: the window stands up as it scrolls in.
(() => {
'use strict';
const { $, $$ } = window.ED;
// EffectDraft Suite window stands up as it scrolls in
const stage = $('#stage');
if (stage && !window.ED.still) { const tilt = () => { const r = stage.getBoundingClientRect(); stage.style.setProperty('--t', Math.min(1, Math.max(0, (r.top - innerHeight * .25) / (innerHeight * .7))).toFixed(3)); }; addEventListener('scroll', () => requestAnimationFrame(tilt), { passive: true }); tilt(); }
else if (stage) stage.style.setProperty('--t', 0);
})();
