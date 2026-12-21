// EffectDraft Draft AI — the prompt box on Home. The browser only talks to
// /api/ai/* on our own domain; the OpenRouter key stays a Worker secret.
// Models and today's remaining answers come from GET /api/ai/models; if the
// chosen model is busy the Worker switches to another free one and says so.
(() => {
'use strict';
const box = document.querySelector('[data-ai]');
if (!box) return;
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
const promptEl = box.querySelector('[data-ai-prompt]');
const modelsEl = box.querySelector('[data-ai-models]');
let model = 'openrouter/free';
const sendEl = box.querySelector('[data-ai-send]');
const metaEl = box.querySelector('[data-ai-meta]');
const resultEl = box.querySelector('[data-ai-result]');
const labelOf = {};
let configured = null;

function meta(remaining, limit) {
  if (configured === false) {
    metaEl.textContent = T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.');
    sendEl.disabled = true; promptEl.disabled = true;
    modelsEl.querySelectorAll('button').forEach(b => { b.disabled = true; });
    return;
  }
  if (remaining == null) { metaEl.textContent = T('Free models · if one is busy, Draft AI switches to another.', 'نماذج مجانية · لو واحد مشغول، Draft AI بيبدّل لغيره.'); return; }
  metaEl.textContent = T(remaining + ' of ' + limit + ' answers left today · renews at midnight UTC',
    'باقي ' + remaining + ' من ' + limit + ' إجابة النهاردة · بيتجدد نص الليل UTC');
}
fetch('/api/ai/models', { credentials: 'same-origin', cache: 'no-store' })
  .then(r => r.ok ? r.json() : null)
  .then(j => {
    if (!j) { metaEl.textContent = T('Draft AI could not load. Refresh the page.', 'Draft AI ما حملش. حدّث الصفحة.'); return; }
    configured = !!j.configured;
    model = j.default || 'openrouter/free';
    modelsEl.innerHTML = '';
    (j.models || []).forEach(m => {
      labelOf[m.id] = m.label;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'edh-ai-chip' + (m.id === model ? ' on' : '');
      b.dataset.model = m.id; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(m.id === model));
      b.title = m.label + ' · ' + (m.app || '');
      b.innerHTML = '<span class="edh-ai-dot" style="background:' + esc(m.color || '#74AAFF') + '"></span>' +
        '<span class="edh-ai-chip-t"><b>' + esc(m.app || m.label) + '</b><span>' +
        esc(m.label) + ' · ' + esc(AR ? (m.noteAr || m.note) : m.note) + '</span></span>';
      b.addEventListener('click', () => pick(m.id));
      modelsEl.appendChild(b);
    });
    meta(j.remainingToday, j.dailyLimit);
  })
  .catch(() => { metaEl.textContent = T('Draft AI could not load. Refresh the page.', 'Draft AI ما حملش. حدّث الصفحة.'); });

function show(html) { resultEl.hidden = false; resultEl.innerHTML = html; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function send() {
  const prompt = promptEl.value.trim();
  if (!prompt || sendEl.disabled) return;
  sendEl.disabled = true;
  const old = sendEl.innerHTML;
  sendEl.textContent = T('Thinking…', 'بيفكر…');
  show('<p class="edh-ai-wait">' + T('Draft AI is writing… free models can take a little while.',
    'Draft AI بيكتب… النماذج المجانية ممكن تاخد وقت شوية.') + '</p>');
  try {
    const r = await fetch('/api/ai/chat', { method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt, model }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.text) {
      const who = labelOf[j.model] || j.model;
      show('<div class="edh-ai-head"><b>Draft AI</b><span>' + esc(who) +
        (j.fellBack ? ' · ' + T('switched automatically, your pick was busy', 'اتبدّل تلقائيًا، اختيارك كان مشغول') : '') +
        '</span><button type="button" class="edh-btn ghost sm" data-ai-copy>' + T('Copy', 'انسخ') + '</button></div>' +
        '<div class="edh-ai-text">' + esc(j.text) + '</div>');
      const copy = resultEl.querySelector('[data-ai-copy]');
      if (copy) copy.addEventListener('click', () => {
        navigator.clipboard && navigator.clipboard.writeText(j.text);
        copy.textContent = T('Copied', 'اتنسخ');
      });
      meta(j.remainingToday, j.dailyLimit);
    } else {
      const msg = j.error === 'daily_limit'
        ? T('You have used today\u2019s Draft AI answers. They renew at midnight UTC.', 'خلصت إجابات Draft AI بتاعة النهاردة. بتتجدد نص الليل UTC.')
        : j.error === 'unverified'
          ? T('Confirm your email first, then Draft AI opens.', 'أكّد بريدك الأول، وبعدين Draft AI هيفتح.')
          : j.error === 'ai_not_configured'
            ? T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.')
            : T('Every free model is busy right now. Try again in a few minutes — today\u2019s limit was not used.',
                'كل النماذج المجانية مشغولة دلوقتي. جرّب بعد كام دقيقة — حد النهاردة ما اتخصمش.');
      show('<p class="edh-ai-wait">' + esc(msg) + '</p>');
      if (j.remainingToday != null) meta(j.remainingToday, j.dailyLimit);
      if (j.error === 'ai_not_configured') { configured = false; meta(null, null); }
    }
  } catch {
    show('<p class="edh-ai-wait">' + T('The connection dropped. Try again.', 'الاتصال وقع. جرّب تاني.') + '</p>');
  } finally {
    sendEl.innerHTML = old;
    if (configured !== false) sendEl.disabled = false;
  }
}
function pick(id) {
  model = id;
  modelsEl.querySelectorAll('.edh-ai-chip').forEach(b => {
    const on = b.dataset.model === id;
    b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on));
  });
}
box.querySelectorAll('[data-ai-starter]').forEach(b => b.addEventListener('click', () => {
  if (b.dataset.aiModel) pick(b.dataset.aiModel);
  promptEl.value = b.dataset.aiStarter; promptEl.focus();
}));
sendEl.addEventListener('click', send);
promptEl.addEventListener('keydown', e => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); }
});
})();
