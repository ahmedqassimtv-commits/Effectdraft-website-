// Speaking to Draft AI: what language is this, and what was said. Nobody picks a language: the recording itself decides.
// Whisper large v3 turbo on Cloudflare names the language of any recording. It is weak in spoken Egyptian Arabic, where the
// browser's own service is stronger but has to be told the language first. So the page asks here for the language, lets the
// browser write in it, and uses the words from here when the browser has none.
// Nothing is kept: the recording lives only for the length of the request.
const MODEL = '@cf/openai/whisper-large-v3-turbo';
export const VOICE = Object.freeze({ chars: 1600000, perMinute: 20, perDay: 150, everybody: 900 });
// One plain sentence in the dialect keeps the answer in it; without it the words come back as formal Arabic.
const PROMPT = { ar: 'كلام عادي بالعامية المصرية.' };
// what a line of silence or music tends to be turned into
const NOISE = /^[\s.…،,!?؟-]*(?:thank you|thanks for watching|you|bye|شكرا|شكرًا|شكرا للمشاهدة|اشتركوا في القناة|ترجمة نانسي قنقر)?[\s.…،,!?؟-]*$/i;

const code = v => /^[a-z]{2,3}$/.test(v) ? v : '';

/**
 * @param {{ audio: string, language?: string, wrote?: string, near?: string[], probe?: boolean }} body
 *   language: already known; wrote: the browser has written it in this language; near: languages this person reads.
 * @returns {Promise<{language: string, text: string}|{error: string}>}
 */
export async function hear(ai, body) {
  const audio = typeof body.audio === 'string' ? body.audio : '';
  if (audio.length < 400 || audio.length > VOICE.chars || !/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) return { error: 'invalid' };
  const run = extra => ai.run(MODEL, { audio, task: 'transcribe', vad_filter: true, ...extra });
  const near = (Array.isArray(body.near) ? body.near : []).map(x => code(String(x).slice(0, 3))).filter(Boolean).slice(0, 6), wrote = code(String(body.wrote || ''));
  let language = code(String(body.language || '')), out = null;
  if (!language) {
    out = await run({});
    language = code(String(out?.transcription_info?.language || '').toLowerCase());
    // a short or noisy recording is a guess: one of the languages this person uses is likelier than a stranger to them
    if (near.length && !near.includes(language) && !(out?.transcription_info?.language_probability >= .75)) { language = near[0]; out = null; }
    if (!language) return { language: near[0] || 'en', text: '' };
    if (body.probe === true || wrote === language) return { language, text: '' };
  }
  if (!out || PROMPT[language]) out = await run({ language, ...(PROMPT[language] ? { initial_prompt: PROMPT[language] } : {}) });
  const text = String(out?.text || '').replace(/\s+/g, ' ').trim();
  return { language, text: NOISE.test(text) || text === PROMPT[language] ? '' : text };
}

/** POST /api/ai/voice */
export async function handleVoice(req, env, body, { u }, site) {
  if (req.method !== 'POST') return site.json({ error: 'not_found' }, 404);
  if (!env.AI) return site.json({ error: 'voice_unavailable' }, 503);
  if (!await site.rateLimit(env, 'voice-min:' + u.id, VOICE.perMinute, 60, 60) || !await site.rateLimit(env, 'voice-day:' + u.id, VOICE.perDay, 86400, 3600)
    || !await site.rateLimit(env, 'voice-all', VOICE.everybody, 86400, 3600)) return site.json({ error: 'locked' }, 429);
  try { const r = await hear(env.AI, body); return site.json(r, r.error ? 400 : 200); }
  catch (e) { console.error('voice', e?.message); return site.json({ error: 'voice_unavailable' }, 503); }
}
