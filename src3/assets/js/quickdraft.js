// effectdraft.com — QuickDraft quick actions (effectdraft.com/quickdraft/).
// Each action runs on a canvas in the browser: the image is read from the user's computer, changed here and
// saved back to it. Nothing is uploaded. Resize, crop and convert today; the others are marked "coming soon".
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const tool = $('[data-tool]'); if (!tool) return;
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
const titles = { resize: T('Resize image', 'غيّر مقاس الصورة'), crop: T('Crop image', 'قص الصورة'), convert: T('Convert image', 'حوّل الصورة') };
const drop = $('[data-drop]'), file = $('[data-file]'), work = $('[data-work]'), cv = $('[data-canvas]'), ctx = cv.getContext('2d');
const W = $('[data-w]'), H = $('[data-h]'), lock = $('[data-lock]'), preset = $('[data-preset]'), fmt = $('[data-fmt]'), q = $('[data-q]'), info = $('[data-info]');
let act = 'resize', img = null, name = 'image', ratio = '1:1';

const open = a => { act = a; $('[data-tool-title]').textContent = titles[a]; tool.hidden = false;
  $$('[data-opt]').forEach(o => { o.hidden = !(o.dataset.opt === a || o.dataset.opt === 'all'); });
  if (img) render(); tool.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
$$('[data-act]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); history.replaceState(null, '', '#' + b.dataset.act); open(b.dataset.act); }));
{ const h = location.hash.slice(1); if (titles[h]) open(h); else if (h === 'photo') open('resize'); }
$('[data-close]').addEventListener('click', () => { tool.hidden = true; });
$('[data-again]').addEventListener('click', () => { img = null; work.hidden = true; drop.hidden = false; file.value = ''; file.click(); });

const load = f => {
  if (!f || !/^image\//.test(f.type)) { info.textContent = T('That file is not an image this browser can open.', 'الملف ده مش صورة المتصفح يقدر يفتحها.'); return; }
  name = (f.name || 'image').replace(/\.[^.]+$/, '');
  createImageBitmap(f).then(b => { img = b; W.value = b.width; H.value = b.height; preset.value = '';
    fmt.value = f.type === 'image/jpeg' ? 'image/jpeg' : f.type === 'image/webp' ? 'image/webp' : 'image/png';
    drop.hidden = true; work.hidden = false; render(); })
    .catch(() => { info.textContent = T('This browser could not read that image.', 'المتصفح ما قدرش يقرا الصورة دي.'); });
};
file.addEventListener('change', () => load(file.files[0]));
['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('on'); }));
['dragleave', 'drop'].forEach(e => drop.addEventListener(e, () => drop.classList.remove('on')));
drop.addEventListener('drop', ev => { ev.preventDefault(); load(ev.dataTransfer.files[0]); });

// the output rectangle for the current action
const plan = () => {
  const iw = img.width, ih = img.height;
  if (act === 'resize') return { sx: 0, sy: 0, sw: iw, sh: ih, w: Math.max(1, +W.value || iw), h: Math.max(1, +H.value || ih) };
  if (act === 'crop') { const [a, b] = ratio.split(':').map(Number), r = a / b;
    let sw = iw, sh = Math.round(iw / r); if (sh > ih) { sh = ih; sw = Math.round(ih * r); }
    return { sx: Math.round((iw - sw) / 2), sy: Math.round((ih - sh) / 2), sw, sh, w: sw, h: sh }; }
  return { sx: 0, sy: 0, sw: iw, sh: ih, w: iw, h: ih };
};
const render = () => { if (!img) return; const r = plan();
  cv.width = r.w; cv.height = r.h; ctx.imageSmoothingQuality = 'high';
  if (fmt.value === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, r.w, r.h); } else ctx.clearRect(0, 0, r.w, r.h);
  ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, r.w, r.h);
  $('[data-qwrap]').hidden = fmt.value === 'image/png';
  info.textContent = `${img.width} × ${img.height} → ${r.w} × ${r.h}`; };

W.addEventListener('input', () => { if (lock.checked && img) H.value = Math.round(+W.value * img.height / img.width); preset.value = ''; render(); });
H.addEventListener('input', () => { if (lock.checked && img) W.value = Math.round(+H.value * img.width / img.height); preset.value = ''; render(); });
preset.addEventListener('change', () => { if (!preset.value) return; const [w, h] = preset.value.split('x'); lock.checked = false; W.value = w; H.value = h; render(); });
$$('[data-ratio]').forEach(b => b.addEventListener('click', () => { ratio = b.dataset.ratio;
  $$('[data-ratio]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); render(); }));
fmt.addEventListener('change', render);
q.addEventListener('input', () => { $('[data-qval]').textContent = q.value; });

$('[data-dl]').addEventListener('click', () => { if (!img) return; render();
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[fmt.value];
  cv.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b);
    a.download = `${name}-${cv.width}x${cv.height}.${ext}`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, fmt.value, +q.value / 100); });
})();
