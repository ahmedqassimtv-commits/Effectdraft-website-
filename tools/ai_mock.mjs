// Draft AI in the real Workers runtime with a pretend OpenRouter that keeps the real one's rules: at most 3 models a
// request, comments between events, an error inside a stream. Used by ai_check.mjs and ai_page_check.py.
import { build } from 'esbuild';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const ENTRY = `
import { handleAi, forgetCaches } from './src/ai.js';
const json = (o, status = 200) => Response.json(o, { status });
let minute = 0;
export default { async fetch(req, env, ctx) {
  const url = new URL(req.url), owner = req.headers.get('x-owner') === '1';
  if (url.pathname === '/forget') { forgetCaches(); minute = 0; return new Response('ok'); }
  const body = req.method === 'POST' ? await req.json() : {};
  return handleAi(req, env, ctx, url.pathname, body, { u: { id: req.headers.get('x-user') || 'u1' }, owner },
    { json, rateLimit: async (e, k, max) => !k.startsWith('draftai-min') || ++minute <= max || !!env.NO_LIMIT, headers: {} });
} };`;

export const sse = (chunks, { wait = 0, model = 'google/gemma-4-31b-it' } = {}) => {
  const enc = new TextEncoder();
  let stopped = false;
  const stream = new ReadableStream({
    async start(c) {
      c.enqueue(enc.encode(': OPENROUTER PROCESSING\n\n'));
      for (const x of chunks) {
        if (stopped) return;
        if (wait) await new Promise(r => setTimeout(r, wait));
        const o = typeof x === 'string' ? { model, choices: [{ delta: { content: x } }] } : x.raw ? null : { model, ...x };
        try { c.enqueue(enc.encode(x.raw ?? `data: ${JSON.stringify(o)}\n\n`)); } catch { return; }
      }
      try { c.close(); } catch { /* stopped */ }
    },
    cancel() { stopped = true; },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } });
};
export const done = (reason = 'stop') => ({ choices: [{ delta: {}, finish_reason: reason }] });
export const fail = (status, message, headers = {}) => Response.json({ error: { code: status, message } }, { status, headers });

export async function start({ answer, catalogue, account, web, port, noLimit = false } = {}) {
  const calls = [], searches = [];
  const { outputFiles } = await build({ stdin: { contents: ENTRY, resolveDir: root }, bundle: true, format: 'esm', write: false });
  const set = { answer, catalogue, account, web };
  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: outputFiles[0].text, compatibilityDate: '2026-04-01', port,
    d1Databases: ['DB'], bindings: { OPENROUTER_API_KEY: 'test-only', ...(noLimit ? { NO_LIMIT: '1' } : {}) },
    async outboundService(req) {
      const { pathname, hostname } = new URL(req.url);
      if (hostname === 'api.tavily.com') { const q = await req.json(); searches.push({ ...q, keyless: req.headers.get('X-Tavily-Access-Mode') }); return set.web ? set.web(q) : fail(429, 'limit'); }
      if (pathname.endsWith('/models')) return set.catalogue ? Response.json({ data: set.catalogue }) : fail(503, 'down');
      if (pathname.endsWith('/key')) return set.account ? Response.json({ data: { free_model_daily_requests: set.account } }) : fail(503, 'down');
      const body = await req.json();
      calls.push(body);
      if (body.models.length > 3) return fail(400, "'models' array must have 3 items or fewer.");
      return set.answer(body, calls.length);
    },
  }));
  const db = await mf.getD1Database('DB');
  await db.exec('CREATE TABLE rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start INTEGER NOT NULL, locked_until INTEGER NOT NULL DEFAULT 0)');
  return { mf, db, calls, searches, set, async reset() { calls.length = searches.length = 0; await db.exec('DELETE FROM rate_limits'); await mf.dispatchFetch('http://x/forget'); } };
}
