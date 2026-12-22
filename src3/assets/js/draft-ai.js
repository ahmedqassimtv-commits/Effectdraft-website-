// EffectDraft Draft AI — the prompt box on Home. The browser only talks to /api/ai/* on our own domain;
// the OpenRouter key stays a Worker secret. Models and today's remaining answers come from GET /api/ai/models.
// The box: a picture at the start (read by the models that see images), the prompt, then what to make,
// the model (grouped, with a tick on the one in use), length, more (language, starters) and Generate.
// The answer is written in a card under the hero as it arrives, with Stop; "Continue in Draft AI" takes the
// conversation to the Draft AI app. Sending, formatting and error texts are shared with the app (ai-core.js).
(() => {
'use strict';
const box = document.querySelector('[data-ai]');
if (!box) return;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { T, AR, esc, send: ask, about, errorText, format, copy, readPicture, wantsSend } = window.EDAI;
const promptEl = $('[data-ai-prompt]', box), sendEl = $('[data-ai-send]', box);
const metaEl = $('[data-ai-meta]'), resultEl = $('[data-ai-result]');
const modelsEl = $('[data-ai-models]', box), mLabel = $('[data-ai-mlabel]', box), mDot = $('[data-ai-mdot]', box);
const imgIn = $('[data-ai-image]', box), thumb = $('[data-ai-thumb]', box);
let model = 'auto', models = [], configured = null, image = '', small = '', len = 'auto', lang = 'auto', running = null;

// grow the prompt with its text
const grow = () => { promptEl.style.height = 'auto'; promptEl.style.height = Math.min(200, promptEl.scrollHeight) + 'px'; };
promptEl.addEventListener('input', grow);

function meta(remaining, limit) {
  if (configured === false) {
    metaEl.textContent = T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.');
    sendEl.disabled = true; return;
  }
  metaEl.textContent = remaining == null
    ? T('Free models · if one is busy, Draft AI switches to another.', 'نماذج مجانية · لو واحد مشغول، Draft AI بيبدّل لغيره.')
    : T(remaining + ' of ' + limit + ' free answers left today · renews at midnight UTC', 'باقي ' + remaining + ' من ' + limit + ' إجابة مجانية النهاردة · بتتجدد نص الليل UTC');
}
const byId = id => models.find(m => m.id === id) || { id, label: id, color: '#74AAFF' };
function drawModels() {
  const opt = m => '<button type="button" class="ai-opt' + (m.id === model ? ' on' : '') + '" data-model="' + esc(m.id) + '" role="menuitemradio" aria-checked="' + (m.id === model) + '"' +
    (image && !m.vision ? ' disabled' : '') + '>' +
    '<span class="ai-ck">✓</span><span class="ai-mi" style="background:' + esc(m.color || '#74AAFF') + '"></span>' +
    '<span class="ai-ot"><span>' + esc(m.label) + (m.vision && m.id !== 'auto' ? '<span class="ai-tag">' + T('Reads pictures', 'بيقرا الصور') + '</span>' : '') + '</span><small>' + esc(AR ? m.noteAr : m.note) + '</small></span></button>';
  const auto = models.filter(m => m.id === 'auto'), rest = models.filter(m => m.id !== 'auto');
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
about().then(j => { configured = !!j.configured; models = j.models || []; pick(j.default || 'auto'); meta(j.remainingToday, j.dailyLimit); if (j.sharedOut) metaEl.textContent = errorText('ai_shared_limit').replace(/ (This was not counted|دي ما اتحسبتش)\.$/, ''); })
  .catch(e => { metaEl.textContent = e.code === 'unverified' ? errorText('unverified') : T('The list of models did not load. You can still send a message.', 'قايمة النماذج ما حملتش. تقدر تبعت رسالة عادي.'); });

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
  image = src || ''; if (!image) small = '';
  $('[data-ai-upempty]', box).hidden = !!image; $('[data-ai-upfull]', box).hidden = !image;
  if (image) { thumb.src = image; const m = byId(model); if (!m.vision) pick('auto'); }
  drawModels();
}
imgIn.addEventListener('change', async () => {
  const f = imgIn.files[0]; imgIn.value = ''; if (!f) return;
  try { const p = await readPicture(f); small = (await readPicture(f, 640)).image; setImage(p.image); } catch { metaEl.textContent = errorText('image_invalid'); }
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

function card(head, body, actions) {
  resultEl.hidden = false;
  resultEl.innerHTML = head + body + (actions || '');
}
const headHtml = (m, sub) => '<div class="ai-rh"><span class="ai-mi" style="background:' + esc(m.color || '#74AAFF') + '"></span>' +
  '<span class="ai-rt"><b>Draft AI · ' + esc(m.label) + '</b><span>' + esc(sub) + '</span></span>' +
  '<button type="button" class="hd-ib sm" data-ai-x aria-label="' + T('Close', 'اقفل') + '">✕</button></div>';
const promptHtml = (p, img) => '<div class="ai-rq">' + (img ? '<img alt="" src="' + img + '">' : '') + '<span>' + esc(p) + '</span></div>';

// the send button is Stop while an answer is being written
const label = sendEl.querySelector('span:last-child'), idle = label.textContent;
const busy = on => { label.textContent = on ? T('Stop', 'وقّف') : idle; sendEl.classList.toggle('stop', on); };
const WAITING = { sent: T('Picking the quickest model…', 'بيختار أسرع نموذج…'), search: T('Searching the web…', 'بيدوّر على الويب…'), thinking: T('Thinking…', 'بيفكر…'), switch: T('Busy. Trying other models…', 'مشغول. بيجرّب نماذج تانية…') };
const toHash = o => { let s = ''; new TextEncoder().encode(JSON.stringify(o)).forEach(x => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
async function send(again) {
  const typed = again ? again.typed : promptEl.value.trim(), pic = again ? again.pic : image, tiny = again ? again.tiny : small;
  if (running || configured === false) return;
  if (!typed && !pic) { promptEl.focus(); return; }
  running = new AbortController(); busy(true);
  card(headHtml(byId(model), WAITING.sent), promptHtml(typed, pic) + '<div class="ai-body"><span data-draft="sent" aria-hidden="true"></span></div>');
  resultEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  const sub = () => $('.ai-rt span', resultEl), body = $('.ai-body', resultEl);
  let frame = 0, latest = '', actions = '', sources = [];
  try {
    const r = await ask({ messages: [{ role: 'user', content: typed, ...(pic ? { image: pic } : {}) }], model, length: len, language: lang }, {
      state: s => { sub().textContent = WAITING[s] || ''; const c = $('[data-draft]', body); if (c) c.dataset.draft = s; },
      sources: list => { sources = list; },
      start: h => { const m = byId(h.model); $('.ai-rh', resultEl).outerHTML = headHtml({ ...m, label: h.label || m.label }, h.fellBack ? T('Your pick was busy, so this model answers.', 'اختيارك كان مشغول، فالنموذج ده بيرد.') : T('Writing…', 'بيكتب…')); },
      text: all => { latest = all; frame ||= setTimeout(() => { frame = 0; const end = body.scrollHeight - body.scrollTop - body.clientHeight < 40; body.innerHTML = format(latest); if (end) body.scrollTop = body.scrollHeight; }, 60); },
    }, running.signal);
    clearTimeout(frame); body.innerHTML = format(r.text);
    if (sources.length) body.insertAdjacentHTML('beforeend', '<p class="ai-src">' + T('From: ', 'من: ') + sources.filter(s => /^https?:/i.test(s.url)).map(s => '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer nofollow" title="' + esc(s.title) + '">' + esc(s.site) + '</a>').join(T(', ', '، ')) + '</p>');
    sub().textContent = r.stopped ? T('You stopped it here.', 'إنت وقّفتها هنا.') : r.cut ? T('The answer stopped before its end. Continue it in Draft AI.', 'الإجابة وقفت قبل ما تخلص. كمّلها في Draft AI.') : T('Done', 'خلصت');
    if (r.usage && r.usage.remainingToday !== undefined) meta(r.usage.remainingToday, r.usage.dailyLimit);
    const go = box.dataset.app + '#chat=' + toHash({ prompt: typed, text: r.text, model: r.head.model, cut: r.cut, image: tiny || undefined });
    actions = '<a class="eds-pill sm" data-ai-go>' + T('Continue in Draft AI', 'كمّل في Draft AI') + '</a>' +
      '<button type="button" class="eds-pill line sm" data-ai-copy>' + T('Copy', 'انسخ') + '</button>' +
      '<button type="button" class="eds-pill line sm" data-ai-again>' + T('Try again', 'جرّب تاني') + '</button>' +
      '<button type="button" class="eds-pill line sm" data-ai-new>' + T('New prompt', 'وصف جديد') + '</button>';
    resultEl.insertAdjacentHTML('beforeend', '<div class="ai-ra">' + actions + '</div>');
    $('[data-ai-go]', resultEl).href = go;
    $('[data-ai-copy]', resultEl).addEventListener('click', e => copy(r.text, e.currentTarget));
  } catch (e) {
    clearTimeout(frame); const i = e.info || {};
    sub().textContent = T('No answer', 'مفيش إجابة'); body.innerHTML = '<p>' + esc(errorText(e.code || 'network', i)) + '</p>';
    if (i.remainingToday !== undefined) meta(i.remainingToday, i.dailyLimit);
    if (e.code === 'ai_not_configured') { configured = false; meta(null, null); }
    const root = box.closest('[data-signin]');
    resultEl.insertAdjacentHTML('beforeend', '<div class="ai-ra">' + (e.code === 'signin' && root ? '<a class="eds-pill sm" href="' + esc(root.dataset.signin) + '?next=' + encodeURIComponent(location.pathname) + '">' + T('Sign in', 'سجّل دخول') + '</a>' : '') +
      '<button type="button" class="eds-pill line sm" data-ai-again>' + T('Send again', 'ابعت تاني') + '</button></div>');
  } finally {
    running = null; busy(false);
    const on = (s, fn) => { const el = $(s, resultEl); if (el) el.addEventListener('click', fn); };
    on('[data-ai-again]', () => send({ typed, pic, tiny }));
    on('[data-ai-new]', () => { promptEl.value = ''; setImage(''); grow(); promptEl.focus(); promptEl.scrollIntoView({ block: 'center' }); });
    on('[data-ai-x]', () => { resultEl.hidden = true; });
  }
}
sendEl.addEventListener('click', () => running ? running.abort() : send());
promptEl.addEventListener('keydown', e => { if (wantsSend(e)) { e.preventDefault(); send(); } });
promptEl.addEventListener('paste', e => { const f = [...e.clipboardData.files].find(x => x.type.startsWith('image/')); if (f) { e.preventDefault(); const dt = new DataTransfer(); dt.items.add(f); imgIn.files = dt.files; imgIn.dispatchEvent(new Event('change')); } });
})();
