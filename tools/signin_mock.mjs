// Sign-in security in the real Workers runtime: src/signin.js on a real D1 with every migration applied, and the few helpers
// the worker gives it. Used by signin_check.mjs and signin_page_check.py. The whole worker is checked by worker_check.mjs.
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const ENTRY = `
import * as S from './src/signin.js';
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
const sha256 = async s => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const randToken = () => b64(crypto.getRandomValues(new Uint8Array(32)).buffer), nowISO = () => new Date().toISOString();
const json = (o, status = 200, extra = {}) => { const h = new Headers({ 'Content-Type': 'application/json' }); for (const [k, v] of Object.entries(extra)) [v].flat().forEach(x => h.append(k, x)); return new Response(JSON.stringify(o), { status, headers: h }); };
const sessionToken = req => /(?:^|; )ed_session=([^;]+)/.exec(req.headers.get('Cookie') || '')?.[1] || null;
const counts = new Map();
const k = { json, sha256, randToken, nowISO, sessionToken, banMessage: () => 'banned', alertNewPlace: async () => {}, hashPassword: p => sha256('h' + p), checkPassword: async (p, h) => await sha256('h' + p) === h,
  rateLimit: async (e, key, max) => { const n = (counts.get(key) || 0) + 1; counts.set(key, n); return n <= max; },
  parseClient: req => ({ device: 'Windows PC', os: 'Windows', browser: 'Chrome 143', deviceType: 'Desktop', ...JSON.parse(req.headers.get('x-client') || '{}') }),
  recordAuthEvent: (env, req, id, kind, method) => env.DB.prepare('INSERT INTO auth_events (user_id,kind,method,device,os,browser,city,country,created_at) VALUES (?,?,?,?,?,?,?,?,?)').bind(id, kind, method, 'Windows PC', 'Windows', 'Chrome 143', 'Cairo', 'EG', nowISO()).run(),
  currentUser: async (req, env) => { const t = sessionToken(req); return t && env.DB.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?').bind(await sha256(t)).first(); },
  loginCookies: async (env, id, req, kind, method) => { await k.recordAuthEvent(env, req, id, kind, method); const t = randToken(), h = await sha256(t); await env.DB.prepare('INSERT INTO sessions (token_hash,user_id,created_at,expires_at) VALUES (?,?,?,?)').bind(h, id, nowISO(), new Date(Date.now() + 864e5).toISOString()).run(); await S.describeSession(env, k, h, req, method); return ['ed_session=' + t + '; HttpOnly; Secure; Path=/; Domain=.effectdraft.com; Max-Age=86400']; } };
export default { async fetch(req, env) {
  const url = new URL(req.url), path = url.pathname, body = req.method === 'POST' ? await req.json() : {}, user = e => env.DB.prepare('SELECT * FROM users WHERE email=?').bind(e).first();
  if (path === '/_forget') { counts.clear(); return json({}); }
  if (path === '/_age') { await env.DB.prepare("UPDATE sessions SET proved_at='2020-01-01'").run(); return json({}); }
  if (path === '/_signup') { let u = await user(body.email); const id = u?.id || crypto.randomUUID(); if (!u) await env.DB.prepare('INSERT INTO users (id,name,email,password_hash,created_at) VALUES (?,?,?,?,?)').bind(id, body.name, body.email, S.NO_PASSWORD, nowISO()).run(); const h = await S.holdSignup(env, k, { userId: id, email: body.email, name: body.name, passwordHash: await k.hashPassword(body.password) }); return json({ code: await h.code() }, 201, { 'Set-Cookie': h.cookie }); }
  if (path === '/_resend') return json({ sent: await S.resendSignup(env, k, req, body.email) });
  if (path === '/_verify') { const id = await S.finishSignup(env, k, req, body.email, body.code); if (!id) return json({ error: 'token' }, 400); await env.DB.prepare('UPDATE users SET verified_at=? WHERE id=?').bind(nowISO(), id).run(); return json({ ok: true }, 200, { 'Set-Cookie': await k.loginCookies(env, id, req, 'verify', 'email') }); }
  if (path === '/_claim') { await S.claimEmail(env, body.email); return json({}); }
  if (path === '/_leaked') return json({ leaked: await S.leaked(body.password) });
  if (path === '/api/me') { const u = await k.currentUser(req, env); return u ? json({ user: { name: u.name, email: u.email, google: false, plan: 'Free', verified: true }, downloads: [] }) : json({ user: null }, 401); }
  if (path === '/api/account/delete') { const h = await sha256(sessionToken(req) || ''); if (!await S.proved(env, h)) return json({ error: 'prove' }, 403); await env.DB.prepare('DELETE FROM users WHERE id=(SELECT user_id FROM sessions WHERE token_hash=?)').bind(h).run(); return json({ ok: true }); }
  if (path === '/api/auth/signin') { const u = await user(body.email); if (!u) return json({ error: 'invalid' }, 401); if (!await k.checkPassword(body.password, u.password_hash)) { const h = await S.unconfirmed(env, k, u, body.email, body.password); return h ? json({ error: 'unverified', code: await h.code() }, 403, { 'Set-Cookie': h.cookie }) : json({ error: 'invalid' }, 401); } return await S.secondStep(env, k, u, true) || json({ ok: true }, 200, { 'Set-Cookie': await k.loginCookies(env, u.id, req, 'signin', 'email') }); }
  return await S.handleSignin(req, env, k, path, body, '1.1.1.1') || json({ error: 'not_found' }, 404);
} };`;
export async function start({ port, upTo = Infinity } = {}) {
  const { outputFiles } = await build({ stdin: { contents: ENTRY, resolveDir: root }, bundle: true, format: 'esm', write: false, conditions: ['workerd', 'worker', 'browser'] });
  const set = { leaks: null };
  const mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: outputFiles[0].text, compatibilityDate: '2026-04-01', port, d1Databases: ['DB'],
    async outboundService(req) { if (!set.leaks) return new Response('down', { status: 503 }); set.asked = new URL(req.url).pathname; return new Response(set.leaks); } }));
  const db = await mf.getD1Database('DB');
  for (const f of (await readdir(root + 'migrations')).sort()) if (+f.slice(0, 4) <= upTo)
    for (const q of (await readFile(root + 'migrations/' + f, 'utf8')).replace(/--.*$/gm, '').split(';')) if (q.trim()) await db.prepare(q).run();
  return { mf, db, set };
}
