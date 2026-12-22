// The opening film: byte ranges from the server, and what a visitor sees. Run after building out/: node tools/film_check.mjs
// The same server then carries parts_check.py: the player, the code boxes, the galleries and the other small parts.
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { serveFilm, byteRange } from '../src/film.js';

const OUT = fileURLToPath(new URL('../out', import.meta.url));
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.mjs': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json' };
const env = { ASSETS: { fetch: async r => {
  let p = decodeURIComponent(new URL(r.url).pathname); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(OUT + p); return new Response(r.method === 'HEAD' ? null : b, { headers: { 'Content-Type': TYPE[extname(p)] || 'application/octet-stream', 'Content-Length': String(b.length) } }); } catch { return new Response('no', { status: 404 }); }
} } };
assert.deepEqual(byteRange('bytes=0-1', 100), [0, 1]); assert.deepEqual(byteRange('bytes=90-', 100), [90, 99]);
assert.deepEqual(byteRange('bytes=-10', 100), [90, 99]); assert.deepEqual(byteRange('bytes=5-900', 100), [5, 99]);
for (const bad of ['bytes=100-', 'bytes=-', 'bytes=9-3', 'bytes=0-1,4-5', 'bytes=-0', 'x']) assert.equal(byteRange(bad, 100), null, bad);
const ask = (h = {}, method = 'GET') => serveFilm(new Request('http://x/assets/film/showreel-1.mp4', { method, headers: h }), env);
const whole = await ask(), size = (await whole.arrayBuffer()).byteLength;
assert.equal(whole.status, 200); assert.equal(whole.headers.get('Accept-Ranges'), 'bytes');
const two = await ask({ Range: 'bytes=0-1' });
assert.equal(two.status, 206); assert.equal(two.headers.get('Content-Range'), `bytes 0-1/${size}`); assert.equal((await two.arrayBuffer()).byteLength, 2);
assert.equal((await ask({ Range: `bytes=${size}-` })).status, 416); assert.equal((await ask({}, 'POST')).status, 405);
assert.equal((await serveFilm(new Request('http://x/assets/film/none.mp4', { headers: { Range: 'bytes=0-1' } }), env)).status, 404);
console.log('ok  byte ranges');

const s = http.createServer(async (q, a) => {
  const r = new Request('http://localhost' + q.url, { method: q.method, headers: q.headers.range ? { Range: q.headers.range } : {} });
  const w = q.url.startsWith('/assets/film/') ? await serveFilm(r, env) : q.url.startsWith('/api/') ? new Response('{}', { status: 401 }) : await env.ASSETS.fetch(r);
  a.writeHead(w.status, Object.fromEntries(w.headers)); a.end(Buffer.from(await w.arrayBuffer()));
}).listen(8768);
const run = file => new Promise(done => spawn('python3', [fileURLToPath(new URL(file, import.meta.url)), ...process.argv.slice(3)], { stdio: 'inherit', env: { ...process.env, SITE: 'http://localhost:8768/' } }).on('close', done));
// a first argument picks one of the two: film or parts
const code = (process.argv[2] === 'parts' ? 0 : await run('./film_page_check.py')) || (process.argv[2] === 'film' ? 0 : await run('./parts_check.py'));
s.close(); process.exit(code);
