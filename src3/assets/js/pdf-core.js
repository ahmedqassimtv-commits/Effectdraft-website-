// EffectDraft PDFDraft — a small PDF engine written for this site. No library, no CDN:
// the file never leaves the browser. It reads ordinary PDFs (classic xref tables, xref
// streams and compressed object streams are all found by scanning for indirect objects,
// so the xref itself is never trusted), copies the objects the chosen pages really use
// into a brand-new file with a fresh xref table, and writes that out. That one move is
// merge, split, extract, delete, reorder and rotate; text and embedded images are read
// straight from the content/image streams. Rendering a page to pixels (PDF to image,
// OCR, editing the text already on a page, Word/Excel conversion, password protection)
// needs a full renderer and is NOT done here — the UI marks those "coming soon".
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
    try { return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer()); }
    catch (e) { if (kind === 'deflate-raw') throw e; }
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
async function parse(input) {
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
  const doc = { id: ++docSeq, buf, objects, encrypted: /\/Encrypt\b/.test(text.slice(text.lastIndexOf('trailer'))),
    pages: [], info: {}, title: '' };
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
async function decodeStream(o) {
  if (!o.stream) return null;
  const d = dictOf(o.body), f = valueOf(d, 'Filter') || '';
  if (!f) return o.stream;
  if (/FlateDecode|\/Fl\b/.test(f)) { try { return await inflate(o.stream); } catch { return null; } }
  return null; // DCT/JBIG2/JPX/CCITT stay as they are; callers that need pixels say so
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
  const pageNums = [];
  for (const spec of specs) {
    const extraNums = (spec.extra || []).map(() => nextNum++);
    const fill = s => (s || '').replace(/__REF(\d+)__/g, (m, i) => extraNums[+i] + ' 0 R');
    const newRefs = s => (s || '').replace(/__REF(\d+)__/g, (m, i) => '__NEWOBJ' + extraNums[+i] + '__');
    (spec.extra || []).forEach((e, i) => out.set(extraNums[i], { body: fill(e.body), stream: e.stream || null }));
    let dict;
    if (spec.doc) {
      const { doc, page } = spec; dict = page.dict;
      for (const k of ['MediaBox', 'CropBox', 'Resources', 'Rotate'])
        if (!valueOf(dict, k) && page.inherited[k]) dict = setValue(dict, k, page.inherited[k]);
      dict = dropKey(dict, 'Parent');
      const rot = (((parseInt(valueOf(dict, 'Rotate')) || 0) + (spec.rotateAdd || 0)) % 360 + 360) % 360;
      dict = setValue(dict, 'Rotate', String(rot));
      if (spec.cropBox) dict = setValue(dict, 'CropBox', '[' + spec.cropBox.map(n => Math.round(n * 100) / 100).join(' ') + ']');
      if (spec.appendContent != null) {
        const cNum = nextNum++;
        out.set(cNum, { body: '<< /Length ' + enc.encode(spec.appendContent).length + ' >>', stream: enc.encode(fill(spec.appendContent)) });
        const old = valueOf(dict, 'Contents');
        dict = setValue(dict, 'Contents', old ? '[' + old + ' __NEWOBJ' + cNum + '__]' : '__NEWOBJ' + cNum + '__');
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
      const cNum = nextNum++;
      out.set(cNum, { body: '<< /Length ' + enc.encode(spec.content || '').length + ' >>', stream: enc.encode(fill(spec.content || '')) });
      dict = '<< /Type /Page /MediaBox [0 0 ' + spec.width + ' ' + spec.height + '] /Contents ' + cNum + ' 0 R' +
        (spec.resources ? ' /Resources ' + fill(spec.resources) : '') + ' >>';
    }
    const pNum = nextNum++;
    dict = setValue(dict, 'Parent', '2 0 R'); dict = setValue(dict, 'Type', '/Page');
    out.set(pNum, { body: dict, stream: null }); pageNums.push(pNum);
  }
  while (queue.length) { // copy the closure of everything the pages reference
    const [doc, ref] = queue.shift(), num = assigned.get(doc.id + ':' + ref);
    if (out.has(num)) continue;
    const o = doc.objects.get(ref);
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
    const esc = s => '(' + String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, c => '\\' + (c.charCodeAt(0) & 255).toString(8).padStart(3, '0')) + ')';
    out.set(infoNum, { body: '<< ' + Object.entries(opts.info).filter(([, v]) => v)
      .map(([k, v]) => '/' + k + ' ' + esc(v)).join(' ') + ' /Producer (EffectDraft PDFDraft) >>', stream: null });
  }
  out.set(2, { body: '<< /Type /Pages /Count ' + pageNums.length + ' /Kids [' + pageNums.map(n => n + ' 0 R').join(' ') + '] >>', stream: null });
  out.set(1, { body: '<< /Type /Catalog /Pages 2 0 R >>', stream: null });
  const parts = [enc.encode('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')], offsets = new Map(); let pos = parts[0].length;
  for (const num of [...out.keys()].sort((a, b) => a - b)) {
    const o = out.get(num); offsets.set(num, pos);
    let body = o.body;
    if (o.stream) body = setValue(dictOf(body) || '<< >>', 'Length', String(o.stream.length)) +
      (body.includes('<<') ? body.slice(body.indexOf('>>') + 2) : '');
    const head = enc.encode(num + ' 0 obj\n' + body + '\n' + (o.stream ? 'stream\n' : ''));
    parts.push(head); pos += head.length;
    if (o.stream) { parts.push(o.stream, enc.encode('\nendstream\n')); pos += o.stream.length + 11; }
    const tail = enc.encode('endobj\n'); parts.push(tail); pos += tail.length;
  }
  const size = nextNum, xrefAt = pos;
  let xref = 'xref\n0 ' + size + '\n0000000000 65535 f \n';
  for (let i = 1; i < size; i++) xref += String(offsets.get(i) || 0).padStart(10, '0') + ' 00000 n \n';
  xref += 'trailer\n<< /Size ' + size + ' /Root 1 0 R' + (infoNum ? ' /Info ' + infoNum + ' 0 R' : '') +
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
async function fontMaps(doc, page) {
  const maps = {}; let res = valueOf(page.dict, 'Resources') || page.inherited.Resources;
  const rr = res && /^(\d+)\s+(\d+)\s+R$/.exec(res.trim());
  if (rr) res = dictOf(bodyOf(doc, rr[1] + ' ' + rr[2]));
  let fonts = res ? valueOf(res, 'Font') : null;
  const fr = fonts && /^(\d+)\s+(\d+)\s+R$/.exec(fonts.trim());
  if (fr) fonts = dictOf(bodyOf(doc, fr[1] + ' ' + fr[2]));
  if (!fonts) return maps;
  for (const m of fonts.matchAll(/\/([^\s<>\[\]()/%]+)\s+(\d+)\s+(\d+)\s+R/g)) {
    const fd = dictOf(bodyOf(doc, m[2] + ' ' + m[3]));
    const tu = refOf(fd, 'ToUnicode');
    if (tu && doc.objects.get(tu)) { const raw = await decodeStream(doc.objects.get(tu));
      if (raw) maps[m[1]] = parseCMap(latin1(raw)); }
  }
  return maps;
}
const WINANSI = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡',
  0x88: 'ˆ', 0x89: '‰', 0x8A: 'Š', 0x8B: '‹', 0x8C: 'Œ', 0x8E: 'Ž', 0x91: '‘', 0x92: '’',
  0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9A: 'š',
  0x9B: '›', 0x9C: 'œ', 0x9E: 'ž', 0x9F: 'Ÿ' };
function decodeShown(bytes, cmap) {
  if (cmap && cmap.size) { // two-byte codes first, then one-byte
    let out = '', i = 0;
    while (i < bytes.length) {
      const two = i + 1 < bytes.length ? ((bytes[i] << 8) | bytes[i + 1]).toString(16).toUpperCase().padStart(4, '0') : '';
      const one = bytes[i].toString(16).toUpperCase().padStart(2, '0');
      if (two && cmap.has(two)) { out += cmap.get(two); i += 2; }
      else if (cmap.has(one)) { out += cmap.get(one); i++; }
      else { out += WINANSI[bytes[i]] || String.fromCharCode(bytes[i]); i++; }
    }
    return out;
  }
  if (bytes[0] === 254 && bytes[1] === 255) { let s = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode(bytes[i] * 256 + bytes[i + 1]); return s; }
  return [...bytes].map(b => WINANSI[b] || String.fromCharCode(b)).join('');
}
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
async function extractText(doc) {
  const pages = [];
  for (const page of doc.pages) {
    const maps = await fontMaps(doc, page);
    let contents = valueOf(page.dict, 'Contents'), refs = [];
    if (contents) { const ms = [...contents.matchAll(refRe)];
      refs = ms.length ? ms.map(m => m[1] + ' ' + m[2]) : []; }
    let out = '', font = null;
    for (const ref of refs) {
      const o = doc.objects.get(ref); if (!o) continue;
      const raw = await decodeStream(o); if (!raw) continue;
      const s = latin1(raw); let i = 0, lastStr = null;
      while (i < s.length) {
        const c = s[i];
        if (c === '(') { const [b, ni] = literalBytes(s, i); lastStr = b; i = ni; continue; }
        if (c === '<' && s[i + 1] !== '<') { const e = s.indexOf('>', i); if (e < 0) break;
          const hex = s.slice(i + 1, e).replace(/\s/g, '');
          const b = new Uint8Array(Math.ceil(hex.length / 2));
          for (let j = 0; j < b.length; j++) b[j] = parseInt(hex.substr(j * 2, 2).padEnd(2, '0'), 16);
          lastStr = b; i = e + 1; continue; }
        const word = /^[^\s<>\[\]()/%]+/.exec(s.slice(i));
        if (word) { const w = word[0];
          if (w === 'Tf') { const before = s.slice(Math.max(0, i - 40), i);
            const fm = /\/([^\s<>\[\]()/%]+)\s+[\d.]+\s*$/.exec(before); if (fm) font = fm[1]; }
          else if ((w === 'Tj' || w === "'" || w === '"') && lastStr) {
            if (w !== 'Tj' && out && !out.endsWith('\n')) out += '\n';
            out += decodeShown(lastStr, maps[font]); lastStr = null; }
          else if (w === 'TJ') { /* strings were collected below via lastStr chain */ }
          else if (w === 'Td' || w === 'TD' || w === 'T*' || w === 'ET') { if (out && !out.endsWith('\n')) out += '\n'; }
          i += w.length; continue; }
        if (c === '[') { // TJ array: strings and kerning numbers
          let j = i + 1, depth = 1, text = '';
          while (j < s.length && depth) {
            if (s[j] === '(') { const [b, ni] = literalBytes(s, j); text += decodeShown(b, maps[font]); j = ni; continue; }
            if (s[j] === '<' && s[j + 1] !== '<') { const e = s.indexOf('>', j); if (e < 0) break;
              const hex = s.slice(j + 1, e).replace(/\s/g, '');
              const b = new Uint8Array(Math.ceil(hex.length / 2));
              for (let k = 0; k < b.length; k++) b[k] = parseInt(hex.substr(k * 2, 2).padEnd(2, '0'), 16);
              text += decodeShown(b, maps[font]); j = e + 1; continue; }
            const num = /^-?\d+(?:\.\d+)?/.exec(s.slice(j));
            if (num) { if (parseFloat(num[0]) < -180 && text && !text.endsWith(' ')) text += ' '; j += num[0].length; continue; }
            if (s[j] === '[') depth++; else if (s[j] === ']' && !--depth) { j++; break; }
            j++; }
          lastStr = null; out += text; i = j; continue; }
        i++;
      }
    }
    pages.push(out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim());
  }
  return pages;
}

// ---------- embedded images ----------
async function extractImages(doc) {
  const imgs = [];
  for (const o of doc.objects.values()) {
    const d = dictOf(o.body);
    if (nameOf(d, 'Subtype') !== 'Image' || !o.stream) continue;
    const w = numOf(d, 'Width') || 0, h = numOf(d, 'Height') || 0, filter = valueOf(d, 'Filter') || '';
    if (/DCTDecode/.test(filter)) imgs.push({ width: w, height: h, ext: 'jpg', type: 'image/jpeg', data: o.stream });
    else if (/FlateDecode/.test(filter) && (numOf(d, 'BitsPerComponent') || 8) === 8 &&
             /DeviceRGB/.test(valueOf(d, 'ColorSpace') || '') && typeof document !== 'undefined') {
      const raw = await decodeStream(o); if (!raw || raw.length < w * h * 3) continue;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const ctx = cv.getContext('2d'), id = ctx.createImageData(w, h);
      for (let i = 0, j = 0; i < w * h; i++, j += 3) { id.data[i * 4] = raw[j]; id.data[i * 4 + 1] = raw[j + 1];
        id.data[i * 4 + 2] = raw[j + 2]; id.data[i * 4 + 3] = 255; }
      ctx.putImageData(id, 0, 0);
      const blob = await new Promise(r => cv.toBlob(r, 'image/png'));
      if (blob) imgs.push({ width: w, height: h, ext: 'png', type: 'image/png', data: new Uint8Array(await blob.arrayBuffer()) });
    }
  }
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
function textPages(text, title) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
    .replace(/[^\x20-\x7E]/g, '?');
  const lines = [];
  for (const para of String(text).split(/\r?\n/)) {
    if (!para.trim()) { lines.push(''); continue; }
    let line = '';
    for (const word of para.split(/\s+/)) { if ((line + ' ' + word).trim().length > 92) { lines.push(line.trim()); line = word; }
      else line += ' ' + word; }
    lines.push(line.trim());
  }
  const specs = [];
  for (let i = 0; i < Math.max(1, lines.length); i += 46) {
    const chunk = lines.slice(i, i + 46);
    specs.push({ width: 595, height: 842,
      content: 'BT /F1 11 Tf 14.5 TL 56 786 Td ' + chunk.map(l => '(' + esc(l) + ') Tj T*').join(' ') + ' ET',
      resources: '<< /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >>' });
  }
  return specs;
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

const api = { parse, build, pagesOf, extractText, extractImages, imagePage, textPages, zip, decodeStream };
if (typeof window !== 'undefined') window.EDPDF = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
