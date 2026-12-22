// Draft AI on the server (docs/draft-ai.md). The browser talks only to /api/ai/*; the OpenRouter key is a Worker
// secret. This file knows nothing about sessions: the Worker passes in who is asking.
//
// Rules learnt from the first version, where most messages failed:
//  - OpenRouter refuses a request that lists more than 3 models, so models go out in groups of 3, and at most two
//    groups are tried: every request, even a failed one, counts against the account's shared daily allowance.
//  - "Auto" is our own order. OpenRouter's free router also picks models that rank or call tools and cannot talk.
//  - A model that thinks first can use up a small token allowance before it writes a word, so the allowance is wide.
//  - The answer is streamed, so nobody waits in front of an empty box.

const UPSTREAM = 'https://openrouter.ai/api/v1';
export const AI_DAILY_LIMIT = 20;
export const LIMITS = Object.freeze({ lastMessage: 60000, conversation: 120000, messages: 60, images: 2, imageChars: 1500000 });
// tries, answered or not: a stopped or failed answer is given back, so without this one person could use up the allowance everyone shares
const TRIES_A_DAY = 60;
const MAX_MODELS_PER_REQUEST = 3, MAX_GROUPS = 2, MAX_TOKENS = 8000;
const WAIT = { headers: 30000, firstWord: 60000, betweenWords: 45000 };

// In the order Auto tries them. `vision`: reads pictures.
export const AI_MODELS = [
  { id: 'google/gemma-4-31b-it:free', label: 'Gemma 4 31B', color: '#39C9D6', vision: true,
    note: 'Arabic, captions and pictures', noteAr: 'عربي وكابشن وصور' },
  { id: 'nvidia/nemotron-3-ultra-550b-a55b:free', label: 'Nemotron 3 Ultra 550B', color: '#F0A34A',
    note: 'Long, careful answers', noteAr: 'إجابات طويلة ومظبوطة' },
  { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3', color: '#F8D5CF',
    note: 'Notes, summaries and plans', noteAr: 'ملاحظات وتلخيص وخطط' },
  { id: 'nvidia/nemotron-3.5-super-vl:free', label: 'Nemotron 3.5 Super VL', color: '#FF5A4E', vision: true,
    note: 'Pictures and documents', noteAr: 'صور ومستندات' },
  { id: 'nvidia/nemotron-3.5-lightning:free', label: 'Nemotron 3.5 Lightning', color: '#E4F25A',
    note: 'Quick answers', noteAr: 'إجابات سريعة' },
  { id: 'recursive/flint-v1.1:free', label: 'Flint 1.1', color: '#9DB4FF',
    note: 'Code', noteAr: 'كود' },
];
const AUTO = { id: 'auto', label: 'Auto', color: '#74AAFF', vision: true,
  note: 'Picks a free model, and switches if one is busy', noteAr: 'بيختار نموذج مجاني، وبيبدّل لو واحد مشغول' };

const SYSTEM = 'You are Draft AI, the assistant inside EffectDraft, a family of creative apps. ' +
  'On the web today: QuickDraft (posts, flyers, resizing), FotoDraft (photo editing in layers), PDFDraft (merge, sign, organise and convert PDFs), Draft Fonts, and Draft AI. ' +
  'For Windows, coming soon: FilmDraft Pro (video editing), MotionDraft Pro (motion graphics), AudioDraft, VectorDraft, LayoutDraft and others. ' +
  'Help with creative work: ideas, scripts, captions, titles, plans, explanations and code. ' +
  'Answer in the language and dialect of the latest message, unless told otherwise below. ' +
  'Start with the answer itself, with no preamble about what you are going to do. Be clear and practical. Use Markdown: short headings, lists and tables only where they help. ' +
  'Say plainly when you do not know or cannot do something. You cannot open links, search the web, make pictures or change the user\u2019s files; describe the steps instead.';
const STYLE = {
  length: { short: 'Keep the answer short.', detailed: 'Answer in detail, with steps.' },
  tone: { friendly: 'Use a warm, friendly tone.', formal: 'Use a formal, professional tone.', creative: 'Be bold and creative.' },
  language: { ar: 'Answer in Arabic.', en: 'Answer in English.' },
};
const systemPrompt = (body, now = new Date()) => [SYSTEM, `Today is ${now.toISOString().slice(0, 10)}.`,
  ...Object.entries(STYLE).map(([k, v]) => Object.hasOwn(v, body[k]) ? v[body[k]] : '')].filter(Boolean).join('\n');

// ---------- the day's count ----------
const dayKey = (userId, d = new Date()) => `draftai:${userId}:${d.toISOString().slice(0, 10)}`;
export const resetsAt = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)).toISOString();
const usageOut = (owner, used) => owner
  ? { dailyLimit: null, usedToday: 0, remainingToday: null, resetsAt: resetsAt() }
  : { dailyLimit: AI_DAILY_LIMIT, usedToday: used, remainingToday: Math.max(0, AI_DAILY_LIMIT - used), resetsAt: resetsAt() };
async function usage(env, u, owner) {
  if (owner) return usageOut(true, 0);
  const row = await env.DB.prepare('SELECT count FROM rate_limits WHERE key=?').bind(dayKey(u.id)).first().catch(() => null);
  return usageOut(false, row ? Math.min(AI_DAILY_LIMIT, row.count) : 0);
}
/** Takes one of today's answers. Returns null when none is left. */
async function reserve(env, u, key) {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    'INSERT INTO rate_limits (key, count, window_start, locked_until) VALUES (?, 1, ?, 0) ' +
    'ON CONFLICT(key) DO UPDATE SET count = count + 1 WHERE rate_limits.count < ? RETURNING count')
    .bind(key, now, AI_DAILY_LIMIT).first();
  if (row) await env.DB.prepare("DELETE FROM rate_limits WHERE key LIKE 'draftai:%' AND window_start < ?")
    .bind(now - 2 * 86400).run().catch(() => {});
  return row;
}
const refund = (env, key) => env.DB.prepare('UPDATE rate_limits SET count = MAX(0, count - 1) WHERE key=?').bind(key).run().catch(() => {});

// ---------- which models are really there ----------
// Free models come and go. OpenRouter's public list is read at most once an hour; if it cannot be read, ours is used.
let live = { at: 0, ids: null, spare: [] };
const NOT_FOR_TALKING = /guard|safety|moderat|rerank|embed|decider|toolcall|classif|router|raven|span-|scor/i;
export function readCatalogue(list) {
  const free = (Array.isArray(list) ? list : []).filter(m => m && typeof m.id === 'string' && m.id.endsWith(':free'));
  const spare = free.filter(m => !NOT_FOR_TALKING.test(m.id) && (m.context_length || 0) >= 32000 &&
      (m.architecture?.output_modalities || ['text']).join() === 'text')
    .map(m => ({ id: m.id, label: String(m.name || m.id).replace(/^[^:]+:\s*/, '').replace(/\s*\(free\)$/i, ''), color: '#74AAFF',
      vision: (m.architecture?.input_modalities || []).includes('image'), note: 'Free model', noteAr: 'نموذج مجاني' }));
  return { ids: new Set(free.map(m => m.id)), spare };
}
async function models() {
  if (Date.now() - live.at > 3600e3) {
    const got = await fetch(UPSTREAM + '/models', { signal: AbortSignal.timeout(4000) })
      .then(r => r.ok ? r.json() : null).catch(() => null);
    const c = readCatalogue(got?.data);
    // an unreadable list is asked for again in five minutes
    live = c.ids.size ? { at: Date.now(), ...c } : { ...live, at: Date.now() - 3300e3 };
  }
  if (!live.ids) return AI_MODELS;
  const known = AI_MODELS.filter(m => live.ids.has(m.id));
  if (known.length >= 3 && known.some(m => m.vision)) return known;
  return [...known, ...live.spare.filter(s => !known.some(k => k.id === s.id)).slice(0, 6 - known.length)];
}
// How much is left today on the OpenRouter account, which every user shares.
let shared = { at: 0, v: null };
async function sharedAllowance(env) {
  if (Date.now() - shared.at < 60000) return shared.v;
  const j = await fetch(UPSTREAM + '/key', { headers: { Authorization: 'Bearer ' + env.OPENROUTER_API_KEY }, signal: AbortSignal.timeout(3000) })
    .then(r => r.ok ? r.json() : null).catch(() => null);
  const d = j?.data?.free_model_daily_requests;
  shared = { at: Date.now(), v: d && Number.isFinite(d.limit) ? { limit: d.limit, remaining: d.remaining } : null };
  return shared.v;
}
export function forgetCaches() { live = { at: 0, ids: null, spare: [] }; shared = { at: 0, v: null }; }

/**
 * The order to try: the pick first, then the rest; with a picture, only models that read pictures. In groups of 3.
 * `avoid` goes last: two answers side by side should come from two models.
 */
export function plan(list, pick, hasImage, avoid = '') {
  const can = hasImage ? list.filter(m => m.vision) : list;
  const able = [...can.filter(m => m.id !== avoid), ...can.filter(m => m.id === avoid)];
  const first = able.find(m => m.id === pick);
  const order = first ? [first, ...able.filter(m => m !== first)] : able;
  const groups = [];
  for (let i = 0; i < order.length && groups.length < MAX_GROUPS; i += MAX_MODELS_PER_REQUEST)
    groups.push(order.slice(i, i + MAX_MODELS_PER_REQUEST).map(m => m.id));
  return { requested: first ? first.id : 'auto', groups };
}
const bare = id => String(id || '').replace(/:.*$/, '');
/** The answering model by our own id: OpenRouter may answer without ":free" or with a date at the end. */
const known = (list, id) => list.find(m => m.id === id) || list.find(m => bare(id).startsWith(bare(m.id)));

// ---------- the conversation ----------
const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
/** Checks and trims what the page sent. Returns { messages, hasImage } or { error, … }. */
export function readConversation(body) {
  const raw = Array.isArray(body.messages) ? body.messages
    : typeof body.prompt === 'string' ? [{ role: 'user', content: body.prompt, image: body.image }] : [];
  let list = [];
  for (const m of raw.slice(-LIMITS.messages)) {
    if (!m || typeof m.content !== 'string' || !['user', 'assistant'].includes(m.role)) return { error: 'invalid' };
    const content = m.content.trim(), image = m.role === 'user' && m.image ? m.image : '';
    if (image && (typeof image !== 'string' || image.length > LIMITS.imageChars || !IMAGE.test(image))) return { error: 'image_invalid' };
    if (content || image) list.push({ role: m.role, content, image });
  }
  const last = list.at(-1);
  if (!last || last.role !== 'user') return { error: 'prompt_required' };
  if (last.content.length > LIMITS.lastMessage) return { error: 'prompt_too_long', maxChars: LIMITS.lastMessage };
  // the oldest messages go first when the conversation is long; the latest always stays
  let room = LIMITS.conversation - last.content.length, from = list.length - 1;
  while (from > 0 && room - list[from - 1].content.length >= 0) room -= list[--from].content.length;
  list = list.slice(from);
  while (list[0].role !== 'user') list = list.slice(1);
  let pictures = 0;
  const messages = [];
  for (const m of [...list].reverse()) {
    const show = m.image && pictures < LIMITS.images;
    if (show) pictures++;
    messages.unshift({ role: m.role, content: show
      ? [{ type: 'text', text: m.content || 'Describe this picture.' }, { type: 'image_url', image_url: { url: m.image } }]
      : m.content || '(a picture)' });
  }
  return { messages, hasImage: pictures > 0 };
}

// ---------- reading OpenRouter ----------
/** Yields the JSON of each "data:" line of an event stream; comments and [DONE] are skipped. */
export async function* events(stream, idle) {
  const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  try {
    for (;;) {
      const { done, value } = await within(reader.read(), idle());
      rest += done ? '\n' : value;
      const lines = rest.split(/\r?\n/);
      rest = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') return;
        if (!data) continue;
        try { yield JSON.parse(data); } catch { /* a broken line is not worth losing the answer for */ }
      }
      if (done) return;
    }
  } finally { reader.cancel().catch(() => {}); }
}
function within(promise, ms) {
  let t;
  return Promise.race([promise, new Promise((_, no) => { t = setTimeout(() => no(new Error('timeout')), ms); })]).finally(() => clearTimeout(t));
}
/** Some models write their thinking inside the answer. Returns a filter that lets only the answer through. */
export function withoutThinking() {
  let state = 'start', held = '';
  return piece => {
    if (state === 'open') return piece;
    held += piece;
    if (state === 'start') {
      const t = held.trimStart();
      if (!t || '<think>'.startsWith(t.slice(0, 7)) && t.length < 7) return '';
      if (!t.startsWith('<think>')) { state = 'open'; return held; }
      state = 'thinking';
    }
    const end = held.indexOf('</think>');
    if (end < 0) return '';
    state = 'open';
    return held.slice(end + 8).trimStart();
  };
}
/** What an upstream error means for the person, and whether another group of models could still help. */
export function explain(status, message = '', headers = new Headers()) {
  if (status === 401 || status === 402) return { error: 'ai_setup', stop: true };
  if (status === 429 && /per-day|per day|daily/i.test(message)) return { error: 'ai_shared_limit', stop: true };
  if (status === 429 && /per-min|per minute/i.test(message)) {
    const reset = Number(headers.get('X-RateLimit-Reset'));
    return { error: 'ai_busy', stop: true, retryAfter: reset > Date.now() ? Math.min(60, Math.ceil((reset - Date.now()) / 1000)) : 60 };
  }
  return { error: status === 429 ? 'ai_busy' : 'ai_unavailable', stop: false, retryAfter: 30 };
}

/**
 * Asks the groups in turn and yields: { type: 'thinking' }, { type: 'switch' }, { type: 'start', model },
 * { type: 'text', text }, then { type: 'end', cut } or { type: 'fail', error, … }.
 */
async function* generate(env, groups, messages, signal) {
  let why = { error: 'ai_unavailable' };
  for (const [n, group] of groups.entries()) {
    if (n) yield { type: 'switch' };
    const stop = new AbortController(), onStop = () => stop.abort();
    if (signal.aborted) return;
    signal.addEventListener('abort', onStop, { once: true });
    let wrote = false, told = false;
    try {
      const r = await within(fetch(UPSTREAM + '/chat/completions', {
        method: 'POST', signal: stop.signal,
        headers: { Authorization: 'Bearer ' + env.OPENROUTER_API_KEY, 'Content-Type': 'application/json',
          'HTTP-Referer': 'https://effectdraft.com', 'X-Title': 'EffectDraft Draft AI' },
        body: JSON.stringify({ model: group[0], models: group, messages, stream: true, max_tokens: MAX_TOKENS, temperature: 0.7, reasoning: { effort: 'low' } }),
      }), WAIT.headers);
      if (!r.ok || !r.body) {
        const message = (await r.json().catch(() => null))?.error?.message || '';
        console.error('draft ai', r.status, message.slice(0, 200));
        why = explain(r.status, message, r.headers);
        if (why.stop) break;
        continue;
      }
      const clean = withoutThinking(), since = Date.now();
      let finish = '';
      for await (const c of events(r.body, () => wrote ? WAIT.betweenWords : Math.max(1, since + WAIT.firstWord - Date.now()))) {
        if (c.error) {
          console.error('draft ai stream', c.error.code, String(c.error.message || '').slice(0, 200));
          why = explain(Number(c.error.code) || 502, String(c.error.message || ''));
          finish = 'error'; break;
        }
        const choice = c.choices?.[0];
        if (!choice) continue;
        const text = clean(choice.delta?.content || '');
        if (text && (wrote || text.trim())) {
          if (!wrote) { wrote = true; yield { type: 'start', model: c.model }; }
          yield { type: 'text', text };
        } else if (!wrote && !told && (choice.delta?.reasoning || choice.delta?.content)) { told = true; yield { type: 'thinking' }; }
        finish = choice.finish_reason || finish;
      }
      if (wrote) { yield { type: 'end', cut: finish !== 'stop' }; return; }
      if (why.stop) break;
    } catch (e) {
      if (signal.aborted) return;
      console.error('draft ai', e && e.message);
      if (wrote) { yield { type: 'end', cut: true }; return; } // what arrived is kept; the page offers Continue
      why = { error: 'ai_busy', retryAfter: 30 };
    } finally { signal.removeEventListener('abort', onStop); stop.abort(); }
  }
  yield { type: 'fail', error: why.error, retryAfter: why.retryAfter };
}

// ---------- routes ----------
/**
 * GET /api/ai/models, POST /api/ai/chat.
 * @param {{ u: {id: string}, owner: boolean }} who
 * @param {{ json: Function, rateLimit: Function, headers: Record<string,string> }} site
 */
export async function handleAi(req, env, ctx, path, body, who, site) {
  const { u, owner } = who, { json } = site, configured = !!env.OPENROUTER_API_KEY;
  if (path === '/api/ai/models' && req.method === 'GET') {
    const [list, use, account] = await Promise.all([configured ? models() : AI_MODELS, usage(env, u, owner), configured ? sharedAllowance(env) : null]);
    return json({ configured, models: [AUTO, ...list], default: 'auto', limits: { message: LIMITS.lastMessage }, ...use,
      sharedOut: account ? account.remaining <= 0 : false, ...(owner && account ? { account } : {}) });
  }
  if (path !== '/api/ai/chat' || req.method !== 'POST') return json({ error: 'not_found' }, 404);
  if (!configured) return json({ error: 'ai_not_configured' }, 503);
  const talk = readConversation(body);
  if (talk.error) return json(talk, 400);
  if (!await site.rateLimit(env, 'draftai-min:' + u.id, owner ? 30 : 12, 60, 60)) return json({ error: 'locked', retryAfter: 60 }, 429);
  if (!owner && !await site.rateLimit(env, 'draftai-day:' + u.id, TRIES_A_DAY, 86400, 3600)) return json({ error: 'locked', retryAfter: 3600 }, 429);
  const list = await models(), { requested, groups } = plan(list, body.model, talk.hasImage, String(body.avoid || ''));
  if (!groups.length) return json({ error: 'ai_unavailable' }, 503);
  const key = dayKey(u.id);
  let used = 0;
  if (!owner) {
    const row = await reserve(env, u, key);
    if (!row) return json({ error: 'daily_limit', ...(await usage(env, u, owner)) }, 429);
    used = row.count;
  }
  const messages = [{ role: 'system', content: systemPrompt(body) }, ...talk.messages];
  const stop = new AbortController();
  let wrote = false, answered = '';
  const started = e => { wrote = true; const m = known(list, e.model); answered = m ? m.id : String(e.model || '');
    return { model: answered, label: m ? m.label : answered, requestedModel: requested, fellBack: requested !== 'auto' && answered !== requested }; };
  // an answer that never came is not counted
  const settle = async () => { if (owner || wrote) return usageOut(owner, used); await refund(env, key); return usageOut(owner, used - 1); };

  if (body.stream !== true) {
    let text = '', head = {}, end = {};
    for await (const e of generate(env, groups, messages, stop.signal)) {
      if (e.type === 'start') head = started(e); else if (e.type === 'text') text += e.text; else end = e;
    }
    const use = await settle();
    return wrote ? json({ ok: true, text: text.trim(), ...head, cut: !!end.cut, ...use })
      : json({ error: end.error || 'ai_unavailable', retryAfter: end.retryAfter, ...use }, 502);
  }

  const { readable, writable } = new TransformStream(), out = writable.getWriter(), enc = new TextEncoder();
  const say = (event, data) => out.write(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
  // the page went away or pressed Stop: stop the model too
  const gone = () => stop.abort();
  out.closed.catch(gone);
  req.signal?.addEventListener('abort', gone, { once: true });
  const run = (async () => {
    let end = null;
    try {
      say('wait', {}).catch(gone); // the page knows at once that the message arrived
      for await (const e of generate(env, groups, messages, stop.signal)) {
        if (e.type === 'start') await say('start', started(e));
        else if (e.type === 'text') await say('text', { t: e.text });
        else if (e.type === 'end' || e.type === 'fail') end = e;
        else await say(e.type, {});
      }
    } catch { gone(); }
    const use = await settle();
    try {
      if (end) await say(end.type === 'end' ? 'end' : 'fail', { ...(end.type === 'end' ? { cut: end.cut } : { error: end.error, retryAfter: end.retryAfter }), ...use });
      await out.close();
    } catch { /* nobody is listening any more */ }
  })();
  ctx.waitUntil(run);
  return new Response(readable, { headers: { ...site.headers, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'" } });
}
