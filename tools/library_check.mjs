// Fonts and assets that people give (src/library.js) on a real database and file store, with made-up people: nothing is public
// before the owner says yes, a file is what its bytes say it is, nobody reaches another person's upload, and everything goes
// with the account. The module is run by itself here; who is signed in comes from a header. "page" also runs the pages.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), mail = [];
const entry = `
import { handleLibrary, handleLibraryDesk, dropLibrary, libraryOf } from './src/library.js';
import { libraryPage } from './src/library-page.js';
const json = (o, s = 200) => Response.json(o, { status: s });
export default { async fetch(req, env, ctx) {
  const url = new URL(req.url), path = url.pathname, who = req.headers.get('X-Who'), admin = who === 'owner'; let body = {};
  if (path === '/admin/library') return libraryPage(url.searchParams.has('light'), 'test', { 'Content-Type': 'text/html; charset=utf-8' });
  if (path === '/test/drop') { await dropLibrary(env, who); return json({ left: (await libraryOf(env, who)).length }); }
  if (req.method === 'POST') body = await req.json();
  const used = env.used ||= {}, site = { json, ip: req.headers.get('X-Ip') || '1', owner: 'desk', admin: async () => admin,
    person: async () => who ? env.DB.prepare('SELECT * FROM users WHERE id=?').bind(who).first() : null, limit: async (k, n) => (used[k] = (used[k] || 0) + 1) <= n };
  if (path.startsWith('/api/admin/library')) return admin ? handleLibraryDesk(req, env, ctx, url, path, body, site) : json({ error: 'not_found' }, 404);
  return handleLibrary(req, env, ctx, url, path, body, site);
} };`;
const { outputFiles } = await build({ stdin: { contents: entry, resolveDir: root }, bundle: true, format: 'esm', write: false });
const net = async r => { mail.push(JSON.parse(await r.text())); return Response.json({ id: 'x' }); };
const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: outputFiles[0].text, compatibilityDate: '2026-04-01', d1Databases: ['DB'], r2Buckets: ['DOWNLOADS'], bindings: { RESEND_API_KEY: 'test-only' }, outboundService: net }));
const db = await mf.getD1Database('DB'), r2 = await mf.getR2Bucket('DOWNLOADS');
await db.prepare('CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, email TEXT, lang TEXT, verified_at TEXT)').run();
for (const q of (await readFile(root + 'migrations/0022_library.sql', 'utf8')).replace(/--.*$/gm, '').split(';')) if (q.trim()) await db.prepare(q).run();
for (const [id, v] of [['one', '2026'], ['two', '2026'], ['owner', '2026'], ['three', '2026'], ['new', null]]) await db.prepare("INSERT INTO users VALUES(?,?,?,'ar',?)").bind(id, 'Person ' + id, 'box-' + id, v).run();

const HOST = 'https://effectdraft.com', A = '/api/library', D = '/api/admin/library', wait = ms => new Promise(x => setTimeout(x, ms));
const person = who => async (path, method = 'GET', body, more = {}) => {
  const raw = body instanceof Uint8Array || typeof body === 'string', r = await mf.dispatchFetch(HOST + path, { method, headers: { ...(who ? { 'X-Who': who } : {}), ...more }, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) });
  const bytes = Buffer.from(await r.arrayBuffer()), text = bytes.toString(); let j = {}; try { j = JSON.parse(text); } catch { /* a file */ } return { status: r.status, j, text, bytes, h: r.headers };
};
const one = person('one'), two = person('two'), owner = person('owner'), nobody = person('');
const ttf = new Uint8Array(600); ttf.set([0, 1, 0, 0]); const png = new Uint8Array(80); png.set([0x89, 0x50, 0x4e, 0x47]); const jpg = new Uint8Array(80); jpg.set([0xff, 0xd8, 0xff]);
const font = (o = {}) => ({ kind: 'font', meta: { family: 'خط التجربة', by: 'Maker', cls: 'Naskh', lang: ['Arabic', 'Latin'], tags: ['كتب'], license: 'ofl', mine: true, styles: [{ w: 400 }, { w: 700, i: true }], ...o } });
const asset = (o = {}) => ({ kind: 'asset', meta: { title: 'Blue wall', by: 'Maker', type: 'photo', tags: ['a', 'b', 'c', 'd', 'e'], license: 'free', mine: true, w: 10, h: 20, ...o } });
const put = (who, id, n, b, name = 'a.ttf') => who(`${A}/${id}/files/${n}?name=${encodeURIComponent(name)}`, 'PUT', b);
const make = async (who, what, up) => { const r = await who(A, 'POST', what); assert.equal(r.status, 201, r.text); for (const [n, b, name] of up) { const p = await put(who, r.j.id, n, b, name); assert.equal(p.status, 200, p.text); } return r.j.id; };

assert.equal((await nobody(A, 'POST', font())).status, 401); assert.equal((await nobody(A + '/mine')).status, 401); assert.equal((await person('new')(A, 'POST', font())).j.error, 'unverified');
for (const [o, what] of [[{ mine: false }, 'mine'], [{ license: 'mit' }, 'license'], [{ by: '' }, 'by'], [{ family: ' ' }, 'family'], [{ cls: 'x' }, 'cls'], [{ lang: ['Elvish'] }, 'lang'], [{ styles: [] }, 'styles']]) assert.equal((await one(A, 'POST', font(o))).j.what, what);
for (const [o, what] of [[{ tags: ['a'] }, 'tags'], [{ type: 'font' }, 'type'], [{ people: true }, 'consent'], [{ license: 'ofl' }, 'license']]) assert.equal((await one(A, 'POST', asset(o))).j.what, what);
{ const q = await make(two, font({ family: 'A"; x:url(y)<b>' }), []); assert.equal((await two(A + '/mine')).j.items[0].title, 'A x:url(y) b'); await two(`${A}/${q}`, 'DELETE'); }
console.log('ok  the maker, the licence and the right to share are asked for before anything is kept');

const id = await make(one, font({ site: 'javascript:alert(1)' }), [[0, ttf, 'Trial-Regular.ttf'], [1, ttf, 'تجربة "Bold".ttf'], [90, png, 'cover']]);
assert.equal((await put(one, id, 2, ttf)).status, 400); assert.equal((await put(two, id, 0, ttf)).status, 404); assert.equal((await put(one, id, 90, new Uint8Array(3 * 1048576))).status, 413);
assert.equal((await put(one, id, 0, jpg)).status, 415);
const sent = await one(`${A}/${id}/submit`, 'POST', {}); assert.equal(sent.j.status, 'pending', sent.text); assert.equal((await one(`${A}/${id}/0`)).bytes.length, 600, 'a refused file leaves the good one in its place');
await wait(200); assert.equal(mail.at(-1).to[0], 'desk'); assert.match(mail.at(-1).text, /admin\/library/);
assert.equal((await put(one, id, 0, ttf)).status, 409); assert.equal((await put(one, id, 90, png)).status, 200);
for (const p of [nobody, two]) { assert.equal((await p(`${A}/${id}/0`)).status, 404); assert.equal((await p(`${A}?kind=font`)).j.items.length, 0); assert.equal((await p(`${A}/${id}/font.css`)).status, 404); assert.equal((await p(`${A}/${id}`, 'DELETE')).status, p === nobody ? 401 : 404); }
assert.equal((await one(`${A}/${id}/0`)).status, 200); assert.equal((await owner(`${A}/${id}/0`)).status, 200);
console.log('ok  only the maker and the owner can open it while it waits, and what was sent does not change');

for (const p of [nobody, one]) { assert.equal((await p(D)).status, 404); assert.equal((await p(`${D}/${id}`, 'POST', { status: 'approved' })).status, 404); }
assert.equal((await owner(D)).j.items[0].id, id); const decide = async b => owner(`${D}/${id}`, 'POST', { at: (await owner(D)).j.items.find(x => x.id === id).at, ...b });
assert.equal((await decide({ status: 'approved', at: '2026' })).j.error, 'changed', 'a cover changed after the owner looked is looked at again'); assert.equal((await owner(`${D}/${id}`, 'POST', { status: 'rejected' })).j.error, 'note');
assert.equal((await decide({ status: 'rejected', note: 'الحروف ناقصة' })).status, 200); await wait(200);
assert.equal(mail.at(-1).to[0], 'box-one'); assert.match(mail.at(-1).text, /الحروف ناقصة/); assert.equal((await one(A + '/mine')).j.items[0].note, 'الحروف ناقصة'); assert.equal((await nobody(`${A}/${id}/0`)).status, 404);
assert.equal((await decide({ status: 'approved' })).status, 200); const pub = (await nobody(`${A}?kind=font`)).j.items;
assert.equal(pub.length, 1); assert.equal(pub[0].title, 'خط التجربة'); assert.equal(pub[0].site, ''); for (const k of ['status', 'note', 'user_id', 'email']) assert.equal(pub[0][k], undefined);
assert.equal((await two(A, 'POST', font())).j.error, 'taken');
console.log('ok  the owner says yes or no with a reason, the maker gets an email, and only then is it public');

const f = await nobody(`${A}/${id}/1?download`); assert.equal(f.status, 200); assert.equal(f.h.get('Content-Type'), 'font/ttf'); assert.match(f.h.get('Content-Disposition'), /^attachment; filename="[\x20-\x7e]+"; filename\*=UTF-8''/); assert.equal(f.h.get('X-Content-Type-Options'), 'nosniff');
await nobody(`${A}/${id}/1?download`); await nobody(`${A}/${id}/0?download`, 'GET', undefined, { 'X-Ip': '2' }); assert.equal((await one(A + '/mine')).j.items[0].downloads, 2);
const css = await nobody(`${A}/${id}/font.css`); assert.equal(css.status, 200); assert.equal((css.text.match(/@font-face/g) || []).length, 2); assert.match(css.text, /font-style:italic;font-weight:700/); assert.equal(css.h.get('Cross-Origin-Resource-Policy'), 'cross-origin');
const part = await nobody(`${A}/${id}/0`, 'GET', undefined, { Range: 'bytes=0-3' }); assert.equal(part.status, 206); assert.equal(part.bytes.length, 4); assert.equal(part.h.get('Content-Range'), 'bytes 0-3/600'); assert.equal((await nobody(`${A}/${id}/0`, 'GET', undefined, { Range: 'bytes=900-' })).status, 416);
console.log('ok  a download counts once a day for a person, and a website takes the family with one line');

const a = (await one(A, 'POST', asset({ type: 'illustration' }))).j.id;
for (const bad of ['<svg><script>alert(1)</script></svg>', '<svg onload="x()"></svg>', '<svg/onload=x()></svg>', '<svg><a href="javascript:x"/></svg>', '<svg><foreignObject/></svg>', '<!DOCTYPE svg [<!ENTITY a "b">]><svg/>', '<html>']) assert.equal((await put(one, a, 0, bad, 'x.svg')).status, 415, bad);
assert.equal((await put(one, a, 0, '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"/>', 'x.svg')).status, 200); assert.equal((await one(`${A}/${a}/submit`, 'POST', {})).j.error, 'files');
assert.equal((await put(one, a, 91, png)).status, 200); assert.equal((await one(`${A}/${a}/submit`, 'POST', {})).status, 200); assert.match((await one(`${A}/${a}/0`)).h.get('Content-Security-Policy'), /default-src 'none'.*sandbox/);
const o = await make(owner, asset({ people: true, consent: true }), [[0, jpg, 'o.jpg'], [91, jpg, 's.jpg']]); assert.equal((await owner(`${A}/${o}/submit`, 'POST', {})).j.status, 'approved'); assert.equal((await nobody(`${A}?kind=asset`)).j.items.length, 1);
console.log('ok  a picture with a script in it is refused; what the owner adds himself is published at once');

assert.equal((await one(`${A}/${a}`, 'DELETE')).status, 200); assert.equal(await r2.get(`library/${a}/0`), null); assert.ok((await r2.list({ prefix: `library/${id}/` })).objects.length === 3);
assert.equal((await one('/test/drop')).j.left, 0); assert.equal((await r2.list({ prefix: `library/${id}/` })).objects.length, 0); assert.equal((await nobody(`${A}?kind=font`)).j.items.length, 0);
console.log('ok  what somebody gave goes with their account');

if (process.argv[2] === 'page') {
  await owner(`${A}/${o}`, 'DELETE'); // its picture is eighty bytes of nothing
  const { createServer } = await import('node:http'), { spawn } = await import('node:child_process');
  const kind = { css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', wav: 'audio/wav', mp3: 'audio/mpeg', html: 'text/html; charset=utf-8' };
  const s = createServer(async (q, w) => { const parts = []; for await (const c of q) parts.push(c); const p = decodeURIComponent(q.url.split('?')[0]);
    if (p === '/api/me') { w.setHeader('Content-Type', 'application/json'); w.end(JSON.stringify({ user: { name: 'نور', plan: 'free' } })); return; }
    if (p === '/api/cloud/files') { w.setHeader('Content-Type', 'application/json'); w.end('{"files":[],"usage":{}}'); return; }
    if (!p.startsWith('/api/library') && !p.startsWith('/api/admin') && !p.startsWith('/admin')) { try { const b = await readFile(root + 'out' + (p.endsWith('/') ? p + 'index.html' : p)); w.setHeader('Content-Type', kind[p.endsWith('/') ? 'html' : p.split('.').pop()] || 'application/octet-stream'); w.end(b); } catch { w.statusCode = 404; w.end(); } return; }
    const r = await mf.dispatchFetch(HOST + q.url, { method: q.method, headers: { 'X-Who': /who=owner/.test(q.headers.cookie || '') ? 'owner' : 'three', ...(q.headers.range ? { Range: q.headers.range } : {}) }, body: parts.length ? Buffer.concat(parts) : undefined });
    w.statusCode = r.status; for (const [k, v] of r.headers) if (!/encoding|transport/i.test(k)) w.setHeader(k, v); w.end(Buffer.from(await r.arrayBuffer())); }).listen(8772);
  process.exitCode = await new Promise(done => spawn('python3', [fileURLToPath(new URL('./library_page_check.py', import.meta.url)), ...process.argv.slice(3)], { stdio: 'inherit' }).on('close', done)); s.close();
}
await mf.dispose();
