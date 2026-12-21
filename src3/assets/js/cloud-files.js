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

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ext = n => (String(n).split('.').pop() || '').toLowerCase();
const kindOf = f => /pdf/i.test(f.type) || ext(f.name) === 'pdf' ? 'PDF'
  : /^image\//.test(f.type) ? T('Image', 'صورة') : (ext(f.name) || T('File', 'ملف')).toUpperCase();

function row(f, opts = {}) {
  return '<article class="edh-file" data-file="' + esc(f.id) + '">' +
    '<span class="edh-fileic' + (kindOf(f) === 'PDF' ? ' pdf' : '') + '">' + esc(kindOf(f).slice(0, 4)) + '</span>' +
    '<div class="edh-filet"><b title="' + esc(f.name) + '">' + esc(f.name) + '</b>' +
    '<span>' + fmtSize(f.size) + (f.updatedAt || f.createdAt ? ' · ' + fmtDate(f.updatedAt || f.createdAt) : '') +
    (f.shared ? ' · ' + T('Shared', 'متشارك') : '') + '</span></div>' +
    (opts.local ? '<span class="edh-tag">' + T('On this device', 'على الجهاز ده') + '</span>' :
      '<button type="button" class="edh-ib edh-star' + (f.starred ? ' on' : '') + '" data-star="' + esc(f.id) +
      '" aria-pressed="' + !!f.starred + '" aria-label="' + T('Star', 'نجمة') + '" title="' + T('Star', 'نجمة') + '">★</button>' +
      '<a class="edh-ib" href="' + esc(f.downloadUrl || downloadUrl(f.id)) + '" download aria-label="' + T('Download', 'نزّل') + '" title="' + T('Download', 'نزّل') + '">↓</a>' +
      '<button type="button" class="edh-ib" data-del="' + esc(f.id) + '" aria-label="' + T('Delete', 'احذف') + '" title="' + T('Delete', 'احذف') + '">✕</button>') +
    '</article>';
}
function meter(used, quota) {
  const pct = Math.min(100, quota ? used / quota * 100 : 0);
  return '<div class="edh-meter"><div class="edh-meterbar"><i style="width:' + pct.toFixed(1) + '%"></i></div>' +
    '<span>' + fmtSize(used) + ' ' + T('of', 'من') + ' ' + fmtSize(quota) + ' · ' +
    T('500 MB free with your account', '500MB مجانًا مع حسابك') + '</span></div>';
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
  const local = localRecent().map(r => ({ id: 'local:' + r.name, name: r.name, size: r.size, type: '', createdAt: r.at }));
  for (const el of lists) {
    const kind = el.dataset.cloudList, limit = +(el.dataset.limit || 0);
    let rows = kind === 'starred' ? data.files.filter(f => f.starred)
      : kind === 'shared' ? data.files.filter(f => f.shared) : data.files;
    if (kind === 'recent' && !rows.length && local.length) rows = local;
    const isLocal = rows.length && String(rows[0].id).startsWith('local:');
    if (limit) rows = rows.slice(0, limit);
    el.innerHTML = (data.unavailable && kind !== 'starred' && kind !== 'shared' ? unavailableNote() : '') +
      (rows.length ? '<div class="edh-files">' + rows.map(f => row(f, { local: isLocal })).join('') + '</div>'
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
window.EDCloud = { list, upload, remove, star, downloadUrl, fmtSize, fmtDate, remember, localRecent, render, wireUpload, QUOTA, T };
document.addEventListener('DOMContentLoaded', () => { render(); wireUpload(); });
if (document.readyState !== 'loading') { render(); wireUpload(); }
})();
