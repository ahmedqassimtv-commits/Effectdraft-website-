// PDFDraft: writes real text into a PDF, in Arabic and English. HarfBuzz joins the letters (the same engine as FotoDraft and
// Draft Core), and the Thmanyah font goes into the file whole, so the words can be selected, searched and copied anywhere.
const V = new URL('../vendor/type/', import.meta.url).href;
let lib = null; const start = () => lib ||= import(V + 'type.min.mjs').then(m => ({ hb: m.hb, bidi: m.bidi() }));
const files = new Map(), P = () => window.EDPDF;
async function face(name) {
  if (!files.has(name)) files.set(name, (async () => { const { hb } = await start(), r = await fetch(`${V}fonts/${name}.ttf`); if (!r.ok) throw new Error('font ' + r.status); const buf = await r.arrayBuffer(), d = new DataView(buf);
    let cff = null; for (let i = 0; i < d.getUint16(4); i++) { const o = 12 + i * 16; if (d.getUint32(o) === 0x43464620) cff = new Uint8Array(buf, d.getUint32(o + 8), d.getUint32(o + 12)); }
    const f = new hb.Font(new hb.Face(new hb.Blob(buf), 0)), e = f.hExtents(); return { name, hb: f, cff, upem: f.face.upem || 1000, asc: e.ascender, desc: e.descender, has: new Set(f.face.collectUnicodes()) }; })());
  return files.get(name);
}
const nameFor = ({ bold, serif } = {}) => (serif ? 'thmanyahserifdisplay' : 'thmanyahsans') + (bold ? '-Bold' : '-Regular');
const rtlOf = s => { const m = /[A-Za-z\u00C0-\u024F\u0590-\u08FF]/.exec(s); return !!m && /[\u0590-\u08FF]/.test(m[0]); };
/** One pen for one new file. text() gives the page orders; done() gives the shared font objects for build({ shared }). */
async function pen() {
  const { hb, bidi } = await start(), used = new Map(), key = n => { if (!used.has(n)) used.set(n, { id: used.size, glyphs: new Map() }); return used.get(n); };
  async function shape(s, font) { const f = await face(font), out = []; s = s.replace(/[\t\u00A0]/g, ' ').replace(/[^\S ]+/g, ' ').replace(/\p{C}/gu, c => /[\u200c-\u200f]/.test(c) ? c : ''); if (!s) return { f, g: [], w: 0 };
    s = [...s].map(c => c === ' ' || f.has.has(c.codePointAt(0)) || /[\u200c-\u200f]/.test(c) ? c : '?').join('');
    const lv = bidi.getEmbeddingLevels(s, 'auto'), order = [], L = lv.levels; let i = 0; while (i < s.length) { let j = i + 1; while (j < s.length && L[j] === L[i]) j++; order.push([i, j, L[i]]); i = j; }
    const top = Math.max(...order.map(r => r[2])), low = Math.min(...order.map(r => r[2] | 1)); for (let k = top; k >= low; k--) for (let a = 0; a < order.length;) { if (order[a][2] < k) { a++; continue; } let b = a; while (b < order.length && order[b][2] >= k) b++; order.splice(a, b - a, ...order.slice(a, b).reverse()); a = b; }
    let w = 0; for (const [a, b, lev] of order) { const q = new hb.Buffer(); q.addText(s, a, b - a); q.setDirection(lev & 1 ? hb.Direction.RTL : hb.Direction.LTR); q.guessSegmentProperties(); q.setClusterLevel(1); hb.shape(f.hb, q, []);
      const gi = q.getGlyphInfos(), gp = q.getGlyphPositions(), starts = [...new Set(gi.map(v => v.cluster))].sort((x, y) => x - y);
      gi.forEach((v, n) => { const c = v.cluster, end = starts.find(x => x > c) ?? b, first = gi.findIndex(x => x.cluster === c) === n; out.push({ g: v.codepoint, a: gp[n].xAdvance, dx: gp[n].xOffset, dy: gp[n].yOffset, u: first ? s.slice(c, end) : '', z: !gp[n].xAdvance }); w += gp[n].xAdvance; }); }
    return { f, g: out, w: w / f.upem }; }
  const width = async (s, size, font = nameFor()) => (await shape(s, font)).w * size;
  /** Orders that write s with its left end at (x, y). hidden: there to be found and copied, not seen. fit: squeezed or spread to this width. */
  async function text(s, x, y, size, { font = nameFor(), color = '#000000', hidden = false, fit = 0, turn = 0 } = {}) {
    const { f, g, w } = await shape(s, font); if (!g.length) return ''; const u = key(font), k = 1000 / f.upem, h = n => n.toString(16).padStart(4, '0'), rgb = [1, 3, 5].map(i => (parseInt(color.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
    // Marks over a letter (tashkeel) are drawn after the line and say nothing: browsers read a mark that sits higher than its
    // line as a line of its own, and a word with a shadda would copy, and be searched, broken in two.
    let body = '', rise = 0, arr = '', pen = 0; const marks = [], flush = () => { if (arr) body += `[${arr}] TJ `; arr = ''; }, put = (q, u8) => { if (!u.glyphs.has(q.g)) u.glyphs.set(q.g, { w: f.hb.glyphHAdvance(q.g) * k, u: u8 }); else if (!u.glyphs.get(q.g).u && u8) u.glyphs.get(q.g).u = u8; };
    for (let i = 0; i < g.length; i++) { const q = g[i]; if (q.z) { marks.push([pen + q.dx, q]); put(q, '\u200b'); continue; }
      put(q, q.u);
      if (q.dy !== rise) { flush(); rise = q.dy; body += (rise * size / f.upem).toFixed(2) + ' Ts '; } const own = u.glyphs.get(q.g).w; if (q.dx) arr += (-q.dx * k).toFixed(0) + ' '; arr += `<${h(q.g)}>`; const rest = own + q.dx * k - q.a * k; if (Math.abs(rest) > .5) arr += rest.toFixed(0) + ' '; pen += q.a; } flush();
    for (const [x, q] of marks) { const w = u.glyphs.get(q.g).w; body += `${(q.dy * size / f.upem).toFixed(2)} Ts [${((pen - x) * k).toFixed(0)} <${h(q.g)}>] TJ `; pen = x + w / k; }
    const c = Math.cos(turn).toFixed(4), n = Math.sin(turn).toFixed(4), tz = fit && w ? fit / (w * size) * 100 : 100;
    return `BT /EDF${u.id} ${size.toFixed(2)} Tf ${rgb} rg ${hidden ? '3 Tr ' : ''}${tz !== 100 ? tz.toFixed(2) + ' Tz ' : ''}${c} ${n} ${(-n).toFixed(4)} ${c} ${x.toFixed(2)} ${y.toFixed(2)} Tm ${body}ET\n`; }
  /** Words of one paragraph broken into lines no wider than max. */
  async function wrap(s, size, max, font) { const out = []; let line = ''; for (let word of s.split(/ +/)) { while (word.length > 1 && await width(word, size, font) > max) { let n = word.length; while (n > 1 && await width(word.slice(0, n), size, font) > max) n = Math.floor(n * .8) || 1; if (line) out.push(line); line = ''; out.push(word.slice(0, n)); word = word.slice(n); }
      const t = line ? line + ' ' + word : word; if (line && await width(t, size, font) > max) { out.push(line); line = word; } else line = t; } out.push(line); return out; }
  async function done() { // four objects for every font used: the font, its letters' widths, the file, and what each glyph says
    const shared = [], fonts = {}, C = P(); for (const [name, u] of used) { const f = await face(name), n = shared.length, gl = [...u.glyphs].sort((a, b) => a[0] - b[0]), file = await C.deflate(f.cff), ps = 'EDPDFD+' + name.replace(/^thmanyah/, 'Thmanyah').replace('sans', 'Sans').replace('serifdisplay', 'SerifDisplay'), k = 1000 / f.upem;
      const hx = s => { let o = ''; for (let i = 0; i < s.length; i++) o += s.charCodeAt(i).toString(16).padStart(4, '0'); return o; }, map = gl.filter(q => q[1].u);
      let cm = '/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /EDU def /CMapType 2 def 1 begincodespacerange <0000> <ffff> endcodespacerange\n'; for (let i = 0; i < map.length; i += 100) { const part = map.slice(i, i + 100); cm += `${part.length} beginbfchar\n${part.map(q => `<${q[0].toString(16).padStart(4, '0')}> <${hx(q[1].u)}>`).join('\n')}\nendbfchar\n`; } cm += 'endcmap end end';
      const box = `[${-200} ${Math.round(f.desc * k)} 1400 ${Math.round(f.asc * k)}]`;
      shared.push({ body: `<< /Type /Font /Subtype /Type0 /BaseFont /${ps} /Encoding /Identity-H /DescendantFonts [__SHARED${n + 1}__] /ToUnicode __SHARED${n + 4}__ >>` },
        { body: `<< /Type /Font /Subtype /CIDFontType0 /BaseFont /${ps} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /DW 500 /W [${gl.map(q => `${q[0]} [${+q[1].w.toFixed(1)}]`).join(' ')}] /FontDescriptor __SHARED${n + 2}__ >>` },
        { body: `<< /Type /FontDescriptor /FontName /${ps} /Flags 4 /FontBBox ${box} /ItalicAngle 0 /Ascent ${Math.round(f.asc * k)} /Descent ${Math.round(f.desc * k)} /CapHeight 700 /StemV ${/Bold|Black/.test(name) ? 140 : 80} /FontFile3 __SHARED${n + 3}__ >>` },
        { body: '<< /Subtype /CIDFontType0C /Filter /FlateDecode >>', stream: file }, { body: '<< >>', stream: C.bytesOf(cm) }); fonts['EDF' + u.id] = `__SHARED${n}__`; }
    return { shared, fonts }; }
  const height = async (font = nameFor()) => { const f = await face(font); return { asc: f.asc / f.upem, desc: -f.desc / f.upem }; };
  return { text, width, wrap, done, height };
}
window.EDPdfInk = { pen, nameFor, rtlOf };
