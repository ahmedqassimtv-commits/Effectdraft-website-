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
  const signin = (n, ar = '') => `https://account.effectdraft.com${ar}/signin/?next=${n}`;
  assert.equal(await at('https://account.effectdraft.com/'), signin('account')); assert.equal(await at('https://account.effectdraft.com/ar/'), signin('account', '/ar'));
  assert.equal(await at('https://account.effectdraft.com/home/'), 'https://effectdraft.com/home/'); assert.equal(await at('https://account.effectdraft.com/ar/files/?x=1'), 'https://effectdraft.com/ar/home/files/?x=1');
  assert.equal(await at('https://account.effectdraft.com/account/apps/'), 'https://effectdraft.com/home/apps/'); assert.equal(await at('https://effectdraft.com/home/'), signin('home'));
  for (const [u, n, ar] of [['fonts.effectdraft.com/', 'fonts'], ['fonts.effectdraft.com/ar', 'fonts', '/ar'], ['effectdraft.com/fonts/', 'fonts'], ['effectdraft.com/%66onts/', 'fonts'], ['effectdraft.com//fonts/index.html', 'fonts'], ['effectdraft.com/fonts.html', 'fonts'], ['effectdraft.com/ar/home/files/', 'home-files', '/ar'],
    ['effectdraft.com/create/', 'create'], ['effectdraft.com/assetdraft/', 'assets'], ['effectdraft.com/ar/assetdraft/', 'assets', '/ar'], ['effectdraft.com/quickdraft/editor/', 'quick-editor'], ['ai.effectdraft.com/', 'ai'], ['pdf.effectdraft.com/ar', 'pdf', '/ar'], ['quick.effectdraft.com/editor', 'quick-editor'], ['foto.effectdraft.com/', 'foto'], ['get.effectdraft.com/', 'downloads'], ['effectdraft.com/account/ai/', 'ai'], ['account.effectdraft.com/account/pdfdraft/', 'pdf'], ['www.effectdraft.com/fonts/', 'fonts']])
    assert.equal(await at('https://' + u), signin(n, ar), u);
  for (const u of ['effectdraft.com/', 'effectdraft.com/ar/', 'effectdraft.com/apps/fotodraft/', 'effectdraft.com/privacy/', 'effectdraft.com/story/', 'effectdraft.com/assets/css/site.css', 'fonts.effectdraft.com/assets/js/fonts.js'])
    assert.equal(await at('https://' + u), 'page ' + new URL('https://' + u).pathname, u);
  assert.equal(await at('https://help.effectdraft.com/fotodraft/'), 'page /help/fotodraft/'); assert.equal(await at('https://account.effectdraft.com/signin/'), 'page /account/signin/');
  console.log('ok  signed out: the website, help and the sign-in steps open; the apps, the fonts, Home, the account and Downloads ask for a sign-in, however the address is written');
  console.log('ok  account.effectdraft.com is the account; the old Home links go to effectdraft.com/home/');
}
let r = await a('/api/auth/signup', { name: 'Mona', email, password, lang: 'en' }); assert.equal(r.status, 201, JSON.stringify(r)); assert.equal(r.emailSent, true); assert.equal(a.jar.ed_session, undefined);
assert.equal((await db.prepare('SELECT password_hash FROM users').first()).password_hash, 'none');
const code = codeOf(mail.at(-1)); assert.equal((await b('/api/auth/verify', { email, code })).status, 400); assert.equal((await a('/api/auth/verify', { email, code })).status, 200); assert.equal((await a('/api/me')).user.email, email);
console.log('ok  sign-up: the code works only in the browser that asked for it');
{ const go = async u => { const r = await mf.dispatchFetch('https://' + u, { redirect: 'manual', headers: { Cookie: Object.entries(a.jar).map(([k, v]) => k + '=' + v).join('; ') } }); return [r.headers.get('Location') || await r.text(), r.headers.get('Cache-Control')]; };
  assert.equal((await go('fonts.effectdraft.com/'))[0], 'https://account.effectdraft.com/agreement/?next=fonts');
  assert.equal((await a('/api/account/agree', { name: 'Mona', lang: 'en' })).ok, true);
  assert.deepEqual(await go('fonts.effectdraft.com/'), ['page /fonts/', 'private, no-cache']); assert.equal((await go('effectdraft.com/home/apps/'))[0], 'page /home/apps/'); assert.equal((await go('ai.effectdraft.com/ar'))[0], 'page /ar/account/ai/');
  const act = await mf.dispatchFetch('https://effectdraft.com/activate?code=AB<x>'), html = await act.text(), nonce = /script-src 'nonce-([^']+)'/.exec(act.headers.get('Content-Security-Policy'))[1]; assert.ok(html.includes(`<script nonce="${nonce}">`)); assert.ok(!html.includes('<x>'));
  const st = await (await mf.dispatchFetch('https://effectdraft.com/api/download/status')).json(); assert.deepEqual(st, { win: false, mac: false, apps: [] });
  console.log('ok  signed in: the agreement first, then every app opens, and nothing of it stays in a shared cache'); }
mailUp = false; r = await b('/api/auth/signup', { name: 'Thief', email: 'boss@example.com', password, lang: 'en' }); assert.equal(r.emailSent, false); assert.equal(b.jar.ed_session, undefined); assert.equal((await db.prepare("SELECT verified_at FROM users WHERE email='boss@example.com'").first()).verified_at, null); mailUp = true;
console.log('ok  when no email can be sent, nobody is let in without proof');
let sent = mail.length; assert.equal((await b('/api/auth/signin', { email, password, remember: false })).ok, true); assert.ok(b.set.find(c => c.startsWith('ed_session=')).includes('Max-Age') === false); assert.equal(mail.length, sent);
const phone = browser('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0) Version/19.0 Safari/605'); await phone('/api/auth/signin', { email, password }); assert.equal(mail.length, sent + 1);
console.log('ok  an email only for a new place, and a session that ends with the browser when they ask for it');
r = await b('/api/account/security'); assert.equal(r.sessions.length, 3); assert.equal((await b('/api/account/security/others', {})).count, 2); assert.equal((await phone('/api/me')).status, 401);
await db.prepare("UPDATE sessions SET proved_at='2020-01-01'").run(); assert.equal((await b('/api/account/delete', { confirm: 'DELETE' })).error, 'prove'); assert.equal((await b('/api/account/security/prove', { password })).ok, true); assert.equal((await b('/api/account/delete', { confirm: 'DELETE' })).ok, true); assert.equal(await db.prepare('SELECT COUNT(*) AS n FROM users WHERE email=?').bind(email).first('n'), 0);
console.log('ok  the places, signing out the others, and deleting only after confirming'); await mf.dispose();
