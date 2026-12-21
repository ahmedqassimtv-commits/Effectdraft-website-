// EffectDraft Draft AI — the prompt box on Home. The browser only talks to /api/ai/* on our own domain;
// the OpenRouter key stays a Worker secret. Models and today's remaining answers come from GET /api/ai/models.
// The box: a picture at the start (read by the models that see images), the prompt, then what to make,
// the model (grouped, with a tick on the one in use), length, more (language, starters) and Generate.
// The answer opens in a card under the hero: who answered, the prompt, the text, Copy / Again / New.
(() => {
'use strict';
const box = document.querySelector('[data-ai]');
if (!box) return;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const promptEl = $('[data-ai-prompt]', box), sendEl = $('[data-ai-send]', box);
const metaEl = $('[data-ai-meta]'), resultEl = $('[data-ai-result]');
const modelsEl = $('[data-ai-models]', box), mLabel = $('[data-ai-mlabel]', box), mDot = $('[data-ai-mdot]', box);
const imgIn = $('[data-ai-image]', box), thumb = $('[data-ai-thumb]', box);
let model = 'openrouter/free', models = [], configured = null, image = '', len = 'auto', lang = 'auto', last = null;

// grow the prompt with its text
const grow = () => { promptEl.style.height = 'auto'; promptEl.style.height = Math.min(200, promptEl.scrollHeight) + 'px'; };
promptEl.addEventListener('input', grow);

function meta(remaining, limit) {
  if (configured === false) {
    metaEl.textContent = T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.');
    sendEl.disabled = true; promptEl.disabled = true; return;
  }
  metaEl.textContent = remaining == null
    ? T('Free models · if one is busy, Draft AI switches to another.', 'نماذج مجانية · لو واحد مشغول، Draft AI بيبدّل لغيره.')
    : T(remaining + ' of ' + limit + ' free answers left today · renews at midnight UTC', 'باقي ' + remaining + ' من ' + limit + ' إجابة مجانية النهاردة · بتتجدد نص الليل UTC');
}
const byId = id => models.find(m => m.id === id) || { id, label: id, color: '#74AAFF' };
// one plain line under each model: who made it and what it is good at (never an app name, which said nothing about the model)
const MAKER = { nvidia: 'NVIDIA', google: 'Google', 'meta-llama': 'Meta', meta: 'Meta', mistralai: 'Mistral', qwen: 'Alibaba Qwen', deepseek: 'DeepSeek', openai: 'OpenAI', microsoft: 'Microsoft', 'z-ai': 'Zhipu', moonshotai: 'Moonshot', openrouter: 'OpenRouter' };
function about(m) {
  if (m.id === 'openrouter/free') return T('Picks a free model for each request, and switches if one is busy', 'بيختار نموذج مجاني لكل طلب، وبيبدّل لو واحد مشغول');
  const by = MAKER[String(m.id).split('/')[0]] || String(m.id).split('/')[0];
  const big = /(\d{3,})b/i.test(m.id + m.label) || /ultra|large|pro/i.test(m.label), small = /mini|nano|small|\b[1-9]b\b/i.test(m.id + m.label);
  const what = m.vision ? T('text and pictures', 'نص وصور') : /code|coder/i.test(m.id) ? T('code', 'الكود') : big ? T('long, careful answers', 'إجابات طويلة ومظبوطة') : small ? T('quick answers', 'إجابات سريعة') : T('everyday writing', 'الكتابة اليومية');
  return (AR ? 'من ' + by + ' · لـ' + what : by + ' · ' + 'good for ' + what);
}
function drawModels() {
  const opt = m => '<button type="button" class="ai-opt' + (m.id === model ? ' on' : '') + '" data-model="' + esc(m.id) + '" role="menuitemradio" aria-checked="' + (m.id === model) + '"' +
    (image && !m.vision && m.id !== 'openrouter/free' ? ' disabled' : '') + '>' +
    '<span class="ai-ck">✓</span><span class="ai-mi" style="background:' + esc(m.color || '#74AAFF') + '"></span>' +
    '<span class="ai-ot"><span>' + esc(m.label) + (m.vision ? '<span class="ai-tag">' + T('Reads pictures', 'بيقرا الصور') + '</span>' : '') + '</span><small>' + esc(about(m)) + '</small></span></button>';
  const auto = models.filter(m => m.id === 'openrouter/free'), rest = models.filter(m => m.id !== 'openrouter/free');
  modelsEl.innerHTML = '<span class="ai-ph">' + T('EffectDraft picks', 'اختيار EffectDraft') + '<small>' + T('Chooses a free model for you', 'بيختارلك نموذج مجاني') + '</small></span>' +
    auto.map(opt).join('') + '<span class="ai-sep"></span>' +
    '<span class="ai-ph">' + T('Free models', 'نماذج مجانية') + '<small>' + T('Models made by others, free through OpenRouter', 'نماذج عاملاها شركات تانية، مجانية عن طريق OpenRouter') + '</small></span>' +
    rest.map(opt).join('');
  $$('[data-model]', modelsEl).forEach(b => b.addEventListener('click', () => { pick(b.dataset.model); window.EDClosePops && window.EDClosePops(); }));
}
function pick(id) {
  model = id; const m = byId(id);
  mLabel.textContent = m.label; mDot.style.background = m.color || '#74AAFF';
  drawModels();
}
fetch('/api/ai/models', { credentials: 'same-origin', cache: 'no-store' })
  .then(r => r.ok ? r.json() : null)
  .then(j => {
    if (!j) { metaEl.textContent = T('Draft AI could not load. Refresh the page.', 'Draft AI ما حملش. حدّث الصفحة.'); return; }
    configured = !!j.configured; models = j.models || [];
    pick(j.default || 'openrouter/free'); meta(j.remainingToday, j.dailyLimit);
  })
  .catch(() => { metaEl.textContent = T('Draft AI could not load. Refresh the page.', 'Draft AI ما حملش. حدّث الصفحة.'); });

// length, language and starters
$$('[data-ai-len]', box).forEach(b => b.addEventListener('click', () => { len = b.dataset.aiLen;
  $$('[data-ai-len]', box).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); });
  $('[data-ai-lenlabel]', box).textContent = b.textContent.replace('✓', '').trim(); window.EDClosePops && window.EDClosePops(); }));
$$('[data-ai-lang]', box).forEach(b => b.addEventListener('click', () => { lang = b.dataset.aiLang;
  $$('[data-ai-lang]', box).forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); }));
$$('[data-ai-starter]', box).forEach(b => b.addEventListener('click', () => {
  promptEl.value = b.dataset.aiStarter; grow(); promptEl.focus(); window.EDClosePops && window.EDClosePops(); }));

// the picture: scaled down in the browser to at most 1280 px, sent as JPEG
function setImage(src) {
  image = src || '';
  $('[data-ai-upempty]', box).hidden = !!image; $('[data-ai-upfull]', box).hidden = !image;
  if (image) { thumb.src = image; const m = byId(model); if (!m.vision && model !== 'openrouter/free') {
    const v = models.find(x => x.vision); if (v) pick(v.id); } }
  drawModels();
}
imgIn.addEventListener('change', () => {
  const f = imgIn.files[0]; imgIn.value = ''; if (!f) return;
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
    let q = .85, d = c.toDataURL('image/jpeg', q); while (d.length > 1400000 && q > .4) { q -= .15; d = c.toDataURL('image/jpeg', q); }
    setImage(d); };
  im.onerror = () => { URL.revokeObjectURL(url); metaEl.textContent = T('That picture could not be read. Try a PNG, JPG or WebP.', 'الصورة دي ما اتقريتش. جرّب PNG أو JPG أو WebP.'); };
  im.src = url;
});
$('[data-ai-clear]', box).addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); setImage(''); });
// "Upload image" opens a small menu: from this device, or from your EffectDraft files
const upBtn = $('[data-ai-up]', box), upMenu = $('[data-ai-upmenu]', box), cpick = $('[data-ai-pick]', box);
const menu = open => { upMenu.hidden = !open; upBtn.setAttribute('aria-expanded', String(open)); if (!open) cpick.hidden = true; };
upBtn.addEventListener('click', e => { if (e.target.closest('[data-ai-clear]')) return; e.stopPropagation(); menu(upMenu.hidden); });
upMenu.addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', () => menu(false));
$('[data-ai-from=device]', box).addEventListener('click', () => { imgIn.click(); menu(false); });
$('[data-ai-from=cloud]', box).addEventListener('click', async () => {
  cpick.hidden = false; cpick.innerHTML = '<p>' + T('Loading your files…', 'بيحمّل ملفاتك…') + '</p>';
  const C = window.EDCloud; const data = C ? await C.list() : { unavailable: true, files: [] };
  const imgs = (data.files || []).filter(f => /^image\/(png|jpe?g|webp)/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name)).slice(0, 30);
  cpick.innerHTML = data.unavailable ? '<p>' + T('Cloud files are not switched on yet.', 'ملفات السحابة لسه ما اتفعّلتش.') + '</p>'
    : imgs.length ? imgs.map(f => '<button type="button" data-ai-cf="' + esc(f.downloadUrl || C.downloadUrl(f.id)) + '" title="' + esc(f.name) + '"><img src="' + esc(f.downloadUrl || C.downloadUrl(f.id)) + '" alt=""></button>').join('')
    : '<p>' + T('No pictures in your files yet.', 'لسه مفيش صور في ملفاتك.') + '</p>';
  cpick.querySelectorAll('[data-ai-cf]').forEach(b => b.addEventListener('click', async () => {
    try { const blob = await (await fetch(b.dataset.aiCf, { credentials: 'same-origin' })).blob(); menu(false);
      const dt = new DataTransfer(); dt.items.add(new File([blob], 'cloud.' + (blob.type.split('/')[1] || 'png'), { type: blob.type })); imgIn.files = dt.files; imgIn.dispatchEvent(new Event('change')); }
    catch { cpick.innerHTML = '<p>' + T('That file could not be opened.', 'الملف ده ما اتفتحش.') + '</p>'; } })); });
const up = upBtn;
['dragover', 'dragenter'].forEach(ev => up.addEventListener(ev, e => { e.preventDefault(); up.classList.add('on'); }));
['dragleave', 'drop'].forEach(ev => up.addEventListener(ev, () => up.classList.remove('on')));
up.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) { const dt = new DataTransfer(); dt.items.add(f); imgIn.files = dt.files; imgIn.dispatchEvent(new Event('change')); } });

// a small, safe formatter for the answer: paragraphs, lists, headings, **bold**, `code`, ``` blocks
function format(text) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>');
  const out = []; let list = null;
  const close = () => { if (list) { out.push('</' + list + '>'); list = null; } };
  const blocks = String(text).split(/```/);
  blocks.forEach((b, i) => {
    if (i % 2) { close(); out.push('<pre>' + esc(b.replace(/^\w*\n/, '')) + '</pre>'); return; }
    b.split('\n').forEach(line => {
      const l = line.trim(); let m;
      if (!l) { close(); return; }
      if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); out.push('<h3>' + inline(m[1]) + '</h3>'); return; }
      if ((m = l.match(/^[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + inline(m[1]) + '</li>'); return; }
      if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + inline(m[1]) + '</li>'); return; }
      close(); out.push('<p>' + inline(l) + '</p>');
    });
  });
  close(); return out.join('');
}
function card(head, body, actions) {
  resultEl.hidden = false;
  resultEl.innerHTML = head + body + (actions || '');
}
const headHtml = (m, sub) => '<div class="ai-rh"><span class="ai-mi" style="background:' + esc(m.color || '#74AAFF') + '"></span>' +
  '<span class="ai-rt"><b>Draft AI · ' + esc(m.label) + '</b><span>' + esc(sub) + '</span></span>' +
  '<button type="button" class="hd-ib sm" data-ai-x aria-label="' + T('Close', 'اقفل') + '">✕</button></div>';
const promptHtml = (p, img) => '<div class="ai-rq">' + (img ? '<img alt="" src="' + img + '">' : '') + '<span>' + esc(p) + '</span></div>';

async function send() {
  const typed = promptEl.value.trim();
  if (!typed || sendEl.disabled) { if (!typed) promptEl.focus(); return; }
  let prompt = typed;
  if (len === 'short') prompt += T('\n\n(Answer briefly.)', '\n\n(رد باختصار.)');
  if (len === 'detailed') prompt += T('\n\n(Answer in detail, with steps.)', '\n\n(رد بالتفصيل، بخطوات.)');
  if (lang === 'ar') prompt += '\n\n(Answer in Arabic.)';
  if (lang === 'en') prompt += '\n\n(Answer in English.)';
  last = { typed, prompt, image, model };
  sendEl.disabled = true;
  card(headHtml(byId(model), T('Writing…', 'بيكتب…')), promptHtml(typed, image) +
    '<div class="ai-wait"><span class="ai-spin"></span>' + T('Free models can take a little while.', 'النماذج المجانية ممكن تاخد وقت شوية.') + '</div>');
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  try {
    const r = await fetch('/api/ai/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(image ? { prompt, model, image } : { prompt, model }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.text) {
      const m = byId(j.model);
      card(headHtml(m, j.fellBack ? T('Your pick was busy, so this model answered.', 'اختيارك كان مشغول، فالنموذج ده اللي رد.') : (m.app || T('Free model', 'نموذج مجاني'))),
        promptHtml(typed, image) + '<div class="ai-body" dir="auto">' + format(j.text) + '</div>',
        '<div class="ai-ra"><button type="button" class="eds-pill sm" data-ai-copy>' + T('Copy', 'انسخ') + '</button>' +
        '<button type="button" class="eds-pill line sm" data-ai-again>' + T('Try again', 'جرّب تاني') + '</button>' +
        '<button type="button" class="eds-pill line sm" data-ai-new>' + T('New prompt', 'وصف جديد') + '</button></div>');
      const copy = $('[data-ai-copy]', resultEl);
      copy.addEventListener('click', () => { navigator.clipboard && navigator.clipboard.writeText(j.text); copy.textContent = T('Copied', 'اتنسخ'); });
      meta(j.remainingToday, j.dailyLimit);
    } else {
      const msg = j.error === 'daily_limit' ? T('You have used today\u2019s Draft AI answers. They renew at midnight UTC.', 'خلصت إجابات Draft AI بتاعة النهاردة. بتتجدد نص الليل UTC.')
        : j.error === 'unverified' ? T('Confirm your email first, then Draft AI opens.', 'أكّد بريدك الأول، وبعدين Draft AI هيفتح.')
        : j.error === 'ai_not_configured' ? T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.')
        : j.error === 'image_invalid' ? T('Use a PNG, JPG or WebP picture under about 1 MB.', 'استخدم صورة PNG أو JPG أو WebP أقل من حوالي 1 ميجا.')
        : j.error === 'locked' ? T('Slow down a little and try again in a minute.', 'استنى دقيقة وجرّب تاني.')
        : T('Every free model is busy right now. Try again in a few minutes — today\u2019s limit was not used.', 'كل النماذج المجانية مشغولة دلوقتي. جرّب بعد كام دقيقة — حد النهاردة ما اتخصمش.');
      card(headHtml(byId(model), T('No answer', 'مفيش رد')), promptHtml(typed, image) + '<div class="ai-wait">' + esc(msg) + '</div>',
        '<div class="ai-ra"><button type="button" class="eds-pill line sm" data-ai-again>' + T('Try again', 'جرّب تاني') + '</button></div>');
      if (j.remainingToday != null) meta(j.remainingToday, j.dailyLimit);
      if (j.error === 'ai_not_configured') { configured = false; meta(null, null); }
    }
  } catch {
    card(headHtml(byId(model), T('No answer', 'مفيش رد')), promptHtml(typed, image) + '<div class="ai-wait">' + T('The connection dropped. Try again.', 'الاتصال وقع. جرّب تاني.') + '</div>',
      '<div class="ai-ra"><button type="button" class="eds-pill line sm" data-ai-again>' + T('Try again', 'جرّب تاني') + '</button></div>');
  } finally {
    if (configured !== false) sendEl.disabled = false;
    const again = $('[data-ai-again]', resultEl); if (again) again.addEventListener('click', () => { promptEl.value = last.typed; send(); });
    const nw = $('[data-ai-new]', resultEl); if (nw) nw.addEventListener('click', () => { promptEl.value = ''; setImage(''); grow(); promptEl.focus(); promptEl.scrollIntoView({ block: 'center' }); });
    const x = $('[data-ai-x]', resultEl); if (x) x.addEventListener('click', () => { resultEl.hidden = true; });
  }
}
sendEl.addEventListener('click', send);
promptEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
})();
