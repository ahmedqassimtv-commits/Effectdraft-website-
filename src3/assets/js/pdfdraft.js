// EffectDraft PDFDraft on the web — the workspace. Every tool runs here, in the browser,
// on pdf-core.js (our own engine, no library, no CDN): the file is read from the computer,
// changed, and saved back to it or to the account's 500 MB through /api/cloud/files.
// Tools that need a page renderer or a document converter are cards marked "coming soon"
// in build.py and never open this workspace.
(() => {
'use strict';
const work = document.querySelector('[data-pdf-work]'); if (!work || !window.EDPDF) return;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
const P = window.EDPDF, Cloud = window.EDCloud;
const titleEl = $('[data-pdf-title]'), descEl = $('[data-pdf-desc]'), bodyEl = $('[data-pdf-body]'),
      statusEl = $('[data-pdf-status]'), resultEl = $('[data-pdf-result]');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Cloud ? Cloud.fmtSize(n) : Math.round(n / 1024) + ' KB';
const base = n => String(n || 'document').replace(/\.[^.]+$/, '');
let tool = null, files = [], images = [], result = null, organizeState = null;

const TOOLS = {
  'merge': { t: T('Merge PDFs', 'ادمج ملفات PDF'), d: T('Add two or more PDFs. They join in the order listed — move them up or down first.', 'ضيف ملفين PDF أو أكتر. هيتجمعوا بالترتيب المعروض — حرّكهم فوق وتحت الأول.'), accept: 'pdf', multiple: true },
  'split': { t: T('Split PDF', 'قسّم PDF'), d: T('One PDF in, several out: by ranges like 1-3, 5, or every page on its own (ZIP).', 'ملف واحد يدخل وكذا ملف يطلع: بنطاقات زي 1-3, 5، أو كل صفحة لوحدها (ZIP).'), accept: 'pdf' },
  'organize': { t: T('Organize pages', 'رتّب الصفحات'), d: T('Move, rotate and delete pages, then save the new order.', 'حرّك الصفحات ودوّرها واحذف منها، وبعدين احفظ الترتيب الجديد.'), accept: 'pdf' },
  'rotate': { t: T('Rotate pages', 'دوّر الصفحات'), d: T('Turn every page, or only the pages you name.', 'دوّر كل الصفحات، أو الصفحات اللي تسميها بس.'), accept: 'pdf' },
  'delete-pages': { t: T('Delete pages', 'احذف صفحات'), d: T('Name the pages to remove, like 2, 4-6.', 'سمّي الصفحات اللي هتتشال، زي 2, 4-6.'), accept: 'pdf' },
  'extract-pages': { t: T('Extract pages', 'استخرج صفحات'), d: T('Save only the pages you name, like 1, 3-5, as a new PDF.', 'احفظ الصفحات اللي تسميها بس، زي 1, 3-5، كـ PDF جديد.'), accept: 'pdf' },
  'crop': { t: T('Crop pages', 'قص الصفحات'), d: T('Trim the same margin from every page. The content stays; the page box shrinks.', 'قلّل نفس الهامش من كل صفحة. المحتوى زي ما هو، وإطار الصفحة بيصغر.'), accept: 'pdf' },
  'page-numbers': { t: T('Page numbers', 'أرقام الصفحات'), d: T('Stamp a number on every page, where you choose.', 'حط رقم على كل صفحة، في المكان اللي تختاره.'), accept: 'pdf' },
  'watermark': { t: T('Watermark', 'علامة مائية'), d: T('A word across every page. Latin letters for now.', 'كلمة على كل صفحة. حروف لاتينية حاليًا.'), accept: 'pdf' },
  'sign': { t: T('Sign', 'وقّع'), d: T('Draw your signature, pick the page and corner, and place it.', 'ارسم توقيعك، واختار الصفحة والركن، وحطه.'), accept: 'pdf' },
  'stamp': { t: T('Add text', 'أضف نص'), d: T('Stamp a line of text on a page. Latin letters for now.', 'حط سطر نص على صفحة. حروف لاتينية حاليًا.'), accept: 'pdf' },
  'metadata': { t: T('Title and author', 'العنوان والمؤلف'), d: T('Read the file information and change it.', 'اقرأ بيانات الملف وغيّرها.'), accept: 'pdf' },
  'compress': { t: T('Make it smaller', 'صغّر الحجم'), d: T('Drops objects the pages do not use and re-packs plain streams. Scanned image PDFs barely shrink — that needs image recompression, which is coming.', 'بيشيل العناصر اللي الصفحات مش بتستخدمها وبيعبد ضغط اللي ينفع. ملفات الصور الممسوحة مش هتصغر كتير — دي محتاجة إعادة ضغط صور، وهي جاية.'), accept: 'pdf' },
  'extract-text': { t: T('PDF to text', 'PDF لنص'), d: T('Pulls the words out, page by page. Scanned pages have no words to pull — OCR is coming. Arabic may come out in visual order.', 'بيطلّع الكلام صفحة صفحة. الصفحات الممسوحة مفيهاش كلام يطلع — OCR جاي. العربي ممكن يطلع بترتيب العرض.'), accept: 'pdf' },
  'extract-images': { t: T('Extract images', 'استخرج الصور'), d: T('Saves the pictures embedded in the PDF. Rendering whole pages as pictures is coming.', 'بيحفظ الصور المضمّنة في الـ PDF. تحويل الصفحات كلها لصور جاي.'), accept: 'pdf' },
  'images-to-pdf': { t: T('Images to PDF', 'صور إلى PDF'), d: T('JPG, PNG and WebP pictures into one PDF, in the order listed.', 'صور JPG وPNG وWebP في PDF واحد، بالترتيب المعروض.'), accept: 'image', multiple: true },
  'text-to-pdf': { t: T('Text to PDF', 'نص إلى PDF'), d: T('Plain text into a clean A4 PDF. Latin letters for now.', 'نص عادي لـ PDF A4 نضيف. حروف لاتينية حاليًا.'), accept: 'text' },
};

function status(msg, bad) { statusEl.textContent = msg || ''; statusEl.classList.toggle('bad', !!bad); }
function parseRanges(str, count) {
  const out = [];
  for (const part of String(str).split(/[,\s]+/).filter(Boolean)) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part); if (!m) throw new Error('range');
    const a = +m[1], b = m[2] ? +m[2] : a, step = a <= b ? 1 : -1;
    for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
      if (i < 1 || i > count) throw new Error('range');
      if (!out.includes(i - 1)) out.push(i - 1);
    }
  }
  if (!out.length) throw new Error('range');
  return out;
}
const rangeHelp = n => T('Pages 1 to ' + n + ', like 1, 3-5', 'صفحات من 1 لـ ' + n + '، زي 1, 3-5');

async function addFiles(list) {
  const cfg = TOOLS[tool];
  for (const f of list) {
    if (cfg.accept === 'image') {
      if (!/^image\//.test(f.type)) { status(T('That is not an image: ', 'دي مش صورة: ') + f.name, true); continue; }
      images.push({ file: f, url: URL.createObjectURL(f) });
    } else if (cfg.accept === 'text') {
      const ta = $('[data-opt-text]'); if (ta) ta.value = await f.text();
    } else {
      if (!/pdf$/i.test(f.type) && !/\.pdf$/i.test(f.name)) { status(T('That is not a PDF: ', 'ده مش PDF: ') + f.name, true); continue; }
      try {
        const doc = await P.parse(new Uint8Array(await f.arrayBuffer()));
        if (!doc.pages.length) throw new Error('nopages');
        if (!cfg.multiple) files = [];
        files.push({ file: f, doc });
        if (doc.encrypted) status(T('This PDF is protected. Tools may refuse it until password support arrives.', 'الـ PDF ده محمي. الأدوات ممكن ترفضه لحد ما دعم كلمة المرور يوصل.'), true);
      } catch (e) { status(T('Could not read ', 'ما قدرناش نقرأ ') + f.name + T(' — it may be damaged or protected.', ' — ممكن يكون تالف أو محمي.'), true); }
    }
  }
  renderBody();
}

function dropzone() {
  const cfg = TOOLS[tool];
  const accept = cfg.accept === 'image' ? 'image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif'
    : cfg.accept === 'text' ? 'text/plain,.txt,.md' : 'application/pdf,.pdf';
  const label = cfg.accept === 'image' ? T('Drop images here, or browse', 'اسحب الصور هنا، أو اختار من جهازك')
    : cfg.accept === 'text' ? T('Drop a text file here, or browse — or type below', 'اسحب ملف نص هنا، أو اختار من جهازك — أو اكتب تحت')
    : cfg.multiple ? T('Drop PDFs here, or browse', 'اسحب ملفات PDF هنا، أو اختار من جهازك')
    : T('Drop a PDF here, or browse', 'اسحب PDF هنا، أو اختار من جهازك');
  return '<label class="qd-drop" data-pdf-drop><input type="file" accept="' + accept + '"' +
    (cfg.multiple ? ' multiple' : '') + ' data-pdf-file hidden>' +
    '<b>' + label + '</b><span class="edh-muted">' +
    T('It stays in your browser. Nothing is uploaded.', 'بيفضل في متصفحك. مفيش حاجة بتترفع.') + '</span></label>';
}
function fileList() {
  if (TOOLS[tool].accept === 'image') {
    if (!images.length) return '';
    return '<div class="edh-pdffiles">' + images.map((im, i) =>
      '<article class="edh-pdffile"><img src="' + im.url + '" alt=""><div><b>' + esc(im.file.name) + '</b><span>' + fmt(im.file.size) + '</span></div>' +
      '<button type="button" class="edh-ib" data-move="-1" data-i="' + i + '" aria-label="↑">↑</button>' +
      '<button type="button" class="edh-ib" data-move="1" data-i="' + i + '" aria-label="↓">↓</button>' +
      '<button type="button" class="edh-ib" data-remove="' + i + '" aria-label="✕">✕</button></article>').join('') + '</div>';
  }
  if (!files.length) return '';
  return '<div class="edh-pdffiles">' + files.map((f, i) =>
    '<article class="edh-pdffile"><span class="edh-fileic pdf">PDF</span><div><b>' + esc(f.file.name) + '</b>' +
    '<span>' + f.doc.pages.length + ' ' + T('pages', 'صفحة') + ' · ' + fmt(f.file.size) +
    (f.doc.title ? ' · ' + esc(f.doc.title) : '') + '</span></div>' +
    (files.length > 1 ? '<button type="button" class="edh-ib" data-move="-1" data-i="' + i + '" aria-label="↑">↑</button>' +
      '<button type="button" class="edh-ib" data-move="1" data-i="' + i + '" aria-label="↓">↓</button>' : '') +
    '<button type="button" class="edh-btn ghost sm" data-preview="' + i + '">' + T('Preview', 'معاينة') + '</button>' +
    '<button type="button" class="edh-ib" data-remove="' + i + '" aria-label="✕">✕</button></article>').join('') +
    '</div><div data-pdf-preview></div>';
}
const field = (label, inner) => '<label class="qd-l">' + label + inner + '</label>';
const input = (attr, val, extra) => '<input class="qd-in" ' + attr + ' value="' + esc(val ?? '') + '" ' + (extra || '') + '>';
const select = (attr, opts, val) => '<select class="qd-in" ' + attr + '>' + opts.map(([v, l]) =>
  '<option value="' + v + '"' + (v === val ? ' selected' : '') + '>' + l + '</option>').join('') + '</select>';

function options() {
  const n = files[0] ? files[0].doc.pages.length : 0;
  switch (tool) {
    case 'split': return '<div class="qd-opts edh-pdfopts">' +
      field(T('How', 'إزاي'), select('data-opt-mode', [['ranges', T('By ranges — one file per range', 'بنطاقات — ملف لكل نطاق')], ['each', T('Every page its own file', 'كل صفحة في ملف')]])) +
      field(T('Ranges', 'النطاقات'), input('data-opt-ranges', '', 'placeholder="1-3, 4-6, 7" dir="ltr"')) +
      '<span class="edh-muted">' + rangeHelp(n) + '</span></div>';
    case 'rotate': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Turn', 'التدوير'), select('data-opt-deg', [['90', '90°'], ['180', '180°'], ['270', '270°']])) +
      field(T('Pages (empty = all)', 'الصفحات (فاضي = الكل)'), input('data-opt-pages', '', 'placeholder="1, 3-5" dir="ltr"')) + '</div>';
    case 'delete-pages': case 'extract-pages': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Pages', 'الصفحات'), input('data-opt-pages', '', 'placeholder="2, 4-6" dir="ltr"')) +
      '<span class="edh-muted">' + rangeHelp(n) + '</span></div>';
    case 'crop': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Margin to trim, points (72 = 1 inch)', 'الهامش اللي هيتقلل، بالنقطة (72 = بوصة)'),
        input('data-opt-margin', '36', 'type="number" min="0" max="200"')) + '</div>';
    case 'page-numbers': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Place', 'المكان'), select('data-opt-pos', [['bc', T('Bottom centre', 'تحت في النص')], ['br', T('Bottom corner', 'تحت في الركن')], ['tc', T('Top centre', 'فوق في النص')]])) +
      field(T('Start at', 'ابدأ من'), input('data-opt-start', '1', 'type="number" min="0"')) +
      field(T('Size', 'الحجم'), input('data-opt-size', '11', 'type="number" min="7" max="28"')) + '</div>';
    case 'watermark': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Word', 'الكلمة'), input('data-opt-text', 'DRAFT')) +
      field(T('Strength', 'القوة'), select('data-opt-alpha', [['0.16', T('Light', 'خفيفة')], ['0.3', T('Medium', 'متوسطة')], ['0.5', T('Strong', 'واضحة')]])) + '</div>';
    case 'stamp': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Text', 'النص'), input('data-opt-text', '')) +
      field(T('Page', 'الصفحة'), input('data-opt-page', '1', 'type="number" min="1"')) +
      field(T('Place', 'المكان'), select('data-opt-pos', [['bl', T('Bottom start', 'تحت في البداية')], ['bc', T('Bottom centre', 'تحت في النص')], ['tl', T('Top start', 'فوق في البداية')], ['tc', T('Top centre', 'فوق في النص')]])) +
      field(T('Size', 'الحجم'), input('data-opt-size', '14', 'type="number" min="8" max="48"')) + '</div>';
    case 'sign': return '<div class="qd-opts edh-pdfopts"><span class="qd-l">' + T('Draw your signature', 'ارسم توقيعك') + '</span>' +
      '<canvas class="edh-signpad" data-signpad width="560" height="180"></canvas>' +
      '<span class="edh-rowbtns"><button type="button" class="edh-btn ghost sm" data-sign-clear>' + T('Clear', 'امسح') + '</button></span>' +
      field(T('Page', 'الصفحة'), input('data-opt-page', String(n || 1), 'type="number" min="1"')) +
      field(T('Place', 'المكان'), select('data-opt-pos', [['br', T('Bottom end', 'تحت في الآخر')], ['bl', T('Bottom start', 'تحت في البداية')], ['bc', T('Bottom centre', 'تحت في النص')]])) +
      field(T('Width, points', 'العرض، بالنقطة'), input('data-opt-width', '170', 'type="number" min="60" max="420"')) + '</div>';
    case 'metadata': { const info = files[0] ? files[0].doc.info : {};
      return '<div class="qd-opts edh-pdfopts">' +
        field(T('Title', 'العنوان'), input('data-opt-title', info.Title || '')) +
        field(T('Author', 'المؤلف'), input('data-opt-author', info.Author || '')) +
        field(T('Subject', 'الموضوع'), input('data-opt-subject', info.Subject || '')) +
        field(T('Keywords', 'الكلمات المفتاحية'), input('data-opt-keywords', info.Keywords || '')) + '</div>'; }
    case 'images-to-pdf': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Page size', 'مقاس الصفحة'), select('data-opt-page', [['a4', 'A4'], ['letter', 'Letter'], ['fit', T('Fit each image', 'على قد كل صورة')]])) +
      field(T('Margin, points', 'الهامش، بالنقطة'), input('data-opt-margin', '36', 'type="number" min="0" max="144"')) + '</div>';
    case 'text-to-pdf': return '<div class="qd-opts edh-pdfopts">' +
      field(T('Title', 'العنوان'), input('data-opt-title', '')) +
      '<label class="qd-l">' + T('Text', 'النص') + '<textarea class="qd-in edh-textarea" data-opt-text rows="10"></textarea></label></div>';
    case 'organize': return '<div data-organize></div>';
    default: return '';
  }
}
const runLabel = () => ({ 'merge': T('Merge', 'ادمج'), 'split': T('Split', 'قسّم'),
  'extract-text': T('Get the text', 'طلّع النص'), 'extract-images': T('Get the images', 'طلّع الصور'),
  'images-to-pdf': T('Make the PDF', 'اعمل الـ PDF'), 'text-to-pdf': T('Make the PDF', 'اعمل الـ PDF'),
  'organize': T('Save this order', 'احفظ الترتيب ده') }[tool] || T('Save the PDF', 'احفظ الـ PDF'));

function renderBody() {
  bodyEl.innerHTML = dropzone() + fileList() + options() +
    '<div class="qd-btns"><button type="button" class="edh-btn pri" data-pdf-run>' + runLabel() + '</button></div>';
  resultEl.innerHTML = ''; result = null;
  const fi = $('[data-pdf-file]', bodyEl), drop = $('[data-pdf-drop]', bodyEl);
  fi.addEventListener('change', () => addFiles([...fi.files]));
  ['dragover', 'dragenter'].forEach(e => drop.addEventListener(e, ev => { ev.preventDefault(); drop.classList.add('on'); }));
  ['dragleave', 'drop'].forEach(e => drop.addEventListener(e, () => drop.classList.remove('on')));
  drop.addEventListener('drop', ev => { ev.preventDefault(); addFiles([...ev.dataTransfer.files]); });
  $$('[data-remove]', bodyEl).forEach(b => b.addEventListener('click', () => {
    const i = +b.dataset.remove;
    if (TOOLS[tool].accept === 'image') images.splice(i, 1); else files.splice(i, 1);
    renderBody(); }));
  $$('[data-move]', bodyEl).forEach(b => b.addEventListener('click', () => {
    const arr = TOOLS[tool].accept === 'image' ? images : files, i = +b.dataset.i, j = i + (+b.dataset.move);
    if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; renderBody(); }));
  $$('[data-preview]', bodyEl).forEach(b => b.addEventListener('click', async () => {
    const f = files[+b.dataset.preview], box = $('[data-pdf-preview]', bodyEl);
    box.innerHTML = '<p class="edh-muted">' + T('Making a preview of page 1…', 'بنعمل معاينة للصفحة الأولى…') + '</p>';
    try { const bytes = await P.build(P.pagesOf(f.doc, [0]));
      box.innerHTML = '<iframe class="edh-pdf-frame" title="' + T('First page preview', 'معاينة الصفحة الأولى') + '"></iframe>';
      $('iframe', box).src = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) + '#toolbar=0&navpanes=0&view=Fit';
    } catch { box.innerHTML = '<p class="edh-muted">' + T('No preview for this file.', 'مفيش معاينة للملف ده.') + '</p>'; }
  }));
  $('[data-pdf-run]', bodyEl).addEventListener('click', run);
  if (tool === 'sign') initSignPad();
  if (tool === 'organize' && files.length) initOrganize();
}
let signDrawn = false;
function initSignPad() {
  const cv = $('[data-signpad]', bodyEl); if (!cv) return;
  const ctx = cv.getContext('2d'); ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.strokeStyle = '#101114';
  signDrawn = false; let down = false, last = null;
  const pos = e => { const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
  cv.addEventListener('pointerdown', e => { down = true; last = pos(e); cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!down) return; const p = pos(e);
    ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
    last = p; signDrawn = true; });
  cv.addEventListener('pointerup', () => { down = false; });
  const clear = $('[data-sign-clear]', bodyEl);
  if (clear) clear.addEventListener('click', () => { ctx.clearRect(0, 0, cv.width, cv.height); signDrawn = false; });
}
async function initOrganize() {
  const box = $('[data-organize]', bodyEl), doc = files[0].doc;
  organizeState = doc.pages.map((_, i) => ({ page: i, rotate: 0, deleted: false }));
  const draw = () => {
    box.innerHTML = '<div class="edh-pages">' + organizeState.map((s, i) =>
      '<article class="edh-pagecard' + (s.deleted ? ' gone' : '') + '" data-pc="' + i + '">' +
      '<div class="edh-pagethumb" data-thumb="' + s.page + '"><span>' + (s.page + 1) + '</span></div>' +
      '<b>' + T('Page ', 'صفحة ') + (s.page + 1) + (s.rotate ? ' · ' + s.rotate + '°' : '') + '</b>' +
      '<span class="edh-pagetools">' +
      '<button type="button" class="edh-ib" data-pmove="-1" data-i="' + i + '" aria-label="←">←</button>' +
      '<button type="button" class="edh-ib" data-pmove="1" data-i="' + i + '" aria-label="→">→</button>' +
      '<button type="button" class="edh-ib" data-protate="' + i + '" aria-label="' + T('Rotate', 'دوّر') + '">⟳</button>' +
      '<button type="button" class="edh-ib" data-pdelete="' + i + '" aria-label="' + T('Delete', 'احذف') + '">' + (s.deleted ? '↩' : '✕') + '</button>' +
      '</span></article>').join('') + '</div>' +
      '<p class="edh-muted">' + T('Previews are the real pages, shown by your browser. Large files show the first 200 pages.',
        'المعاينات هي الصفحات الحقيقية، والمتصفح بيعرضها. الملفات الكبيرة بتعاين أول 48 صفحة.') + '</p>';
    $$('[data-pmove]', box).forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.i, j = i + (+b.dataset.pmove);
      if (j < 0 || j >= organizeState.length) return;
      [organizeState[i], organizeState[j]] = [organizeState[j], organizeState[i]]; draw(); thumbs(); }));
    $$('[data-protate]', box).forEach(b => b.addEventListener('click', () => {
      const s = organizeState[+b.dataset.protate]; s.rotate = (s.rotate + 90) % 360; draw(); thumbs(); }));
    $$('[data-pdelete]', box).forEach(b => b.addEventListener('click', () => {
      const s = organizeState[+b.dataset.pdelete]; s.deleted = !s.deleted; draw(); thumbs(); }));
  };
  const thumbCache = {};
  const thumbs = async () => {
    for (const el of $$("[data-thumb]", box).slice(0, 200)) {
      const i = +el.dataset.thumb;
      if (!thumbCache[i] && window.EDPDFView && window.EDPDFView.thumb && files[0]) { // the real page, drawn by the page renderer
        try { const url = await window.EDPDFView.thumb(files[0].file, i, 240); thumbCache[i] = url; el.innerHTML = '<img alt="' + T('Page ', 'صفحة ') + (i + 1) + '" src="' + url + '">'; continue; } catch {} }
      if (thumbCache[i] && thumbCache[i].startsWith('data:')) { if (!el.querySelector('img')) el.innerHTML = '<img alt="" src="' + thumbCache[i] + '">'; continue; }
      if (!thumbCache[i]) {
        try { const bytes = await P.build(P.pagesOf(doc, [i]));
          thumbCache[i] = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })); }
        catch { thumbCache[i] = ''; }
      }
      if (thumbCache[i] && !el.querySelector('iframe'))
        el.innerHTML = '<iframe title="' + T('Page ', 'صفحة ') + (i + 1) + '" src="' + thumbCache[i] + '#toolbar=0&navpanes=0&scrollbar=0&view=Fit"></iframe>';
    }
  };
  draw(); thumbs();
}

function showResult(blob, name, note, previewPdf) {
  result = { blob, name };
  if (Cloud) Cloud.remember(name, blob.size, 'pdf');
  resultEl.innerHTML = '<div class="edh-pdfresult"><b>' + esc(name) + '</b><span>' + fmt(blob.size) +
    (note ? ' · ' + esc(note) : '') + '</span>' +
    '<span class="edh-rowbtns"><button type="button" class="edh-btn pri" data-result-dl>' + T('Download', 'نزّل') + '</button>' +
    '<button type="button" class="edh-btn ghost" data-result-cloud>' + T('Save to my 500 MB', 'احفظ في الـ 500MB بتاعتي') + '</button></span></div>' +
    (previewPdf ? '<iframe class="edh-pdf-frame" title="' + T('Result preview', 'معاينة النتيجة') + '"></iframe>' : '');
  if (previewPdf) $('iframe', resultEl).src = URL.createObjectURL(blob) + '#toolbar=0&navpanes=0&view=Fit';
  $('[data-result-dl]', resultEl).addEventListener('click', () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  $('[data-result-cloud]', resultEl).addEventListener('click', async e => {
    e.target.disabled = true; status(T('Saving to your files…', 'بنحفظ في ملفاتك…'));
    try { await Cloud.upload(new File([blob], name, { type: blob.type || 'application/pdf' }));
      status(T('Saved. It is in Your files.', 'اتحفظ. موجود في ملفاتك.')); Cloud.render(); }
    catch (err) { status(err.message === 'unavailable'
      ? T('Cloud storage is not switched on yet — download it for now.', 'التخزين السحابي لسه ما اتفعّلش — نزّله دلوقتي.')
      : err.message === 'quota' ? T('That does not fit in your 500 MB.', 'ده مش هيكفي في الـ 500MB بتاعتك.')
      : T('Saving failed. Download it instead.', 'الحفظ فشل. نزّله بدل كده.'), true); }
    e.target.disabled = false;
  });
}
const val = sel => { const el = $(sel, bodyEl); return el ? el.value : ''; };
const pdfBlob = bytes => new Blob([bytes], { type: 'application/pdf' });
const escText = s => String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  .replace(/[^\x20-\x7E]/g, '?');
const HELV = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
function stampSpec(doc, i, content, extraRes) {
  return Object.assign({ doc, page: doc.pages[i], appendContent: content,
    extraResources: Object.assign({ Font: { FED: HELV } }, extraRes || {}) });
}
async function run() {
  status(''); resultEl.innerHTML = '';
  const cfg = TOOLS[tool];
  try {
    if (cfg.accept === 'pdf' && !files.length) throw new Error(T('Add a PDF first.', 'ضيف PDF الأول.'));
    if (cfg.accept === 'image' && !images.length) throw new Error(T('Add an image first.', 'ضيف صورة الأول.'));
    status(T('Working…', 'شغالين…'));
    const f0 = files[0], doc = f0 && f0.doc, name0 = f0 ? base(f0.file.name) : 'document';
    const all = doc ? doc.pages.map((_, i) => i) : [];
    const info = doc ? { Title: doc.info.Title || '', Author: doc.info.Author || '' } : {};
    let bytes, outName, note = '';
    switch (tool) {
      case 'merge': {
        if (files.length < 2) throw new Error(T('Add at least two PDFs to merge.', 'ضيف ملفين PDF على الأقل للدمج.'));
        const specs = files.flatMap(f => P.pagesOf(f.doc, f.doc.pages.map((_, i) => i)));
        bytes = await P.build(specs, { info: { Title: name0 + ' (merged)' } });
        outName = name0 + '-merged.pdf'; note = specs.length + ' ' + T('pages', 'صفحة'); break; }
      case 'split': {
        const mode = val('[data-opt-mode]');
        const groups = mode === 'each' ? all.map(i => [i])
          : val('[data-opt-ranges]').split(',').map(g => parseRanges(g, doc.pages.length));
        if (groups.length === 1) { bytes = await P.build(P.pagesOf(doc, groups[0]), { info });
          outName = name0 + '-part.pdf'; }
        else { const parts = [];
          for (let i = 0; i < groups.length; i++)
            parts.push({ name: name0 + '-part-' + (i + 1) + '.pdf',
              data: await P.build(P.pagesOf(doc, groups[i]), { info }) });
          showResult(new Blob([P.zip(parts)], { type: 'application/zip' }), name0 + '-split.zip',
            parts.length + ' ' + T('files', 'ملف')); status(''); return; }
        break; }
      case 'organize': {
        const keep = (organizeState || []).filter(s => !s.deleted);
        if (!keep.length) throw new Error(T('Every page is deleted — bring one back.', 'كل الصفحات محذوفة — رجّع واحدة.'));
        bytes = await P.build(keep.map(s => ({ doc, page: doc.pages[s.page], rotateAdd: s.rotate })), { info });
        outName = name0 + '-organized.pdf'; note = keep.length + ' ' + T('pages', 'صفحة'); break; }
      case 'rotate': {
        const deg = +val('[data-opt-deg]'), pages = val('[data-opt-pages]').trim();
        const sel = pages ? parseRanges(pages, doc.pages.length) : all;
        bytes = await P.build(P.pagesOf(doc, all, i => sel.includes(i) ? { rotateAdd: deg } : {}), { info });
        outName = name0 + '-rotated.pdf'; break; }
      case 'delete-pages': {
        const del = parseRanges(val('[data-opt-pages]'), doc.pages.length);
        const keep = all.filter(i => !del.includes(i));
        if (!keep.length) throw new Error(T('That deletes every page.', 'كده هتحذف كل الصفحات.'));
        bytes = await P.build(P.pagesOf(doc, keep), { info });
        outName = name0 + '-trimmed.pdf'; note = keep.length + ' ' + T('pages left', 'صفحة فاضلة'); break; }
      case 'extract-pages': {
        const sel = parseRanges(val('[data-opt-pages]'), doc.pages.length);
        bytes = await P.build(P.pagesOf(doc, sel), { info });
        outName = name0 + '-pages.pdf'; note = sel.length + ' ' + T('pages', 'صفحة'); break; }
      case 'crop': {
        const m = Math.max(0, +val('[data-opt-margin]') || 0);
        bytes = await P.build(P.pagesOf(doc, all, i => { const b = doc.pages[i].mediaBox;
          return { cropBox: [b[0] + m, b[1] + m, b[2] - m, b[3] - m] }; }), { info });
        outName = name0 + '-cropped.pdf'; break; }
      case 'page-numbers': {
        const pos = val('[data-opt-pos]'), start = +val('[data-opt-start]') || 0, size = +val('[data-opt-size]') || 11;
        bytes = await P.build(all.map(i => { const pg = doc.pages[i], label = String(start + i);
          const w = label.length * size * 0.55;
          const x = pos === 'br' ? pg.width - 42 - w : (pg.width - w) / 2;
          const y = pos === 'tc' ? pg.height - 36 : 30;
          return stampSpec(doc, i, 'BT /FED ' + size + ' Tf 0.35 g ' + x.toFixed(1) + ' ' + y + ' Td (' + label + ') Tj ET'); }), { info });
        outName = name0 + '-numbered.pdf'; break; }
      case 'watermark': {
        const word = val('[data-opt-text]').trim() || 'DRAFT', alpha = val('[data-opt-alpha]');
        bytes = await P.build(all.map(i => { const pg = doc.pages[i];
          const size = Math.max(28, Math.min(96, pg.width / Math.max(4, word.length) * 1.5));
          const w = word.length * size * 0.58, cos = Math.cos(0.6), sin = Math.sin(0.6);
          const x = pg.width / 2 - w / 2 * cos, y = pg.height / 2 - w / 2 * sin;
          return stampSpec(doc, i,
            'q /GS0 gs BT /FED ' + size.toFixed(0) + ' Tf 0.55 g ' +
            cos.toFixed(3) + ' ' + sin.toFixed(3) + ' ' + (-sin).toFixed(3) + ' ' + cos.toFixed(3) + ' ' +
            x.toFixed(1) + ' ' + y.toFixed(1) + ' Tm (' + escText(word) + ') Tj ET Q',
            { ExtGState: { GS0: '<< /Type /ExtGState /ca ' + alpha + ' /CA ' + alpha + ' >>' } }); }), { info });
        outName = name0 + '-watermarked.pdf'; break; }
      case 'stamp': {
        const text = val('[data-opt-text]').trim();
        if (!text) throw new Error(T('Write the text first.', 'اكتب النص الأول.'));
        const page = Math.min(doc.pages.length, Math.max(1, +val('[data-opt-page]') || 1)) - 1;
        const pos = val('[data-opt-pos]'), size = +val('[data-opt-size]') || 14, pg = doc.pages[page];
        const w = text.length * size * 0.55;
        const x = pos.endsWith('c') ? (pg.width - w) / 2 : 48;
        const y = pos.startsWith('t') ? pg.height - 48 : 42;
        bytes = await P.build(all.map(i => i === page
          ? stampSpec(doc, i, 'BT /FED ' + size + ' Tf 0.1 g ' + x.toFixed(1) + ' ' + y + ' Td (' + escText(text) + ') Tj ET')
          : { doc, page: doc.pages[i] }), { info });
        outName = name0 + '-stamped.pdf'; break; }
      case 'sign': {
        if (!signDrawn) throw new Error(T('Draw your signature first.', 'ارسم توقيعك الأول.'));
        const cv = $('[data-signpad]', bodyEl), page = Math.min(doc.pages.length, Math.max(1, +val('[data-opt-page]') || 1)) - 1;
        const pos = val('[data-opt-pos]'), wPt = +val('[data-opt-width]') || 170, pg = doc.pages[page];
        const hPt = wPt * cv.height / cv.width;
        const x = pos === 'br' ? pg.width - 48 - wPt : pos === 'bc' ? (pg.width - wPt) / 2 : 48;
        const spec = await signSpec(doc, page, cv, x, 42, wPt, hPt);
        bytes = await P.build(all.map(i => i === page ? spec : { doc, page: doc.pages[i] }), { info });
        outName = name0 + '-signed.pdf'; break; }
      case 'metadata': {
        bytes = await P.build(P.pagesOf(doc, all), { info: {
          Title: val('[data-opt-title]'), Author: val('[data-opt-author]'),
          Subject: val('[data-opt-subject]'), Keywords: val('[data-opt-keywords]') } });
        outName = name0 + '.pdf'; break; }
      case 'compress': {
        bytes = await P.build(P.pagesOf(doc, all), { info, compress: true });
        outName = name0 + '-smaller.pdf';
        note = fmt(f0.file.size) + ' → ' + fmt(bytes.length) +
          (bytes.length >= f0.file.size ? ' · ' + T('already tight', 'مضغوط أصلًا') : ''); break; }
      case 'extract-text': {
        const pages = await P.extractText(doc);
        const text = pages.map((p, i) => '--- ' + T('Page ', 'صفحة ') + (i + 1) + ' ---\n' + p).join('\n\n');
        if (!pages.some(p => p.trim())) throw new Error(T('No readable text in this file — it is probably scanned images. OCR is coming.',
          'مفيش نص مقروء في الملف ده — غالبًا صور ممسوحة. OCR جاي.'));
        showResult(new Blob([text], { type: 'text/plain;charset=utf-8' }), name0 + '.txt',
          pages.length + ' ' + T('pages', 'صفحة'));
        resultEl.insertAdjacentHTML('afterbegin', '<label class="qd-l">' + T('The text', 'النص') +
          '<textarea class="qd-in edh-textarea" rows="12" readonly data-text-out></textarea></label>');
        $('[data-text-out]', resultEl).value = text;
        status(''); return; }
      case 'extract-images': {
        const imgs = await P.extractImages(doc);
        if (!imgs.length) throw new Error(T('No embedded JPG/PNG pictures in this file. Rendering pages as pictures is coming.',
          'مفيش صور JPG/PNG مضمّنة في الملف ده. تحويل الصفحات لصور جاي.'));
        const parts = imgs.map((im, i) => ({ name: name0 + '-image-' + (i + 1) + '.' + im.ext, data: im.data }));
        showResult(new Blob([P.zip(parts)], { type: 'application/zip' }), name0 + '-images.zip',
          imgs.length + ' ' + T('images', 'صورة'));
        resultEl.insertAdjacentHTML('beforeend', '<div class="edh-imggrid">' + imgs.slice(0, 24).map(im =>
          '<figure><img alt="" src="' + URL.createObjectURL(new Blob([im.data], { type: im.type })) + '">' +
          '<figcaption>' + im.width + '×' + im.height + '</figcaption></figure>').join('') + '</div>');
        status(''); return; }
      case 'images-to-pdf': {
        const size = val('[data-opt-page]'), margin = Math.max(0, +val('[data-opt-margin]') || 0);
        const specs = [];
        for (const im of images) {
          const bmp = await createImageBitmap(im.file);
          const cv = document.createElement('canvas'); cv.width = bmp.width; cv.height = bmp.height;
          const ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
          ctx.drawImage(bmp, 0, 0);
          const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92));
          const jpeg = new Uint8Array(await blob.arrayBuffer());
          if (size === 'fit') specs.push(P.imagePage(jpeg, bmp.width, bmp.height,
            Math.round(bmp.width * 72 / 96) + margin * 2, Math.round(bmp.height * 72 / 96) + margin * 2, margin));
          else { const [pw, ph] = size === 'letter' ? [612, 792] : [595, 842];
            specs.push(P.imagePage(jpeg, bmp.width, bmp.height, pw, ph, margin)); }
        }
        bytes = await P.build(specs, { info: { Title: base(images[0].file.name) } });
        outName = base(images[0].file.name) + '.pdf'; note = specs.length + ' ' + T('pages', 'صفحة'); break; }
      case 'text-to-pdf': {
        const text = val('[data-opt-text]');
        if (!text.trim()) throw new Error(T('Write or drop some text first.', 'اكتب أو اسحب نص الأول.'));
        bytes = await P.build(P.textPages(text), { info: { Title: val('[data-opt-title]') } });
        outName = (base(val('[data-opt-title]')) || 'document') + '.pdf'; break; }
      default: throw new Error(T('That tool is coming soon.', 'الأداة دي قادمة قريبًا.'));
    }
    showResult(pdfBlob(bytes), outName, note, true);
    status(T('Done — check the preview, then download or save it.', 'خلصنا — راجع المعاينة، وبعدين نزّله أو احفظه.'));
  } catch (e) {
    status(e.message === 'range' ? T('Those page numbers do not fit this file.', 'أرقام الصفحات دي مش مناسبة للملف ده.') : e.message, true);
  }
}
async function deflateRaw(b) {
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([b]).stream()
    .pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); } catch { return null; }
}
async function signSpec(doc, page, cv, x, y, wPt, hPt) {
  const ctx = cv.getContext('2d'), id = ctx.getImageData(0, 0, cv.width, cv.height);
  const rgb = new Uint8Array(cv.width * cv.height * 3), alpha = new Uint8Array(cv.width * cv.height);
  for (let i = 0; i < cv.width * cv.height; i++) {
    rgb[i * 3] = id.data[i * 4]; rgb[i * 3 + 1] = id.data[i * 4 + 1]; rgb[i * 3 + 2] = id.data[i * 4 + 2];
    alpha[i] = id.data[i * 4 + 3];
  }
  const rgbZ = await deflateRaw(rgb), alphaZ = await deflateRaw(alpha);
  return { doc, page: doc.pages[page],
    appendContent: 'q ' + wPt.toFixed(1) + ' 0 0 ' + hPt.toFixed(1) + ' ' + x.toFixed(1) + ' ' + y + ' cm /Sig0 Do Q',
    extraResources: { XObject: { Sig0: '__REF0__' } },
    extra: [
      { body: '<< /Type /XObject /Subtype /Image /Width ' + cv.width + ' /Height ' + cv.height +
          ' /ColorSpace /DeviceRGB /BitsPerComponent 8' + (rgbZ ? ' /Filter /FlateDecode' : '') + ' /SMask __REF1__ >>',
        stream: rgbZ || rgb },
      { body: '<< /Type /XObject /Subtype /Image /Width ' + cv.width + ' /Height ' + cv.height +
          ' /ColorSpace /DeviceGray /BitsPerComponent 8' + (alphaZ ? ' /Filter /FlateDecode' : '') + ' >>',
        stream: alphaZ || alpha } ] };
}

function open(key, keepFiles) {
  if (!TOOLS[key]) return;
  tool = key; if (!keepFiles) { files = []; images = []; }
  titleEl.textContent = TOOLS[key].t; descEl.textContent = TOOLS[key].d;
  work.hidden = false; status(''); renderBody();
  document.body.classList.add('pdf-tool-open');
  history.replaceState(null, '', '#' + key);
  const m = document.querySelector('.pd-main'); if (m) m.scrollTop = 0; else work.scrollIntoView({ block: 'start' });
}
$$('[data-pdf-tool]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(a.dataset.pdfTool); }));
const closeTool = () => { if (work.hidden) return; work.hidden = true; document.body.classList.remove('pdf-tool-open');
  history.replaceState(null, '', location.pathname); };
window.EDPdfClose = closeTool;
window.EDPdfOpenWith = (key, ...given) => { open(key); if (given.length) addFiles(given); };
$('[data-pdf-close]').addEventListener('click', closeTool);
const hero = $('[data-pdf-hero-upload]');
if (hero) hero.addEventListener('change', async () => {
  const list = [...hero.files]; if (!list.length) return;
  open(list.length > 1 ? 'merge' : 'organize');
  await addFiles(list); hero.value = '';
});
const h = location.hash.slice(1);
if (TOOLS[h]) open(h);
})();
