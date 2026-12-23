// PDFDraft: what a page says and where. Walks the drawing orders of a page (ISO 32000, 9.4) and returns every piece of text
// with its place, size, colour and font, and every picture with the size it is shown at. Taking words off a page rewrites
// the orders themselves, so the old words are gone from the file, not hidden under a box.
(() => {
'use strict';
const P = globalThis.EDPDF; if (!P) return;
const { dictOf, valueOf, refOf, nameOf, numOf, bodyOf, literalBytes, latin1, bytesOf } = P;
const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const isRef = v => { const r = v && /^\s*(\d+)\s+(\d+)\s+R\s*$/.exec(v); return r ? r[1] + ' ' + r[2] : null; };
const deref = (doc, v) => { for (let i = 0; i < 8; i++) { const r = isRef(v); if (!r) return v || ''; v = bodyOf(doc, r); } return v || ''; };
const sub = (doc, d, key) => deref(doc, valueOf(d, key));

// ---------- the orders of a page, one by one, with where each starts and ends ----------
function* orders(s) {
  let i = 0, args = [], from = -1; const n = s.length, dl = /[\s<>\[\]()\/%]/;
  const value = () => { const c = s[i];
    if (c === '(') { const [b, e] = literalBytes(s, i); i = e; return { s: b }; }
    if (c === '<' && s[i + 1] === '<') { const d = dictOf(s.slice(i, i + 20000)); i += d.length || 2; return { d }; }
    if (c === '<') { const e = s.indexOf('>', i), h = s.slice(i + 1, e < 0 ? n : e).replace(/\s/g, ''); i = e < 0 ? n : e + 1; return { s: Uint8Array.from({ length: Math.ceil(h.length / 2) }, (_, k) => parseInt(h.substr(k * 2, 2).padEnd(2, '0'), 16)) }; }
    if (c === '[') { i++; const l = []; while (i < n) { if (/\s/.test(s[i])) { i++; continue; } if (s[i] === ']') { i++; break; } const v = value(); if (v === undefined) { i++; continue; } l.push(v); } return { a: l }; }
    if (c === '/') { let j = i + 1; while (j < n && !dl.test(s[j])) j++; const v = s.slice(i + 1, j).replace(/#([0-9A-Fa-f]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16))); i = j; return { n: v }; }
    let j = i; while (j < n && !dl.test(s[j])) j++; if (j === i) return undefined; const w = s.slice(i, j); i = j; const f = /^[+-]*\.?\d/.test(w) ? parseFloat(w.replace(/^[+-]*-/, '-')) : NaN; return isNaN(f) ? { o: w } : f; };
  while (i < n) {
    const c = s[i]; if (c <= ' ') { i++; continue; } if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    const start = i, v = value(); if (v === undefined) { i++; continue; } if (from < 0) from = start;
    if (v && v.o !== undefined && !['true', 'false', 'null'].includes(v.o)) {
      if (v.o === 'BI') { const e = /[\s]EI(?=[\s]|$)/g; const id = s.indexOf('ID', i); e.lastIndex = id < 0 ? i : id + 3; const m = e.exec(s); i = m ? m.index + 3 : n; yield { op: 'BI', args: [], start: from, end: i }; }
      else yield { op: v.o, args, start: from, end: i };
      args = []; from = -1; } else args.push(v);
  }
}

// ---------- fonts: how wide every code is, and the letter it stands for ----------
const NAMED = { space: ' ', period: '.', comma: ',', colon: ':', semicolon: ';', hyphen: '-', minus: '−', endash: '–', emdash: '—', quoteright: '’', quoteleft: '‘', quotesingle: "'", quotedbl: '"', quotedblleft: '“', quotedblright: '”', parenleft: '(', parenright: ')', bracketleft: '[', bracketright: ']', braceleft: '{', braceright: '}', slash: '/', backslash: '\\', bar: '|', underscore: '_', ampersand: '&', at: '@', numbersign: '#', dollar: '$', percent: '%', plus: '+', equal: '=', less: '<', greater: '>', question: '?', exclam: '!', asterisk: '*', bullet: '•', ellipsis: '…', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', fi: 'fi', fl: 'fl', ff: 'ff', ffi: 'ffi', ffl: 'ffl', copyright: '©', registered: '®', trademark: '™', degree: '°', Euro: '€', sterling: '£', section: '§', nbspace: ' ', eacute: 'é', egrave: 'è', ecircumflex: 'ê', agrave: 'à', acircumflex: 'â', aacute: 'á', adieresis: 'ä', odieresis: 'ö', udieresis: 'ü', ccedilla: 'ç', ntilde: 'ñ', germandbls: 'ß', oacute: 'ó', iacute: 'í', uacute: 'ú' };
const named = g => NAMED[g] || (g.length === 1 ? g : /^uni[0-9A-F]{4}/.test(g) ? String.fromCharCode(parseInt(g.slice(3, 7), 16)) : /^u[0-9A-F]{4,6}$/.test(g) ? String.fromCodePoint(parseInt(g.slice(1), 16)) : '');
const HELV = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
async function font(doc, v) {
  const key = isRef(v) || v, box = doc.fontBox ||= new Map(); if (box.has(key)) return box.get(key);
  const d = dictOf(deref(doc, v)), f = { name: (nameOf(d, 'BaseFont') || '').replace(/^[A-Z]{6}\+/, ''), two: nameOf(d, 'Subtype') === 'Type0', w: new Map(), dw: 0, map: null, enc: new Map(), t3: nameOf(d, 'Subtype') === 'Type3' }; box.set(key, f);
  const tu = refOf(d, 'ToUnicode'); if (tu && doc.objects.get(tu)) { const raw = await P.decodeStream(doc.objects.get(tu)); if (raw) f.map = P.parseCMap(latin1(raw)); }
  if (f.two) { const df = dictOf(deref(doc, (sub(doc, d, 'DescendantFonts').match(/\d+\s+\d+\s+R|<<[\s\S]*>>/) || [''])[0])); f.dw = numOf(df, 'DW') ?? 1000; f.identity = /^Identity/.test(nameOf(d, 'Encoding') || '');
    const l = (sub(doc, df, 'W').match(/\[|\]|-?[\d.]+/g) || []).slice(1, -1); for (let i = 0; i < l.length;) { const a = +l[i]; if (l[i + 1] === '[') { let k = a; i += 2; while (l[i] !== ']' && i < l.length) f.w.set(k++, +l[i++]); i++; } else { for (let k = a; k <= +l[i + 1] && k - a < 70000; k++) f.w.set(k, +l[i + 2]); i += 3; } }
  } else { const fc = numOf(d, 'FirstChar') || 0, l = (sub(doc, d, 'Widths').match(/-?[\d.]+/g) || []).map(Number); l.forEach((w, i) => f.w.set(fc + i, w));
    if (!l.length) { if (/Courier/i.test(f.name)) f.dw = 600; else for (let i = 0; i < HELV.length; i++) f.w.set(32 + i, HELV[i] * (/Times/i.test(f.name) ? .92 : 1)); f.dw ||= 556; } else f.dw = numOf(dictOf(sub(doc, d, 'FontDescriptor')), 'MissingWidth') || 0;
    if (f.t3) f.k = ((sub(doc, d, 'FontMatrix').match(/-?[\d.]+/g) || [])[0] || .001) * 1000;
    const e = sub(doc, d, 'Encoding'), diff = valueOf(e, 'Differences'); if (diff) { let c = 0; for (const t of deref(doc, diff).match(/\/[^\s\/\[\]]+|\d+/g) || []) if (t[0] === '/') f.enc.set(c++, named(t.slice(1))); else c = +t; } }
  const fd = numOf(dictOf(sub(doc, f.two ? dictOf(deref(doc, (sub(doc, d, 'DescendantFonts').match(/\d+\s+\d+\s+R/) || [''])[0])) : d, 'FontDescriptor')), 'Flags') || 0;
  f.bold = /bold|black|heavy|semibold|demi/i.test(f.name) || !!(fd & 262144); f.italic = /italic|oblique/i.test(f.name) || !!(fd & 64); f.serif = !!(fd & 2) || /times|serif|georgia|garamond|naskh|amiri/i.test(f.name) && !/sans/i.test(f.name); f.mono = !!(fd & 1) || /courier|mono|consol/i.test(f.name);
  const up = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
  f.codes = b => { const l = []; if (f.two) { for (let i = 0; i + 1 < b.length; i += 2) { const c = b[i] << 8 | b[i + 1]; l.push({ c, w: f.w.get(c) ?? f.dw, u: f.map?.get(up(c, 4)) ?? '' }); } }
    else for (const c of b) l.push({ c, one: 1, w: (f.w.get(c) ?? f.dw) * (f.k || 1), u: f.map?.get(up(c, 2)) ?? (f.enc.has(c) ? f.enc.get(c) : P.WINANSI[c] || String.fromCharCode(c)) }); return l; };
  f.back = () => { if (f.inv) return f.inv; const m = new Map(); if (f.two) { if (f.map) for (const [k, u] of f.map) if (u.length === 1 && k.length === 4 && !m.has(u)) m.set(u, [parseInt(k.slice(0, 2), 16), parseInt(k.slice(2), 16)]); }
    else for (let c = 32; c < 256; c++) { if (f.w.size && !f.w.has(c)) continue; if ((f.w.get(c) ?? 0) === 0) continue; const u = f.codes([c])[0].u; if (u && u.length === 1 && !m.has(u)) m.set(u, [c]); } return f.inv = m; };
  return f;
}
const hexc = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
const colour = a => { a = a.filter(x => typeof x === 'number'); return a.length === 1 ? hexc([a[0], a[0], a[0]]) : a.length === 3 ? hexc(a) : a.length === 4 ? hexc([0, 1, 2].map(i => (1 - a[i]) * (1 - a[3]))) : null; };

async function contentOf(doc, page) {
  let c = valueOf(page.dict, 'Contents') || ''; const r = isRef(c); if (r && /^\s*\[/.test(bodyOf(doc, r))) c = bodyOf(doc, r);
  const l = []; for (const m of c.matchAll(/(\d+)\s+(\d+)\s+R/g)) { const o = doc.objects.get(m[1] + ' ' + m[2]), b = o && await P.decodeStream(o); if (b) l.push(b, new Uint8Array([10])); } return latin1(P.concat(l));
}
/** Everything on a page: { source, runs, images }. A run: { text, x, y, w, size, angle, color, font, at: [start, end], op, adv }. Places are in the page as it is seen, from its bottom left corner. */
async function read(doc, page) {
  const fr = P.frame(page), [a, b, c, d, e, f] = fr.m, det = a * d - b * c, inv = [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det], runs = [], images = [], source = await contentOf(doc, page);
  const walk = async (src, res, ctm, deep) => {
    const fonts = sub(doc, res, 'Font'), xo = sub(doc, res, 'XObject'), stack = [];
    let say = null, depth = 0, said = -1; // words a drawing stands for (ActualText)
     let g = { ctm, f: null, size: 0, tc: 0, tw: 0, tz: 1, tl: 0, ts: 0, tr: 0, col: '#000000' }, tm = [1, 0, 0, 1, 0, 0], tlm = tm;
    const line = (x, y) => { tm = tlm = mul([1, 0, 0, 1, x, y], tlm); };
    const show = (items, o) => { if (!g.f) return; const first = tm; let x = 0, text = '', chars = [], raw = 0;
      for (const it of items) { if (typeof it === 'number') { const v = -it / 1000 * g.size; raw += v; if (v > g.size * .2 && text && !text.endsWith(' ')) text += ' '; x += v * g.tz; continue; } if (!it.s) continue;
        for (const k of g.f.codes(it.s)) { if (say !== null) { k.u = say; say = ''; } else if (k.u === '\u200b') k.u = ''; const w = k.w / 1000 * g.size + g.tc + (k.one && k.c === 32 ? g.tw : 0); chars.push({ u: k.u, x: x, w: w * g.tz }); text += k.u; raw += w; x += w * g.tz; } }
      const m = mul(first, g.ctm), p0 = at(m, 0, 0), p1 = at(m, x, 0), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), h = Math.hypot(m[2], m[3]), k = x ? len / Math.abs(x) : 1;
      if (chars.length) runs.push({ text, x: p0[0], y: p0[1], w: len, size: g.size * h, angle: Math.atan2(m[1], m[0]), color: g.col, font: g.f, res: g.fn, hidden: g.tr === 3 || g.tr === 7, chars: chars.map(q => ({ u: q.u, x: q.x * k, w: q.w * k })), at: deep ? null : [o.start, o.end], op: o.op, adv: raw, ps: g.size, args: o.args });
      tm = mul([1, 0, 0, 1, x, 0], tm); };
    for (const o of orders(src)) { const q = o.args, n = i => typeof q[i] === 'number' ? q[i] : 0;
      switch (o.op) {
        case 'q': stack.push({ ...g }); break; case 'Q': if (stack.length) g = stack.pop(); break;
        case 'cm': g.ctm = mul([n(0), n(1), n(2), n(3), n(4), n(5)], g.ctm); break;
        case 'BMC': depth++; break; case 'BDC': { depth++; const m = q[1]?.d && /\/ActualText\s*(\(|<)/.exec(q[1].d); if (m) { said = depth; say = P.pdfString(valueOf(q[1].d, 'ActualText')); } break; } case 'EMC': if (depth === said) { say = null; said = -1; } depth--; break;
        case 'BT': tm = tlm = [1, 0, 0, 1, 0, 0]; break;
        case 'Tf': { g.fn = q[0]?.n; g.size = n(1); const v = g.fn !== undefined && valueOf(fonts, g.fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); g.f = v ? await font(doc, v) : null; break; }
        case 'Tc': g.tc = n(0); break; case 'Tw': g.tw = n(0); break; case 'Tz': g.tz = n(0) / 100; break; case 'TL': g.tl = n(0); break; case 'Ts': g.ts = n(0); break; case 'Tr': g.tr = n(0); break;
        case 'Td': line(n(0), n(1)); break; case 'TD': g.tl = -n(1); line(n(0), n(1)); break; case 'Tm': tm = tlm = [n(0), n(1), n(2), n(3), n(4), n(5)]; break; case 'T*': line(0, -g.tl); break;
        case 'Tj': show(q, o); break; case 'TJ': show(q[0]?.a || [], o); break; case "'": line(0, -g.tl); show(q, o); break; case '"': g.tw = n(0); g.tc = n(1); line(0, -g.tl); show(q.slice(2), o); break;
        case 'g': case 'rg': case 'k': case 'sc': case 'scn': { const k = colour(q); if (k) g.col = k; break; } case 'cs': g.col = '#000000'; break;
        case 'Do': { const ref = q[0] && refOf(xo, q[0].n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), ob = ref && doc.objects.get(ref); if (!ob) break; const xd = dictOf(ob.body), kind = nameOf(xd, 'Subtype');
          if (kind === 'Image') { const m = g.ctm, pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(p => at(m, ...p)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); images.push({ ref, x: Math.min(...xs), y: Math.min(...ys), w: Math.hypot(m[0], m[1]), h: Math.hypot(m[2], m[3]), bw: Math.max(...xs) - Math.min(...xs), bh: Math.max(...ys) - Math.min(...ys), flip: m[3] < 0 }); }
          else if (kind === 'Form' && deep < 6) { const b = await P.decodeStream(ob); if (b) { const mx = (sub(doc, xd, 'Matrix').match(/-?[\d.]+/g) || []).map(Number); await walk(latin1(b), sub(doc, xd, 'Resources') || res, mx.length === 6 ? mul(mx, g.ctm) : g.ctm, deep + 1); } } break; } } }
  };
  await walk(source, dictOf(deref(doc, valueOf(page.dict, 'Resources') || page.inherited.Resources)), inv, 0);
  return { source, runs, images, w: fr.w, h: fr.h };
}
/** The runs put together into lines a person would point at: { x, y, w, size, runs, text }. */
const AL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/;
/** Letters left to right on the paper, back into the order they are read. */
function reading(s) { if (!AL.test(s)) return s; s = s.normalize('NFKC'); const rtl = (s.match(/[\u0590-\u08FF]/g) || []).length >= (s.match(/[A-Za-z]/g) || []).length;
  const parts = s.match(/[\u0590-\u08FF]+(?:[\s\u060C\u061B\u061F.,:!?()\-«»"']+(?=[\u0590-\u08FF])[\u0590-\u08FF]+)*|[^\u0590-\u08FF]+/g) || [s], flip = p => [...p].reverse().join('').replace(/[()«»]/g, c => ({ '(': ')', ')': '(', '«': '»', '»': '«' }[c]));
  if (!rtl) return parts.map(p => AL.test(p) ? flip(p) : p).join('');
  return parts.reverse().map(p => { if (AL.test(p)) return flip(p); const a = /^[^\p{L}\p{N}]*/u.exec(p)[0], z = p.length > a.length ? /[^\p{L}\p{N}]*$/u.exec(p)[0] : ''; return flip(z) + p.slice(a.length, p.length - z.length) + flip(a); }).join(''); }
function lines(runs, gap = 1.1) {
  const out = []; for (const r of runs) { if (!r.w && !r.text.trim()) continue; const c = Math.cos(r.angle), s = Math.sin(r.angle), u = r.x * c + r.y * s, v = -r.x * s + r.y * c;
    const l = out.findLast(l => Math.abs(l.angle - r.angle) < .02 && Math.abs(l.v - v) < Math.max(l.size, r.size) * .3 && r.size / l.size < 2.2 && l.size / r.size < 2.2 && u - l.u1 < Math.max(l.size, r.size) * gap && u + r.w - l.u0 > -Math.max(l.size, r.size) * gap);
    if (l) { l.runs.push({ r, u }); l.u0 = Math.min(l.u0, u); l.u1 = Math.max(l.u1, u + r.w); if (r.size > l.size) l.size = r.size; } else out.push({ angle: r.angle, v, u0: u, u1: u + r.w, size: r.size, runs: [{ r, u }] }); }
  return out.map(l => { const cs = l.runs.flatMap(({ r, u }) => r.chars.map(q => ({ u: q.u, x: u + q.x, w: q.w }))).sort((a, b) => a.x - b.x); let t = '', end = null; const xs = []; // t is the line as it lies on the paper; xs holds where each letter of it starts and ends
    const add = (c, x0, x1) => { for (let i = 0; i < c.length; i++) xs.push([x0 + (x1 - x0) * i / c.length, x0 + (x1 - x0) * (i + 1) / c.length]); t += c; };
    for (const q of cs) { if (end !== null && q.x - end > l.size * .16 && !t.endsWith(' ') && !/^\s/.test(q.u)) add(' ', end, q.x); let c = AL.test(q.u) ? q.u.normalize('NFKC') : q.u; if (c.length > 1 && AL.test(c)) c = [...c].reverse().join(''); add(c, q.x, q.x + q.w); end = Math.max(end ?? -1e9, q.x + q.w); }
    const c = Math.cos(l.angle), s = Math.sin(l.angle), f = l.runs.map(q => q.r).sort((a, b) => b.w - a.w)[0]; return { x: l.u0 * c - l.v * s, y: l.u0 * s + l.v * c, w: l.u1 - l.u0, u0: l.u0, size: l.size, angle: l.angle, runs: l.runs.map(q => q.r), paper: t, xs, text: reading(t).replace(/\s+/g, ' ').trim(), color: f.color, font: f.font, res: f.res }; }).filter(l => l.text);
}
/** Where q is written in a line: [{ x, w }], measured along the line from its start. Letters are compared without case, tashkeel or kinds of alef. */
const plain = s => s.toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
function find(l, q) { q = plain(q.normalize('NFKC').trim()).replace(/[\u064B-\u065F\u0670\u0640]/g, ''); if (!q) return []; const keep = [], t = plain(l.paper); let clean = ''; for (let i = 0; i < t.length; i++) if (!/[\u064B-\u065F\u0670\u0640]/.test(t[i])) { clean += t[i]; keep.push(i); }
  const out = [], look = AL.test(q) ? reading(q) : q; for (let i = clean.indexOf(look); i >= 0; i = clean.indexOf(look, i + look.length)) { const a = l.xs[keep[i]], b = l.xs[keep[i + look.length - 1]]; out.push({ x: a[0] - l.u0, w: b[1] - a[0] }); } return out; }
/** The words of a line in the order they are read: { t, x, w }. */
function words(l) { const out = []; for (const m of l.paper.matchAll(/\S+/g)) { const a = l.xs[m.index], b = l.xs[m.index + m[0].length - 1]; out.push({ t: reading(m[0]), x: a[0] - l.u0, w: b[1] - a[0] }); } const rtl = AL.test(l.paper) && (l.paper.match(/[\u0590-\u08FF]/g) || []).length >= (l.paper.match(/[A-Za-z]/g) || []).length; return rtl ? out.reverse() : out; }
/** The page's orders without these runs: what they said is gone, and what follows them stays where it was. */
function without(source, runs) {
  let s = source; for (const r of runs.filter(r => r.at).sort((a, b) => b.at[0] - a.at[0])) { const move = r.ps ? '[' + (-r.adv / r.ps * 1000).toFixed(3) + '] TJ' : '', n = i => typeof r.args[i] === 'number' ? r.args[i] : 0;
    s = s.slice(0, r.at[0]) + (r.op === "'" ? 'T* ' : r.op === '"' ? n(0) + ' Tw ' + n(1) + ' Tc T* ' : '') + move + s.slice(r.at[1]); } return bytesOf(s); }
/** A picture of the file as { w, h, kind: 'jpeg' | 'rgba' | '', data, alpha: ref } */
async function picture(doc, ref) {
  const o = doc.objects.get(ref), d = dictOf(o.body), w = numOf(d, 'Width') || 0, h = numOf(d, 'Height') || 0, got = await P.decodeStream(o, { image: true }), alpha = refOf(d, 'SMask'), bits = numOf(d, 'BitsPerComponent') || 8, none = { w, h, kind: '', alpha, bytes: o.stream?.length || 0 };
  if (!got || valueOf(d, 'ImageMask') === 'true' || !w || !h) return none; const cs = deref(doc, valueOf(d, 'ColorSpace')) || '', icc = /ICCBased\s+(\d+\s+\d+)\s+R/.exec(cs), n = /DeviceRGB|CalRGB/.test(cs) && !/Indexed/.test(cs) ? 3 : /DeviceGray|CalGray/.test(cs) && !/Indexed/.test(cs) ? 1 : /DeviceCMYK/.test(cs) && !/Indexed/.test(cs) ? 4 : icc && !/Indexed/.test(cs) ? numOf(dictOf(bodyOf(doc, icc[1].replace(/\s+/, ' '))), 'N') || 3 : 0;
  if (/DCT/.test(got.kind)) return n === 4 || (n && valueOf(d, 'Decode')) ? none : { ...none, kind: 'jpeg', data: got.data }; if (got.kind !== 'raw') return none;
  const px = new Uint8ClampedArray(w * h * 4), b = got.data; let look = null, comps = n;
  if (/Indexed/.test(cs)) { const m = /Indexed\s*(\/\w+|\d+\s+\d+\s+R|\[[^\]]*\])\s*\d+\s*([\s\S]*?)\]?\s*$/.exec(cs); if (!m || /CMYK/.test(m[1])) return none; const t = m[2].trim(), r = isRef(t); look = r ? await P.decodeStream(doc.objects.get(r)) : t[0] === '(' ? literalBytes(t, 0)[0] : Uint8Array.from((t.match(/[0-9a-f]{2}/gi) || []).map(x => parseInt(x, 16))); if (!look) return none; comps = 1; const base = deref(doc, m[1]); look.gray = /Gray/.test(base); }
  if (!comps || ![1, 2, 4, 8].includes(bits)) return none; const row = Math.ceil(w * comps * bits / 8), top = (1 << bits) - 1, dec = (deref(doc, valueOf(d, 'Decode')).match(/[\d.]+/g) || []).map(Number), flip = dec[0] === 1 && dec[1] === 0; if (b.length < row * (h - 1)) return none;
  const v = (y, i) => bits === 8 ? b[y * row + i] : b[y * row + (i * bits >> 3)] >> 8 - bits - (i * bits & 7) & top;
  for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j += 4) { if (look) { const q = v(y, x), k = look.gray ? 1 : 3; px[j] = look[q * k]; px[j + 1] = look[q * k + (k > 1)]; px[j + 2] = look[q * k + (k > 1) * 2]; } else if (comps === 1) { const q = v(y, x) * 255 / top; px[j] = px[j + 1] = px[j + 2] = flip ? 255 - q : q; } else if (comps === 3) for (let k = 0; k < 3; k++) px[j + k] = v(y, x * 3 + k) * 255 / top; else { const K = 1 - v(y, x * 4 + 3) / top; for (let k = 0; k < 3; k++) px[j + k] = 255 * (1 - v(y, x * 4 + k) / top) * K; } px[j + 3] = 255; }
  return { ...none, kind: 'rgba', data: px };
}
Object.assign(P, { read, lines, find, words, without, picture, reading });
if (typeof module !== 'undefined' && module.exports) module.exports = P;
})();
