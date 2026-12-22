// What sign-in promises, on a real database. Run: node --no-warnings tools/signin_check.mjs (passkeys themselves: signin_page_check.py)
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { start } from './signin_mock.mjs';
const w = await start();
const browser = () => { const jar = {}; const go = async (path, body) => { const r = await w.mf.dispatchFetch('https://account.effectdraft.com' + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ') }, body: body && JSON.stringify(body) }); for (const c of r.headers.getSetCookie()) { const [n, v] = c.split(';')[0].split('='); jar[n] = v; } return { status: r.status, ...await r.json() }; }; go.jar = jar; return go; };
let n = 0; const test = async (name, fn) => { await w.db.exec('DELETE FROM users'); await browser()('/_forget'); await fn(); n++; console.log('ok  ' + name); };
const PW = 'Correct horse 9', join = async (b, email = 'mona@example.com', password = PW, name = 'Mona') => { const { code } = await b('/_signup', { email, password, name }); return b('/_verify', { email, code }); };

await test('someone else starts an account with your email: your code, your password, and they are not in', async () => {
  const thief = browser(), you = browser(), email = 'you@example.com';
  await thief('/_signup', { email, password: 'thief password 1', name: 'Thief' });
  const mine = await you('/_signup', { email, password: PW, name: 'You' });
  await thief('/_signup', { email, password: 'thief password 2', name: 'Thief' }); // and once more, after you
  assert.equal((await thief('/_verify', { email, code: mine.code })).status, 400);
  assert.equal((await you('/_verify', { email, code: mine.code })).status, 200);
  assert.equal((await thief('/api/auth/signin', { email, password: 'thief password 2' })).status, 401);
  assert.equal((await browser()('/api/auth/signin', { email, password: PW })).ok, true);
  assert.equal((await w.db.prepare('SELECT name FROM users').first()).name, 'You');
});
await test('a code works once, and only in the browser that asked for it', async () => {
  const a = browser(), b = browser(), email = 'a@example.com', { code } = await a('/_signup', { email, password: PW, name: 'A' });
  assert.equal((await b('/_verify', { email, code })).status, 400);
  assert.equal((await b('/_resend', { email })).sent, null);
  const again = await a('/_resend', { email }); assert.match(again.sent.code, /^\d{6}$/);
  assert.equal((await a('/_verify', { email, code: again.sent.code })).status, 200);
  assert.equal((await a('/_verify', { email, code: again.sent.code })).status, 400);
});
await test('signing in before confirming brings a new code to this browser; a wrong password brings nothing', async () => {
  const a = browser(), b = browser(), email = 'b@example.com'; await a('/_signup', { email, password: PW, name: 'B' });
  assert.equal((await b('/api/auth/signin', { email, password: 'wrong password' })).error, 'invalid');
  const r = await b('/api/auth/signin', { email, password: PW }); assert.equal(r.error, 'unverified');
  assert.equal((await b('/_verify', { email, code: r.code })).status, 200);
});
await test('Google proves the email: an unconfirmed password stops working', async () => {
  const a = browser(), email = 'c@example.com'; await a('/_signup', { email, password: PW, name: 'C' }); await a('/_claim', { email });
  assert.equal((await a('/api/auth/signin', { email, password: PW })).error, 'invalid');
});
await test('the list of places, signing one out, and signing out the others', async () => {
  const a = browser(), b = browser(), c = browser(); await join(a);
  for (const x of [b, c]) await x('/api/auth/signin', { email: 'mona@example.com', password: PW });
  let s = await a('/api/account/security'); assert.equal(s.sessions.length, 3); assert.equal(s.sessions.filter(x => x.here).length, 1); assert.equal(s.sessions[0].device, 'Windows PC');
  assert.equal(JSON.stringify(s).includes(a.jar.ed_session), false);
  const ofB = (await b('/api/account/security')).sessions.find(x => x.here).id;
  assert.equal((await a('/api/account/security/session', { id: ofB })).ok, true); assert.equal((await b('/api/account/security')).status, 401);
  assert.equal((await a('/api/account/security/session', { id: s.sessions.find(x => x.here).id })).status, 404); // not this one, by mistake
  assert.equal((await a('/api/account/security/others', {})).count, 1); assert.equal((await c('/api/account/security')).status, 401);
});
await test('nobody can end another person\'s session', async () => {
  const a = browser(), b = browser(); await join(a); await join(b, 'other@example.com');
  const id = (await b('/api/account/security')).sessions[0].id;
  assert.equal((await a('/api/account/security/session', { id })).status, 404); assert.equal((await b('/api/account/security')).status, 200);
});
await test('what matters asks who you are again after ten minutes', async () => {
  const a = browser(); await join(a);
  assert.equal((await a('/api/account/security/passkey/options', {})).ok, true); // just signed in
  await a('/_age', {});
  for (const p of ['/api/account/security/passkey/options', '/api/account/security/passkey', '/api/account/security/passkey/remove', '/api/account/security/two-step', '/api/account/security/codes', '/api/account/delete']) assert.equal((await a(p, {})).error, 'prove', p);
  assert.equal((await a('/api/account/security/prove', { password: 'wrong' })).error, 'invalid');
  assert.equal((await a('/api/account/security/prove', { password: PW })).ok, true);
  assert.equal((await a('/api/account/security/passkey/options', {})).ok, true);
});
await test('guessing the password there stops after eight tries', async () => {
  const a = browser(); await join(a); let last; for (let i = 0; i < 9; i++) last = await a('/api/account/security/prove', { password: 'x' + i }); assert.equal(last.error, 'locked');
});
await test('the second step needs a passkey, and answers made up do not pass', async () => {
  const a = browser(); await join(a);
  assert.equal((await a('/api/account/security/two-step', { on: true })).error, 'needs_passkey');
  const o = await browser()('/api/auth/passkey', { response: { id: 'x' } }); assert.equal(o.error, 'expired');
  const b = browser(); await b('/api/auth/passkey/options', {}); assert.equal((await b('/api/auth/passkey', { response: { id: 'nope' } })).error, 'passkey'); assert.equal((await b('/api/auth/passkey', { response: { id: 'nope' } })).error, 'expired');
});
await test('a leaked password is refused, five letters are all that leaves, and a silent service stops nobody', async () => {
  const h = createHash('sha1').update('Password123!').digest('hex').toUpperCase(), a = browser();
  assert.equal((await a('/_leaked', { password: 'Password123!' })).leaked, false);
  w.set.leaks = `${h.slice(5)}:4821\r\n${'0'.repeat(35)}:0`; assert.equal((await a('/_leaked', { password: 'Password123!' })).leaked, true); assert.equal(w.set.asked, '/range/' + h.slice(0, 5));
  assert.equal((await a('/_leaked', { password: 'something else 7' })).leaked, false); w.set.leaks = null;
});
await w.mf.dispose();
{ const old = await start({ upTo: 19 }), r = await old.mf.dispatchFetch('https://x/api/auth/passkey/options', { method: 'POST', body: '{}' }); assert.equal(r.status, 503); assert.equal((await r.json()).error, 'not_ready'); await old.mf.dispose(); n++; console.log('ok  before migration 0020 it says so and nothing breaks'); }
console.log(n, 'passed');
