// FotoDraft on the web (effectdraft.com/fotodraft/): a photo editor in the browser, arranged like a photo web app —
// a tool bar on the start side, the picture in the middle, Adjustments / Properties and Layers on the end side, and
// File / Image / Select / Filter menus with Undo, Redo, zoom and Download on top.
// Everything runs on this computer: the photo is never uploaded unless you press "Save to EffectDraft Files".
// The document is a stack of layers, each its own <canvas>; adjustments (brightness, contrast, saturation, hue,
// blur, black and white, sepia, invert, warmth) stay editable per layer and are applied when the stack is drawn.
(() => {
'use strict';
const root = document.querySelector('[data-fde]'); if (!root) return;
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => Math.random().toString(36).slice(2, 9);
const PH = root.dataset.photos;
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---------- document ----------
let doc = null, active = null, tool = 'move', zoom = 1, dirty = false;
let sel = null; // selection: { mask: canvas (alpha = selected), rect?: [x,y,w,h] }
const ADJ0 = { bright: 100, contrast: 100, sat: 100, hue: 0, blur: 0, gray: 0, sepia: 0, invert: 0, warm: 0 };
const layer = (o) => Object.assign({ id: uid(), name: T('Layer', 'طبقة'), canvas: mkCanvas(doc.w, doc.h), visible: true, opacity: 1, blend: 'source-over', adj: { ...ADJ0 }, text: null }, o);
const BLENDS = [['source-over', T('Normal', 'عادي')], ['multiply', T('Multiply', 'ضرب')], ['screen', T('Screen', 'شاشة')], ['overlay', T('Overlay', 'تراكب')],
  ['darken', T('Darken', 'تغميق')], ['lighten', T('Lighten', 'تفتيح')], ['color-dodge', T('Color dodge', 'تفتيح لوني')], ['color-burn', T('Color burn', 'حرق لوني')],
  ['soft-light', T('Soft light', 'ضوء ناعم')], ['hard-light', T('Hard light', 'ضوء قوي')], ['difference', T('Difference', 'فرق')], ['hue', T('Hue', 'تدرّج')],
  ['saturation', T('Saturation', 'تشبّع')], ['color', T('Color', 'لون')], ['luminosity', T('Luminosity', 'إضاءة')]];
const filterOf = a => `brightness(${a.bright}%) contrast(${a.contrast}%) saturate(${a.sat}%) hue-rotate(${a.hue}deg) blur(${a.blur}px) grayscale(${a.gray}%) sepia(${a.sepia}%) invert(${a.invert}%)`;

const view = $('[data-view]'), over = $('[data-over]'), vctx = view.getContext('2d'), octx = over.getContext('2d');
const stage = $('[data-stage]'), wrap = $('[data-wrap]');
let stroke = null; // a brush stroke in progress: { canvas, erase }

function newDoc(w, h, bg, name) {
  doc = { w, h, name: name || T('Untitled', 'بدون اسم'), layers: [] };
  sel = null; history.length = 0; future.length = 0;
  const base = layer({ name: T('Background', 'الخلفية') });
  if (bg) { const x = base.canvas.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  doc.layers.push(base); active = base; sizeView(); fit(); render(); panels(); $('[data-name]').value = doc.name;
  root.classList.add('has-doc'); dirty = false;
}
function openImage(img, name) {
  let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; const max = 6000;
  if (Math.max(w, h) > max) { const k = max / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
  newDoc(w, h, null, (name || '').replace(/\.[^.]+$/, '') || T('Photo', 'صورة'));
  doc.layers[0].canvas.getContext('2d').drawImage(img, 0, 0, w, h); render(); panels();
}
function sizeView() { view.width = over.width = doc.w; view.height = over.height = doc.h; }
function fit() { const r = stage.getBoundingClientRect(); zoom = clamp(Math.min((r.width - 80) / doc.w, (r.height - 80) / doc.h), .02, 1); applyZoom(); }
function applyZoom() { wrap.style.width = doc.w * zoom + 'px'; wrap.style.height = doc.h * zoom + 'px'; $('[data-zoomv]').textContent = Math.round(zoom * 100) + '%'; }

// ---------- drawing the stack ----------
let raf = 0;
function render() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
function draw() {
  vctx.clearRect(0, 0, doc.w, doc.h);
  for (const l of doc.layers) {
    if (!l.visible) continue;
    vctx.save(); vctx.globalAlpha = l.opacity; vctx.globalCompositeOperation = l.blend; vctx.filter = filterOf(l.adj);
    let src = l.canvas;
    if (stroke && l === active) { src = mkCanvas(doc.w, doc.h); const x = src.getContext('2d'); x.drawImage(l.canvas, 0, 0);
      x.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over'; x.drawImage(maskStroke(stroke.canvas), 0, 0); }
    if (l.adj.warm) { // warmth: an orange or blue wash kept inside the layer's own pixels
      const t = mkCanvas(doc.w, doc.h), tx = t.getContext('2d'); tx.filter = filterOf(l.adj); tx.drawImage(src, 0, 0); tx.filter = 'none';
      tx.globalCompositeOperation = 'source-atop'; tx.globalAlpha = Math.abs(l.adj.warm) / 260; tx.fillStyle = l.adj.warm > 0 ? '#ff8a1f' : '#1f7aff'; tx.fillRect(0, 0, doc.w, doc.h);
      src = t; vctx.filter = 'none'; }
    vctx.drawImage(src, 0, 0);
    vctx.restore();
  }
  drawOver();
}
let ants = 0;
function drawOver() {
  octx.clearRect(0, 0, doc.w, doc.h);
  if (sel) { octx.save(); octx.globalAlpha = .28; octx.drawImage(tint(sel.mask, '#4F7BFF'), 0, 0); octx.restore();
    if (sel.rect) { const [x, y, w, h] = sel.rect, lw = 1.5 / zoom; octx.lineWidth = lw; octx.setLineDash([6 / zoom, 6 / zoom]);
      octx.strokeStyle = '#000'; octx.lineDashOffset = -ants / zoom; octx.strokeRect(x, y, w, h); octx.strokeStyle = '#fff'; octx.lineDashOffset = -ants / zoom + 6 / zoom; octx.strokeRect(x, y, w, h); } }
  if (cropBox) { const [x, y, w, h] = cropBox; octx.fillStyle = '#000a'; octx.fillRect(0, 0, doc.w, doc.h); octx.clearRect(x, y, w, h);
    octx.strokeStyle = '#fff'; octx.lineWidth = 2 / zoom; octx.setLineDash([]); octx.strokeRect(x, y, w, h);
    octx.globalAlpha = .5; octx.beginPath(); for (let i = 1; i < 3; i++) { octx.moveTo(x + w * i / 3, y); octx.lineTo(x + w * i / 3, y + h); octx.moveTo(x, y + h * i / 3); octx.lineTo(x + w, y + h * i / 3); } octx.stroke(); octx.globalAlpha = 1; }
  if (dragRect) { const [x, y, w, h] = dragRect; octx.setLineDash([6 / zoom, 6 / zoom]); octx.lineWidth = 1.5 / zoom; octx.strokeStyle = '#fff'; octx.strokeRect(x, y, w, h); }
}
setInterval(() => { if (sel && sel.rect) { ants = (ants + 1) % 12; drawOver(); } }, 90);
const tintCache = new WeakMap();
function tint(mask, color) { let c = tintCache.get(mask); if (c && c._v === mask._v) return c; c = mkCanvas(mask.width, mask.height); const x = c.getContext('2d');
  x.drawImage(mask, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); c._v = mask._v; tintCache.set(mask, c); return c; }
function maskStroke(c) { if (!sel) return c; const m = mkCanvas(doc.w, doc.h), x = m.getContext('2d'); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(sel.mask, 0, 0); return m; }

// ---------- history (pixel snapshots of what changed) ----------
const history = [], future = [];
function snapshot() { return { w: doc.w, h: doc.h, active: active && active.id, layers: doc.layers.map(l => ({ ...l, adj: { ...l.adj }, text: l.text && { ...l.text }, data: copyCanvas(l.canvas) })) }; }
function copyCanvas(c) { const n = mkCanvas(c.width, c.height); n.getContext('2d').drawImage(c, 0, 0); return n; }
function restore(s) { doc.w = s.w; doc.h = s.h; doc.layers = s.layers.map(l => ({ ...l, canvas: copyCanvas(l.data), adj: { ...l.adj }, text: l.text && { ...l.text } })); doc.layers.forEach(l => delete l.data);
  active = doc.layers.find(l => l.id === s.active) || doc.layers.at(-1); sizeView(); applyZoom(); render(); panels(); }
function commit() { history.push(snapshot()); if (history.length > 40) history.shift(); future.length = 0; dirty = true; }
function undo() { if (!history.length) return; future.push(snapshot()); restore(history.pop()); }
function redo() { if (!future.length) return; history.push(snapshot()); restore(future.pop()); }

// ---------- pointer → document coordinates ----------
const pt = e => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * doc.w, (e.clientY - r.top) / r.height * doc.h]; };
let down = null, dragRect = null, cropBox = null, panning = false, space = false;
const brush = { size: 40, hard: 80, opacity: 100, color: '#111111' };
const wand = { tol: 32, contiguous: true, all: true };
over.addEventListener('pointerdown', e => {
  if (!doc) return; over.setPointerCapture(e.pointerId); const p = pt(e);
  if (space || tool === 'hand' || e.button === 1) { panning = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; return; }
  if (tool === 'brush' || tool === 'eraser') { if (active.text) return say(T('Text layers keep their words. Add a new layer to paint.', 'طبقات النص بتحافظ على الكلام. ضيف طبقة جديدة عشان ترسم.'));
    commit(); stroke = { canvas: mkCanvas(doc.w, doc.h), erase: tool === 'eraser', last: p }; dab(p, p); render(); return; }
  if (tool === 'select' || tool === 'crop') { down = p; dragRect = [p[0], p[1], 0, 0]; return; }
  if (tool === 'wand') { magic(p, e.shiftKey); return; }
  if (tool === 'eyedrop') { const d = vctx.getImageData(clamp(p[0] | 0, 0, doc.w - 1), clamp(p[1] | 0, 0, doc.h - 1), 1, 1).data; setColor('#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('')); return; }
  if (tool === 'fill') { fillAt(p); return; }
  if (tool === 'text') { placeText(p); return; }
  if (tool === 'move') { commit(); down = { p, x0: active.x || 0, y0: active.y || 0, img: copyCanvas(active.canvas) }; }
});
over.addEventListener('pointermove', e => {
  const p = doc && pt(e); showCursor(e, p);
  if (panning) { stage.scrollLeft = panning.l - (e.clientX - panning.x); stage.scrollTop = panning.t - (e.clientY - panning.y); return; }
  if (stroke) { dab(stroke.last, p); stroke.last = p; render(); return; }
  if (!down) return;
  if (tool === 'select' || tool === 'crop') { let [x, y] = down, w = p[0] - x, h = p[1] - y;
    if (e.shiftKey) { const s = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w) * s; h = Math.sign(h) * s; }
    dragRect = [Math.min(x, x + w), Math.min(y, y + h), Math.abs(w), Math.abs(h)]; if (tool === 'crop') { cropBox = dragRect; dragRect = null; } drawOver(); return; }
  if (tool === 'move') { const dx = Math.round(p[0] - down.p[0]), dy = Math.round(p[1] - down.p[1]); const x = active.canvas.getContext('2d');
    x.clearRect(0, 0, doc.w, doc.h); x.drawImage(down.img, dx, dy); render(); }
});
over.addEventListener('pointerup', () => {
  if (panning) { panning = false; return; }
  if (stroke) { const x = active.canvas.getContext('2d'); x.save(); x.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over'; x.drawImage(maskStroke(stroke.canvas), 0, 0); x.restore(); stroke = null; render(); return; }
  if (tool === 'select' && down) { const r = dragRect; dragRect = null; down = null; if (r && r[2] > 2 && r[3] > 2) setRectSel(r); else { sel = null; drawOver(); } return; }
  if (tool === 'crop' && down) { down = null; drawOver(); cropBar(); return; }
  down = null;
});
function dab(a, b) {
  const x = stroke.canvas.getContext('2d'), r = brush.size / 2, hard = brush.hard / 100;
  x.save(); x.globalAlpha = brush.opacity / 100; const dist = Math.hypot(b[0] - a[0], b[1] - a[1]), step = Math.max(1, r * .25);
  for (let i = 0; i <= dist; i += step) { const t = dist ? i / dist : 0, cx = a[0] + (b[0] - a[0]) * t, cy = a[1] + (b[1] - a[1]) * t;
    const g = x.createRadialGradient(cx, cy, r * hard, cx, cy, r); g.addColorStop(0, brush.color); g.addColorStop(1, brush.color + '00');
    x.fillStyle = hard >= .99 ? brush.color : g; x.globalCompositeOperation = 'source-over'; x.globalAlpha = Math.min(1, brush.opacity / 100);
    x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill(); }
  x.restore();
}
const cur = $('[data-cursor]');
function showCursor(e, p) { const on = doc && (tool === 'brush' || tool === 'eraser') && !space; cur.hidden = !on; if (!on) return;
  const r = stage.getBoundingClientRect(), s = brush.size * zoom; cur.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - r.left + stage.scrollLeft - s / 2}px;top:${e.clientY - r.top + stage.scrollTop - s / 2}px`; }

// ---------- selection ----------
function setRectSel(r) { const m = mkCanvas(doc.w, doc.h), x = m.getContext('2d'); x.fillStyle = '#000'; x.fillRect(...r.map(Math.round)); m._v = Math.random(); sel = { mask: m, rect: r }; drawOver(); }
function selectAll() { setRectSel([0, 0, doc.w, doc.h]); }
let lastSel = null;
function deselect() { if (sel) lastSel = sel; sel = null; drawOver(); }
function invertSel() { if (!sel) return selectAll(); const m = mkCanvas(doc.w, doc.h), x = m.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, doc.w, doc.h);
  x.globalCompositeOperation = 'destination-out'; x.drawImage(sel.mask, 0, 0); m._v = Math.random(); sel = { mask: m }; drawOver(); }
// magic wand: picks the pixels close in colour to the one clicked (tolerance), touching it or anywhere in the picture
function magic(p, add) {
  const src = wand.all ? vctx : active.canvas.getContext('2d'), W = doc.w, H = doc.h, d = src.getImageData(0, 0, W, H).data;
  const sx = clamp(p[0] | 0, 0, W - 1), sy = clamp(p[1] | 0, 0, H - 1), i0 = (sy * W + sx) * 4, tol = wand.tol * 4.4;
  const r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2], a0 = d[i0 + 3];
  const near = i => Math.abs(d[i] - r0) + Math.abs(d[i + 1] - g0) + Math.abs(d[i + 2] - b0) + Math.abs(d[i + 3] - a0) <= tol;
  const hit = new Uint8Array(W * H);
  if (wand.contiguous) { const st = [sy * W + sx]; hit[st[0]] = 1;
    while (st.length) { const k = st.pop(), x = k % W, y = (k / W) | 0;
      for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1]) if (n >= 0 && !hit[n] && near(n * 4)) { hit[n] = 1; st.push(n); } } }
  else for (let k = 0; k < W * H; k++) if (near(k * 4)) hit[k] = 1;
  const m = mkCanvas(W, H), x = m.getContext('2d'), out = x.createImageData(W, H);
  for (let k = 0; k < W * H; k++) if (hit[k]) out.data[k * 4 + 3] = 255;
  x.putImageData(out, 0, 0); if (add && sel) x.drawImage(sel.mask, 0, 0); m._v = Math.random(); sel = { mask: m }; drawOver();
}
// remove a plain background: picks the colour around the edges and clears it, then keeps the cut on a new layer
function removeBackground() {
  if (!doc) return; commit(); const W = doc.w, H = doc.h; const keep = wand.contiguous, all = wand.all;
  wand.contiguous = true; wand.all = false; sel = null;
  for (const p of [[1, 1], [W - 2, 1], [1, H - 2], [W - 2, H - 2], [W / 2, 1], [W / 2, H - 2], [1, H / 2], [W - 2, H / 2]]) magic(p, true);
  wand.contiguous = keep; wand.all = all;
  const x = active.canvas.getContext('2d'); x.save(); x.globalCompositeOperation = 'destination-out'; x.filter = 'blur(1px)'; x.drawImage(sel.mask, 0, 0); x.restore();
  sel = null; render(); say(T('Background removed. It works best on plain backgrounds; refine with the Eraser.', 'الخلفية اتشالت. بتشتغل أحسن مع الخلفيات السادة، وظبّط الباقي بالممحاة.'));
}
function clearSel() { if (!sel) return; commit(); const x = active.canvas.getContext('2d'); x.save(); x.globalCompositeOperation = 'destination-out'; x.drawImage(sel.mask, 0, 0); x.restore(); render(); }
function fillSel(color) { commit(); const x = active.canvas.getContext('2d'), t = mkCanvas(doc.w, doc.h), tx = t.getContext('2d'); tx.fillStyle = color; tx.fillRect(0, 0, doc.w, doc.h);
  if (sel) { tx.globalCompositeOperation = 'destination-in'; tx.drawImage(sel.mask, 0, 0); } x.drawImage(t, 0, 0); render(); }
function fillAt(p) { const keep = sel; magic(p, false); fillSel(brush.color); sel = keep; drawOver(); }
function selToLayer(cut) { if (!sel) return; commit(); const n = layer({ name: T('Layer from selection', 'طبقة من التحديد') }), x = n.canvas.getContext('2d');
  x.drawImage(active.canvas, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(sel.mask, 0, 0);
  if (cut) { const a = active.canvas.getContext('2d'); a.save(); a.globalCompositeOperation = 'destination-out'; a.drawImage(sel.mask, 0, 0); a.restore(); }
  doc.layers.splice(doc.layers.indexOf(active) + 1, 0, n); active = n; render(); panels(); }

// ---------- crop, image size, rotate, flip ----------
function cropBar() { $('[data-cropbar]').hidden = !cropBox; }
function applyCrop() { if (!cropBox) return; const [x, y, w, h] = cropBox.map(Math.round); if (w < 2 || h < 2) return; commit();
  for (const l of doc.layers) { const c = mkCanvas(w, h); c.getContext('2d').drawImage(l.canvas, -x, -y); l.canvas = c; }
  doc.w = w; doc.h = h; cropBox = null; sel = null; cropBar(); sizeView(); fit(); render(); panels(); }
function cancelCrop() { cropBox = null; cropBar(); drawOver(); }
function transformAll(fn, w, h) { commit(); for (const l of doc.layers) { const c = mkCanvas(w, h), x = c.getContext('2d'); fn(x, l.canvas); l.canvas = c; }
  doc.w = w; doc.h = h; sel = null; sizeView(); fit(); render(); panels(); }
const rotate = dir => transformAll((x, s) => { x.translate(dir > 0 ? s.height : 0, dir > 0 ? 0 : s.width); x.rotate(dir * Math.PI / 2); x.drawImage(s, 0, 0); }, doc.h, doc.w);
const flip = h => transformAll((x, s) => { x.translate(h ? s.width : 0, h ? 0 : s.height); x.scale(h ? -1 : 1, h ? 1 : -1); x.drawImage(s, 0, 0); }, doc.w, doc.h);
function resizeImage(w, h) { transformAll((x, s) => { x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, w, h); }, w, h); rerenderTexts(); }
function canvasSize(w, h) { const ox = Math.round((w - doc.w) / 2), oy = Math.round((h - doc.h) / 2); transformAll((x, s) => x.drawImage(s, ox, oy), w, h); }

// ---------- filters that change pixels ----------
function convolve(k) { if (active.text) return; commit(); const x = active.canvas.getContext('2d'), W = doc.w, H = doc.h, s = x.getImageData(0, 0, W, H), d = s.data, o = new Uint8ClampedArray(d);
  for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) { const i = (y * W + xx) * 4;
    for (let c = 0; c < 3; c++) { let v = 0, n = 0; for (let ky = -1; ky <= 1; ky++) for (let kx = -1; kx <= 1; kx++) v += d[i + (ky * W + kx) * 4 + c] * k[n++]; o[i + c] = v; } }
  x.putImageData(new ImageData(o, W, H), 0, 0); render(); }
const FILTERS = {
  sharpen: () => convolve([0, -1, 0, -1, 5, -1, 0, -1, 0]),
  edges: () => convolve([-1, -1, -1, -1, 8, -1, -1, -1, -1]),
  emboss: () => convolve([-2, -1, 0, -1, 1, 1, 0, 1, 2]),
  noise: () => { commit(); const x = active.canvas.getContext('2d'), s = x.getImageData(0, 0, doc.w, doc.h), d = s.data; for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 40; d[i] += n; d[i + 1] += n; d[i + 2] += n; } x.putImageData(s, 0, 0); render(); },
  vignette: () => { commit(); const x = active.canvas.getContext('2d'), g = x.createRadialGradient(doc.w / 2, doc.h / 2, Math.min(doc.w, doc.h) * .3, doc.w / 2, doc.h / 2, Math.hypot(doc.w, doc.h) / 2);
    g.addColorStop(0, '#0000'); g.addColorStop(1, '#000a'); x.save(); x.globalCompositeOperation = 'source-atop'; x.fillStyle = g; x.fillRect(0, 0, doc.w, doc.h); x.restore(); render(); },
  pixelate: () => { commit(); const x = active.canvas.getContext('2d'), k = Math.max(4, Math.round(Math.min(doc.w, doc.h) / 80)), t = mkCanvas(Math.ceil(doc.w / k), Math.ceil(doc.h / k));
    t.getContext('2d').drawImage(active.canvas, 0, 0, t.width, t.height); x.clearRect(0, 0, doc.w, doc.h); x.imageSmoothingEnabled = false; x.drawImage(t, 0, 0, doc.w, doc.h); x.imageSmoothingEnabled = true; render(); },
  auto: () => { commit(); const x = active.canvas.getContext('2d'), s = x.getImageData(0, 0, doc.w, doc.h), d = s.data; let lo = [255, 255, 255], hi = [0, 0, 0];
    for (let i = 0; i < d.length; i += 16) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], d[i + c]); hi[c] = Math.max(hi[c], d[i + c]); }
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] - lo[c]) * 255 / Math.max(1, hi[c] - lo[c]); x.putImageData(s, 0, 0); render(); say(T('Auto tone applied.', 'تظبيط تلقائي للألوان.')); },
};

// ---------- text layers (stay editable) ----------
function renderText(l) { const t = l.text, x = l.canvas.getContext('2d'); x.clearRect(0, 0, l.canvas.width, l.canvas.height);
  x.font = `${t.italic ? 'italic ' : ''}${t.weight} ${t.size}px "${t.font}"`; x.fillStyle = t.color; x.textBaseline = 'top'; x.direction = /[\u0600-\u06FF]/.test(t.value) ? 'rtl' : 'ltr';
  x.textAlign = x.direction === 'rtl' ? 'right' : 'left'; const lines = t.value.split('\n');
  if (t.shadow) { x.shadowColor = '#0009'; x.shadowBlur = t.size * .15; x.shadowOffsetY = t.size * .05; }
  lines.forEach((ln, i) => x.fillText(ln, x.direction === 'rtl' ? t.x + t.wbox : t.x, t.y + i * t.size * 1.15)); }
function rerenderTexts() { doc.layers.filter(l => l.text).forEach(l => { l.canvas = mkCanvas(doc.w, doc.h); renderText(l); }); }
function placeText(p) { commit(); const size = Math.round(Math.max(24, Math.min(doc.w, doc.h) / 12));
  const l = layer({ name: T('Text', 'نص'), text: { value: T('Your text', 'نصك هنا'), x: Math.round(p[0]), y: Math.round(p[1]), wbox: size * 6, size, font: 'Thmanyah Sans', weight: 700, italic: false, color: brush.color, shadow: false } });
  renderText(l); doc.layers.splice(doc.layers.indexOf(active) + 1, 0, l); active = l; render(); panels(); setTool('move');
  setTimeout(() => { const i = $('[data-tval]'); if (i) { i.focus(); i.select(); } }, 30); }

// ---------- panels ----------
const props = $('[data-props]'), layersEl = $('[data-layers]');
function slider(k, label, min, max, unit) { const v = active.adj[k]; return `<label class="fd-sl"><span>${label}<output>${v}${unit || ''}</output></span><input type="range" min="${min}" max="${max}" value="${v}" data-adj="${k}"></label>`; }
function panels() {
  if (!doc) return;
  const t = active.text;
  const toolOpts = {
    brush: `<h3>${T('Brush', 'الفرشاة')}</h3>${bopts()}`, eraser: `<h3>${T('Eraser', 'الممحاة')}</h3>${bopts(true)}`,
    wand: `<h3>${T('Magic wand', 'العصا السحرية')}</h3><label class="fd-sl"><span>${T('Tolerance', 'السماحية')}<output>${wand.tol}</output></span><input type="range" min="0" max="100" value="${wand.tol}" data-wand="tol"></label>
      <label class="fd-ck"><input type="checkbox" data-wand="contiguous" ${wand.contiguous ? 'checked' : ''}>${T('Touching pixels only', 'البكسلات المتلاصقة بس')}</label><label class="fd-ck"><input type="checkbox" data-wand="all" ${wand.all ? 'checked' : ''}>${T('Look at all layers', 'بص على كل الطبقات')}</label>
      <p class="fd-hint">${T('Shift-click adds to the selection.', 'Shift مع الضغط بيضيف للتحديد.')}</p>`,
    select: `<h3>${T('Rectangle select', 'تحديد مستطيل')}</h3><p class="fd-hint">${T('Drag on the photo. Shift keeps a square. Then delete, fill, or make a layer from it.', 'اسحب على الصورة. Shift بيخليه مربع. وبعدين امسح أو املأ أو اعمل منه طبقة.')}</p>`,
    crop: `<h3>${T('Crop', 'قص')}</h3><p class="fd-hint">${T('Drag the area to keep, then press Apply or Enter.', 'اسحب على الجزء اللي هيفضل، وبعدين اضغط تطبيق أو Enter.')}</p>
      <div class="fd-row">${[['free', T('Free', 'حر')], ['1', '1:1'], ['1.25', '4:5'], ['1.7778', '16:9'], ['0.5625', '9:16']].map(([k, l]) => `<button type="button" class="fd-chip" data-ratio="${k}">${l}</button>`).join('')}</div>`,
    fill: `<h3>${T('Fill', 'الملء')}</h3><p class="fd-hint">${T('Click an area to fill it with the colour.', 'اضغط على مكان عشان يتملي باللون.')}</p>`,
    text: `<h3>${T('Text', 'النص')}</h3><p class="fd-hint">${T('Click on the photo to add text.', 'اضغط على الصورة عشان تضيف نص.')}</p>`,
    eyedrop: `<h3>${T('Eyedropper', 'القطّارة')}</h3><p class="fd-hint">${T('Click a colour in the photo to use it.', 'اضغط على لون في الصورة عشان تستخدمه.')}</p>`,
  }[tool] || '';
  const textOpts = t ? `<h3>${T('Text', 'النص')}</h3><textarea data-tval rows="3" dir="auto">${esc(t.value)}</textarea>
    <div class="fd-row"><select data-t="font">${['Thmanyah Sans', 'Thmanyah Serif Display', 'Georgia', 'Arial', 'Times New Roman', 'Courier New'].map(f => `<option ${f === t.font ? 'selected' : ''}>${f}</option>`).join('')}</select>
    <input type="number" data-t="size" value="${t.size}" min="6" max="2000" aria-label="${T('Size', 'الحجم')}"></div>
    <div class="fd-row"><select data-t="weight">${[[400, T('Regular', 'عادي')], [500, T('Medium', 'متوسط')], [700, T('Bold', 'عريض')], [900, T('Black', 'أسود')]].map(([w, n]) => `<option value="${w}" ${+t.weight === w ? 'selected' : ''}>${n}</option>`).join('')}</select>
    <input type="color" data-t="color" value="${t.color}" aria-label="${T('Colour', 'اللون')}"></div><label class="fd-ck"><input type="checkbox" data-t="shadow" ${t.shadow ? 'checked' : ''}>${T('Soft shadow', 'ظل ناعم')}</label>` : '';
  props.innerHTML = `${toolOpts}${textOpts}<h3>${T('Adjustments', 'تعديلات')} <small>${esc(active.name)}</small></h3>
    ${slider('bright', T('Brightness', 'الإضاءة'), 0, 200, '%')}${slider('contrast', T('Contrast', 'التباين'), 0, 200, '%')}${slider('sat', T('Saturation', 'التشبّع'), 0, 300, '%')}
    ${slider('warm', T('Warmth', 'الدفا'), -100, 100)}${slider('hue', T('Hue', 'درجة اللون'), -180, 180, '°')}${slider('blur', T('Blur', 'تمويه'), 0, 40, 'px')}
    ${slider('gray', T('Black and white', 'أبيض وأسود'), 0, 100, '%')}${slider('sepia', T('Sepia', 'بني قديم'), 0, 100, '%')}${slider('invert', T('Invert', 'عكس الألوان'), 0, 100, '%')}
    <div class="fd-row"><button type="button" class="fd-btn" data-adjreset>${T('Reset', 'رجّع الأصل')}</button><button type="button" class="fd-btn" data-auto>${T('Auto tone', 'تظبيط تلقائي')}</button></div>
    <h3>${T('Looks', 'أشكال جاهزة')}</h3><div class="fd-looks">${LOOKS.map((l, i) => `<button type="button" data-look="${i}"><span style="filter:${filterOf({ ...ADJ0, ...l.a })}"></span>${l.n}</button>`).join('')}</div>`;
  layersEl.innerHTML = [...doc.layers].reverse().map(l => `<div class="fd-layer${l === active ? ' on' : ''}" data-lid="${l.id}">
    <button type="button" class="fd-eye" data-vis="${l.id}" aria-label="${T('Show or hide', 'اظهار أو إخفاء')}" aria-pressed="${l.visible}">${l.visible ? '◉' : '○'}</button>
    <span class="fd-thumb"><img alt="" src="${thumb(l)}"></span><input class="fd-lname" value="${esc(l.name)}" data-rename="${l.id}" aria-label="${T('Layer name', 'اسم الطبقة')}"></div>`).join('');
  $('[data-lopacity]').value = Math.round(active.opacity * 100); $('[data-lopv]').textContent = Math.round(active.opacity * 100) + '%';
  $('[data-lblend]').innerHTML = BLENDS.map(([k, n]) => `<option value="${k}" ${k === active.blend ? 'selected' : ''}>${n}</option>`).join('');
  $('[data-sizev]').textContent = doc.w + ' × ' + doc.h;
}
function bopts(er) { return `<label class="fd-sl"><span>${T('Size', 'الحجم')}<output>${brush.size}px</output></span><input type="range" min="1" max="400" value="${brush.size}" data-brush="size"></label>
  <label class="fd-sl"><span>${T('Hardness', 'الصلابة')}<output>${brush.hard}%</output></span><input type="range" min="0" max="100" value="${brush.hard}" data-brush="hard"></label>
  <label class="fd-sl"><span>${T('Opacity', 'الشفافية')}<output>${brush.opacity}%</output></span><input type="range" min="1" max="100" value="${brush.opacity}" data-brush="opacity"></label>
  ${er ? '' : `<p class="fd-hint">${T('[ and ] change the size.', '[ و ] بيغيروا الحجم.')}</p>`}`; }
function thumb(l) { const c = mkCanvas(48, 48), x = c.getContext('2d'), k = Math.min(48 / doc.w, 48 / doc.h); x.drawImage(l.canvas, (48 - doc.w * k) / 2, (48 - doc.h * k) / 2, doc.w * k, doc.h * k); return c.toDataURL(); }
const LOOKS = [
  { n: T('Original', 'الأصل'), a: {} }, { n: T('Vivid', 'زاهي'), a: { sat: 150, contrast: 115 } }, { n: T('Warm', 'دافي'), a: { warm: 35, sat: 115 } },
  { n: T('Cool', 'بارد'), a: { warm: -35, contrast: 105 } }, { n: T('Mono', 'أبيض وأسود'), a: { gray: 100, contrast: 120 } }, { n: T('Faded', 'باهت'), a: { contrast: 80, bright: 112, sat: 75 } },
  { n: T('Film', 'فيلم'), a: { sepia: 25, contrast: 110, sat: 90 } }, { n: T('Drama', 'دراما'), a: { contrast: 145, bright: 90, sat: 80 } }];

let adjTimer = 0;
props.addEventListener('input', e => {
  const a = e.target.dataset.adj, b = e.target.dataset.brush, w = e.target.dataset.wand, tk = e.target.dataset.t;
  if (a) { if (!adjTimer) commit(); clearTimeout(adjTimer); adjTimer = setTimeout(() => adjTimer = 0, 600); active.adj[a] = +e.target.value; e.target.previousElementSibling.querySelector('output').textContent = e.target.value + ({ bright: '%', contrast: '%', sat: '%', hue: '°', blur: 'px', gray: '%', sepia: '%', invert: '%' }[a] || ''); render(); }
  if (b) { brush[b] = +e.target.value; e.target.previousElementSibling.querySelector('output').textContent = e.target.value + (b === 'size' ? 'px' : '%'); }
  if (w === 'tol') { wand.tol = +e.target.value; e.target.previousElementSibling.querySelector('output').textContent = e.target.value; }
  if (e.target.matches('[data-tval]') || tk) { const t = active.text; if (!t) return;
    if (e.target.matches('[data-tval]')) t.value = e.target.value; else if (tk === 'shadow') t.shadow = e.target.checked; else t[tk] = tk === 'size' || tk === 'weight' ? +e.target.value : e.target.value;
    renderText(active); render(); dirty = true; }
});
props.addEventListener('change', e => { const w = e.target.dataset.wand; if (w && w !== 'tol') wand[w] = e.target.checked; if (e.target.dataset.t) commit(); });
props.addEventListener('click', e => {
  if (e.target.closest('[data-adjreset]')) { commit(); active.adj = { ...ADJ0 }; render(); panels(); }
  if (e.target.closest('[data-auto]')) FILTERS.auto();
  const lk = e.target.closest('[data-look]'); if (lk) { commit(); active.adj = { ...ADJ0, ...LOOKS[+lk.dataset.look].a }; render(); panels(); }
  const r = e.target.closest('[data-ratio]'); if (r) { cropRatio = r.dataset.ratio; if (cropRatio !== 'free') { const k = +cropRatio; let w = doc.w, h = w / k; if (h > doc.h) { h = doc.h; w = h * k; }
    cropBox = [(doc.w - w) / 2, (doc.h - h) / 2, w, h]; drawOver(); cropBar(); } }
});
let cropRatio = 'free';
layersEl.addEventListener('click', e => { const v = e.target.closest('[data-vis]'); if (v) { const l = doc.layers.find(x => x.id === v.dataset.vis); commit(); l.visible = !l.visible; render(); panels(); return; }
  const row = e.target.closest('[data-lid]'); if (row && !e.target.matches('input')) { active = doc.layers.find(x => x.id === row.dataset.lid); panels(); } });
layersEl.addEventListener('focusin', e => { const row = e.target.closest('[data-lid]'); if (row) { const l = doc.layers.find(x => x.id === row.dataset.lid); if (l !== active) { active = l; panels(); } } });
layersEl.addEventListener('change', e => { const id = e.target.dataset.rename; if (id) { const l = doc.layers.find(x => x.id === id); l.name = e.target.value.trim() || l.name; } });
$('[data-lopacity]').addEventListener('input', e => { if (!adjTimer) commit(); clearTimeout(adjTimer); adjTimer = setTimeout(() => adjTimer = 0, 600); active.opacity = e.target.value / 100; $('[data-lopv]').textContent = e.target.value + '%'; render(); });
$('[data-lblend]').addEventListener('change', e => { commit(); active.blend = e.target.value; render(); });
const LACT = {
  add: () => { commit(); const l = layer({ name: T('Layer', 'طبقة') + ' ' + (doc.layers.length + 1) }); doc.layers.splice(doc.layers.indexOf(active) + 1, 0, l); active = l; },
  dup: () => { commit(); const l = layer({ ...active, id: uid(), name: active.name + T(' copy', ' نسخة'), canvas: copyCanvas(active.canvas), adj: { ...active.adj }, text: active.text && { ...active.text } }); doc.layers.splice(doc.layers.indexOf(active) + 1, 0, l); active = l; },
  del: () => { if (doc.layers.length < 2) return say(T('A photo needs at least one layer.', 'الصورة محتاجة طبقة واحدة على الأقل.')); commit(); const i = doc.layers.indexOf(active); doc.layers.splice(i, 1); active = doc.layers[Math.max(0, i - 1)]; },
  up: () => { const i = doc.layers.indexOf(active); if (i >= doc.layers.length - 1) return; commit(); doc.layers.splice(i, 1); doc.layers.splice(i + 1, 0, active); },
  down: () => { const i = doc.layers.indexOf(active); if (i <= 0) return; commit(); doc.layers.splice(i, 1); doc.layers.splice(i - 1, 0, active); },
  merge: () => { const i = doc.layers.indexOf(active); if (i <= 0) return; commit(); const below = doc.layers[i - 1], c = mkCanvas(doc.w, doc.h), x = c.getContext('2d');
    for (const l of [below, active]) { x.save(); x.globalAlpha = l.opacity; x.globalCompositeOperation = l.blend; x.filter = filterOf(l.adj); x.drawImage(l.canvas, 0, 0); x.restore(); }
    below.canvas = c; below.adj = { ...ADJ0 }; below.opacity = 1; below.blend = 'source-over'; below.text = null; doc.layers.splice(i, 1); active = below; },
  flat: () => { commit(); const c = mkCanvas(doc.w, doc.h); c.getContext('2d').drawImage(view, 0, 0); doc.layers = [layer({ name: T('Background', 'الخلفية'), canvas: c })]; active = doc.layers[0]; },
};
$$('[data-lact]').forEach(b => b.addEventListener('click', () => { if (!doc) return; LACT[b.dataset.lact](); render(); panels(); }));

// ---------- tools ----------
function setTool(k) { tool = k; $$('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === k))); root.dataset.tool = k;
  if (k !== 'crop') { cropBox = null; cropBar(); } if (doc) { panels(); drawOver(); } }
$$('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
function setColor(c) { brush.color = c; $('[data-color]').value = c; $('[data-swatch]').style.background = c; }
$('[data-color]').addEventListener('input', e => setColor(e.target.value));
$('[data-swap]').addEventListener('click', () => { const b = $('[data-color2]').value; $('[data-color2]').value = brush.color; setColor(b); });

// ---------- menus ----------
const MENU = {
  new: () => $('[data-start]').hidden = false, open: () => pick.click(),
  'save-cloud': () => saveCloud(), 'save-fd': () => download(new Blob([JSON.stringify(serialize())], { type: 'application/json' }), base() + '.fdraft'),
  'rot-l': () => rotate(-1), 'rot-r': () => rotate(1), 'flip-h': () => flip(true), 'flip-v': () => flip(false),
  'img-size': () => ask(T('Image size', 'مقاس الصورة'), doc.w, doc.h, true, (w, h) => resizeImage(w, h)),
  'canvas-size': () => ask(T('Canvas size', 'مقاس اللوحة'), doc.w, doc.h, false, (w, h) => canvasSize(w, h)),
  'sel-all': selectAll, deselect, 'sel-inv': invertSel, 'sel-del': clearSel, 'sel-fill': () => fillSel(brush.color), 'sel-layer': () => selToLayer(false), 'sel-cut': () => selToLayer(true),
  'remove-bg': removeBackground,
  ...Object.fromEntries(Object.keys(FILTERS).map(k => ['f-' + k, FILTERS[k]])),
};
$$('[data-m]').forEach(b => b.addEventListener('click', () => { window.EDClosePops && window.EDClosePops(); if (!doc && !['new', 'open'].includes(b.dataset.m)) return say(T('Open a photo first.', 'افتح صورة الأول.')); MENU[b.dataset.m](); }));
$('[data-undo]').addEventListener('click', undo); $('[data-redo]').addEventListener('click', redo);
$('[data-zin]').addEventListener('click', () => { zoom = Math.min(16, zoom * 1.25); applyZoom(); });
$('[data-zout]').addEventListener('click', () => { zoom = Math.max(.02, zoom / 1.25); applyZoom(); });
$('[data-zfit]').addEventListener('click', fit);
$('[data-z100]')?.addEventListener('click', () => { zoom = 1; applyZoom(); });
$('[data-cropok]').addEventListener('click', applyCrop); $('[data-cropno]').addEventListener('click', cancelCrop);
stage.addEventListener('wheel', e => { if (!doc || !(e.ctrlKey || e.metaKey)) return; e.preventDefault(); zoom = clamp(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1), .02, 16); applyZoom(); }, { passive: false });
function ask(title, w, h, lock, done) { const d = $('[data-size-dlg]'); d.querySelector('h3').textContent = title; const iw = d.querySelector('[data-sw]'), ih = d.querySelector('[data-sh]'), lk = d.querySelector('[data-slock]');
  iw.value = w; ih.value = h; lk.checked = lock; const r = w / h;
  iw.oninput = () => { if (lk.checked) ih.value = Math.round(iw.value / r); }; ih.oninput = () => { if (lk.checked) iw.value = Math.round(ih.value * r); };
  d.querySelector('[data-sok]').onclick = () => { const W = clamp(+iw.value | 0, 1, 8000), H = clamp(+ih.value | 0, 1, 8000); d.close(); done(W, H); };
  d.showModal(); }
$$('[data-size-dlg] [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));

// ---------- export ----------
const base = () => (doc.name || 'photo').replace(/[^\w\u0600-\u06FF .-]+/g, '').trim() || 'photo';
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
function flatBlob(type, q) { draw(); const c = mkCanvas(doc.w, doc.h), x = c.getContext('2d'); if (type === 'image/jpeg') { x.fillStyle = '#fff'; x.fillRect(0, 0, doc.w, doc.h); }
  x.drawImage(view, 0, 0); return new Promise(r => c.toBlob(r, type, q)); }
$$('[data-dl]').forEach(b => b.addEventListener('click', async () => { window.EDClosePops && window.EDClosePops(); if (!doc) return;
  const k = b.dataset.dl; if (k === 'psd') return savePsd().catch(() => say(T('The PSD could not be written.', 'ملف PSD ما اتكتبش.'), true)); const q = +$('[data-q]').value / 100, type = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }[k];
  download(await flatBlob(type, q), base() + '.' + k); dirty = false; say(T('Downloaded.', 'اتنزّل.')); }));
function serialize() { return { app: 'FotoDraft', v: 1, w: doc.w, h: doc.h, name: doc.name, layers: doc.layers.map(l => ({ name: l.name, visible: l.visible, opacity: l.opacity, blend: l.blend, adj: l.adj, text: l.text, png: l.canvas.toDataURL('image/png') })) }; }
async function load(j) { newDoc(j.w, j.h, null, j.name); doc.layers = [];
  for (const s of j.layers) { const l = layer({ name: s.name, visible: s.visible, opacity: s.opacity, blend: s.blend, adj: { ...ADJ0, ...s.adj }, text: s.text });
    const img = new Image(); img.src = s.png; await img.decode().catch(() => {}); l.canvas.getContext('2d').drawImage(img, 0, 0); doc.layers.push(l); }
  active = doc.layers.at(-1); render(); panels(); }
async function saveCloud() { if (!window.EDCloud) return; say(T('Saving to your files…', 'بيتحفظ في ملفاتك…'));
  try { await window.EDCloud.upload(new File([await flatBlob('image/png')], base() + '.png', { type: 'image/png' }));
    await window.EDCloud.upload(new File([JSON.stringify(serialize())], base() + '.fdraft', { type: 'application/json' }));
    dirty = false; say(T('Saved to your files: the picture and the editable .fdraft.', 'اتحفظ في ملفاتك: الصورة وملف .fdraft اللي يتعدّل.'));
  } catch (e) { say(e.message === 'unavailable' ? T('Cloud files are not switched on yet. Download instead.', 'ملفات السحابة لسه ما اتفعّلتش. نزّل الملف بدالها.') : T('Could not save. Try again.', 'الحفظ ما نجحش. جرّب تاني.'), true); } }

// ---------- Photoshop and Illustrator files ----------
// PSD / PSB: read and written with ag-psd (MIT). Each layer comes in as a layer: name, place, opacity, blend, visibility,
// folder, mask, clipping and editable text. What this editor cannot draw yet is named, never dropped in silence, and the
// picture as its own program saved it comes in as a hidden layer at the bottom to compare with.
// AI and PDF: the PDF part of the file is drawn by pdf.js, one layer for each layer named in it.
const VENDOR = new URL('../vendor/', document.currentScript ? document.currentScript.src : location.href).href;
const FROM_PSD = { normal: 'source-over', 'pass through': 'source-over', multiply: 'multiply', screen: 'screen', overlay: 'overlay', darken: 'darken', lighten: 'lighten', 'color dodge': 'color-dodge', 'color burn': 'color-burn', 'soft light': 'soft-light', 'hard light': 'hard-light', difference: 'difference', hue: 'hue', saturation: 'saturation', color: 'color', luminosity: 'luminosity',
  'linear dodge': 'screen', 'linear burn': 'multiply', 'vivid light': 'hard-light', 'linear light': 'hard-light', 'pin light': 'hard-light', 'hard mix': 'hard-light', exclusion: 'difference', 'darker color': 'darken', 'lighter color': 'lighten', dissolve: 'source-over', subtract: 'difference', divide: 'color-dodge' };
const EXACT = new Set(['normal', 'pass through', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'color dodge', 'color burn', 'soft light', 'hard light', 'difference', 'hue', 'saturation', 'color', 'luminosity']);
const TO_PSD = Object.fromEntries(Object.entries(FROM_PSD).filter(([k]) => EXACT.has(k) && k !== 'pass through').map(([a, b]) => [b, a]));
const FX_NAMES = { dropShadow: T('drop shadow', 'ظل'), innerShadow: T('inner shadow', 'ظل داخلي'), outerGlow: T('outer glow', 'توهج خارجي'), innerGlow: T('inner glow', 'توهج داخلي'), bevel: T('bevel', 'بروز'), stroke: T('stroke', 'حد'), solidFill: T('colour overlay', 'لون فوق الطبقة'), gradientOverlay: T('gradient overlay', 'تدرّج فوق الطبقة'), patternOverlay: T('pattern overlay', 'نقش فوق الطبقة'), satin: T('satin', 'ساتان') };
const hex = c => c && c.r != null ? '#' + [c.r, c.g, c.b].map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('') : '#000000';
const pathOf = (vm, k) => { const p = new Path2D(); for (const q of vm.paths || []) { const n = q.knots; if (!n || !n.length) continue; const at = i => n[(i + n.length) % n.length].points.map(v => v * k);
  p.moveTo(at(0)[2], at(0)[3]); for (let i = 1; i <= n.length - (q.open ? 1 : 0); i++) { const a = at(i - 1), b = at(i); p.bezierCurveTo(a[4], a[5], b[0], b[1], b[2], b[3]); } p.closePath(); } return p; };
const cutOf = vm => (vm.paths || []).some(p => p.operation && p.operation !== 'combine') ? 'evenodd' : 'nonzero';
const yieldUi = () => new Promise(r => setTimeout(r, 0));
async function openPsd(f) {
  say(T('Opening the layers…', 'بنفتح الطبقات…'));
  const { readPsd } = await import(VENDOR + 'ag-psd/psd.min.mjs'), psd = readPsd(await f.arrayBuffer(), { skipThumbnail: true, skipLinkedFilesData: true });
  let lostG = false; const flat = []; (function walk(list, path, op, vis) { for (const l of list || []) { const o = op * (l.opacity ?? 1), v = vis && !l.hidden;
    if (l.children) { if (l.artboard && l.artboard.color && l.artboard.backgroundType !== 3) { const r = l.artboard.rect; flat.push({ l: { name: T('Artboard', 'لوحة'), artboard: r, vectorFill: { type: 'color', color: l.artboard.backgroundType === 2 ? { r: 0, g: 0, b: 0 } : l.artboard.backgroundType === 1 ? { r: 255, g: 255, b: 255 } : l.artboard.color } }, path: path.concat(l.name), o, v }); }
      if (l.mask || l.vectorMask) lostG = true; walk(l.children, path.concat(l.name || T('Group', 'مجموعة')), o, v); } else flat.push({ l, path, o, v }); } })(psd.children, [], 1, true);
  // every layer is a full canvas here, so a very large file is brought in smaller instead of taking the tab down
  const need = psd.width * psd.height * 4 * (flat.length + 1), k = Math.min(1, 6000 / Math.max(psd.width, psd.height), Math.sqrt(1.1e9 / need));
  const lost = new Set(); if (psd.colorMode != null && psd.colorMode !== 3) lost.add(T('its colour mode (opened as RGB)', 'نظام الألوان بتاعه (اتفتح RGB)')); if ((psd.bitsPerChannel || 8) > 8) lost.add(T('more than 8 bits of colour', 'عمق ألوان أكتر من 8 بت'));
  newDoc(Math.max(1, Math.round(psd.width * k)), Math.max(1, Math.round(psd.height * k)), null, f.name.replace(/\.[^.]+$/, '')); doc.layers = [];
  let clipBase = null; if (lostG) lost.add(T('masks on a whole group', 'الماسك على مجموعة كاملة'));
  if (psd.canvas) { const c = layer({ name: T('Saved picture, to compare', 'الصورة المحفوظة، للمقارنة'), visible: false }); c.canvas.getContext('2d').drawImage(psd.canvas, 0, 0, doc.w, doc.h); doc.layers.push(c); }
  for (const { l, path, o, v } of flat) {
    const name = path.concat(l.name || T('Layer', 'طبقة')).join(' / ');
    if (l.adjustment) lost.add(T('adjustment layers', 'طبقات التعديل (Adjustment)'));
    const solid = !l.canvas && !l.adjustment && l.vectorFill && l.vectorFill.type === 'color';
    if (!l.canvas && !solid) { if (!l.adjustment && (l.vectorFill || l.vectorMask)) lost.add(T('shapes without pixels', 'أشكال من غير بكسلات')); if (!l.clipping) clipBase = null; continue; }
    const n = layer({ name, visible: v, opacity: o * (l.fillOpacity ?? 1), blend: FROM_PSD[l.blendMode] || 'source-over' }), x = n.canvas.getContext('2d');
    if (l.blendMode && !EXACT.has(l.blendMode)) lost.add(T('blend mode ', 'طريقة الدمج ') + l.blendMode);
    if (l.effects && !l.effects.disabled) for (const [e, val] of Object.entries(l.effects)) if (FX_NAMES[e] && [].concat(val).some(q => q && q.enabled !== false)) lost.add(FX_NAMES[e]);
    if (l.placedLayer) lost.add(T('smart objects (opened as pixels)', 'Smart Objects (اتفتحت بكسلات)'));
    x.imageSmoothingQuality = 'high'; if (solid) { x.fillStyle = hex(l.vectorFill.color); const r = l.artboard; r ? x.fillRect(r.left * k, r.top * k, (r.right - r.left) * k, (r.bottom - r.top) * k) : x.fillRect(0, 0, doc.w, doc.h); }
    else x.drawImage(l.canvas, (l.left || 0) * k, (l.top || 0) * k, l.canvas.width * k, l.canvas.height * k);
    if (l.vectorMask && !l.vectorMask.disable && (l.vectorMask.paths || []).length && !l.vectorMask.invert) { const p = pathOf(l.vectorMask, k);
      if ((l.vectorMask.paths || []).every(q => !q.operation || q.operation === 'combine') || solid) { x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; x.fill(p, cutOf(l.vectorMask)); x.globalCompositeOperation = 'source-over'; } lost.add(T('shape outlines (they are applied)', 'حدود الأشكال المتجهة (متطبّقة)')); }
    if (l.mask && l.mask.canvas && !l.mask.disabled) { // a mask is grey: white shows, black hides
      const m = mkCanvas(doc.w, doc.h), mx = m.getContext('2d'), d0 = l.mask.defaultColor ?? 0, dens = l.mask.userMaskDensity ?? 1; mx.fillStyle = `rgb(${d0},${d0},${d0})`; mx.fillRect(0, 0, doc.w, doc.h);
      mx.drawImage(l.mask.canvas, (l.mask.left || 0) * k, (l.mask.top || 0) * k, l.mask.canvas.width * k, l.mask.canvas.height * k);
      const d = mx.getImageData(0, 0, doc.w, doc.h); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = 255 - (255 - d.data[i]) * dens; mx.putImageData(d, 0, 0);
      x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); x.globalCompositeOperation = 'source-over'; lost.add(T('masks as separate parts (they are applied)', 'الماسكات كجزء منفصل (متطبّقة على الطبقة)')); }
    if (l.clipping && clipBase) { x.globalCompositeOperation = 'destination-in'; x.drawImage(clipBase, 0, 0); x.globalCompositeOperation = 'source-over'; } else clipBase = n.canvas;
    if (l.text && l.text.text) { const s = l.text.style || {}, tr = l.text.transform || [1, 0, 0, 1, 0, 0], size = Math.max(6, Math.round((s.fontSize || 24) * Math.hypot(tr[2], tr[3]) * k));
      n.text = { value: l.text.text.replace(/\r/g, '\n'), x: Math.round((l.left || 0) * k), y: Math.round((l.top || 0) * k), wbox: Math.round((l.canvas.width + (s.fontSize || 24)) * k), size, font: 'Thmanyah Sans', weight: s.fauxBold || /bold|black|heavy/i.test(s.font?.name || '') ? 700 : 400, italic: !!s.fauxItalic || /italic|oblique/i.test(s.font?.name || ''), color: hex(s.fillColor), shadow: false };
      lost.add(T('fonts, once you edit a text (', 'الخط، أول ما تعدّل النص (') + (s.font?.name || '?') + ')'); }
    doc.layers.push(n); if (doc.layers.length % 6 === 0) await yieldUi();
  }
  if (!doc.layers.some(l => l.visible) && doc.layers[0]) doc.layers[0].visible = true;
  finishOpen(flat.length, k, lost);
}
async function openPdfArt(f) {
  say(T('Opening the layers…', 'بنفتح الطبقات…'));
  const data = new Uint8Array(await f.arrayBuffer()), head = String.fromCharCode(...data.slice(0, 1024));
  if (!head.includes('%PDF')) { const e = new Error('nopdf'); e.nopdf = 1; throw e; }
  const pdfjs = await import(VENDOR + 'pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = VENDOR + 'pdfjs/pdf.worker.min.mjs';
  const pdf = await pdfjs.getDocument({ data, isEvalSupported: false }).promise, page = await pdf.getPage(1), v1 = page.getViewport({ scale: 1 }), k = clamp(3000 / Math.max(v1.width, v1.height), .2, 4), vp = page.getViewport({ scale: k });
  const cfg = await pdf.getOptionalContentConfig(), groups = Object.entries(cfg.getGroups?.() || Object.fromEntries(cfg) || {}).filter(([, g]) => g && g.name);
  newDoc(Math.round(vp.width), Math.round(vp.height), null, f.name.replace(/\.[^.]+$/, '')); doc.layers = [];
  const paint = async (only) => { const c = mkCanvas(doc.w, doc.h), oc = await pdf.getOptionalContentConfig(); groups.forEach(([id]) => oc.setVisibility(id, only.has(id), false));
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp, background: 'rgba(0,0,0,0)', optionalContentConfigPromise: Promise.resolve(oc) }).promise; return c; };
  const inked = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; };
  if (!groups.length || groups.length > 60) doc.layers.push(layer({ name: T('Artwork', 'التصميم'), canvas: await paint(new Set(groups.map(g => g[0]))) }));
  else { const rest = await paint(new Set()); if (inked(rest)) doc.layers.push(layer({ name: T('Outside any layer', 'برّه الطبقات'), canvas: rest }));
    for (const [id, g] of groups) { const c = await paint(new Set([id])); // what is outside every layer is drawn each time: take it off again
      if (doc.layers[0] && doc.layers[0].canvas === rest) { const x = c.getContext('2d'), a = x.getImageData(0, 0, doc.w, doc.h), b = rest.getContext('2d').getImageData(0, 0, doc.w, doc.h).data; for (let i = 0; i < b.length; i += 4) if (b[i + 3] && a.data[i] === b[i] && a.data[i + 1] === b[i + 1] && a.data[i + 2] === b[i + 2] && a.data[i + 3] === b[i + 3]) a.data[i + 3] = 0; x.putImageData(a, 0, 0); }
      if (inked(c)) doc.layers.push(layer({ name: g.name, canvas: c, visible: cfg.isVisible ? g.visible !== false : true })); await yieldUi(); } }
  if (!doc.layers.length) doc.layers.push(layer({ name: T('Artwork', 'التصميم') }));
  const n = doc.layers.length, lost = new Set([T('vector shapes and text (opened as pixels)', 'الأشكال المتجهة والنصوص (اتفتحت بكسلات)')]); if (pdf.numPages > 1) lost.add(T('the other pages or artboards', 'باقي الصفحات أو الـ Artboards'));
  finishOpen(n, 1, lost);
}
function finishOpen(n, k, lost) {
  active = doc.layers.filter(l => l.visible).at(-1) || doc.layers.at(-1); hideStart(); fit(); render(); panels(); say(T(n + ' layers opened.', 'اتفتح ' + n + ' طبقة.'));
  if (k < 1) lost.add(T('full size (opened at ', 'المقاس الكامل (اتفتح بـ ') + Math.round(k * 100) + '%)');
  if (!lost.size) return; const d = $('[data-lost-dlg]'); d.querySelector('ul').innerHTML = [...lost].map(x => '<li>' + String(x).replace(/[&<>]/g, '') + '</li>').join(''); d.showModal();
}
async function savePsd() { say(T('Writing the PSD…', 'بنكتب ملف PSD…')); draw(); const { writePsd } = await import(VENDOR + 'ag-psd/psd.min.mjs');
  const baked = l => { const c = mkCanvas(doc.w, doc.h), x = c.getContext('2d'); x.filter = filterOf(l.adj); x.drawImage(l.canvas, 0, 0); return c; };
  const out = writePsd({ width: doc.w, height: doc.h, canvas: copyCanvas(view), children: doc.layers.map(l => ({ name: l.name, opacity: l.opacity, hidden: !l.visible, blendMode: TO_PSD[l.blend] || 'normal', top: 0, left: 0, canvas: baked(l) })) }, { trimImageData: true });
  download(new Blob([out], { type: 'image/vnd.adobe.photoshop' }), base() + '.psd'); dirty = false; say(T('Downloaded.', 'اتنزّل.')); }

// ---------- ways in ----------
const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'image/*,.fdraft,.psd,.psb,.ai,.pdf'; pick.hidden = true; document.body.appendChild(pick);
pick.addEventListener('change', () => { const f = pick.files[0]; pick.value = ''; if (f) openFile(f); });
function openFile(f) {
  if (/\.fdraft$/i.test(f.name)) { f.text().then(t => load(JSON.parse(t))).catch(() => say(T('That .fdraft file could not be read.', 'ملف .fdraft ده ما اتقريش.'), true)); hideStart(); return; }
  const sorry = err => { console.error(err); say(err && err.nopdf ? T('This AI file was saved without its PDF part. In Illustrator, save it with "Create PDF Compatible File" on.', 'ملف AI ده محفوظ من غير جزء الـ PDF. احفظه من Illustrator وفعّل Create PDF Compatible File.') : T('This file could not be opened.', 'الملف ده ما اتفتحش.'), true); };
  if (/\.(psd|psb)$/i.test(f.name)) return openPsd(f).catch(sorry);
  if (/\.(ai|ait|pdf)$/i.test(f.name)) return openPdfArt(f).catch(sorry);
  if (!/^image\//.test(f.type)) return say(T('FotoDraft opens pictures, PSD, PSB, AI, PDF and .fdraft.', 'FotoDraft بيفتح الصور وPSD وPSB وAI وPDF و‎.fdraft.'), true);
  const img = new Image(); img.onload = () => { openImage(img, f.name); URL.revokeObjectURL(img.src); hideStart(); }; img.onerror = () => say(T('This picture could not be opened.', 'الصورة دي ما اتفتحتش.'), true);
  const rd = new FileReader(); rd.onload = () => img.src = rd.result; rd.readAsDataURL(f);
}
const DO = new URLSearchParams(location.search).get('do');
function hideStart() { $('[data-start]').hidden = true;
  if (DO === 'removebg' && doc && !hideStart.done) { hideStart.done = 1; setTimeout(removeBackground, 60); } }
$$('[data-open]').forEach(b => b.addEventListener('click', () => pick.click()));
$$('[data-sample]').forEach(b => b.addEventListener('click', () => { const img = new Image(); img.onload = () => { openImage(img, b.dataset.sample); hideStart(); }; img.src = PH + b.dataset.sample + '.jpg'; }));
$$('[data-blank]').forEach(b => b.addEventListener('click', () => { const [w, h] = b.dataset.blank.split('x').map(Number); newDoc(w, h, '#ffffff'); hideStart(); }));
$('[data-start-close]').addEventListener('click', () => { if (doc) hideStart(); });
let dragN = 0; const drop = $('[data-drop]');
addEventListener('dragenter', e => { if (![...(e.dataTransfer?.types || [])].includes('Files')) return; dragN++; drop.hidden = false; });
addEventListener('dragleave', () => { if (--dragN <= 0) { dragN = 0; drop.hidden = true; } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); dragN = 0; drop.hidden = true; const f = e.dataTransfer.files[0]; if (!f) return;
  if (doc && /^image\//.test(f.type) && !/\.(psd|psb)$/i.test(f.name)) { const img = new Image(); img.onload = () => { commit(); const l = layer({ name: f.name.replace(/\.[^.]+$/, '') }), k = Math.min(1, doc.w / img.width, doc.h / img.height);
    l.canvas.getContext('2d').drawImage(img, (doc.w - img.width * k) / 2, (doc.h - img.height * k) / 2, img.width * k, img.height * k); doc.layers.push(l); active = l; render(); panels(); };
    const rd = new FileReader(); rd.onload = () => img.src = rd.result; rd.readAsDataURL(f); } else openFile(f); });
addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])].find(x => /^image\//.test(x.type)); if (!f) return;
  if (!doc) return openFile(f); const img = new Image(); img.onload = () => { commit(); const l = layer({ name: T('Pasted', 'ملصوق') }); l.canvas.getContext('2d').drawImage(img, 0, 0); doc.layers.push(l); active = l; render(); panels(); };
  const rd = new FileReader(); rd.onload = () => img.src = rd.result; rd.readAsDataURL(f); });
addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

// ---------- keyboard (the usual photo-editor keys) ----------
const KEYS = { v: 'move', b: 'brush', e: 'eraser', m: 'select', w: 'wand', c: 'crop', t: 'text', i: 'eyedrop', g: 'fill', h: 'hand' };
addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,select')) return; const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') { space = true; root.classList.add('panning'); e.preventDefault(); return; }
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (!doc) return;
  const go = f => { e.preventDefault(); f(); }, lay = a => go(() => { LACT[a](); render(); panels(); }), code = e.code, sh = e.shiftKey, alt = e.altKey;
  if (mod && alt && k === 'a') return go(() => {}); // every layer is not a thing here yet
  if (mod && sh && k === 'd') return go(() => { if (lastSel) { sel = lastSel; drawOver(); } });
  if (mod && sh && k === 'j') return go(() => selToLayer(true));
  if (mod && sh && alt && code === 'KeyN') return lay('add');
  if (mod && sh && alt && code === 'KeyW') return go(() => $('[data-dd=fd-dl]').click());
  if (mod && alt && code === 'KeyI' && !sh) return go(MENU['img-size']);
  if (mod && alt && code === 'KeyC') return go(MENU['canvas-size']);
  if (mod && k === 'i' && !sh && !alt) return go(() => { commit(); active.adj.invert = active.adj.invert ? 0 : 100; render(); panels(); });
  if (mod && k === 'e') return lay(sh ? 'flat' : 'merge');
  if (mod && code === 'BracketRight') { if (alt || sh) while (doc.layers.at(-1) !== active) LACT.up(); else LACT.up(); return go(() => { render(); panels(); }); }
  if (mod && code === 'BracketLeft') { if (alt || sh) while (doc.layers[0] !== active) LACT.down(); else LACT.down(); return go(() => { render(); panels(); }); }
  if (mod && (k === ',' || code === 'Comma')) return go(() => { commit(); active.visible = !active.visible; render(); panels(); });
  if (mod && k === '1') return go(() => { zoom = 1; applyZoom(); });
  if (mod && k === '2') return go(() => { zoom = 2; applyZoom(); });
  if (!mod && alt && (code === 'Period' || code === 'Comma')) return go(() => { active = code === 'Period' ? doc.layers.at(-1) : doc.layers[0]; panels(); });
  if (!mod && !alt && /^Digit\d$/.test(code) && !sh) return go(() => { commit(); const n = +code[5]; active.opacity = n ? n / 10 : 1; render(); panels(); });
  if (!mod && k === 'd') return go(() => { $('[data-color2]').value = '#ffffff'; setColor('#000000'); });
  if (mod && k === 'a') { e.preventDefault(); selectAll(); return; }
  if (mod && k === 'd') { e.preventDefault(); deselect(); return; }
  if (mod && e.shiftKey && k === 'i') { e.preventDefault(); invertSel(); return; }
  if (mod && k === 'j') { e.preventDefault(); sel ? selToLayer(false) : (LACT.dup(), render(), panels()); return; }
  if (mod && k === 's') { e.preventDefault(); saveCloud(); return; }
  if (mod && (k === '=' || k === '+')) { e.preventDefault(); zoom = Math.min(16, zoom * 1.25); applyZoom(); return; }
  if (mod && k === '-') { e.preventDefault(); zoom = Math.max(.02, zoom / 1.25); applyZoom(); return; }
  if (mod && k === '0') { e.preventDefault(); fit(); return; }
  if (mod) return;
  if (k === 'enter' && cropBox) return applyCrop();
  if (k === 'escape') { if (cropBox) cancelCrop(); else deselect(); return; }
  if ((k === 'delete' || k === 'backspace') && sel) { e.preventDefault(); clearSel(); return; }
  if (k === '[') { brush.size = Math.max(1, Math.round(brush.size * .85)); panels(); return; }
  if (k === ']') { brush.size = Math.min(400, Math.round(brush.size * 1.18) + 1); panels(); return; }
  if (k === 'x') { $('[data-swap]').click(); return; }
  const byKey = KEYS[k] || KEYS[(e.code.match(/^Key([A-Z])$/) || [])[1]?.toLowerCase()]; // also on an Arabic keyboard
  if (byKey) setTool(byKey);
});
addEventListener('keyup', e => { if (e.code === 'Space') { space = false; root.classList.remove('panning'); } });

// ---------- status ----------
let sayT = 0; const st = $('[data-status]');
function say(m, bad) { st.textContent = m; st.classList.toggle('bad', !!bad); clearTimeout(sayT); sayT = setTimeout(() => st.textContent = '', 4200); }
$('[data-name]').addEventListener('change', e => { if (doc) doc.name = e.target.value.trim() || doc.name; });
setTool('move'); setColor('#111111');
const q = new URLSearchParams(location.search).get('sample'); if (q && /^[a-z]+$/.test(q)) $(`[data-sample="${q}"]`)?.click();
})();
