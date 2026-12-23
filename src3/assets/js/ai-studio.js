// Draft AI (ai.effectdraft.com): a conversation with the free models. The thread is in the middle with the newest
// message at the foot, the message box under it, the model and the style of the answer on the side, and History and
// Collections as their own pages. What people complain about in such apps, and what is done here:
//  - messages that vanish when something fails: a message is saved before it is sent, and every failure keeps it;
//  - waiting in front of nothing: the answer is written as it arrives, and Stop is always there;
//  - the page jumping while reading: it follows the answer only while you are at the end;
//  - an app that forgets: the model gets the whole conversation, and every conversation can be opened and continued.
// Conversations live on this browser (IndexedDB); nothing is kept on our servers.
(() => {
'use strict';
const root = document.querySelector('[data-studio]'); if (!root) return;
const { T, AR, esc, send, about, errorText, format, copy, isPicture, readPicture, readFile, compose, grow, wantsSend } = window.EDAI;
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const icon = name => $(`template[data-icon="${name}"]`).innerHTML;
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is off: the choice lasts until the page closes */ } };

// ---------- conversations on this browser ----------
// A conversation: { id, title, at, updated, turns: [{ id, prompt, thumb, hasImage, files: [{ name, text, cut }], slots: [{ v, list: [answer] }], pick }] }
// An answer: { id, model, label, text, at, state: 'write' | 'done' | 'error', error, info, cut, stopped, fellBack, star, cols }
// Full-size pictures are kept apart, by turn, and read only when a message is sent.
const db = (() => {
  let open = null; const memory = { chats: new Map(), pics: new Map() };
  const get = () => open ??= new Promise((yes, no) => { const r = indexedDB.open('ed-ai', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('chats', { keyPath: 'id' }); r.result.createObjectStore('pics'); };
    r.onsuccess = () => yes(r.result); r.onerror = r.onblocked = () => no(r.error); });
  const run = async (store, mode, fn, other) => { let d; try { d = await get(); } catch { return other(memory[store]); }
    return new Promise((yes, no) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => yes(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
  return {
    all: () => run('chats', 'readonly', s => s.getAll(), m => [...m.values()]),
    save: c => run('chats', 'readwrite', s => s.put(structuredClone(c)), m => m.set(c.id, c)),
    drop: id => run('chats', 'readwrite', s => s.delete(id), m => m.delete(id)),
    pic: id => run('pics', 'readonly', s => s.get(id), m => m.get(id)),
    savePic: (id, v) => run('pics', 'readwrite', s => s.put(v, id), m => m.set(id, v)),
    dropPic: id => run('pics', 'readwrite', s => s.delete(id), m => m.delete(id)),
  };
})();
let chats = [], cols = load('ed-ai-cols', []), chat = null;
const saveChat = c => { c.updated = Date.now(); if (!chats.includes(c)) chats.unshift(c); chats.sort((a, b) => b.updated - a.updated);
  return db.save(c).catch(() => toast(T('This browser could not save the conversation. Free some space.', 'المتصفح ما قدرش يحفظ المحادثة. فضّي مساحة.'))); };
const shown = slot => slot.list[slot.v];
const answersOf = c => c.turns.flatMap(t => t.slots.flatMap(s => s.list));
const allAnswers = () => chats.flatMap(c => c.turns.flatMap(t => t.slots.flatMap(s => s.list.map(a => ({ a, t, c })))));
const find = id => allAnswers().concat(chat && !chats.includes(chat) ? answersOf(chat).map(a => ({ a, c: chat, t: chat.turns.find(t => t.slots.some(s => s.list.includes(a))) })) : []).find(x => x.a.id === id);
const newChat = () => ({ id: uid(), title: '', at: Date.now(), updated: Date.now(), turns: [] });
/** Answers kept by the first version of this page, one question each, become conversations. */
async function moveOld() {
  const old = load('ed-ai-hist', []); if (!Array.isArray(old) || !old.length) return;
  for (const e of old) {
    const c = { id: uid(), title: String(e.prompt || '').slice(0, 80), at: e.at, updated: e.at, turns: [{ id: uid(), prompt: e.prompt || '', thumb: e.thumb || '', files: [], pick: 0,
      slots: [{ v: 0, list: [{ id: e.id || uid(), model: e.model, text: e.text || '', at: e.at, state: 'done', fellBack: !!e.fellBack, star: !!e.star, cols: e.cols || [] }] }] }] };
    await db.save(c); chats.push(c);
  }
  try { localStorage.removeItem('ed-ai-hist'); } catch { /* it is only tried again next time */ }
}

// ---------- models and the style of the answer ----------
const prefs = { model: 'auto', model2: '', compare: false, length: 'auto', tone: 'plain', language: 'auto', web: 'auto', ...load('ed-ai-prefs', {}) };
let models = [], configured = null, left = null, limits = { message: 60000 }, notice = '';
const AUTO = { id: 'auto', label: 'Auto', color: '#74AAFF', vision: true };
const byId = id => models.find(m => m.id === id) || (id === 'openrouter/free' ? AUTO : { id, label: String(id || '').split('/').pop().replace(/:.*$/, '') || 'Draft AI', color: '#74AAFF' });
const needsEyes = () => !!attached.picture || !!chat?.turns.some(t => t.hasImage);
const setPref = (k, v) => { prefs[k] = v; keep('ed-ai-prefs', prefs); };
function drawModels() {
  const eyes = needsEyes(), row = m => { const off = eyes && !m.vision;
    return `<button type="button" class="st-model${m.id === prefs.model ? ' on' : ''}" data-model="${esc(m.id)}" aria-pressed="${m.id === prefs.model}"${off ? ` disabled title="${T('Does not read pictures', 'مش بيقرا الصور')}"` : ''}>
    ${face(m.id, 28)}<span class="st-mt"><b>${esc(m.label)}</b><small>${esc(AR ? m.noteAr : m.note)}</small></span></button>`; };
  $('[data-models]').innerHTML = models.map(row).join('');
  const two = models.filter(m => m.id !== prefs.model && m.id !== 'auto' && (!eyes || m.vision));
  if (!two.some(m => m.id === prefs.model2)) prefs.model2 = two[0]?.id || '';
  $('[data-model2]').innerHTML = two.map(m => `<option value="${esc(m.id)}" data-c="${esc(m.color)}"${m.id === prefs.model2 ? ' selected' : ''}>${esc(m.label)}</option>`).join('');
  $('[data-vabot]').innerHTML = face(prefs.model, 36);
  $('[data-mname]').textContent = byId(prefs.model).label + (prefs.compare ? ' + ' + byId(prefs.model2).label : '');
  bar();
}
$('[data-models]').addEventListener('click', e => { const b = e.target.closest('[data-model]'); if (!b || b.disabled) return; setPref('model', b.dataset.model); drawModels(); });
$('[data-model2]').addEventListener('change', e => { setPref('model2', e.target.value); drawModels(); });
root.addEventListener('click', e => { const w = e.target.closest('[data-web]'), q = e.target.closest('[data-webb]'); if (!w && !q) return; setPref('web', w ? w.dataset.web : prefs.web === 'on' ? 'auto' : 'on'); drawPrefs(); if (q) toast(prefs.web === 'on' ? T('Every answer looks at the web first.', 'كل إجابة هتدوّر على الويب الأول.') : T('The web is used when a question needs it.', 'الويب هيتستخدم لما السؤال يحتاج.')); });
const drawPrefs = () => { $('[data-compare]').checked = prefs.compare; $('[data-model2wrap]').hidden = !prefs.compare;
  $$('[data-len]').forEach(b => { const on = b.dataset.len === prefs.length; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  $('[data-lang]').value = prefs.language; $$('[data-web]').forEach(b => { const on = b.dataset.web === prefs.web; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  $('[data-webb]').setAttribute('aria-pressed', String(prefs.web === 'on')); $('[data-tone]').value = prefs.tone; };
$('[data-compare]').addEventListener('change', e => { setPref('compare', e.target.checked); drawPrefs(); drawModels(); });
$$('[data-len]').forEach(b => b.addEventListener('click', () => { setPref('length', b.dataset.len); drawPrefs(); }));
$('[data-lang]').addEventListener('change', e => setPref('language', e.target.value));
$('[data-tone]').addEventListener('change', e => setPref('tone', e.target.value));
async function loadModels() {
  try {
    const j = await about();
    configured = !!j.configured; voiceUp = !!j.voice; models = j.models || []; left = j.remainingToday ?? null; if (j.limits) limits = j.limits;
    notice = !configured ? errorText('ai_not_configured') : j.sharedOut ? T('Draft AI’s free answers for everyone are used up today. They renew at midnight UTC.', 'إجابات Draft AI المجانية لكل الناس خلصت النهاردة. بتتجدد نص الليل بتوقيت UTC.')
      : j.account ? T(`Owner: ${j.account.remaining} of ${j.account.limit} free requests left today for all users.`, `المالك: فاضل ${j.account.remaining} من ${j.account.limit} طلب مجاني النهاردة لكل المستخدمين.`) : '';
    if (models.length && !models.some(m => m.id === prefs.model)) prefs.model = j.default || 'auto';
  } catch (e) { notice = e.code === 'unverified' ? errorText('unverified') : T('The list of models did not load. You can still send a message.', 'قايمة النماذج ما حملتش. تقدر تبعت رسالة عادي.'); }
  drawModels();
}

// ---------- the characters ----------
// Each model is a small character made of the EffectDraft mark: its square, its slanted cut (one up for every four along)
// and the colours of our apps. They look at the pointer, blink, hop while they write, and sleep when no answer came.
const BODY = {
  auto: { d: 'M17 15H83V25L56 42H83V53L56 70H83V81H17Z', eyes: [27, 43, 47] },                // the mark itself, with fingers
  gemma: { d: 'M17 15H83V43L50 63H83V81H17Z', eyes: [36, 60, 31] },                             // one cut: a mouth wide open
  ultra: { d: 'M17 9L40 28H60L83 9V81H17Z', eyes: [37, 63, 50] },                             // two cuts at the top: ears
  glm: { d: 'M17 46A15 15 0 0 1 35 28A18 18 0 0 1 67 28A15 15 0 0 1 83 46V81H17Z', eyes: [38, 62, 53] }, // round shoulders
  super: { d: 'M19 31H81V81H19Z', eyes: [38, 62, 53], extra: '<path class="bd-line" d="M50 28V15"/><circle class="bd-tip" cx="50" cy="12" r="6"/>' },
  lightning: { d: 'M36 15H91L66 81H11Z', eyes: [43, 63, 45] },                                  // leaning into a run
  flint: { d: 'M50 11L83 30V63L50 81L17 63V30Z', eyes: [38, 62, 45] },
  other: { d: 'M50 17A31 31 0 1 1 49.900 17Z', eyes: [39, 61, 45] },
};
const KIND = [['gemma', 'gemma'], ['ultra', 'ultra'], ['glm', 'glm'], ['super', 'super'], ['lightning', 'lightning'], ['flint', 'flint'], ['auto', 'auto'], ['openrouter/free', 'auto']];
document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="bdLight" x1=".15" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".42" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0a1030" stop-opacity=".42"/></linearGradient></defs></svg>');
const face = (id, size, state = 'default') => {
  const b = BODY[(KIND.find(k => String(id).includes(k[0])) || [0, 'other'])[1]], [l, r, y] = b.eyes, eye = x => `<g class="bd-eye"><rect x="${x - 5}" y="${y - 7}" width="10" height="14" rx="5"/><circle cx="${x + 1.600}" cy="${y - 2.800}" r="1.900"/></g><path class="bd-shut" d="M${x - 5} ${y}q5 4 10 0"/>`;
  return `<span class="st-face" style="--s:${size}px;--c:${esc(byId(id).color)};--d:${(-Math.random() * 4).toFixed(2)}s" data-state="${state}" aria-hidden="true"><svg viewBox="0 0 100 100"><ellipse class="bd-shade" cx="50" cy="95" rx="25" ry="3.500"/><g class="bd-all"><path class="bd-feet" d="M36 82V91M62 82V91"/>${b.extra || ''}<path class="bd-body" d="${b.d}"/><path class="bd-light" d="${b.d}"/><g class="bd-eyes">${eye(l)}${eye(r)}</g></g></svg></span>`;
};
/** The place an answer will take, while there is none: a mark of ours being drafted (drafting.js), what is happening, and for how long. */
const waiting = a => `<div class="st-wait"><span data-draft="${esc(a.step || 'sent')}" aria-hidden="true"></span><p><b data-doing>${esc(STATE[a.step] || STATE.sent)}</b><small data-since="${a.since ||= Date.now()}">${T('0 seconds', '0 ثانية')}</small></p></div>`;
setInterval(() => $$('[data-since]').forEach(n => { const s = Math.round((Date.now() - n.dataset.since) / 1000); n.textContent = count(s, 'second', ['ثانية', 'ثانيتين', 'ثواني']); }), 1000);
/** Where an answer came from: the [1] in it and the list under it. Only links the server sent. */
const okLink = u => /^https?:\/\//i.test(u || '');
const cited = (html, a) => a.sources?.length ? html.replace(/(<(pre|code)\b[\s\S]*?<\/\2>)|\[(\d{1,2})\](?!\()/g, (all, code, _, n) => { const s = !code && a.sources[n - 1]; return s && okLink(s.url) ? `<a class="st-cite" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer nofollow" title="${esc(s.title)}">${n}</a>` : all; }) : html;
const sourcesHtml = a => a.sources?.length ? `<div class="st-src"><b>${T('From the web', 'من الويب')}</b>${a.sources.map((s, i) => okLink(s.url) ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer nofollow" title="${esc(s.title)}"><i>${i + 1}</i><span dir="auto">${esc(s.title)}</span><small dir="ltr">${esc(s.site)}</small></a>` : '').join('')}</div>` : '';
if (matchMedia('(hover: hover) and (pointer: fine)').matches && !window.EDPrefs?.less() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let at = null; // the eyes follow the pointer
  addEventListener('pointermove', e => { const go = !at; at = e; if (go) requestAnimationFrame(() => { const { clientX: x, clientY: y } = at; at = null;
    $$('.st-face').forEach(f => { const q = f.getBoundingClientRect(); if (!q.width || q.bottom < 0 || q.top > innerHeight) return; const dx = x - q.left - q.width / 2, dy = y - q.top - q.height / 2, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 140); f.style.setProperty('--ex', (dx / d * 5 * k).toFixed(2) + 'px'); f.style.setProperty('--ey', (dy / d * 4 * k).toFixed(2) + 'px'); }); }); }, { passive: true });
}
let fx = null;
// The living sky on a phone: the same five lights and paths, painted on a picture of 72 by 128 and stretched. Five layers
// bigger than the screen are light work for a computer and more memory than a phone should give to a background.
if (matchMedia('(hover: none), (max-width: 760px)').matches) (() => {
  const sky = $('.st-sky'); if (!sky) return; const c = document.createElement('canvas'), W = c.width = 72, H = c.height = 128, g = c.getContext('2d'); sky.replaceChildren(c);
  const L = [['47,91,255', .88, 22, 46, 37, [.1, .98], [.55, .82]], ['139,61,255', .84, 26, 42, 35, [.95, .85], [.45, 1]], ['255,79,160', .72, 18, 31, 24, [.2, 1.02], [.8, .9]], ['22,184,216', .66, 30, 32, 25, [.8, .95], [.2, 1.02]], ['90,61,255', .55, 34, 33, 25, [.95, .02], [.4, .12]]];
  const stay = matchMedia('(prefers-reduced-motion: reduce)').matches || window.EDPrefs?.less(); let last = 0;
  const paint = t => { g.clearRect(0, 0, W, H); for (const [rgb, a, s, rx, ry, p, q] of L) { const k = .5 - .5 * Math.cos(t / 1000 / s * Math.PI * 2), x = (p[0] + (q[0] - p[0]) * k) * W, y = (p[1] + (q[1] - p[1]) * k) * H; g.save(); g.translate(x, y); g.scale(rx, ry); const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); g.restore(); } };
  const loop = t => { if (t - last > 48) { last = t; paint(t); } requestAnimationFrame(loop); }; paint(0); if (!stay) requestAnimationFrame(loop);
})();

// ---------- the message box ----------
const promptEl = $('[data-prompt]'), goEl = $('[data-gen]'), scroller = $('[data-view=generate]'), feed = $('[data-feed]');
let attached = { picture: null, files: [] }, reading = 0;
const runs = new Map(); // conversation id → AbortController while its answer is being written
const DRAFT = 'ed-ai-draft', Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
let glow = null, ear = null, voiceUp = false;
function bar() {
  const busy = !!chat && runs.has(chat.id), n = prefs.compare && prefs.model2 ? 2 : 1, size = compose(promptEl.value, attached.files).length;
  if (goEl.dataset.is !== String(busy)) { goEl.dataset.is = busy; goEl.innerHTML = icon(busy ? 'stop' : 'send') + `<span>${busy ? T('Stop', 'وقّف') : T('Send', 'ابعت')}</span>`; }
  goEl.classList.toggle('stop', busy);
  phase();
  const empty = !promptEl.value.trim() && !attached.picture && !attached.files.length, over = size > limits.message, out = left != null && left < n;
  goEl.disabled = !busy && (empty || over || out || reading > 0 || configured === false);
  const note = $('[data-cost]');
  note.classList.toggle('bad', over || out);
  note.textContent = over ? T(`${size.toLocaleString('en')} of ${limits.message.toLocaleString('en')} characters. Shorten the message or remove a file.`, `${size.toLocaleString('en')} من ${limits.message.toLocaleString('en')} حرف. قصّر الرسالة أو شيل ملف.`)
    : out ? (left ? T('Comparing needs 2 answers and you have 1 left today.', 'المقارنة محتاجة إجابتين، وفاضلالك واحدة النهاردة.') : errorText('daily_limit'))
    : [left == null ? '' : (n => T(`${n} left today. A failed answer is not counted.`, `فاضلالك ${n} النهاردة. الإجابة اللي بتفشل ما بتتحسبش.`))(count(left, 'free answer', ['إجابة', 'إجابتين', 'إجابات'])), notice].filter(Boolean).join(' ')
      || T('Draft AI can be wrong. Check what matters.', 'Draft AI ممكن يغلط. راجع المهم.');
}
// the card says what is happening: tap to speak, listening, one moment, writing
const caption = $('[data-caption]'); let captionNext = '', captionWait = 0;
function swapCaption(v) {
  if (v === (captionNext || caption.textContent)) return;
  captionNext = v; clearTimeout(captionWait); caption.classList.remove('is-enter-start'); caption.classList.add('is-exit');
  captionWait = setTimeout(() => { caption.textContent = v; captionNext = ''; caption.classList.remove('is-exit'); caption.classList.add('is-enter-start'); void caption.offsetHeight; caption.classList.remove('is-enter-start'); }, 150);
}
function phase() {
  const busy = !!chat && runs.has(chat.id), first = busy && !answersOf(chat).some(a => a.state === 'write' && (a.text || a.step === 'writing')), box = $('.st-pb');
  const reads = !!ear?.over; glow?.set({ writing: busy && !first, thinking: first || reads }); glow?.el.classList.toggle('busy', busy); root.dataset.phase = box.dataset.phase = reads ? 'thinking' : ear ? 'listening' : first ? 'thinking' : busy ? 'writing' : 'idle';
  swapCaption(reads ? T('Writing what you said…', 'بكتب اللي قلته…') : ear ? T('Listening…', 'بسمعك…') : first ? T('One moment', 'لحظة واحدة') : busy ? T('Writing…', 'بكتب…') : Speech || canRecord() ? T('Tap to speak', 'دوس واتكلم') : T('Type your message', 'اكتب رسالتك'));
}
function drawAttached() {
  const p = attached.picture, box = $('[data-att]');
  box.innerHTML = (p ? `<span class="st-chip pic"><img src="${p.thumb}" alt="${T('Your picture', 'صورتك')}"><button type="button" class="st-chipx" data-unpic aria-label="${T('Remove the picture', 'شيل الصورة')}">${icon('close')}</button></span>` : '')
    + attached.files.map((f, i) => `<span class="st-chip"><span class="st-chipi">${icon('note')}</span><span class="st-chipt"><b dir="auto">${esc(f.name)}</b><small>${f.cut ? T('The first part only: it is long', 'أول جزء بس: الملف طويل') : T(`${f.text.length.toLocaleString('en')} characters`, `${f.text.length.toLocaleString('en')} حرف`)}</small></span><button type="button" class="st-chipx" data-unfile="${i}" aria-label="${T('Remove', 'شيل')} ${esc(f.name)}">${icon('close')}</button></span>`).join('')
    + (reading ? `<span class="st-chip"><span class="ai-spin"></span><span class="st-chipt"><b>${T('Reading…', 'بيقرا…')}</b></span></span>` : '');
  box.hidden = !box.innerHTML; drawModels();
}
$('[data-att]').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if ('unpic' in b.dataset) attached.picture = null; else attached.files.splice(+b.dataset.unfile, 1); drawAttached(); promptEl.focus(); });
async function attach(files) {
  for (const f of files) {
    if (attached.files.length >= 5 && !isPicture(f)) { toast(T('Up to 5 files in one message.', 'لحد 5 ملفات في الرسالة الواحدة.')); break; }
    reading++; drawAttached();
    try { if (isPicture(f)) { if (attached.picture) toast(T('One picture in a message: the new one took its place.', 'صورة واحدة في الرسالة: الجديدة أخدت مكانها.')); attached.picture = await readPicture(f); } else attached.files.push(await readFile(f)); }
    catch (e) { toast(e.code ? errorText(e.code) : e.message); }
    reading--; drawAttached();
  }
}
promptEl.addEventListener('input', () => { grow(promptEl); bar(); try { sessionStorage.setItem(DRAFT, promptEl.value); } catch { /* the draft is a convenience */ } });
promptEl.addEventListener('keydown', e => { if (wantsSend(e)) { e.preventDefault(); if (!goEl.disabled && !goEl.classList.contains('stop')) submit(); } });
promptEl.addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); attach(f); } });
goEl.addEventListener('click', () => { if (chat && runs.has(chat.id)) runs.get(chat.id).abort(); else submit(); });
const setPrompt = v => { promptEl.value = v; promptEl.dispatchEvent(new Event('input')); };
$$('[data-start]').forEach(b => b.addEventListener('click', () => { setPrompt(b.dataset.start); promptEl.focus(); promptEl.setSelectionRange(promptEl.value.length, promptEl.value.length); }));

// the + button: from this device or from EffectDraft Files; files can also be dropped or pasted
const addBtn = $('[data-add]'), addMenu = $('[data-addmenu]'), pickBox = $('[data-cloudpick]'), fileIn = $('[data-file]');
const menu = open => { addMenu.hidden = !open; addBtn.setAttribute('aria-expanded', String(open)); if (!open) pickBox.hidden = true; };
addBtn.addEventListener('click', e => { e.stopPropagation(); menu(addMenu.hidden); });
addMenu.addEventListener('click', e => e.stopPropagation());
document.addEventListener('click', () => menu(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !addMenu.hidden) { menu(false); addBtn.focus(); } });
$('[data-ref=device]').addEventListener('click', () => { fileIn.click(); menu(false); });
fileIn.addEventListener('change', () => { const f = [...fileIn.files]; fileIn.value = ''; attach(f); });
$('[data-ref=cloud]').addEventListener('click', async () => {
  pickBox.hidden = false; pickBox.innerHTML = `<p>${T('Loading your files…', 'بيحمّل ملفاتك…')}</p>`;
  const C = window.EDCloud, data = C ? await C.list().catch(() => ({ unavailable: true })) : { unavailable: true };
  const files = (data.files || []).filter(f => /\.(png|jpe?g|webp|pdf|txt|md|csv|json)$/i.test(f.name)).slice(0, 40), url = f => esc(f.downloadUrl || C.downloadUrl(f.id));
  pickBox.innerHTML = data.unavailable ? `<p>${T('Your files did not load. Try again.', 'ملفاتك ما حملتش. جرّب تاني.')}</p>`
    : files.length ? files.map(f => `<button type="button" data-cf="${url(f)}" data-name="${esc(f.name)}" title="${esc(f.name)}">${/\.(png|jpe?g|webp)$/i.test(f.name) ? `<img src="${url(f)}" alt="${esc(f.name)}">` : `<span class="st-pickf">${icon('note')}<small dir="auto">${esc(f.name)}</small></span>`}</button>`).join('')
    : `<p>${T('No pictures, PDFs or text files there yet.', 'لسه مفيش صور أو PDF أو نصوص هناك.')}</p>`;
});
pickBox.addEventListener('click', async e => { const b = e.target.closest('[data-cf]'); if (!b) return; menu(false);
  try { const r = await fetch(b.dataset.cf, { credentials: 'same-origin' }); if (!r.ok) throw 0; const bl = await r.blob(); await attach([new File([bl], b.dataset.name, { type: bl.type })]); }
  catch { toast(T('That file could not be opened.', 'الملف ده ما اتفتحش.')); } });
const main = $('.st-main'); let over = 0;
const hasFiles = e => [...(e.dataTransfer?.types || [])].includes('Files');
main.addEventListener('dragenter', e => { if (hasFiles(e)) { over++; main.classList.add('drop'); } });
main.addEventListener('dragleave', e => { if (hasFiles(e) && --over <= 0) { over = 0; main.classList.remove('drop'); } });
main.addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
main.addEventListener('drop', e => { if (!hasFiles(e)) return; e.preventDefault(); over = 0; main.classList.remove('drop'); showView('generate'); attach([...e.dataTransfer.files]); });

// speaking instead of typing: the browser writes what is said, and the glow follows the voice
const micEl = $('[data-mic]');
const quiet = matchMedia('(pointer: coarse)').matches; // phones give the microphone to one of them only
let voice = 0;
const hear = (on, wait = false) => { micEl.classList.toggle('on', on); micEl.setAttribute('aria-pressed', String(on)); micEl.setAttribute('aria-label', on ? T('Stop listening', 'وقّف الاستماع') : T('Speak your message', 'اتكلم بدل ما تكتب')); glow?.set({ listening: on }); if (!wait) { heard.hidden = !on; heard.textContent = ''; promptEl.classList.toggle('off', on); } micEl.disabled = wait; phase(); };
// what is said, word by word as it is heard; the words are in the message box too
const heard = $('[data-heard]');
const hearWords = said => { const w = said.split(/\s+/).filter(Boolean), now = [...heard.children]; now.slice(w.length).forEach(x => x.remove());
  w.forEach((x, i) => { if (now[i]) { if (now[i].textContent !== x + ' ') now[i].textContent = x + ' '; return; } const s = document.createElement('span'); s.className = 't-stream-w'; s.textContent = x + ' '; heard.append(s); void s.offsetHeight; s.classList.add('is-in'); }); heard.scrollTop = heard.scrollHeight; };
// Nobody picks a language. The recording says which one it is (src/voice.js), the browser's own service writes the words as they
// are said once it knows the language, and what the browser cannot write comes back from the server.
const TAG = { ar: 'ar-EG', en: 'en-US', fr: 'fr-FR', de: 'de-DE', es: 'es-ES', it: 'it-IT', pt: 'pt-BR', tr: 'tr-TR', ru: 'ru-RU', ja: 'ja-JP', ko: 'ko-KR', zh: 'zh-CN', hi: 'hi-IN', ur: 'ur-PK', fa: 'fa-IR', id: 'id-ID', nl: 'nl-NL', pl: 'pl-PL', uk: 'uk-UA' };
const near = () => [...new Set([load('ed-ai-ear', ''), arabicHere() ? 'ar' : '', ...(navigator.languages || []).map(l => l.slice(0, 2).toLowerCase()), 'ar', 'en'].filter(l => TAG[l]))].slice(0, 6);
const arabicHere = () => AR || prefs.language === 'ar' || (navigator.languages || []).some(l => /^ar/i.test(l)) || /[\u0600-\u06FF]/.test(promptEl.value || chat?.turns.at(-1)?.prompt || '');
const canRecord = () => voiceUp && !!window.MediaRecorder && !!navigator.mediaDevices?.getUserMedia;
const NO_VOICE = T('This browser cannot turn speech into text. Chrome, Edge and Safari can.', 'المتصفح ده ما بيحوّلش الكلام لنص. Chrome وEdge وSafari بيقدروا.');
const MIC_NO = { NotAllowedError: T('The microphone is not allowed. Allow it for this site in your browser, then try again.', 'الميكروفون مش مسموح. اسمح بيه للموقع ده من المتصفح وجرّب تاني.'), NotFoundError: T('No microphone was found on this device.', 'مفيش ميكروفون على الجهاز ده.') };
const micNo = e => MIC_NO[e?.name] || T('The microphone did not start. Close other programs that use it and try again.', 'الميكروفون ما اشتغلش. اقفل أي برنامج تاني بيستخدمه وجرّب تاني.');
const b64of = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = no; r.readAsDataURL(blob); });
const heardIn = async (blob, more) => { const r = await fetch('/api/ai/voice', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: await b64of(blob), near: near(), ...more }), signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error('voice ' + r.status); return r.json(); };
const joined = (...x) => x.map(v => v.trim()).filter(Boolean).join(' ');

async function listen() {
  const me = ear = { before: promptEl.value, lang: near()[0], sure: '', words: '', chunks: [], asked: false, over: false, spoke: 0, live: null };
  const write = v => { const all = joined(me.before, v); setPrompt(all); hearWords(all); };
  // the browser writes while the person speaks; in another language it starts again
  const live = () => { if (!Speech) return; const it = me.live = new Speech(); let final = ''; it.lang = TAG[me.lang] || me.lang; it.interimResults = true; it.continuous = true;
    it.onresult = e => { if (me.live !== it) return; let now = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) final += t + ' '; else now += t; } me.words = (final + now).replace(/\s+/g, ' ').trim(); me.spoke = performance.now(); voice = 1; write(me.words); };
    it.onerror = e => { me.failed = e.error; if (e.error === 'not-allowed' && !me.rec) { toast(MIC_NO.NotAllowedError); me.told = true; } };
    it.onend = () => { if (me.live !== it) return; me.live = null; if (!me.over && !me.rec) finish(); };
    try { it.start(); } catch { me.live = null; } };
  const quit = () => { const it = me.live; me.live = null; try { it?.abort(); } catch { /* it had ended */ } };
  const let_go = () => { clearInterval(me.watch); clearTimeout(me.limit); me.stream?.getTracks().forEach(t => t.stop()); me.ctx?.close().catch(() => {}); };
  const finish = me.finish = async () => { if (me.over) return; me.over = true; hear(false, true); const it = me.live;
    if (me.rec && me.rec.state !== 'inactive') await new Promise(ok => { me.rec.onstop = ok; me.rec.stop(); });
    try { it?.stop(); } catch { /* it had ended */ } let_go(); if (it) await new Promise(ok => { const t = setTimeout(ok, 700), was = it.onend; it.onend = () => { was(); clearTimeout(t); ok(); }; }); quit();
    const blob = me.chunks.length ? new Blob(me.chunks, { type: me.rec.mimeType }) : null; let text = me.words;
    if (blob && blob.size > 1200 && (me.heard || me.words) && !(me.sure && me.sure === me.lang && me.words && !me.changed)) {
      try { const r = await heardIn(blob, { language: me.sure, wrote: me.words && !me.changed ? me.lang : '' }); if (r.language && TAG[r.language]) keep('ed-ai-ear', r.language); if (r.text) text = r.text; } catch { /* the browser's own words stay */ } }
    if (ear !== me) return; ear = null; write(text); hear(false); promptEl.focus(); if (!text && !me.told) toast(T('Nothing was heard. Speak closer to the microphone and try again.', 'ما سمعتش حاجة. قرّب من الميكروفون وجرّب تاني.')); };
  if (!canRecord()) { live(); hear(true); return; }
  try { me.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { ear = null; hear(false); toast(micNo(e)); return; }
  if (ear !== me) { let_go(); return; }
  const kind = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(k => MediaRecorder.isTypeSupported(k));
  me.rec = new MediaRecorder(me.stream, { ...(kind ? { mimeType: kind } : {}), audioBitsPerSecond: 32000 }); me.rec.ondataavailable = e => { if (e.data.size) me.chunks.push(e.data); }; me.rec.start(500);
  if (!quiet) live(); hear(true);
  // how loud it is: the glow follows it, three seconds of speech are enough to know the language, and a long silence ends it
  me.ctx = new AudioContext(); const an = me.ctx.createAnalyser(), buf = new Float32Array(an.fftSize = 1024); me.ctx.createMediaStreamSource(me.stream).connect(an); let floor = .012;
  me.watch = setInterval(() => { an.getFloatTimeDomainData(buf); const v = Math.sqrt(buf.reduce((a, x) => a + x * x, 0) / buf.length), now = performance.now(); if (v < floor * 2) floor = Math.max(.004, floor * .97 + v * .03);
    if (v > Math.max(.014, floor * 2.4)) { me.heard = (me.heard || 0) + 1; me.spoke = now; voice = Math.min(1, .35 + v * 7); }
    if (!me.asked && me.heard > 20) { me.asked = true; probe(); }
    if (me.spoke && now - me.spoke > 2800) finish(); }, 100);
  me.limit = setTimeout(finish, 120000);
  const probe = async () => { try { const r = await heardIn(new Blob(me.chunks, { type: me.rec.mimeType }), { probe: true }); if (me.over || !r.language) return; me.sure = r.language; if (TAG[r.language]) keep('ed-ai-ear', r.language);
    if (r.language !== me.lang) { me.lang = r.language; me.changed = true; quit(); me.words = ''; write(''); if (!quiet) live(); } } catch { /* it is asked again at the end */ } };
}
micEl.addEventListener('click', () => {
  if (ear) { ear.finish?.(); return; }
  if (!Speech && !canRecord()) { toast(NO_VOICE); return; }
  listen();
  if (!load('ed-ai-mic2', 0)) { keep('ed-ai-mic2', 1); toast(T('Speak in any language. The sound is turned into text by Cloudflare and your browser, and is not kept.', 'اتكلم بأي لغة. الصوت بيتحوّل لنص عن طريق Cloudflare والمتصفح، وما بيتحفظش.')); }
});
const level = () => { voice *= .97; const t = Date.now(); return Math.max(.08, voice * (.55 + Math.sin(t / 150) * .22 + Math.sin(t / 61) * .12)); };

// ---------- drawing the thread ----------
/** English and Arabic counting: n messages, رسالتين, 3 رسايل. */
const count = (n, en, ar) => AR ? (n === 1 ? ar[0] + ' واحدة' : n === 2 ? ar[1] : n + ' ' + (n % 100 >= 3 && n % 100 <= 10 ? ar[2] : ar[0])) : `${n} ${en}${n === 1 ? '' : 's'}`;
const talks = n => count(n, 'conversation', ['محادثة', 'محادثتين', 'محادثات']);
const when = t => new Date(t).toLocaleString(AR ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const act = (name, label, data, extra = '') => `<button type="button" class="st-act" ${data} ${extra}>${icon(name)}<span data-l>${label}</span></button>`;
const STATE = { sent: T('Picking the quickest model…', 'بيختار أسرع نموذج…'), search: T('Searching the web…', 'بيدوّر على الويب…'), thinking: T('Thinking…', 'بيفكر…'), switch: T('Busy. Trying other models…', 'مشغول. بيجرّب نماذج تانية…'), writing: T('Writing…', 'بيكتب…') };
function answerHtml(a, slot, turn) {
  const m = byId(a.model), writing = a.state === 'write', bad = a.state === 'error', two = turn.slots.length > 1;
  const sub = writing ? (a.text ? T('Writing…', 'بيكتب…') : '') : bad ? T('No answer', 'مفيش إجابة') : when(a.at) + (a.fellBack ? '. ' + T('Your pick was busy, so this model answered', 'اختيارك كان مشغول، فالنموذج ده اللي رد') : '');
  const pager = slot.list.length > 1 ? `<span class="st-pager"><button type="button" class="hd-ib sm" data-ver="-1" aria-label="${T('Previous answer', 'الإجابة اللي قبلها')}"${slot.v ? '' : ' disabled'}>‹</button><span>${slot.v + 1}/${slot.list.length}</span><button type="button" class="hd-ib sm" data-ver="1" aria-label="${T('Next answer', 'الإجابة اللي بعدها')}"${slot.v < slot.list.length - 1 ? '' : ' disabled'}>›</button></span>` : '';
  const help = a.error === 'signin' ? `<a class="eds-pill sm" href="${esc(root.dataset.signin)}?next=ai">${T('Sign in', 'سجّل دخول')}</a>` : a.error === 'unverified' && a.info?.verifyUrl ? `<a class="eds-pill sm" href="${esc(a.info.verifyUrl)}">${T('Confirm my email', 'أكّد بريدي')}</a>` : '';
  const foot = writing ? '' : bad ? `<footer>${help}${act('refresh', T('Send again', 'ابعت تاني'), 'data-again')}</footer>`
    : `<footer>${a.cut ? act('arrowDown', T('Continue', 'كمّل'), 'data-more') : ''}${two ? act('sparkle', turn.slots[turn.pick] === slot ? T('Continuing from this one', 'هنكمّل من دي') : T('Continue from this one', 'كمّل من دي'), 'data-pick', `aria-pressed="${turn.slots[turn.pick] === slot}"`) : ''}
      ${act('copy', T('Copy', 'انسخ'), 'data-copy')}${act('refresh', T('Try again', 'جرّب تاني'), 'data-again')}${act('library', T('Collect', 'أضف لمجموعة'), 'data-tocol')}${act('pen', T('Design in QuickDraft', 'صمّمه في QuickDraft'), 'data-toqd')}</footer>`;
  return `<article class="st-ans${bad ? ' bad' : ''}${writing ? ' writing' : ''}" data-aid="${a.id}"><header>${face(a.model, 32, writing ? 'working' : bad ? 'sleeping' : 'default')}<span class="st-who"><b>${esc(a.label || m.label)}</b><small data-sub>${esc(sub)}</small></span>${pager}
    ${writing || bad ? '' : `<button type="button" class="hd-ib sm st-star${a.star ? ' on' : ''}" data-star aria-pressed="${!!a.star}" aria-label="${T('Star', 'نجمة')}">★</button>`}</header>
    <div class="st-body">${a.text ? cited(format(a.text), a) : bad ? `<p>${esc(errorText(a.error, a.info))}</p>` : waiting(a)}${!writing && !bad && a.stopped ? `<p class="st-cut">${T('You stopped it here.', 'إنت وقّفتها هنا.')}</p>` : !writing && !bad && a.cut ? `<p class="st-cut">${T('The answer stopped before its end.', 'الإجابة وقفت قبل ما تخلص.')}</p>` : ''}${writing || bad ? '' : sourcesHtml(a)}</div>${foot}</article>`;
}
const turnInner = t => `<div class="st-q"><div class="st-qb">${t.thumb ? `<img src="${esc(t.thumb)}" alt="${T('The picture you sent', 'الصورة اللي بعتها')}">` : ''}${t.files.map(f => `<span class="st-qf">${icon('note')}<span dir="auto">${esc(f.name)}</span></span>`).join('')}${t.prompt ? `<p dir="auto">${esc(t.prompt)}</p>` : ''}</div>
  <div class="st-qa">${act('pen', T('Edit', 'عدّل'), 'data-edit')}${act('copy', T('Copy', 'انسخ'), 'data-qcopy')}</div></div>
  <div class="st-as${t.slots.length > 1 ? ' two' : ''}">${t.slots.map(s => answerHtml(shown(s), s, t)).join('')}</div>`;
const nodeOf = t => feed.querySelector(`[data-tid="${t.id}"]`);
function drawTurn(t) { let n = nodeOf(t); if (!n) { n = document.createElement('section'); n.className = 'st-turn'; n.dataset.tid = t.id; feed.append(n); } n.innerHTML = turnInner(t); }
function drawChat() { feed.innerHTML = ''; chat.turns.forEach(drawTurn); $('[data-empty]').hidden = chat.turns.length > 0; root.classList.toggle('talking', chat.turns.length > 0); drawModels(); }

// the page follows the answer only while its end is on screen
let follow = true;
const atEnd = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 60, toEnd = () => { scroller.scrollTop = scroller.scrollHeight; };
const jump = $('[data-jump]'), drawJump = () => { jump.hidden = atEnd() || scroller.hidden || !chat?.turns.length; };
scroller.addEventListener('scroll', () => { follow = atEnd(); drawJump(); }, { passive: true });
jump.addEventListener('click', () => { follow = true; toEnd(); });

// ---------- asking ----------
/** The conversation up to a turn, the way the model reads it. A turn with no answer is left out. */
async function messagesUpTo(c, turn, slot) {
  const out = [], end = c.turns.indexOf(turn);
  for (const t of c.turns.slice(0, end + 1)) {
    const a = t === turn ? null : [t.slots[t.pick], ...t.slots].map(shown).find(x => x && x.text);
    if (t !== turn && !a) continue;
    out.push({ role: 'user', content: compose(t.prompt, t.files), ...(t.hasImage ? { image: await db.pic(t.id) || '' } : {}) });
    if (a) out.push({ role: 'assistant', content: a.text });
  }
  return out;
}
/** Writes one answer into `a`. `before` is what is already there when an answer is continued. */
async function write(c, t, slot, a, ask, signal, before = '') {
  window.EDSound?.('send');
  let frame = 0, over = false;
  // a paint already handed to the browser must not land on the finished answer: it would take its sources and notes away
  const paint = () => { frame = 0; if (over || c !== chat) return; const n = feed.querySelector(`[data-aid="${a.id}"]`); if (!n) return;
    n.querySelector('.st-body').innerHTML = cited(format(a.text), a); if (follow) toEnd(); };
  const later = () => { frame ||= setTimeout(() => requestAnimationFrame(paint), a.text.length > 6000 ? 160 : 50); };
  const sub = s => { if (c === chat) { const n = feed.querySelector(`[data-aid="${a.id}"] [data-sub]`); if (n) n.textContent = s; } };
  try {
    const r = await send(ask, {
      state: s => { a.step = s; const o = c === chat && feed.querySelector(`[data-aid="${a.id}"] .st-wait`); if (o) { o.querySelector('[data-draft]').dataset.draft = s; o.querySelector('[data-doing]').textContent = STATE[s] || ''; } },
      sources: list => { a.sources = list; },
      start: h => { a.model = h.model; a.label = h.label; a.fellBack = h.fellBack; a.step = 'writing'; if (c === chat) phase(); if (c === chat && !before) drawTurn(t); if (follow) toEnd(); },
      text: all => { a.text = before + all; later(); },
    }, signal);
    if (!r.stopped) window.EDSound?.('done');
    Object.assign(a, { text: before + r.text, state: 'done', cut: r.cut && !r.stopped, stopped: r.stopped, at: Date.now(), error: '' });
    if (r.usage && r.usage.remainingToday !== undefined) left = r.usage.remainingToday;
  } catch (e) {
    const code = e.code || 'network';
    if (e.info && e.info.remainingToday !== undefined) left = e.info.remainingToday;
    if (before) { Object.assign(a, { text: before.trimEnd(), state: 'done', cut: true }); toast(errorText(code, e.info)); }
    else Object.assign(a, { text: '', state: 'error', error: code, info: { maxChars: e.info?.maxChars, retryAfter: e.info?.retryAfter, verifyUrl: e.info?.verifyUrl } });
    if (code === 'ai_not_configured') configured = false;
  } finally { over = true; clearTimeout(frame); delete a.step; delete a.since; }
}
const style = () => ({ length: prefs.length, tone: prefs.tone, language: prefs.language, web: prefs.web });
/** Runs the answers of one turn together, with one Stop for all of them. */
async function run(c, t, jobs) {
  if (runs.has(c.id)) return;
  const stop = new AbortController(); runs.set(c.id, stop); follow = true;
  drawTurn(t); bar(); toEnd(); await saveChat(c); say(T('Message sent.', 'الرسالة اتبعتت.'));
  const stored = setInterval(() => db.save(c).catch(() => {}), 4000);
  try { await Promise.all(jobs.map(async j => { await j(stop.signal); if (c === chat) { drawTurn(t); if (follow) toEnd(); } })); }
  finally { clearInterval(stored); runs.delete(c.id); await saveChat(c); if (c === chat) { drawTurn(t); if (follow) toEnd(); } bar(); drawJump(); drawHistory();
    say(answersOf(c).at(-1)?.state === 'error' ? T('No answer came.', 'مفيش إجابة وصلت.') : T('The answer is ready.', 'الإجابة جاهزة.')); }
}
const fresh = model => ({ id: uid(), model, text: '', at: Date.now(), state: 'write', star: false, cols: [] });
async function ask(c, t, picks) {
  t.slots = picks.map(m => ({ v: 0, ask: m, list: [fresh(m)] })); t.pick = 0;
  await run(c, t, t.slots.map(s => async signal => write(c, t, s, shown(s), { messages: await messagesUpTo(c, t, s), model: s.ask, question: t.prompt, avoid: picks.find(m => m !== s.ask), ...style() }, signal)));
}
const picks = () => prefs.compare && prefs.model2 ? [prefs.model, prefs.model2] : [prefs.model];
async function submit() {
  const prompt = promptEl.value.trim(), { picture, files } = attached;
  if (!prompt && !picture && !files.length) { promptEl.focus(); return; }
  if (needsEyes() && !byId(prefs.model).vision) setPref('model', 'auto');
  showView('generate');
  ear?.stop();
  const t = { id: uid(), prompt, thumb: picture?.thumb || '', hasImage: !!picture, files, slots: [], pick: 0 };
  if (picture) await db.savePic(t.id, picture.image).catch(() => {});
  chat.turns.push(t); chat.title ||= (prompt || files[0]?.name || T('A picture', 'صورة')).replace(/\s+/g, ' ').slice(0, 80);
  attached = { picture: null, files: [] }; setPrompt(''); drawAttached();
  $('[data-empty]').hidden = true; root.classList.add('talking');
  await ask(chat, t, picks());
}

// ---------- what can be done with a message or an answer ----------
feed.addEventListener('click', async ev => {
  const b = ev.target.closest('button,a'); if (!b) return;
  const d = b.dataset, t = chat.turns.find(x => x.id === b.closest('[data-tid]')?.dataset.tid), aid = b.closest('[data-aid]')?.dataset.aid;
  if (!t) return;
  const slot = t.slots.find(s => s.list.some(a => a.id === aid)), a = slot && slot.list.find(x => x.id === aid), busy = runs.has(chat.id);
  if ('copy' in d) copy(a.text, b);
  if ('qcopy' in d) copy(t.prompt, b);
  if ('star' in d) { a.star = !a.star; saveChat(chat); b.classList.toggle('on', a.star); b.setAttribute('aria-pressed', String(a.star)); }
  if ('ver' in d) { slot.v = Math.max(0, Math.min(slot.list.length - 1, slot.v + +d.ver)); saveChat(chat); drawTurn(t); }
  if ('pick' in d) { t.pick = t.slots.indexOf(slot); saveChat(chat); drawTurn(t); }
  if ('tocol' in d) { ev.stopPropagation(); colMenu(b, a.id); }
  if ('toqd' in d) toQuickDraft(a, t);
  if (busy && ('again' in d || 'more' in d || 'edit' in d)) { toast(T('Wait for the answer, or press Stop.', 'استنى الإجابة، أو دوس وقّف.')); return; }
  if ('again' in d) {
    // a failed answer is replaced; a good one stays and can be paged back to
    const next = fresh(t.slots.length > 1 ? slot.ask || a.model : prefs.model), other = t.slots.find(s => s !== slot);
    if (a.state === 'error') slot.list[slot.v] = next; else slot.v = slot.list.push(next) - 1;
    const c = chat; run(c, t, [async signal => write(c, t, slot, next, { messages: await messagesUpTo(c, t, slot), model: next.model, question: t.prompt, avoid: other && shown(other).model, ...style() }, signal)]);
  }
  if ('more' in d) {
    const c = chat, before = a.text + (/[\s\n]$/.test(a.text) ? '' : ' '); a.state = 'write'; a.cut = false;
    run(c, t, [async signal => write(c, t, slot, a, { messages: [...await messagesUpTo(c, t, slot), { role: 'assistant', content: before }, { role: 'user', content: 'Continue exactly where you stopped. Do not repeat anything and do not add an introduction.' }], model: byId(a.model).id, web: 'off' }, signal, before)]);
  }
  if ('edit' in d) edit(t);
});
function edit(t) {
  const q = nodeOf(t).querySelector('.st-q');
  q.innerHTML = `<form class="st-edit"><textarea maxlength="60000" aria-label="${T('Edit your message', 'عدّل رسالتك')}">${esc(t.prompt)}</textarea><div><button type="button" class="eds-pill line sm" data-no>${T('Cancel', 'إلغاء')}</button><button type="submit" class="eds-pill sm">${T('Send', 'ابعت')}</button></div></form>`;
  const f = q.firstElementChild, x = f.firstElementChild; grow(x); x.focus(); x.setSelectionRange(x.value.length, x.value.length);
  x.addEventListener('input', () => grow(x));
  x.addEventListener('keydown', e => { if (e.key === 'Escape') drawTurn(t); if (wantsSend(e)) { e.preventDefault(); f.requestSubmit(); } });
  f.querySelector('[data-no]').addEventListener('click', () => drawTurn(t));
  f.addEventListener('submit', async e => { e.preventDefault(); const v = x.value.trim(); if ((!v && !t.thumb && !t.files.length) || runs.has(chat.id)) return;
    const i = chat.turns.indexOf(t), pic = t.hasImage ? await db.pic(t.id).catch(() => '') : '';
    // the conversation as it was stays in History; the changed message goes on in a copy of it
    if (chat.turns.length > i + 1 || t.slots.some(s => shown(s).state === 'done')) {
      const c = { ...structuredClone(chat), id: uid(), at: Date.now() }; c.turns = c.turns.slice(0, i + 1);
      for (const y of c.turns) { const was = y.id; y.id = uid(); if (y.hasImage) await db.savePic(y.id, y === c.turns[i] ? pic : await db.pic(was)).catch(() => {}); for (const s of y.slots) for (const z of s.list) { z.id = uid(); z.star = false; z.cols = []; } }
      chat = c; drawChat(); toast(T('The first version is in History.', 'النسخة الأولى موجودة في السجل.'));
    }
    const u = chat.turns[i]; u.prompt = v; if (!i) chat.title = v.slice(0, 80) || chat.title;
    ask(chat, u, picks()); });
}
function toQuickDraft(a, t) {
  const lines = a.text.replace(/[#*`>]/g, '').split('\n').map(s => s.trim()).filter(Boolean), head = (lines[0] || t.prompt).slice(0, 60), body = lines.slice(1, 5).join('\n').slice(0, 260);
  const text = o => ({ type: 'text', rot: 0, opacity: 1, font: 'Thmanyah Sans', italic: false, align: 'start', letter: 0, hidden: false, ...o });
  const payload = { name: head.slice(0, 40), doc: { w: 1080, h: 1350, bg: '#101114', els: [
    { id: 'a', type: 'rect', x: 0, y: 0, w: 1080, h: 1350, rot: 0, opacity: 1, fill: '#1d47b8', stroke: '#111111', strokeW: 0, radius: 0, hidden: false },
    text({ id: 'b', x: 80, y: 120, w: 920, h: 420, text: head, size: 96, weight: 700, color: '#FFFFFF', lineH: 1.05 }),
    text({ id: 'c', x: 84, y: 620, w: 900, h: 560, text: body, size: 40, weight: 400, color: '#DCE6FF', lineH: 1.4 })] } };
  // QuickDraft is on its own address, so the design travels in the hash, which never reaches a server
  location.href = root.dataset.editor.split('#')[0] + '#doc=' + toHash(payload);
}
const toHash = o => { let s = ''; new TextEncoder().encode(JSON.stringify(o)).forEach(x => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const fromHash = s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));

let toastTimer = 0;
function toast(t) { const el = $('[data-toast]'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 3600); }
const say = t => { $('[data-say]').textContent = t; }; // for screen readers: when it starts and when it is ready, not every word

// ---------- pages ----------
function showView(k) { $$('[data-view]').forEach(v => { v.hidden = v.dataset.view !== k; }); $$('[data-nav]').forEach(b => { const on = b.dataset.nav === k; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  root.dataset.mode = k; if (k === 'history') drawHistory(); if (k === 'collections') drawCols(); drawJump(); }
$$('[data-nav]').forEach(b => b.addEventListener('click', () => { if (b.dataset.nav === 'collections') openCol = null; showView(b.dataset.nav); }));
function openChat(c, aid) { chat = c; showView('generate'); drawChat(); follow = true; toEnd(); bar();
  if (aid) { const s = c.turns.flatMap(t => t.slots.map(x => ({ t, x }))).find(o => o.x.list.some(a => a.id === aid)); if (s) { s.x.v = s.x.list.findIndex(a => a.id === aid); drawTurn(s.t); }
    const n = feed.querySelector(`[data-aid="${aid}"]`); if (n) { follow = false; n.scrollIntoView({ block: 'start' }); } } }
$$('[data-new]').forEach(b => b.addEventListener('click', () => { openChat(newChat()); promptEl.focus(); }));

// History: every conversation, by words, model, dates and star
const hq = $('[data-hq]'), hm = $('[data-hm]'), hf = $('[data-hfrom]'), ht = $('[data-hto]'), hs = $('[data-hstar]'), ho = $('[data-horder]');
const day = v => new Date(v + 'T00:00').getTime();
const lastText = c => answersOf(c).filter(a => a.text).at(-1);
const markOf = a => face(a?.model || 'auto', 40);
window.EDUI.range($('[data-hdate]'), hf, ht);
/** The heading a conversation goes under: today, yesterday, this week, or its month. */
const groupOf = t => { const d0 = new Date().setHours(0, 0, 0, 0); return t >= d0 ? T('Today', 'النهاردة') : t >= d0 - 864e5 ? T('Yesterday', 'امبارح') : t >= d0 - 6 * 864e5 ? T('This week', 'الأسبوع ده') : new Date(t).toLocaleDateString(AR ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' }); };
const clock = t => new Date(t).toLocaleString(AR ? 'ar-EG' : 'en-GB', Date.now() - t < 2 * 864e5 ? { hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short' });
const line = s => esc(s.replace(/[#*`|>]|-{3,}/g, '').replace(/\s+/g, ' ').slice(0, 160));
function drawHistory() {
  if (root.dataset.mode !== 'history') return;
  const used = [...new Set(allAnswers().map(x => x.a.model))], v = hm.value;
  hm.innerHTML = `<option value="">${T('All models', 'كل النماذج')}</option>` + used.map(id => `<option value="${esc(id)}" data-c="${esc(byId(id).color)}"${v === id ? ' selected' : ''}>${esc(byId(id).label)}</option>`).join('');
  const q = hq.value.trim().toLowerCase(), from = hf.value ? day(hf.value) : 0, to = ht.value ? day(ht.value) + 864e5 : Infinity;
  let r = chats.filter(c => { const as = answersOf(c); return (!q || (c.title + ' ' + c.turns.map(t => t.prompt).join(' ') + ' ' + as.map(a => a.text).join(' ')).toLowerCase().includes(q))
    && (!hm.value || as.some(a => a.model === hm.value)) && c.updated >= from && c.updated < to && (!hs.checked || as.some(a => a.star)); });
  if (ho.value === 'old') r = r.reverse();
  $('[data-hcount]').textContent = r.length === chats.length ? talks(chats.length) : T(`${r.length} of `, `${r.length} من `) + talks(chats.length);
  let under = '';
  $('[data-hlist]').innerHTML = r.length ? r.map(c => { const a = lastText(c), th = c.turns.find(t => t.thumb)?.thumb, g = groupOf(c.updated), head = g === under ? '' : `<h2 class="st-day">${under = g}</h2>`, m = byId(a?.model || 'auto');
    return `${head}<div class="st-item" style="--c:${esc(m.color)}"><button type="button" class="st-row" data-chat="${c.id}"><span class="st-pic">${th ? `<img src="${esc(th)}" alt="">` : markOf(a)}</span><span class="st-rt"><b dir="auto">${esc(c.title)}</b><small dir="auto">${a ? line(a.text) : T('No answer yet', 'لسه مفيش إجابة')}</small></span>
      <span class="st-rm"><time>${esc(clock(c.updated))}</time><small>${esc(m.label)}${c.turns.length > 1 ? T(', ', '، ') + count(c.turns.length, 'message', ['رسالة', 'رسالتين', 'رسايل']) : ''}</small></span>${answersOf(c).some(x => x.star) ? '<span class="st-s" aria-hidden="true">★</span>' : ''}</button>
      <button type="button" class="hd-ib" data-delchat="${c.id}" aria-label="${T('Delete', 'احذف')} ${esc(c.title)}">${icon('trash')}</button></div>`; }).join('')
    : `<div class="edh-empty"><b>${chats.length ? T('Nothing matches', 'مفيش حاجة مطابقة') : T('No conversations yet', 'لسه مفيش محادثات')}</b><span>${chats.length ? T('Try other words or other dates.', 'جرّب كلام تاني أو تواريخ تانية.') : T('Every conversation is kept here, on this browser.', 'كل محادثة بتتحفظ هنا، على المتصفح ده.')}</span></div>`;
}
hq.addEventListener('input', drawHistory); [hm, hf, ht, hs, ho].forEach(el => el.addEventListener('change', drawHistory));
$('[data-hlist]').addEventListener('click', async e => { const b = e.target.closest('[data-chat],[data-delchat]'); if (!b) return;
  if (b.dataset.chat) { openChat(chats.find(c => c.id === b.dataset.chat)); return; }
  const c = chats.find(x => x.id === b.dataset.delchat), at = chats.indexOf(c);
  window.EDUI.confirm(b, { ask: T('Delete this conversation?', 'تحذف المحادثة دي؟'),
    run: async () => { runs.get(c.id)?.abort(); await db.drop(c.id); chats = chats.filter(x => x !== c); if (chat === c) { chat = newChat(); drawChat(); } },
    undo: async () => { chats.splice(at, 0, c); await db.save(c); },
    after: () => { c.turns.filter(t => t.hasImage).forEach(t => db.dropPic(t.id).catch(() => {})); drawHistory(); } }); });
const exported = () => JSON.stringify({ exported: new Date().toISOString(), collections: cols, conversations: chats.map(c => ({ title: c.title, at: new Date(c.at).toISOString(), turns: c.turns.map(t => ({ prompt: t.prompt, files: t.files.map(f => f.name), answers: t.slots.flatMap(s => s.list).filter(a => a.text).map(({ model, text, at, star, cols: k }) => ({ model, text, at: new Date(at).toISOString(), star, collections: k })) })) })) }, null, 2);
$('[data-export]').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([exported()], { type: 'application/json' })); a.download = 'draft-ai-history.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); });
$('[data-tofiles]').addEventListener('click', async () => { if (!window.EDCloud) return; try { await window.EDCloud.upload(new File([exported()], 'draft-ai-history.json', { type: 'application/json' })); toast(T('Saved to your files.', 'اتحفظ في ملفاتك.')); }
  catch { toast(T('Could not save. Try again, or use Export.', 'الحفظ ما نجحش. جرّب تاني، أو استخدم التصدير.')); } });

// Collections: answers worth keeping, from any conversation
let openCol = null;
const inCol = id => allAnswers().filter(x => (x.a.cols || []).includes(id));
function drawCols() {
  if (root.dataset.mode !== 'collections') return;
  const box = $('[data-cols]'), c = cols.find(x => x.id === openCol);
  if (c) { const items = inCol(c.id);
    box.innerHTML = `<div class="st-colhead"><button type="button" class="pd-back" data-colback>${T('All collections', 'كل المجموعات')}</button><h2 dir="auto">${esc(c.name)}</h2>
      <span><button type="button" class="eds-pill line sm" data-colren="${c.id}">${T('Rename', 'غيّر الاسم')}</button><button type="button" class="eds-pill line sm" data-coldel="${c.id}">${T('Delete collection', 'احذف المجموعة')}</button></span></div>
      <div class="st-list">${items.length ? items.map(({ a, t }) => `<button type="button" class="st-row" data-open="${a.id}">${t.thumb ? `<img src="${esc(t.thumb)}" alt="">` : markOf(a)}<span class="st-rt"><b dir="auto">${esc(t.prompt.slice(0, 120))}</b><small dir="auto">${line(a.text)}</small></span><span class="st-rm"><small>${esc(byId(a.model).label)}</small><small>${esc(when(a.at))}</small></span></button>`).join('')
        : `<div class="edh-empty"><b>${T('This collection is empty', 'المجموعة دي فاضية')}</b><span>${T('Press Collect under any answer.', 'دوس «أضف لمجموعة» تحت أي إجابة.')}</span></div>`}</div>`;
  } else box.innerHTML = `<div class="st-colgrid"><button type="button" class="st-col new" data-colnew><span>+</span><b>${T('New collection', 'مجموعة جديدة')}</b></button>` + cols.map(k => { const items = inCol(k.id);
    return `<button type="button" class="st-col" data-colopen="${k.id}"><span class="st-cover">${items.slice(0, 3).map(x => `<i dir="auto">${esc(x.t.prompt.slice(0, 50))}</i>`).join('')}</span><b dir="auto">${esc(k.name)}</b><small>${count(items.length, 'answer', ['إجابة', 'إجابتين', 'إجابات'])}</small></button>`; }).join('') + '</div>';
}
const named = async (title, was = '') => await window.EDUI.ask({ title, value: was, input: 'text' }) || '';
$('[data-cols]').addEventListener('click', async ev => { const t = ev.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.open) { const x = find(d.open); if (x) openChat(x.c, d.open); return; }
  if ('colnew' in d) { const n = await named(T('Name the new collection', 'سمّي المجموعة الجديدة')); if (n) cols.push({ id: uid(), name: n }); }
  if (d.colopen) openCol = d.colopen; if ('colback' in d) openCol = null;
  if (d.colren) { const c = cols.find(x => x.id === d.colren), n = await named(T('New name', 'الاسم الجديد'), c.name); if (n) c.name = n; }
  if (d.coldel) { window.EDUI.confirm(t, { ask: T('Delete it? The answers stay', 'تحذفها؟ الإجابات هتفضل'), run: () => {
    const hit = new Set(inCol(d.coldel).map(x => { x.a.cols = x.a.cols.filter(k => k !== d.coldel); return x.c; })); hit.forEach(c => db.save(c).catch(() => {}));
    cols = cols.filter(x => x.id !== d.coldel); keep('ed-ai-cols', cols); }, after: () => { openCol = null; drawCols(); } }); return; }
  keep('ed-ai-cols', cols); drawCols(); });
const cmenu = $('[data-colmenu]');
function colMenu(btn, aid) {
  const { a } = find(aid), r = btn.getBoundingClientRect();
  cmenu.dataset.aid = aid; cmenu.innerHTML = cols.map(c => `<button type="button" data-colpick="${c.id}"><span class="ck">${(a.cols || []).includes(c.id) ? '✓' : ''}</span><span dir="auto">${esc(c.name)}</span></button>`).join('') + `<button type="button" data-colpick="new"><span class="ck">+</span>${T('New collection', 'مجموعة جديدة')}</button>`;
  cmenu.hidden = false; const h = cmenu.offsetHeight; cmenu.style.left = Math.max(8, Math.min(innerWidth - 248, AR ? r.right - 240 : r.left)) + 'px'; cmenu.style.top = (r.bottom + 6 + h > innerHeight - 8 ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
}
cmenu.addEventListener('click', async e => { const b = e.target.closest('[data-colpick]'); if (!b) return; const x = find(cmenu.dataset.aid); let id = b.dataset.colpick; cmenu.hidden = true; if (!x) return;
  if (id === 'new') { const n = await named(T('Name the new collection', 'سمّي المجموعة الجديدة')); if (!n) return; id = uid(); cols.push({ id, name: n }); keep('ed-ai-cols', cols); }
  const has = (x.a.cols ||= []).includes(id); x.a.cols = has ? x.a.cols.filter(k => k !== id) : [...x.a.cols, id]; db.save(x.c).catch(() => {});
  const name = cols.find(c => c.id === id).name; toast(has ? T(`Removed from “${name}”.`, `اتشالت من «${name}».`) : T(`Added to “${name}”.`, `اتضافت لـ «${name}».`)); });
document.addEventListener('click', e => { if (!cmenu.hidden && !cmenu.contains(e.target) && !e.target.closest('[data-tocol]')) cmenu.hidden = true; });
document.addEventListener('keydown', e => { if (e.key === 'Escape') cmenu.hidden = true; });
scroller.addEventListener('scroll', () => { cmenu.hidden = true; }, { passive: true });

// phones: the settings open as a sheet from the message box
const side = $('[data-side]'), sheet = open => { side.classList.toggle('open', open); $('[data-shade]').hidden = !open; };
$('[data-sideopen]').addEventListener('click', () => sheet(!side.classList.contains('open')));
$('[data-sideclose]').addEventListener('click', () => sheet(false)); $('[data-shade]').addEventListener('click', () => sheet(false));

// ---------- start ----------
(async () => {
  chat = newChat(); drawPrefs(); bar(); showView(location.hash === '#history' ? 'history' : location.hash === '#collections' ? 'collections' : 'generate');
  loadModels();
  window.EDFX?.().then(m => { if (!m) return; fx = m; const box = $('.st-pb'), at = document.createElement('div'), focus = document.activeElement === promptEl;
    at.className = 'st-pbw'; box.before(at); glow = fx.mount(at, 'composer', { node: box, writing: false, listening: false, quiet, level });
    if (focus) requestAnimationFrame(() => promptEl.focus()); bar(); });
  let mine = []; try { mine = await db.all() || []; } catch { /* storage is off: this visit still works */ }
  // an answer that was being written when the page closed keeps what had arrived
  for (const c of mine) for (const a of answersOf(c)) if (a.state === 'write') Object.assign(a, a.text ? { state: 'done', cut: true } : { state: 'error', error: 'network' });
  chats = [...chats, ...mine.filter(c => !chats.some(x => x.id === c.id))]; await moveOld().catch(() => {}); chats.sort((a, b) => b.updated - a.updated);
  drawHistory(); if (root.dataset.mode === 'collections') drawCols();
  // a conversation handed over by the Home box, or a prompt in the address
  const given = /^#chat=(.+)$/.exec(location.hash), q = new URLSearchParams(location.search).get('prompt');
  if (given) { history.replaceState(null, '', location.pathname);
    try { const g = fromHash(given[1]), c = newChat(), t = { id: uid(), prompt: String(g.prompt).slice(0, 60000), thumb: /^data:image\/jpeg;base64,[\w+/=]+$/.test(g.image || '') ? g.image : '', files: [], pick: 0, slots: [{ v: 0, list: [{ ...fresh(String(g.model || 'auto')), text: String(g.text), state: 'done', cut: !!g.cut }] }] };
      t.hasImage = !!t.thumb; if (t.hasImage) await db.savePic(t.id, t.thumb); c.title = t.prompt.slice(0, 80); c.turns.push(t); await saveChat(c); openChat(c); } catch { /* a broken link opens a new conversation */ } }
  let draft = ''; try { draft = sessionStorage.getItem(DRAFT) || ''; } catch { /* none */ }
  if ((q || draft) && !promptEl.value) setPrompt(q || draft);
  if (root.dataset.mode === 'generate' && matchMedia('(pointer: fine)').matches) promptEl.focus();
})();
addEventListener('hashchange', () => { if (['#history', '#collections'].includes(location.hash)) showView(location.hash.slice(1)); });
addEventListener('pagehide', () => { for (const id of runs.keys()) { const c = chats.find(x => x.id === id); if (c) db.save(c).catch(() => {}); } });
})();
