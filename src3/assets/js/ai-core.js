// EffectDraft Draft AI — what the Home box and the Draft AI app share: sending a conversation and reading the answer
// as it is written, turning Markdown into safe HTML, reading pictures and files on this device, and saying what went
// wrong in plain words. The browser talks only to /api/ai/* on our own domain.
window.EDAI = (() => {
'use strict';
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- sending ----------
const SILENCE = 100000; // the server speaks at least this often, or the connection is lost
class AiError extends Error { constructor(code, info = {}) { super(code); this.code = code; this.info = info; } }

/**
 * Sends a conversation and reads the answer while it is written.
 * @param {{messages: {role: string, content: string, image?: string}[], model: string, length?: string, tone?: string, language?: string}} ask
 * @param {{ state?: (s: 'sent'|'search'|'thinking'|'switch') => void, sources?: (list: {title: string, url: string, site: string, date: string}[]) => void, start?: (head: object) => void, text?: (all: string) => void }} on
 * @param {AbortSignal} signal Stop
 * @returns {Promise<{text: string, cut: boolean, head: object, usage: object}>} rejects with AiError; an answer that
 *   lost its connection half way resolves with cut = true, so nothing that was written is thrown away
 */
async function send(ask, on, signal) {
  const lost = new AbortController();
  let timer = 0, text = '', head = null, end = null;
  const alive = () => { clearTimeout(timer); timer = setTimeout(() => lost.abort(), SILENCE); };
  const stop = () => lost.abort();
  signal.addEventListener('abort', stop, { once: true });
  try {
    alive();
    let r;
    try {
      r = await fetch('/api/ai/chat', { method: 'POST', credentials: 'same-origin', signal: lost.signal,
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...ask, stream: true }) });
    } catch { throw new AiError(signal.aborted ? 'stopped' : navigator.onLine === false ? 'offline' : 'network'); }
    if (!r.ok || !(r.headers.get('Content-Type') || '').includes('event-stream')) {
      const j = await r.json().catch(() => ({}));
      throw new AiError(j.error || 'ai_unavailable', j);
    }
    const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        alive(); rest += value;
        const parts = rest.split('\n\n'); rest = parts.pop();
        for (const p of parts) {
          const event = (/^event: (.*)$/m.exec(p) || [])[1], data = JSON.parse((/^data: (.*)$/m.exec(p) || [])[1] || '{}');
          if (event === 'text') { text += data.t; on.text?.(text); }
          else if (event === 'start') { head = data; on.start?.(data); }
          else if (event === 'sources') on.sources?.(data.list);
          else if (event === 'end' || event === 'fail') end = { ok: event === 'end', ...data };
          else on.state?.(event === 'wait' ? 'sent' : event);
        }
      }
    } catch { if (!text) throw new AiError(signal.aborted ? 'stopped' : 'network'); }
    if (end && !end.ok) throw new AiError(end.error, end);
    if (!text) throw new AiError(signal.aborted ? 'stopped' : 'network');
    return { text: text.trim(), cut: end ? end.cut : true, stopped: signal.aborted, head: head || {}, usage: end };
  } finally { clearTimeout(timer); signal.removeEventListener('abort', stop); }
}
const about = () => fetch('/api/ai/models', { credentials: 'same-origin', cache: 'no-store' }).then(async r => {
  if (r.ok) return r.json();
  const j = await r.json().catch(() => ({})); throw new AiError(j.error || 'network', j);
});

/** What to tell the person. Every cause has its own words: "busy" is said only when the models are busy. */
function errorText(code, info = {}) {
  const say = {
    stopped: () => T('You stopped this answer.', 'إنت وقّفت الإجابة دي.'),
    offline: () => T('You are offline. Your message is kept: send it again when the internet is back.', 'مفيش إنترنت. رسالتك محفوظة، ابعتها تاني لما النت يرجع.'),
    network: () => T('The connection dropped before the answer came. Your message is kept.', 'الاتصال وقع قبل ما الإجابة توصل. رسالتك محفوظة.'),
    signin: () => T('Your session ended. Sign in, then send your message again. It is kept here.', 'جلستك انتهت. سجّل دخولك وابعت رسالتك تاني، هي محفوظة هنا.'),
    unverified: () => T('Confirm your email first, then Draft AI opens.', 'أكّد بريدك الأول، وبعدين Draft AI هيفتح.'),
    daily_limit: () => T('You have used today’s free answers. They renew at midnight UTC.', 'خلصت إجاباتك المجانية النهاردة. بتتجدد نص الليل بتوقيت UTC.'),
    locked: () => info.retryAfter > 60 ? T('Too many tries today. Try again in an hour.', 'محاولات كتير النهاردة. جرّب بعد ساعة.') : T('That was a lot of messages in one minute. Try again in a minute.', 'رسايل كتير في دقيقة واحدة. جرّب بعد دقيقة.'),
    prompt_too_long: () => T(`This message is too long. The most is ${(info.maxChars || 60000).toLocaleString('en')} characters, files included.`, `الرسالة دي طويلة زيادة. الأقصى ${(info.maxChars || 60000).toLocaleString('en')} حرف بالملفات.`),
    prompt_required: () => T('Write a message first.', 'اكتب رسالة الأول.'),
    image_invalid: () => T('That picture could not be used. Try a PNG, JPG or WebP.', 'الصورة دي ما نفعتش. جرّب PNG أو JPG أو WebP.'),
    ai_not_configured: () => T('Draft AI is not switched on yet.', 'Draft AI لسه ما اشتغلش.'),
    ai_setup: () => T('Draft AI has a problem on our side, not yours. This was not counted.', 'في مشكلة عندنا في Draft AI، مش من عندك. دي ما اتحسبتش.'),
    ai_shared_limit: () => T('Draft AI’s free answers for everyone are used up today. They renew at midnight UTC. This was not counted.', 'إجابات Draft AI المجانية لكل الناس خلصت النهاردة. بتتجدد نص الليل بتوقيت UTC. دي ما اتحسبتش.'),
    ai_busy: () => T('The free models are busy right now. Try again in a minute. This was not counted.', 'النماذج المجانية مشغولة دلوقتي. جرّب بعد دقيقة. دي ما اتحسبتش.'),
  }[code];
  return say ? say() : T('No model answered this time. Try again. This was not counted.', 'مفيش نموذج رد المرة دي. جرّب تاني. دي ما اتحسبتش.');
}

// ---------- Markdown to safe HTML ----------
// Everything is escaped first; only the tags written here come out. Links open in a new tab and only http(s) ones are links.
function inline(s) {
  const kept = [], keep = html => `\u0000${kept.push(html) - 1}\u0000`;
  return esc(s.replace(/\u0000/g, ''))
    .replace(/`([^`]+)`/g, (_, c) => keep('<code dir="ltr">' + c + '</code>'))
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, t, u) => keep(`<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">`) + t + '</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?])/g, (_, a, u) => a + keep(`<a href="${u}" target="_blank" rel="noopener noreferrer nofollow">${u}</a>`))
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/~~(.+?)~~/g, '<s>$1</s>')
    .replace(/(^|[^*\w])\*([^*\s](?:[^*]*[^*\s])?)\*(?![*\w])/g, '$1<i>$2</i>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => kept[i]);
}
/** The direction of a block by its first letter: dir="auto" does not look inside the items of a list or a table. */
const dirOf = s => { const m = /[A-Za-z\u00c0-\u024f\u0590-\u08ff\ufb1d-\ufefc]/.exec(s.replace(/`[^`]*`|https?:\S+/g, '')); return m ? (m[0] > '\u0589' ? 'rtl' : 'ltr') : AR ? 'rtl' : 'ltr'; };
const cells = l => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
function format(text) {
  const lines = String(text).split('\n'), out = [], lists = [];
  const closeTo = n => { while (lists.length > n) out.push('</li></' + lists.pop().tag + '>'); };
  let gap = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i], l = line.trim();
    let m;
    if ((m = l.match(/^(`{3,}|~{3,})\s*([\w+#.-]*)/))) {
      const code = []; while (++i < lines.length && !lines[i].trim().startsWith(m[1])) code.push(lines[i]);
      closeTo(0);
      out.push(`<div class="ai-code" dir="ltr"><div class="ai-codeh"><span>${esc(m[2] || T('Code', 'كود'))}</span><button type="button" data-code-copy>${T('Copy', 'انسخ')}</button></div><pre><code>${esc(code.join('\n'))}</code></pre></div>`);
      continue;
    }
    if (!l) { gap = true; continue; }
    if ((m = line.match(/^(\s*)(?:([-*•+])|(\d{1,3})[.)])\s+(.*)/)) && !/^([-*_])(\s*\1){2,}$/.test(l)) {
      const deep = m[1].replace(/\t/g, '    ').length, tag = m[2] ? 'ul' : 'ol';
      while (lists.length && deep < lists.at(-1).deep) closeTo(lists.length - 1);
      if (lists.length && deep < lists.at(-1).deep + 2) {
        if (lists.at(-1).tag === tag) out.push('</li>'); else closeTo(lists.length - 1);
      }
      if (!lists.length || deep >= lists.at(-1).deep + 2 || lists.at(-1).tag !== tag) { out.push(tag === 'ol' ? `<ol dir="${dirOf(m[4])}" start="${+m[3]}">` : `<ul dir="${dirOf(m[4])}">`); lists.push({ tag, deep }); }
      out.push('<li>' + inline(m[4])); gap = false; continue;
    }
    if (lists.length && /^\s{2,}/.test(line)) { out.push((gap ? '<br><br>' : '<br>') + inline(l)); gap = false; continue; }
    closeTo(0); gap = false;
    if ((m = l.match(/^(#{1,6})\s+(.*)/))) { const h = m[1].length < 3 ? 'h3' : 'h4'; out.push(`<${h} dir="auto">${inline(m[2].replace(/\s+#+$/, ''))}</${h}>`); continue; }
    if (/^([-*_])(\s*\1){2,}$/.test(l)) { out.push('<hr>'); continue; }
    if (l.startsWith('>')) {
      const q = [l]; while (i + 1 < lines.length && lines[i + 1].trim().startsWith('>')) q.push(lines[++i].trim());
      out.push('<blockquote dir="auto">' + q.map(x => inline(x.replace(/^>\s?/, ''))).join('<br>') + '</blockquote>'); continue;
    }
    if (l.includes('|') && /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/.test((lines[i + 1] || '').trim()) && (lines[i + 1] || '').includes('-')) {
      const rows = [cells(l)]; i++;
      while (i + 1 < lines.length && lines[i + 1].includes('|') && lines[i + 1].trim()) rows.push(cells(lines[++i]));
      const row = (r, t) => '<tr>' + rows[0].map((_, k) => `<${t}><span dir="auto">${inline(r[k] || '')}</span></${t}>`).join('') + '</tr>';
      out.push(`<div class="ai-table"><table dir="${dirOf(rows[0].join(' '))}"><thead>${row(rows[0], 'th')}</thead><tbody>${rows.slice(1).map(r => row(r, 'td')).join('')}</tbody></table></div>`); continue;
    }
    const p = [l];
    while (i + 1 < lines.length && lines[i + 1].trim() && !/^\s*([-*•+]\s|\d{1,3}[.)]\s|#{1,6}\s|>|`{3}|~{3}|\|)/.test(lines[i + 1])) p.push(lines[++i].trim());
    out.push('<p dir="auto">' + p.map(inline).join('<br>') + '</p>');
  }
  closeTo(0);
  return out.join('');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-code-copy]'); if (b) copy(b.closest('.ai-code').querySelector('code').textContent, b); });
/** Copies text; the button says so only when it really happened. */
async function copy(text, button) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; } a.remove();
  }
  const label = button.querySelector('[data-l]') || button, before = button.dataset.was || label.textContent;
  button.dataset.was = before; label.textContent = ok ? T('Copied', 'اتنسخ') : T('Could not copy', 'ما اتنسخش');
  clearTimeout(button.copyTimer); button.copyTimer = setTimeout(() => { label.textContent = before; }, 1600);
}

// ---------- pictures and files, read on this device ----------
const PICTURE = /\.(png|jpe?g|webp|gif|bmp|avif|heic|heif)$/i;
const isPicture = f => /^image\//.test(f.type) && f.type !== 'image/svg+xml' || PICTURE.test(f.name || '');
/** A picture at most `side` px long, as JPEG on white (a clear background would turn black). */
async function readPicture(blob, side = 1280) {
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const draw = (s, q) => { const k = Math.min(1, s / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
    let q = .85, data = draw(side, q); while (data.length > 1400000 && q > .4) data = draw(side, q -= .15);
    return { image: data, thumb: draw(200, .75) };
  } catch { throw new AiError('image_invalid'); } finally { URL.revokeObjectURL(url); }
}
const TEXT = /\.(txt|md|markdown|csv|tsv|srt|vtt|json|xml|html?|css|m?js|jsx|tsx?|py|c|h|cpp|hpp|cs|java|kt|swift|go|rs|rb|php|sql|sh|ps1|ya?ml|ini|toml|log|svg|fountain)$/i;
const FILE_CHARS = 40000;
/** The words of a text file or a PDF. Rejects with a sentence that can be shown. */
async function readFile(f) {
  const no = (en, ar) => { throw new Error(T(en, ar)); };
  let text = '';
  if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') {
    try {
      const lib = await import('../vendor/pdfjs/pdf.min.mjs');
      lib.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.mjs', SELF).href;
      const doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()), isEvalSupported: false }).promise;
      for (let i = 1; i <= doc.numPages && text.length <= FILE_CHARS; i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        text += c.items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('') + '\n\n';
      }
      doc.destroy?.();
    } catch { no('This PDF could not be opened. It may be locked or damaged.', 'الـ PDF ده ما اتفتحش. ممكن يكون مقفول أو فيه مشكلة.'); }
    if (!text.trim()) no('This PDF is pictures only, with no text to read. Send a picture of the page instead.', 'الـ PDF ده صور بس ومفيهوش كلام يتقري. ابعت صورة للصفحة بداله.');
  } else if (TEXT.test(f.name) || /^text\//.test(f.type)) {
    if (f.size > 20e6) no('This file is too big to read here.', 'الملف ده كبير زيادة على القراية هنا.');
    text = await f.text();
    if (text.includes('\u0000')) no('This file is not text.', 'الملف ده مش نص.');
  } else no('Draft AI reads pictures, PDFs and text files. Save this one as a PDF, then add it.', 'Draft AI بيقرا الصور وملفات PDF والنصوص. احفظ الملف ده PDF وبعدين ضيفه.');
  text = text.trim();
  if (!text) no('This file is empty.', 'الملف ده فاضي.');
  return { name: f.name, text: text.slice(0, FILE_CHARS), cut: text.length > FILE_CHARS };
}
const SELF = document.currentScript.src;
/** A message with its files, the way the model gets it. */
const compose = (prompt, files = []) => [...files.map(f => `File: ${f.name}${f.cut ? ' (only the beginning)' : ''}\n"""\n${f.text}\n"""`), prompt].filter(Boolean).join('\n\n');

/** Grows a text box with its words. */
const grow = (el, max = 220) => { el.style.height = 'auto'; el.style.height = Math.min(max, el.scrollHeight) + 'px'; };
/** Enter sends and Shift+Enter is a new line; on a touch keyboard Enter is a new line and the button sends. */
const wantsSend = e => e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229 && (e.ctrlKey || e.metaKey || !matchMedia('(pointer: coarse)').matches);

return { T, AR, esc, send, about, errorText, format, copy, isPicture, readPicture, readFile, compose, grow, wantsSend };
})();
