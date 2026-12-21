// EffectDraft app bar: the grid and ⋯ buttons open the panel of every app. Same on every EffectDraft web app.
(() => {
'use strict';
const pop = document.querySelector('[data-ab-pop]'); if (!pop) return;
const btns = [...document.querySelectorAll('[data-ab-launch]')];
const set = open => { pop.hidden = !open; btns.forEach(b => b.setAttribute('aria-expanded', String(open))); };
btns.forEach(b => b.addEventListener('click', e => { e.stopPropagation(); set(pop.hidden); }));
document.addEventListener('click', e => { if (!pop.hidden && !pop.contains(e.target)) set(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pop.hidden) { set(false); btns[0].focus(); } });
})();
