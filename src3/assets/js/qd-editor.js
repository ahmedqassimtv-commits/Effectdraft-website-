// QuickDraft editor on the web (effectdraft.com/quickdraft/editor/): a design canvas in the browser, arranged like the
// quick-design web apps: a rail of panels (Templates, Text, Photos, Elements, Uploads, Layers) on the start side,
// the canvas in the middle, the selected item's settings on the end side, and Undo / Redo / Resize / Download on top.
// Everything runs here: the design is kept on this browser as you work, and "Save to Files" puts a PNG and the
// editable .qdraft file in your EffectDraft files. Export draws the design again on a <canvas>, so what you
// download is exactly the layout, at full size: PNG, JPG or PDF (pdf-core.js).
(() => {
'use strict';
const root = document.querySelector('[data-qde]'); if (!root) return;
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PH = root.dataset.photos; // base URL of the free photos
const uid = () => Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- sizes, fonts, templates ----------
const SIZES = [
  ['post', T('Square post', 'بوست مربع'), 1080, 1080], ['portrait', T('Portrait post', 'بوست طولي'), 1080, 1350],
  ['story', T('Story or reel', 'ستوري أو ريل'), 1080, 1920], ['thumb', T('Video thumbnail', 'صورة فيديو مصغّرة'), 1280, 720],
  ['slide', T('Presentation', 'عرض تقديمي'), 1920, 1080], ['flyer', T('Flyer (A4)', 'فلاير (A4)'), 1240, 1754],
  ['cover', T('Facebook cover', 'غلاف فيسبوك'), 1640, 624], ['logo', T('Logo', 'لوجو'), 1000, 1000]];
const FONTS = ['Barlow', 'Thmanyah Sans', 'Thmanyah Serif Display', 'Vazirmatn', 'Georgia', 'Arial', 'Times New Roman', 'Courier New'];
const text = (o) => Object.assign({ id: uid(), type: 'text', x: 80, y: 80, w: 600, h: 120, rot: 0, opacity: 1, text: T('Your text', 'نصك هنا'),
  font: 'Barlow', size: 72, weight: 700, italic: false, align: 'start', color: '#111111', lineH: 1.1, letter: 0, hidden: false }, o);
const shape = (o) => Object.assign({ id: uid(), type: 'rect', x: 100, y: 100, w: 300, h: 300, rot: 0, opacity: 1, fill: '#74AAFF', stroke: '#111111', strokeW: 0, radius: 0, hidden: false }, o);
const photo = (o) => Object.assign({ id: uid(), type: 'image', x: 0, y: 0, w: 600, h: 400, rot: 0, opacity: 1, src: '', flip: false,
  bright: 100, contrast: 100, sat: 100, gray: 0, radius: 0, hidden: false }, o);
const TEMPLATES = {
  post: () => ({ w: 1080, h: 1080, bg: '#F8D5CF', els: [
    photo({ src: PH + 'coffee.jpg', x: 0, y: 380, w: 1080, h: 700 }),
    text({ x: 70, y: 70, w: 940, h: 260, text: 'ESPRESSO\nMONDAY', size: 128, weight: 700, color: '#5A1D10', lineH: .95 }),
    text({ x: 74, y: 330, w: 900, h: 50, text: T('Every cup starts as a draft', 'كل فنجان بيبدأ بمسودة'), size: 38, weight: 500, color: '#5A1D10' })] }),
  flyer: () => ({ w: 1240, h: 1754, bg: '#0B0B0D', els: [
    photo({ src: PH + 'rocket.jpg', x: 0, y: 0, w: 1240, h: 1050 }),
    shape({ type: 'rect', x: 0, y: 1050, w: 1240, h: 704, fill: '#0B0B0D' }),
    text({ x: 90, y: 1120, w: 1060, h: 340, text: 'LAUNCH\nNIGHT', size: 190, color: '#F2CF24', lineH: .92 }),
    text({ x: 94, y: 1500, w: 1000, h: 70, text: T('Friday · 8 PM · Main hall', 'الجمعة · 8 مساءً · القاعة الرئيسية'), size: 52, weight: 500, color: '#CFD6E6' })] }),
  sale: () => ({ w: 1080, h: 1350, bg: '#E4F25A', els: [
    shape({ type: 'ellipse', x: 420, y: -160, w: 860, h: 860, fill: '#FF5A4E' }),
    photo({ src: PH + 'cat.jpg', x: 520, y: 120, w: 480, h: 480, radius: 240 }),
    text({ x: 70, y: 720, w: 940, h: 300, text: T('BIG\nSALE', 'تخفيضات\nكبيرة'), size: 170, color: '#101114', lineH: .9 }),
    text({ x: 74, y: 1080, w: 900, h: 80, text: T('Up to 50% off this weekend', 'خصم لحد 50% في الويك إند'), size: 52, weight: 600, color: '#101114' })] }),
  thumb: () => ({ w: 1280, h: 720, bg: '#101114', els: [
    photo({ src: PH + 'sky.jpg', x: 0, y: 0, w: 1280, h: 720, bright: 80 }),
    shape({ type: 'rect', x: 60, y: 430, w: 620, h: 120, fill: '#74AAFF', radius: 16 }),
    text({ x: 90, y: 446, w: 580, h: 90, text: T('HOW STARS ARE BORN', 'إزاي النجوم بتتولد'), size: 64, color: '#0B1830' }),
    text({ x: 60, y: 120, w: 900, h: 280, text: T('Space,\nexplained', 'الفضاء\nببساطة'), size: 150, color: '#FFFFFF', lineH: .95 })] }),
  story: () => ({ w: 1080, h: 1920, bg: '#7C6CFF', els: [
    photo({ src: PH + 'coffee.jpg', x: 90, y: 520, w: 900, h: 900, radius: 450 }),
    text({ x: 90, y: 170, w: 900, h: 300, text: T('Open\nmic night', 'ليلة\nالمايك المفتوح'), size: 150, color: '#FFFFFF', lineH: .95 }),
    text({ x: 90, y: 1520, w: 900, h: 120, text: T('Thursday · 9 PM\nThe corner café', 'الخميس · 9 مساءً\nكافيه الناصية'), size: 58, weight: 600, color: '#FFFFFF', lineH: 1.2 })] }),
  quote: () => ({ w: 1080, h: 1080, bg: '#101114', els: [
    shape({ type: 'rect', x: 70, y: 70, w: 940, h: 940, fill: 'transparent', stroke: '#74AAFF', strokeW: 6 }),
    text({ x: 140, y: 300, w: 800, h: 420, text: T('“Every effect\nstarts as a draft.”', '«كل أثر\nبيبدأ بمسودة.»'), size: 96, font: 'Thmanyah Serif Display', weight: 700, color: '#FFFFFF', align: 'center', lineH: 1.1 }),
    text({ x: 140, y: 800, w: 800, h: 60, text: '— EffectDraft', size: 40, weight: 500, color: '#A8CBFF', align: 'center' })] }),
};
const TPL_LIST = [['post', T('Coffee post', 'بوست قهوة')], ['sale', T('Sale post', 'بوست تخفيضات')], ['flyer', T('Event flyer', 'فلاير حفلة')],
  ['thumb', T('YouTube thumbnail', 'صورة يوتيوب')], ['story', T('Event story', 'ستوري حدث')], ['quote', T('Quote card', 'كارت اقتباس')]];

// ---------- state, history ----------
const KEY = 'ed-qd-doc';
let doc, sel = null, hist = [], fut = [], zoom = 1, name = T('Untitled design', 'تصميم بدون اسم');
const snap = () => JSON.stringify({ doc, name });
function commit() { hist.push(snap()); if (hist.length > 80) hist.shift(); fut = []; save(); paint(); }
function undo() { if (hist.length < 2) return; fut.push(hist.pop()); restore(hist[hist.length - 1]); }
function redo() { if (!fut.length) return; const s = fut.pop(); hist.push(s); restore(s); }
function restore(s) { const o = JSON.parse(s); doc = o.doc; name = o.name; if (sel && !doc.els.find(e => e.id === sel)) sel = null; save(); paint(); }
function save() { try { localStorage.setItem(KEY, snap()); } catch (e) {} }
const el = id => doc.els.find(e => e.id === id);

// ---------- start: ?template=, ?size=, or what this browser kept ----------
const q = new URLSearchParams(location.search);
function startFrom(tpl, size) {
  if (tpl && TEMPLATES[tpl]) doc = TEMPLATES[tpl]();
  else { const z = SIZES.find(s => s[0] === size) || SIZES[0]; doc = { w: z[2], h: z[3], bg: '#FFFFFF', els: [] }; }
  name = tpl ? (TPL_LIST.find(t => t[0] === tpl) || [0, name])[1] : name;
}
try { const kept = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (q.get('template') || q.get('size')) startFrom(q.get('template'), q.get('size'));
  else if (kept && kept.doc) { doc = kept.doc; name = kept.name || name; } else startFrom('post'); } catch (e) { startFrom('post'); }
hist = [snap()];

// ---------- the canvas ----------
const stage = $('[data-stage]'), board = $('[data-board]'), wrap = $('[data-wrap]');
function fit() { const r = stage.getBoundingClientRect(); zoom = Math.min((r.width - 80) / doc.w, (r.height - 80) / doc.h); zoom = clamp(zoom, .05, 4); paint(); }
function filterOf(e) { return `brightness(${e.bright}%) contrast(${e.contrast}%) saturate(${e.sat}%) grayscale(${e.gray}%)`; }
function styleOf(e) {
  const base = `left:${e.x}px;top:${e.y}px;width:${e.w}px;height:${e.h}px;transform:rotate(${e.rot}deg);opacity:${e.opacity};${e.hidden ? 'display:none;' : ''}`;
  if (e.type === 'text') return base + `font-family:'${e.font}',sans-serif;font-size:${e.size}px;font-weight:${e.weight};font-style:${e.italic ? 'italic' : 'normal'};text-align:${e.align};color:${e.color};line-height:${e.lineH};letter-spacing:${e.letter}px`;
  if (e.type === 'image') return base + `border-radius:${e.radius}px`;
  if (e.type === 'line') return base + `height:${Math.max(1, e.strokeW || 6)}px;background:${e.fill}`;
  if (e.type === 'ellipse') return base + `border-radius:50%;background:${e.fill};box-shadow:inset 0 0 0 ${e.strokeW}px ${e.stroke}`;
  if (e.type === 'triangle') return base;
  return base + `border-radius:${e.radius}px;background:${e.fill};box-shadow:inset 0 0 0 ${e.strokeW}px ${e.stroke}`;
}
function inner(e) {
  if (e.type === 'text') return `<div class="qe-text" dir="auto">${esc(e.text).replace(/\n/g, '<br>')}</div>`;
  if (e.type === 'image') return `<img src="${esc(e.src)}" alt="" draggable="false" style="filter:${filterOf(e)};transform:scaleX(${e.flip ? -1 : 1})">`;
  if (e.type === 'triangle') return `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,0 100,100 0,100" fill="${e.fill}" stroke="${e.stroke}" stroke-width="${e.strokeW ? e.strokeW / Math.max(e.w, 1) * 100 : 0}"/></svg>`;
  return '';
}
function paint() {
  wrap.style.width = doc.w * zoom + 'px'; wrap.style.height = doc.h * zoom + 'px';
  board.style.width = doc.w + 'px'; board.style.height = doc.h + 'px'; board.style.transform = `scale(${zoom})`; board.style.background = doc.bg;
  const editing = board.querySelector('[contenteditable=true]');
  if (!editing) board.innerHTML = doc.els.map(e => `<div class="qe-el qe-${e.type}${e.id === sel ? ' sel' : ''}" data-id="${e.id}" style="${styleOf(e)}">${inner(e)}</div>`).join('');
  drawHandles(); $('[data-zoomv]').textContent = Math.round(zoom * 100) + '%';
  $('[data-name]').value = name; $('[data-undo]').disabled = hist.length < 2; $('[data-redo]').disabled = !fut.length;
  $('[data-sizev]').textContent = doc.w + ' × ' + doc.h;
  props(); layers();
}
const hbox = $('[data-handles]');
function drawHandles() {
  const e = sel && el(sel);
  if (!e || e.hidden) { hbox.hidden = true; return; }
  hbox.hidden = false;
  Object.assign(hbox.style, { left: e.x * zoom + 'px', top: e.y * zoom + 'px', width: e.w * zoom + 'px', height: (e.type === 'line' ? Math.max(6, e.strokeW || 6) : e.h) * zoom + 'px', transform: `rotate(${e.rot}deg)` });
}

// ---------- pointer: select, move, resize, rotate, with centre guides ----------
const guides = $('[data-guides]');
let drag = null;
board.parentElement.addEventListener('pointerdown', ev => {
  if (ev.target.closest('[contenteditable=true]')) return;
  const h = ev.target.closest('[data-h]'), node = ev.target.closest('.qe-el');
  if (!h && !node) { sel = null; paint(); return; }
  if (node) { sel = node.dataset.id; paint(); }
  const e = el(sel); if (!e) return;
  ev.preventDefault();
  drag = { kind: h ? h.dataset.h : 'move', sx: ev.clientX, sy: ev.clientY, o: { ...e }, moved: false };
  stage.setPointerCapture(ev.pointerId);
});
stage.addEventListener('pointermove', ev => {
  if (!drag) return; const e = el(sel); if (!e) return;
  const dx = (ev.clientX - drag.sx) / zoom, dy = (ev.clientY - drag.sy) / zoom, o = drag.o; drag.moved = true;
  if (drag.kind === 'move') {
    let nx = o.x + dx, ny = o.y + dy; const cx = nx + o.w / 2, cy = ny + o.h / 2, t = 8 / zoom; let gx = false, gy = false;
    if (Math.abs(cx - doc.w / 2) < t) { nx = doc.w / 2 - o.w / 2; gx = true; }
    if (Math.abs(cy - doc.h / 2) < t) { ny = doc.h / 2 - o.h / 2; gy = true; }
    e.x = Math.round(nx); e.y = Math.round(ny);
    guides.innerHTML = (gx ? `<i class="gv" style="left:${doc.w / 2 * zoom}px"></i>` : '') + (gy ? `<i class="gh" style="top:${doc.h / 2 * zoom}px"></i>` : '');
  } else if (drag.kind === 'rot') {
    const r = hbox.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let a = Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180 / Math.PI + 90; if (ev.shiftKey) a = Math.round(a / 15) * 15;
    e.rot = Math.round(((a % 360) + 360) % 360);
  } else {
    const k = drag.kind, keep = e.type === 'image' && !ev.shiftKey ? false : ev.shiftKey;
    let x = o.x, y = o.y, w = o.w, h = o.h;
    if (k.includes('e')) w = o.w + dx; if (k.includes('s')) h = o.h + dy;
    if (k.includes('w')) { w = o.w - dx; x = o.x + dx; } if (k.includes('n')) { h = o.h - dy; y = o.y + dy; }
    if (keep && k.length === 2) { const r = o.w / o.h; if (w / h > r) w = h * r; else h = w / r; if (k.includes('w')) x = o.x + o.w - w; if (k.includes('n')) y = o.y + o.h - h; }
    e.w = Math.max(10, Math.round(w)); e.h = Math.max(10, Math.round(h)); e.x = Math.round(x); e.y = Math.round(y);
  }
  const node = board.querySelector(`[data-id="${e.id}"]`); if (node) node.setAttribute('style', styleOf(e)); drawHandles();
});
const endDrag = () => { if (!drag) return; guides.innerHTML = ''; const moved = drag.moved; drag = null; if (moved) commit(); };
stage.addEventListener('pointerup', endDrag); stage.addEventListener('pointercancel', endDrag);

// double-click a text to type in it
board.addEventListener('dblclick', ev => {
  const node = ev.target.closest('.qe-text'); if (!node) return;
  const e = el(node.parentElement.dataset.id); node.contentEditable = 'true'; node.focus();
  document.getSelection().selectAllChildren(node);
  node.addEventListener('blur', () => { e.text = node.innerText.replace(/\n$/, ''); node.contentEditable = 'false'; commit(); }, { once: true });
});

// ---------- keys ----------
let clip = null;
document.addEventListener('keydown', ev => {
  if (ev.target.closest('input,textarea,select,[contenteditable=true]')) return;
  const mod = ev.ctrlKey || ev.metaKey, e = sel && el(sel);
  if (mod && ev.key.toLowerCase() === 'z') { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
  if (mod && ev.key.toLowerCase() === 'y') { ev.preventDefault(); redo(); return; }
  if (!e) return;
  if (ev.key === 'Delete' || ev.key === 'Backspace') { ev.preventDefault(); act('delete'); }
  else if (mod && ev.key.toLowerCase() === 'd') { ev.preventDefault(); act('dup'); }
  else if (mod && ev.key.toLowerCase() === 'c') { clip = JSON.stringify(e); }
  else if (mod && ev.key.toLowerCase() === 'v' && clip) { ev.preventDefault(); const c = JSON.parse(clip); c.id = uid(); c.x += 30; c.y += 30; doc.els.push(c); sel = c.id; commit(); }
  else if (ev.key.startsWith('Arrow')) { ev.preventDefault(); const st = ev.shiftKey ? 10 : 1;
    if (ev.key === 'ArrowLeft') e.x -= st; if (ev.key === 'ArrowRight') e.x += st; if (ev.key === 'ArrowUp') e.y -= st; if (ev.key === 'ArrowDown') e.y += st; commit(); }
  else if (ev.key === 'Escape') { sel = null; paint(); }
});

// ---------- actions ----------
function act(a) {
  const i = doc.els.findIndex(x => x.id === sel); if (i < 0) return; const e = doc.els[i];
  if (a === 'delete') { doc.els.splice(i, 1); sel = null; }
  if (a === 'dup') { const c = JSON.parse(JSON.stringify(e)); c.id = uid(); c.x += 30; c.y += 30; doc.els.splice(i + 1, 0, c); sel = c.id; }
  if (a === 'up' && i < doc.els.length - 1) [doc.els[i], doc.els[i + 1]] = [doc.els[i + 1], doc.els[i]];
  if (a === 'down' && i > 0) [doc.els[i], doc.els[i - 1]] = [doc.els[i - 1], doc.els[i]];
  if (a === 'front') { doc.els.splice(i, 1); doc.els.push(e); }
  if (a === 'back') { doc.els.splice(i, 1); doc.els.unshift(e); }
  if (a === 'center') { e.x = Math.round((doc.w - e.w) / 2); e.y = Math.round((doc.h - e.h) / 2); }
  if (a === 'flip') e.flip = !e.flip;
  if (a === 'fill') { e.x = 0; e.y = 0; e.w = doc.w; e.h = doc.h; }
  commit();
}
function add(e) { if (e.type !== 'text' && e.type !== 'line') { e.x = Math.round((doc.w - e.w) / 2); e.y = Math.round((doc.h - e.h) / 2); } doc.els.push(e); sel = e.id; commit(); }

// ---------- left panels ----------
const panels = {
  templates: () => `<h3>${T('Templates', 'قوالب')}</h3><div class="qp-tpl">${TPL_LIST.map(([k, n]) => `<button type="button" data-tpl="${k}"><img src="${PH}../actions/${k === 'post' ? 'post' : k === 'flyer' ? 'flyer' : k === 'thumb' ? 'ai' : k === 'sale' ? 'crop' : k === 'story' ? 'resize' : 'pdf-text'}.jpg" alt=""><span>${esc(n)}</span></button>`).join('')}</div>
    <h3>${T('Blank, by size', 'فاضي، حسب المقاس')}</h3><div class="qp-sizes">${SIZES.map(([k, n, w, h]) => `<button type="button" data-size="${k}"><span class="qs-box" style="aspect-ratio:${w}/${h}"></span><b>${esc(n)}</b><small>${w} × ${h}</small></button>`).join('')}</div>`,
  text: () => `<h3>${T('Text', 'نص')}</h3><button type="button" class="qp-add" data-addtext="h">${T('Add a heading', 'أضف عنوان')}</button>
    <button type="button" class="qp-add sub" data-addtext="s">${T('Add a subheading', 'أضف عنوان فرعي')}</button><button type="button" class="qp-add body" data-addtext="b">${T('Add body text', 'أضف نص عادي')}</button>
    <h3>${T('Text styles', 'أشكال نص')}</h3><div class="qp-styles">${[['Barlow', 800, '#101114', 'BOLD'], ['Thmanyah Serif Display', 700, '#5A1D10', T('Elegant', 'أنيق')], ['Courier New', 700, '#1d47b8', 'typewriter'], ['Thmanyah Sans', 700, '#7C6CFF', 'عربي']].map(([f, w, c, s], i) => `<button type="button" data-style="${i}" style="font-family:'${f}';font-weight:${w};color:${c}">${esc(s)}</button>`).join('')}</div>`,
  photos: () => `<h3>${T('Free photos', 'صور مجانية')}</h3><div class="qp-photos">${['coffee', 'cat', 'rocket', 'sky'].map(p => `<button type="button" data-photo="${p}"><img src="${PH}${p}.jpg" alt=""></button>`).join('')}</div>
    <p class="qp-note">${T('Free to use: CC0 and public-domain photos.', 'مجانية الاستخدام: صور CC0 وملكية عامة.')}</p>`,
  elements: () => `<h3>${T('Shapes', 'أشكال')}</h3><div class="qp-shapes">${[['rect', ''], ['round', 'border-radius:18px'], ['ellipse', 'border-radius:50%'], ['triangle', 'clip-path:polygon(50% 0,100% 100%,0 100%)'], ['line', 'height:6px;align-self:center']].map(([k, s]) => `<button type="button" data-shape="${k}" aria-label="${k}"><i style="${s}"></i></button>`).join('')}</div>
    <h3>${T('Colours', 'ألوان')}</h3><div class="qp-sw">${['#74AAFF', '#7C6CFF', '#D65BFF', '#FF5A4E', '#F0A34A', '#E4F25A', '#2FB983', '#39C9D6', '#F8D5CF', '#101114', '#FFFFFF'].map(c => `<button type="button" data-swatch="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}</div>`,
  uploads: () => `<h3>${T('Your uploads', 'ملفاتك')}</h3><label class="qp-up"><input type="file" accept="image/*" multiple data-upload hidden><b>${T('Upload from this device', 'ارفع من الجهاز ده')}</b><small>PNG · JPG · WebP</small></label>
    <div class="qp-photos" data-uploads></div><p class="qp-note">${T('Uploads stay in this browser.', 'الرفع بيفضل في المتصفح ده.')}</p>`,
  layers: () => `<h3>${T('Layers', 'الطبقات')}</h3><div class="qp-layers" data-layers></div>`,
};
let panel = 'templates', uploads = [];
function showPanel(k) {
  panel = k; $$('[data-panel]').forEach(b => b.classList.toggle('on', b.dataset.panel === k));
  const box = $('[data-pbody]'); box.innerHTML = panels[k](); box.hidden = false; root.classList.add('pan');
  if (k === 'uploads') drawUploads(); if (k === 'layers') layers();
}
$$('[data-panel]').forEach(b => b.addEventListener('click', () => { if (panel === b.dataset.panel && !$('[data-pbody]').hidden && innerWidth < 900) { $('[data-pbody]').hidden = true; root.classList.remove('pan'); return; } showPanel(b.dataset.panel); }));
function drawUploads() { const box = $('[data-uploads]'); if (box) box.innerHTML = uploads.map((u, i) => `<button type="button" data-upimg="${i}"><img src="${u}" alt=""></button>`).join(''); }
$('[data-pbody]').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tpl) { if (doc.els.length && !confirm(T('Start from this template? Your current design stays in Undo.', 'تبدأ من القالب ده؟ تصميمك الحالي هيفضل في التراجع.'))) return; doc = TEMPLATES[d.tpl](); name = b.innerText.trim(); sel = null; commit(); fit(); }
  if (d.size) { const z = SIZES.find(s => s[0] === d.size); resize(z[2], z[3]); }
  if (d.addtext) add(text(d.addtext === 'h' ? { size: 96, w: Math.min(900, doc.w - 160), h: 120 } : d.addtext === 's' ? { size: 56, weight: 600, w: Math.min(800, doc.w - 160), h: 80, text: T('A subheading', 'عنوان فرعي') }
    : { size: 34, weight: 400, w: Math.min(700, doc.w - 160), h: 140, lineH: 1.4, text: T('Write something here. Double-click to edit.', 'اكتب هنا. دبل كليك عشان تعدّل.') }));
  if (d.style != null) { const s = [['Barlow', 800, '#101114', 'BOLD'], ['Thmanyah Serif Display', 700, '#5A1D10', T('Elegant', 'أنيق')], ['Courier New', 700, '#1d47b8', 'typewriter'], ['Thmanyah Sans', 700, '#7C6CFF', 'عربي']][+d.style];
    add(text({ font: s[0], weight: s[1], color: s[2], text: s[3], size: 110, w: 700, h: 140 })); }
  if (d.photo) loadImg(PH + d.photo + '.jpg');
  if (d.upimg != null) loadImg(uploads[+d.upimg]);
  if (d.shape) add(d.shape === 'line' ? shape({ type: 'line', w: 500, h: 8, strokeW: 8, fill: '#101114', x: (doc.w - 500) / 2, y: doc.h / 2 }) : shape({ type: d.shape === 'round' ? 'rect' : d.shape, radius: d.shape === 'round' ? 40 : 0 }));
  if (d.swatch) { const e = sel && el(sel); if (e) { if (e.type === 'text') e.color = d.swatch; else if (e.type !== 'image') e.fill = d.swatch; } else doc.bg = d.swatch; commit(); }
});
function loadImg(src) { const im = new Image(); im.onload = () => { const r = im.naturalWidth / im.naturalHeight, w = Math.min(doc.w * .8, im.naturalWidth > 10 ? doc.w * .8 : 400);
  add(photo({ src, w: Math.round(w), h: Math.round(w / r) })); }; im.src = src; }
$('[data-pbody]').addEventListener('change', ev => {
  if (!ev.target.matches('[data-upload]')) return;
  [...ev.target.files].forEach(f => { const r = new FileReader(); r.onload = () => { uploads.unshift(r.result); drawUploads(); }; r.readAsDataURL(f); });
});

// ---------- layers ----------
function layers() {
  const box = $('[data-layers]'); if (!box) return;
  const label = e => e.type === 'text' ? '“' + esc(e.text.split('\n')[0].slice(0, 24)) + '”' : e.type === 'image' ? T('Photo', 'صورة') : ({ rect: T('Rectangle', 'مستطيل'), ellipse: T('Circle', 'دايرة'), triangle: T('Triangle', 'مثلث'), line: T('Line', 'خط') })[e.type];
  box.innerHTML = doc.els.length ? [...doc.els].reverse().map(e => `<div class="ql${e.id === sel ? ' on' : ''}" data-lid="${e.id}"><span class="ql-k ql-${e.type}"></span><b>${label(e)}</b>
    <button type="button" data-lhide="${e.id}" aria-label="${T('Show or hide', 'إظهار أو إخفاء')}" class="${e.hidden ? 'off' : ''}">◉</button></div>`).join('') : `<p class="qp-note">${T('Add text, a photo or a shape to see it here.', 'أضف نص أو صورة أو شكل عشان يظهر هنا.')}</p>`;
}
root.addEventListener('click', ev => {
  const hb = ev.target.closest('[data-lhide]'); if (hb) { const e = el(hb.dataset.lhide); e.hidden = !e.hidden; commit(); return; }
  const l = ev.target.closest('[data-lid]'); if (l) { sel = l.dataset.lid; paint(); }
});

// ---------- right: settings of the selection (or of the page) ----------
const pbox = $('[data-props]');
const num = (k, label, v, min, max, step = 1) => `<label class="qr-n"><span>${label}</span><input type="number" data-k="${k}" value="${v}" min="${min}" max="${max}" step="${step}"></label>`;
const rng = (k, label, v, min, max) => `<label class="qr-r"><span>${label} <em>${v}</em></span><input type="range" data-k="${k}" value="${v}" min="${min}" max="${max}"></label>`;
const col = (k, label, v) => `<label class="qr-c"><span>${label}</span><input type="color" data-k="${k}" value="${/^#[0-9a-f]{6}$/i.test(v) ? v : '#000000'}"></label>`;
function props() {
  const e = sel && el(sel);
  if (!e) { pbox.innerHTML = `<h3>${T('Page', 'الصفحة')}</h3>${col('bg', T('Background', 'الخلفية'), doc.bg)}
    <div class="qr-row">${num('pw', T('Width', 'العرض'), doc.w, 50, 8000)}${num('ph', T('Height', 'الارتفاع'), doc.h, 50, 8000)}</div>
    <p class="qp-note">${T('Select something on the page to change it. Double-click text to type.', 'اختار حاجة في الصفحة عشان تغيّرها. دبل كليك على النص عشان تكتب.')}</p>`; return; }
  let h = `<h3>${({ text: T('Text', 'نص'), image: T('Photo', 'صورة'), rect: T('Shape', 'شكل'), ellipse: T('Shape', 'شكل'), triangle: T('Shape', 'شكل'), line: T('Line', 'خط') })[e.type]}</h3>`;
  if (e.type === 'text') h += `<label class="qr-s"><span>${T('Font', 'الخط')}</span><select data-k="font">${FONTS.map(f => `<option${f === e.font ? ' selected' : ''} style="font-family:'${f}'">${f}</option>`).join('')}</select></label>
    <div class="qr-row">${num('size', T('Size', 'المقاس'), e.size, 6, 600)}${col('color', T('Colour', 'اللون'), e.color)}</div>
    <div class="qr-seg">${[['bold', 'B', e.weight >= 700], ['italic', 'I', e.italic]].map(([k, l, on]) => `<button type="button" data-tog="${k}" class="${on ? 'on' : ''}" style="${k === 'bold' ? 'font-weight:800' : 'font-style:italic'}">${l}</button>`).join('')}
    ${['start', 'center', 'end'].map(a => `<button type="button" data-align="${a}" class="${e.align === a ? 'on' : ''}" aria-label="${a}">${a === 'start' ? '⫷' : a === 'center' ? '≡' : '⫸'}</button>`).join('')}</div>
    ${rng('lineH10', T('Line spacing', 'المسافة بين السطور'), Math.round(e.lineH * 10), 6, 30)}${rng('letter', T('Letter spacing', 'المسافة بين الحروف'), e.letter, -10, 40)}`;
  if (e.type === 'image') h += `${rng('bright', T('Brightness', 'السطوع'), e.bright, 0, 200)}${rng('contrast', T('Contrast', 'التباين'), e.contrast, 0, 200)}${rng('sat', T('Saturation', 'التشبع'), e.sat, 0, 200)}${rng('gray', T('Black and white', 'أبيض وأسود'), e.gray, 0, 100)}${rng('radius', T('Corners', 'الأركان'), e.radius, 0, Math.round(Math.min(e.w, e.h) / 2))}
    <div class="qr-btns"><button type="button" data-act="flip">${T('Flip', 'اقلب')}</button><button type="button" data-act="fill">${T('Fill the page', 'املا الصفحة')}</button></div>`;
  if (['rect', 'ellipse', 'triangle'].includes(e.type)) h += `<div class="qr-row">${col('fill', T('Fill', 'التعبئة'), e.fill)}${col('stroke', T('Border', 'الإطار'), e.stroke)}</div>${rng('strokeW', T('Border width', 'سُمك الإطار'), e.strokeW, 0, 60)}${e.type === 'rect' ? rng('radius', T('Corners', 'الأركان'), e.radius, 0, Math.round(Math.min(e.w, e.h) / 2)) : ''}`;
  if (e.type === 'line') h += `${col('fill', T('Colour', 'اللون'), e.fill)}${rng('strokeW', T('Thickness', 'السُمك'), e.strokeW, 1, 60)}`;
  h += `<h4>${T('Position', 'المكان')}</h4><div class="qr-row">${num('x', 'X', e.x, -9999, 9999)}${num('y', 'Y', e.y, -9999, 9999)}</div><div class="qr-row">${num('w', T('W', 'ع'), e.w, 10, 9999)}${num('h', T('H', 'ط'), e.h, 10, 9999)}</div>
    <div class="qr-row">${num('rot', T('Rotate', 'دوران'), e.rot, 0, 359)}${num('op', T('Opacity %', 'الشفافية %'), Math.round(e.opacity * 100), 0, 100)}</div>
    <div class="qr-btns"><button type="button" data-act="center">${T('Centre', 'في النص')}</button><button type="button" data-act="front">${T('To front', 'للأمام')}</button><button type="button" data-act="back">${T('To back', 'للخلف')}</button>
    <button type="button" data-act="dup">${T('Duplicate', 'كرّر')}</button><button type="button" data-act="delete" class="bad">${T('Delete', 'احذف')}</button></div>`;
  pbox.innerHTML = h;
}
pbox.addEventListener('input', ev => {
  const t = ev.target, k = t.dataset.k; if (!k) return; const e = sel && el(sel), v = t.type === 'number' || t.type === 'range' ? +t.value : t.value;
  if (!e) { if (k === 'bg') doc.bg = v; } else if (k === 'lineH10') e.lineH = v / 10; else if (k === 'op') e.opacity = clamp(v, 0, 100) / 100; else e[k] = v;
  const em = t.parentElement.querySelector('em'); if (em) em.textContent = t.value;
  if (e) { const node = board.querySelector(`[data-id="${e.id}"]`); if (node) { node.setAttribute('style', styleOf(e)); if (e.type === 'image') node.innerHTML = inner(e); if (e.type === 'triangle') node.innerHTML = inner(e); } drawHandles(); }
  else board.style.background = doc.bg;
});
pbox.addEventListener('change', ev => { const k = ev.target.dataset.k; if (!k) return;
  if (k === 'pw' || k === 'ph') { resize(k === 'pw' ? +ev.target.value : doc.w, k === 'ph' ? +ev.target.value : doc.h); return; }
  if (k === 'font') { el(sel).font = ev.target.value; } commit(); });
pbox.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const e = el(sel);
  if (b.dataset.act) act(b.dataset.act);
  if (b.dataset.tog === 'bold') { e.weight = e.weight >= 700 ? 400 : 700; commit(); }
  if (b.dataset.tog === 'italic') { e.italic = !e.italic; commit(); }
  if (b.dataset.align) { e.align = b.dataset.align; commit(); } });

// ---------- top bar ----------
let scaleContent = true;
function resize(w, h) { const sx = w / doc.w, sy = h / doc.h, s = Math.min(sx, sy);
  if (scaleContent) doc.els.forEach(e => { e.x = Math.round(e.x * sx); e.y = Math.round(e.y * sy); e.w = Math.round(e.w * s); e.h = Math.round(e.h * s); if (e.size) e.size = Math.round(e.size * s); });
  doc.w = Math.round(w); doc.h = Math.round(h); commit(); fit(); }
$('[data-undo]').addEventListener('click', undo); $('[data-redo]').addEventListener('click', redo);
$('[data-zin]').addEventListener('click', () => { zoom = clamp(zoom * 1.2, .05, 4); paint(); });
$('[data-zout]').addEventListener('click', () => { zoom = clamp(zoom / 1.2, .05, 4); paint(); });
$('[data-zfit]').addEventListener('click', fit);
$('[data-name]').addEventListener('change', ev => { name = ev.target.value.trim() || name; commit(); });
$('[data-new]').addEventListener('click', () => { if (!confirm(T('Start a new blank design? This one stays in Undo.', 'تبدأ تصميم فاضي جديد؟ ده هيفضل في التراجع.'))) return; doc = { w: doc.w, h: doc.h, bg: '#FFFFFF', els: [] }; name = T('Untitled design', 'تصميم بدون اسم'); sel = null; commit(); });
const rsPop = $('[data-rspop]');
rsPop.innerHTML = `<label class="qe-scale"><input type="checkbox" data-scale checked> ${T('Scale the design with the page', 'كبّر وصغّر التصميم مع الصفحة')}<small>${T('Off: only the page changes, nothing moves or stretches', 'لو مقفول: الصفحة بس اللي بتتغير، ومفيش حاجة بتتحرك أو تتمط')}</small></label>`
  + SIZES.map(([k, n, w, h]) => `<button type="button" data-rs="${w}x${h}"><b>${esc(n)}</b><small>${w} × ${h}</small></button>`).join('');
rsPop.querySelector('[data-scale]').addEventListener('change', ev => { scaleContent = ev.target.checked; });
rsPop.addEventListener('click', ev => { const b = ev.target.closest('[data-rs]'); if (!b) return; const [w, h] = b.dataset.rs.split('x').map(Number); resize(w, h); window.EDClosePops && window.EDClosePops(); });

// ---------- export: draw the design again, full size ----------
const loadEl = src => new Promise(r => { const im = new Image(); if (!src.startsWith('data:') && new URL(src, location.href).origin !== location.origin) im.crossOrigin = 'anonymous'; im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
function wrapLines(ctx, t, maxW) { const out = [];
  for (const para of t.split('\n')) { const words = para.split(/(\s+)/); let line = '';
    for (const w of words) { const test = line + w; if (ctx.measureText(test).width > maxW && line.trim()) { out.push(line.trim()); line = w.trimStart(); } else line = test; }
    out.push(line.trim()); } return out; }
async function render(scale = 1, type = 'image/png') {
  const cv = document.createElement('canvas'); cv.width = Math.round(doc.w * scale); cv.height = Math.round(doc.h * scale);
  const ctx = cv.getContext('2d'); ctx.scale(scale, scale);
  ctx.fillStyle = doc.bg === 'transparent' || type === 'image/jpeg' && doc.bg === 'transparent' ? '#fff' : doc.bg; if (doc.bg !== 'transparent' || type !== 'image/png') ctx.fillRect(0, 0, doc.w, doc.h);
  await document.fonts.ready;
  for (const e of doc.els) {
    if (e.hidden) continue;
    ctx.save(); ctx.globalAlpha = e.opacity; ctx.translate(e.x + e.w / 2, e.y + e.h / 2); ctx.rotate(e.rot * Math.PI / 180); ctx.translate(-e.w / 2, -e.h / 2);
    const rr = (r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(0, 0, e.w, e.h, Math.min(r, e.w / 2, e.h / 2)); else ctx.rect(0, 0, e.w, e.h); };
    if (e.type === 'rect') { rr(e.radius); if (e.fill !== 'transparent') { ctx.fillStyle = e.fill; ctx.fill(); } if (e.strokeW) { ctx.save(); ctx.clip(); ctx.lineWidth = e.strokeW * 2; ctx.strokeStyle = e.stroke; ctx.stroke(); ctx.restore(); } }
    if (e.type === 'ellipse') { ctx.beginPath(); ctx.ellipse(e.w / 2, e.h / 2, e.w / 2, e.h / 2, 0, 0, Math.PI * 2); ctx.fillStyle = e.fill; ctx.fill(); if (e.strokeW) { ctx.save(); ctx.clip(); ctx.lineWidth = e.strokeW * 2; ctx.strokeStyle = e.stroke; ctx.stroke(); ctx.restore(); } }
    if (e.type === 'triangle') { ctx.beginPath(); ctx.moveTo(e.w / 2, 0); ctx.lineTo(e.w, e.h); ctx.lineTo(0, e.h); ctx.closePath(); ctx.fillStyle = e.fill; ctx.fill(); if (e.strokeW) { ctx.lineWidth = e.strokeW; ctx.strokeStyle = e.stroke; ctx.stroke(); } }
    if (e.type === 'line') { ctx.fillStyle = e.fill; ctx.fillRect(0, 0, e.w, Math.max(1, e.strokeW)); }
    if (e.type === 'image') { const im = await loadEl(e.src); if (im) { rr(e.radius); ctx.clip();
      const r = Math.max(e.w / im.naturalWidth, e.h / im.naturalHeight), sw = e.w / r, sh = e.h / r;
      ctx.filter = `brightness(${e.bright}%) contrast(${e.contrast}%) saturate(${e.sat}%) grayscale(${e.gray}%)`;
      if (e.flip) { ctx.translate(e.w, 0); ctx.scale(-1, 1); }
      ctx.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, 0, 0, e.w, e.h); ctx.filter = 'none'; } }
    if (e.type === 'text') { ctx.font = `${e.italic ? 'italic ' : ''}${e.weight} ${e.size}px '${e.font}', sans-serif`; ctx.fillStyle = e.color; ctx.textBaseline = 'top';
      const rtl = /[\u0600-\u06FF]/.test(e.text); ctx.direction = rtl ? 'rtl' : 'ltr'; if ('letterSpacing' in ctx) ctx.letterSpacing = e.letter + 'px';
      const al = e.align === 'center' ? 'center' : (e.align === 'end') !== rtl ? 'right' : 'left'; ctx.textAlign = al;
      const x = al === 'center' ? e.w / 2 : al === 'right' ? e.w : 0, lh = e.size * e.lineH, pad = (lh - e.size) / 2;
      wrapLines(ctx, e.text, e.w).forEach((l, i) => ctx.fillText(l, x, i * lh + pad)); }
    ctx.restore();
  }
  return cv;
}
const fileBase = () => (name || 'design').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') || 'design';
async function download(kind) {
  const st = $('[data-status]'); st.textContent = T('Preparing…', 'بيتجهز…');
  try {
    let blob;
    if (kind === 'pdf') { const cv = await render(1, 'image/jpeg'); const jb = await new Promise(r => cv.toBlob(r, 'image/jpeg', .92));
      const jpeg = new Uint8Array(await jb.arrayBuffer()), P = window.EDPDF, pw = doc.w * .75, ph = doc.h * .75;
      blob = new Blob([await P.build([P.imagePage(jpeg, cv.width, cv.height, pw, ph, 0)], { info: { Title: name } })], { type: 'application/pdf' }); }
    else { const cv = await render(1, kind === 'jpg' ? 'image/jpeg' : 'image/png'); blob = await new Promise(r => cv.toBlob(r, kind === 'jpg' ? 'image/jpeg' : 'image/png', .92)); }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileBase() + '.' + kind; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    st.textContent = T('Downloaded.', 'اتنزّل.'); window.EDCloud && window.EDCloud.remember(fileBase() + '.' + kind, blob.size, kind);
  } catch (err) { st.textContent = T('Could not export. A photo from another site may block it.', 'التصدير ما نجحش. ممكن صورة من موقع تاني تمنعه.'); }
}
$$('[data-dl]').forEach(b => b.addEventListener('click', () => { download(b.dataset.dl); window.EDClosePops && window.EDClosePops(); }));
$('[data-cloudsave]').addEventListener('click', async () => {
  const st = $('[data-status]'); if (!window.EDCloud) return; st.textContent = T('Saving to your files…', 'بيتحفظ في ملفاتك…');
  try { const cv = await render(1); const png = await new Promise(r => cv.toBlob(r, 'image/png'));
    await window.EDCloud.upload(new File([png], fileBase() + '.png', { type: 'image/png' }));
    await window.EDCloud.upload(new File([snap()], fileBase() + '.qdraft', { type: 'application/json' }));
    st.textContent = T('Saved to your files.', 'اتحفظ في ملفاتك.'); }
  catch (err) { st.textContent = err.message === 'unavailable' ? T('Cloud files are not switched on yet — use Download.', 'ملفات السحابة لسه ما اتفعّلتش — استخدم التنزيل.') : err.message === 'quota' ? T('Not enough space in your 500 MB.', 'مفيش مساحة كفاية في الـ 500MB.') : T('Could not save. Try again.', 'الحفظ ما نجحش. جرّب تاني.'); }
});
$('[data-openfile]').addEventListener('change', ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  f.text().then(t => { try { const o = JSON.parse(t); if (!o.doc || !Array.isArray(o.doc.els)) throw 0; doc = o.doc; name = o.name || f.name.replace(/\.qdraft$/, ''); sel = null; commit(); fit(); }
    catch (e) { $('[data-status]').textContent = T('That is not a QuickDraft file.', 'ده مش ملف QuickDraft.'); } }); });

addEventListener('resize', () => { clearTimeout(fit.t); fit.t = setTimeout(fit, 120); });
showPanel(innerWidth < 900 ? 'templates' : 'templates'); if (innerWidth < 900) { $('[data-pbody]').hidden = true; root.classList.remove('pan'); }
requestAnimationFrame(fit);
})();
