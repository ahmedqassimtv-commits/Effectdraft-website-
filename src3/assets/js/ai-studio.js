// Draft AI studio (account.effectdraft.com/ai/): Draft AI as its own web app, arranged like the generative web apps
// of the big suites — settings on the side, results in the middle, the prompt bar at the foot, and History and
// Collections as their own pages. Built around what their users complain about:
//  - history that loads at once, searches by words, filters by model and by date range, and never loses an answer
//    (it is kept on this browser the moment it arrives, and can be exported as a file);
//  - collections that just work (add, remove, rename, open);
//  - the cost is shown before you press Generate, and a failed answer never counts (the Worker refunds it);
//  - compare two models on the same prompt, side by side;
//  - send any answer straight into QuickDraft as a design.
(() => {
'use strict';
const root = document.querySelector('[data-studio]'); if (!root) return;
const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const HK = 'ed-ai-hist', CK = 'ed-ai-cols';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { if (k === HK && v.length > 50) { v.splice(Math.floor(v.length / 2)); keep(k, v); } } };
let hist = load(HK, []), cols = load(CK, []), models = [], configured = null, left = null, limit = null;
let model = 'openrouter/free', model2 = '', compare = false, len = 'auto', lang = 'auto', tone = 'plain', image = '', imageThumb = '';

// ---------- models ----------
const byId = id => models.find(m => m.id === id) || { id, label: id, color: '#74AAFF' };
function drawModels() {
  const card = m => `<button type="button" class="st-model${m.id === model ? ' on' : ''}" data-model="${esc(m.id)}"${image && !m.vision && m.id !== 'openrouter/free' ? ' disabled title="' + T('Does not read pictures', 'مش بيقرا الصور') + '"' : ''}>
    <span class="st-mi" style="background:${esc(m.color || '#74AAFF')}"></span><span class="st-mt"><b>${esc(m.label)}</b><small>${esc(m.app ? m.app + ' — ' : '')}${esc(AR ? (m.noteAr || m.note || '') : (m.note || ''))}${m.vision ? ' — ' + T('reads pictures', 'بيقرا الصور') : ''}</small></span></button>`;
  $('[data-models]').innerHTML = `<p class="st-gh">${T('EffectDraft picks', 'اختيار EffectDraft')}<small>${T('Chooses a free model for you', 'بيختارلك نموذج مجاني')}</small></p>${models.filter(m => m.id === 'openrouter/free').map(card).join('')}
    <p class="st-gh">${T('Free models', 'نماذج مجانية')}<small>${T('Made by others, free through OpenRouter', 'عاملاها شركات تانية، مجانية عن طريق OpenRouter')}</small></p>${models.filter(m => m.id !== 'openrouter/free').map(card).join('')}`;
  $('[data-model2]').innerHTML = models.filter(m => m.id !== model).map(m => `<option value="${esc(m.id)}"${m.id === model2 ? ' selected' : ''}>${esc(m.label)}</option>`).join('');
  if (!model2 || model2 === model) model2 = ($('[data-model2]').value || '');
  const mn = $('[data-mname]'); if (mn) mn.textContent = byId(model).label + (compare ? ' + 1' : '');
  cost();
}
$('[data-models]').addEventListener('click', e => { const b = e.target.closest('[data-model]'); if (!b || b.disabled) return; model = b.dataset.model; drawModels(); });
$('[data-model2]').addEventListener('change', e => { model2 = e.target.value; });
$('[data-compare]').addEventListener('change', e => { compare = e.target.checked; $('[data-model2wrap]').hidden = !compare; cost(); });
$$('[data-len]').forEach(b => b.addEventListener('click', () => { len = b.dataset.len; $$('[data-len]').forEach(x => x.classList.toggle('on', x === b)); }));
$('[data-lang]').addEventListener('change', e => { lang = e.target.value; });
$('[data-tone]').addEventListener('change', e => { tone = e.target.value; });
function cost() {
  const n = compare ? 2 : 1;
  $('[data-cost]').textContent = configured === false ? T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.')
    : (left == null ? T(`Uses ${n} free answer${n > 1 ? 's' : ''}. A failed answer never counts.`, `بيستخدم ${n === 1 ? 'إجابة مجانية واحدة' : 'إجابتين مجانيتين'}. الإجابة اللي بتفشل ما بتتحسبش.`)
      : T(`Uses ${n} of your ${left} free answers left today. A failed answer never counts.`, `بيستخدم ${n} من ${left} إجابة مجانية فاضلالك النهاردة. الإجابة اللي بتفشل ما بتتحسبش.`));
  $('[data-gen]').disabled = configured === false || (left != null && left < n);
}
fetch('/api/ai/models', { credentials: 'same-origin', cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => {
  if (!j) { $('[data-cost]').textContent = T('Draft AI could not load. Refresh the page.', 'Draft AI ما حملش. حدّث الصفحة.'); return; }
  configured = !!j.configured; models = j.models || []; model = j.default || model; left = j.remainingToday; limit = j.dailyLimit;
  drawModels();
}).catch(() => { $('[data-cost]').textContent = T('Draft AI could not load. Refresh the page.', 'Draft AI ما حملش. حدّث الصفحة.'); });

// ---------- reference picture: device or EffectDraft Files ----------
const imgIn = $('[data-img]');
function setImage(d) { image = d || ''; $('[data-refbox]').classList.toggle('on', !!image); $('[data-refimg]').src = image || '';
  if (image && !byId(model).vision && model !== 'openrouter/free') { const v = models.find(m => m.vision); if (v) model = v.id; }
  if (image) { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), k = 160 / Math.max(im.width, im.height); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); imageThumb = c.toDataURL('image/jpeg', .7); }; im.src = image; } else imageThumb = '';
  drawModels(); }
imgIn.addEventListener('change', () => { const f = imgIn.files[0]; imgIn.value = ''; if (!f) return;
  const url = URL.createObjectURL(f), im = new Image();
  im.onload = () => { const k = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k;
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); let q = .85, d = c.toDataURL('image/jpeg', q); while (d.length > 1400000 && q > .4) { q -= .15; d = c.toDataURL('image/jpeg', q); } setImage(d); };
  im.src = url; });
$('[data-ref=device]').addEventListener('click', () => imgIn.click());
$('[data-ref=clear]').addEventListener('click', () => setImage(''));
$('[data-ref=cloud]').addEventListener('click', async () => {
  const box = $('[data-cloudpick]'); box.hidden = false; box.innerHTML = '<p>' + T('Loading your files…', 'بيحمّل ملفاتك…') + '</p>';
  const C = window.EDCloud, data = C ? await C.list() : { unavailable: true, files: [] };
  const imgs = (data.files || []).filter(f => /^image\/(png|jpe?g|webp)/.test(f.type) || /\.(png|jpe?g|webp)$/i.test(f.name)).slice(0, 30);
  box.innerHTML = data.unavailable ? '<p>' + T('Cloud files are not switched on yet.', 'ملفات السحابة لسه ما اتفعّلتش.') + '</p>' : imgs.length
    ? imgs.map(f => `<button type="button" data-cf="${esc(f.downloadUrl || C.downloadUrl(f.id))}"><img src="${esc(f.downloadUrl || C.downloadUrl(f.id))}" alt=""></button>`).join('')
    : '<p>' + T('No pictures in your files yet.', 'لسه مفيش صور في ملفاتك.') + '</p>';
  $$('[data-cf]', box).forEach(b => b.addEventListener('click', async () => { const bl = await (await fetch(b.dataset.cf, { credentials: 'same-origin' })).blob();
    const r = new FileReader(); r.onload = () => { setImage(r.result); box.hidden = true; }; r.readAsDataURL(bl); })); });

// ---------- format an answer safely ----------
function format(text) {
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/(^|[^*])\*([^*\s][^*]*?)\*(?!\*)/g, '$1<i>$2</i>');
  const out = []; let list = null; const close = () => { if (list) { out.push('</' + list + '>'); list = null; } };
  String(text).split(/```/).forEach((b, i) => {
    if (i % 2) { close(); out.push('<pre>' + esc(b.replace(/^\w*\n/, '')) + '</pre>'); return; }
    b.split('\n').forEach(line => { const l = line.trim(); let m;
      if (!l) { close(); return; }
      if ((m = l.match(/^#{1,4}\s+(.*)/))) { close(); out.push('<h3>' + inline(m[1]) + '</h3>'); return; }
      if ((m = l.match(/^[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); out.push('<ul>'); list = 'ul'; } out.push('<li>' + inline(m[1]) + '</li>'); return; }
      if ((m = l.match(/^\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); out.push('<ol>'); list = 'ol'; } out.push('<li>' + inline(m[1]) + '</li>'); return; }
      close(); out.push('<p>' + inline(l) + '</p>'); }); });
  close(); return out.join('');
}
const when = t => new Date(t).toLocaleString(AR ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// ---------- generate ----------
const feed = $('[data-feed]'), promptEl = $('[data-prompt]');
const grow = () => { promptEl.style.height = 'auto'; promptEl.style.height = Math.min(220, promptEl.scrollHeight) + 'px'; };
promptEl.addEventListener('input', grow);
function build(prompt) {
  let p = prompt;
  if (len === 'short') p += T('\n\n(Answer briefly.)', '\n\n(رد باختصار.)'); if (len === 'detailed') p += T('\n\n(Answer in detail, with steps.)', '\n\n(رد بالتفصيل، بخطوات.)');
  if (tone !== 'plain') p += '\n\n(' + { friendly: 'Use a warm, friendly tone.', formal: 'Use a formal, professional tone.', creative: 'Be bold and creative.' }[tone] + ')';
  if (lang === 'ar') p += '\n\n(Answer in Arabic.)'; if (lang === 'en') p += '\n\n(Answer in English.)';
  return p;
}
async function ask(id, prompt) {
  const r = await fetch('/api/ai/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(image ? { prompt, model: id, image } : { prompt, model: id }) });
  const j = await r.json().catch(() => ({})); if (j.remainingToday != null) left = j.remainingToday; return { ok: r.ok && !!j.text, j };
}
const errText = j => j.error === 'daily_limit' ? T('You have used today\u2019s free answers. They renew at midnight UTC.', 'خلصت إجاباتك المجانية النهاردة. بتتجدد نص الليل UTC.')
  : j.error === 'unverified' ? T('Confirm your email first, then Draft AI opens.', 'أكّد بريدك الأول، وبعدين Draft AI هيفتح.')
  : j.error === 'locked' ? T('Slow down a little and try again in a minute.', 'استنى دقيقة وجرّب تاني.')
  : j.error === 'image_invalid' ? T('Use a PNG, JPG or WebP picture under about 1 MB.', 'استخدم صورة PNG أو JPG أو WebP أقل من حوالي 1 ميجا.')
  : T('Every free model is busy right now. Try again in a few minutes — this did not count.', 'كل النماذج المجانية مشغولة دلوقتي. جرّب بعد كام دقيقة — دي ما اتحسبتش.');
function entryHtml(e, side) {
  const m = byId(e.model);
  return `<article class="st-ans" data-eid="${e.id}"><header><span class="st-mi" style="background:${esc(m.color || '#74AAFF')}"></span><span><b>${esc(m.label)}</b><small>${esc(when(e.at))}${e.fellBack ? ' — ' + T('your pick was busy, this model answered', 'اختيارك كان مشغول، النموذج ده اللي رد') : ''}</small></span>
    <button type="button" class="hd-ib sm st-star${e.star ? ' on' : ''}" data-star="${e.id}" aria-pressed="${!!e.star}" aria-label="${T('Star', 'نجمة')}">★</button></header>
    <div class="st-body" dir="auto">${format(e.text)}</div>
    <footer><button type="button" class="eds-pill sm" data-copy="${e.id}">${T('Copy', 'انسخ')}</button><button type="button" class="eds-pill line sm" data-again="${e.id}">${T('Try again', 'جرّب تاني')}</button>
    <button type="button" class="eds-pill line sm" data-tocol="${e.id}">${T('Add to collection', 'أضف لمجموعة')}</button><a class="eds-pill line sm" href="${root.dataset.editor}" data-toqd="${e.id}">${T('Design it in QuickDraft', 'صمّمه في QuickDraft')}</a></footer></article>`;
}
function turnHtml(prompt, thumb, answers) {
  return `<section class="st-turn"><div class="st-q">${thumb ? `<img src="${thumb}" alt="">` : ''}<p dir="auto">${esc(prompt)}</p></div><div class="st-as${answers.length > 1 ? ' two' : ''}">${answers.join('')}</div></section>`;
}
async function generate() {
  const typed = promptEl.value.trim(); if (!typed) { promptEl.focus(); return; }
  if ($('[data-gen]').disabled) return;
  showView('generate'); $('[data-empty]').hidden = true; $('[data-gen]').disabled = true;
  const ids = compare && model2 ? [model, model2] : [model], prompt = build(typed), thumb = imageThumb;
  const wait = ids.map(id => `<article class="st-ans wait"><header><span class="st-mi" style="background:${esc(byId(id).color || '#74AAFF')}"></span><span><b>${esc(byId(id).label)}</b><small>${T('Writing…', 'بيكتب…')}</small></span></header><div class="st-body"><span class="ai-spin"></span></div></article>`);
  const node = document.createElement('div'); node.innerHTML = turnHtml(typed, thumb, wait); const turn = node.firstElementChild; feed.prepend(turn);
  const res = await Promise.all(ids.map(id => ask(id, prompt).catch(() => ({ ok: false, j: {} }))));
  const answers = res.map((r, i) => {
    if (!r.ok) return `<article class="st-ans bad"><header><span class="st-mi" style="background:${esc(byId(ids[i]).color || '#74AAFF')}"></span><span><b>${esc(byId(ids[i]).label)}</b><small>${T('No answer', 'مفيش رد')}</small></span></header><div class="st-body"><p>${esc(errText(r.j))}</p></div></article>`;
    const e = { id: uid(), at: Date.now(), prompt: typed, thumb, model: r.j.model || ids[i], fellBack: !!r.j.fellBack, text: r.j.text, star: false, cols: [] };
    hist.unshift(e); hist = hist.slice(0, 400); keep(HK, hist); return entryHtml(e);
  });
  turn.querySelector('.st-as').innerHTML = answers.join(''); cost(); $('[data-gen]').disabled = false; drawHistory(); drawCols();
}
$('[data-gen]').addEventListener('click', generate);
promptEl.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); generate(); } });
$$('[data-start]').forEach(b => b.addEventListener('click', () => { promptEl.value = b.dataset.start; grow(); promptEl.focus(); }));

// ---------- answer actions (feed, history, collections) ----------
const findE = id => hist.find(e => e.id === id);
root.addEventListener('click', ev => {
  const t = ev.target.closest('[data-copy],[data-again],[data-star],[data-tocol],[data-toqd],[data-open],[data-del],[data-colpick]'); if (!t) return;
  const d = t.dataset;
  if (d.copy) { navigator.clipboard && navigator.clipboard.writeText(findE(d.copy).text); t.textContent = T('Copied', 'اتنسخ'); }
  if (d.again) { const e = findE(d.again); promptEl.value = e.prompt; grow(); model = e.model in {} ? model : (models.some(m => m.id === e.model) ? e.model : model); drawModels(); generate(); }
  if (d.star) { const e = findE(d.star); e.star = !e.star; keep(HK, hist); $$(`[data-star="${e.id}"]`, document).forEach(b => { b.classList.toggle('on', e.star); b.setAttribute('aria-pressed', String(e.star)); }); drawHistory(); }
  if (d.toqd) { ev.preventDefault(); const e = findE(d.toqd); const lines = e.text.replace(/[#*`>]/g, '').split('\n').map(s => s.trim()).filter(Boolean);
    const head = (lines[0] || e.prompt).slice(0, 60), body = lines.slice(1, 5).join('\n').slice(0, 260);
    const doc = { w: 1080, h: 1350, bg: '#101114', els: [
      { id: 'a', type: 'rect', x: 0, y: 0, w: 1080, h: 1350, rot: 0, opacity: 1, fill: '#1d47b8', stroke: '#111111', strokeW: 0, radius: 0, hidden: false },
      { id: 'b', type: 'text', x: 80, y: 120, w: 920, h: 420, rot: 0, opacity: 1, text: head, font: 'Thmanyah Sans', size: 96, weight: 700, italic: false, align: 'start', color: '#FFFFFF', lineH: 1.05, letter: 0, hidden: false },
      { id: 'c', type: 'text', x: 84, y: 620, w: 900, h: 560, rot: 0, opacity: 1, text: body, font: 'Thmanyah Sans', size: 40, weight: 400, italic: false, align: 'start', color: '#DCE6FF', lineH: 1.4, letter: 0, hidden: false }] };
    const payload = { doc, name: head.slice(0, 40) };
    try { localStorage.setItem('ed-qd-doc', JSON.stringify(payload)); } catch (x) {}
    // The editor may live on another host (quick.), where this origin's
    // localStorage is invisible, so the same JSON also travels in the hash
    // (base64url of UTF-8, so Arabic survives; hashes never reach a server).
    let href = t.href;
    try { const bytes = new TextEncoder().encode(JSON.stringify(payload));
      let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b));
      href = t.href.split('#')[0] + '#doc=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    } catch (x) {}
    location.href = href; }
  if (d.tocol) colMenu(t, d.tocol);
  if (d.colpick) { const [eid, cid] = d.colpick.split('|'); const e = findE(eid); if (cid === 'new') { const n = prompt(T('Name the new collection', 'سمّي المجموعة الجديدة')); if (!n) return; const c = { id: uid(), name: n.trim().slice(0, 60) }; cols.push(c); keep(CK, cols); e.cols.push(c.id); }
    else if (e.cols.includes(cid)) e.cols = e.cols.filter(x => x !== cid); else e.cols.push(cid);
    keep(HK, hist); $('[data-colmenu]').hidden = true; drawCols(); toast(T('Collection updated.', 'المجموعة اتحدّثت.')); }
  if (d.open) openEntry(d.open);
  if (d.del) { if (!confirm(T('Delete this answer from your history?', 'تحذف الإجابة دي من السجل؟'))) return; hist = hist.filter(e => e.id !== d.del); keep(HK, hist); drawHistory(); drawCols(); $('[data-detail]').hidden = true; }
});
function colMenu(btn, eid) {
  const m = $('[data-colmenu]'), e = findE(eid), r = btn.getBoundingClientRect();
  m.innerHTML = cols.map(c => `<button type="button" data-colpick="${eid}|${c.id}"><span class="ck">${e.cols.includes(c.id) ? '✓' : ''}</span>${esc(c.name)}</button>`).join('') + `<button type="button" data-colpick="${eid}|new"><span class="ck">+</span>${T('New collection', 'مجموعة جديدة')}</button>`;
  m.hidden = false; m.style.left = Math.min(innerWidth - 250, r.left) + 'px'; m.style.top = (r.bottom + 6) + 'px';
}
document.addEventListener('click', e => { const m = $('[data-colmenu]'); if (!m.hidden && !m.contains(e.target) && !e.target.closest('[data-tocol]')) m.hidden = true; });
function toast(t) { const el = $('[data-toast]'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 2200); }

// ---------- views ----------
function showView(k) { $$('[data-view]').forEach(v => { v.hidden = v.dataset.view !== k; }); $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === k)); root.dataset.mode = k; }
$$('[data-nav]').forEach(b => b.addEventListener('click', () => showView(b.dataset.nav)));

// History: words, model, date range, starred, newest or oldest — instant, all local
const hq = $('[data-hq]'), hm = $('[data-hm]'), hf = $('[data-hfrom]'), ht = $('[data-hto]'), hs = $('[data-hstar]'), ho = $('[data-horder]');
function filtered(list) {
  const q = hq.value.trim().toLowerCase(), mm = hm.value, from = hf.value ? new Date(hf.value).getTime() : 0, to = ht.value ? new Date(ht.value).getTime() + 864e5 : Infinity;
  let r = list.filter(e => (!q || (e.prompt + ' ' + e.text).toLowerCase().includes(q)) && (!mm || e.model === mm) && e.at >= from && e.at < to && (!hs.checked || e.star));
  if (ho.value === 'old') r = [...r].reverse(); return r;
}
const rowHtml = e => `<button type="button" class="st-row" data-open="${e.id}">${e.thumb ? `<img src="${e.thumb}" alt="">` : `<span class="st-mi big" style="background:${esc(byId(e.model).color || '#74AAFF')}"></span>`}
  <span class="st-rt"><b dir="auto">${esc(e.prompt.slice(0, 120))}</b><small dir="auto">${esc(e.text.replace(/[#*`]/g, '').slice(0, 160))}</small></span>
  <span class="st-rm"><small>${esc(byId(e.model).label)}</small><small>${esc(when(e.at))}</small>${e.star ? '<span class="st-s">★</span>' : ''}</span></button>`;
function drawHistory() {
  hm.innerHTML = `<option value="">${T('All models', 'كل النماذج')}</option>` + [...new Set(hist.map(e => e.model))].map(id => `<option value="${esc(id)}"${hm.value === id ? ' selected' : ''}>${esc(byId(id).label)}</option>`).join('');
  const r = filtered(hist);
  $('[data-hcount]').textContent = T(`${r.length} of ${hist.length} answers`, `${r.length} من ${hist.length} إجابة`);
  $('[data-hlist]').innerHTML = r.length ? r.map(rowHtml).join('') : `<div class="edh-empty"><b>${hist.length ? T('Nothing matches', 'مفيش حاجة مطابقة') : T('No answers yet', 'لسه مفيش إجابات')}</b><span>${hist.length ? T('Try other words or another date range.', 'جرّب كلام تاني أو فترة تانية.') : T('Everything Draft AI answers is kept here, on this browser.', 'كل إجابة من Draft AI بتتحفظ هنا، على المتصفح ده.')}</span></div>`;
}
[hq, hm, hf, ht, hs, ho].forEach(el => el.addEventListener(el.tagName === 'INPUT' && el.type === 'search' ? 'input' : 'change', drawHistory));
hq.addEventListener('input', drawHistory);
function openEntry(id) { const e = findE(id), d = $('[data-detail]'); if (!e) return;
  d.innerHTML = `<div class="st-dbox"><button type="button" class="hd-ib st-dx" data-dclose aria-label="${T('Close', 'اقفل')}">✕</button>${turnHtml(e.prompt, e.thumb, [entryHtml(e)])}
    <button type="button" class="eds-pill line sm st-del" data-del="${e.id}">${T('Delete from history', 'احذف من السجل')}</button></div>`; d.hidden = false;
  d.querySelector('[data-dclose]').addEventListener('click', () => { d.hidden = true; }); }
$('[data-detail]').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
$('[data-export]').addEventListener('click', () => { const b = new Blob([JSON.stringify({ exported: new Date().toISOString(), collections: cols, answers: hist.map(({ thumb, ...e }) => e) }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'draft-ai-history.json'; a.click(); });
$('[data-tofiles]').addEventListener('click', async () => { if (!window.EDCloud) return; try {
  await window.EDCloud.upload(new File([JSON.stringify({ collections: cols, answers: hist.map(({ thumb, ...e }) => e) })], 'draft-ai-history.json', { type: 'application/json' })); toast(T('Saved to your files.', 'اتحفظ في ملفاتك.')); }
  catch (e) { toast(e.message === 'unavailable' ? T('Cloud files are not switched on yet — use Export.', 'ملفات السحابة لسه ما اتفعّلتش — استخدم التصدير.') : T('Could not save. Try again.', 'الحفظ ما نجحش. جرّب تاني.')); } });

// Collections
let openCol = null;
function drawCols() {
  const box = $('[data-cols]');
  if (openCol) { const c = cols.find(x => x.id === openCol); if (!c) { openCol = null; return drawCols(); }
    const items = hist.filter(e => e.cols.includes(c.id));
    box.innerHTML = `<div class="st-colhead"><button type="button" class="pd-back" data-colback>${T('All collections', 'كل المجموعات')}</button><h2 dir="auto">${esc(c.name)}</h2>
      <span><button type="button" class="eds-pill line sm" data-colren="${c.id}">${T('Rename', 'غيّر الاسم')}</button><button type="button" class="eds-pill line sm" data-coldel="${c.id}">${T('Delete collection', 'احذف المجموعة')}</button></span></div>
      <div class="st-list">${items.length ? items.map(rowHtml).join('') : `<div class="edh-empty"><b>${T('This collection is empty', 'المجموعة دي فاضية')}</b><span>${T('Use “Add to collection” on any answer.', 'استخدم «أضف لمجموعة» على أي إجابة.')}</span></div>`}</div>`;
  } else box.innerHTML = `<div class="st-colgrid"><button type="button" class="st-col new" data-colnew><span>+</span><b>${T('New collection', 'مجموعة جديدة')}</b></button>` + cols.map(c => { const items = hist.filter(e => e.cols.includes(c.id));
      return `<button type="button" class="st-col" data-colopen="${c.id}"><span class="st-cover">${items.slice(0, 3).map(e => `<i dir="auto">${esc(e.prompt.slice(0, 50))}</i>`).join('')}</span><b dir="auto">${esc(c.name)}</b><small>${T(`${items.length} answers`, `${items.length} إجابة`)}</small></button>`; }).join('') + '</div>';
}
$('[data-cols]').addEventListener('click', ev => { const t = ev.target.closest('[data-colnew],[data-colopen],[data-colback],[data-colren],[data-coldel]'); if (!t) return; const d = t.dataset;
  if ('colnew' in d) { const n = prompt(T('Name the new collection', 'سمّي المجموعة الجديدة')); if (n && n.trim()) { cols.push({ id: uid(), name: n.trim().slice(0, 60) }); keep(CK, cols); } }
  if (d.colopen) openCol = d.colopen; if ('colback' in d) openCol = null;
  if (d.colren) { const c = cols.find(x => x.id === d.colren), n = prompt(T('New name', 'الاسم الجديد'), c.name); if (n && n.trim()) { c.name = n.trim().slice(0, 60); keep(CK, cols); } }
  if (d.coldel && confirm(T('Delete this collection? The answers stay in your history.', 'تحذف المجموعة؟ الإجابات هتفضل في السجل.'))) { cols = cols.filter(x => x.id !== d.coldel); hist.forEach(e => { e.cols = e.cols.filter(x => x !== d.coldel); }); keep(CK, cols); keep(HK, hist); openCol = null; }
  drawCols(); });

// phones: the settings open as a sheet from the prompt bar
const side = $('[data-side]');
$('[data-sideopen]').addEventListener('click', () => side.classList.add('open'));
$('[data-sideclose]').addEventListener('click', () => side.classList.remove('open'));
side.addEventListener('click', e => { if (e.target.closest('[data-model]') && innerWidth < 980) setTimeout(() => side.classList.remove('open'), 150); });

// start: the latest answers in the feed, from this browser
if (hist.length) { $('[data-empty]').hidden = true; feed.innerHTML = hist.slice(0, 6).map(e => turnHtml(e.prompt, e.thumb, [entryHtml(e)])).join(''); }
const q0 = new URLSearchParams(location.search).get('prompt'); if (q0) { promptEl.value = q0; grow(); }
showView(location.hash === '#history' ? 'history' : location.hash === '#collections' ? 'collections' : 'generate');
drawHistory(); drawCols(); cost();
})();
