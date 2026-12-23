// What people give to Draft Fonts and AssetDraft, the browser's side of src/library.js: read a font file, make the small
// preview, send the files one after another with a progress bar, and say in plain words what went wrong.
(() => {
'use strict';
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en, API = '/api/library';
const why = { signin: ['Sign in again, then send it.', 'سجّل الدخول تاني وابعته.'], unverified: ['Confirm your email first, then come back here.', 'أكّد بريدك الأول وارجع هنا.'], locked: ['That is a lot in a short time. Try again in an hour.', 'بعت كتير في وقت قليل. جرّب بعد ساعة.'],
  waiting: ['You have many files waiting for review. Send more after we look at them.', 'عندك ملفات كتير مستنية المراجعة. ابعت الباقي بعد ما نشوفها.'], taken: ['A family with this name is already in Draft Fonts. Choose another name.', 'فيه عائلة بنفس الاسم في Draft Fonts. اختار اسم تاني.'],
  size: ['This file is larger than we accept.', 'الملف أكبر من المسموح.'], type: ['This kind of file is not accepted here.', 'نوع الملف ده مش مقبول هنا.'], svg: ['This SVG has scripts or outside links in it. Export it again as a plain SVG.', 'ملف SVG ده فيه سكريبت أو لينكات خارجية. صدّره تاني كـ SVG عادي.'],
  not_ready: ['Sending is not open yet. Try again later.', 'الإرسال لسه مش متاح. جرّب بعدين.'], net: ['The connection dropped. Nothing was sent; try again.', 'النت فصل. مفيش حاجة اتبعتت؛ جرّب تاني.'] };
const say = e => T(...(why[e?.message] || ['It was not sent. Check the fields and try again.', 'ما اتبعتش. راجع الخانات وجرّب تاني.']));
const ask = async (path, method = 'GET', body) => { let r; try { r = await fetch(API + path, { method, credentials: 'same-origin', cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) }); } catch { throw new Error('net'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'http'), j); return j; };
const put = (path, blob, tick) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('PUT', API + path); x.upload.onprogress = e => tick(e.loaded); x.onerror = () => no(new Error('net'));
  x.onload = () => { let j = {}; try { j = JSON.parse(x.responseText); } catch { /* not JSON: the status decides */ } x.status < 300 ? ok(j) : no(new Error(j.error || 'http')); }; x.send(blob); });

/** files: [{ n, blob, name }]. Creates, sends every file, submits. Anything half sent is taken away again. */
async function send(kind, meta, files, progress = () => {}) {
  const { id } = await ask('', 'POST', { kind, meta }), all = files.reduce((a, f) => a + f.blob.size, 0); let done = 0;
  try { for (const f of files) { await put(`/${id}/files/${f.n}?name=${encodeURIComponent(f.name)}`, f.blob, now => progress(Math.min(1, (done + now) / all))); done += f.blob.size; } return { id, ...(await ask(`/${id}/submit`, 'POST', {})) }; }
  catch (e) { ask('/' + id, 'DELETE').catch(() => {}); throw e; }
}

/** The names, the weight and the letters inside a TTF or OTF file, or null when it is not one. */
async function readFont(file) {
  const b = await file.arrayBuffer(), d = new DataView(b), at = {}; if (b.byteLength < 12) return null; const v = d.getUint32(0); if (![0x00010000, 0x4f54544f, 0x74727565].includes(v)) return null;
  try {
    for (let i = 0, n = d.getUint16(4); i < n; i++) { const o = 12 + i * 16; at[String.fromCharCode(...new Uint8Array(b, o, 4))] = d.getUint32(o + 8); }
    const names = {}; if (at.name) { const o = at.name, n = d.getUint16(o + 2), s = o + d.getUint16(o + 4); for (let i = 0; i < n; i++) { const r = o + 6 + i * 12, pf = d.getUint16(r), la = d.getUint16(r + 4), id = d.getUint16(r + 6), raw = new Uint8Array(b, s + d.getUint16(r + 10), d.getUint16(r + 8));
      if (names[id] && !(pf === 3 && la === 0x409)) continue; const t = new TextDecoder(pf === 1 ? 'macintosh' : 'utf-16be').decode(raw).trim(); if (t) names[id] = t; } }
    let has = () => false; if (at.cmap) { const o = at.cmap, n = d.getUint16(o + 2); let best = 0, kind = 0; for (let i = 0; i < n; i++) { const s = o + d.getUint32(o + 8 + i * 8), f = d.getUint16(s); if ((f === 12 || f === 4) && f > kind) { best = s; kind = f; } }
      if (kind === 12) has = c => { for (let i = 0, g = d.getUint32(best + 12); i < g; i++) { const r = best + 16 + i * 12; if (c >= d.getUint32(r) && c <= d.getUint32(r + 4)) return true; } return false; };
      if (kind === 4) has = c => { const s = d.getUint16(best + 6) / 2; for (let i = 0; i < s; i++) if (c <= d.getUint16(best + 14 + i * 2)) return c >= d.getUint16(best + 16 + (s + i) * 2); return false; }; }
    let axis = null; if (at.fvar) { const o = at.fvar, first = o + d.getUint16(o + 4), n = d.getUint16(o + 8), size = d.getUint16(o + 10); for (let i = 0; i < n; i++) { const r = first + i * size; if (d.getUint32(r) === 0x77676874) axis = [d.getInt32(r + 4) / 65536, d.getInt32(r + 12) / 65536]; } }
    const os = at['OS/2'], w = os ? d.getUint16(os + 4) : 400, use = os ? d.getUint16(os + 8) : 0, sel = os ? d.getUint16(os + 62) : 0;
    return { family: names[16] || names[1] || '', style: names[17] || names[2] || '', by: names[9] || names[8] || '', site: names[12] || names[11] || '', open: /open font licen[sc]e|OFL/i.test((names[13] || '') + (names[14] || '')),
      w: Math.min(900, Math.max(100, Math.round((w < 10 ? w * 100 : w) / 100) * 100)), i: !!(sel & 1), v: axis, shut: (use & 0xf) === 2, lang: [has(0x41) && has(0x61) && 'Latin', has(0x628) && has(0x64a) && 'Arabic', has(0x3042) && 'Japanese'].filter(Boolean) };
  } catch { return null; }
}

const shot = (src, w, h, max, alpha) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, alpha ? 'image/webp' : 'image/jpeg', .86)); };
const once = (el, ev) => new Promise((ok, no) => { el.addEventListener(ev, ok, { once: true }); el.addEventListener('error', () => no(new Error('type')), { once: true }); setTimeout(() => no(new Error('type')), 20000); });
/** The size and the small preview of a picture, a video or a sound. */
async function look(file, max = 640) {
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith('audio/')) { const a = new Audio(); a.preload = 'metadata'; a.src = url; await once(a, 'loadedmetadata'); return { kind: 'audio', secs: a.duration, small: null }; }
    if (file.type.startsWith('video/')) { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url; await once(v, 'loadeddata'); const to = Math.min(1, v.duration / 3); if (to > 0) { const s = once(v, 'seeked'); v.currentTime = to; await s; } return { kind: 'video', w: v.videoWidth, h: v.videoHeight, secs: v.duration, small: await shot(v, v.videoWidth, v.videoHeight, max) }; }
    const i = new Image(); i.src = url; await i.decode(); const w = i.naturalWidth || 1000, h = i.naturalHeight || 1000; return { kind: 'image', w, h, small: await shot(i, w, h, max, file.type !== 'image/jpeg') };
  } catch { throw new Error('type'); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
const STATE = { draft: ['Not finished', 'ما كملش'], pending: ['Waiting for review', 'مستني المراجعة'], approved: ['Published', 'منشور'], rejected: ['Not accepted', 'ما اتقبلش'] };
window.EDLibrary = { list: async kind => (await ask('?kind=' + kind)).items, mine: async () => (await ask('/mine')), send, remove: id => ask('/' + id, 'DELETE'), cover: (id, blob) => put(`/${id}/files/90?name=cover`, blob, () => {}), readFont, look, say, state: s => T(...STATE[s]), url: (id, n = 0) => `${API}/${id}/${n}`,
  words: s => [...new Set(String(s).split(/[,،\n]+/).map(x => x.trim()).filter(Boolean))] };
})();
