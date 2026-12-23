// PDFDraft viewer: open any PDF and read it in the browser, the way a PDF web app does — page thumbnails on the
// side, the pages in the middle, and a toolbar with page number, zoom, rotate, find, print, download, "Save pages
// as pictures" and "Use a tool". Pages are drawn by pdf.js (Mozilla, Apache-2.0, in assets/vendor/pdfjs).
// Built around what users of the big PDF web apps say they miss:
//  - open a PDF from anywhere: the Open button, dropping a file on the page, pasting, your EffectDraft files, a
//    link (?open=), and — when PDFDraft is installed as an app — double-clicking a PDF on your computer;
//  - every tool works on the open file straight away, nothing to upload or wait for;
//  - find in the document, page thumbnails, keyboard: ←/→ pages, +/− zoom, Ctrl F find.
import * as pdfjs from '../vendor/pdfjs/pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;

const root = document.querySelector('[data-pdfview]');
if (root) {
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let vpw = '', doc = null, file = null, name = '', zoom = 1, fitW = true, rot = 0, cur = 1, pagesEl = $('[data-vpages]'), thumbs = $('[data-vthumbs]');
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) draw(+e.target.dataset.p, e.target); }), { root: $('[data-vscroll]'), rootMargin: '600px 0px' });
const seen = new IntersectionObserver(es => { const v = es.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (v) setCur(+v.target.dataset.p); }, { root: $('[data-vscroll]'), threshold: [.25, .5, .75] });
const done = new WeakSet();

function show(on) { document.body.classList.toggle('pdf-viewing', on); root.hidden = !on; }
function setCur(n) { cur = n; $('[data-vpage]').value = n; $$('.vt', thumbs).forEach(t => t.classList.toggle('on', +t.dataset.p === n)); }
async function open(blob, fname, fromCloud = false) {
  file = blob instanceof File ? blob : new File([blob], fname || 'document.pdf', { type: 'application/pdf' }); name = file.name;
  if (window.EDPdfClose) window.EDPdfClose();
  { const d = document.querySelector('[data-opendlg]'); if (d && d.open) d.close(); }
  show(true); $('[data-vname]').textContent = name; pagesEl.innerHTML = '<div class="v-wait"><span class="ai-spin"></span></div>'; thumbs.innerHTML = '';
  try {
    if (doc) doc.destroy();
    const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }); let no = false; vpw = '';
    task.onPassword = async (give, why) => { const v = window.EDPdfAsk ? await window.EDPdfAsk(name, why === 2 ? T('That password does not open it. Try again.', 'كلمة السر دي ما فتحتوش. جرّب تاني.') : T('Type its password to open it.', 'اكتب كلمة السر عشان يتفتح.')) : null; if (v === null) { no = true; task.destroy(); show(false); history.replaceState(null, '', location.pathname); } else give(vpw = v); };
    doc = await task.promise.catch(e => { if (no) { doc = null; throw Object.assign(e, { quiet: 1 }); } throw e; });
  } catch (err) { if (err.quiet) return; pagesEl.innerHTML = `<div class="edh-empty"><b>${T('This PDF could not be opened.', 'الـ PDF ده ما اتفتحش.')}</b><span>${T('It may be damaged or locked with a password.', 'ممكن يكون بايظ أو مقفول بكلمة سر.')}</span></div>`; return; }
  marks = {}; markSel = null;
  $('[data-vcount]').textContent = doc.numPages; $('[data-vpage]').max = doc.numPages; rot = 0; fitW = true; await layout(); history.replaceState(null, '', location.pathname + '#view');
  if (window.EDCloud && !fromCloud) { window.EDCloud.remember(name, file.size, 'pdf'); window.EDCloud.keep(name, file); }
}
async function layout() {
  const first = await doc.getPage(1), vw = $('[data-vscroll]').clientWidth - 48, base = first.getViewport({ scale: 1, rotation: rot });
  if (fitW) zoom = Math.min(2.5, Math.max(.3, Math.min(vw, 980) / base.width));
  $('[data-vzoom]').textContent = Math.round(zoom * 100) + '%';
  pagesEl.innerHTML = ''; thumbs.innerHTML = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const vp = i === 1 ? base : (await doc.getPage(i)).getViewport({ scale: 1, rotation: rot });
    const pg = document.createElement('div'); pg.className = 'vp'; pg.dataset.p = i; pg.style.width = vp.width * zoom + 'px'; pg.style.height = vp.height * zoom + 'px';
    pg.innerHTML = `<span class="vp-n">${i}</span>`; pagesEl.appendChild(pg); io.observe(pg); seen.observe(pg); drawMarks(pg);
    const t = document.createElement('button'); t.type = 'button'; t.className = 'vt' + (i === 1 ? ' on' : ''); t.dataset.p = i;
    t.innerHTML = `<canvas></canvas><span>${i}</span>`; t.style.aspectRatio = vp.width + '/' + vp.height; thumbs.appendChild(t);
    t.addEventListener('click', () => goTo(i));
  }
  drawThumbs();
}
async function draw(n, el) {
  if (done.has(el) || !doc) return; done.add(el);
  const page = await doc.getPage(n), dpr = Math.min(2, devicePixelRatio || 1), vp = page.getViewport({ scale: zoom * dpr, rotation: rot });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; c.style.width = '100%'; c.style.height = '100%';
  await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; el.prepend(c);
}
async function drawThumbs() { for (const t of $$('.vt', thumbs)) { const page = await doc.getPage(+t.dataset.p), vp = page.getViewport({ scale: .22, rotation: rot }), c = t.querySelector('canvas');
  c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; } }
function goTo(n) { n = Math.max(1, Math.min(doc.numPages, n)); const el = pagesEl.querySelector(`[data-p="${n}"]`); if (el) $('[data-vscroll]').scrollTo({ top: el.offsetTop - 16, behavior: 'smooth' }); setCur(n); }
const rezoom = z => { zoom = Math.max(.25, Math.min(4, z)); fitW = false; layout(); };

// toolbar
$('[data-vprev]').addEventListener('click', () => goTo(cur - 1));
$('[data-vnext]').addEventListener('click', () => goTo(cur + 1));
$('[data-vpage]').addEventListener('change', e => goTo(+e.target.value || 1));
$('[data-vzin]').addEventListener('click', () => rezoom(zoom * 1.2));
$('[data-vzout]').addEventListener('click', () => rezoom(zoom / 1.2));
$('[data-vfit]').addEventListener('click', () => { fitW = true; layout(); });
$('[data-vrot]').addEventListener('click', () => { rot = (rot + 90) % 360; layout(); });
$('[data-vthumbtog]').addEventListener('click', () => root.classList.toggle('nothumbs'));
$('[data-vclose]').addEventListener('click', () => { show(false); history.replaceState(null, '', location.pathname); });
$('[data-vdl]').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
$('[data-vprint]').addEventListener('click', () => { const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0'; f.src = URL.createObjectURL(file);
  document.body.appendChild(f); f.onload = () => { try { f.contentWindow.print(); } catch (e) { window.open(f.src); } setTimeout(() => f.remove(), 60000); }; });
$('[data-vsave]').addEventListener('click', async () => { if (!window.EDCloud) return; const st = $('[data-vstatus]'); st.textContent = T('Saving to your files…', 'بيتحفظ في ملفاتك…');
  try { await window.EDCloud.upload(file); st.textContent = T('Saved to your files.', 'اتحفظ في ملفاتك.'); } catch (e) { st.textContent = e.message === 'unavailable' ? T('Cloud files are not switched on yet.', 'ملفات السحابة لسه ما اتفعّلتش.') : T('Could not save. Try again.', 'الحفظ ما نجحش. جرّب تاني.'); } });
// pages as pictures (PNG, zipped when more than one)
async function pagesToImages() {
  const st = $('[data-vstatus]'), out = [];
  for (let i = 1; i <= doc.numPages; i++) { st.textContent = T(`Drawing page ${i} of ${doc.numPages}…`, `بيرسم صفحة ${i} من ${doc.numPages}…`);
    const page = await doc.getPage(i), vp = page.getViewport({ scale: 2, rotation: rot }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const b = await new Promise(r => c.toBlob(r, 'image/png'));
    out.push({ name: name.replace(/\.pdf$/i, '') + '-page-' + i + '.png', data: new Uint8Array(await b.arrayBuffer()) }); }
  const blob = out.length === 1 ? new Blob([out[0].data], { type: 'image/png' }) : new Blob([window.EDPDF.zip(out)], { type: 'application/zip' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = out.length === 1 ? out[0].name : name.replace(/\.pdf$/i, '') + '-pages.zip'; a.click();
  st.textContent = T('Pages saved as pictures.', 'الصفحات اتحفظت كصور.');
}
$('[data-vimg]').addEventListener('click', pagesToImages);
// use a tool on the open file
$$('[data-vtool]').forEach(b => b.addEventListener('click', () => { window.EDClosePops && window.EDClosePops(); show(false); window.EDPdfOpenWith && window.EDPdfOpenWith(b.dataset.vtool, file); }));
// find in the document
let texts = null;
$('[data-vfind]').addEventListener('input', async e => {
  const q = e.target.value.trim().toLowerCase(), box = $('[data-vhits]'); if (!q) { box.hidden = true; return; }
  if (!texts) { texts = []; for (let i = 1; i <= doc.numPages; i++) { const tc = await (await doc.getPage(i)).getTextContent(); texts.push(tc.items.map(x => x.str).join(' ')); } }
  const hits = texts.map((t, i) => { const k = t.toLowerCase().indexOf(q); return k < 0 ? null : { p: i + 1, s: t.slice(Math.max(0, k - 30), k + q.length + 40) }; }).filter(Boolean);
  box.hidden = false; box.innerHTML = hits.length ? hits.slice(0, 40).map(h => `<button type="button" data-hit="${h.p}"><b>${T('Page', 'صفحة')} ${h.p}</b><span dir="auto">${esc(h.s)}</span></button>`).join('')
    : `<p>${T('No matches. Scanned pages have no text to search.', 'مفيش نتايج. الصفحات الممسوحة مفيهاش كلام يتدوّر فيه.')}</p>`;
  box.querySelectorAll('[data-hit]').forEach(b => b.addEventListener('click', () => { goTo(+b.dataset.hit); box.hidden = true; }));
});
document.addEventListener('keydown', e => {
  if (root.hidden || e.target.closest('input,textarea,select')) { if (!root.hidden && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('[data-vfind]').focus(); } return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('[data-vfind]').focus(); }
  else if (e.key === 'ArrowRight' || e.key === 'PageDown') goTo(cur + (AR && e.key === 'ArrowRight' ? -1 : 1));
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') goTo(cur + (AR && e.key === 'ArrowLeft' ? 1 : -1));
  else if (e.key === '+' || e.key === '=') rezoom(zoom * 1.2); else if (e.key === '-') rezoom(zoom / 1.2);
});
addEventListener('resize', () => { if (doc && fitW && !root.hidden) { clearTimeout(layout.t); layout.t = setTimeout(layout, 200); } });

// ---------- ways in ----------
const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'application/pdf,.pdf'; pick.hidden = true; document.body.appendChild(pick);
pick.addEventListener('change', () => { const f = pick.files[0]; pick.value = ''; if (f) open(f); });
document.querySelectorAll('[data-vopen]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); pick.click(); }));
// the hero's "Open a PDF": one file opens in the viewer, several go to Merge
const hero = document.querySelector('[data-pdf-hero-upload]');
if (hero) hero.addEventListener('change', e => { if (hero.files.length === 1) { e.stopImmediatePropagation(); const f = hero.files[0]; hero.value = ''; open(f); } }, true);
// drop a PDF anywhere on PDFDraft
let dragN = 0; const drop = document.createElement('div'); drop.className = 'v-drop'; drop.hidden = true;
drop.innerHTML = `<div><b>${T('Drop to open', 'سيبه عشان يتفتح')}</b><span>${T('PDF files open in PDFDraft. Several at once go to Merge.', 'ملفات PDF بتتفتح في PDFDraft. كذا ملف مع بعض بيروحوا للدمج.')}</span></div>`; document.body.appendChild(drop);
const isFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (!isFiles(e) || document.body.classList.contains('pdf-tool-open')) return; dragN++; drop.hidden = false; });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; drop.hidden = true; } });
addEventListener('dragover', e => { if (isFiles(e) && !document.body.classList.contains('pdf-tool-open')) e.preventDefault(); });
addEventListener('drop', e => { if (!isFiles(e) || document.body.classList.contains('pdf-tool-open')) return; e.preventDefault(); dragN = 0; drop.hidden = true;
  const pdfs = [...e.dataTransfer.files].filter(f => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name));
  if (pdfs.length === 1) open(pdfs[0]); else if (pdfs.length > 1 && window.EDPdfOpenWith) window.EDPdfOpenWith('merge', ...pdfs); });
// paste a PDF
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(x => /pdf$/i.test(x.type)); if (f) open(f); });
// installed as an app: "Open with PDFDraft" from the computer
if ('launchQueue' in window) window.launchQueue.setConsumer(async p => { if (p.files && p.files.length) { const f = await p.files[0].getFile(); open(f); } });
// a link: ?open=<a file from EffectDraft Files>
const q = new URLSearchParams(location.search).get('open');
if (q && q.startsWith('/api/cloud/files/')) openStored(q, new URLSearchParams(location.search).get('name') || 'document.pdf');
// rows in Recent / Documents open in the viewer
document.addEventListener('click', async e => { const r = e.target.closest('.pd-tr[data-url],.pd-tr[data-local]'); if (!r) return; odlg && odlg.open && odlg.close();
  if (r.dataset.url) return openStored(r.dataset.url, r.dataset.name);
  const b = window.EDCloud && await window.EDCloud.kept(r.dataset.local); if (b) return open(b, r.dataset.local);
  note(T('This browser no longer has "', 'المتصفح ده ما بقاش عنده "') + r.dataset.local + T('". Choose it from your computer.', '". اختاره من جهازك.')); odlg && showOpen(); });
async function openStored(url, fname) {
  show(true); $('[data-vname]').textContent = fname; pagesEl.innerHTML = '<div class="v-wait"><span class="ai-spin"></span></div>'; thumbs.innerHTML = '';
  let r = null; try { r = await fetch(url, { credentials: 'same-origin', cache: 'no-store' }); } catch (err) {}
  if (r && r.ok) return open(await r.blob(), fname, true);
  pagesEl.innerHTML = `<div class="edh-empty"><b>${T('This file did not open.', 'الملف ده ما اتفتحش.')}</b><span>${!r ? T('Check your connection and try again.', 'اتأكد من النت وجرّب تاني.') : r.status === 401 ? T('Sign in again, then open it.', 'سجّل دخولك تاني وبعدين افتحه.') : r.status === 404 ? T('It is no longer in your files.', 'ما بقاش موجود في ملفاتك.') : T('Storage did not answer. Try again in a minute.', 'التخزين ما ردّش. جرّب تاني بعد دقيقة.')}</span></div>`;
}
// "Open a PDF": from this computer, or from the files kept with your account
const odlg = document.querySelector('[data-opendlg]'), note = m => { const n = document.querySelector('[data-open-note]'); if (n) n.textContent = m || ''; };
function showOpen() { if (!odlg.open) odlg.showModal(); window.EDCloud && window.EDCloud.render(odlg); }
document.querySelectorAll('[data-open-pdf]').forEach(b => b.addEventListener('click', () => { note(''); showOpen(); }));
odlg && odlg.addEventListener('click', e => { if (e.target === odlg || e.target.closest('[data-open-x]')) odlg.close(); });
odlg && odlg.querySelector('input[type=file]').addEventListener('change', () => odlg.close());

// ---------- Fill and sign: put text, a signature, ticks, dates, highlights, notes, drawings and white-out on the pages ----------
// Marks are kept per page in page fractions (so zoom and rotation of the view never move them) and are written into the
// PDF on Save as one transparent picture per page, drawn at twice the page size. Arabic text works, since it is drawn.
let marks = {}, markSel = null, atool = 'select', sigData = null;
try { sigData = localStorage.getItem('ed-pdf-sig'); } catch (e) {}
const annBar = $('[data-ann]'), annBtn = $('[data-vann]');
annBtn.addEventListener('click', () => { const on = annBar.hidden; annBar.hidden = !on; annBtn.setAttribute('aria-pressed', String(on)); root.classList.toggle('annotating', on); if (on) setAt('text'); });
const setAt = k => { atool = k; $$('[data-at]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.at === k))); root.dataset.at = k; };
$$('[data-at]').forEach(b => b.addEventListener('click', () => { if (b.dataset.at === 'sign' && !sigData) { openSig(); } setAt(b.dataset.at); }));
const acol = () => $('[data-acol]').value, asize = () => +$('[data-asize]').value;
const today = () => new Date().toLocaleDateString(AR ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function markHtml(m, i) {
  const st = `left:${m.x * 100}%;top:${m.y * 100}%;width:${m.w * 100}%;height:${m.h * 100}%;`;
  const fs = `font-size:calc(${m.size} / 792 * var(--ph));color:${m.color};`;
  const inner = m.t === 'text' || m.t === 'date' ? `<div class="mk-tx" dir="auto" style="${fs}">${esc(m.text)}</div>`
    : m.t === 'note' ? `<div class="mk-note"><b>✎</b><div class="mk-tx" dir="auto">${esc(m.text)}</div></div>`
    : m.t === 'check' ? `<svg viewBox="0 0 24 24" fill="none" stroke="${m.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>`
    : m.t === 'sign' || m.t === 'draw' ? `<img src="${m.img}" alt="">` : '';
  return `<div class="mk mk-${m.t}${markSel === m ? ' on' : ''}" data-mi="${i}" style="${st}">${inner}<button type="button" class="mk-x" data-mx="${i}" aria-label="${T('Remove', 'شيل')}">×</button></div>`;
}
function drawMarks(pg) {
  const n = +pg.dataset.p, list = marks[n] || []; pg.style.setProperty('--ph', pg.style.height);
  pg.querySelectorAll('.mk').forEach(x => x.remove()); pg.insertAdjacentHTML('beforeend', list.map(markHtml).join(''));
  pg.querySelectorAll('.mk-text .mk-tx,.mk-date .mk-tx,.mk-note .mk-tx').forEach(tx => { tx.contentEditable = 'true';
    tx.addEventListener('input', () => { const m = list[+tx.closest('.mk').dataset.mi]; m.text = tx.innerText; });
    tx.addEventListener('pointerdown', e => e.stopPropagation()); });
}
const redrawPage = n => { const pg = pagesEl.querySelector(`.vp[data-p="${n}"]`); if (pg) drawMarks(pg); };
pagesEl.addEventListener('pointerdown', e => {
  if (!root.classList.contains('annotating')) return;
  const pg = e.target.closest('.vp'); if (!pg) return; const n = +pg.dataset.p, list = marks[n] = marks[n] || [];
  const r = pg.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  const x = e.target.closest('[data-mx]'); if (x) { list.splice(+x.dataset.mx, 1); markSel = null; redrawPage(n); return; }
  const hit = e.target.closest('.mk');
  if (hit && atool === 'select' || hit && !['highlight', 'draw', 'cover'].includes(atool)) { // move a mark
    const m = list[+hit.dataset.mi]; markSel = m; const ox = m.x, oy = m.y, sx = e.clientX, sy = e.clientY; e.preventDefault();
    const mv = ev => { m.x = Math.max(0, Math.min(1 - m.w, ox + (ev.clientX - sx) / r.width)); m.y = Math.max(0, Math.min(1 - m.h, oy + (ev.clientY - sy) / r.height));
      hit.style.left = m.x * 100 + '%'; hit.style.top = m.y * 100 + '%'; };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); redrawPage(n); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); return; }
  const ar = r.width / r.height, sz = asize();
  if (['text', 'date', 'note', 'check', 'sign'].includes(atool)) e.preventDefault(); // keep the focus on the new mark, not the page
  if (atool === 'text' || atool === 'date') { const m = { t: atool, x: fx, y: fy - sz / 792 / 2, w: .4, h: sz * 1.5 / 792, size: sz, color: acol(), text: atool === 'date' ? today() : '' };
    list.push(m); markSel = m; redrawPage(n); if (atool === 'text') { const tx = pg.querySelector(`.mk[data-mi="${list.length - 1}"] .mk-tx`); setTimeout(() => tx && tx.focus(), 0); } return; }
  if (atool === 'note') { const m = { t: 'note', x: fx, y: fy, w: .26, h: .12, size: 11, color: '#111', text: '' }; list.push(m); redrawPage(n);
    const nt = pg.querySelector(`.mk[data-mi="${list.length - 1}"] .mk-tx`); setTimeout(() => nt && nt.focus(), 0); return; }
  if (atool === 'check') { const s = .035; list.push({ t: 'check', x: fx - s / 2, y: fy - s * ar / 2, w: s, h: s * ar, color: acol() }); redrawPage(n); return; }
  if (atool === 'sign') { if (!sigData) return openSig(); const im = new Image(); im.onload = () => { const w = .28, h = w * ar * im.height / im.width;
    list.push({ t: 'sign', x: fx - w / 2, y: fy - h / 2, w, h, img: sigData }); redrawPage(n); }; im.src = sigData; return; }
  if (atool === 'highlight' || atool === 'cover') { e.preventDefault(); const m = { t: atool, x: fx, y: fy, w: 0, h: 0, color: atool === 'highlight' ? '#FFE14D' : '#ffffff' }; list.push(m); redrawPage(n);
    const el = pg.querySelector(`.mk[data-mi="${list.length - 1}"]`);
    const mv = ev => { const cx = (ev.clientX - r.left) / r.width, cy = (ev.clientY - r.top) / r.height; m.x = Math.min(fx, cx); m.y = Math.min(fy, cy); m.w = Math.abs(cx - fx); m.h = Math.abs(cy - fy);
      Object.assign(el.style, { left: m.x * 100 + '%', top: m.y * 100 + '%', width: m.w * 100 + '%', height: m.h * 100 + '%' }); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); if (m.w < .005 || m.h < .003) list.splice(list.indexOf(m), 1); redrawPage(n); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); return; }
  if (atool === 'draw') { e.preventDefault(); const c = document.createElement('canvas'); c.width = Math.round(r.width * 2); c.height = Math.round(r.height * 2);
    Object.assign(c.style, { position: 'absolute', inset: 0, width: '100%', height: '100%', zIndex: 5 }); pg.appendChild(c); const x2 = c.getContext('2d');
    x2.lineCap = x2.lineJoin = 'round'; x2.strokeStyle = acol(); x2.lineWidth = 4; x2.beginPath(); x2.moveTo((e.clientX - r.left) * 2, (e.clientY - r.top) * 2);
    const mv = ev => { x2.lineTo((ev.clientX - r.left) * 2, (ev.clientY - r.top) * 2); x2.stroke(); };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); list.push({ t: 'draw', x: 0, y: 0, w: 1, h: 1, img: c.toDataURL('image/png') }); c.remove(); redrawPage(n); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); }
});
addEventListener('keydown', e => { if (!markSel || e.target.isContentEditable || e.target.closest('input,textarea')) return;
  if (e.key === 'Delete' || e.key === 'Backspace') { for (const [n, l] of Object.entries(marks)) { const i = l.indexOf(markSel); if (i >= 0) { l.splice(i, 1); markSel = null; redrawPage(+n); } } } });
$('[data-aclear]').addEventListener('click', e => { if (!Object.values(marks).some(l => l.length)) return; const was = marks, show = () => $$('.vp', pagesEl).forEach(drawMarks);
  window.EDUI.confirm(e.currentTarget, { ask: T('Remove everything you added?', 'تشيل كل اللي ضفته؟'), yes: T('Remove', 'شيل'), done: T('Removed', 'اتشال'), run: () => { marks = {}; show(); }, undo: () => { marks = was; show(); } }); });
// the signature: drawn with the mouse or finger, or typed; kept on this browser if you want
const sdlg = $('[data-sigdlg]'), pad = $('[data-sigpad]'), px = pad.getContext('2d'); let sigMode = 'draw', inked = false;
function openSig() { px.clearRect(0, 0, pad.width, pad.height); inked = false; sdlg.showModal(); }
$$('[data-sigtab]').forEach(b => b.addEventListener('click', () => { sigMode = b.dataset.sigtab; $$('[data-sigtab]').forEach(x => x.classList.toggle('on', x === b));
  pad.hidden = sigMode !== 'draw'; $('[data-sigtype]').hidden = sigMode !== 'type'; if (sigMode === 'type') $('[data-sigtype]').focus(); }));
pad.addEventListener('pointerdown', e => { const r = pad.getBoundingClientRect(), k = pad.width / r.width; px.lineCap = px.lineJoin = 'round'; px.lineWidth = 6; px.strokeStyle = '#13235b';
  px.beginPath(); px.moveTo((e.clientX - r.left) * k, (e.clientY - r.top) * k); pad.setPointerCapture(e.pointerId);
  const mv = ev => { px.lineTo((ev.clientX - r.left) * k, (ev.clientY - r.top) * k); px.stroke(); inked = true; };
  pad.addEventListener('pointermove', mv); pad.addEventListener('pointerup', () => pad.removeEventListener('pointermove', mv), { once: true }); });
$('[data-sigclear]').addEventListener('click', () => { px.clearRect(0, 0, pad.width, pad.height); inked = false; $('[data-sigtype]').value = ''; });
$('[data-sigcancel]').addEventListener('click', () => sdlg.close());
$('[data-sigok]').addEventListener('click', () => {
  let c = pad;
  if (sigMode === 'type') { const v = $('[data-sigtype]').value.trim(); if (!v) return; c = document.createElement('canvas'); c.width = 900; c.height = 300; const x = c.getContext('2d');
    x.font = 'italic 600 130px "Thmanyah Serif Display", Georgia, serif'; x.fillStyle = '#13235b'; x.textBaseline = 'middle'; x.direction = /[\u0600-\u06FF]/.test(v) ? 'rtl' : 'ltr'; x.textAlign = 'center'; x.fillText(v, 450, 160, 860); }
  else if (!inked) return;
  // trim the empty edges so the signature sits where you click
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) return; const t = document.createElement('canvas'); t.width = x1 - x0 + 16; t.height = y1 - y0 + 16; t.getContext('2d').drawImage(c, x0 - 8, y0 - 8, t.width, t.height, 0, 0, t.width, t.height);
  sigData = t.toDataURL('image/png'); if ($('[data-sigkeep]').checked) try { localStorage.setItem('ed-pdf-sig', sigData); } catch (e) {}
  sdlg.close(); setAt('sign');
});
// save: one transparent picture per page with marks, laid over the page
async function deflate(b) { try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); } catch { return null; } }
const loadImg = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
async function pageLayer(n, W, H) {
  const k = 2, c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const x = c.getContext('2d');
  for (const m of marks[n] || []) { const X = m.x * c.width, Y = m.y * c.height, w = m.w * c.width, h = m.h * c.height;
    if (m.t === 'highlight') { x.globalAlpha = .38; x.fillStyle = m.color; x.fillRect(X, Y, w, h); x.globalAlpha = 1; }
    else if (m.t === 'cover') { x.fillStyle = '#fff'; x.fillRect(X, Y, w, h); }
    else if (m.t === 'check') { x.save(); x.translate(X, Y); x.scale(w / 24, h / 24); x.strokeStyle = m.color; x.lineWidth = 3; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D('M4 12.5l5 5L20 6.5')); x.restore(); }
    else if (m.t === 'sign' || m.t === 'draw') { const im = await loadImg(m.img); if (im) x.drawImage(im, X, Y, w, h); }
    else if (m.t === 'note') { x.direction = 'ltr'; x.textAlign = 'left'; x.fillStyle = '#FFF3A8'; x.fillRect(X, Y, w, h); x.strokeStyle = '#E3C84A'; x.strokeRect(X, Y, w, h); x.fillStyle = '#111'; x.font = `${11 * k}px "Thmanyah Sans", sans-serif`; x.textBaseline = 'top';
      (m.text || '').split('\n').forEach((l, i) => x.fillText(l, X + 8 * k, Y + 8 * k + i * 14 * k, w - 16 * k)); }
    else if (m.t === 'text' || m.t === 'date') { const fs = m.size * k * (H / 792) * (792 / H); x.font = `${m.size * k}px "Thmanyah Sans", sans-serif`; x.fillStyle = m.color; x.textBaseline = 'top';
      const fst = (m.text || '').match(/[A-Za-z\u0600-\u06FF]/), rtl = !!fst && /[\u0600-\u06FF]/.test(fst[0]); x.direction = rtl ? 'rtl' : 'ltr'; x.textAlign = rtl ? 'right' : 'left';
      (m.text || '').split('\n').forEach((l, i) => x.fillText(l, rtl ? X + w : X, Y + i * m.size * 1.25 * k)); } }
  return c;
}
async function imageSpec(pdoc, i, c, W, H) {
  const id = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, N = c.width * c.height, rgb = new Uint8Array(N * 3), a = new Uint8Array(N);
  for (let j = 0; j < N; j++) { rgb[j * 3] = id[j * 4]; rgb[j * 3 + 1] = id[j * 4 + 1]; rgb[j * 3 + 2] = id[j * 4 + 2]; a[j] = id[j * 4 + 3]; }
  const rz = await deflate(rgb), az = await deflate(a);
  return { doc: pdoc, page: pdoc.pages[i], appendContent: 'q ' + window.EDPDF.frame(pdoc.pages[i]).cm + W.toFixed(2) + ' 0 0 ' + H.toFixed(2) + ' 0 0 cm /EDFill Do Q', extraResources: { XObject: { EDFill: '__REF0__' } },
    extra: [{ body: '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8' + (rz ? ' /Filter /FlateDecode' : '') + ' /SMask __REF1__ >>', stream: rz || rgb },
      { body: '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceGray /BitsPerComponent 8' + (az ? ' /Filter /FlateDecode' : '') + ' >>', stream: az || a }] };
}
$('[data-asave]').addEventListener('click', async () => {
  const st = $('[data-vstatus]'), P = window.EDPDF; if (!P) return;
  if (!Object.values(marks).some(l => l.length)) { st.textContent = T('Add something to the pages first.', 'ضيف حاجة على الصفحات الأول.'); return; }
  st.textContent = T('Writing your PDF…', 'بنكتب الـ PDF بتاعك…');
  try {
    const pdoc = await P.parse(new Uint8Array(await file.arrayBuffer()), { password: vpw }), specs = []; if (!pdoc.may.edit) { st.textContent = T('The owner of this PDF does not let it be changed.', 'صاحب الـ PDF ده مش سامح بتعديله.'); return; }
    for (let i = 0; i < pdoc.pages.length; i++) {
      if (!(marks[i + 1] || []).length) { specs.push({ doc: pdoc, page: pdoc.pages[i] }); continue; }
      const { w: W, h: H } = P.frame(pdoc.pages[i]);
      specs.push(await imageSpec(pdoc, i, await pageLayer(i + 1, W, H), W, H)); }
    const out = await P.build(specs, { info: { Title: (pdoc.info && pdoc.info.Title) || '' } });
    const blob = new Blob([out], { type: 'application/pdf' }), nm = name.replace(/\.pdf$/i, '') + '-signed.pdf';
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nm; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    st.textContent = T('Saved. Your filled PDF is downloading.', 'اتحفظ. الـ PDF المتعبّي بيتنزّل.');
  } catch (err) { st.textContent = T('This PDF could not be written. It may be locked.', 'الـ PDF ده ما اتكتبش. ممكن يكون مقفول.'); }
});

// page pictures for the tools (Organize): drawn by the same renderer, one document per file
const tdocs = new WeakMap();
async function thumb(f, i, w = 220) { let p = tdocs.get(f);
  if (!p) { p = f.arrayBuffer().then(b => pdfjs.getDocument({ data: new Uint8Array(b), isEvalSupported: false }).promise); tdocs.set(f, p); }
  const d = await p, pg = await d.getPage(i + 1), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: w / v1.width });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  return c.toDataURL('image/jpeg', .82); }
window.EDPDFView = { open, thumb };
// tools that work in the viewer: pick a PDF, open it, then go straight to the job
let after = null;
document.addEventListener('click', e => { const a = e.target.closest('[data-pdf-tool="pdf-to-images"],[data-pdf-tool="forms"]'); if (!a) return;
  e.preventDefault(); e.stopImmediatePropagation(); after = a.dataset.pdfTool; pick.click(); }, true);
const _open = open;
window.EDPDFView.open = open;
pick.addEventListener('change', () => setTimeout(async () => { if (!after) return; const k = after; after = null;
  const wait = () => new Promise(r => { const t = setInterval(() => { if (doc && pagesEl.querySelector('.vp')) { clearInterval(t); r(); } }, 100); });
  await wait(); if (k === 'forms') { if (annBar.hidden) annBtn.click(); } else pagesToImages(); }, 50));
if (location.hash === '#forms' || location.hash === '#pdf-to-images') { after = location.hash.slice(1); }
{ const host = /^pdf\./.test(location.hostname) ? 'pdf' : 'account', l = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const m = document.querySelector('link[rel=manifest]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'manifest' }));
  m.href = '/assets/pwa/pdfdraft-' + host + '-' + l + '.webmanifest'; }
}
