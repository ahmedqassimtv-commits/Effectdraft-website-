// EffectDraft cloud files — the browser side of /api/cloud/files (500 MB with every account).
// Contract the Worker serves (src/worker.js handleCloud, migration 0018):
//   GET    /api/cloud/files            -> { files: [{id, name, size, mime, starred, createdAt, updatedAt, downloadUrl}], usage: {usedBytes, quotaBytes} }
//   POST   /api/cloud/files            -> multipart form, field "file"  -> { file: {...}, usage }
//   GET    /api/cloud/files/:id/download -> the file itself
//   PATCH  /api/cloud/files/:id        -> JSON { starred: true|false }  -> { ok, file }
//   DELETE /api/cloud/files/:id        -> { ok: true, usage }
//   503 cloud_not_configured / cloud_not_ready until R2 + migration 0018 are live;
//   413 quota_exceeded, 415 unsupported_type. There is no sharing in the API yet, so
//   "Shared with you" is honestly empty until the Worker grows it.
// Until it is live, calls answer 503/404 and the pages say so plainly
// instead of pretending: uploads are refused with that message, and the lists fall back
// to what this browser remembers making (names and sizes only, never the files).
(() => {
'use strict';
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
const QUOTA = 500 * 1024 * 1024;
let cache = null; // {files, usedBytes, quotaBytes} | {unavailable:true}

const fmtSize = n => { if (n == null || isNaN(n)) return '—';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0; while (n >= 1024 && i < 3) { n /= 1024; i++; }
  return (i ? n.toFixed(n >= 100 ? 0 : 1) : Math.round(n)) + ' ' + u[i]; };
const fmtDate = v => { const d = new Date(v); if (isNaN(d)) return '';
  return d.toLocaleDateString(AR ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); };
const norm = f => ({ id: String(f.id ?? f.key ?? f.name), name: f.name || f.filename || 'file',
  size: +(f.size ?? f.sizeBytes ?? f.bytes ?? 0), type: f.mime || f.contentType || f.content_type || f.type || '', downloadUrl: f.downloadUrl || '',
  createdAt: f.createdAt || f.created_at || f.uploadedAt || '', updatedAt: f.updatedAt || f.updated_at || '',
  starred: !!(f.starred ?? f.star), shared: !!(f.shared ?? f.isShared) });

async function list(force) {
  if (cache && !force) return cache;
  try {
    const r = await fetch('/api/cloud/files', { credentials: 'same-origin', cache: 'no-store' });
    if (r.status === 404 || r.status === 501 || r.status === 503) { cache = { unavailable: true, files: [], usedBytes: 0, quotaBytes: QUOTA }; return cache; }
    if (!r.ok) throw new Error('http-' + r.status);
    const j = await r.json();
    const files = (Array.isArray(j) ? j : j.files || j.items || []).map(norm)
      .sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
    const usage = j.usage || {};
    cache = { files, usedBytes: +(usage.usedBytes ?? j.usedBytes ?? files.reduce((a, f) => a + f.size, 0)),
      quotaBytes: +(usage.quotaBytes ?? j.quotaBytes ?? QUOTA) };
  } catch (e) { cache = { error: e.message, files: [], usedBytes: 0, quotaBytes: QUOTA }; }
  return cache;
}
async function upload(file) {
  const fd = new FormData(); fd.append('file', file, file.name);
  const r = await fetch('/api/cloud/files', { method: 'POST', credentials: 'same-origin', body: fd });
  if (r.status === 404 || r.status === 501 || r.status === 503) throw new Error('unavailable');
  if (r.status === 413) throw new Error('quota');
  if (!r.ok) throw new Error('http-' + r.status);
  cache = null; return r.json().catch(() => ({}));
}
const downloadUrl = id => '/api/cloud/files/' + encodeURIComponent(id) + '/download';
const fileUrl = id => '/api/cloud/files/' + encodeURIComponent(id);
async function remove(id) {
  const r = await fetch(fileUrl(id), { method: 'DELETE', credentials: 'same-origin' });
  if (!r.ok && r.status !== 404) throw new Error('http-' + r.status);
  cache = null;
}
async function star(id, on) {
  const r = await fetch(fileUrl(id), { method: 'PATCH', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ starred: !!on }) });
  if (!r.ok) throw new Error('http-' + r.status);
  cache = null;
}

// what this browser made/downloaded lately (names only) — the honest fallback list
const LKEY = 'ed-recent-files';
const localRecent = () => { try { return JSON.parse(localStorage.getItem(LKEY) || '[]'); } catch { return []; } };
function remember(name, size, kind) {
  try { const rows = localRecent().filter(r => r.name !== name);
    rows.unshift({ name, size: size || 0, kind: kind || 'pdf', at: Date.now() });
    localStorage.setItem(LKEY, JSON.stringify(rows.slice(0, 24))); } catch {}
}
// the PDFs opened from this computer, kept in this browser (the last 6, up to 60 MB each) so Recent can open them
// again. They never leave the computer; Account > Data and privacy clears them.
const db = () => new Promise((ok, no) => { const r = indexedDB.open('ed-files', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'name' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function keep(name, blob) {
  if (!blob || blob.size > 60 * 1048576) return;
  try { const d = await db(), s = d.transaction('f', 'readwrite').objectStore('f'); await ask(s.put({ name, blob, at: Date.now() }));
    const all = (await ask(s.getAll())).sort((a, b) => b.at - a.at); all.slice(6).forEach(x => s.delete(x.name)); d.close(); } catch {}
}
async function kept(name) { try { const d = await db(), x = await ask(d.transaction('f').objectStore('f').get(name)); d.close(); return x ? x.blob : null; } catch { return null; } }

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = n => (String(n).split('.').pop() || '').toLowerCase();
const short = f => kindOf(f) === 'PDF' ? 'PDF' : (ext(f.name) || 'FILE').toUpperCase().slice(0, 4);
const kindOf = f => /pdf/i.test(f.type) || ext(f.name) === 'pdf' ? 'PDF'
  : /^image\//.test(f.type) ? T('Image', 'صورة') : (ext(f.name) || T('File', 'ملف')).toUpperCase();

function row(f, opts = {}) {
  return '<article class="edh-file" data-file="' + esc(f.id) + '">' +
    '<span class="edh-fileic' + (kindOf(f) === 'PDF' ? ' pdf' : '') + '">' + esc(short(f)) + '</span>' +
    '<div class="edh-filet"><b title="' + esc(f.name) + '">' + (kindOf(f) === 'PDF' && !opts.local ? '<a class="edh-flink" href="' + esc(pdfOpenUrl(f)) + '">' + esc(f.name) + '</a>' : esc(f.name)) + '</b>' +
    '<span>' + fmtSize(f.size) + (f.updatedAt || f.createdAt ? ' · ' + fmtDate(f.updatedAt || f.createdAt) : '') +
    (f.shared ? ' · ' + T('Shared', 'متشارك') : '') + '</span></div>' +
    (opts.local ? '<span class="edh-tag">' + T('On this device', 'على الجهاز ده') + '</span>' :
      '<button type="button" class="edh-ib edh-star' + (f.starred ? ' on' : '') + '" data-star="' + esc(f.id) +
      '" aria-pressed="' + !!f.starred + '" aria-label="' + T('Star', 'نجمة') + '" title="' + T('Star', 'نجمة') + '">★</button>' +
      '<a class="edh-ib" href="' + esc(f.downloadUrl || downloadUrl(f.id)) + '" download aria-label="' + T('Download', 'نزّل') + '" title="' + T('Download', 'نزّل') + '">↓</a>' +
      '<button type="button" class="edh-ib" data-del="' + esc(f.id) + '" aria-label="' + T('Delete', 'احذف') + '" title="' + T('Delete', 'احذف') + '">✕</button>') +
    '</article>';
}
const isImg = f => /^image\//.test(f.type) || /^(png|jpe?g|webp|gif|avif|bmp)$/.test(ext(f.name));
const typeOf = f => kindOf(f) === 'PDF' ? 'pdf' : isImg(f) ? 'image' : 'other';
const appOf = f => typeOf(f) === 'pdf' ? 'pdfdraft' : isImg(f) ? 'quickdraft' : '';
const APP_TILE = { pdfdraft: '#FF5A4E', quickdraft: '#E4F25A' };
const appBadge = f => { const a = appOf(f); return a ? '<span class="fv-app" style="width:22px;height:22px;background:' + APP_TILE[a] + '"></span>' : ''; };
function tile(f, opts = {}) {
  const pdf = typeOf(f) === 'pdf', local = opts.local, url = f.downloadUrl || downloadUrl(f.id), href = local ? '#' : esc(pdf ? pdfOpenUrl(f) : url);
  const th = !local && isImg(f) ? '<img loading="lazy" alt="" src="' + esc(url) + '">' : '<span class="fv-ext">' + esc(short(f)) + '</span>';
  return '<a class="fv-tile" href="' + href + '"' + (local ? ' aria-disabled="true"' : pdf ? '' : ' download') + ' title="' + esc(f.name) + '">' +
    '<span class="fv-th">' + th + appBadge(f) + '</span><b>' + esc(f.name) + '</b><small>' + esc(kindOf(f)) + '</small></a>';
}
// a PDF from EffectDraft Files opens in PDFDraft's viewer
function pdfOpenUrl(f) { return 'https://account.effectdraft.com/' + (AR ? 'ar/' : '') + 'pdfdraft/?open=' + encodeURIComponent('/api/cloud/files/' + encodeURIComponent(f.id) + '/download') + '&name=' + encodeURIComponent(f.name); }
function trow(f, opts = {}) {
  return '<div class="pd-tr open" role="row" ' + (opts.local ? 'data-local="' + esc(f.name) + '"' : 'data-url="' + esc(downloadUrl(f.id)) + '"') + ' data-name="' + esc(f.name) + '"><span class="pd-n" role="cell"><span class="pd-ic">' + esc(short(f)) + '</span><button type="button" class="pd-open" title="' + esc(f.name) + '">' + esc(f.name) + '</button></span>' +
    '<span role="cell">' + (opts.local ? T('On this computer', 'على الجهاز ده') : f.shared ? T('Shared', 'متشارك') : T('Only you', 'إنت بس')) + '</span>' +
    '<span role="cell">' + esc(fmtDate(f.updatedAt || f.createdAt)) + '</span><span role="cell"><bdi dir="ltr">' + fmtSize(f.size) + '</bdi></span></div>';
}
const EMPTY_ART = '<svg width="150" height="120" viewBox="0 0 150 120" fill="none" stroke="#bdbdbd" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><rect x="6" y="36" width="44" height="34" rx="4"/><path d="M10 64l12-12 10 9 6-5 10 8"/><circle cx="38" cy="46" r="4"/><circle cx="76" cy="66" r="24"/><path d="M76 54v24M64 66h24" stroke="#74AAFF"/><path d="M98 50h34l-8 8M115 50v34"/><path d="M96 92l20 12 20-12-20-10z"/><path d="M96 100l20 12 20-12"/><path d="M112 4l20 20-30 30-14 4 4-14z"/></svg>';
// the toolbar that belongs to a list: the nearest ancestor holding a type select, a search box or a view button
function controlsFor(el) {
  let s = el.parentElement;
  while (s && !s.querySelector('[data-cloud-type],[data-cloud-q],[data-cloud-viewbtn]')) s = s.parentElement;
  return s;
}
function meter(used, quota) {
  const pct = Math.min(100, quota ? used / quota * 100 : 0);
  return '<div class="edh-meter"><div class="edh-meterbar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
    '<span>' + fmtSize(used) + ' ' + T('of', 'من') + ' ' + fmtSize(quota) + ' ' + T('used', 'مستخدم') + '</span></div>';
}
const empty = (title, sub) => '<div class="edh-empty"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></div>';
const unavailableNote = () => '<p class="edh-note" role="status">' +
  T('Cloud storage is not switched on yet, so nothing is uploaded. Tools still work in your browser and save to your computer; this list shows what you made here.',
    'التخزين السحابي لسه ما اتفعّلش، فمفيش حاجة بتترفع. الأدوات شغالة في المتصفح وبتحفظ على جهازك، والقائمة دي بتعرض اللي عملته هنا.') + '</p>';

// Fill any [data-cloud-list="recent|starred|shared|all"] and [data-cloud-meter] on the page,
// and wire star/delete/upload controls inside [data-cloud] roots.
async function render(root = document) {
  const lists = [...root.querySelectorAll('[data-cloud-list]')];
  const meters = [...root.querySelectorAll('[data-cloud-meter]')];
  if (!lists.length && !meters.length) return list();
  const data = await list();
  meters.forEach(m => { m.innerHTML = meter(data.usedBytes, data.quotaBytes); });
  root.querySelectorAll('[data-cloud-used]').forEach(u => { u.textContent = fmtSize(data.usedBytes) + ' ' + T('used of', 'مستخدم من') + ' ' + fmtSize(data.quotaBytes); });
  const local = localRecent().map(r => ({ id: 'local:' + r.name, name: r.name, size: r.size, type: '', createdAt: r.at }));
  for (const el of lists) {
    const kind = el.dataset.cloudList, view0 = el.dataset.view, limit = +(el.dataset.limit || 0);
    let rows = kind === 'starred' ? data.files.filter(f => f.starred)
      : kind === 'shared' ? data.files.filter(f => f.shared) : data.files;
    if (kind === 'recent' && !rows.length && local.length) rows = local;
    let isLocal = rows.length && String(rows[0].id).startsWith('local:');
    const c = controlsFor(el), sel = c && c.querySelector('[data-cloud-type]'), q = c && c.querySelector('[data-cloud-q]');
    const want = el.dataset.type || (sel ? sel.value : 'all'), needle = q ? q.value.trim().toLowerCase() : '';
    if (want !== 'all') rows = rows.filter(f => typeOf(f) === want);
    // PDFDraft's lists: what is stored with the account, then what was opened from this computer
    if (view0 === 'table' && (kind === 'recent' || kind === 'all')) { rows = rows.filter(f => !String(f.id).startsWith('local:')); rows = rows.concat(local.filter(l => kindOf(l) === 'PDF' && !rows.some(f => f.name === l.name))); isLocal = false; }
    if (needle) rows = rows.filter(f => f.name.toLowerCase().includes(needle));
    if (c && c.dataset.sort === 'name') rows = [...rows].sort((a, b) => a.name.localeCompare(b.name));
    if (limit) rows = rows.slice(0, limit);
    const view = el.dataset.view || 'list';
    const body = view === 'grid' ? '<div class="fv-grid">' + rows.map(f => tile(f, { local: isLocal })).join('') + '</div>'
      : view === 'table' ? rows.map(f => trow(f, { local: String(f.id).startsWith('local:') })).join('')
      : '<div class="edh-files">' + rows.map(f => row(f, { local: isLocal })).join('') + '</div>';
    const art = el.dataset.emptyArt && !needle && (!sel || sel.value === 'all');
    el.innerHTML = (data.unavailable && kind !== 'starred' && kind !== 'shared' && view !== 'table' ? unavailableNote() : '') +
      (rows.length ? body : art ? '<div class="fv-empty">' + EMPTY_ART + '<b>' + T('No files to show', 'مفيش ملفات تتعرض') + '</b><span>' +
          esc(data.unavailable ? T('When cloud storage opens, your files will live here.', 'لما التخزين السحابي يفتح، ملفاتك هتعيش هنا.')
            : T('Add a file, or make one with PDFDraft or QuickDraft.', 'أضف ملف، أو اعمل واحد بـ PDFDraft أو QuickDraft.')) + '</span></div>'
        : (needle || (sel && sel.value !== 'all')) ? empty(T('Nothing matches', 'مفيش حاجة مطابقة'), T('Try another name or type.', 'جرّب اسم أو نوع تاني.'))
        : empty(kind === 'starred' ? T('Nothing starred yet', 'لسه مفيش نجمة')
            : kind === 'shared' ? T('Nothing shared with you', 'مفيش حاجة متشاركة معاك')
            : T('No files yet', 'لسه مفيش ملفات'),
          data.unavailable ? T('When cloud storage opens, your files will live here.', 'لما التخزين السحابي يفتح، ملفاتك هتعيش هنا.')
            : T('Upload a file, or make one with PDFDraft or QuickDraft.', 'ارفع ملف، أو اعمل واحد بـ PDFDraft أو QuickDraft.')));
  }
  root.querySelectorAll('[data-star]').forEach(b => b.addEventListener('click', async () => {
    b.disabled = true;
    try { await star(b.dataset.star, b.getAttribute('aria-pressed') !== 'true'); await render(root); }
    catch { b.disabled = false; }
  }));
  root.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm(T('Delete this file for good?', 'تحذف الملف ده نهائيًا؟'))) return;
    b.disabled = true;
    try { await remove(b.dataset.del); await render(root); } catch { b.disabled = false; }
  }));
  return data;
}
function wireUpload(root = document) {
  root.querySelectorAll('[data-cloud-upload]').forEach(input => {
    if (input.dataset.wired) return; input.dataset.wired = '1';
    input.addEventListener('change', async () => {
      const status = root.querySelector('[data-cloud-status]');
      for (const f of input.files) {
        if (status) status.textContent = T('Uploading ', 'جارٍ رفع ') + f.name + '…';
        try { await upload(f); remember(f.name, f.size);
          if (status) status.textContent = T('Uploaded ', 'اترفع ') + f.name; }
        catch (e) { if (status) status.textContent = e.message === 'unavailable'
          ? T('Cloud storage is not switched on yet — the file stayed on your computer.', 'التخزين السحابي لسه ما اتفعّلش — الملف فضل على جهازك.')
          : e.message === 'quota' ? T('That file does not fit in your 500 MB.', 'الملف ده مش هيكفي في الـ 500MB بتاعتك.')
          : T('Upload failed. Try again.', 'الرفع فشل. جرّب تاني.'); }
      }
      input.value = ''; render(root);
    });
  });
}
function wireControls(root = document) {
  root.querySelectorAll('[data-cloud-type],[data-cloud-q]').forEach(c => { if (c.dataset.wired) return; c.dataset.wired = '1';
    c.addEventListener(c.tagName === 'SELECT' ? 'change' : 'input', () => render()); });
  root.querySelectorAll('[data-cloud-sort]').forEach(b => { if (b.dataset.wired) return; b.dataset.wired = '1';
    b.addEventListener('click', () => { const c = controlsFor(b.closest('[data-files-pane],[data-cloud]') || b) || b.parentElement;
      const host = b.closest('.fl-pane,[data-cloud]') || document.body; host.dataset.sort = host.dataset.sort === 'name' ? '' : 'name';
      b.setAttribute('aria-label', host.dataset.sort === 'name' ? T('Sort: by name', 'الترتيب: بالاسم') : T('Sort: newest first', 'الترتيب: الأحدث الأول'));
      b.classList.toggle('on', host.dataset.sort === 'name'); render(); }); });
  root.querySelectorAll('[data-cloud-viewbtn]').forEach(b => { if (b.dataset.wired) return; b.dataset.wired = '1';
    b.addEventListener('click', () => { const host = b.closest('.fl-pane,.eds-recent,[data-cloud]') || document;
      host.querySelectorAll('[data-cloud-list]').forEach(l => { l.dataset.view = l.dataset.view === 'grid' ? 'list' : 'grid'; }); render(); }); });
}
window.EDCloud = { list, upload, remove, star, downloadUrl, fmtSize, fmtDate, remember, keep, kept, localRecent, render, wireUpload, QUOTA, T };
document.addEventListener('DOMContentLoaded', () => { render(); wireUpload(); wireControls(); });
if (document.readyState !== 'loading') { render(); wireUpload(); wireControls(); }
})();
