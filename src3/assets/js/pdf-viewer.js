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
let doc = null, file = null, name = '', zoom = 1, fitW = true, rot = 0, cur = 1, pagesEl = $('[data-vpages]'), thumbs = $('[data-vthumbs]');
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) draw(+e.target.dataset.p, e.target); }), { root: $('[data-vscroll]'), rootMargin: '600px 0px' });
const seen = new IntersectionObserver(es => { const v = es.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
  if (v) setCur(+v.target.dataset.p); }, { root: $('[data-vscroll]'), threshold: [.25, .5, .75] });
const done = new WeakSet();

function show(on) { document.body.classList.toggle('pdf-viewing', on); root.hidden = !on; }
function setCur(n) { cur = n; $('[data-vpage]').value = n; $$('.vt', thumbs).forEach(t => t.classList.toggle('on', +t.dataset.p === n)); }
async function open(blob, fname) {
  file = blob instanceof File ? blob : new File([blob], fname || 'document.pdf', { type: 'application/pdf' }); name = file.name;
  if (window.EDPdfClose) window.EDPdfClose();
  show(true); $('[data-vname]').textContent = name; pagesEl.innerHTML = '<div class="v-wait"><span class="ai-spin"></span></div>'; thumbs.innerHTML = '';
  try {
    if (doc) doc.destroy();
    doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  } catch (err) { pagesEl.innerHTML = `<div class="edh-empty"><b>${T('This PDF could not be opened.', 'الـ PDF ده ما اتفتحش.')}</b><span>${T('It may be damaged or locked with a password.', 'ممكن يكون بايظ أو مقفول بكلمة سر.')}</span></div>`; return; }
  $('[data-vcount]').textContent = doc.numPages; $('[data-vpage]').max = doc.numPages; rot = 0; fitW = true; await layout(); history.replaceState(null, '', location.pathname + '#view');
  window.EDCloud && window.EDCloud.remember(name, file.size, 'pdf');
}
async function layout() {
  const first = await doc.getPage(1), vw = $('[data-vscroll]').clientWidth - 48, base = first.getViewport({ scale: 1, rotation: rot });
  if (fitW) zoom = Math.min(2.5, Math.max(.3, Math.min(vw, 980) / base.width));
  $('[data-vzoom]').textContent = Math.round(zoom * 100) + '%';
  pagesEl.innerHTML = ''; thumbs.innerHTML = '';
  for (let i = 1; i <= doc.numPages; i++) {
    const vp = i === 1 ? base : (await doc.getPage(i)).getViewport({ scale: 1, rotation: rot });
    const pg = document.createElement('div'); pg.className = 'vp'; pg.dataset.p = i; pg.style.width = vp.width * zoom + 'px'; pg.style.height = vp.height * zoom + 'px';
    pg.innerHTML = `<span class="vp-n">${i}</span>`; pagesEl.appendChild(pg); io.observe(pg); seen.observe(pg);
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
if (q && q.startsWith('/api/cloud/files/')) fetch(q, { credentials: 'same-origin' }).then(r => r.ok ? r.blob() : null).then(b => { if (b) open(b, new URLSearchParams(location.search).get('name') || 'document.pdf'); });
// rows in Recent / Documents open in the viewer
document.addEventListener('click', async e => { const r = e.target.closest('.pd-tr[data-url]'); if (!r) return; const b = await (await fetch(r.dataset.url, { credentials: 'same-origin' })).blob(); open(b, r.dataset.name); });
window.EDPDFView = { open };
{ const host = /^pdf\./.test(location.hostname) ? 'pdf' : 'account', l = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const m = document.querySelector('link[rel=manifest]') || document.head.appendChild(Object.assign(document.createElement('link'), { rel: 'manifest' }));
  m.href = '/assets/pwa/pdfdraft-' + host + '-' + l + '.webmanifest'; }
}
