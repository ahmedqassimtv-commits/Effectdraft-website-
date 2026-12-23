// EffectDraft PDFDraft — a small PDF engine written for this site. No library, no CDN:
// the file never leaves the browser. It reads ordinary PDFs (classic xref tables, xref
// streams and compressed object streams are all found by scanning for indirect objects,
// so the xref itself is never trusted), copies the objects the chosen pages really use
// into a brand-new file with a fresh xref table, and writes that out. That one move is
// merge, split, extract, delete, reorder and rotate; Passwords are in pdf-crypt.js, the words of a page
// with their places in pdf-runs.js, and the tools that need the page drawn (OCR, editing the
// text, Word, Excel, redact, compare) in pdf-more.js.
(() => {
'use strict';
const enc = new TextEncoder();
const latin1 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return s; };
const bytesOf = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b; };
const concat = parts => { const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; } return out; };

async function inflate(b) {
  if (typeof DecompressionStream === 'undefined') throw new Error('inflate-unsupported');
  for (const kind of ['deflate', 'deflate-raw']) {
    const out = []; try { const r = new Blob([b]).stream().pipeThrough(new DecompressionStream(kind)).getReader();
      for (;;) { const { done, value } = await r.read(); if (done) break; out.push(value); } return concat(out); }
    catch (e) { if (out.length) return concat(out); if (kind === 'deflate-raw') throw e; } // a few spare bytes at the end stop some browsers; what came out is whole
  }
}
async function deflate(b) {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); }
  catch { return null; }
}

// ---------- dictionary helpers (the text of one object, streams excluded) ----------
const refRe = /(\d+)\s+(\d+)\s+R\b/g;
function dictOf(body) { const i = body.indexOf('<<'); if (i < 0) return '';
  let d = 0; for (let j = i; j < body.length - 1; j++) { const two = body.substr(j, 2);
    if (two === '<<') { d++; j++; } else if (two === '>>') { d--; j++; if (!d) return body.slice(i, j + 1); } }
  return body.slice(i); }
// the raw value text after /Key inside a dict, balanced for << >> and [ ]
function valueOf(dict, key) {
  const m = new RegExp('/' + key + '(?![A-Za-z0-9])\\s*').exec(dict); if (!m) return null;
  let i = m.index + m[0].length; const rest = dict.slice(i);
  if (rest.startsWith('<<')) return dictOf(rest);
  if (rest.startsWith('[')) { let d = 0; for (let j = 0; j < rest.length; j++) {
      if (rest[j] === '[') d++; else if (rest[j] === ']' && !--d) return rest.slice(0, j + 1); } return rest; }
  if (rest.startsWith('(')) { let d = 0; for (let j = 0; j < rest.length; j++) {
      if (rest[j] === '\\') j++; else if (rest[j] === '(') d++; else if (rest[j] === ')' && !--d) return rest.slice(0, j + 1); } return rest; }
  const t = /^(\d+\s+\d+\s+R|\/[^\s<>\[\]()/%]+|<[0-9A-Fa-f\s]*>|[^\s<>\[\]()/%]+)/.exec(rest);
  return t ? t[1] : null;
}
const refOf = (dict, key) => { const v = valueOf(dict, key); const m = v && /^(\d+)\s+(\d+)\s+R$/.exec(v.trim());
  return m ? m[1] + ' ' + m[2] : null; };
const nameOf = (dict, key) => { const v = valueOf(dict, key); return v && v[0] === '/' ? v.slice(1) : null; };
const numOf = (dict, key) => { const v = valueOf(dict, key); const n = v == null ? NaN : parseFloat(v); return isNaN(n) ? null : n; };
function setValue(dict, key, value) { // returns dict text with /Key value (added or replaced)
  const old = valueOf(dict, key);
  if (old == null) return dict.replace(/>>\s*$/, ' /' + key + ' ' + value + ' >>');
  const m = new RegExp('/' + key + '(?![A-Za-z0-9])\\s*').exec(dict);
  return dict.slice(0, m.index) + '/' + key + ' ' + value + dict.slice(m.index + m[0].length + old.length);
}
function dropKey(dict, key) { const old = valueOf(dict, key); if (old == null) return dict;
  const m = new RegExp('/' + key + '(?![A-Za-z0-9])\\s*').exec(dict);
  return dict.slice(0, m.index) + dict.slice(m.index + m[0].length + old.length); }

// ---------- reading ----------
let docSeq = 0;
async function parse(input, opts = {}) {
  const buf = input instanceof Uint8Array ? input : new Uint8Array(input);
  const text = latin1(buf);
  if (!text.slice(0, 1024).includes('%PDF-')) throw new Error('not-pdf');
  const objects = new Map(); // "num gen" -> {num, gen, body, stream}
  const re = /(?:^|[\r\n])(\d+)[ \t]+(\d+)[ \t]+obj\b/g; let m;
  while ((m = re.exec(text))) {
    const num = +m[1], gen = +m[2]; let start = re.lastIndex;
    const end = text.indexOf('endobj', start); if (end < 0) break;
    let body = text.slice(start, end), stream = null;
    const sm = /(?:^|[\s>])stream(\r\n|\n|\r)/.exec(body);
    if (sm) {
      const sStart = start + sm.index + sm[0].length;
      const head = body.slice(0, sm.index + (sm[0][0] === '>' ? 1 : 0)); // '>>stream' with no space between: keep the closing '>'
      const len = numOf(dictOf(head), 'Length');
      let sEnd = -1;
      if (len != null && len >= 0 && sStart + len <= buf.length &&
          /^\r?\n?endstream/.test(text.slice(sStart + len, sStart + len + 12))) sEnd = sStart + len;
      else { const e = text.indexOf('endstream', sStart); if (e >= 0) { sEnd = e;
        while (sEnd > sStart && (buf[sEnd - 1] === 10 || buf[sEnd - 1] === 13)) sEnd--; } }
      if (sEnd >= sStart) stream = buf.slice(sStart, sEnd);
      body = head;
    }
    objects.set(num + ' ' + gen, { num, gen, body: body.trim(), stream }); // later copies win (incremental updates)
    re.lastIndex = stream ? Math.max(end + 6, text.indexOf('endstream', start) + 9) : end + 6;
  }
  if (!objects.size) throw new Error('not-pdf');
  const doc = { id: ++docSeq, buf, objects, encrypted: false, may: { print: true, edit: true, copy: true },
    pages: [], info: {}, title: '' };
  await openLock(doc, text, opts.password);
  // compressed object streams: unpack every object hiding inside one
  for (const o of [...objects.values()]) {
    const d = dictOf(o.body);
    if (nameOf(d, 'Type') !== 'ObjStm' || !o.stream) continue;
    try {
      const raw = await decodeStream(o); if (!raw) continue;
      const head = latin1(raw), first = numOf(d, 'First') || 0, n = numOf(d, 'N') || 0;
      const pairs = head.slice(0, first).trim().split(/\s+/).map(Number);
      for (let i = 0; i < n; i++) {
        const onum = pairs[i * 2], off = pairs[i * 2 + 1];
        const next = i + 1 < n ? pairs[i * 2 + 3] : raw.length - first;
        const body = latin1(raw.subarray(first + off, first + next)).trim();
        if (!objects.has(onum + ' 0')) objects.set(onum + ' 0', { num: onum, gen: 0, body, stream: null });
      }
    } catch { /* one broken object stream must not sink the file */ }
  }
  doc.pages = findPages(doc);
  doc.info = readInfo(doc, text);
  doc.title = doc.info.Title || '';
  return doc;
}
// ---------- a locked file: find the lock, try the password (or none), and open every string and stream ----------
const strBytes = v => { if (!v) return new Uint8Array(0); v = v.trim();
  if (v[0] === '<') { const h = v.replace(/[<>\s]/g, ''); return Uint8Array.from({ length: Math.ceil(h.length / 2) }, (_, i) => parseInt(h.substr(i * 2, 2).padEnd(2, '0'), 16)); }
  return literalBytes(v, 0)[0]; };
const hexString = b => { let s = '<'; for (const x of b) s += x.toString(16).padStart(2, '0'); return s + '>'; };
async function mapStrings(body, fn) { // every string of an object goes through fn(bytes)
  let out = '', i = 0;
  while (i < body.length) { const c = body[i];
    if (c === '%') { const e = /[\r\n]/.exec(body.slice(i)), n = e ? e.index : body.length - i; i += n; continue; }
    if (c === '(') { const [b, n] = literalBytes(body, i); out += hexString(await fn(b)); i = n; continue; }
    if (c === '<' && body[i + 1] === '<') { out += '<<'; i += 2; continue; }
    if (c === '<') { const e = body.indexOf('>', i); if (e < 0) { out += body.slice(i); break; } out += hexString(await fn(strBytes(body.slice(i, e + 1)))); i = e + 1; continue; }
    out += c; i++; }
  return out;
}
async function openLock(doc, text, password) {
  let raw = null, id = null, lockRef = null;
  const look = d => { const e = valueOf(d, 'Encrypt'); if (!e) return; raw = e; const m = /\[\s*(<[^>]*>|\((?:\\[\s\S]|[^\\)])*\))/.exec(d.slice(Math.max(0, d.search(/\/ID\b/)))); if (m) id = m[1]; };
  for (let i = text.indexOf('trailer'); i >= 0; i = text.indexOf('trailer', i + 7)) look(dictOf(text.slice(i, i + 6000)));
  for (const o of doc.objects.values()) { const d = dictOf(o.body); if (nameOf(d, 'Type') === 'XRef') look(d); }
  if (!raw) return; doc.encrypted = true;
  const r = /^(\d+)\s+(\d+)\s+R$/.exec(raw.trim()); if (r) { lockRef = r[1] + ' ' + r[2]; raw = dictOf(bodyOf(doc, lockRef)); }
  const C = globalThis.EDPDFCrypt; if (!C || nameOf(raw, 'Filter') !== 'Standard') throw new Error('locked-unknown');
  const V = numOf(raw, 'V') || 0, kind = key => { if (V < 4) return 'RC4'; const n = nameOf(raw, key); if (!n || n === 'Identity') return '';
    const m = nameOf(valueOf(valueOf(raw, 'CF') || '', n) || '', 'CFM'); return { V2: 'RC4', AESV2: 'AES', AESV3: 'AES256' }[m] || ''; };
  const cf = V === 4 ? 128 : numOf(raw, 'Length') || 40, lock = { V, R: numOf(raw, 'R') || 2, bits: cf < 40 ? cf * 8 : cf, P: (numOf(raw, 'P') || 0) | 0, O: strBytes(valueOf(raw, 'O')), U: strBytes(valueOf(raw, 'U')), OE: strBytes(valueOf(raw, 'OE')), UE: strBytes(valueOf(raw, 'UE')),
    id: strBytes(id), meta: valueOf(raw, 'EncryptMetadata') !== 'false', stm: kind('StmF'), str: kind('StrF') };
  const got = await C.unlock(lock, password || ''); if (!got) { const e = new Error(password ? 'password-wrong' : 'password'); throw e; }
  doc.owner = got.owner; doc.lockedOpen = !(await C.unlock(lock, '')); // does it ask for a password to be read?
  if (!got.owner) doc.may = { print: !!(lock.P & 4), edit: !!(lock.P & 8), copy: !!(lock.P & 16) };
  for (const [ref, o] of doc.objects) { if (ref === lockRef) continue; const d = dictOf(o.body), type = nameOf(d, 'Type'); if (type === 'XRef') continue;
    if (/[(<]/.test(o.body.replace(/<<|>>/g, '')) && lock.str) o.body = await mapStrings(o.body, b => C.open(got.key, lock.str, o.num, o.gen, b));
    if (o.stream && !(type === 'Metadata' && !lock.meta) && !/\/Crypt\b/.test(valueOf(d, 'Filter') || '')) o.stream = await C.open(got.key, lock.stm, o.num, o.gen, o.stream); }
}

// ---------- streams ----------
function unpredict(b, d) { // PNG and TIFF row predictors, the way most pictures and tables are packed
  const p = valueOf(d, 'DecodeParms') || valueOf(d, 'DP') || '', k = numOf(p, 'Predictor') || 1; if (k < 2) return b;
  const colors = numOf(p, 'Colors') || 1, bits = numOf(p, 'BitsPerComponent') || 8, cols = numOf(p, 'Columns') || 1, bpp = Math.max(1, colors * bits >> 3), row = Math.ceil(colors * bits * cols / 8);
  if (k === 2) { if (bits !== 8) return b; const o = b.slice(); for (let y = 0; y + row <= o.length; y += row) for (let x = bpp; x < row; x++) o[y + x] = o[y + x] + o[y + x - bpp] & 255; return o; }
  const rows = Math.ceil(b.length / (row + 1)), o = new Uint8Array(rows * row);
  for (let y = 0; y < rows; y++) { const f = b[y * (row + 1)], i = y * (row + 1) + 1, at = y * row;
    for (let x = 0; x < row; x++) { const v = b[i + x] || 0, l = x >= bpp ? o[at + x - bpp] : 0, u = y ? o[at + x - row] : 0, q = y && x >= bpp ? o[at + x - row - bpp] : 0; let g = 0;
      if (f === 1) g = l; else if (f === 2) g = u; else if (f === 3) g = l + u >> 1; else if (f === 4) { const e = l + u - q, a = Math.abs(e - l), c = Math.abs(e - u), z = Math.abs(e - q); g = a <= c && a <= z ? l : c <= z ? u : q; }
      o[at + x] = v + g & 255; } }
  return o;
}
function lzw(b) { const out = [], base = Array.from({ length: 258 }, (_, i) => i < 256 ? [i] : []); let t = base.slice(), w = 9, acc = 0, n = 0, prev = null;
  for (const x of b) { acc = (acc << 8 | x) & 0xffffff; n += 8; while (n >= w) { const c = acc >> n - w & (1 << w) - 1; n -= w; if (c === 256) { t = base.slice(); w = 9; prev = null; continue; } if (c === 257) return Uint8Array.from(out);
    const e = t[c] || (prev && [...prev, prev[0]]); if (!e) return Uint8Array.from(out); for (const q of e) out.push(q); if (prev) t.push([...prev, e[0]]); prev = e; w = t.length + 1 > 2048 ? 12 : t.length + 1 > 1024 ? 11 : t.length + 1 > 512 ? 10 : 9; } } return Uint8Array.from(out); }
function a85(b) { const s = latin1(b).replace(/\s|^<~/g, '').split('~>')[0], o = []; for (let i = 0; i < s.length;) { if (s[i] === 'z') { o.push(0, 0, 0, 0); i++; continue; } const g = s.slice(i, i + 5), n = g.length; let v = 0; for (const c of g.padEnd(5, 'u')) v = v * 85 + c.charCodeAt(0) - 33; for (let j = 0; j < n - 1; j++) o.push(Math.floor(v / 256 ** (3 - j)) & 255); i += 5; } return Uint8Array.from(o); }
const PACKED = /^(DCTDecode|DCT|JPXDecode|JBIG2Decode|CCITTFaxDecode|CCF)$/;
/** The bytes of a stream, opened as far as this engine can. With { image: true }, a JPEG and its kind come back as { data, kind }. */
async function decodeStream(o, want = {}) {
  if (!o.stream) return null;
  const d = dictOf(o.body), list = ((valueOf(d, 'Filter') || valueOf(d, 'F') || '').match(/\/[A-Za-z0-9]+/g) || []).map(x => x.slice(1)); let b = o.stream;
  for (const f of list) { try {
    if (f === 'FlateDecode' || f === 'Fl') b = unpredict(await inflate(b), d); else if (f === 'LZWDecode' || f === 'LZW') b = unpredict(lzw(b), d); else if (f === 'ASCII85Decode' || f === 'A85') b = a85(b);
    else if (f === 'ASCIIHexDecode' || f === 'AHx') b = strBytes('<' + latin1(b)); else if (f === 'Crypt') continue; else if (PACKED.test(f) && want.image) return { data: b, kind: f }; else return null; } catch { return null; } }
  return want.image ? { data: b, kind: 'raw' } : b;
}
const bodyOf = (doc, ref) => { const o = doc.objects.get(ref); return o ? o.body : ''; };
function boxOf(doc, dict, key) {
  let v = valueOf(dict, key); if (!v) return null;
  const r = /^(\d+)\s+(\d+)\s+R$/.exec(v.trim()); if (r) v = bodyOf(doc, r[1] + ' ' + r[2]);
  const nums = (v.match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
  return nums.length >= 4 ? nums.slice(0, 4) : null;
}
function findPages(doc) {
  let root = null;
  for (const o of doc.objects.values()) { const d = dictOf(o.body);
    if (nameOf(d, 'Type') === 'Catalog') { root = refOf(d, 'Pages'); if (root) break; } }
  const pages = [], seen = new Set();
  const walk = (ref, inh) => {
    if (!ref || seen.has(ref)) return; seen.add(ref);
    const d = dictOf(bodyOf(doc, ref)); if (!d) return;
    const next = { MediaBox: valueOf(d, 'MediaBox') || inh.MediaBox, CropBox: valueOf(d, 'CropBox') || inh.CropBox,
      Resources: valueOf(d, 'Resources') || inh.Resources, Rotate: valueOf(d, 'Rotate') || inh.Rotate };
    const kids = valueOf(d, 'Kids');
    if (nameOf(d, 'Type') === 'Page' || !kids) {
      const mb = boxOf(doc, d, 'MediaBox') || (next.MediaBox ? boxOf(doc, '<< /MediaBox ' + next.MediaBox + ' >>', 'MediaBox') : null) || [0, 0, 595, 842];
      pages.push({ ref, dict: d, inherited: next, mediaBox: mb,
        cropBox: (next.CropBox && boxOf(doc, '<< /CropBox ' + next.CropBox + ' >>', 'CropBox')) || mb,
        rotate: ((parseInt(next.Rotate) || 0) % 360 + 360) % 360,
        width: Math.abs(mb[2] - mb[0]), height: Math.abs(mb[3] - mb[1]) });
      return;
    }
    for (const k of kids.matchAll(refRe)) walk(k[1] + ' ' + k[2], next);
  };
  if (root) walk(root, {});
  if (!pages.length) for (const o of doc.objects.values()) { const d = dictOf(o.body);
    if (nameOf(d, 'Type') === 'Page') walk(o.num + ' ' + o.gen, {}); }
  return pages;
}
/** The page as it is seen: its width and height, and the matrix that takes (x, y) from its bottom left corner to the page's own space. */
function frame(page) { const b = page.cropBox || page.mediaBox, x0 = Math.min(b[0], b[2]), x1 = Math.max(b[0], b[2]), y0 = Math.min(b[1], b[3]), y1 = Math.max(b[1], b[3]), w = x1 - x0, h = y1 - y0, r = page.rotate;
  const m = r === 90 ? [0, 1, -1, 0, x1, y0] : r === 180 ? [-1, 0, 0, -1, x1, y1] : r === 270 ? [0, -1, 1, 0, x0, y1] : [1, 0, 0, 1, x0, y0]; return { w: r % 180 ? h : w, h: r % 180 ? w : h, m, cm: m.join(' ') + ' cm ' }; }
function pdfString(v) {
  if (!v) return '';
  let b;
  if (v[0] === '<') { const hex = v.replace(/[<>\s]/g, ''); b = new Uint8Array(hex.length >> 1);
    for (let i = 0; i < b.length; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16); }
  else { const inner = v.slice(1, -1).replace(/\\([nrtbf()\\]|\d{1,3})/g, (s, g) =>
      g.length > 1 || /\d/.test(g) ? String.fromCharCode(parseInt(g, 8)) :
      { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[g] || g); b = bytesOf(inner); }
  if (b[0] === 254 && b[1] === 255) { let s = ''; for (let i = 2; i + 1 < b.length; i += 2) s += String.fromCharCode(b[i] * 256 + b[i + 1]); return s; }
  return latin1(b);
}
function readInfo(doc, text) {
  let ref = null; const tm = /\/Info\s+(\d+)\s+(\d+)\s+R/g; let m;
  while ((m = tm.exec(text))) ref = m[1] + ' ' + m[2];
  const out = {}; if (!ref) return out;
  const d = dictOf(bodyOf(doc, ref));
  for (const k of ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'])
    { const v = valueOf(d, k); if (v) out[k] = pdfString(v.trim()); }
  return out;
}

// ---------- writing: copy the chosen pages (and only what they use) into a new file ----------
// pageSpec: {doc, page} a page from a parsed file, or {width, height, content, resources, extra:[{body,stream}]}
// mods per spec: rotateAdd, cropBox [x0,y0,x1,y1], appendContent (string), extraResources {name: '<<..>>' or '__REF0__'},
// extra: [{body, stream}] new objects; '__REFn__' in any new text points at extra[n].
async function build(specs, opts = {}) {
  const assigned = new Map(); let nextNum = 3; // 1 = catalog, 2 = pages
  const out = new Map(); // num -> {body, stream}
  const queue = [];
  const assign = (doc, ref) => { const key = doc.id + ':' + ref;
    if (!assigned.has(key)) { assigned.set(key, nextNum++); queue.push([doc, ref]); }
    return assigned.get(key); };
  const remap = (doc, body) => body.replace(refRe, (s, n, g) => assign(doc, n + ' ' + g) + ' 0 R');
  const pageNums = [], sharedNums = (opts.shared || []).map(() => nextNum++);
  const share = s => (s || '').replace(/__SHARED(\d+)__/g, (m, i) => sharedNums[+i] + ' 0 R');
  (opts.shared || []).forEach((e, i) => out.set(sharedNums[i], { body: share(e.body), stream: e.stream || null }));
  for (const spec of specs) {
    const extraNums = (spec.extra || []).map(() => nextNum++);
    const fill = s => share(s).replace(/__REF(\d+)__/g, (m, i) => extraNums[+i] + ' 0 R');
    const newRefs = s => (s || '').replace(/__REF(\d+)__/g, (m, i) => '__NEWOBJ' + extraNums[+i] + '__').replace(/__SHARED(\d+)__/g, (m, i) => '__NEWOBJ' + sharedNums[+i] + '__');
    const put = async (b) => { const n = nextNum++, z = b.length > 200 ? await deflate(b) : null; out.set(n, z && z.length < b.length ? { body: '<< /Filter /FlateDecode >>', stream: z } : { body: '<< >>', stream: b }); return '__NEWOBJ' + n + '__'; };
    (spec.extra || []).forEach((e, i) => out.set(extraNums[i], { body: fill(e.body), stream: e.stream || null }));
    let dict;
    if (spec.doc) {
      const { doc, page } = spec; dict = page.dict;
      for (const k of ['MediaBox', 'CropBox', 'Resources', 'Rotate'])
        if (!valueOf(dict, k) && page.inherited[k]) dict = setValue(dict, k, page.inherited[k]);
      dict = dropKey(dict, 'Parent'); for (const k of spec.drop || []) dict = dropKey(dict, k);
      const rot = (((parseInt(valueOf(dict, 'Rotate')) || 0) + (spec.rotateAdd || 0)) % 360 + 360) % 360;
      dict = setValue(dict, 'Rotate', String(rot));
      if (spec.cropBox) dict = setValue(dict, 'CropBox', '[' + spec.cropBox.map(n => Math.round(n * 100) / 100).join(' ') + ']');
      if (spec.appendContent != null) {
        // the page's own drawing is closed in q … Q, so a scale or flip it left on never moves what is added
        let old = valueOf(dict, 'Contents'); const one = old && /^(\d+\s+\d+)\s+R$/.exec(old.trim()); if (one && /^\s*\[/.test(bodyOf(doc, one[1].replace(/\s+/, ' ')))) old = bodyOf(doc, one[1].replace(/\s+/, ' '));
        const own = spec.replaceContent ? await put(spec.replaceContent) : old ? old.trim().replace(/^\[|\]$/g, '') : '';
        dict = setValue(dict, 'Contents', '[' + await put(enc.encode('q\n')) + ' ' + own + ' ' + await put(bytesOf('\nQ\n' + fill(spec.appendContent))) + ']');
      }
      if (spec.extraResources) { // merge /Font or /XObject entries into the page resources
        let res = valueOf(dict, 'Resources');
        const rRef = res && /^(\d+)\s+(\d+)\s+R$/.exec(res.trim());
        let resDict = rRef ? dictOf(bodyOf(doc, rRef[1] + ' ' + rRef[2])) : (res && res.startsWith('<<') ? res : '<< >>');
        for (const [kind, entries] of Object.entries(spec.extraResources)) {
          let sub = valueOf(resDict, kind);
          const sRef = sub && /^(\d+)\s+(\d+)\s+R$/.exec(sub.trim());
          let subDict = sRef ? dictOf(bodyOf(doc, sRef[1] + ' ' + sRef[2])) : (sub && sub.startsWith('<<') ? sub : '<< >>');
          for (const [name, val] of Object.entries(entries)) subDict = setValue(subDict, name, newRefs(val));
          resDict = setValue(resDict, kind, subDict);
        }
        dict = setValue(dict, 'Resources', resDict);
      }
      // remap first (it renumbers the source file's references), then put in the new objects' numbers:
      // done the other way round, a new object's number was taken for a source reference and the page broke
      dict = remap(doc, dict).replace(/__NEWOBJ(\d+)__/g, '$1 0 R');
    } else {
      dict = '<< /Type /Page /MediaBox [0 0 ' + spec.width + ' ' + spec.height + '] /Contents ' + (await put(bytesOf(fill(spec.content || '')))).replace(/__NEWOBJ(\d+)__/, '$1 0 R') +
        (spec.resources ? ' /Resources ' + fill(spec.resources) : '') + ' >>';
    }
    const pNum = nextNum++;
    dict = setValue(dict, 'Parent', '2 0 R'); dict = setValue(dict, 'Type', '/Page');
    out.set(pNum, { body: dict, stream: null }); pageNums.push(pNum);
  }
  while (queue.length) { // copy the closure of everything the pages reference
    const [doc, ref] = queue.shift(), num = assigned.get(doc.id + ':' + ref);
    if (out.has(num)) continue;
    const o = opts.swap?.get(doc.id + ':' + ref) || doc.objects.get(ref);
    if (!o) { out.set(num, { body: 'null', stream: null }); continue; }
    let body = o.body, stream = o.stream;
    if (stream && opts.compress) { // re-pack plain streams; already-compressed ones stay byte for byte
      const d = dictOf(body);
      if (!valueOf(d, 'Filter') && stream.length > 256) { const z = await deflate(stream);
        if (z && z.length < stream.length) { stream = z;
          body = setValue(dropKey(d, 'Length'), 'Filter', '/FlateDecode'); } }
    }
    out.set(num, { body: remap(doc, body), stream });
  }
  let infoNum = null;
  if (opts.info && Object.values(opts.info).some(v => v)) {
    infoNum = nextNum++;
    const esc = s => { s = String(s); if (!/[^\x20-\x7E]/.test(s)) return '(' + s.replace(/[\\()]/g, '\\$&') + ')';
      let h = '<FEFF'; for (let i = 0; i < s.length; i++) h += s.charCodeAt(i).toString(16).padStart(4, '0'); return h + '>'; }; // any language: UTF-16
    out.set(infoNum, { body: '<< ' + Object.entries(opts.info).filter(([, v]) => v)
      .map(([k, v]) => '/' + k + ' ' + esc(v)).join(' ') + ' /Producer (EffectDraft PDFDraft) >>', stream: null });
  }
  out.set(2, { body: '<< /Type /Pages /Count ' + pageNums.length + ' /Kids [' + pageNums.map(n => n + ' 0 R').join(' ') + '] >>', stream: null });
  out.set(1, { body: '<< /Type /Catalog /Pages 2 0 R >>', stream: null });
  const lock = opts.lock ? await globalThis.EDPDFCrypt.lock(opts.lock) : null; let lockNum = null;
  if (lock) { for (const o of out.values()) { if (o.stream) o.stream = await lock.seal(o.stream); o.body = await mapStrings(o.body, lock.seal); } lockNum = nextNum++; out.set(lockNum, { body: lock.dict, stream: null }); }
  const parts = [bytesOf('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')], offsets = new Map(); let pos = parts[0].length;
  for (const num of [...out.keys()].sort((a, b) => a - b)) {
    const o = out.get(num); offsets.set(num, pos);
    let body = o.body;
    if (o.stream) body = setValue(dictOf(body) || '<< >>', 'Length', String(o.stream.length));
    const head = bytesOf(num + ' 0 obj\n' + body + '\n' + (o.stream ? 'stream\n' : ''));
    parts.push(head); pos += head.length;
    if (o.stream) { parts.push(o.stream, enc.encode('\nendstream\n')); pos += o.stream.length + 11; }
    const tail = enc.encode('endobj\n'); parts.push(tail); pos += tail.length;
  }
  const size = nextNum, xrefAt = pos;
  let xref = 'xref\n0 ' + size + '\n0000000000 65535 f \n';
  for (let i = 1; i < size; i++) xref += String(offsets.get(i) || 0).padStart(10, '0') + ' 00000 n \n';
  xref += 'trailer\n<< /Size ' + size + ' /Root 1 0 R' + (infoNum ? ' /Info ' + infoNum + ' 0 R' : '') +
    (lock ? ' /Encrypt ' + lockNum + ' 0 R /ID [' + lock.id + ' ' + lock.id + ']' : '') +
    ' >>\nstartxref\n' + xrefAt + '\n%%EOF\n';
  parts.push(enc.encode(xref));
  return concat(parts);
}
const pagesOf = (doc, idxs, mods) => idxs.map(i => Object.assign({ doc, page: doc.pages[i] }, mods && mods(i)));

// ---------- text ----------
function parseCMap(s) {
  const map = new Map();
  const hex = h => { let out = ''; for (let i = 0; i + 3 < h.length; i += 4) out += String.fromCharCode(parseInt(h.substr(i, 4), 16));
    if (!out && h.length >= 2) out = String.fromCharCode(parseInt(h, 16)); return out; };
  for (const sec of s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
    for (const m of sec[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) map.set(m[1].toUpperCase(), hex(m[2]));
  for (const sec of s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of sec[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*\[([^\]]*)\]/g)) {
      const a = parseInt(m[1], 16), w = m[1].length;
      [...m[3].matchAll(/<([0-9A-Fa-f]+)>/g)].forEach((v, i) =>
        map.set((a + i).toString(16).toUpperCase().padStart(w, '0'), hex(v[1]))); }
    for (const m of sec[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)) {
      const a = parseInt(m[1], 16), b = parseInt(m[2], 16), c = parseInt(m[3], 16), w = m[1].length;
      if (b - a < 8192) for (let i = a; i <= b; i++)
        map.set(i.toString(16).toUpperCase().padStart(w, '0'), String.fromCharCode(c + i - a)); }
  }
  return map;
}
const WINANSI = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡',
  0x88: 'ˆ', 0x89: '‰', 0x8A: 'Š', 0x8B: '‹', 0x8C: 'Œ', 0x8E: 'Ž', 0x91: '‘', 0x92: '’',
  0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9A: 'š',
  0x9B: '›', 0x9C: 'œ', 0x9E: 'ž', 0x9F: 'Ÿ' };
function literalBytes(s, i) { // s[i] === '(' -> [bytes, nextIndex]
  const out = []; let d = 1; i++;
  while (i < s.length && d) { const c = s[i];
    if (c === '\\') { const n = s[i + 1];
      if (/[0-7]/.test(n)) { let oct = n, j = i + 2;
        while (j < s.length && j < i + 4 && /[0-7]/.test(s[j])) oct += s[j++];
        out.push(parseInt(oct, 8)); i = j; continue; }
      out.push({ n: 10, r: 13, t: 9, b: 8, f: 12 }[n] ?? n.charCodeAt(0)); i += 2; continue; }
    if (c === '(') d++; else if (c === ')' && !--d) { i++; break; }
    out.push(c.charCodeAt(0) & 255); i++; }
  return [new Uint8Array(out), i];
}
// ---------- embedded images ----------
async function extractImages(doc) { // every picture once, not counting the masks other pictures use
  const imgs = [], masks = new Set(); for (const o of doc.objects.values()) { const m = refOf(dictOf(o.body), 'SMask'); if (m) masks.add(m); }
  for (const [ref, o] of doc.objects) { if (masks.has(ref) || nameOf(dictOf(o.body), 'Subtype') !== 'Image' || !o.stream) continue; const im = await api.picture(doc, ref);
    if (im.kind === 'jpeg') imgs.push({ width: im.w, height: im.h, ext: 'jpg', type: 'image/jpeg', data: im.data });
    else if (im.kind === 'rgba') { const cv = document.createElement('canvas'); cv.width = im.w; cv.height = im.h; cv.getContext('2d').putImageData(new ImageData(im.data, im.w, im.h), 0, 0);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (blob) imgs.push({ width: im.w, height: im.h, ext: 'png', type: 'image/png', data: new Uint8Array(await blob.arrayBuffer()) }); } }
  return imgs;
}

// ---------- new pages: images and plain text ----------
function imagePage(jpeg, iw, ih, pageW, pageH, margin) {
  const availW = pageW - margin * 2, availH = pageH - margin * 2;
  const scale = Math.min(availW / iw, availH / ih), w = iw * scale, h = ih * scale;
  const x = (pageW - w) / 2, y = (pageH - h) / 2;
  return { width: pageW, height: pageH,
    content: 'q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' cm /Im0 Do Q',
    resources: '<< /XObject << /Im0 __REF0__ >> >>',
    extra: [{ body: '<< /Type /XObject /Subtype /Image /Width ' + iw + ' /Height ' + ih +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode >>', stream: jpeg }] };
}

// ---------- a stored (uncompressed) ZIP, for split pages and extracted images ----------
const CRC = (() => { const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c; }
  return b => { let c = -1; for (let i = 0; i < b.length; i++) c = (c >>> 8) ^ t[(c ^ b[i]) & 255]; return (c ^ -1) >>> 0; }; })();
function zip(files) { // [{name, data:Uint8Array}]
  const parts = [], central = []; let pos = 0;
  const u16 = n => new Uint8Array([n & 255, n >> 8 & 255]);
  const u32 = n => new Uint8Array([n & 255, n >> 8 & 255, n >> 16 & 255, n >> 24 & 255]);
  for (const f of files) {
    const name = enc.encode(f.name), crc = CRC(f.data);
    const head = concat([u32(0x04034b50), u16(20), u16(0x800), u16(0), u16(0), u16(0x21),
      u32(crc), u32(f.data.length), u32(f.data.length), u16(name.length), u16(0), name]);
    parts.push(head, f.data);
    central.push(concat([u32(0x02014b50), u16(20), u16(20), u16(0x800), u16(0), u16(0), u16(0x21),
      u32(crc), u32(f.data.length), u32(f.data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0),
      u32(0), u32(pos), name]));
    pos += head.length + f.data.length;
  }
  const cd = concat(central);
  return concat([...parts, cd, u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length),
    u32(cd.length), u32(pos), u16(0)]);
}

const api = { concat, latin1, bytesOf, inflate, deflate, dictOf, valueOf, refOf, nameOf, numOf, setValue, dropKey, bodyOf, literalBytes, parseCMap, WINANSI, frame, pdfString,
  parse, build, pagesOf, extractImages, imagePage, zip, decodeStream };
if (typeof window !== 'undefined') window.EDPDF = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
