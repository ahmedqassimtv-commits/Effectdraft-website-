// The publishing desk with the real server and pretend networks: only the owner gets in, nothing secret leaves, every network
// is asked in its own words, a post goes out at its time and never twice. With "page" it also uses the desk in a browser.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), mail = [], asked = [], OWNER = 'owner@example.com';
let ready = true;
const J = (o, i) => Response.json(o, i);
const { outputFiles } = await build({ entryPoints: [root + 'src/worker.js'], bundle: true, format: 'esm', write: false, conditions: ['workerd', 'worker', 'browser'] });
// the server under test has a made-up owner
const script = outputFiles[0].text.replace(/ADMIN_EMAIL = "[^"]+"/, `ADMIN_EMAIL = "${OWNER}"`);

const net = async r => {
  const u = new URL(r.url), q = Object.fromEntries(u.searchParams), type = r.headers.get('Content-Type') || '', raw = r.method === 'GET' ? '' : await r.text(), at = u.host + u.pathname;
  const b = type.includes('json') ? JSON.parse(raw) : type.includes('urlencoded') ? Object.fromEntries(new URLSearchParams(raw)) : { size: raw.length };
  asked.push({ at, q, b });
  const is = s => at.endsWith(s);
  if (at === 'api.resend.com/emails') { mail.push(b); return J({ id: 'x' }); }
  // Facebook and Instagram
  if (is('/v27.0/oauth/access_token')) return b.code === 'bad' ? J({ error: { message: 'Bad code access_token=SECRETTOKEN' } }, { status: 400 }) : J({ access_token: b.code ? 'short' : 'long' });
  if (is('/v27.0/me/accounts')) return J({ data: [{ id: '1', name: 'Other', access_token: 'no' }, { id: '77', name: 'EffectDraft', access_token: 'PAGE', instagram_business_account: { id: '88', username: 'effectdraft' } }] });
  if (is('/77/photos')) return J({ id: '5', post_id: '77_5' });
  if (is('/77/videos')) return J({ id: '6' });
  if (is('/77/feed')) return J({ error: { message: 'Too many posts' } }, { status: 400 });
  if (is('/88/media')) return J({ id: 'c1' });
  if (is('/v27.0/c1')) return J({ status_code: ready ? 'FINISHED' : 'IN_PROGRESS' });
  if (is('/88/media_publish')) return J({ id: 'ig9' });
  if (is('/v27.0/ig9')) return J({ permalink: 'https://www.instagram.com/p/9/' });
  // LinkedIn
  if (at === 'www.linkedin.com/oauth/v2/accessToken') return J({ access_token: 'LTOKEN', expires_in: 5184000 });
  if (at === 'api.linkedin.com/v2/userinfo') return J({ sub: 'me1', name: 'EffectDraft' });
  if (at === 'api.linkedin.com/rest/videos') return q.action === 'initializeUpload' ? J({ value: { video: 'urn:li:video:1', uploadToken: '', uploadInstructions: [{ uploadUrl: 'https://www.linkedin.com/up/1', firstByte: 0, lastByte: 19 }, { uploadUrl: 'https://www.linkedin.com/up/2', firstByte: 20, lastByte: b.initializeUploadRequest.fileSizeBytes - 1 }] } }) : new Response('');
  if (at.startsWith('www.linkedin.com/up/')) return new Response('', { headers: { etag: 'e' + at.slice(-1) } });
  if (at === 'api.linkedin.com/rest/posts') return new Response('', { status: 201, headers: { 'x-restli-id': 'urn:li:share:4' } });
  // YouTube
  if (at === 'oauth2.googleapis.com/token') return J(b.code ? { access_token: 'G', refresh_token: 'GR' } : { access_token: 'G2' });
  if (at === 'www.googleapis.com/youtube/v3/channels') return J({ items: [{ snippet: { title: 'EffectDraft' } }] });
  if (at === 'www.googleapis.com/upload/youtube/v3/videos') return new Response('', { headers: { Location: 'https://www.googleapis.com/up' } });
  if (at === 'www.googleapis.com/up') return J({ id: 'vid1', status: { privacyStatus: 'private' } });
  // Threads
  if (at === 'graph.threads.com/oauth/access_token') return J({ access_token: 'T1' });
  if (at === 'graph.threads.com/access_token') return J({ access_token: 'T2', expires_in: 5184000 });
  if (at === 'graph.threads.com/refresh_access_token') return J({ access_token: 'T3', expires_in: 5184000 });
  if (at === 'graph.threads.com/v1.0/me') return J({ id: '66', username: 'effectdraft' });
  if (is('/66/threads')) return J({ id: 't1' });
  if (is('/v1.0/t1')) return J({ status: 'FINISHED' });
  if (is('/66/threads_publish')) return J({ id: 't9' });
  if (is('/v1.0/t9')) return J({ permalink: 'https://www.threads.com/@effectdraft/post/9' });
  return new Response('', { status: 503 });
};
const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script, compatibilityDate: '2026-04-01', d1Databases: ['DB'], r2Buckets: ['DOWNLOADS'], bindings: { RESEND_API_KEY: 'test-only' },
  serviceBindings: { ASSETS: r => new Response('page ' + new URL(r.url).pathname) }, outboundService: net }));
const db = await mf.getD1Database('DB');
for (const f of (await readdir(root + 'migrations')).sort()) for (const q of (await readFile(root + 'migrations/' + f, 'utf8')).replace(/--.*$/gm, '').split(';')) if (q.trim()) await db.prepare(q).run();

const HOST = 'https://effectdraft.com', S = '/api/admin/social', wait = ms => new Promise(x => setTimeout(x, ms));
const person = () => {
  const jar = {};
  const go = async (path, method = 'GET', body, type = 'application/json') => {
    const r = await mf.dispatchFetch(HOST + path, { method, redirect: 'manual', headers: { Origin: HOST, Cookie: Object.entries(jar).map(([k, v]) => k + '=' + v).join('; '), ...(body === undefined ? {} : { 'Content-Type': type }) }, body: body === undefined ? undefined : type === 'application/json' ? JSON.stringify(body) : body });
    for (const c of r.headers.getSetCookie()) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; }
    const text = await r.text(); let j = {}; try { j = JSON.parse(text); } catch { /* a page */ }
    return { status: r.status, j, text, to: r.headers.get('Location'), h: r.headers };
  };
  go.jar = jar; return go;
};
const join = async email => { const p = person(); await p('/api/auth/signup', 'POST', { name: 'Test', email, password: 'Correct horse 9', lang: 'ar' }); await p('/api/auth/verify', 'POST', { email, code: /\b\d{6}\b/.exec(mail.at(-1).text)[0] }); return p; };
const other = await join('someone@example.com'), owner = await join(OWNER);
for (const p of [person(), other, owner]) {
  assert.equal((await p(S)).status, 404); assert.equal((await p('/admin/social')).status, 404);
  assert.equal((await p(S + '/post', 'POST', { text: 'x', networks: ['x'] })).status, 404); assert.equal((await p(S + '/media', 'PUT', 'x', 'image/jpeg')).status, 404);
}
await db.prepare("INSERT INTO oauth_accounts (provider,provider_user_id,user_id,created_at) SELECT 'google','g1',id,'2026-01-01' FROM users WHERE email=?").bind(OWNER).run();
assert.equal((await owner(S)).status, 200);
const desk = await owner('/admin/social'); assert.equal(desk.status, 200); assert.match(desk.h.get('Content-Security-Policy'), /script-src 'nonce-/);
console.log('ok  the desk opens for the owner signed in with Google, and is not there for anybody else');

const jpg = new Uint8Array(40); jpg.set([0xff, 0xd8, 0xff]);
const mp4 = new Uint8Array(50); mp4.set([0, 0, 0, 24, 102, 116, 121, 112]);
const put = (b, t) => owner(S + '/media', 'PUT', b, t);
const pic = (await put(jpg, 'image/jpeg')).j.media, film = (await put(mp4, 'video/mp4')).j.media;
assert.match(pic, /^[0-9a-f]{32}\.jpg$/); assert.equal((await put(mp4, 'image/jpeg')).status, 415); assert.equal((await put(jpg, 'text/html')).status, 415);
const part = await mf.dispatchFetch(HOST + '/api/social/media/' + film, { headers: { Range: 'bytes=4-7' } });
assert.equal(part.status, 206); assert.equal(await part.text(), 'ftyp'); assert.equal(part.headers.get('Content-Range'), 'bytes 4-7/50');
assert.equal((await person()('/api/social/media/secret.jpg')).status, 404);
console.log('ok  only real JPEG and MP4 files are kept, and the networks can read them in parts');

const link = async (app, code = 'good') => {
  assert.equal((await owner(`${S}/link/${app}`, 'POST', { clientId: '1234567', secret: 'very-secret-' + app })).status, 200);
  const u = new URL((await owner(`${S}/start/${app}`, 'POST', {})).j.url); assert.equal(u.searchParams.get('redirect_uri'), `${HOST}${S}/back/${app}`);
  return owner(`${S}/back/${app}?state=${u.searchParams.get('state')}&code=${code}`);
};
assert.match((await owner(`${S}/back/meta?state=made-up&code=good`)).to, /problem=state/);
const bad = await link('meta', 'bad'); assert.match(bad.to, /problem=/); assert.ok(!bad.to.includes('SECRETTOKEN'));
for (const a of ['meta', 'linkedin', 'threads', 'youtube']) assert.match((await link(a)).to, new RegExp('linked=' + a));
assert.equal((await owner(`${S}/link/__proto__`, 'POST', {})).status, 404);
const row = JSON.stringify((await db.prepare('SELECT * FROM social_links').all()).results);
for (const s of ['PAGE', 'LTOKEN', '"T2"', '"GR"', 'very-secret']) assert.ok(!row.includes(s), s);
let d = await owner(S); assert.ok(!/PAGE|LTOKEN|very-secret/.test(d.text)); assert.deepEqual(d.j.apps.meta.names, { facebook: 'EffectDraft', instagram: '@effectdraft' });
console.log('ok  four accounts linked; their keys are sealed in the database and never sent to the page');

const cron = async (c = '*/5 * * * *') => (await mf.getWorker()).scheduled({ cron: c });
const targets = async id => Object.fromEntries((await owner(S)).j.posts.find(p => p.id === id).targets.map(t => [t.network, t]));
const send = async o => { const r = await owner(S + '/post', 'POST', o); if (r.status !== 201) return r; if (o.media === film) { assert.ok(Object.values(await targets(r.j.id)).every(x => x.status === 'waiting')); await cron(); } await wait(900); return targets(r.j.id); };
let t = await send({ text: 'صباح الخير (تجربة) #EffectDraft', title: 'تجربة', networks: ['facebook', 'instagram', 'linkedin', 'threads', 'youtube', 'x'], media: film });
assert.equal(t.instagram.link, 'https://www.instagram.com/p/9/', JSON.stringify(t)); assert.equal(t.facebook.status, 'sent'); assert.equal(t.threads.status, 'sent');
assert.equal(t.linkedin.link, 'https://www.linkedin.com/feed/update/urn:li:share:4'); assert.equal(t.youtube.status, 'sent'); assert.equal(t.youtube.error, 'private_until_audit');
assert.equal(t.x.status, 'manual'); assert.equal(mail.at(-1).to[0], OWNER);
const said = p => asked.find(a => a.at.endsWith(p)).b;
assert.equal(said('/88/media').media_type, 'REELS'); assert.equal(said('api.linkedin.com/rest/posts').commentary, 'صباح الخير \\(تجربة\\) #EffectDraft');
assert.equal(said('www.linkedin.com/up/2').size, 30); assert.equal(said('www.googleapis.com/up').size, 50);
t = await send({ text: 'hello', networks: ['facebook', 'youtube'], media: pic }); assert.equal(t.facebook.link, 'https://www.facebook.com/77_5'); assert.equal(t.youtube.status, 'manual');
ready = false; t = await send({ text: 'slow', networks: ['instagram'], media: film }); assert.equal(t.instagram.status, 'processing'); ready = true; await cron(); assert.equal((await owner(S)).j.posts.find(p => p.text === 'slow').targets[0].status, 'sent');
assert.equal(asked.filter(a => a.at.endsWith('/88/media')).length, 2);
console.log('ok  each network is asked in its own words; what has no open door waits for the owner, with an email');

assert.equal((await send({ text: 'a'.repeat(281), networks: ['x'] })).j.error, 'too_long');
for (const o of [{ text: '', networks: ['x'] }, { text: 'x', networks: ['nope'] }, { text: 'x', networks: ['x'], media: 'a'.repeat(32) + '.jpg' }]) assert.equal((await send(o)).status, 400);
t = await send({ text: 'no picture', networks: ['facebook'] }); assert.equal(t.facebook.status, 'failed'); assert.equal(t.facebook.error, 'Too many posts');
const count = p => asked.filter(a => a.at.endsWith(p)).length;
const later = (await owner(S + '/post', 'POST', { text: 'later', networks: ['facebook'], media: pic, publishAt: new Date(Date.now() + 3600e3).toISOString() })).j.id;
let n = count('/77/photos'); await cron(); assert.equal(count('/77/photos'), n);
await db.prepare('UPDATE social_posts SET publish_at=? WHERE id=?').bind(new Date(Date.now() - 1000).toISOString(), later).run();
await Promise.all([cron(), cron()]); await cron(); assert.equal(count('/77/photos'), n + 1);
console.log('ok  a scheduled post waits for its time and goes out once, even when two rounds run together');

await db.prepare("UPDATE social_targets SET status='sending',updated_at='2026-01-01T00:00:00.000Z' WHERE post_id=?").bind(later).run();
n = count('/77/photos'); await cron(); assert.equal(count('/77/photos'), n); assert.equal((await targets(later)).facebook.error, 'no_answer');
assert.equal((await owner(`${S}/post/${later}/again`, 'POST', { network: 'facebook' })).status, 200); await wait(900); assert.equal(count('/77/photos'), n + 1);
assert.equal((await owner(`${S}/post/${later}/again`, 'POST', { network: 'facebook' })).status, 409); assert.equal((await owner(`${S}/post/${later}`, 'DELETE')).status, 200);
console.log('ok  silence is never answered by sending again; only the owner can say so');

await db.prepare("UPDATE social_links SET expires_at='2026-01-05T00:00:00Z' WHERE app='threads'").run(); await cron('0 9 * * *');
assert.ok(asked.some(a => a.at.endsWith('/refresh_access_token') && a.q.access_token === 'T2')); console.log('ok  the Threads link renews itself');

if (process.argv[2] === 'page') {
  const { createServer } = await import('node:http'), { spawn } = await import('node:child_process');
  await owner(S + '/post', 'POST', { text: '<img src=x onerror=alert(1)> بكرة', networks: ['facebook', 'tiktok', 'reddit'], media: pic, publishAt: new Date(Date.now() + 864e5).toISOString() });
  const kind = { css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2' };
  const s = createServer(async (q, a) => {
    const parts = []; for await (const c of q) parts.push(c);
    if (q.url.startsWith('/assets/')) { const p = q.url.split('?')[0]; try { const f = await readFile(root + 'out' + p); a.setHeader('Content-Type', kind[p.split('.').pop()] || 'application/octet-stream'); a.end(f); } catch { a.statusCode = 404; a.end(); } return; }
    const r = await mf.dispatchFetch(HOST + q.url, { method: q.method, headers: { Origin: HOST, Cookie: Object.entries(owner.jar).map(([k, v]) => k + '=' + v).join('; '), ...(q.headers['content-type'] ? { 'Content-Type': q.headers['content-type'] } : {}) }, body: parts.length ? Buffer.concat(parts) : undefined });
    a.statusCode = r.status; for (const [k, v] of r.headers) if (!/length|encoding|transport/i.test(k)) a.setHeader(k, v.replace('; upgrade-insecure-requests', ''));
    a.end(Buffer.from(await r.arrayBuffer()));
  }).listen(8771);
  process.exitCode = await new Promise(done => spawn('python3', [fileURLToPath(new URL('./social_page_check.py', import.meta.url)), ...process.argv.slice(3)], { stdio: 'inherit' }).on('close', done)); s.close();
}
await mf.dispose();
