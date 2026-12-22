// Search the whole website from anywhere: the magnifier in the header, or Ctrl K. The list of pages (assets/find-*.json) is
// written with the site and fetched the first time it is asked for; nothing typed here leaves the browser.
(() => {
'use strict';
const src = document.currentScript?.dataset.index, AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
if (!src || !document.querySelector('[data-find]')) return;
const esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** One spelling for the letters people write in several ways. */
const plain = x => x.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const icons = {}; document.querySelectorAll('.nv-apps a svg:first-child, .m-app svg').forEach(s => { const n = s.closest('a').textContent.trim(); if (!icons[n]) icons[n] = s; });
let rows = null, box = null, list, input, at = 0, hits = [];
const load = async () => { if (rows) return; try { const r = await fetch(new URL(src, location.href)); if (!r.ok) throw r; rows = (await r.json()).map(([n, s, h, k]) => ({ n, s, h, k, p: plain(n), q: plain(s) })); } catch { rows = null; } };
const score = (r, words) => { let sum = 0; for (const w of words) { const i = r.p.indexOf(w); if (i === 0) sum += 6; else if (i > 0 && r.p[i - 1] === ' ') sum += 4; else if (i > 0) sum += 2; else if (r.q.includes(w)) sum += 1; else return 0; } return sum + (r.k ? .5 : 0) - r.p.length / 400; };
const draw = () => { const words = plain(input.value).split(' ').filter(Boolean);
  if (!rows) { list.innerHTML = `<p class="fi-no">${T('The search did not load. Check your connection and open it again.', 'البحث ما حملش. راجع الاتصال وافتحه تاني.')}</p>`; hits = []; return; }
  hits = words.length ? rows.map(r => [score(r, words), r]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 9).map(x => x[1]) : rows.slice(0, 8); at = 0;
  list.innerHTML = hits.length ? hits.map((r, i) => `<a class="fi-i" role="option" id="fi-${i}" href="${esc(r.h)}" aria-selected="${i === 0}"><i></i><span dir="auto">${esc(r.n)}</span><small>${esc(r.s)}</small></a>`).join('')
    : `<p class="fi-no">${T('Nothing with this name. Try one word, like “sign” or “export”.', 'مفيش حاجة بالاسم ده. جرّب كلمة واحدة، زي «وقّع» أو «تصدير».')}</p>`;
  list.querySelectorAll('.fi-i').forEach((a, i) => { const own = hits[i].k && rows.find(r => r.k === hits[i].k).n, s = own && Object.entries(icons).find(([n]) => n.startsWith(own))?.[1]; if (s) a.firstChild.append(s.cloneNode(true)); else a.firstChild.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.500h7l4.500 4.500v12.500H7zM14 3.500V8h4.500"/></svg>'; }); mark(0); };
const mark = i => { const a = [...list.querySelectorAll('.fi-i')]; if (!a.length) return input.removeAttribute('aria-activedescendant'); at = (i + a.length) % a.length; a.forEach((x, k) => x.setAttribute('aria-selected', String(k === at))); a[at].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', 'fi-' + at); };
const make = () => { box = document.createElement('dialog'); box.className = 'fi'; box.setAttribute('aria-label', T('Search the site', 'دوّر في الموقع'));
  box.innerHTML = `<label class="fi-q"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20"/></svg><input type="text" dir="auto" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="fi-l" placeholder="${T('An app, a page or a question', 'برنامج أو صفحة أو سؤال')}"><button type="button" aria-label="${T('Close', 'اقفل')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/></svg></button></label><div class="fi-l" id="fi-l" role="listbox"></div>`;
  document.body.append(box); input = box.querySelector('input'); list = box.querySelector('.fi-l'); input.addEventListener('input', draw); box.querySelector('button').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target === box) box.close(); }); list.addEventListener('pointermove', e => { const a = e.target.closest('.fi-i'); if (a && a.getAttribute('aria-selected') !== 'true') mark([...list.querySelectorAll('.fi-i')].indexOf(a)); });
  box.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark(at + (e.key === 'ArrowDown' ? 1 : -1)); } else if (e.key === 'Enter' && e.target === input && !e.isComposing) { e.preventDefault(); list.querySelectorAll('.fi-i')[at]?.click(); } }); };
const open = async () => { if (!box) make(); if (box.open) return; box.showModal(); input.value = ''; input.focus(); if (!rows) list.innerHTML = ''; await load(); draw(); };
document.querySelectorAll('[data-find]').forEach(b => { b.addEventListener('click', open); b.addEventListener('pointerenter', load, { once: true }); });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.code === 'KeyK') { e.preventDefault(); if (box?.open) box.close(); else open(); } });
})();
