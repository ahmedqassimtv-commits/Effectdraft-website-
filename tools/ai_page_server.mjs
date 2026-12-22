// The built site (out/) with the real Draft AI server behind it and a pretend OpenRouter: node tools/ai_page_server.mjs 8766
// What the pretend model does depends on the message: "slow", "busy", "cut", "drop", "empty", "arabic", anything else.
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Response } from 'miniflare';
import { start, sse, done, fail } from './ai_mock.mjs';
import { readSignature } from '../src/terms.js';

const OUT = fileURLToPath(new URL('../out/', import.meta.url)), PORT = +(process.argv[2] || 8766);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const CSP = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'self'";
const words = s => s.split(/(?<= )/);
const RICH = `## A 30-second script\n\nOpen on the river at **dawn**. Keep it simple:\n\n1. Wide shot of the boat\n   - no music yet\n   - only water\n2. Close on the hands\n\n3. Title: *Nile*\n\n| Shot | Length | Sound |\n| --- | --- | --- |\n| Wide | 8 s | Water |\n| Close | 6 s | Rope |\n\n\`\`\`js\nconst fps = 24;\nconsole.log(fps * 30);\n\`\`\`\n\n> Less is more.\n\nMore at https://effectdraft.com/learn/. <img src=x onerror=alert(1)>`;
const ARABIC = `## سكريبت 30 ثانية\n\nافتح على النيل وقت **الفجر**، وخليها بسيطة:\n\n1. لقطة واسعة للمركب\n2. قريبة على الإيدين\n3. العنوان: النيل\n\n| اللقطة | المدة |\n| --- | --- |\n| واسعة | 8 ثواني |\n| قريبة | 6 ثواني |\n\nاستخدم مؤثر Dissolve في FilmDraft Pro.`;
let tries = 0; const signed = [];
const FOUND = [['The model everyone waited for is out', 'https://news.example.com/models/new', '2026-12-20', 'The company released its new model this week, with longer memory.'], ['Release notes', 'https://docs.example.org/releases', '2026-12-19', 'Version 6 is available today in every plan.'], ['What changed in December', 'https://blog.example.net/december', '2026-12-18', 'A short list of what is new.']];
const web = async q => { if (/slow/i.test(q.query)) await new Promise(r => setTimeout(r, 2500)); return Response.json({ results: FOUND.map(([title, url, published_date, content]) => ({ title, url, published_date, content, score: .9 })) }); };
const w = await start({ noLimit: true, web, account: { limit: 50, remaining: 41 }, answer: b => {
  const last = b.messages.at(-1).content, t = (Array.isArray(last) ? last[0].text : last).toLowerCase(), model = b.models[0].replace(':free', '');
  const users = b.messages.filter(m => m.role === 'user').length;
  if (t.includes('latest')) return sse([...words('The new model came out this week, with longer memory [1]. Version 6 is in every plan [2].'), done()], { model, wait: 12 });
  if (t.includes('continue exactly')) return sse(['second half.', done()], { model });
  if (t.includes('busy')) return tries++ < 2 ? fail(429, 'Provider returned error') : sse(['Here now.', done()], { model });
  if (t.includes('shared')) return fail(429, 'Rate limit exceeded: free-models-per-day');
  if (t.includes('slow') && !t.includes('latest')) return sse([...Array(400).fill('word '), done()], { model, wait: 40 });
  if (t.includes('cut')) return sse(['The first half and the ', done('length')], { model });
  if (t.includes('how many')) return sse([`You wrote ${users} messages.`, done()], { model });
  if (Array.isArray(last)) return sse(['A picture I can see.', done()], { model });
  return sse([...words(t.includes('عرب') || /[\u0600-\u06ff]/.test(t) ? ARABIC : RICH), done()], { model, wait: 8 });
} });
const api = await w.mf.ready;
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const json = (o, s = 200) => { res.writeHead(s, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (url.pathname === '/api/ai/chat' && req.headers.cookie?.includes('out=1')) return json({ error: 'signin' }, 401);
  if (url.pathname.startsWith('/api/ai/')) {
    const chunks = []; for await (const c of req) chunks.push(c);
    const ac = new AbortController(); res.on('close', () => ac.abort());
    try {
      const r = await fetch(new URL(url.pathname, api), { method: req.method, signal: ac.signal, headers: { 'Content-Type': 'application/json', 'x-user': (req.headers.referer || '').includes('/ar/') ? 'ar' : 'en' }, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined });
      res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') });
      for await (const c of r.body) res.write(c);
    } catch { /* the page pressed Stop */ }
    return res.end();
  }
  if (url.pathname === '/api/me') return json({ user: { name: 'Ahmed Mahdy', email: 'ahmed@example.com', plan: 'Free', mustSign: !!req.headers.cookie?.includes('new=1') } });
  if (url.pathname === '/api/account/agree') { const c = []; for await (const x of req) c.push(x); const b = JSON.parse(Buffer.concat(c)); signed.push(b);
    return (b.signature ? readSignature(b.signature) : b.name?.length > 1) ? json({ ok: true }) : json({ error: 'signature_required' }, 400); }
  if (url.pathname === '/api/newday') { await w.db.exec('DELETE FROM rate_limits'); return json({ ok: true }); }
  if (url.pathname === '/api/signed') return json(signed);
  if (url.pathname.startsWith('/api/')) return json({ files: [] });
  let f = join(OUT, normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, ''));
  try { if ((await stat(f)).isDirectory()) f = join(f, 'index.html'); const d = await readFile(f); res.writeHead(200, { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream', 'Content-Security-Policy': CSP }); res.end(d); }
  catch { res.writeHead(404); res.end(); }
}).listen(PORT, () => console.log('http://localhost:' + PORT + '/account/ai/'));
