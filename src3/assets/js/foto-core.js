// FotoDraft on the web, part 1 of 4: the document. A tree of layers (pictures, text, shapes, adjustments, groups),
// each with its own place, mask, blend mode, opacity and fill; the drawing of that tree; the selection; the history.
// Pictures are never changed in place once they are in the history: a tool takes its own copy first (own()), so a
// history state is only a list of references and costs nothing for the layers that did not change.
// Blend modes the browser does not have, or draws differently, go through photo.wasm: Draft Core's own photo
// compositor (engine/photo), the same code as the desktop, so a picture is the same in both places.
(() => {
'use strict';
const root = document.querySelector('[data-foto]'); if (!root) return;
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), uid = () => Math.random().toString(36).slice(2, 9);
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const copy = c => { const n = mk(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FD = window.FD = { root, AR, T, clamp, uid, mk, copy, esc, doc: null, active: null, onMask: false, sel: null, lastSel: null, fg: '#000000', bg: '#ffffff', dirty: false };
const subs = {}; FD.on = (k, f) => (subs[k] ||= []).push(f); const emit = FD.emit = (k, v) => (subs[k] || []).forEach(f => f(v));
FD.vendor = new URL('../vendor/', document.currentScript.src).href;

// ---------- blend modes: name (as .psd files call it), label, the browser's own mode when it is the same, index in the engine ----------
const B = [['normal', T('Normal', 'عادي'), 'source-over', 0], ['dissolve', T('Dissolve', 'تبعثر'), null, 1], null,
  ['darken', T('Darken', 'تغميق'), 'darken', 2], ['multiply', T('Multiply', 'ضرب'), 'multiply', 3], ['color burn', T('Color Burn', 'حرق اللون'), null, 4], ['linear burn', T('Linear Burn', 'حرق خطي'), null, 5], ['darker color', T('Darker Color', 'اللون الأغمق'), null, 6], null,
  ['lighten', T('Lighten', 'تفتيح'), 'lighten', 7], ['screen', T('Screen', 'شاشة'), 'screen', 8], ['color dodge', T('Color Dodge', 'تفتيح اللون'), null, 9], ['linear dodge', T('Linear Dodge (Add)', 'تفتيح خطي (جمع)'), null, 10], ['lighter color', T('Lighter Color', 'اللون الأفتح'), null, 11], null,
  ['overlay', T('Overlay', 'تراكب'), 'overlay', 12], ['soft light', T('Soft Light', 'ضوء ناعم'), null, 13], ['hard light', T('Hard Light', 'ضوء قوي'), 'hard-light', 14], ['vivid light', T('Vivid Light', 'ضوء زاهي'), null, 15], ['linear light', T('Linear Light', 'ضوء خطي'), null, 16], ['pin light', T('Pin Light', 'ضوء نقطي'), null, 17], ['hard mix', T('Hard Mix', 'خلط حاد'), null, 18], null,
  ['difference', T('Difference', 'فرق'), 'difference', 19], ['exclusion', T('Exclusion', 'استبعاد'), null, 20], ['subtract', T('Subtract', 'طرح'), null, 21], ['divide', T('Divide', 'قسمة'), null, 22], null,
  ['hue', T('Hue', 'درجة اللون'), null, 23], ['saturation', T('Saturation', 'التشبّع'), null, 24], ['color', T('Color', 'اللون'), null, 25], ['luminosity', T('Luminosity', 'الإضاءة'), null, 26]];
FD.BLENDS = B; const BY = Object.fromEntries(B.filter(Boolean).map(b => [b[0], b])); FD.blendBy = BY;
const NEAR = { 'color burn': 'color-burn', 'linear burn': 'multiply', 'darker color': 'darken', 'color dodge': 'color-dodge', 'linear dodge': 'lighter', 'lighter color': 'lighten', 'soft light': 'soft-light', 'vivid light': 'hard-light', 'linear light': 'hard-light', 'pin light': 'hard-light', 'hard mix': 'hard-light', exclusion: 'exclusion', subtract: 'difference', divide: 'color-dodge', hue: 'hue', saturation: 'saturation', color: 'color', luminosity: 'luminosity' };
const FILLS = new Set(['color burn', 'linear burn', 'color dodge', 'linear dodge', 'vivid light', 'linear light', 'hard mix', 'difference']); // fill is not opacity in these

let X = null;
fetch(FD.vendor + 'effectdraft/photo.wasm').then(r => r.arrayBuffer()).then(async b => { const m = await WebAssembly.compile(b), imp = {};
  for (const i of WebAssembly.Module.imports(m)) (imp[i.module] ??= {})[i.name] = () => 0;
  X = (await WebAssembly.instantiate(m, imp)).exports; X._initialize?.(); FD.engine = true; if (FD.doc) render(); }).catch(e => { FD.engine = false; console.warn('photo engine', e); });
function engineBlend(ctx, src, sx, sy, mode, opacity, fill) { // draws src over ctx with one of the engine's modes
  const W = ctx.canvas.width, H = ctx.canvas.height, x0 = Math.max(0, sx), y0 = Math.max(0, sy), x1 = Math.min(W, sx + src.width), y1 = Math.min(H, sy + src.height), w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return; const n = w * h * 4, a = ctx.getImageData(x0, y0, w, h), b = src.getContext('2d').getImageData(x0 - sx, y0 - sy, w, h);
  const pa = X.qdp_alloc(n), pb = X.qdp_alloc(n), po = X.qdp_alloc(n); let m = new Uint8Array(X.memory.buffer); m.set(a.data, pa); m.set(b.data, pb);
  const p = X.qdp_new(); X.qdp_layer(p, -1, 0, pa, 0, 0, w, h, 1, 0, 1, 1, 0); X.qdp_layer(p, -1, 0, pb, 0, 0, w, h, 1, 0, opacity, fill, mode); X.qdp_flatten(p, 0, 0, w, h, po); X.qdp_delete(p);
  m = new Uint8Array(X.memory.buffer); a.data.set(m.subarray(po, po + n)); ctx.putImageData(a, x0, y0); [pa, pb, po].forEach(q => X.qdp_free(q));
}
function put(ctx, src, x, y, blend, opacity, fill = 1) {
  const b = BY[blend] || BY.normal, plain = b[2] && !(fill < 1 && FILLS.has(b[0]));
  if (plain || !X) { ctx.save(); ctx.globalAlpha = opacity * fill; ctx.globalCompositeOperation = b[2] || NEAR[b[0]] || 'source-over'; ctx.drawImage(src, x, y); ctx.restore(); }
  else engineBlend(ctx, src, x, y, b[3], opacity, fill);
}

// ---------- the tree ----------
const walk = FD.walk = (f, list = FD.doc.root, up = null) => { for (const n of list) { f(n, up, list); if (n.children) walk(f, n.children, n); } };
FD.find = id => { let r = null; walk(n => { if (n.id === id) r = n; }); return r; };
FD.where = n => { let r = null; walk((m, up, list) => { if (m === n) r = { up, list, i: list.indexOf(n) }; }); return r; };
FD.count = () => { let k = 0; walk(() => k++); return k; };
FD.node = o => Object.assign({ id: uid(), kind: 'pixel', name: T('Layer', 'طبقة'), visible: true, opacity: 1, fill: 1, blend: 'normal', clip: false, lock: false, x: 0, y: 0, canvas: null, rev: 0, mask: null, text: null, shape: null, adj: null, children: null, open: true, notes: null }, o);
FD.add = n => { const w = FD.active && FD.where(FD.active); if (!w) FD.doc.root.push(n); else if (FD.active.kind === 'group' && FD.active.open) FD.active.children.push(n); else w.list.splice(w.i + 1, 0, n); FD.active = n; FD.onMask = false; };
FD.touch = n => { n.rev = (n.rev || 0) + 1; };
FD.own = n => { n.canvas = copy(n.canvas); FD.touch(n); return n.canvas.getContext('2d'); };
FD.grow = (n, x0 = 0, y0 = 0, x1 = FD.doc.w, y1 = FD.doc.h) => { // its own copy, big enough for the rectangle
  const c = n.canvas, a = Math.min(n.x, x0), b = Math.min(n.y, y0), r = Math.max(n.x + c.width, x1), d = Math.max(n.y + c.height, y1), g = mk(r - a, d - b);
  g.getContext('2d').drawImage(c, n.x - a, n.y - b); n.canvas = g; n.x = a; n.y = b; FD.touch(n); return g.getContext('2d'); };
const boxes = new WeakMap();
FD.inked = n => { // the part of a layer that has something in it, in document pixels
  if (n.kind === 'group') { let r = null; walk(m => { if (m.kind === 'group' || !m.canvas) return; const b = FD.inked(m); if (b) r = r ? [Math.min(r[0], b[0]), Math.min(r[1], b[1]), Math.max(r[2], b[2]), Math.max(r[3], b[3])] : b; }, n.children, n); return r; }
  if (!n.canvas) return null; let k = boxes.get(n.canvas);
  if (!k || k.rev !== n.rev) { const { width: w, height: h } = n.canvas, d = new Uint32Array(n.canvas.getContext('2d').getImageData(0, 0, w, h).data.buffer), row = y => { for (let i = y * w, e = i + w; i < e; i++) if (d[i] >>> 24) return true; return false; };
    let t = 0, b = h - 1; while (t < h && !row(t)) t++; if (t === h) k = { rev: n.rev, r: null }; else { while (!row(b)) b--; const col = x => { for (let y = t; y <= b; y++) if (d[y * w + x] >>> 24) return true; return false; }; let l = 0, r = w - 1; while (!col(l)) l++; while (!col(r)) r--; k = { rev: n.rev, r: [l, t, r + 1, b + 1] }; } boxes.set(n.canvas, k); }
  return k.r && [k.r[0] + n.x, k.r[1] + n.y, k.r[2] + n.x, k.r[3] + n.y]; };

// ---------- masks: a document-sized canvas whose alpha is what shows ----------
FD.newMask = (alpha = 255) => { const c = mk(FD.doc.w, FD.doc.h); if (alpha) { const x = c.getContext('2d'); x.globalAlpha = alpha / 255; x.fillRect(0, 0, c.width, c.height); } return { canvas: c, on: true, density: 1, feather: 0, linked: true, rev: 0 }; };
FD.bothMasks = (a, b) => { const c = mk(FD.doc.w, FD.doc.h), x = c.getContext('2d'); x.fillRect(0, 0, c.width, c.height); cut(x, a, 0, 0); cut(x, b, 0, 0); return c; };
function cut(ctx, m, ox, oy) { // keeps of ctx what the mask shows; ctx's own corner is at (ox, oy) in the document
  let c = m.canvas; if (m.density < 1 || m.feather > 0) { c = mk(m.canvas.width, m.canvas.height); const x = c.getContext('2d'); if (m.feather) x.filter = `blur(${m.feather}px)`; x.globalAlpha = m.density; x.drawImage(m.canvas, 0, 0); x.filter = 'none';
    if (m.density < 1) { x.globalAlpha = 1 - m.density; x.globalCompositeOperation = 'lighter'; x.fillRect(0, 0, c.width, c.height); } }
  ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(c, -ox, -oy); ctx.restore(); }
const masked = new WeakMap();
function content(n) { // [canvas, x, y] of one layer or group, its mask applied
  if (n.kind === 'group') { const c = mk(FD.doc.w, FD.doc.h), x = c.getContext('2d'); draw(n.children, x); if (n.mask && n.mask.on) cut(x, n.mask, 0, 0); return [c, 0, 0]; }
  if (!n.canvas) return null; if (!n.mask || !n.mask.on) return [n.canvas, n.x, n.y];
  const m = n.mask, key = [n.rev, m.rev, n.x, n.y, m.density, m.feather].join(); let k = masked.get(n.canvas);
  if (!k || k.key !== key || k.m !== m.canvas) { const c = copy(n.canvas); cut(c.getContext('2d'), m, n.x, n.y); k = { key, m: m.canvas, c }; masked.set(n.canvas, k); }
  return [k.c, n.x, n.y]; }

// Layers clipped to a half-transparent one blend with its colour as if it were solid; its own transparency comes after.
const solid = c => { const o = copy(c), x = o.getContext('2d'), im = x.getImageData(0, 0, o.width, o.height), d = im.data; let any = false; for (let i = 3; i < d.length; i += 4) if (d[i] && d[i] < 255) { d[i] = 255; any = true; } if (any) x.putImageData(im, 0, 0); return o; };
function clipped(x, clips, shape) { for (const q of clips) { if (!q.visible || q.editing) continue; if (q.kind === 'adjust') { if (!shape) { adjust(x, q); continue; } const t = copy(x.canvas), y = t.getContext('2d'); adjust(y, q); y.globalCompositeOperation = 'destination-in'; y.drawImage(shape, 0, 0); x.save(); x.globalCompositeOperation = 'destination-out'; x.drawImage(shape, 0, 0); x.globalCompositeOperation = 'lighter'; x.drawImage(t, 0, 0); x.restore(); continue; } let s = content(q); if (!s) continue; if (shape) { const c = mk(x.canvas.width, x.canvas.height), y = c.getContext('2d'); y.drawImage(s[0], s[1], s[2]); y.globalCompositeOperation = 'destination-in'; y.drawImage(shape, 0, 0); s = [c, 0, 0]; } put(x, s[0], s[1], s[2], q.blend, q.opacity, q.fill); } }

// ---------- drawing the tree ----------
function draw(list, ctx, from = 0) {
  for (let i = from; i < list.length; i++) { const n = list[i]; let j = i + 1; while (j < list.length && list[j].clip) j++; const clips = list.slice(i + 1, j); i = j - 1;
    if (!n.visible || n.editing) continue;
    const over = clips.some(c => c.visible);
    if (n.kind === 'adjust') { adjust(ctx, n); if (over) { const t = solid(ctx.canvas), x = t.getContext('2d'); clipped(x, clips); x.globalCompositeOperation = 'destination-in'; x.drawImage(ctx.canvas, 0, 0); mix(ctx, t, n); } continue; }
    if (n.kind === 'group' && n.blend === 'pass through') { if (!over && n.opacity * n.fill === 1 && !(n.mask && n.mask.on)) draw(n.children, ctx);
      else { const t = copy(ctx.canvas), x = t.getContext('2d'); draw(n.children, x); if (over) { const g = mk(t.width, t.height); draw(n.children, g.getContext('2d')); clipped(x, clips, g); } mix(ctx, t, n); } continue; }
    let k = content(n); if (!k) continue;
    if (over) { const c = mk(FD.doc.w, FD.doc.h); c.getContext('2d').drawImage(k[0], k[1], k[2]); const o = solid(c), x = o.getContext('2d'); clipped(x, clips); x.globalCompositeOperation = 'destination-in'; x.drawImage(c, 0, 0); k = [o, 0, 0]; }
    put(ctx, k[0], k[1], k[2], n.blend === 'pass through' ? 'normal' : n.blend, n.opacity, n.fill); } }
function mix(ctx, after, n) { // part of the way from the picture as it is to the picture as it would be
  const a = after.getContext('2d'); if (n.mask && n.mask.on) cut(a, n.mask, 0, 0); const o = n.opacity * n.fill;
  const hole = mk(after.width, after.height), h = hole.getContext('2d'); h.globalAlpha = o; h.fillRect(0, 0, hole.width, hole.height); if (n.mask && n.mask.on) cut(h, n.mask, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.drawImage(hole, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = o; ctx.drawImage(after, 0, 0); ctx.restore(); }

// ---------- adjustments ----------
const lut = f => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) t[i] = Math.round(f(i / 255) * 255); return t; }, three = (d, r, g = r, b = r) => { for (let i = 0; i < d.length; i += 4) { d[i] = r[d[i]]; d[i + 1] = g[d[i + 1]]; d[i + 2] = b[d[i + 2]]; } };
const lum = (r, g, b) => .299 * r + .587 * g + .114 * b, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); FD.rgb = rgb;
FD.spline = pts => { // the natural cubic through the points, flat outside them
  const n = pts.length, x = pts.map(p => p[0]), y = pts.map(p => p[1]), m = new Array(n).fill(0), u = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) { const s = (x[i] - x[i - 1]) / (x[i + 1] - x[i - 1]), p = s * m[i - 1] + 2; m[i] = (s - 1) / p; u[i] = (6 * ((y[i + 1] - y[i]) / (x[i + 1] - x[i]) - (y[i] - y[i - 1]) / (x[i] - x[i - 1])) / (x[i + 1] - x[i - 1]) - s * u[i - 1]) / p; }
  for (let i = n - 2; i >= 0; i--) m[i] = m[i] * m[i + 1] + u[i];
  return v => { if (v <= x[0]) return y[0]; if (v >= x[n - 1]) return y[n - 1]; let k = 1; while (x[k] < v) k++; const h = x[k] - x[k - 1], a = (x[k] - v) / h, b = 1 - a; return a * y[k - 1] + b * y[k] + ((a ** 3 - a) * m[k - 1] + (b ** 3 - b) * m[k]) * h * h / 6; }; };
const curveLut = pts => { const f = FD.spline(pts); return lut(v => clamp(f(v * 255), 0, 255) / 255); };
const levelLut = l => lut(v => { const a = clamp((v * 255 - l.i0) / Math.max(1, l.i1 - l.i0), 0, 1) ** (1 / l.g); return (l.o0 + a * (l.o1 - l.o0)) / 255; });
const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m; if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); return [(M === r ? ((g - b) / d + 6) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60, s, l]; };
const fromHsl = (h, s, l) => { const c = (1 - Math.abs(2 * l - 1)) * s, k = h / 60, x = c * (1 - Math.abs(k % 2 - 1)), m = l - c / 2, [r, g, b] = k < 1 ? [c, x, 0] : k < 2 ? [x, c, 0] : k < 3 ? [0, c, x] : k < 4 ? [0, x, c] : k < 5 ? [x, 0, c] : [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; };
const S = (k, label, min, max, unit = '') => ({ k, label, min, max, unit });
FD.ADJ = {
  brightness: { name: T('Brightness/Contrast', 'الإضاءة والتباين'), icon: 'brightness', def: { b: 0, c: 0 }, ui: [S('b', T('Brightness', 'الإضاءة'), -150, 150), S('c', T('Contrast', 'التباين'), -50, 100)],
    run: (d, p) => { const g = 2 ** (-p.b / 100), k = p.c / 100; three(d, lut(v => { v = v ** g; const s = v * v * (3 - 2 * v); return k >= 0 ? v + (s - v) * k * 1.4 : .5 + (v - .5) * (1 + k); })); } },
  levels: { name: T('Levels', 'المستويات'), icon: 'levels', def: { i0: 0, g: 1, i1: 255, o0: 0, o1: 255 }, run: (d, p) => { const m = levelLut(p); if (!p.ch) return three(d, m); three(d, ...p.ch.map(c => { const l = levelLut(c); return m.map((_, i) => m[l[i]]); })); } },
  curves: { name: T('Curves', 'المنحنيات'), icon: 'curves', def: { pts: [[0, 0], [255, 255]] }, run: (d, p) => { const m = curveLut(p.pts); if (!p.ch) return three(d, m); three(d, ...p.ch.map(c => { const l = c && curveLut(c); return l ? m.map((_, i) => m[l[i]]) : m; })); } },
  exposure: { name: T('Exposure', 'التعريض'), icon: 'exposure', def: { e: 0, o: 0, g: 100 }, ui: [S('e', T('Exposure', 'التعريض'), -500, 500), S('o', T('Offset', 'الإزاحة'), -500, 500), S('g', T('Gamma', 'جاما'), 10, 400, '%')],
    run: (d, p) => { const m = 2 ** (p.e / 100); three(d, lut(v => { const l = Math.max(0, v ** 2.2 * m + p.o / 1000); return l ** (1 / (p.g / 100) / 2.2); })); } },
  vibrance: { name: T('Vibrance', 'الحيوية'), icon: 'vibrance', def: { v: 0, s: 0 }, ui: [S('v', T('Vibrance', 'الحيوية'), -100, 100), S('s', T('Saturation', 'التشبّع'), -100, 100)],
    run: (d, p) => { for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], y = lum(r, g, b), sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255, k = (1 + p.s / 100) * (1 + p.v / 100 * (1 - sat)); d[i] = y + (r - y) * k; d[i + 1] = y + (g - y) * k; d[i + 2] = y + (b - y) * k; } } },
  hue: { name: T('Hue/Saturation', 'اللون والتشبّع'), icon: 'hueSat', def: { h: 0, s: 0, l: 0, tint: false }, ui: [S('h', T('Hue', 'درجة اللون'), -180, 180, '°'), S('s', T('Saturation', 'التشبّع'), -100, 100), S('l', T('Lightness', 'الفتاحة'), -100, 100), { k: 'tint', label: T('Colorize', 'لوّن'), check: 1 }],
    run: (d, p) => { const L = p.l / 100; for (let i = 0; i < d.length; i += 4) { let [h, s, l] = toHsl(d[i], d[i + 1], d[i + 2]); if (p.tint) { h = (p.h + 360) % 360; s = clamp(.25 + p.s / 134, 0, 1); } else { h = (h + p.h + 360) % 360; s = clamp(p.s > 0 ? s / Math.max(.01, 1 - p.s / 100) : s * (1 + p.s / 100), 0, 1); }
      l = L > 0 ? l + (1 - l) * L : l * (1 + L); const c = fromHsl(h, s, l); d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; } } },
  balance: { name: T('Color Balance', 'توازن الألوان'), icon: 'colorBalance', def: { r: 0, g: 0, b: 0 }, ui: [S('r', T('Cyan to red', 'سماوي ← أحمر'), -100, 100), S('g', T('Magenta to green', 'أرجواني ← أخضر'), -100, 100), S('b', T('Yellow to blue', 'أصفر ← أزرق'), -100, 100)],
    run: (d, p) => { const f = a => lut(v => clamp(v + a / 100 * .4 * (1 - (2 * v - 1) ** 2), 0, 1)); three(d, f(p.r), f(p.g), f(p.b)); } },
  bw: { name: T('Black & White', 'أبيض وأسود'), icon: 'bw', def: { r: 40, y: 60, g: 40, c: 60, b: 20, m: 80 }, ui: [S('r', T('Reds', 'الأحمر'), -200, 300, '%'), S('y', T('Yellows', 'الأصفر'), -200, 300, '%'), S('g', T('Greens', 'الأخضر'), -200, 300, '%'), S('c', T('Cyans', 'السماوي'), -200, 300, '%'), S('b', T('Blues', 'الأزرق'), -200, 300, '%'), S('m', T('Magentas', 'الأرجواني'), -200, 300, '%')],
    run: (d, p) => { for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], M = Math.max(r, g, b), m = Math.min(r, g, b), mid = r + g + b - M - m, one = M === r ? p.r : M === g ? p.g : p.b, two = m === b ? p.y : m === r ? p.c : p.m; d[i] = d[i + 1] = d[i + 2] = m + (M - mid) * one / 100 + (mid - m) * two / 100; } } },
  filter: { name: T('Photo Filter', 'فلتر العدسة'), icon: 'photoFilter', def: { color: '#ec8a00', d: 25 }, ui: [{ k: 'color', label: T('Colour', 'اللون'), color: 1 }, S('d', T('Density', 'الكثافة'), 1, 100, '%')],
    run: (d, p) => { const c = rgb(p.color), k = p.d / 100; for (let i = 0; i < d.length; i += 4) { const y = lum(d[i], d[i + 1], d[i + 2]), r = d[i] * (1 - k + k * c[0] / 255), g = d[i + 1] * (1 - k + k * c[1] / 255), b = d[i + 2] * (1 - k + k * c[2] / 255), q = y - lum(r, g, b); d[i] = r + q; d[i + 1] = g + q; d[i + 2] = b + q; } } },
  invert: { name: T('Invert', 'عكس الألوان'), icon: 'invert', def: {}, ui: [], run: d => three(d, lut(v => 1 - v)) },
  posterize: { name: T('Posterize', 'تقليل الدرجات'), icon: 'posterize', def: { n: 4 }, ui: [S('n', T('Levels', 'الدرجات'), 2, 64)], run: (d, p) => three(d, lut(v => Math.min(p.n - 1, Math.floor(v * p.n)) / (p.n - 1))) },
  threshold: { name: T('Threshold', 'حد الأبيض والأسود'), icon: 'threshold', def: { t: 128 }, ui: [S('t', T('Threshold', 'الحد'), 1, 255)], run: (d, p) => { for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = lum(d[i], d[i + 1], d[i + 2]) >= p.t ? 255 : 0; } },
  gmap: { name: T('Gradient Map', 'خريطة التدرّج'), icon: 'gradientMap', def: { a: '#1b1464', b: '#ffd9a0' }, ui: [{ k: 'a', label: T('Shadows', 'الظلال'), color: 1 }, { k: 'b', label: T('Highlights', 'الإضاءات'), color: 1 }],
    run: (d, p) => { const a = rgb(p.a), b = rgb(p.b); for (let i = 0; i < d.length; i += 4) { const v = lum(d[i], d[i + 1], d[i + 2]) / 255; for (let c = 0; c < 3; c++) d[i + c] = a[c] + (b[c] - a[c]) * v; } } },
};
function adjust(ctx, n) { const A = FD.ADJ[n.adj.type]; if (!A) return; const W = ctx.canvas.width, H = ctx.canvas.height, im = ctx.getImageData(0, 0, W, H); A.run(im.data, n.adj.p);
  const o = n.opacity * n.fill, m = n.mask && n.mask.on; if (o === 1 && !m && n.blend === 'normal') return ctx.putImageData(im, 0, 0);
  const t = mk(W, H), x = t.getContext('2d'); x.putImageData(im, 0, 0); if (n.blend === 'normal') return mix(ctx, t, n); if (m) cut(x, n.mask, 0, 0); const shape = copy(ctx.canvas); put(ctx, t, 0, 0, n.blend, n.opacity, n.fill);
  ctx.save(); ctx.globalCompositeOperation = 'destination-in'; ctx.drawImage(shape, 0, 0); ctx.restore(); }

// ---------- the picture on screen ----------
const view = root.querySelector('[data-view]'), vctx = view.getContext('2d', { willReadFrequently: true }); FD.view = view; let raf = 0, live = null;
const topOf = n => { let r = 0; FD.doc.root.forEach((m, i) => { if (m === n) r = i; else if (m.children) walk(q => { if (q === n) r = i; }, m.children); }); while (r > 0 && FD.doc.root[r].clip) r--; return r; };
FD.live = n => { live = n ? { i: topOf(n), below: null } : null; }; // while a tool drags: what is under the layer is drawn once
FD.flat = (list = FD.doc.root) => { const c = mk(FD.doc.w, FD.doc.h); draw(list, c.getContext('2d', { willReadFrequently: true })); return c; };
FD.paint = () => { cancelAnimationFrame(raf); raf = 0; if (!FD.doc) return; const { w, h } = FD.doc; if (FD.peek) { const s = H.list[0]; vctx.setTransform(1, 0, 0, 1, 0, 0); view.width = w; view.height = h; vctx.drawImage((() => { const now = { ...FD.doc }; Object.assign(FD.doc, { w: s.w, h: s.h }); const c = FD.flat(s.root); Object.assign(FD.doc, now); return c; })(), 0, 0); emit('painted'); return; } if (view.width !== w || view.height !== h) { view.width = w; view.height = h; } vctx.clearRect(0, 0, w, h);
  if (live) { if (!live.below) { live.below = mk(w, h); draw(FD.doc.root.slice(0, live.i), live.below.getContext('2d', { willReadFrequently: true })); } vctx.drawImage(live.below, 0, 0); draw(FD.doc.root, vctx, live.i); } else draw(FD.doc.root, vctx);
  emit('painted'); };
const render = FD.render = () => { if (!raf) raf = requestAnimationFrame(FD.paint); };

// ---------- text and shapes: kept as text and shapes, drawn again when they change; m places them in the document ----------
const mul = FD.mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const at = FD.at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const plate = FD.plate = function (n, m, x0, y0, x1, y1, f) { const q = [at(m, x0, y0), at(m, x1, y0), at(m, x0, y1), at(m, x1, y1)], xs = q.map(p => p[0]), ys = q.map(p => p[1]), l = Math.floor(Math.min(...xs)) - 2, t = Math.floor(Math.min(...ys)) - 2;
  const c = mk(clamp(Math.ceil(Math.max(...xs)) + 2 - l, 1, 12000), clamp(Math.ceil(Math.max(...ys)) + 2 - t, 1, 12000)), x = c.getContext('2d'); x.setTransform(m[0], m[1], m[2], m[3], m[4] - l, m[5] - t); f(x); n.canvas = c; n.x = l; n.y = t; FD.touch(n); }
const probe = mk(1, 1).getContext('2d'); FD.isRtl = s => /[\u0590-\u08FF]/.test(s);
FD.textLines = t => { probe.font = `${t.italic ? 'italic ' : ''}${t.weight} ${t.size}px "${t.font}"`; if ('letterSpacing' in probe) probe.letterSpacing = (t.track || 0) / 1000 * t.size + 'px'; const out = [];
  for (const ln of t.value.split('\n')) { if (!t.box) { out.push(ln); continue; } let cur = ''; for (const w of ln.split(/(?<=\s)/)) { if (cur && probe.measureText((cur + w).trimEnd()).width > t.box[0]) { out.push(cur.trimEnd()); cur = w; } else cur += w; } out.push(cur); } return out; };
FD.drawText = n => { const t = n.text, lines = FD.textLines(t), font = probe.font, sp = probe.letterSpacing, lead = (t.lead || 1.2) * t.size, asc = t.box ? t.size * .92 : 0; let l = 0, r = 1;
  lines.forEach(s => { const w = probe.measureText(s).width; if (t.box) { r = t.box[0]; } else if (t.align === 'center') { l = Math.min(l, -w / 2); r = Math.max(r, w / 2); } else if (t.align === 'right') l = Math.min(l, -w); else r = Math.max(r, w); });
  const pad = t.size * .35; t.rect = [l, asc - t.size, r, asc + lead * (lines.length - 1) + t.size * .35];
  plate(n, t.m, l - pad, asc - t.size * 1.3, r + pad, asc + lead * (lines.length - 1) + t.size * .7, x => { x.font = font; if (sp) x.letterSpacing = sp; x.fillStyle = t.color; x.textBaseline = 'alphabetic'; x.textAlign = t.align || 'left';
    lines.forEach((s, i) => { x.direction = FD.isRtl(s) ? 'rtl' : 'ltr'; x.fillText(s, !t.box || t.align === 'left' ? 0 : t.align === 'center' ? t.box[0] / 2 : t.box[0], asc + i * lead); }); }); };
FD.drawShape = n => { const s = n.shape, p = new Path2D(), q = s.stroke ? s.sw / 2 : 0; if (s.type === 'ellipse') p.ellipse(s.w / 2, s.h / 2, s.w / 2, s.h / 2, 0, 0, Math.PI * 2); else if (s.type === 'line') { p.moveTo(0, 0); p.lineTo(s.w, s.h); } else p.roundRect(0, 0, s.w, s.h, Math.min(s.radius || 0, s.w / 2, s.h / 2));
  const x0 = Math.min(0, s.w) - q, y0 = Math.min(0, s.h) - q; plate(n, s.m, x0, y0, Math.max(0, s.w) + q, Math.max(0, s.h) + q, x => { if (s.fill && s.type !== 'line') { x.fillStyle = s.fill; x.fill(p); } if (s.stroke && s.sw) { x.lineWidth = s.sw; x.strokeStyle = s.stroke; x.lineCap = 'round'; x.stroke(p); } }); };
FD.redraw = n => n.text ? FD.drawText(n) : n.shape ? FD.drawShape(n) : 0;
FD.fontReady = t => document.fonts.load(`${t.italic ? 'italic ' : ''}${t.weight} 20px "${t.font}"`, t.value || 'a').catch(() => {});
FD.rasterize = n => { n.kind = 'pixel'; n.text = n.shape = null; };

// ---------- selection: a document-sized canvas, alpha = selected; never changed once made ----------
FD.setSel = (c, mode = 'new') => { const old = FD.sel; if (c && old && mode !== 'new') { const g = copy(old.canvas), x = g.getContext('2d'); if (mode === 'int') x.globalCompositeOperation = 'destination-in'; if (mode === 'sub') x.globalCompositeOperation = 'destination-out'; x.drawImage(c, 0, 0); c = g; } else if (c && mode === 'sub') { c = null; }
  if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let l = c.width, t = c.height, r = -1, b = -1; for (let y = 0, i = 3; y < c.height; y++) for (let x = 0; x < c.width; x++, i += 4) if (d[i] > 127) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; b = y; }
    FD.sel = r < 0 ? null : { canvas: c, box: [l, t, r + 1, b + 1], edges: edges(d, c.width, c.height) }; } else FD.sel = null;
  if (!FD.sel && old) FD.lastSel = old; emit('sel'); };
function edges(d, w, h) { // the outline of the selection as runs of straight lines
  const p = new Path2D(), on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 127;
  for (let y = 0; y <= h; y++) { let s = -1; for (let x = 0; x <= w; x++) { const e = x < w && on(x, y - 1) !== on(x, y); if (e && s < 0) s = x; else if (!e && s >= 0) { p.moveTo(s, y); p.lineTo(x, y); s = -1; } } }
  for (let x = 0; x <= w; x++) { let s = -1; for (let y = 0; y <= h; y++) { const e = y < h && on(x - 1, y) !== on(x, y); if (e && s < 0) s = y; else if (!e && s >= 0) { p.moveTo(x, s); p.lineTo(x, y); s = -1; } } }
  return p; }
FD.selPath = (path, rule) => { const c = mk(FD.doc.w, FD.doc.h), x = c.getContext('2d'); x.fill(path, rule || 'nonzero'); return c; };
FD.selAll = () => { const p = new Path2D(); p.rect(0, 0, FD.doc.w, FD.doc.h); FD.setSel(FD.selPath(p)); };
FD.selInvert = () => { const c = mk(FD.doc.w, FD.doc.h), x = c.getContext('2d'); x.fillRect(0, 0, c.width, c.height); if (FD.sel) { x.globalCompositeOperation = 'destination-out'; x.drawImage(FD.sel.canvas, 0, 0); } FD.setSel(c); };
FD.selModify = (how, n) => { if (!FD.sel) return; const c = mk(FD.doc.w, FD.doc.h), x = c.getContext('2d'); x.filter = `blur(${how === 'feather' ? n : Math.max(.5, n / 1.6)}px)`; x.drawImage(FD.sel.canvas, 0, 0); x.filter = 'none';
  if (how !== 'feather') { const im = x.getImageData(0, 0, c.width, c.height), d = im.data, cut = how === 'expand' ? 14 : how === 'contract' ? 241 : 128; for (let i = 3; i < d.length; i += 4) d[i] = clamp((d[i] - cut) * 8 + 128, 0, 255); x.putImageData(im, 0, 0); } FD.setSel(c); };

// ---------- history ----------
const H = FD.history = { list: [], i: -1 };
const freeze = n => ({ ...n, mask: n.mask && { ...n.mask }, text: n.text && { ...n.text, m: [...n.text.m], feat: (n.text.feat || []).map(q => ({ ...q })) }, shape: n.shape && { ...n.shape, m: [...n.shape.m] }, adj: n.adj && { type: n.adj.type, p: structuredClone(n.adj.p) }, children: n.children && n.children.map(freeze) }); FD.freeze = freeze;
FD.commit = (label, icon) => { H.list.length = H.i + 1; H.list.push({ label, icon, w: FD.doc.w, h: FD.doc.h, root: FD.doc.root.map(freeze), active: FD.active && FD.active.id, sel: FD.sel }); if (H.list.length > 60) H.list.shift(); H.i = H.list.length - 1; FD.dirty = H.i > 0; render(); emit('tree'); emit('history'); };
let timer = 0; FD.commitSoon = (label, icon) => { clearTimeout(timer); timer = setTimeout(() => { timer = 0; FD.commit(label, icon); }, 450); render(); }; FD.settle = () => { if (timer) { clearTimeout(timer); timer = 0; FD.commit(T('Change', 'تعديل')); } };
FD.go = i => { FD.settle(); if (i < 0 || i >= H.list.length) return; const s = H.list[i], size = FD.doc.w !== s.w || FD.doc.h !== s.h; H.i = i; Object.assign(FD.doc, { w: s.w, h: s.h, root: s.root.map(freeze) }); FD.active = FD.find(s.active) || FD.doc.root.at(-1) || null; if (!FD.active || !FD.active.mask) FD.onMask = false; FD.sel = s.sel; if (size) emit('size'); render(); emit('sel'); emit('tree'); emit('history'); };
FD.undo = () => { FD.settle(); FD.go(H.i - 1); }; FD.redo = () => FD.go(H.i + 1);
FD.open = (w, h, name, nodes, label) => { FD.live(null); clearTimeout(timer); timer = 0; FD.doc = { w, h, name, root: nodes, id: uid() }; H.list = []; H.i = -1; FD.sel = FD.lastSel = null; FD.onMask = false; let top = null; walk(n => { if (n.visible && n.kind !== 'group') top = n; }); FD.active = top || nodes.at(-1) || null; root.classList.add('has-doc'); emit('open'); emit('size'); FD.commit(label || T('Open', 'فتح'), 'image'); emit('sel'); };
FD.engineReady = () => !!X;
})();
