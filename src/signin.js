// Sign-in security: passkeys, the second step, recovery codes, the list of places signed in, proving it is you before
// something that cannot be undone, and sign-ups that only become an account in the browser that started them.
// The worker passes its own helpers in `k` (json, rateLimit, sendEmail, sha256, randToken, hashPassword, checkPassword,
// nowISO, parseClient, loginCookies, recordAuthEvent, isOwnerUser). Until migration 0020 is applied everything here answers
// "not_ready" and the rest of the sign-in works as it did before.
import { generateRegistrationOptions, verifyRegistrationResponse, generateAuthenticationOptions, verifyAuthenticationResponse } from '@simplewebauthn/server';
import { isoBase64URL } from '@simplewebauthn/server/helpers';

const RP = 'effectdraft.com', HOSTS = ['', 'account.', 'ai.', 'pdf.', 'quick.', 'foto.', 'fonts.', 'community.', 'exchange.', 'help.', 'get.'];
const ORIGINS = HOSTS.map(h => `https://${h}${RP}`);
const PROOF_MIN = 10, TICKET_MIN = 5, MAX_PASSKEYS = 10, CODES = 10;
export const NO_PASSWORD = 'none'; // never matches a password
const cookie = (name, v, age, path = '/api') => `${name}=${v}; HttpOnly; Secure; SameSite=Lax; Path=${path}; Domain=.${RP}; Max-Age=${age}`;
const jar = (req, name) => { for (const p of (req.headers.get('Cookie') || '').split(';')) { const i = p.indexOf('='); if (i > 0 && p.slice(0, i).trim() === name) return p.slice(i + 1).trim(); } return ''; };
const later = min => new Date(Date.now() + min * 60e3).toISOString();
const missing = e => /no such (table|column)|has no column/i.test(String(e?.message || e));

/** A password found in known leaks is refused. Only the first five letters of its SHA-1 leave the server; if the service is down, nobody is held up. */
export async function leaked(password) {
  try {
    const h = [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password)))].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
    const r = await fetch(`https://api.pwnedpasswords.com/range/${h.slice(0, 5)}`, { headers: { 'Add-Padding': 'true' }, signal: AbortSignal.timeout(1500) });
    if (!r.ok) return false;
    return (await r.text()).split('\n').some(l => { const [t, n] = l.trim().split(':'); return t === h.slice(5) && +n > 0; });
  } catch { return false; }
}

// ---- Sessions ----
const place = req => [req?.cf?.city, req?.cf?.country].filter(Boolean).join(', ') || null;
/** The session row with where it is. False when migration 0020 is not there yet. */
export async function describeSession(env, k, hash, req, method) {
  if (!req) return false;
  const c = k.parseClient(req), now = k.nowISO();
  try {
    await env.DB.prepare('UPDATE sessions SET device=?,browser=?,os=?,place=?,method=?,last_seen_at=?,proved_at=? WHERE token_hash=?')
      .bind(c.device || null, c.browser || null, c.os || null, place(req), method, now, now, hash).run();
    return true;
  } catch (e) { if (!missing(e)) console.error('session', e.message); return false; }
}
export const touchSession = (env, k, hash) => env.DB.prepare('UPDATE sessions SET last_seen_at=? WHERE token_hash=? AND (last_seen_at IS NULL OR last_seen_at<?)')
  .bind(k.nowISO(), hash, new Date(Date.now() - 600e3).toISOString()).run().catch(() => {});
/** Did this session prove who it is a few minutes ago? Before migration 0020 the answer is yes, as it was. */
export async function proved(env, hash) {
  try { const s = await env.DB.prepare('SELECT proved_at FROM sessions WHERE token_hash=?').bind(hash).first(); return !!s?.proved_at && s.proved_at > new Date(Date.now() - PROOF_MIN * 60e3).toISOString(); }
  catch (e) { return missing(e); }
}
const prove = (env, k, hash) => env.DB.prepare('UPDATE sessions SET proved_at=? WHERE token_hash=?').bind(k.nowISO(), hash).run();
/** Has this account been signed in from this browser, system and country in the last 90 days? */
export async function knownPlace(env, k, userId, req) {
  const c = k.parseClient(req);
  return !!await env.DB.prepare("SELECT 1 AS x FROM auth_events WHERE user_id=? AND kind IN ('signin','signup','verify') AND COALESCE(os,'')=? AND COALESCE(device,'')=? AND COALESCE(country,'')=? AND substr(COALESCE(browser,''),1,4)=? LIMIT 1")
    .bind(userId, c.os || '', c.device || '', req.cf?.country || '', (c.browser || '').slice(0, 4)).first().catch(() => null);
}

// ---- Sign-up: the password typed in this browser only counts together with the code and this browser's cookie ----
// Without that, someone could start an account with another person's email and a password of their own, and be let in the
// day the real owner confirms the email.
export async function holdSignup(env, k, { userId, email, name, passwordHash }) {
  const secret = k.randToken();
  try {
    await env.DB.prepare('INSERT INTO pending_signups (secret_hash,user_id,name,password_hash,expires_at) VALUES (?,?,?,?,?)').bind(await k.sha256(secret), userId, name, passwordHash, later(24 * 60)).run();
  } catch (e) { if (missing(e)) return null; throw e; }
  await env.DB.prepare('DELETE FROM pending_signups WHERE expires_at<?').bind(k.nowISO()).run().catch(() => {});
  return { cookie: cookie('ed_su', secret, 86400), code: () => signupCode(env, k, userId, email, secret) };
}
async function signupCode(env, k, userId, email, secret) {
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
  await env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await k.sha256(`${email}:${code}:${secret}`), userId, 'verify-code', later(60), k.nowISO()).run();
  return code;
}
const pendingOf = async (env, k, req) => {
  const secret = jar(req, 'ed_su'); if (!secret) return null;
  const row = await env.DB.prepare('SELECT * FROM pending_signups WHERE secret_hash=? AND expires_at>?').bind(await k.sha256(secret), k.nowISO()).first().catch(() => null);
  return row && { ...row, secret };
};
/** The code for this browser's sign-up, sent again. Null: this browser did not start one. */
export async function resendSignup(env, k, req, email) {
  const p = await pendingOf(env, k, req); if (!p) return null;
  const u = await env.DB.prepare('SELECT id,email,lang,verified_at FROM users WHERE id=?').bind(p.user_id).first();
  if (!u || u.verified_at || u.email !== email) return null;
  return { code: await signupCode(env, k, u.id, email, p.secret), name: p.name, lang: u.lang };
}
/** The account of a right code, now with the name and password typed in this browser and nobody else signed in. */
export async function finishSignup(env, k, req, email, code) {
  const p = await pendingOf(env, k, req); if (!p) return null;
  const hash = await k.sha256(`${email}:${code}:${p.secret}`);
  const t = await env.DB.prepare("UPDATE email_tokens SET used_at=? WHERE token_hash=? AND kind='verify-code' AND used_at IS NULL AND expires_at>? RETURNING user_id").bind(k.nowISO(), hash, k.nowISO()).first();
  if (!t || t.user_id !== p.user_id) return null;
  await env.DB.batch([
    env.DB.prepare('UPDATE users SET name=?,password_hash=? WHERE id=?').bind(p.name, p.password_hash, p.user_id),
    env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(p.user_id),
    env.DB.prepare('DELETE FROM pending_signups WHERE user_id=?').bind(p.user_id)]);
  return p.user_id;
}
/** Signing in before confirming the email: the right password brings the code, in this browser. */
export async function unconfirmed(env, k, u, email, password) {
  if (u.verified_at || u.password_hash !== NO_PASSWORD) return null;
  const rows = await env.DB.prepare('SELECT name,password_hash FROM pending_signups WHERE user_id=? AND expires_at>? ORDER BY expires_at DESC LIMIT 5').bind(u.id, k.nowISO()).all().then(r => r.results).catch(() => []);
  for (const r of rows) if (await k.checkPassword(password, r.password_hash)) return holdSignup(env, k, { userId: u.id, email, name: r.name, passwordHash: r.password_hash }).then(h => h && { ...h, name: r.name });
  return null;
}
/** Google proves the email: whatever was started with it before, unconfirmed, is not theirs. */
export async function claimEmail(env, email) {
  const u = await env.DB.prepare('SELECT id FROM users WHERE email=? AND verified_at IS NULL').bind(email).first();
  if (!u) return;
  await env.DB.batch([env.DB.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(NO_PASSWORD, u.id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(u.id)]);
  await env.DB.prepare('DELETE FROM pending_signups WHERE user_id=?').bind(u.id).run().catch(() => {});
}

// ---- Tickets: a challenge that belongs to one browser and is used once ----
async function ticket(env, k, kind, challenge, userId = null, data = null) {
  const t = k.randToken();
  await env.DB.prepare('DELETE FROM auth_challenges WHERE expires_at<?').bind(k.nowISO()).run();
  await env.DB.prepare('INSERT INTO auth_challenges (ticket_hash,kind,user_id,challenge,data,expires_at) VALUES (?,?,?,?,?,?)').bind(await k.sha256(t), kind, userId, challenge, data, later(TICKET_MIN)).run();
  return cookie('ed_wa', t, TICKET_MIN * 60);
}
const peek = async (env, k, req, kinds) => { const t = jar(req, 'ed_wa'); if (!t) return null; const r = await env.DB.prepare('SELECT * FROM auth_challenges WHERE ticket_hash=? AND expires_at>?').bind(await k.sha256(t), k.nowISO()).first(); return r && kinds.includes(r.kind) ? r : null; };
const spend = async (env, row) => !!(await env.DB.prepare('DELETE FROM auth_challenges WHERE ticket_hash=?').bind(row.ticket_hash).run()).meta.changes;
const CLEAR = cookie('ed_wa', '', 0);

const keysOf = (env, id) => env.DB.prepare('SELECT * FROM passkeys WHERE user_id=? ORDER BY created_at').bind(id).all().then(r => r.results);
const list = keys => keys.map(x => ({ id: x.id, transports: x.transports ? JSON.parse(x.transports) : undefined }));
/** The passkey of a genuine answer to this challenge, or null. */
async function check(env, k, response, row) {
  const key = typeof response?.id === 'string' && await env.DB.prepare('SELECT * FROM passkeys WHERE id=?').bind(response.id).first();
  if (!key || (row.user_id && row.user_id !== key.user_id)) return null;
  const v = await verifyAuthenticationResponse({ response, expectedChallenge: row.challenge, expectedOrigin: ORIGINS, expectedRPID: RP, requireUserVerification: true,
    credential: { id: key.id, publicKey: isoBase64URL.toBuffer(key.public_key), counter: key.counter, transports: list([key])[0].transports } }).catch(e => { console.error('passkey', e.message); return null; });
  if (!v?.verified) return null;
  await env.DB.prepare('UPDATE passkeys SET counter=?,last_used_at=? WHERE id=?').bind(v.authenticationInfo.newCounter, k.nowISO(), key.id).run();
  return key;
}
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
async function newCodes(env, k, userId) {
  const abc = 'ABCDEFGHJKMNPQRSTVWXYZ23456789', out = [];
  while (out.length < CODES) { let s = ''; while (s.length < 10) { const b = crypto.getRandomValues(new Uint8Array(1))[0]; if (b < 240) s += abc[b % 30]; } out.push(s); }
  await env.DB.batch([env.DB.prepare('DELETE FROM recovery_codes WHERE user_id=?').bind(userId),
    ...await Promise.all(out.map(async c => env.DB.prepare('INSERT INTO recovery_codes (code_hash,user_id) VALUES (?,?)').bind(await k.sha256(`${userId}:${c}`), userId)))]);
  return out.map(c => c.slice(0, 5) + '-' + c.slice(5));
}

/** After a right password: null to go on, or the answer that asks for the second step. */
export async function secondStep(env, k, u, remember) {
  let row; try { row = await env.DB.prepare('SELECT two_step FROM users WHERE id=?').bind(u.id).first(); } catch { return null; }
  if (!row?.two_step) return null;
  const keys = await keysOf(env, u.id); if (!keys.length) return null;
  const options = await generateAuthenticationOptions({ rpID: RP, allowCredentials: list(keys), userVerification: 'required' });
  return k.json({ ok: true, step: 'passkey', options }, 200, { 'Set-Cookie': await ticket(env, k, 'step', options.challenge, u.id, remember ? '1' : '') });
}

/** Everything under /api/auth/passkey, /api/auth/recovery and /api/account/security. Null: not one of these. */
export async function handleSignin(req, env, k, path, body, ip) {
  if (!/^\/api\/(auth\/(passkey|recovery)|account\/security)(\/|$)/.test(path)) return null;
  try { return await route(req, env, k, path, body, ip); }
  catch (e) { if (missing(e)) return k.json({ error: 'not_ready' }, 503); throw e; }
}
async function route(req, env, k, path, body, ip) {
  const { json } = k, is = (m, p) => req.method === m && path === p;
  const enter = async (userId, method, remember) => {
    const u = await env.DB.prepare('SELECT id,name,email,lang,verified_at,banned_at,ban_reason FROM users WHERE id=?').bind(userId).first();
    if (!u) return json({ error: 'invalid' }, 401);
    if (u.banned_at) return json({ error: 'banned', message: k.banMessage(u.lang, u.ban_reason) }, 403);
    await k.alertNewPlace(env, req, u);
    return json({ ok: true }, 200, { 'Set-Cookie': [CLEAR, ...await k.loginCookies(env, u.id, req, 'signin', method, remember)] });
  };

  // signing in with a passkey: no email, no password
  if (is('POST', '/api/auth/passkey/options')) {
    if (!await k.rateLimit(env, `passkey:${ip}`, 40, 900)) return json({ error: 'locked' }, 429);
    const options = await generateAuthenticationOptions({ rpID: RP, userVerification: 'required' });
    return json({ ok: true, options }, 200, { 'Set-Cookie': await ticket(env, k, 'signin', options.challenge) });
  }
  if (is('POST', '/api/auth/passkey')) {
    if (!await k.rateLimit(env, `passkey-in:${ip}`, 20, 900)) return json({ error: 'locked' }, 429);
    const row = await peek(env, k, req, ['signin', 'step']);
    if (!row || !await spend(env, row)) return json({ error: 'expired' }, 400);
    const key = await check(env, k, body.response, row);
    return key ? enter(key.user_id, 'passkey', row.kind === 'signin' || row.data === '1') : json({ error: 'passkey' }, 401, { 'Set-Cookie': CLEAR });
  }
  // the second step without the device that has the passkey: one of the ten codes
  if (is('POST', '/api/auth/recovery')) {
    const row = await peek(env, k, req, ['step']);
    if (!row) return json({ error: 'expired' }, 400);
    if (!await k.rateLimit(env, `recovery:${row.user_id}`, 6, 900)) return json({ error: 'locked' }, 429);
    const used = await env.DB.prepare('UPDATE recovery_codes SET used_at=? WHERE code_hash=? AND user_id=? AND used_at IS NULL').bind(k.nowISO(), await k.sha256(`${row.user_id}:${cleanCode(body.code)}`), row.user_id).run();
    if (!used.meta.changes) return json({ error: 'code' }, 401);
    return await spend(env, row) ? enter(row.user_id, 'recovery', row.data === '1') : json({ error: 'expired' }, 400);
  }

  // everything below is for someone signed in
  const u = await k.currentUser(req, env); if (!u) return json({ error: 'signin' }, 401);
  const hash = await k.sha256(k.sessionToken(req));
  if (is('GET', '/api/account/security')) {
    const [keys, sess, me, left, events, fresh] = await Promise.all([keysOf(env, u.id),
      env.DB.prepare('SELECT token_hash,device,browser,os,place,method,created_at,last_seen_at FROM sessions WHERE user_id=? AND expires_at>? ORDER BY COALESCE(last_seen_at,created_at) DESC LIMIT 30').bind(u.id, k.nowISO()).all(),
      env.DB.prepare('SELECT two_step,password_hash FROM users WHERE id=?').bind(u.id).first(),
      env.DB.prepare('SELECT COUNT(*) AS n FROM recovery_codes WHERE user_id=? AND used_at IS NULL').bind(u.id).first(),
      env.DB.prepare('SELECT kind,method,device,os,browser,city,country,created_at FROM auth_events WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 12').bind(u.id).all(), proved(env, hash)]);
    return json({ ok: true, twoStep: !!me.two_step, codesLeft: left.n, fresh, max: MAX_PASSKEYS,
      passkeys: keys.map(x => ({ id: x.id, name: x.name, synced: !!x.synced, createdAt: x.created_at, lastUsedAt: x.last_used_at })),
      sessions: sess.results.map(s => ({ id: s.token_hash.slice(0, 20), here: s.token_hash === hash, device: s.device, browser: s.browser, os: s.os, place: s.place, method: s.method, createdAt: s.created_at, lastSeenAt: s.last_seen_at })),
      activity: events.results.map(e => ({ kind: e.kind, method: e.method, device: e.device, os: e.os, browser: e.browser, place: [e.city, e.country].filter(Boolean).join(', '), at: e.created_at })) });
  }
  if (is('POST', '/api/account/security/session')) {
    const id = String(body.id || ''); if (id.length !== 20) return json({ error: 'invalid' }, 400);
    const r = await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND substr(token_hash,1,20)=? AND token_hash<>?').bind(u.id, id, hash).run();
    return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404);
  }
  if (is('POST', '/api/account/security/others')) {
    const r = await env.DB.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').bind(u.id, hash).run();
    return json({ ok: true, count: r.meta.changes });
  }

  // proving it is you, by password or passkey. It lasts ten minutes, for this session only.
  if (is('POST', '/api/account/security/prove/options')) {
    const keys = await keysOf(env, u.id); if (!keys.length) return json({ ok: true, options: null });
    const options = await generateAuthenticationOptions({ rpID: RP, allowCredentials: list(keys), userVerification: 'required' });
    return json({ ok: true, options }, 200, { 'Set-Cookie': await ticket(env, k, 'prove', options.challenge, u.id) });
  }
  if (is('POST', '/api/account/security/prove')) {
    if (!await k.rateLimit(env, `prove:${u.id}`, 8, 900)) return json({ error: 'locked' }, 429);
    if (body.response) {
      const row = await peek(env, k, req, ['prove']);
      if (!row || row.user_id !== u.id || !await spend(env, row)) return json({ error: 'expired' }, 400);
      if (!await check(env, k, body.response, row)) return json({ error: 'passkey' }, 401);
    } else {
      const row = await env.DB.prepare('SELECT password_hash,two_step FROM users WHERE id=?').bind(u.id).first();
      if (row.two_step) return json({ error: 'passkey_only' }, 403); // with the second step on, a password alone proves nothing
      if (typeof body.password !== 'string' || !await k.checkPassword(body.password, row.password_hash)) return json({ error: 'invalid' }, 401);
    }
    await prove(env, k, hash);
    return json({ ok: true });
  }
  if (!await proved(env, hash)) return json({ error: 'prove' }, 403);

  if (is('POST', '/api/account/security/passkey/options')) {
    if (!u.verified_at) return json({ error: 'unverified' }, 403);
    const keys = await keysOf(env, u.id); if (keys.length >= MAX_PASSKEYS) return json({ error: 'too_many' }, 409);
    const options = await generateRegistrationOptions({ rpName: 'EffectDraft', rpID: RP, userName: u.email, userDisplayName: u.name, userID: new TextEncoder().encode(u.id), attestationType: 'none',
      excludeCredentials: list(keys), authenticatorSelection: { residentKey: 'required', userVerification: 'required' }, supportedAlgorithmIDs: [-7, -257] });
    return json({ ok: true, options }, 200, { 'Set-Cookie': await ticket(env, k, 'add', options.challenge, u.id) });
  }
  if (is('POST', '/api/account/security/passkey')) {
    const row = await peek(env, k, req, ['add']);
    if (!row || row.user_id !== u.id || !await spend(env, row)) return json({ error: 'expired' }, 400);
    const v = await verifyRegistrationResponse({ response: body.response, expectedChallenge: row.challenge, expectedOrigin: ORIGINS, expectedRPID: RP, requireUserVerification: true }).catch(e => { console.error('passkey add', e.message); return null; });
    if (!v?.verified) return json({ error: 'passkey' }, 400, { 'Set-Cookie': CLEAR });
    const { credential: c, credentialBackedUp } = v.registrationInfo, at = k.parseClient(req);
    const name = (typeof body.name === 'string' ? body.name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 40) : '') || at.device || 'Passkey';
    const tr = (c.transports || []).filter(x => ['usb', 'nfc', 'ble', 'internal', 'hybrid', 'cable', 'smart-card'].includes(x));
    await env.DB.prepare('INSERT INTO passkeys (id,user_id,public_key,counter,transports,name,synced,created_at) VALUES (?,?,?,?,?,?,?,?)').bind(c.id, u.id, isoBase64URL.fromBuffer(c.publicKey), c.counter, tr.length ? JSON.stringify(tr) : null, name, credentialBackedUp ? 1 : 0, k.nowISO()).run();
    await k.recordAuthEvent(env, req, u.id, 'passkey_added', 'passkey');
    return json({ ok: true, id: c.id, name }, 201, { 'Set-Cookie': CLEAR });
  }
  if (is('POST', '/api/account/security/passkey/remove')) {
    const keys = await keysOf(env, u.id), two = (await env.DB.prepare('SELECT two_step FROM users WHERE id=?').bind(u.id).first()).two_step;
    if (two && keys.length < 2) return json({ error: 'last_passkey' }, 409); // turn the second step off first
    const r = await env.DB.prepare('DELETE FROM passkeys WHERE id=? AND user_id=?').bind(String(body.id || ''), u.id).run();
    if (r.meta.changes) await k.recordAuthEvent(env, req, u.id, 'passkey_removed', 'passkey');
    return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404);
  }
  if (is('POST', '/api/account/security/two-step')) {
    if (body.on && !(await keysOf(env, u.id)).length) return json({ error: 'needs_passkey' }, 409);
    const codes = body.on ? await newCodes(env, k, u.id) : null;
    await env.DB.prepare('UPDATE users SET two_step=? WHERE id=?').bind(body.on ? 1 : 0, u.id).run();
    if (!body.on) await env.DB.prepare('DELETE FROM recovery_codes WHERE user_id=?').bind(u.id).run();
    await k.recordAuthEvent(env, req, u.id, body.on ? 'two_step_on' : 'two_step_off', 'passkey');
    return json({ ok: true, twoStep: !!body.on, codes });
  }
  if (is('POST', '/api/account/security/codes')) return json({ ok: true, codes: await newCodes(env, k, u.id) });
  return json({ error: 'not_found' }, 404);
}
