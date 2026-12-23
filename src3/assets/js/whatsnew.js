// "What's new" — the first time someone opens an EffectDraft web app (or after we add something), a short tour
// opens: a list of the new things on the side, a picture, one sentence and a button that tries it. Shown once per
// app and version on this browser; "What's new" in the help menu opens it again.
(() => {
'use strict';
const data = document.getElementById('ed-whatsnew'); if (!data) return;
let W; try { W = JSON.parse(data.textContent); } catch (e) { return; }
const KEY = 'ed-wn-' + W.app + '-' + W.v, AR = document.documentElement.lang === 'ar';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const box = document.createElement('div'); box.className = 'wn'; box.hidden = true;
box.innerHTML = `<div class="wn-d" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="wn-t"><button type="button" class="wn-x" aria-label="${AR ? 'اقفل' : 'Close'}">✕</button>
  <nav class="wn-side"><h2 id="wn-t">${AR ? 'الجديد' : 'What\u2019s new'}</h2>${W.items.map((it, i) => `<button type="button" data-wn="${i}"${i ? '' : ' class="on"'}>${esc(it.t)}</button>`).join('')}
  <button type="button" class="wn-close">${AR ? 'اقفل' : 'Close'}</button></nav><div class="wn-main"></div></div>`;
document.body.appendChild(box);
const main = box.querySelector('.wn-main');
const show = i => { const it = W.items[i]; box.querySelectorAll('[data-wn]').forEach(b => b.classList.toggle('on', +b.dataset.wn === i));
  main.innerHTML = `${it.film ? `<video muted loop playsinline preload="none" poster="${esc(it.img)}" data-film="${esc(it.film)}" aria-hidden="true"></video>` : `<img src="${esc(it.img)}" alt="">`}<h3>${esc(it.h)}</h3><p>${esc(it.p)}</p>${it.href ? `<a class="wn-go" href="${esc(it.href)}">${esc(it.cta)}</a>` : ''}`;
  window.EDUI?.films?.(main); if (!box.hidden) window.EDUI?.rise?.(main.children, 0);
  const go = main.querySelector('.wn-go'); if (go) go.addEventListener('click', close); };
const open = () => { box.hidden = false; show(0); box.querySelector('.wn-d').focus({ preventScroll: true }); };
const close = () => { if (box.hidden || box.classList.contains('closing')) return; box.classList.add('closing'); setTimeout(() => { box.hidden = true; box.classList.remove('closing'); }, 220); try { localStorage.setItem(KEY, '1'); } catch (e) {} };
box.querySelectorAll('[data-wn]').forEach(b => b.addEventListener('click', () => show(+b.dataset.wn)));
box.querySelector('.wn-x').addEventListener('click', close); box.querySelector('.wn-close').addEventListener('click', close);
box.addEventListener('click', e => { if (e.target === box) close(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) close(); });
document.querySelectorAll('[data-whatsnew]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); window.EDClosePops && window.EDClosePops(); open(); }));
let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch (e) {}
if (!seen) { const wait = () => { const r = document.querySelector('.edh'); if (r && !r.classList.contains('ready')) return setTimeout(wait, 300); setTimeout(open, 600); }; wait(); }
})();
