// The server as it is deployed, with every migration, a pretend mail service and a pretend leak checker: from sign-up to deleting the account.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), mail = [];
let mailUp = true;
const { outputFiles } = await build({ entryPoints: [root + 'src/worker.js'], bundle: true, format: 'esm', write: false, conditions: ['workerd', 'worker', 'browser'] });
const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: outputFiles[0].text, compatibilityDate: '2026-04-01', d1Databases: ['DB'], bindings: { RESEND_API_KEY: 'test-only' },
  serviceBindings: { ASSETS: r => new Response('page ' + new URL(r.url).pathname) },
  async outboundService(r) { if (r.url.includes('resend.com')) { if (!mailUp) return new Response('{}', { status: 429 }); mail.push(await r.json()); return Response.json({ id: 'x' }); } return new Response('', { status: 503 }); } }));
const db = await mf.getD1Database('DB');
for (const f of (await readdir(root + 'migrations')).sort()) for (const q of (await readFile(root + 'migrations/' + f, 'utf8')).replace(/--.*$/gm, '').split(';')) if (q.trim()) await db.prepare(q).run();
const browser = (ua = 'Mozilla/5.0 (Windows NT 10.0) Chrome/143.0') => { const jar = {}; const go = async (path, body) => { const r = await mf.dispatchFetch('https://account.effectdraft.com' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'User-Agent': ua, 'CF-Connecting-IP': '9.9.9.9', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') }, body: body && JSON.stringify(body) }); go.set = r.headers.getSetCookie(); for (const c of go.set) { const [n, v] = c.split(';')[0].split('='); jar[n] = v; } return { status: r.status, ...await r.json() }; }; go.jar = jar; return go; };
const codeOf = m => /\b\d{6}\b/.exec(m.text)[0], email = 'mona@example.com', password = 'Correct horse 9';
const a = browser(), b = browser();
{ // the three places: the website, Home, and the account
  const at = async u => { const r = await mf.dispatchFetch(u, { redirect: 'manual' }); return r.headers.get('Location') || await r.text(); };
  assert.equal(await at('https://account.effectdraft.com/'), 'page /account/'); assert.equal(await at('https://account.effectdraft.com/ar/'), 'page /ar/account/');
  assert.equal(await at('https://account.effectdraft.com/home/'), 'https://effectdraft.com/home/'); assert.equal(await at('https://account.effectdraft.com/ar/files/?x=1'), 'https://effectdraft.com/ar/home/files/?x=1');
  assert.equal(await at('https://account.effectdraft.com/account/apps/'), 'https://effectdraft.com/home/apps/'); assert.equal(await at('https://effectdraft.com/home/'), 'page /home/');
  console.log('ok  account.effectdraft.com is the account; the old Home links go to effectdraft.com/home/');
}
let r = await a('/api/auth/signup', { name: 'Mona', email, password, lang: 'en' }); assert.equal(r.status, 201, JSON.stringify(r)); assert.equal(r.emailSent, true); assert.equal(a.jar.ed_session, undefined);
assert.equal((await db.prepare('SELECT password_hash FROM users').first()).password_hash, 'none');
const code = codeOf(mail.at(-1)); assert.equal((await b('/api/auth/verify', { email, code })).status, 400); assert.equal((await a('/api/auth/verify', { email, code })).status, 200); assert.equal((await a('/api/me')).user.email, email);
console.log('ok  sign-up: the code works only in the browser that asked for it');
mailUp = false; r = await b('/api/auth/signup', { name: 'Thief', email: 'boss@example.com', password, lang: 'en' }); assert.equal(r.emailSent, false); assert.equal(b.jar.ed_session, undefined); assert.equal((await db.prepare("SELECT verified_at FROM users WHERE email='boss@example.com'").first()).verified_at, null); mailUp = true;
console.log('ok  when no email can be sent, nobody is let in without proof');
let sent = mail.length; assert.equal((await b('/api/auth/signin', { email, password, remember: false })).ok, true); assert.ok(b.set.find(c => c.startsWith('ed_session=')).includes('Max-Age') === false); assert.equal(mail.length, sent);
const phone = browser('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Version/19.0 Safari/605'); await phone('/api/auth/signin', { email, password }); assert.equal(mail.length, sent + 1);
console.log('ok  an email only for a new place, and a session that ends with the browser when they ask for it');
r = await b('/api/account/security'); assert.equal(r.sessions.length, 3); assert.equal((await b('/api/account/security/others', {})).count, 2); assert.equal((await phone('/api/me')).status, 401);
await db.prepare("UPDATE sessions SET proved_at='2020-01-01'").run(); assert.equal((await b('/api/account/delete', { confirm: 'DELETE' })).error, 'prove'); assert.equal((await b('/api/account/security/prove', { password })).ok, true); assert.equal((await b('/api/account/delete', { confirm: 'DELETE' })).ok, true); assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM users WHERE email=?').bind(email).first('n'), 0);
console.log('ok  the places, signing out the others, and deleting only after confirming'); await mf.dispose();
