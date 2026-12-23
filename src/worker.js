// effectdraft.com — API on the same domain: accounts, waitlist, downloads.
// Static site is served from Workers Static Assets (dist/). Secrets via wrangler secret:
//   RESEND_API_KEY (optional; without it email tokens are created but not sent)
//   OPENROUTER_API_KEY (Draft AI only; Worker secret, never in the repo or the browser)
//   TURNSTILE_SECRET (optional; enforced only when set and a token is supplied/required by config)
import { EMAILS } from './email-templates.js';
import { handleAi } from './ai.js';
import { serveFilm } from './film.js';
import { handleSocial, runSocial, renewSocial, socialMedia } from './social.js';
import { socialPage } from './social-page.js';
import { handleLibrary, handleLibraryDesk, dropLibrary, libraryOf } from './library.js';
import { libraryPage } from './library-page.js';
import { handleSignin, secondStep, describeSession, touchSession, proved, knownPlace, leaked, holdSignup, resendSignup, finishSignup, unconfirmed, claimEmail, NO_PASSWORD } from './signin.js';
import { gate, keepPrivate, lockedPage } from './gate.js';
import { mustSign, signTerms, signaturesOf, dropSignatures, signatureList, SIGNATURES_SECTION } from './terms.js';
// The three places (owner, 22 Dec 2026): effectdraft.com is the website, effectdraft.com/home/ is where the signed-in
// apps and files are, and account.effectdraft.com is the account and nothing else.
const HOME_URL = 'https://effectdraft.com';
const COOKIE = 'ed_session';
const OLD_COOKIE = '__Host-ed_session';
const SESSION_DAYS = 30;
const enc = new TextEncoder();

// Worker-generated pages (admin/activate) get the same hardening as the
// static site's _headers; CSP allows only their own inline script/style.
const SEC_HEADERS = {
  'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=(), display-capture=(), serial=(), bluetooth=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Permitted-Cross-Domain-Policies': 'none',
  'Origin-Agent-Cluster': '?1',
};
// frame-src blob: + img-src blob: are for PDFDraft's in-browser previews
// (a blob: PDF in an iframe, extracted page images) — the file never leaves
// the device for a preview, so blob: is the whole allowance.
// The one script of each such page carries a fresh nonce, so nothing else that reaches the page can run.
const pageCsp = nonce => PAGE_CSP.replace("script-src 'none'", `script-src 'nonce-${nonce}'`);
const PAGE_CSP = "default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src blob:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests";
const json = (obj, status = 200, extra = {}) => {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...SEC_HEADERS,
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
  for (const [k, v] of Object.entries(extra)) (Array.isArray(v) ? v : [v]).forEach(x => h.append(k, x));
  return new Response(JSON.stringify(obj), { status, headers: h });
};
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sha256 = async s => b64(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const randToken = () => b64(crypto.getRandomValues(new Uint8Array(32)).buffer);
const nowISO = () => new Date().toISOString();
async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({secret:env.TURNSTILE_SECRET, response:token, remoteip:ip}) });
  const j = await r.json().catch(()=>({})); return !!j.success;
}
const validEmail = e => typeof e === 'string' && e.length <= 254 && /^\S+@\S+\.\S+$/.test(e);

// OWASP recommends 600k PBKDF2-HMAC-SHA256 iterations; Workers caps a single
// deriveBits call at 100k, so chain 100k-rounds (output feeds the next round).
// Stored format keeps the total, and old 100k hashes verify identically.
const PBKDF2_ITERATIONS = 600000;
async function pbkdf2(password, salt, iterations) {
  let input = enc.encode(password), remaining = iterations;
  while (remaining > 0) {
    const round = Math.min(100000, remaining);
    const key = await crypto.subtle.importKey('raw', input, 'PBKDF2', false, ['deriveBits']);
    input = new Uint8Array(await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: round, hash: 'SHA-256' }, key, 256));
    remaining -= round;
  }
  return input;
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const bits = await pbkdf2(password, salt, PBKDF2_ITERATIONS);
  return `pbkdf2$${PBKDF2_ITERATIONS}$${b64(salt.buffer)}$${b64(bits.buffer)}`;
}
async function checkPassword(password, stored) {
  const [, iter, salt, hash] = String(stored || '').split('$');
  if (!iter || !salt || !hash) return false;
  const bits = await pbkdf2(password, unb64(salt), +iter);
  const a = b64(bits.buffer);
  if (a.length !== hash.length) return false;
  let diff = 0; for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

// Transparently upgrade pre-600k hashes on successful sign-in/activation.
async function maybeRehash(env, userId, password, stored) {
  const iter = +String(stored || '').split('$')[1];
  if (iter && iter < PBKDF2_ITERATIONS)
    await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .bind(await hashPassword(password), userId).run().catch(() => {});
}
async function rateLimit(env, key, max, windowSec, lockSec = 900) {
  const now = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare('SELECT count, window_start, locked_until FROM rate_limits WHERE key = ?').bind(key).first();
  if (row && row.locked_until > now) return false;
  if (!row || now - row.window_start >= windowSec) {
    await env.DB.prepare('INSERT INTO rate_limits (key, count, window_start, locked_until) VALUES (?, 1, ?, 0) ON CONFLICT(key) DO UPDATE SET count = 1, window_start = excluded.window_start, locked_until = 0')
      .bind(key, now).run();
    return true;
  }
  const count = row.count + 1;
  const locked = count > max ? now + lockSec : 0;
  await env.DB.prepare('UPDATE rate_limits SET count = ?, locked_until = ? WHERE key = ?').bind(count, locked, key).run();
  return count <= max;
}

async function sendEmail(env, to, lang, kind, vars = {}) {
  if (!env.RESEND_API_KEY) return false;
  const tpl = (EMAILS[lang === 'ar' ? 'ar' : 'en'] || {})[kind];
  if (!tpl) return false;
  const esc = v => String(v ?? '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const code = String(vars.code || '');
  const all = { name: vars.name || (lang === 'ar' ? 'صديقنا' : 'there'), year: new Date().getFullYear(),
    link: vars.link || 'https://effectdraft.com', secure_link: vars.secure_link || 'https://effectdraft.com/account/',
    unsubscribe_link: vars.unsubscribe_link || 'https://effectdraft.com', code,
    time: vars.time || '', device: vars.device || '', browser: vars.browser || '', ip: vars.ip || '', location: vars.location || '' };
  for (let i = 0; i < 6; i++) all['code_' + (i + 1)] = code[i] || '';
  const fill = (t, html) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => html && !/link$/.test(k) ? esc(all[k]) : String(all[k] ?? ''));
  // Only the waitlist/news email is bulk mail: it carries RFC 8058 one-click
  // unsubscribe headers Gmail/Yahoo require for bulk senders. Transactional
  // mail (codes, sign-in alerts, billing) deliberately has none, so mailbox
  // providers treat it as personal/important instead of promotions/updates.
  const headers = kind === 'waitlist' && vars.unsubscribe_link
    ? { 'List-Unsubscribe': `<${vars.unsubscribe_link}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }
    : undefined;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'EffectDraft <email@effectdraft.com>', reply_to: 'support@effectdraft.com', to: [to],
      subject: fill(tpl.subject, false), html: fill(tpl.html, true), text: fill(tpl.text, false), headers,
      tags: [{ name: 'category', value: kind }] }),
  });
  return r.ok;
}

async function welcomeOnce(env, u) {
  const row = await env.DB.prepare('SELECT welcomed_at FROM users WHERE id = ?').bind(u.id).first().catch(() => null);
  if (row && !row.welcomed_at) {
    const sent = await sendEmail(env, u.email, u.lang, 'welcome', { name: u.name });
    if (sent) await env.DB.prepare('UPDATE users SET welcomed_at = ? WHERE id = ?').bind(nowISO(), u.id).run().catch(() => {});
    return sent;
  }
  return false;
}
async function makeToken(env, userId, kind, hours) {
  const token = randToken();
  await env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(await sha256(token), userId, kind, new Date(Date.now() + hours * 3600e3).toISOString(), nowISO()).run();
  return token;
}
async function useToken(env, token, kind) {
  if (!token) return null;
  const hash = await sha256(token);
  const row = await env.DB.prepare('SELECT user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND kind = ?').bind(hash, kind).first();
  if (!row || row.used_at || row.expires_at < nowISO()) return null;
  await env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE token_hash = ?').bind(nowISO(), hash).run();
  return row.user_id;
}

// maxAge null: the cookie goes when the browser closes ("Keep me signed in" is off)
const cookieAge = maxAge => maxAge === null ? '' : `; Max-Age=${maxAge}`;
function sessionCookie(token, maxAge = SESSION_DAYS * 86400) {
  return `${COOKIE}=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Domain=.effectdraft.com${cookieAge(maxAge)}`;
}
const flagCookie = (on = true, maxAge = SESSION_DAYS * 86400) => `ed_in=${on ? 1 : ''}; Secure; SameSite=Lax; Path=/; Domain=.effectdraft.com${cookieAge(on ? maxAge : 0)}`;
const loginCookies = async (env, id, req = null, kind = 'signin', method = 'email', remember = true) => {
  if (req) await recordAuthEvent(env, req, id, kind, method);
  const age = remember ? SESSION_DAYS * 86400 : null;
  return [sessionCookie(await createSession(env, id, req, method, remember), age), flagCookie(true, age)];
};
// An email about a sign-in goes out only when it comes from a browser, system or country this account has not used.
async function alertNewPlace(env, req, u) {
  if (await welcomeOnce(env, u) || await knownPlace(env, SIGNIN, u.id, req)) return;
  const c = parseClient(req);
  await sendEmail(env, u.email, u.lang, 'signin-alert', { name: u.name, ip: req.headers.get('CF-Connecting-IP') || '',
    time: new Date().toLocaleString(u.lang === 'ar' ? 'ar-EG' : 'en-GB', { timeZone: 'Africa/Cairo' }),
    device: c.device || c.deviceType, browser: c.browser, location: [req.cf?.city, req.cf?.country].filter(Boolean).join(', ') }).catch(() => {});
}
const logoutCookies = () => [sessionCookie('', 0), `${OLD_COOKIE}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`, flagCookie(false)];
const sessionToken = req => { const jar = {};
  for (const part of (req.headers.get('Cookie') || '').split(';')) { const i = part.indexOf('='); if (i > 0) jar[part.slice(0, i).trim()] ??= part.slice(i + 1).trim(); }
  return jar[COOKIE] || jar[OLD_COOKIE] || null; };
async function createSession(env, userId, req = null, method = 'email', remember = true) {
  const token = randToken(), hash = await sha256(token);
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, nowISO()).run();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(hash, userId, nowISO(), new Date(Date.now() + (remember ? SESSION_DAYS : 1) * 86400e3).toISOString()).run();
  await describeSession(env, SIGNIN, hash, req, method);
  return token;
}
const sessionHash = async req => { const t = sessionToken(req); return t ? sha256(t) : ''; };
// ---- Auth security log (admin-only): device / browser / IP per signup & login ----
function parseClient(req) {
  const ua = req.headers.get('User-Agent') || '';
  const chModel = (req.headers.get('Sec-CH-UA-Model') || '').replace(/^"|"$/g, '').trim();
  const chPlatform = (req.headers.get('Sec-CH-UA-Platform') || '').replace(/^"|"$/g, '').trim();
  const chMobile = req.headers.get('Sec-CH-UA-Mobile');
  let os = chPlatform || '';
  if (!os) {
    if (/Android/i.test(ua)) os = 'Android' + ((ua.match(/Android ([\d.]+)/i) || [])[1] ? ' ' + ua.match(/Android ([\d.]+)/i)[1] : '');
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS' + ((ua.match(/OS ([\d_]+)/i) || [])[1] ? ' ' + ua.match(/OS ([\d_]+)/i)[1].replace(/_/g, '.') : '');
    else if (/Windows NT/i.test(ua)) os = 'Windows';
    else if (/Macintosh|Mac OS X/i.test(ua)) os = 'macOS';
    else if (/CrOS/i.test(ua)) os = 'ChromeOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
  }
  let device = chModel, deviceType = 'Desktop';
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) deviceType = 'Tablet';
  else if (/Mobile|Android|iPhone|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua) || chMobile === '?1') deviceType = 'Mobile';
  if (!device) {
    if (/iPhone/i.test(ua)) device = 'iPhone';
    else if (/iPad/i.test(ua)) device = 'iPad';
    else if (/Android/i.test(ua)) {
      const m = ua.match(/Android[^;)]*;\s*([^;)]+?)(?:\s+Build\/[^;)]*)?[;)]/i);
      device = m ? m[1].trim().slice(0, 60) : 'Android';
    } else device = { Windows: 'Windows PC', macOS: 'Mac', ChromeOS: 'Chromebook', Linux: 'Linux PC' }[os] || 'Desktop';
  }
  let browser = '';
  for (const [re, name] of [[/(?:EdgA|EdgiOS|Edg)\/([\d.]+)/, 'Edge'], [/OPR\/([\d.]+)/, 'Opera'],
      [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'], [/YaBrowser\/([\d.]+)/, 'Yandex'],
      [/(?:CriOS|Chrome)\/([\d.]+)/, 'Chrome'], [/(?:FxiOS|Firefox)\/([\d.]+)/, 'Firefox'],
      [/Version\/([\d.]+)[^)]*Safari/, 'Safari']]) {
    const m = ua.match(re); if (m) { browser = name + ' ' + m[1].split('.')[0]; break; }
  }
  if (!browser && /Safari/i.test(ua)) browser = 'Safari';
  return { deviceType, device, os, browser };
}
async function recordAuthEvent(env, req, userId, kind, method = 'email') {
  try {
    const c = parseClient(req);
    await env.DB.prepare(`INSERT INTO auth_events
      (user_id, kind, method, ip, device_type, device, os, browser, country, city, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(userId, kind, method, req.headers.get('CF-Connecting-IP') || null,
        c.deviceType, c.device || null, c.os || null, c.browser || null,
        req.cf?.country || null, req.cf?.city || null, nowISO()).run();
    // Privacy: security log kept 90 days (see privacy policy).
    await env.DB.prepare('DELETE FROM auth_events WHERE created_at < ?')
      .bind(new Date(Date.now() - 90 * 864e5).toISOString()).run().catch(() => {});
  } catch (e) { console.error('auth_event', e.message); }
}
async function currentUser(req, env) {
  const tok = sessionToken(req);
  if (!tok) return null;
  const row = await env.DB.prepare(
    'SELECT u.id, u.name, u.email, u.lang, u.verified_at, u.created_at, u.avatar, u.plan, u.plan_status, u.plan_expires_at, u.plan_period_days, u.auto_renew, u.trial_started_at, u.trial_ends_at, u.cancel_scheduled_at, u.banned_at, u.ban_reason FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?')
    .bind(await sha256(tok), nowISO()).first();
  return row && !row.banned_at ? row : null; // banned account: session is dead everywhere
}
const TRIAL_DAYS = 7, PAYMENT_GRACE_DAYS = 7;
const ADMIN_EMAIL = 'effectdraft@gmail.com';
// The owner account (Google-linked effectdraft@gmail.com) is not a customer:
// no trial, no subscription, no billing — every feature is unlocked.
async function isOwnerUser(env, u) {
  if (!u || (u.email || '').toLowerCase() !== ADMIN_EMAIL) return false;
  const g = await env.DB.prepare("SELECT 1 AS x FROM oauth_accounts WHERE user_id=? AND provider='google'").bind(u.id).first().catch(() => null);
  return !!g;
}
function ownerSubscription(u) {
  const ar = u.lang === 'ar';
  return { plan: 'owner', status: 'owner', label: ar ? 'المالك — إدارة فقط' : 'Owner — management only',
    expiresAt: null, accessEndsAt: null, autoRenew: false, programsActive: true, isTrial: false,
    trialDays: TRIAL_DAYS, trialPlan: 'standard', trialEligible: false, trialNeedsVerification: false, trialStartedAt: null, trialEndsAt: null,
    inGrace: false, graceDays: PAYMENT_GRACE_DAYS, graceEndsAt: null, cancelScheduled: false, cancelScheduledAt: null,
    periodDays: 0, daysRemaining: 0, daysUsed: 0, owner: true, allFeatures: true,
    renewUrl: 'https://effectdraft.com' + (ar ? '/ar' : '') + '/plans/' };
}
const banMessage = (lang, reason) => lang === 'ar'
  ? 'حسابك محظور من استخدام EffectDraft.' + (reason ? ' السبب: ' + reason : '') + ' لو شايف إن ده غلط، كلّمنا على support@effectdraft.com.'
  : 'Your account is banned from EffectDraft.' + (reason ? ' Reason: ' + reason : '') + ' If you think this is a mistake, contact support@effectdraft.com.';
function bannedSubscription(u) {
  const ar = u.lang === 'ar';
  return { plan: u.plan || null, status: 'banned', label: ar ? 'محظور' : 'Banned',
    expiresAt: u.plan_expires_at || null, accessEndsAt: null, autoRenew: false, programsActive: false,
    isTrial: false, trialDays: TRIAL_DAYS, trialPlan: 'standard', trialEligible: false, trialNeedsVerification: false,
    trialStartedAt: u.trial_started_at || null, trialEndsAt: u.trial_ends_at || null,
    inGrace: false, graceDays: PAYMENT_GRACE_DAYS, graceEndsAt: null, cancelScheduled: false, cancelScheduledAt: null,
    periodDays: 0, daysRemaining: 0, daysUsed: 0, banned: true, bannedAt: u.banned_at, banReason: u.ban_reason || null,
    message: banMessage(u.lang, u.ban_reason),
    renewUrl: 'https://effectdraft.com' + (ar ? '/ar' : '') + '/plans/' };
}
// EffectDraft is free with an account (owner decision, 21 December 2026): a verified, unbanned account has
// the apps, downloads and activation. Nothing is charged. The paid-plan code below stays for history only;
// FREE turns it off in one place.
const FREE = true;
function freeSubscription(u) {
  const ar = u.lang === 'ar', ok = !!u.verified_at;
  return { plan: 'free', status: ok ? 'free' : 'unverified', label: ok ? (ar ? 'مجاني' : 'Free') : (ar ? 'أكّد بريدك عشان تستخدم البرامج' : 'Confirm your email to use the apps'),
    expiresAt: null, accessEndsAt: null, autoRenew: false, programsActive: ok, isTrial: false,
    trialDays: 0, trialPlan: null, trialEligible: false, trialNeedsVerification: false, trialStartedAt: null, trialEndsAt: null,
    inGrace: false, graceDays: 0, graceEndsAt: null, cancelScheduled: false, cancelScheduledAt: null,
    periodDays: 0, daysRemaining: 0, daysUsed: 0, free: true,
    renewUrl: 'https://effectdraft.com' + (ar ? '/ar' : '') + '/plans/' };
}
async function subscriptionFor(env, u) {
  if (u.banned_at) return bannedSubscription(u);
  if (await isOwnerUser(env, u)) return ownerSubscription(u);
  return FREE ? freeSubscription(u) : subscription(u);
}
function subscription(u) {
  const ar = u.lang === 'ar', exp = u.plan_expires_at || null, now = Date.now();
  let status = u.plan_status || (u.plan ? 'active' : 'waitlist');
  const graceEndsAt = status === 'past_due' && exp ? new Date(Date.parse(exp) + PAYMENT_GRACE_DAYS * 864e5).toISOString() : null;
  const inGrace = !!graceEndsAt && Date.parse(graceEndsAt) > now;
  if (exp && Date.parse(exp) <= now && (status === 'active' || status === 'trialing')) status = 'expired';
  if (status === 'past_due' && !inGrace) status = 'expired';
  if (!u.plan && (status === 'active' || status === 'trialing')) status = 'waitlist';
  if (status === 'trialing' && u.plan !== 'standard') status = 'expired'; // trial is Standard-only, never Pro
  const isTrial = status === 'trialing';
  const active = !!u.plan && (status === 'active' || isTrial || inGrace);
  const cancelScheduled = !!u.cancel_scheduled_at && active;
  const label = cancelScheduled ? (ar?'الإلغاء مجدول':'Cancellation scheduled')
    : isTrial ? (ar?'تجربة مجانية':'Free trial')
    : inGrace ? (ar?'فترة سماح — حدّث الدفع':'Grace period — update payment')
    : { waitlist: ar?'في قائمة الانتظار':'On the waitlist', active: ar?'نشط':'Active',
    expired: ar?'منتهي — جدّد لتشغيل البرامج':'Expired — renew to run the apps',
    cancelled: ar?'ملغي':'Cancelled', paused: ar?'موقوف مؤقتًا':'Paused', past_due: ar?'الدفع متأخر':'Payment past due' }[status] || status;
  const accessEndsAt = inGrace ? graceEndsAt : exp;
  const rawDaysRemaining = active && accessEndsAt ? Math.max(0, Math.ceil((Date.parse(accessEndsAt) - now) / 864e5)) : 0;
  // No fixed 30-day period: the trial is exactly 7 days; paid/admin access
  // uses the actual days granted (admin-adjustable) or the real Paddle period.
  const storedPeriodDays = parseInt(u.plan_period_days, 10);
  const periodDays = isTrial ? TRIAL_DAYS : (storedPeriodDays > 0 ? storedPeriodDays : rawDaysRemaining);
  const daysRemaining = inGrace ? Math.min(PAYMENT_GRACE_DAYS, rawDaysRemaining)
    : isTrial ? Math.min(TRIAL_DAYS, rawDaysRemaining) : rawDaysRemaining;
  return { plan: u.plan || null, status, label, expiresAt: exp, accessEndsAt, autoRenew: !!u.auto_renew,
    programsActive: active, isTrial, trialDays: TRIAL_DAYS, trialPlan: 'standard',
    // Trial shows for new and old accounts that never used it and never had a
    // subscription. Once a trial/subscription is cancelled or expires, it
    // disappears for good (owner reset-trial is the only way back).
    trialEligible: !!u.verified_at && !u.trial_started_at && !u.plan && status === 'waitlist' && !active,
    trialNeedsVerification: !u.verified_at && !u.trial_started_at && !u.plan && status === 'waitlist' && !active,
    trialStartedAt: u.trial_started_at || null, trialEndsAt: u.trial_ends_at || null,
    inGrace, graceDays: PAYMENT_GRACE_DAYS, graceEndsAt, cancelScheduled,
    cancelScheduledAt: u.cancel_scheduled_at || null,
    periodDays, daysRemaining, daysUsed: active ? Math.max(0, periodDays - daysRemaining) : 0,
    renewUrl: 'https://effectdraft.com' + (ar?'/ar':'') + '/plans/' };
}
// what src/signin.js uses from here
const SIGNIN = { json, rateLimit, sendEmail, sha256, randToken, hashPassword, checkPassword, nowISO, parseClient, loginCookies, recordAuthEvent, currentUser, sessionToken, banMessage, alertNewPlace };
const publicUser = u => u && ({ name: u.name, email: u.email, lang: u.lang, verified: !!u.verified_at, avatar: u.avatar || null, plan: 'waitlist', createdAt: u.created_at });

// ---- Community forum + Exchange (owner decision 2026-12-20) ----
// Cross-subdomain sign-in (community): the account host mints a single-use,
// 5-minute handoff token (stored hashed in email_tokens, kind
// 'community-handoff') and POSTs it to community.effectdraft.com, which
// consumes it once and sets the normal session cookie. The token never
// travels in a URL. Existing sign-in/session logic is untouched; this only
// adds the two handoff endpoints. See docs/subdomains/community.md.
const FORUM_APPS = ['general','filmdraft-pro','motiondraft-pro','fotodraft','audiodraft','draftencoder','vectordraft','drawdraft','layoutdraft','interfacedraft','colordraft','assetdraft','modeldraft','texturedraft','materialdraft','scenedraft','characterdraft','documentdraft','pdfdraft','quickdraft'];
// Moderation word list (owner-editable here): clear profanity + spam phrases,
// English and Arabic. Matching is on normalized text (lowercase, Arabic
// diacritics/tatweel stripped). A hit rejects the post; nothing is stored.
const BANNED_WORDS = ['fuck','shit','bitch','asshole','porn','viagra','casino bonus','free money','crypto giveaway','make money fast','work from home scam',
  'كس امك','ابن الكلب','ابن الشرموطة','شرموطة','منيك','زبي','طيز','قحبة','عاهرة','نيك','خول','متناك','كازينو','ربح سريع','فلوس مجانا','استثمار مضمون'];
const normText = s => String(s || '').toLowerCase().replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
const hasBannedWord = s => { const n = ' ' + normText(s) + ' ';
  return BANNED_WORDS.some(w => { const x = normText(w);
    return /^[a-z ]+$/.test(x) ? new RegExp('(^|[^a-z])' + x.replace(/ /g, '\\s+') + '([^a-z]|$)').test(n) : n.includes(x); }); };
const cleanText = (s, max) => typeof s === 'string' ? s.replace(/\r\n/g, '\n').trim().slice(0, max) : '';
// Forum/Exchange writes are same-host only (tighter than the site-wide
// *.effectdraft.com Origin gate): a page on another subdomain cannot POST here.
const sameHostOrigin = (req, url) => { const o = req.headers.get('Origin');
  if (!o) return true; try { return new URL(o).host === url.host; } catch { return false; } };
async function forumBan(env, userId) {
  return await env.DB.prepare('SELECT id, reason, expires_at, created_at FROM forum_bans WHERE user_id=? AND lifted_at IS NULL AND (expires_at IS NULL OR expires_at>?) ORDER BY created_at DESC LIMIT 1')
    .bind(userId, nowISO()).first().catch(() => null);
}
// Returns { u, owner } or a Response to send back. Posting needs a verified
// account that is not forum-banned; the owner (effectdraft@gmail.com via
// Google, isOwnerUser) is the first moderator and is never forum-banned.
async function forumActor(req, env, url, { write = false } = {}) {
  if (write && !sameHostOrigin(req, url)) return { res: json({ error: 'invalid' }, 403) };
  const u = await currentUser(req, env);
  if (!u) return { res: json({ error: 'signin' }, 401) };
  const owner = await isOwnerUser(env, u);
  if (write && !owner) {
    if (!u.verified_at) return { res: json({ error: 'unverified' }, 403) };
    const ban = await forumBan(env, u.id);
    if (ban) return { res: json({ error: 'forum_banned', reason: ban.reason, expiresAt: ban.expires_at }, 403) };
  }
  return { u, owner };
}
const forumAuthor = r => ({ id: r.author_id, name: r.author_name || 'EffectDraft user' });
const forumThreadOut = (r, meId, owner) => ({
  id: r.id, app: r.app, title: r.title, body: r.body, lang: r.lang, status: r.status,
  acceptedPostId: r.accepted_post_id || null, hidden: !!r.hidden_at,
  author: forumAuthor(r), mine: r.author_id === meId,
  score: r.score || 0, myVote: r.my_vote || 0, answers: r.answers || 0,
  createdAt: r.created_at, lastPostAt: r.last_post_at, ...(owner ? { authorId: r.author_id } : {}) });
const forumPostOut = (r, meId, owner) => ({
  id: r.id, threadId: r.thread_id, body: r.body, hidden: !!r.hidden_at,
  author: forumAuthor(r), mine: r.author_id === meId,
  score: r.score || 0, myVote: r.my_vote || 0, createdAt: r.created_at,
  ...(owner ? { authorId: r.author_id } : {}) });
// Only community-local return paths may be handed back after sign-in.
const communityReturn = v => {
  const s = String(v || '');
  return /^\/(ar\/)?([a-z0-9-]+\/)?(\?id=[A-Za-z0-9-]+)?$/.test(s) && !s.startsWith('//') ? s : '/';
};
const EXCHANGE_CATEGORIES = ['effects','templates','presets','panels','scripts','assets'];
const exchangeOut = (r, withStatus = false) => ({
  slug: r.slug, name: r.name, tagline: r.tagline, description: r.description,
  category: r.category, app: r.app, version: r.version, website: r.website,
  developer: r.developer_name || 'EffectDraft developer', createdAt: r.created_at,
  // No price is shown while buying is closed; the columns stay NULL.
  price: null, buyingOpen: false,
  ...(withStatus ? { status: r.status } : {}) });


// ---- Per-user cloud storage + PDFDraft documents (owner decision 2026-12-21) ----
// Metadata in D1 (migration 0018, user_files), bytes in R2 under
// users/<user_id>/<file_id>/... in the CLOUD bucket when that binding exists,
// otherwise the existing DOWNLOADS bucket (no new bucket needed to launch;
// pick one before launch, files do not move between buckets by themselves).
// Every route needs a session for a verified, unbanned account (the owner
// bypasses only the verified check, like the forum). Rows are always scoped
// by user_id, so another user's file id is indistinguishable from missing.
// Quota: 500 MB per user, 100 MB per file, 1000 files. The metadata row is
// inserted atomically against the quota BEFORE the upload streams to R2, so
// concurrent uploads cannot overshoot the quota; a failed upload removes
// both the row and any partial object. PDFDraft uses the same store through
// /api/pdf/documents (PDF-only upload/list/download/replace). There is no
// server-side PDF processing (merge/compress/edit): the Worker has no PDF
// library and none was added; editing happens in the app, saving the result
// back through PUT .../content.
const CLOUD_QUOTA_BYTES = 500 * 1024 * 1024;
const CLOUD_MAX_FILE_BYTES = 100 * 1024 * 1024;
const CLOUD_MAX_FILES = 1000;
// Extension allowlist -> accepted MIME types (first entry is canonical and is
// what gets stored/served). Executables, scripts and HTML are absent on
// purpose; anything not listed is rejected 415 before a byte is stored.
const CLOUD_TYPES = {
  pdf: ['application/pdf'], txt: ['text/plain'], md: ['text/markdown', 'text/plain'],
  rtf: ['application/rtf', 'text/rtf'], csv: ['text/csv', 'application/vnd.ms-excel', 'text/plain'],
  json: ['application/json', 'text/plain'], epub: ['application/epub+zip'],
  doc: ['application/msword'], docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  odt: ['application/vnd.oasis.opendocument.text'],
  xls: ['application/vnd.ms-excel'], xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  ods: ['application/vnd.oasis.opendocument.spreadsheet'],
  ppt: ['application/vnd.ms-powerpoint'], pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  odp: ['application/vnd.oasis.opendocument.presentation'],
  png: ['image/png'], jpg: ['image/jpeg', 'image/jpg'], jpeg: ['image/jpeg', 'image/jpg'],
  gif: ['image/gif'], webp: ['image/webp'], avif: ['image/avif'], bmp: ['image/bmp', 'image/x-ms-bmp'],
  tif: ['image/tiff'], tiff: ['image/tiff'], svg: ['image/svg+xml'], ico: ['image/x-icon', 'image/vnd.microsoft.icon'],
  heic: ['image/heic'], heif: ['image/heif'],
  mp3: ['audio/mpeg', 'audio/mp3'], wav: ['audio/wav', 'audio/x-wav', 'audio/wave'],
  ogg: ['audio/ogg', 'application/ogg'], oga: ['audio/ogg'], flac: ['audio/flac', 'audio/x-flac'],
  aac: ['audio/aac', 'audio/x-aac'], m4a: ['audio/mp4', 'audio/x-m4a'],
  mp4: ['video/mp4'], mov: ['video/quicktime'], webm: ['video/webm'], mkv: ['video/x-matroska'],
  avi: ['video/x-msvideo', 'video/avi'], m4v: ['video/x-m4v', 'video/mp4'], ogv: ['video/ogg'],
  zip: ['application/zip', 'application/x-zip-compressed'], rar: ['application/vnd.rar', 'application/x-rar-compressed'],
  '7z': ['application/x-7z-compressed'], tar: ['application/x-tar'], gz: ['application/gzip', 'application/x-gzip'],
  ttf: ['font/ttf', 'application/x-font-ttf'], otf: ['font/otf', 'application/x-font-otf'],
  woff: ['font/woff', 'application/font-woff'], woff2: ['font/woff2'],
  psd: ['image/vnd.adobe.photoshop', 'application/octet-stream'], ai: ['application/postscript', 'application/pdf'],
  indd: ['application/x-indesign', 'application/octet-stream'], sketch: ['application/octet-stream'],
  xd: ['application/octet-stream'], blend: ['application/octet-stream'], obj: ['text/plain', 'model/obj'],
  fbx: ['application/octet-stream'], gltf: ['model/gltf+json', 'application/json'], glb: ['model/gltf-binary'],
  stl: ['model/stl', 'application/octet-stream'], dwg: ['image/vnd.dwg', 'application/octet-stream'],
  dxf: ['image/vnd.dxf', 'text/plain', 'application/octet-stream'],
};
const cloudBucket = env => env.CLOUD || env.DOWNLOADS || null;
const isCloudUpload = (path, method) =>
  (method === 'POST' && (path === '/api/cloud/files' || path === '/api/pdf/documents')) ||
  (method === 'PUT' && /^\/api\/(?:cloud\/files|pdf\/documents)\/[^/]+\/content$/.test(path));
const cloudExt = name => { const i = String(name || '').lastIndexOf('.');
  return i > 0 ? String(name).slice(i + 1).toLowerCase() : ''; };
function cleanFileName(raw) {
  let name = String(raw || '').replace(/\\/g, '/').split('/').pop() || '';
  name = name.replace(/[\u0000-\u001f\u007f]/g, '').trim().replace(/^\.+/, '').replace(/[. ]+$/, '');
  const ext = cloudExt(name);
  if (!name || !ext || !CLOUD_TYPES[ext]) return null;
  if (name.length > 180) name = name.slice(0, 180 - ext.length - 1).trim() + '.' + ext;
  return name;
}
// Returns { ext, mime } or { error } — extension must be allowlisted and a
// declared MIME (when it is a real one, not a generic binary type) must agree.
function cloudType(name, declared) {
  const ext = cloudExt(name), allowed = CLOUD_TYPES[ext];
  if (!allowed) return { error: 'unsupported_type', ext };
  const mime = String(declared || '').split(';')[0].trim().toLowerCase();
  if (mime && mime !== 'application/octet-stream' && mime !== 'binary/octet-stream' && !allowed.includes(mime))
    return { error: 'type_mismatch', ext };
  return { ext, mime: allowed[0] };
}
const headAscii = (head, a, b) => String.fromCharCode(...head.slice(a, b));
const headBytes = (head, bytes, off = 0) => bytes.every((v, i) => head[off + i] === v);
// Magic-byte check on the first bytes actually received (not the claimed
// type). Executable magic is rejected whatever the extension says.
function cloudMagicOk(ext, head, size) {
  if (size === 0) return ['txt', 'md', 'csv', 'json'].includes(ext);
  if (headBytes(head, [0x4d, 0x5a]) || headBytes(head, [0x7f, 0x45, 0x4c, 0x46]) ||
      headAscii(head, 0, 2) === '#!') return false; // MZ / ELF / shebang
  const ftyp = headAscii(head, 4, 8) === 'ftyp';
  switch (ext) {
    case 'pdf': case 'ai': return headAscii(head, 0, 5) === '%PDF-' || headAscii(head, 0, 4) === '%!PS';
    case 'png': return headBytes(head, [137, 80, 78, 71, 13, 10, 26, 10]);
    case 'jpg': case 'jpeg': return headBytes(head, [0xff, 0xd8, 0xff]);
    case 'gif': return headAscii(head, 0, 4) === 'GIF8';
    case 'webp': return headAscii(head, 0, 4) === 'RIFF' && headAscii(head, 8, 12) === 'WEBP';
    case 'bmp': return headAscii(head, 0, 2) === 'BM';
    case 'ico': return headBytes(head, [0, 0, 1, 0]);
    case 'tif': case 'tiff': return headBytes(head, [0x49, 0x49, 0x2a, 0]) || headBytes(head, [0x4d, 0x4d, 0, 0x2a]);
    case 'avif': case 'heic': case 'heif':
      return ftyp && ['avif', 'avis', 'mif1', 'mif2', 'heic', 'heix', 'hevc', 'heim'].includes(headAscii(head, 8, 12));
    case 'svg': { const t = headAscii(head, 0, 512).trimStart().toLowerCase();
      return t.startsWith('<') && t.includes('<svg'); }
    case 'mp3': return headAscii(head, 0, 3) === 'ID3' ||
      (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
    case 'wav': return headAscii(head, 0, 4) === 'RIFF' && headAscii(head, 8, 12) === 'WAVE';
    case 'avi': return headAscii(head, 0, 4) === 'RIFF' && headAscii(head, 8, 12) === 'AVI ';
    case 'ogg': case 'oga': case 'ogv': return headAscii(head, 0, 4) === 'OggS';
    case 'flac': return headAscii(head, 0, 4) === 'fLaC';
    case 'aac': return ftyp || (head[0] === 0xff && (head[1] & 0xf6) === 0xf0);
    case 'mp4': case 'm4v': case 'm4a': return ftyp;
    case 'mov': return ftyp || ['moov', 'mdat', 'wide', 'free', 'skip'].includes(headAscii(head, 4, 8));
    case 'webm': case 'mkv': return headBytes(head, [0x1a, 0x45, 0xdf, 0xa3]);
    case 'zip': case 'docx': case 'xlsx': case 'pptx': case 'odt': case 'ods': case 'odp':
    case 'epub': case 'sketch': case 'xd':
      return headBytes(head, [0x50, 0x4b, 0x03, 0x04]) || headBytes(head, [0x50, 0x4b, 0x05, 0x06]) ||
        headBytes(head, [0x50, 0x4b, 0x07, 0x08]);
    case 'rar': return headBytes(head, [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07]);
    case '7z': return headBytes(head, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]);
    case 'gz': return headBytes(head, [0x1f, 0x8b]);
    case 'tar': return headAscii(head, 257, 262) === 'ustar';
    case 'doc': case 'xls': case 'ppt': return headBytes(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    case 'rtf': return headAscii(head, 0, 5) === '{\\rtf';
    case 'psd': return headAscii(head, 0, 4) === '8BPS';
    case 'indd': return headBytes(head, [0x06, 0x06, 0xed, 0xf5]);
    case 'blend': return headAscii(head, 0, 7) === 'BLENDER';
    case 'glb': return headAscii(head, 0, 4) === 'glTF';
    case 'dwg': return headAscii(head, 0, 4) === 'AC10';
    case 'ttf': return headBytes(head, [0, 1, 0, 0]) || ['true', 'typ1'].includes(headAscii(head, 0, 4));
    case 'otf': return headAscii(head, 0, 4) === 'OTTO';
    case 'woff': return headAscii(head, 0, 4) === 'wOFF';
    case 'woff2': return headAscii(head, 0, 4) === 'wOF2';
    case 'txt': case 'md': case 'csv': case 'json': case 'obj': case 'gltf': case 'dxf': {
      if (head.includes(0)) return false;
      const t = headAscii(head, 0, 512).trimStart().toLowerCase();
      if (t.startsWith('<!doctype html') || t.startsWith('<html')) return false;
      if (ext === 'json' || ext === 'gltf') return t.startsWith('{') || t.startsWith('[');
      return true;
    }
    default: return true; // fbx/stl: no reliable magic, executable magic already rejected
  }
}
// Pass-through stream that holds back the first 512 bytes until the magic
// check passes, counts bytes against the declared size, and (for PDFs)
// requires the %%EOF trailer. A failed check errors the stream, so the R2
// put rejects and the caller deletes any partial object.
function cloudSniffStream(ext, size) {
  let held = [], heldLen = 0, head = null, tail = new Uint8Array(0), seen = 0;
  const fail = code => { const e = new Error(code); e.code = code; return e; };
  const checkHead = () => {
    const all = new Uint8Array(heldLen); let off = 0;
    for (const c of held) { all.set(c, off); off += c.length; }
    head = all.slice(0, 512);
    if (!cloudMagicOk(ext, head, size)) throw fail('type_mismatch');
  };
  return new TransformStream({
    transform(chunk, controller) {
      seen += chunk.length;
      if (seen > size) throw fail('size_mismatch');
      const merged = new Uint8Array(tail.length + chunk.length);
      merged.set(tail); merged.set(chunk, tail.length);
      tail = merged.slice(-1024);
      if (head) { controller.enqueue(chunk); return; }
      held.push(chunk); heldLen += chunk.length;
      if (heldLen >= Math.min(512, size)) {
        checkHead();
        for (const c of held) controller.enqueue(c);
        held = [];
      }
    },
    flush(controller) {
      if (!head) { checkHead(); for (const c of held) controller.enqueue(c); held = []; }
      if (seen !== size) throw fail('size_mismatch');
      if (ext === 'pdf' && !headAscii(tail, 0, tail.length).includes('%%EOF'))
        throw fail('type_mismatch');
    },
  });
}
async function storeCloudStream(bucket, key, stream, size, mime) {
  let body = stream, pipe = null;
  // R2 needs a known-length stream in Workers; FixedLengthStream provides it
  // and also fails if the byte count does not match the declared size.
  if (typeof FixedLengthStream !== 'undefined') {
    const fixed = new FixedLengthStream(size);
    pipe = stream.pipeTo(fixed.writable);
    body = fixed.readable;
  }
  const put = bucket.put(key, body, { httpMetadata: { contentType: mime } });
  const results = await Promise.allSettled(pipe ? [put, pipe] : [put]);
  const bad = results.find(r => r.status === 'rejected');
  if (bad) throw bad.reason;
  const head = await bucket.head(key);
  if (!head || head.size !== size) { const e = new Error('size_mismatch'); e.code = 'size_mismatch'; throw e; }
}
const cloudOut = (r, pdfOnly = false) => ({
  id: r.id, name: r.name, size: r.size, mime: r.mime, ext: cloudExt(r.name),
  starred: !!r.starred, createdAt: r.created_at, updatedAt: r.updated_at || r.created_at,
  downloadUrl: (pdfOnly ? '/api/pdf/documents/' : '/api/cloud/files/') + r.id + '/download' });
const cloudUsageOut = row => {
  const used = row ? Number(row.used) || 0 : 0, count = row ? Number(row.n) || 0 : 0;
  return { usedBytes: used, quotaBytes: CLOUD_QUOTA_BYTES,
    remainingBytes: Math.max(0, CLOUD_QUOTA_BYTES - used), fileCount: count,
    maxFiles: CLOUD_MAX_FILES, maxFileBytes: CLOUD_MAX_FILE_BYTES };
};
const cloudUsage = async (env, userId) => cloudUsageOut(await env.DB.prepare(
  'SELECT COALESCE(SUM(size),0) AS used, COUNT(*) AS n FROM user_files WHERE user_id=?')
  .bind(userId).first());
// Session + verified gate for every cloud/PDF route. Writes also require a
// same-host Origin when one is sent (CSRF), like forum writes.
async function cloudActor(req, env, url, write) {
  if (write && !sameHostOrigin(req, url)) return { res: json({ error: 'invalid' }, 403) };
  const u = await currentUser(req, env);
  if (!u) return { res: json({ error: 'signin' }, 401) };
  const owner = await isOwnerUser(env, u);
  if (!u.verified_at && !owner)
    return { res: json({ error: 'unverified',
      verifyUrl: 'https://account.effectdraft.com' + (u.lang === 'ar' ? '/ar' : '') +
        '/verify/?email=' + encodeURIComponent(u.email) }, 403) };
  return { u, owner };
}
const cloudRow = (env, userId, id) => env.DB.prepare(
  'SELECT id,user_id,name,size,mime,r2_key,starred,created_at,updated_at FROM user_files WHERE id=? AND user_id=?')
  .bind(id, userId).first();
const cloudKey = (userId, fileId, name) => 'users/' + userId + '/' + fileId + '/' +
  randToken().slice(0, 12) + '-' +
  name.replace(/[^\w.\-]+/g, '_').slice(0, 80 - cloudExt(name).length - 1) + '.' + cloudExt(name);

// Upload (multipart field "file", or raw body with Content-Length plus
// ?name= / X-File-Name) or replace an existing file's content. Replace
// uploads to a fresh key first and only then swaps the row, so a failed
// save never destroys the previous version.
async function cloudUpload(req, env, url, u, { pdfOnly = false, replaceRow = null } = {}) {
  const bucket = cloudBucket(env);
  if (!bucket) return json({ error: 'cloud_not_configured' }, 503);
  const ct = (req.headers.get('Content-Type') || '').toLowerCase();
  let rawName = '', declared = '', size = null, stream = null, starred = false;
  if (ct.startsWith('multipart/form-data')) {
    const form = await req.formData().catch(() => null);
    const file = form && form.get('file');
    if (!file || typeof file === 'string') return json({ error: 'file_required' }, 400);
    rawName = String(form.get('name') || file.name || '');
    declared = file.type || ''; size = file.size; stream = file.stream();
    starred = ['1', 'true'].includes(String(form.get('starred') || ''));
  } else if (req.body) {
    const len = req.headers.get('Content-Length');
    if (len === null || !/^\d+$/.test(len)) return json({ error: 'length_required' }, 411);
    size = Number(len); declared = ct;
    let headerName = req.headers.get('X-File-Name') || '';
    try { headerName = decodeURIComponent(headerName); } catch { /* keep as sent */ }
    rawName = url.searchParams.get('name') || headerName ||
      (replaceRow ? replaceRow.name : '');
    stream = req.body;
    starred = ['1', 'true'].includes(url.searchParams.get('starred') || '');
  } else return json({ error: 'file_required' }, 400);
  const name = cleanFileName(rawName);
  if (!name) return json({ error: 'unsupported_type',
    message: 'This file type is not allowed in EffectDraft cloud storage.' }, 415);
  const type = cloudType(name, declared);
  if (type.error) return json({ error: type.error, ext: type.ext }, 415);
  if (pdfOnly && type.ext !== 'pdf') return json({ error: 'pdf_only' }, 415);
  if (replaceRow && cloudExt(replaceRow.name) !== type.ext &&
      !(['jpg', 'jpeg'].includes(cloudExt(replaceRow.name)) && ['jpg', 'jpeg'].includes(type.ext)))
    return json({ error: 'type_mismatch', message: 'Replacement must keep the same file type.' }, 415);
  if (!Number.isSafeInteger(size) || size < 0) return json({ error: 'invalid' }, 400);
  if (size > CLOUD_MAX_FILE_BYTES)
    return json({ error: 'file_too_large', maxFileBytes: CLOUD_MAX_FILE_BYTES }, 413);
  if (size === 0 && !['txt', 'md', 'csv', 'json'].includes(type.ext))
    return json({ error: 'empty_file' }, 400);
  const fileId = replaceRow ? replaceRow.id : crypto.randomUUID();
  const key = cloudKey(u.id, fileId, name), now = nowISO();
  if (!replaceRow) {
    // Atomic quota reservation: the insert only lands if it fits.
    const ins = await env.DB.prepare(
      `INSERT INTO user_files (id,user_id,name,size,mime,r2_key,starred,created_at,updated_at)
       SELECT ?,?,?,?,?,?,?,?,?
       WHERE COALESCE((SELECT SUM(size) FROM user_files WHERE user_id=?),0) + ? <= ?
         AND (SELECT COUNT(*) FROM user_files WHERE user_id=?) < ?`)
      .bind(fileId, u.id, name, size, type.mime, key, starred ? 1 : 0, now, now,
        u.id, size, CLOUD_QUOTA_BYTES, u.id, CLOUD_MAX_FILES).run();
    if (!ins.meta.changes) {
      const usage = await cloudUsage(env, u.id);
      return json({ error: usage.fileCount >= CLOUD_MAX_FILES ? 'too_many_files' : 'quota_exceeded',
        usage }, 413);
    }
  } else {
    const usage = await cloudUsage(env, u.id);
    if (usage.usedBytes - replaceRow.size + size > CLOUD_QUOTA_BYTES)
      return json({ error: 'quota_exceeded', usage }, 413);
  }
  try {
    await storeCloudStream(bucket, key,
      stream.pipeThrough(cloudSniffStream(type.ext, size)), size, type.mime);
  } catch (e) {
    await bucket.delete(key).catch(() => {});
    if (!replaceRow)
      await env.DB.prepare('DELETE FROM user_files WHERE id=? AND user_id=?')
        .bind(fileId, u.id).run().catch(() => {});
    const code = e && e.code;
    if (code === 'type_mismatch')
      return json({ error: 'type_mismatch',
        message: 'File contents do not match its type.' }, 415);
    if (code === 'size_mismatch') return json({ error: 'size_mismatch' }, 400);
    console.error('cloud upload', e && e.message);
    return json({ error: 'storage_failed' }, 502);
  }
  if (replaceRow) {
    const upd = await env.DB.prepare(
      `UPDATE user_files SET name=?,size=?,mime=?,r2_key=?,updated_at=?
       WHERE id=? AND user_id=? AND r2_key=?
         AND COALESCE((SELECT SUM(size) FROM user_files WHERE user_id=?),0)
             - user_files.size + ? <= ?`)
      .bind(name, size, type.mime, key, now, fileId, u.id, replaceRow.r2_key,
        u.id, size, CLOUD_QUOTA_BYTES).run();
    if (!upd.meta.changes) {
      await bucket.delete(key).catch(() => {});
      const current = await cloudRow(env, u.id, fileId);
      if (!current || current.r2_key !== replaceRow.r2_key)
        return json({ error: 'conflict',
          message: 'This file changed while saving. Reload and try again.' }, 409);
      return json({ error: 'quota_exceeded', usage: await cloudUsage(env, u.id) }, 413);
    }
    await bucket.delete(replaceRow.r2_key).catch(() => {});
  }
  const row = await cloudRow(env, u.id, fileId);
  return json({ ok: true, file: cloudOut(row, pdfOnly),
    usage: await cloudUsage(env, u.id) }, replaceRow ? 200 : 201);
}

async function cloudDownload(req, env, url, row, pdfOnly) {
  const bucket = cloudBucket(env);
  if (!bucket) return json({ error: 'cloud_not_configured' }, 503);
  const head = await bucket.head(row.r2_key);
  if (!head) return json({ error: 'not_found' }, 404);
  const inlineWanted = pdfOnly ? url.searchParams.get('download') !== '1'
    : url.searchParams.get('inline') === '1';
  // Inline only for types browsers render safely; SVG/HTML/scripts are never
  // served inline from this origin (SVG is attachment-only).
  const inlineOk = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif',
    'image/webp', 'image/avif', 'image/bmp'].includes(row.mime);
  const disposition = (inlineWanted && inlineOk ? 'inline' : 'attachment') +
    "; filename*=UTF-8''" + encodeURIComponent(row.name);
  const headers = new Headers({ ...SEC_HEADERS,
    'Content-Type': row.mime, 'Content-Disposition': disposition,
    'Cache-Control': 'private, no-store', 'Accept-Ranges': 'bytes',
    'ETag': head.httpEtag || '"' + head.etag + '"',
    'Content-Security-Policy': "sandbox; default-src 'none'; frame-ancestors 'self'" });
  if (inlineWanted && inlineOk) headers.set('X-Frame-Options', 'SAMEORIGIN');
  const inm = req.headers.get('If-None-Match');
  if (inm && inm === headers.get('ETag')) return new Response(null, { status: 304, headers });
  if (req.method === 'HEAD') {
    headers.set('Content-Length', String(head.size));
    return new Response(null, { headers });
  }
  const rm = (req.headers.get('Range') || '').match(/^bytes=(\d*)-(\d*)$/);
  let range, status = 200;
  if (rm && (rm[1] || rm[2])) {
    let start, end;
    if (!rm[1]) { const suffix = Math.min(+rm[2], head.size); start = head.size - suffix; end = head.size - 1; }
    else { start = +rm[1]; end = rm[2] ? Math.min(+rm[2], head.size - 1) : head.size - 1; }
    if (head.size === 0 || start >= head.size || start > end)
      return new Response(null, { status: 416,
        headers: { 'Content-Range': 'bytes */' + head.size, 'Cache-Control': 'private, no-store' } });
    range = { offset: start, length: end - start + 1 }; status = 206;
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + head.size);
    headers.set('Content-Length', String(range.length));
  } else headers.set('Content-Length', String(head.size));
  const obj = await bucket.get(row.r2_key, range ? { range } : undefined);
  if (!obj) return json({ error: 'not_found' }, 404);
  return new Response(obj.body, { status, headers });
}

// All /api/cloud/* and /api/pdf/* routes. PDF routes are the same store
// restricted to PDFs; body is the already-parsed JSON body (uploads bypass
// the JSON gate and stream instead).
async function handleCloud(req, env, url, path, body) {
  if (!body || typeof body !== 'object') body = {};
  const pdfOnly = path.startsWith('/api/pdf/');
  const p = pdfOnly ? path.replace('/api/pdf/documents', '/api/cloud/files')
    .replace('/api/pdf/usage', '/api/cloud/usage').replace('/api/pdf', '/api/cloud') : path;
  const write = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const a = await cloudActor(req, env, url, write);
  if (a.res) return a.res;
  const u = a.u;
  try {
    if (p === '/api/cloud' && req.method === 'GET')
      return json({ ok: true, quotaBytes: CLOUD_QUOTA_BYTES,
        maxFileBytes: CLOUD_MAX_FILE_BYTES, maxFiles: CLOUD_MAX_FILES,
        allowedExtensions: Object.keys(CLOUD_TYPES).sort(),
        usage: await cloudUsage(env, u.id),
        ...(pdfOnly ? { pdf: { upload: true, list: true, download: true,
          replace: true, serverProcessing: false } } : {}) });
    if (p === '/api/cloud/usage' && req.method === 'GET')
      return json({ usage: await cloudUsage(env, u.id) });
    if (p === '/api/cloud/files' && req.method === 'GET') {
      const q = cleanText(url.searchParams.get('q') || '', 80);
      const sort = { name: 'name ASC', size: 'size DESC', oldest: 'created_at ASC',
        starred: 'starred DESC, created_at DESC' }[url.searchParams.get('sort')] ||
        'created_at DESC';
      const limit = Math.max(1, Math.min(200,
        parseInt(url.searchParams.get('limit') || '100', 10) || 100));
      const offset = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);
      const where = ['user_id=?'], binds = [u.id];
      if (pdfOnly) { where.push("mime='application/pdf'"); }
      if (url.searchParams.get('starred') === '1') where.push('starred=1');
      if (q) { where.push("name LIKE ? ESCAPE '\\'");
        binds.push('%' + q.replace(/[%_\\]/g, '\\$&') + '%'); }
      const rows = await env.DB.prepare(
        `SELECT id,name,size,mime,starred,created_at,updated_at FROM user_files
         WHERE ${where.join(' AND ')} ORDER BY ${sort} LIMIT ? OFFSET ?`)
        .bind(...binds, limit, offset).all();
      return json({ files: (rows.results || []).map(r => cloudOut(r, pdfOnly)),
        usage: await cloudUsage(env, u.id), limit, offset });
    }
    if (p === '/api/cloud/files' && req.method === 'POST') {
      if (!await rateLimit(env, 'cloud-upload:' + u.id, 120, 3600))
        return json({ error: 'locked' }, 429);
      return await cloudUpload(req, env, url, u, { pdfOnly });
    }
    if (p === '/api/cloud/files/delete' && req.method === 'POST' && !pdfOnly) {
      const ids = Array.isArray(body.ids)
        ? [...new Set(body.ids.filter(x => typeof x === 'string'))].slice(0, 100) : [];
      if (!ids.length) return json({ error: 'invalid' }, 400);
      const rows = await env.DB.prepare(
        `SELECT id,r2_key FROM user_files WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`)
        .bind(u.id, ...ids).all();
      const bucket = cloudBucket(env);
      if (bucket) await Promise.all((rows.results || [])
        .map(r => bucket.delete(r.r2_key).catch(() => {})));
      const del = await env.DB.prepare(
        `DELETE FROM user_files WHERE user_id=? AND id IN (${ids.map(() => '?').join(',')})`)
        .bind(u.id, ...ids).run();
      return json({ ok: true, deleted: del.meta.changes || 0,
        usage: await cloudUsage(env, u.id) });
    }
    const m = p.match(/^\/api\/cloud\/files\/([^/]+)(\/(download|content|starred|star|unstar|duplicate))?$/);
    if (!m) return json({ error: 'not_found' }, 404);
    let id; try { id = decodeURIComponent(m[1]); } catch { return json({ error: 'not_found' }, 404); }
    const sub = m[3] || '';
    const row = await cloudRow(env, u.id, id);
    if (!row || (pdfOnly && row.mime !== 'application/pdf'))
      return json({ error: 'not_found' }, 404);
    if (!sub && req.method === 'GET')
      return json({ file: cloudOut(row, pdfOnly), usage: await cloudUsage(env, u.id) });
    if (sub === 'download' && (req.method === 'GET' || req.method === 'HEAD'))
      return await cloudDownload(req, env, url, row, pdfOnly);
    if (sub === 'content' && req.method === 'PUT') {
      if (!await rateLimit(env, 'cloud-upload:' + u.id, 120, 3600))
        return json({ error: 'locked' }, 429);
      return await cloudUpload(req, env, url, u, { pdfOnly, replaceRow: row });
    }
    if ((!sub && req.method === 'PATCH') || (sub === 'starred' && req.method === 'PATCH') ||
        ((sub === 'star' || sub === 'unstar') && req.method === 'POST')) {
      let starred = row.starred, name = row.name;
      if (sub === 'star') starred = body.starred === false ? 0 : 1;
      else if (sub === 'unstar') starred = 0;
      else {
        if (body.starred !== undefined) {
          if (typeof body.starred !== 'boolean' && ![0, 1].includes(body.starred))
            return json({ error: 'invalid' }, 400);
          starred = body.starred ? 1 : 0;
        }
        if (sub === 'starred' && body.starred === undefined)
          return json({ error: 'invalid' }, 400);
        if (body.name !== undefined) {
          name = cleanFileName(body.name);
          if (!name) return json({ error: 'unsupported_type' }, 415);
          const sameExt = cloudExt(name) === cloudExt(row.name) ||
            (['jpg', 'jpeg'].includes(cloudExt(name)) &&
             ['jpg', 'jpeg'].includes(cloudExt(row.name)));
          if (!sameExt) return json({ error: 'type_mismatch',
            message: 'Rename must keep the same file type.' }, 415);
        }
      }
      await env.DB.prepare(
        'UPDATE user_files SET name=?,starred=?,updated_at=? WHERE id=? AND user_id=?')
        .bind(name, starred, nowISO(), id, u.id).run();
      return json({ ok: true, file: cloudOut(await cloudRow(env, u.id, id), pdfOnly) });
    }
    if (sub === 'duplicate' && req.method === 'POST') {
      const bucket = cloudBucket(env);
      if (!bucket) return json({ error: 'cloud_not_configured' }, 503);
      if (!await rateLimit(env, 'cloud-upload:' + u.id, 120, 3600))
        return json({ error: 'locked' }, 429);
      const ext = cloudExt(row.name);
      const name = cleanFileName(row.name.slice(0, row.name.length - ext.length - 1) +
        ' copy.' + ext) || row.name;
      const fileId = crypto.randomUUID(), key = cloudKey(u.id, fileId, name), now = nowISO();
      const ins = await env.DB.prepare(
        `INSERT INTO user_files (id,user_id,name,size,mime,r2_key,starred,created_at,updated_at)
         SELECT ?,?,?,?,?,?,?,?,?
         WHERE COALESCE((SELECT SUM(size) FROM user_files WHERE user_id=?),0) + ? <= ?
           AND (SELECT COUNT(*) FROM user_files WHERE user_id=?) < ?`)
        .bind(fileId, u.id, name, row.size, row.mime, key, row.starred, now, now,
          u.id, row.size, CLOUD_QUOTA_BYTES, u.id, CLOUD_MAX_FILES).run();
      if (!ins.meta.changes)
        return json({ error: 'quota_exceeded', usage: await cloudUsage(env, u.id) }, 413);
      try {
        const obj = await bucket.get(row.r2_key);
        if (!obj) throw new Error('source_missing');
        await storeCloudStream(bucket, key, obj.body, row.size, row.mime);
      } catch (e) {
        await bucket.delete(key).catch(() => {});
        await env.DB.prepare('DELETE FROM user_files WHERE id=? AND user_id=?')
          .bind(fileId, u.id).run().catch(() => {});
        return json({ error: 'storage_failed' }, 502);
      }
      return json({ ok: true, file: cloudOut(await cloudRow(env, u.id, fileId), pdfOnly),
        usage: await cloudUsage(env, u.id) }, 201);
    }
    if (!sub && req.method === 'DELETE') {
      const bucket = cloudBucket(env);
      if (bucket) await bucket.delete(row.r2_key).catch(() => {});
      await env.DB.prepare('DELETE FROM user_files WHERE id=? AND user_id=?')
        .bind(id, u.id).run();
      return json({ ok: true, usage: await cloudUsage(env, u.id) });
    }
    return json({ error: 'not_found' }, 404);
  } catch (e) {
    if (e && /no such table.*user_files/i.test(e.message || ''))
      return json({ error: 'cloud_not_ready',
        message: 'Cloud storage migration 0018 has not been applied yet.' }, 503);
    console.error('cloud api', path, e && e.message);
    return json({ error: 'server' }, 500);
  }
}

// ---- Draft AI (owner decision 2026-12-21): free models through OpenRouter ----
// Everything about the models, the streaming and the daily count is in src/ai.js;
// here is only who may use it: a signed-in, verified, unbanned account.
async function draftAi(req, env, ctx, url, path, body) {
  const a = await cloudActor(req, env, url, req.method === 'POST');
  return a.res || handleAi(req, env, ctx, path, body || {}, a, { json, rateLimit, headers: SEC_HEADERS });
}

// ---- OAuth: Google / Apple / Microsoft (secrets via wrangler secret) ----
const OAUTH = {
  google: { id: e => e.GOOGLE_CLIENT_ID, secret: e => e.GOOGLE_CLIENT_SECRET,
    auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile' },
  microsoft: { id: e => e.MICROSOFT_CLIENT_ID, secret: e => e.MICROSOFT_CLIENT_SECRET,
    auth: 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize', token: 'https://login.microsoftonline.com/common/oauth2/v2.0/token',
    scope: 'openid email profile' },
  apple: { id: e => e.APPLE_CLIENT_ID, secret: e => e.APPLE_CLIENT_SECRET,
    auth: 'https://appleid.apple.com/auth/authorize', token: 'https://appleid.apple.com/auth/token',
    scope: 'name email' },
};
const oauthReady = (env, p) => !!(OAUTH[p] && OAUTH[p].id(env) && OAUTH[p].secret(env));
function jwtPayload(tok) {
  const part = tok.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(atob(part + '='.repeat((4 - part.length % 4) % 4)));
}
async function appleClientSecret(env) {
  // APPLE_CLIENT_SECRET may be a ready JWT, or APPLE_PRIVATE_KEY (p8) + APPLE_TEAM_ID + APPLE_KEY_ID
  if (env.APPLE_CLIENT_SECRET) return env.APPLE_CLIENT_SECRET;
  if (!env.APPLE_PRIVATE_KEY || !env.APPLE_TEAM_ID || !env.APPLE_KEY_ID) return null;
  const pem = env.APPLE_PRIVATE_KEY.replace(/-----[^-]+-----/g, '').replace(/\s/g, '');
  const der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const now = Math.floor(Date.now() / 1000);
  const head = b64(enc.encode(JSON.stringify({ alg: 'ES256', kid: env.APPLE_KEY_ID })));
  const body = b64(enc.encode(JSON.stringify({ iss: env.APPLE_TEAM_ID, iat: now, exp: now + 3600, aud: 'https://appleid.apple.com', sub: env.APPLE_CLIENT_ID })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return head + '.' + body + '.' + b64(sig);
}
async function oauthUser(env, provider, profile, lang) {
  const email = (profile.email || '').toLowerCase();
  if (!validEmail(email)) return null;
  let row = await env.DB.prepare('SELECT user_id FROM oauth_accounts WHERE provider = ? AND provider_user_id = ?')
    .bind(provider, profile.sub).first();
  let userId = row && row.user_id; let existing = null;
  if (!userId) {
    existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
    userId = existing ? existing.id : crypto.randomUUID();
    if (!existing)
      await env.DB.prepare('INSERT INTO users (id, name, email, password_hash, lang, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(userId, profile.name || email.split('@')[0], email, 'oauth$' + randToken(), lang, nowISO(), nowISO()).run();
    else await env.DB.prepare('UPDATE users SET verified_at = COALESCE(verified_at, ?) WHERE id = ?').bind(nowISO(), userId).run();
    await env.DB.prepare('INSERT OR IGNORE INTO oauth_accounts (provider, provider_user_id, user_id, created_at) VALUES (?, ?, ?, ?)')
      .bind(provider, profile.sub, userId, nowISO()).run();
  }
  return { userId, isNew: !row && !existing };
}

async function isAdmin(req, env) { return isOwnerUser(env, await currentUser(req, env)); }
const themeLight = req => /(?:^|;\s*)ed_theme=light(?:;|$)/.test(req.headers.get('cookie') || '');
const adminPage = (light, nonce = randToken()) => new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>EffectDraft Admin</title><link rel="icon" href="/assets/brand/favicon.svg"><style>
@font-face{font-family:Geist;src:url(/assets/fonts/geist-latin-400-normal.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:Geist;src:url(/assets/fonts/geist-latin-600-normal.woff2) format('woff2');font-weight:600;font-display:swap}
@font-face{font-family:'IBM Plex Sans Arabic';src:url(/assets/fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2) format('woff2');font-weight:400;font-display:swap}
@font-face{font-family:'IBM Plex Sans Arabic';src:url(/assets/fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2) format('woff2');font-weight:600;font-display:swap}
:root{color-scheme:dark;--bg:#09090b;--bg2:#0f0f12;--card:#151518;--card2:#1c1c20;--line:rgba(255,255,255,.08);--line2:rgba(255,255,255,.14);--ink:#f4f4f5;--sub:#a1a1aa;--dim:#71717a;--sky:#74AAFF;--ease:cubic-bezier(.2,.75,.15,1);--head:Geist,'IBM Plex Sans Arabic',system-ui,sans-serif;--body:'IBM Plex Sans Arabic',Geist,system-ui,sans-serif}
*{box-sizing:border-box;min-width:0}::selection{background:var(--sel,#D65BFF);color:var(--sel-ink,#fff)}::-moz-selection{background:var(--sel,#D65BFF);color:var(--sel-ink,#fff)}section:nth-of-type(6n+1){--sel:#F0A34A;--sel-ink:#0b0b0d}section:nth-of-type(6n+2){--sel:#D65BFF;--sel-ink:#fff}section:nth-of-type(6n+3){--sel:#39C9D6;--sel-ink:#0b0b0d}section:nth-of-type(6n+4){--sel:#9EEB50;--sel-ink:#0b0b0d}section:nth-of-type(6n+5){--sel:#E86DB1;--sel-ink:#0b0b0d}section:nth-of-type(6n){--sel:#F2CF24;--sel-ink:#0b0b0d}body{margin:0;background:radial-gradient(120% 70% at 50% -10%,#17171c,var(--bg) 62%);color:var(--ink);font:16px/1.6 var(--body);overflow-x:clip;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}h1,h2{font-family:var(--head);font-weight:600;letter-spacing:-.02em;margin:0;line-height:1.15}
.wrap{width:min(1240px,100% - 40px);margin-inline:auto}
.nav{position:fixed;inset:0 0 auto;z-index:50;background:rgba(9,9,11,.78);backdrop-filter:saturate(1.5) blur(18px);-webkit-backdrop-filter:saturate(1.5) blur(18px);box-shadow:0 1px 0 var(--line);animation:navin .9s var(--ease) backwards}
.nav .wrap{height:72px;display:flex;align-items:center;gap:20px}
@keyframes navin{from{opacity:0;transform:translateY(-16px);filter:blur(4px)}}
.logo.split{display:inline-grid;overflow:visible}.logo.split>span{grid-area:1/1;display:block;transition:transform .55s cubic-bezier(.22,1,.36,1),filter .55s}
.logo.split img{display:block;height:20px;width:auto}.logo.split .lg-a{clip-path:polygon(-2% -40%,102% -40%,102% 44%,-2% 60%)}.logo.split .lg-b{clip-path:polygon(-2% 60%,102% 44%,102% 140%,-2% 140%)}
@media(hover:hover){.logo.split:hover .lg-a{transform:translate(-1.5px,-2px)}.logo.split:hover .lg-b{transform:translate(1.5px,2px)}}
#admin-out{flex:0 0 auto;border-radius:999px;min-height:38px;padding:0 18px;white-space:nowrap}.admin-badge{margin-inline-start:auto;flex:0 0 auto;padding:5px 13px;border-radius:999px;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px var(--line);font:600 12.5px var(--head);letter-spacing:.08em;color:var(--sub)}
main{padding:132px 0 80px}
.kicker{display:inline-flex;align-items:center;gap:10px;color:var(--sub);font-weight:500;animation:rise .9s var(--ease) backwards}
.kicker::before{content:"";width:22px;height:1.5px;background:var(--ink);transform-origin:right;animation:rule .9s var(--ease) .1s backwards}
@keyframes rule{from{transform:scaleX(0)}}
h1{font-size:clamp(40px,6vw,68px);margin-top:14px;clip-path:ellipse(130% 170% at 50% 100%);animation:oval 1.3s cubic-bezier(.65,0,.35,1) .08s backwards}
@keyframes oval{from{opacity:0;transform:translateY(16%);clip-path:ellipse(20% 0% at 50% 100%)}}
.text-shine{background:linear-gradient(100deg,var(--ink) 42%,#fff 50%,var(--ink) 58%) 0 0/260% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 5.5s ease-in-out infinite}
@keyframes shine{0%{background-position:160% 0}55%,100%{background-position:-60% 0}}
.lead{color:var(--sub);font-size:17px;margin-top:14px;animation:rise .9s var(--ease) .38s backwards}
@keyframes rise{from{opacity:0;transform:translateY(24px);filter:blur(6px)}}
#app{margin-top:42px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px}
.card,.box{position:relative;overflow:hidden;background:var(--card);box-shadow:inset 0 0 0 1px var(--line);border-radius:22px;padding:24px;animation:cardin .9s var(--ease) var(--d,0ms) backwards;transition:transform .35s var(--ease),box-shadow .35s}
.card:hover,.box:hover{transform:translateY(-3px);box-shadow:inset 0 0 0 1px var(--line2),0 24px 50px -30px rgba(0,0,0,.8)}
@keyframes cardin{from{opacity:0;transform:translateY(30px) scale(.97)}}
.card::after,.box::after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 40%,rgba(255,255,255,.14) 50%,transparent 60%);background-size:260% 100%;background-position:160% 0;pointer-events:none;mix-blend-mode:soft-light}
.card:hover::after,.box:hover::after{animation:shine 1.4s ease-in-out}
.num{font:600 40px/1.1 var(--head);letter-spacing:-.03em}
.card span{color:var(--sub);font-size:14.5px}
.toolbar{display:flex;gap:10px;flex-wrap:wrap;margin:22px 0;animation:cardin .9s var(--ease) .35s backwards}
input,select{background:var(--card);color:var(--ink);border:0;box-shadow:inset 0 0 0 1px var(--line2);border-radius:14px;padding:11px 16px;font:inherit;font-size:15px;outline:0;transition:box-shadow .25s,background .25s}
input:focus,select:focus{background:#18181b;box-shadow:inset 0 0 0 1.5px var(--ink),0 0 0 4px rgba(255,255,255,.06)}
#q{flex:1 1 280px;min-height:50px;border-radius:999px;padding-inline:20px}
button,.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;border:0;background:var(--ink);color:#0b0b0d;font:600 14.5px var(--body);cursor:pointer;white-space:nowrap;transition:transform .25s var(--ease),box-shadow .3s,opacity .2s}
button:hover,.btn:hover{transform:translateY(-1px);box-shadow:0 10px 30px -12px rgba(255,255,255,.45)}
button:disabled{opacity:.45;cursor:default;transform:none;box-shadow:none}
button.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line2)}
button.ghost:hover{box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.4)}
.box{margin-top:18px}.box h2{font-size:22px;margin-bottom:8px}
.tablewrap{overflow-x:auto;margin-inline:-6px;padding-inline:6px}
table{width:100%;border-collapse:collapse;font-size:14.5px;min-width:1080px}
td,th{padding:13px 10px;border-bottom:1px solid var(--line);text-align:right;word-break:break-word;vertical-align:middle}
th{color:var(--dim);font-weight:500;font-size:13.5px}
tbody tr{transition:background .25s}tbody tr:hover{background:rgba(255,255,255,.03)}
.muted{color:var(--sub);font-size:13.5px}
button.danger{background:#e5484d;color:#fff}
button.danger:hover{box-shadow:0 10px 30px -12px rgba(229,72,77,.55)}
.banned-badge{display:inline-block;padding:2px 10px;border-radius:999px;background:rgba(229,72,77,.16);color:#ff8589;box-shadow:inset 0 0 0 1px rgba(229,72,77,.4);font:600 12.5px var(--head)}
.overlay{position:fixed;inset:0;z-index:80;background:rgba(0,0,0,.62);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:grid;place-items:center;padding:20px;animation:rise .35s var(--ease) backwards}
.modal{width:min(480px,100%);background:var(--card2);box-shadow:inset 0 0 0 1px var(--line2),0 40px 80px -30px rgba(0,0,0,.9);border-radius:22px;padding:28px}
.modal h2{margin-bottom:6px}
.modal textarea{width:100%;background:var(--card);color:var(--ink);border:0;box-shadow:inset 0 0 0 1px var(--line2);border-radius:14px;padding:12px 16px;font:inherit;resize:vertical;margin:8px 0;outline:0}
.modal textarea:focus{box-shadow:inset 0 0 0 1.5px var(--ink)}
.modal .msg{color:#ff8589;min-height:24px;margin:4px 0 10px}
.actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.actions select,.actions input{border-radius:999px;padding:9px 14px}.actions input{width:96px;text-align:center}
.gate{max-width:560px}.gate p{color:var(--sub);margin-bottom:20px}.gate b{color:var(--ink);font-weight:500}
.loading{color:var(--sub);animation:rise .8s var(--ease) backwards}

.broadcast-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-top:16px}
.broadcast-grid .field{display:grid;gap:7px}.broadcast-grid .wide{grid-column:1/-1}
.broadcast-grid label{color:var(--sub);font-size:14px;font-weight:600}
.broadcast-grid input,.broadcast-grid textarea,.broadcast-grid select{width:100%;border-radius:14px}
.broadcast-grid textarea{background:var(--card2);color:var(--ink);border:0;box-shadow:inset 0 0 0 1px var(--line2);padding:12px 16px;font:inherit;resize:vertical;outline:0}
.broadcast-grid textarea:focus{box-shadow:inset 0 0 0 1.5px var(--ink)}
.broadcast-preview{width:100%;height:520px;border:0;border-radius:18px;background:#09090b;box-shadow:inset 0 0 0 1px var(--line2)}
.broadcast-note{border-radius:16px;padding:14px 16px;background:rgba(255,196,0,.08);box-shadow:inset 0 0 0 1px rgba(255,196,0,.28);color:#f5d98b}
.checkline{display:flex;gap:10px;align-items:flex-start;color:var(--sub)}.checkline input{width:auto;margin-top:5px}
#bc-status{min-height:28px;color:var(--sub)}#bc-status.ok{color:#7ee2a8}#bc-status.err{color:#ff8589}
@media(max-width:760px){.broadcast-grid{grid-template-columns:1fr}.broadcast-preview{height:460px}}
@media(max-width:700px){main{padding-top:96px}.wrap{width:calc(100% - 32px)}.nav .wrap{height:60px;gap:8px}.logo.split img{height:15px}.admin-badge{padding:3px 9px;font-size:11px}#admin-out{min-height:34px!important;padding:0 13px;font-size:13px;margin-inline-start:0!important}h1{font-size:34px!important;line-height:1.25}.lead{font-size:15px}.kicker{font-size:14px}#app{margin-top:26px}.card,.box,.toolbar,.lead,.kicker,.nav{animation-duration:.35s!important;animation-delay:0s!important}h1{animation-duration:.45s!important}.card,.box{padding:18px;border-radius:18px}h1{font-size:42px}.cards{grid-template-columns:repeat(2,minmax(0,1fr))}.num{font-size:32px}.tablewrap{overflow:visible;margin-inline:0;padding-inline:0}table{min-width:0;width:100%}table,tbody,tr,td{display:block}table>tr:first-child,tbody>tr:first-child:has(>th){display:none}tbody tr{padding:14px 0;border-bottom:1px solid var(--line)}tbody tr:last-child{border-bottom:0}td{display:grid;grid-template-columns:92px minmax(0,1fr);gap:12px;align-items:start;padding:7px 0;border:0;text-align:right;word-break:normal;overflow-wrap:anywhere}td::before{content:attr(data-label);color:var(--dim);font-size:13px;font-weight:500}td[colspan]{display:block}td[colspan]::before{content:none}.actions{justify-content:flex-start}.actions select{flex:1 1 170px}.actions input{width:84px}.actions button{flex:1 1 auto;padding-inline:14px}}
@media(max-width:480px){.admin-badge{display:none}.nav .wrap{gap:6px}.nav .btn,#admin-out{min-height:34px!important;padding:0 10px!important;font-size:12.5px;white-space:nowrap}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
${light ? '<style>:root{color-scheme:light;--bg:#fff;--bg2:#f6f6f8;--card:#f4f4f6;--card2:#ececef;--line:rgba(9,9,11,.09);--line2:rgba(9,9,11,.16);--ink:#131316;--sub:#4b4b55;--dim:#62626e;--sky:#1d5fd6}.nav{background:rgba(255,255,255,.82)}img.logo,.logo img{filter:invert(1)}.broadcast-preview{background:#fff}</style>' : ''}</style></head><body>
<header class="nav"><div class="wrap"><a class="logo split" href="https://effectdraft.com/ar/" aria-label="الصفحة الرئيسية لـ EffectDraft"><span class="lg-a"><img src="/assets/brand/effectdraft-logo-white.svg" alt="EffectDraft" width="150" height="20"></span><span class="lg-b" aria-hidden="true"><img src="/assets/brand/effectdraft-logo-white.svg" alt="" width="150" height="20"></span></a><span class="admin-badge">ADMIN</span><a class="btn" href="/admin/library" style="min-height:38px">المراجعة</a><a class="btn" href="/admin/social" style="min-height:38px">النشر</a><button type="button" class="ghost" id="admin-out">تسجيل الخروج</button></div></header>
<main><div class="wrap"><span class="kicker">إدارة EffectDraft</span><h1><span class="text-shine">مرحبًا بك أيها الزعيم</span></h1><p class="lead">كونسول المالك — إدارة فقط، مش حساب عادي: المستخدمين وقائمة الانتظار والأيام والاشتراكات والتجارب والأجهزة والتنزيلات.</p><div id="app"><div class="cards" aria-label="جاري التحميل"><div class="card"><div class="num" style="opacity:.25">…</div><span>جاري التحميل</span></div><div class="card"><div class="num" style="opacity:.25">…</div><span>جاري التحميل</span></div><div class="card"><div class="num" style="opacity:.25">…</div><span>جاري التحميل</span></div><div class="card"><div class="num" style="opacity:.25">…</div><span>جاري التحميل</span></div></div></div></div></main><script nonce="${nonce}">
document.getElementById('admin-out').addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='جاري الخروج…';try{await fetch('/api/auth/signout',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'});}catch(_){}try{localStorage.removeItem('ed-me');localStorage.removeItem('ed-waitlist');sessionStorage.clear();}catch(_){}location.replace('https://effectdraft.com/ar/');});
document.addEventListener('click',e=>{if(e.target.closest('[data-reload]'))location.reload()});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const loadOverview=async(attempt=0)=>{try{const ctl=new AbortController();const timer=setTimeout(()=>ctl.abort(),12000);const r=await fetch('/api/admin/overview',{credentials:'same-origin',cache:'no-store',signal:ctl.signal});clearTimeout(timer);return r;}catch(e){if(attempt<2){await new Promise(res=>setTimeout(res,900*(attempt+1)));return loadOverview(attempt+1);}throw e;}};
loadOverview().then(async r=>{const d=await r.json();const app=document.getElementById('app');
if(!r.ok){app.innerHTML='<div class="box gate"><p>الصفحة غير متاحة.</p></div>';return;}
const rows=(list,cols)=>list.map(x=>'<tr>'+cols.map(c=>'<td>'+esc(x[c]||'—')+'</td>').join('')+'</tr>').join('');
const planName={standard:'Standard $3',pro:'Pro $7'};
const kindName={signup:'تسجيل جديد',signin:'تسجيل دخول',verify:'تأكيد الحساب'};
const typeName={Mobile:'موبايل',Tablet:'تابلت',Desktop:'كمبيوتر'};
const when=x=>x?new Date(x).toLocaleString('ar-EG',{timeZone:'Africa/Cairo',dateStyle:'medium',timeStyle:'short'}):'—';
const devCell=(t,d,os)=>esc([typeName[t]||t,d,os].filter(Boolean).join(' · ')||'—');
const place=(city,country)=>[city,country].filter(Boolean).join('، ');
const urows=d.users.filter(u=>!u.owner).map(u=>'<tr><td>'+esc(u.name)+'<br><span class="'+(u.owner?'banned-badge':'muted')+'"'+(u.owner?' style="background:rgba(255,196,0,.14);color:#ffd166;box-shadow:inset 0 0 0 1px rgba(255,196,0,.45)"':'')+'>'+(u.owner?'المالك — إدارة فقط':'مستخدم عادي')+'</span></td><td>'+esc(u.email)+'</td><td>'+esc((planName[u.subscription.plan]?planName[u.subscription.plan]+' — ':'')+u.subscription.label)+(u.subscription.programsActive&&!u.owner?'<br><span class="muted">باقي '+u.subscription.daysRemaining+(u.subscription.isTrial?' يوم من 7 أيام تجربة':' يوم')+'</span>':'')+(u.subscription.expiresAt?'<br><span class="muted">'+esc(u.subscription.expiresAt.slice(0,10))+'</span>':'')+(u.banned_at?'<br><span class="banned-badge">محظور</span>'+(u.ban_reason?'<br><span class="muted">السبب: '+esc(u.ban_reason)+'</span>':'')+'<br><span class="muted">'+esc(when(u.banned_at))+'</span>':'')+'</td><td>'+devCell(u.last_device_type,u.last_device,u.last_os)+(u.last_seen_at?'<br><span class="muted">'+esc(kindName[u.last_kind]||u.last_kind||'')+' · '+esc(when(u.last_seen_at))+'</span>':'<br><span class="muted">لا يوجد سجل بعد</span>')+'</td><td>'+esc(u.last_browser||'—')+'</td><td dir="ltr" style="text-align:left">'+esc(u.last_ip||'—')+(place(u.last_city,u.last_country)?'<br><span class="muted">'+esc(place(u.last_city,u.last_country))+'</span>':'')+'</td><td>'+esc(u.verified_at?'نعم':'لا')+'</td><td><div class="actions">'+(u.owner?'<span class="muted">المالك — إدارة فقط، مش حساب عادي</span>':'<select data-plan aria-label="اختر الخطة"><option value="standard"'+(u.subscription.plan==='pro'?'':' selected')+'>Standard — $3/شهر</option><option value="pro"'+(u.subscription.plan==='pro'?' selected':'')+'>Pro — $7/شهر</option></select><input data-days type="number" value="7" min="-3650" max="3650" step="1" aria-label="عدد الأيام" title="عدد الأيام: موجب للمنح/الزيادة، سالب للتقليل"><button data-sub="grant" data-email="'+esc(u.email)+'">منح الأيام</button><button class="ghost" data-sub="adjust" data-email="'+esc(u.email)+'">تعديل الأيام (+/-)</button><button class="ghost" data-sub="revoke" data-email="'+esc(u.email)+'">إلغاء الأيام</button><button class="ghost" data-sub="trial" data-email="'+esc(u.email)+'">تجربة Standard 7 أيام فقط</button><button class="ghost" data-sub="reset-trial" data-email="'+esc(u.email)+'">تصفير التجربة</button>')+(u.owner?'':(u.banned_at?'<button data-ban="unban" data-email="'+esc(u.email)+'">فك الحظر</button>':'<button class="danger" data-ban="ban" data-email="'+esc(u.email)+'">حظر الحساب</button>'))+'<button class="ghost" data-sub="revoke-sessions" data-email="'+esc(u.email)+'">إنهاء الجلسات</button></div></td></tr>').join('');
const erows=(d.authEvents||[]).map(e=>'<tr><td>'+esc(kindName[e.kind]||e.kind)+'<br><span class="muted">'+esc(e.method||'')+'</span></td><td>'+esc(e.name)+'<br><span class="muted">'+esc(e.email)+'</span></td><td>'+devCell(e.device_type,e.device,e.os)+'</td><td>'+esc(e.browser||'—')+'</td><td dir="ltr" style="text-align:left">'+esc(e.ip||'—')+(place(e.city,e.country)?'<br><span class="muted">'+esc(place(e.city,e.country))+'</span>':'')+'</td><td>'+esc(when(e.created_at))+'</td></tr>').join('');

const audienceCounts=d.audienceCounts||{all_users:0,opted_in:0};
const bcHistory=(d.broadcasts||[]).map(b=>'<tr><td>'+esc(b.subject_ar)+'<br><span class="muted" dir="ltr">'+esc(b.subject_en)+'</span></td><td>'+esc({test:'تجربة للمالك',opted_in:'مشتركين في الأخبار',all_users:'كل المستخدمين'}[b.audience]||b.audience)+'</td><td>'+esc({sending:'بيتبعت',sent:'اتبعث',partial:'اتبعث جزئيًا',failed:'فشل'}[b.status]||b.status)+'<br><span class="muted">نجح '+b.sent_count+' · فشل '+b.failed_count+' · من '+b.recipient_count+'</span></td><td>'+esc(when(b.sent_at||b.created_at))+'</td></tr>').join('');
const broadcastBox='<div class="box" style="--d:430ms"><h2>إرسال تحديث مهم</h2>'
+'<p class="muted">رسالة بهوية الموقع واللوجو. الافتراضي تجربة ليك بس، ومفيش إرسال حقيقي من غير اختيار الجمهور وكتابة «إرسال» للتأكيد.</p>'
+'<div class="broadcast-grid">'
+'<div class="field"><label for="bc-subject-ar">عنوان الإيميل بالعربي</label><input id="bc-subject-ar" maxlength="140" value="[تجربة] تحديث مهم من EffectDraft"></div>'
+'<div class="field"><label for="bc-subject-en">Email subject (English)</label><input id="bc-subject-en" maxlength="140" dir="ltr" value="[Test] Important update from EffectDraft"></div>'
+'<div class="field"><label for="bc-title-ar">العنوان جوه الرسالة بالعربي</label><input id="bc-title-ar" maxlength="160" value="تحديث مهم وصل"></div>'
+'<div class="field"><label for="bc-title-en">Message title (English)</label><input id="bc-title-en" maxlength="160" dir="ltr" value="An important update is here"></div>'
+'<div class="field"><label for="bc-message-ar">الرسالة بالعربي</label><textarea id="bc-message-ar" rows="6" maxlength="4000">أهلًا، ده تحديث مهم من EffectDraft.\\n\\nدي رسالة تجريبية بنفس هوية الموقع واللوجو، عشان تتأكد من الشكل قبل ما تبعت أي تحديث حقيقي للمستخدمين.</textarea></div>'
+'<div class="field"><label for="bc-message-en">Message (English)</label><textarea id="bc-message-en" rows="6" maxlength="4000" dir="ltr">Hi, this is an important update from EffectDraft.\\n\\nThis is a test message with the site identity and logo, so you can check the design before sending a real update to users.</textarea></div>'
+'<div class="field"><label for="bc-cta-ar">نص الزر بالعربي</label><input id="bc-cta-ar" maxlength="60" value="افتح EffectDraft"></div>'
+'<div class="field"><label for="bc-cta-en">Button label (English)</label><input id="bc-cta-en" maxlength="60" dir="ltr" value="Open EffectDraft"></div>'
+'<div class="field wide"><label for="bc-cta-url">رابط الزر (لازم يكون على effectdraft.com)</label><input id="bc-cta-url" dir="ltr" value="https://effectdraft.com/ar/"></div>'
+'<div class="field"><label for="bc-audience">الجمهور</label><select id="bc-audience"><option value="test" selected>تجربة — ليّا بس (المالك)</option><option value="opted_in">المشتركين في الأخبار فقط ('+audienceCounts.opted_in+')</option><option value="all_users">كل المستخدمين الموثّقين ('+audienceCounts.all_users+') — تحديث خدمة مهم بس</option></select></div>'
+'<div class="field"><label>حماية من الإرسال بالغلط</label><label class="checkline"><input type="checkbox" id="bc-important"><span>ده تحديث خدمة مهم فعلًا (مطلوب لو هتبعت لكل المستخدمين). الأخبار والتسويق للمشتركين في الأخبار فقط.</span></label></div>'
+'<div class="field wide"><label>معاينة الرسالة</label><iframe class="broadcast-preview" id="bc-preview" title="معاينة إيميل التحديث"></iframe></div>'
+'</div><p class="broadcast-note">التجربة بتروح لمالك الموقع بس. الإرسال الحقيقي بيستبعد المحظورين وغير الموثّقين، وبيتسجل في السجل تحت، ونفس الرسالة ما تتبعتش مرتين بنفس رقم الإرسال.</p>'
+'<div class="actions"><button id="bc-test">ابعت تجربة ليّا بس</button><button class="danger" id="bc-send">إرسال للجمهور المختار</button></div>'
+'<p id="bc-status" role="status"></p>'
+'<h2 style="margin-top:26px">سجل الإرسال</h2><div class="tablewrap"><table><tr><th>العنوان</th><th>الجمهور</th><th>النتيجة</th><th>الوقت</th></tr><tbody>'+(bcHistory||'<tr><td colspan="4">لسه مفيش رسائل مبعوثة.</td></tr>')+'</tbody></table></div></div>';
app.innerHTML='<div class="cards">'+[['المستخدمين',d.users.filter(u=>!u.owner).length],['موثّقين',d.users.filter(u=>!u.owner&&u.verified_at).length],['قائمة الانتظار',d.counts.waitlist],['جلسات نشطة',d.counts.sessions],['تنزيلات',d.counts.downloads],['اشتراكات نشطة',d.counts.activeSubs||0],['تجارب نشطة',d.counts.trials||0],['أجهزة مفعلة',d.counts.devices||0],['محظورين',d.counts.banned||0]].map((x,i)=>'<div class="card" style="--d:'+(150+i*70)+'ms"><div class="num">'+x[1]+'</div><span>'+x[0]+'</span></div>').join('')+'</div>'+broadcastBox+'<p class="toolbar"><input id="q" placeholder="ابحث بالإيميل أو الاسم أو الجهاز أو IP"><button class="ghost" data-reload>تحديث</button></p><div class="box" style="--d:500ms"><h2>المستخدمين</h2><div class="tablewrap"><table><tr><th>الاسم</th><th>الإيميل</th><th>الاشتراك</th><th>الجهاز</th><th>المتصفح</th><th>IP</th><th>موثّق</th><th>إجراء</th></tr><tbody id="users">'+(urows||'<tr><td colspan="8">لا يوجد مستخدمون عاديون بعد.</td></tr>')+'</tbody></table></div></div><div class="box" style="--d:540ms"><h2>سجل التسجيل والدخول</h2><p class="muted">آخر 200 عملية — الجهاز والمتصفح وIP لكل تسجيل أو دخول. السجل يُحفظ 90 يومًا.</p><div class="tablewrap"><table><tr><th>العملية</th><th>المستخدم</th><th>الجهاز</th><th>المتصفح</th><th>IP</th><th>الوقت</th></tr><tbody id="events">'+(erows||'<tr><td colspan="6">لا يوجد سجل بعد — هيظهر مع أول تسجيل أو دخول جديد.</td></tr>')+'</tbody></table></div></div><div class="box" style="--d:560ms"><h2>الأجهزة المفعلة</h2><div class="tablewrap"><table><tr><th>المستخدم</th><th>الجهاز</th><th>البرنامج</th><th>آخر ظهور</th><th>الحالة</th><th>إجراء</th></tr><tbody>'+((d.devices||[]).map(x=>'<tr><td>'+esc(x.user_name)+'<br><span class="muted">'+esc(x.email)+'</span></td><td>'+esc(x.name||x.platform||'—')+'<br><span class="muted">'+esc(x.platform||'')+'</span></td><td>'+esc(x.app_id||'—')+' '+esc(x.app_version||'')+'</td><td>'+esc(when(x.last_seen_at))+'</td><td>'+esc(x.revoked_at?'ملغي':'نشط')+'</td><td>'+(x.revoked_at?'—':'<button class="ghost" data-device="'+esc(x.id)+'" data-email="'+esc(x.email)+'">إلغاء الجهاز</button>')+'</td></tr>').join('')||'<tr><td colspan="6">لا توجد أجهزة بعد.</td></tr>')+'</tbody></table></div></div><div class="box" style="--d:570ms"><h2>التنزيلات</h2><div class="tablewrap"><table><tr><th>المستخدم</th><th>المنصة</th><th>الوقت</th></tr><tbody>'+((d.downloads||[]).map(x=>'<tr><td>'+esc(x.name)+'<br><span class="muted">'+esc(x.email)+'</span></td><td>'+esc(x.platform)+'</td><td>'+esc(when(x.at))+'</td></tr>').join('')||'<tr><td colspan="3">لا توجد تنزيلات بعد.</td></tr>')+'</tbody></table></div></div><div class="box" style="--d:580ms"><h2>قائمة الانتظار ('+d.counts.waitlist+')</h2><p class="muted">كل الإيميلات المسجلة في قائمة الانتظار، الأحدث أولًا.</p><div class="tablewrap"><table><tr><th>الإيميل</th><th>اللغة</th><th>التاريخ</th></tr><tbody id="wait">'+((d.waitlist||[]).map(x=>'<tr><td dir="ltr" style="text-align:left">'+esc(x.email)+'</td><td>'+esc(x.lang==='ar'?'عربي':'English')+'</td><td>'+esc(when(x.created_at))+'</td></tr>').join('')||'<tr><td colspan="3">قائمة الانتظار فاضية لسه.</td></tr>')+'</tbody></table></div></div>';
document.querySelectorAll('table').forEach(t=>{const heads=[...t.querySelectorAll('th')].map(h=>h.textContent.trim());t.querySelectorAll('tbody tr').forEach(tr=>[...tr.children].forEach((td,i)=>td.dataset.label=heads[i]||''))});
document.getElementById('q').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('tbody tr').forEach(tr=>tr.style.display=tr.textContent.toLowerCase().includes(q)?'':'none')};
${SIGNATURES_SECTION}
document.querySelectorAll('[data-device]').forEach(b=>b.onclick=async()=>{b.disabled=true;const r=await fetch('/api/admin/subscription',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:b.dataset.email,action:'revoke-device',deviceId:b.dataset.device})});if(r.ok)location.reload();else{b.disabled=false;alert('حصل خطأ')}});
document.querySelectorAll('[data-sub]').forEach(b=>b.onclick=async()=>{b.disabled=true;const r=await fetch('/api/admin/subscription',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:b.dataset.email,action:b.dataset.sub,days:parseInt(b.closest('tr')?.querySelector('[data-days]')?.value,10),plan:(b.closest('tr')?.querySelector('[data-plan]')?.value||'standard')})});if(r.ok)location.reload();else{b.disabled=false;alert('حصل خطأ')}});
document.querySelectorAll('[data-ban]').forEach(b=>b.onclick=()=>{
const ban=b.dataset.ban==='ban';
const ov=document.createElement('div');ov.className='overlay';
ov.innerHTML='<div class="modal" role="dialog" aria-modal="true"><h2>'+(ban?'حظر الحساب':'فك الحظر')+'</h2><p class="muted">'+esc(b.dataset.email)+'</p>'+(ban?'<p>الحساب هيتمنع من الدخول واستخدام الموقع فورًا، والسبب هيوصله في رسالة الدخول والإيميل.</p><textarea id="ban-reason" rows="3" maxlength="500" placeholder="سبب الحظر (مطلوب)"></textarea>':'<p>الحساب هيرجع يقدر يدخل ويستخدم الموقع عادي.</p>')+'<p class="msg" id="ban-msg"></p><div class="actions"><button id="ban-ok"'+(ban?' class="danger"':'')+'>'+(ban?'تأكيد الحظر':'تأكيد فك الحظر')+'</button><button class="ghost" id="ban-cancel">إلغاء</button></div></div>';
document.body.appendChild(ov);
const close=()=>ov.remove();
ov.querySelector('#ban-cancel').onclick=close;
ov.onclick=e=>{if(e.target===ov)close()};
const ta=ov.querySelector('#ban-reason');if(ta)ta.focus();
ov.querySelector('#ban-ok').onclick=async ev=>{
const reason=ta?ta.value.trim():'';
if(ban&&!reason){ov.querySelector('#ban-msg').textContent='اكتب سبب الحظر الأول.';ta.focus();return;}
ev.target.disabled=true;
const r=await fetch('/api/admin/subscription',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:b.dataset.email,action:b.dataset.ban,reason})});
if(r.ok)location.reload();else{ev.target.disabled=false;ov.querySelector('#ban-msg').textContent='حصل خطأ، حاول تاني.';}
};
});
const bcVal=id=>document.getElementById(id).value.trim();
const bcPayload=audience=>({broadcastId:crypto.randomUUID(),audience,confirm:audience!=='test',
important:document.getElementById('bc-important').checked,
subjectAr:bcVal('bc-subject-ar'),subjectEn:bcVal('bc-subject-en'),
titleAr:bcVal('bc-title-ar'),titleEn:bcVal('bc-title-en'),
messageAr:bcVal('bc-message-ar'),messageEn:bcVal('bc-message-en'),
ctaLabelAr:bcVal('bc-cta-ar'),ctaLabelEn:bcVal('bc-cta-en'),ctaUrl:bcVal('bc-cta-url')});
const bcPreview=()=>{
const title=esc(bcVal('bc-title-ar')),message=esc(bcVal('bc-message-ar')).replace(/\\n/g,'<br>'),
cta=esc(bcVal('bc-cta-ar')),url=esc(bcVal('bc-cta-url')||'https://effectdraft.com/ar/');
document.getElementById('bc-preview').srcdoc='<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#09090b;font-family:system-ui,sans-serif"><div style="max-width:600px;margin:auto;padding:32px 14px"><img src="https://effectdraft.com/assets/brand/email-logo.png" width="150" alt="EffectDraft" style="display:block;margin-bottom:22px"><div style="height:5px;border-radius:999px;background:linear-gradient(90deg,#f59e0b,#ec4899,#8b5cf6,#3b82f6,#10b981)"></div><div style="height:14px"></div><div style="background:#151518;border:1px solid #232328;border-radius:22px;padding:40px;color:#f4f4f5"><span style="display:inline-block;padding:6px 13px;border-radius:999px;background:#f4f4f5;color:#09090b;font-size:13px;font-weight:700">تجربة — تحديث مهم</span><h1 style="font-size:30px;line-height:1.2;margin:18px 0 14px">'+title+'</h1><p style="color:#a1a1aa;font-size:16px;line-height:1.65;margin:0">'+message+'</p>'+(cta?'<p style="margin:28px 0 0"><a href="'+url+'" style="display:inline-block;background:#f4f4f5;color:#09090b;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:600">'+cta+'</a></p>':'')+'</div><p style="color:#71717a;font-size:13px;padding:22px 6px 0">EffectDraft — effectdraft.com</p></div></body></html>';
};
['bc-title-ar','bc-message-ar','bc-cta-ar','bc-cta-url'].forEach(id=>document.getElementById(id).addEventListener('input',bcPreview));
const bcFrame=document.getElementById('bc-preview');try{if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){bcPreview();io.disconnect();}},{rootMargin:'600px'});io.observe(bcFrame);}else bcPreview();}catch(_){}
const bcStatus=(text,ok)=>{const el=document.getElementById('bc-status');el.textContent=text;el.className=ok===true?'ok':ok===false?'err':'';};
const bcDoSend=async(audience,btn)=>{
btn.disabled=true;bcStatus(audience==='test'?'بنبعت التجربة ليك بس…':'بنبعت دلوقتي…');
try{
const r=await fetch('/api/admin/broadcast',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(bcPayload(audience))});
const d=await r.json().catch(()=>({}));
if(r.ok&&d.ok){bcStatus('اتبعث: نجح '+d.sent+' من '+d.recipientCount+(d.failed?'، وفشل '+d.failed:''),true);
if(audience!=='test')setTimeout(()=>location.reload(),1400);}
else bcStatus(d.message||'ما اتبعتش، راجع البيانات وحاول تاني.',false);
}catch(e){bcStatus('ما اتبعتش بسبب خطأ في الاتصال.',false);}
btn.disabled=false;
};
document.getElementById('bc-test').onclick=e=>bcDoSend('test',e.currentTarget);
document.getElementById('bc-send').onclick=e=>{
const audience=document.getElementById('bc-audience').value;
if(audience==='test'){bcDoSend('test',e.currentTarget);return;}
const count=audience==='all_users'?audienceCounts.all_users:audienceCounts.opted_in;
const label=audience==='all_users'?'كل المستخدمين الموثّقين':'المشتركين في الأخبار فقط';
if(audience==='all_users'&&!document.getElementById('bc-important').checked){
bcStatus('علّم على «ده تحديث خدمة مهم فعلًا» الأول، أو اختار المشتركين في الأخبار.',false);return;}
const ov=document.createElement('div');ov.className='overlay';
ov.innerHTML='<div class="modal" role="dialog" aria-modal="true"><h2>تأكيد الإرسال الحقيقي</h2><p>الرسالة هتروح لـ <b>'+count+'</b> من '+label+'. المحظورين وغير الموثّقين مستبعدين.</p><p class="muted">اكتب «إرسال» للتأكيد. ما ينفعش التراجع بعد الإرسال.</p><textarea id="bc-confirm" rows="1" placeholder="إرسال"></textarea><p class="msg" id="bc-confirm-msg"></p><div class="actions"><button class="danger" id="bc-confirm-ok">تأكيد وإرسال</button><button class="ghost" id="bc-confirm-cancel">إلغاء</button></div></div>';
document.body.appendChild(ov);
const close=()=>ov.remove();ov.querySelector('#bc-confirm-cancel').onclick=close;
ov.onclick=ev=>{if(ev.target===ov)close();};
ov.querySelector('#bc-confirm').focus();
ov.querySelector('#bc-confirm-ok').onclick=async ev=>{
if(ov.querySelector('#bc-confirm').value.trim()!=='إرسال'){
ov.querySelector('#bc-confirm-msg').textContent='اكتب «إرسال» بالظبط للتأكيد.';return;}
ev.target.disabled=true;close();await bcDoSend(audience,e.currentTarget);};
};
}).catch(()=>{document.getElementById('app').innerHTML='<div class="box gate"><p>حصل خطأ في التحميل.</p><button data-reload>حاول تاني</button></div>';});
</script></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...SEC_HEADERS, 'Content-Security-Policy': pageCsp(nonce) } });


// ---- Activation / licensing for the C++ desktop apps ----
// Flow: app signs in (email+password, or browser device-code for Google users)
// -> server checks subscription + device limit -> issues a short-lived ES256
// signed license token (verifiable offline with the embedded public key) and a
// rotating refresh token. The app re-checks online; offline it may run until
// offlineGraceUntil. Expired subscription => check fails => app stops.
const DEVICE_LIMIT = 2, LICENSE_DAYS = 7, GRACE_DAYS = 7;
const APP_ID = /^[a-z0-9][a-z0-9-]{1,40}$/;
async function signLicense(env, claims) {
  if (!env.LICENSE_PRIVATE_KEY) return null;
  const der = Uint8Array.from(atob(env.LICENSE_PRIVATE_KEY), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64(enc.encode(JSON.stringify({ alg: 'ES256', typ: 'EDL', kid: 'ed-2026-1' })));
  const body = b64(enc.encode(JSON.stringify(claims)));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(head + '.' + body));
  return head + '.' + body + '.' + b64(sig);
}
async function issueLicense(env, u, deviceHash, appId) {
  const sub = await subscriptionFor(env, u), now = Math.floor(Date.now() / 1000);
  const subExp = sub.accessEndsAt ? Math.floor(Date.parse(sub.accessEndsAt) / 1000) : now + LICENSE_DAYS * 86400;
  const exp = Math.min(now + LICENSE_DAYS * 86400, subExp);
  const claims = { iss: 'effectdraft.com', sub: u.id, email: u.email, name: u.name, plan: sub.plan, owner: !!sub.owner, allFeatures: !!sub.allFeatures,
    app: appId, device: deviceHash.slice(0, 16), iat: now, exp,
    offlineGraceUntil: Math.min(exp + GRACE_DAYS * 86400, subExp + GRACE_DAYS * 86400),
    subscriptionExpiresAt: sub.expiresAt, accessEndsAt: sub.accessEndsAt, status: sub.status, isTrial: sub.isTrial, inGrace: sub.inGrace, cancelScheduled: sub.cancelScheduled, autoRenew: !!u.auto_renew };
  return { token: await signLicense(env, claims), claims, subscription: sub };
}
async function activateDevice(env, u, body) {
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  const appId = typeof body.appId === 'string' ? body.appId.trim().toLowerCase() : 'suite';
  if (deviceId.length < 8 || deviceId.length > 128 || !APP_ID.test(appId)) return { error: 'invalid', status: 400 };
  if (u.banned_at) return { error: 'banned', status: 403, message: banMessage(u.lang, u.ban_reason), banReason: u.ban_reason || null };
  const sub = await subscriptionFor(env, u);
  if (!sub.programsActive) return { error: 'subscription_inactive', status: 403, subscription: sub };
  const deviceHash = body._deviceHash || await sha256('device:' + deviceId);
  const existing = await env.DB.prepare('SELECT id, revoked_at FROM devices WHERE user_id=? AND device_hash=?').bind(u.id, deviceHash).first();
  if (!existing || existing.revoked_at) {
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM devices WHERE user_id=? AND revoked_at IS NULL').bind(u.id).first();
    if (n.n >= DEVICE_LIMIT) {
      const list = await env.DB.prepare('SELECT name,platform,app_id,last_seen_at FROM devices WHERE user_id=? AND revoked_at IS NULL ORDER BY last_seen_at DESC').bind(u.id).all();
      return { error: 'device_limit', status: 409, limit: DEVICE_LIMIT, devices: list.results };
    }
  }
  const refresh = randToken(), now = nowISO();
  await env.DB.prepare(`INSERT INTO devices (id,user_id,device_hash,name,platform,app_id,app_version,refresh_hash,created_at,last_seen_at,revoked_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(user_id,device_hash) DO UPDATE SET name=excluded.name,platform=excluded.platform,
    app_id=excluded.app_id,app_version=excluded.app_version,refresh_hash=excluded.refresh_hash,last_seen_at=excluded.last_seen_at,revoked_at=NULL`)
    .bind(existing ? existing.id : crypto.randomUUID(), u.id, deviceHash,
      String(body.deviceName || '').slice(0, 80), String(body.platform || '').slice(0, 40), appId,
      String(body.appVersion || '').slice(0, 40), await sha256(refresh), now, now).run();
  const lic = await issueLicense(env, u, deviceHash, appId);
  if (!lic.token) return { error: 'licensing_not_configured', status: 503 };
  return { ok: true, license: lic.token, refreshToken: refresh, claims: lic.claims, subscription: lic.subscription, deviceLimit: DEVICE_LIMIT };
}
const fullUser = (env, id) => env.DB.prepare(
  'SELECT id,name,email,lang,verified_at,plan,plan_status,plan_expires_at,plan_period_days,auto_renew,trial_started_at,trial_ends_at,cancel_scheduled_at,banned_at,ban_reason FROM users WHERE id=?').bind(id).first();

// ---- Paddle monthly subscriptions: Standard $3 / Pro $7 (ready; activates when keys are set) ----
// Secrets: PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET, PADDLE_CLIENT_TOKEN (public, for Paddle.js)
// Price ids (monthly recurring): PADDLE_PRICE_STANDARD ($3), PADDLE_PRICE_PRO ($7)
// Trial price id: PADDLE_TRIAL_PRICE_STANDARD only — the 7-day free trial
// exists on Standard, never Pro. Same $3 monthly price in Paddle but with
// trial_period {interval:'day',frequency:7}
// and requires_payment_method left true (the default), so Paddle Checkout
// collects a Visa/payment method up front, Adobe-style. No charge during the
// 7 days; Paddle charges the monthly price when the trial ends unless cancelled.
// Optional var: PADDLE_ENVIRONMENT=sandbox (default live)
const PLAN_PRICE = { standard:'PADDLE_PRICE_STANDARD', pro:'PADDLE_PRICE_PRO' };
const TRIAL_PRICE = { standard:'PADDLE_TRIAL_PRICE_STANDARD' }; // Standard-only trial
const PLAN_AMOUNTS = { standard:3, pro:7 };
const paddleEnv = env => env.PADDLE_ENVIRONMENT === 'sandbox' ? 'sandbox' : 'live';
const paddleReady = env => !!(env.PADDLE_API_KEY && env.PADDLE_WEBHOOK_SECRET && env.PADDLE_CLIENT_TOKEN);
async function paddle(env, path, method = 'GET', body) {
  const base = paddleEnv(env) === 'sandbox' ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com';
  const r = await fetch(base + path, { method,
    headers:{ Authorization:`Bearer ${env.PADDLE_API_KEY}`, 'Content-Type':'application/json', 'Paddle-Version':'1' },
    body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(()=>({}));
  if (!r.ok) { const e = new Error(j.error?.detail || j.error?.code || 'paddle_error'); e.code = j.error?.code; e.status = r.status; throw e; }
  return j.data;
}
const escHtml = v => String(v ?? '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
function brandedEmailHtml(ar, title, text, ctaLabel, ctaUrl, details, footerHtml = '', badge = '') {
  return `<!DOCTYPE html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"></head>
<body style="margin:0;padding:0;background:#09090b"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#09090b"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 6px 22px" align="${ar ? 'right' : 'left'}"><a href="https://effectdraft.com${ar ? '/ar/' : '/'}" style="text-decoration:none"><img src="https://effectdraft.com/assets/brand/email-logo.png" width="150" height="20" alt="EffectDraft" style="display:block;border:0;width:150px;height:auto"></a></td></tr>
<tr><td style="height:5px;line-height:5px;font-size:0;border-radius:999px;background:linear-gradient(90deg,#f59e0b,#ec4899,#8b5cf6,#3b82f6,#10b981)">&nbsp;</td></tr>
<tr><td style="height:14px;line-height:14px;font-size:0">&nbsp;</td></tr>
<tr><td style="background:#151518;border-radius:22px;padding:40px;border:1px solid #232328;font-family:'IBM Plex Sans Arabic',Geist,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f4f4f5;text-align:${ar ? 'right' : 'left'}">
${badge ? `<p style="margin:0 0 18px"><span style="display:inline-block;padding:6px 13px;border-radius:999px;background:#f4f4f5;color:#09090b;font-size:13px;font-weight:700">${escHtml(badge)}</span></p>` : ''}
<h1 style="margin:0 0 14px;font-size:30px;line-height:1.2;font-weight:600;letter-spacing:-.02em;color:#fff">${escHtml(title)}</h1>
<p style="margin:0;font-size:16px;line-height:1.65;color:#a1a1aa">${escHtml(text).replace(/\n/g, '<br>')}</p>
${details && details.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 0;background:#101013;border:1px solid #232328;border-radius:16px">${details.map(d => `<tr><td style="padding:13px 18px;font-size:15px;line-height:1.55;color:#d4d4d8;border-top:1px solid #1e1e22">${escHtml(d)}</td></tr>`).join('')}</table>` : ''}
${ctaLabel ? `<p style="margin:28px 0 0"><a href="${ctaUrl}" style="display:inline-block;background:#f4f4f5;color:#09090b;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:600">${escHtml(ctaLabel)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:22px 6px 0;color:#71717a;font-family:'IBM Plex Sans Arabic',Geist,system-ui,sans-serif;font-size:13px;line-height:1.6;text-align:${ar ? 'right' : 'left'}">EffectDraft — effectdraft.com${footerHtml ? `<br>${footerHtml}` : ''}</td></tr>
</table></td></tr></table></body></html>`;
}
async function billingEmail(env,u,kind,expires,daysLeft,opts={}){
  if(!env.RESEND_API_KEY||!u) return false;
  const ar=u.lang==='ar', date=expires?new Date(expires).toLocaleDateString(ar?'ar-EG':'en-GB'):'';
  const planName=u.plan==='pro'?'Pro':'Standard', amount=u.plan==='pro'?'$7':'$3', source=opts.source||'paddle';
  // Welcome emails (paid + trial) are sent once per period: a trial converting
  // to paid can fire both subscription.updated and transaction.completed for
  // the same period end — never welcome/renew twice for the same date.
  if(['activated','trial','renewed'].includes(kind)&&expires){
    const dup=await env.DB.prepare("SELECT 1 AS x FROM billing_events WHERE user_id=? AND kind IN ('activated_email','trial_email','renewed_email') AND detail=?").bind(u.id,expires).first().catch(()=>null);
    if(dup) return false;
  }
  const T={activated:[ar?`أهلًا بيك في EffectDraft ${planName}`:`Welcome to EffectDraft ${planName}`,
    source==='admin'
      ? (ar?`أهلًا ${u.name}، اشتراكك المدفوع ${planName} اتفعّل وكل المميزات مفتوحة لحد ${date}.`:`Hi ${u.name}, your paid ${planName} subscription is active and all features are open until ${date}.`)
      : (ar?`أهلًا ${u.name}، اشتراكك المدفوع ${planName} اتفعّل وكل المميزات مفتوحة. التجديد الجاي ${date} بسعر ${amount}/شهر.`:`Hi ${u.name}, your paid ${planName} subscription is active and all features are open. Next renewal: ${date} at ${amount}/month.`)],
  renewed:[ar?'اشتراكك اتجدد':'Your subscription renewed',ar?`اتجدد اشتراكك ${planName}، والتجديد الجاي ${date}.`:`Your ${planName} subscription renewed. Next renewal: ${date}.`],
  past_due:[ar?'الدفع ما تمش':'Payment failed',ar?'حاولنا نجدد الاشتراك والدفع ما تمش. عندك فترة سماح 7 أيام والبرامج شغالة، حدّث وسيلة الدفع من حسابك.':'We could not renew your subscription. You have a 7-day grace period while the apps keep working — please update your payment method.'],
  trial:[ar?'أهلًا بيك — تجربة Standard بدأت':'Welcome — your Standard trial started',
    source==='admin'
      ? (ar?`أهلًا ${u.name}، تجربتك المجانية لخطة Standard بدأت، باقي 7 أيام وتنتهي ${date}.`:`Hi ${u.name}, your free Standard trial started with 7 days left; it ends ${date}.`)
      : (ar?`أهلًا ${u.name}، Paddle أكّدت وسيلة الدفع وتجربتك المجانية لخطة Standard بدأت، باقي 7 أيام وتنتهي ${date}. مفيش خصم أثناء التجربة.`:`Hi ${u.name}, Paddle confirmed your payment method and your free Standard trial started with 7 days left; it ends ${date}. No charge during the trial.`)],
  cancelled:[ar?'الاشتراك اتلغى فورًا':'Subscription cancelled immediately',ar?'الاشتراك/التجربة اتلغى فورًا ونهائيًا. الأيام المتبقية راحت، والبرامج والتنزيلات وقفت، ومفيش استئناف أو رجوع. للاستخدام تاني اشترك من جديد من صفحة الخطط.':'Your subscription/trial was cancelled immediately and finally. Remaining days are gone, apps and downloads have stopped, and there is no resume or return. To use EffectDraft again, subscribe again from the plans page.'],
  trial_reminder:[ar?`باقي ${daysLeft} ${daysLeft===1?'يوم':'أيام'} على تجربتك`:`${daysLeft} ${daysLeft===1?'day':'days'} left in your trial`,ar?`أهلًا ${u.name}، باقي ${daysLeft} ${daysLeft===1?'يوم':'أيام'} على نهاية تجربتك المجانية في ${date}. التنزيلات والتفعيل مفتوحين لحد وقتها، وبعدها هيتخصم سعر Standard الشهري تلقائيًا ما لم تلغِ قبل النهاية. لو لغيت، التجربة والتنزيلات بيقفوا فورًا ومفيش رجوع.`:`Hi ${u.name}, you have ${daysLeft} ${daysLeft===1?'day':'days'} left in your free trial, ending ${date}. Downloads and activation stay open until then; after that the Standard monthly price is charged automatically unless you cancel before it ends. If you cancel, the trial and downloads stop immediately with no return.`],
  expired:[ar?'الاشتراك انتهى':'Subscription expired',ar?'الاشتراك انتهى والبرامج وقفت. جدّد من حسابك عشان تشتغل تاني.':'Your subscription expired and the apps stopped. Renew from your account.']}[kind];
  if(!T) return false;
  const details = kind==='activated' ? (ar
      ? [`الخطة: ${planName} — كل المميزات مفتوحة`, 'التنزيلات مفتوحة من get.effectdraft.com', 'تفعيل البرامج على جهازين', source==='admin' ? `الوصول لحد ${date}` : `التجديد الجاي: ${date} — ${amount}/شهر، والإلغاء من حسابك في أي وقت`]
      : [`Plan: ${planName} — all features open`, 'Downloads are open at get.effectdraft.com', 'App activation on 2 devices', source==='admin' ? `Access until ${date}` : `Next renewal: ${date} — ${amount}/month; cancel anytime from your account`])
    : kind==='trial' ? (ar
      ? ['الخطة: Standard — تجربة مجانية 7 أيام', `تنتهي التجربة: ${date}`, 'التنزيلات مفتوحة وتفعيل البرامج على جهازين', source==='admin' ? 'بعد التجربة اشترك مدفوع عشان تكمل من غير توقف' : 'بعد التجربة هيتخصم $3/شهر تلقائيًا ما لم تلغِ قبل نهايتها']
      : ['Plan: Standard — 7-day free trial', `Trial ends: ${date}`, 'Downloads open and app activation on 2 devices', source==='admin' ? 'Subscribe paid after the trial to keep going without a stop' : 'Then $3/month is charged automatically unless you cancel before the trial ends'])
    : null;
  const welcome = kind==='activated' || kind==='trial';
  const ctaLabel = welcome ? (ar?'نزّل EffectDraft':'Download EffectDraft') : (ar?'حسابي':'My account');
  const ctaUrl = welcome ? 'https://get.effectdraft.com'+(ar?'/ar/':'/') : 'https://account.effectdraft.com'+(ar?'/ar/':'/');
  const text = T[1] + (details ? '\n\n' + details.map(d=>'• '+d).join('\n') : '') + '\n\n' + ctaLabel + ': ' + ctaUrl;
  const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${env.RESEND_API_KEY}`,'Content-Type':'application/json'},
   body:JSON.stringify({from:'EffectDraft <email@effectdraft.com>',reply_to:'support@effectdraft.com',to:[u.email],subject:T[0],
   html:brandedEmailHtml(ar,T[0],T[1],ctaLabel,ctaUrl,details),text})});
  if(r.ok && ['activated','trial','renewed'].includes(kind) && expires)
    await env.DB.prepare('INSERT INTO billing_events(user_id,kind,detail,at) VALUES(?,?,?,?)').bind(u.id,kind+'_email',expires,nowISO()).run().catch(()=>{});
  return r.ok;
}
async function banEmail(env, u, banned, reason) {
  if (!env.RESEND_API_KEY || !u) return false;
  const ar = u.lang === 'ar';
  const esc = v => String(v ?? '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
  const title = banned ? (ar ? 'حسابك محظور' : 'Your account is banned') : (ar ? 'اترفع الحظر عن حسابك' : 'Your account ban was lifted');
  const text = banned ? banMessage(u.lang, reason)
    : (ar ? 'أهلًا ' + u.name + '، اترفع الحظر عن حسابك وتقدر تسجل دخول وتستخدم EffectDraft عادي.'
          : 'Hi ' + u.name + ', the ban on your account was lifted. You can sign in and use EffectDraft again.');
  const r = await fetch('https://api.resend.com/emails', { method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'EffectDraft <email@effectdraft.com>', reply_to: 'support@effectdraft.com', to: [u.email], subject: title,
      html: brandedEmailHtml(ar, title, text), text }) });
  return r.ok;
}

// ---- Owner broadcast email: important updates, branded like the site ----
// Safety model: the default audience is a test to the owner only. A real
// send needs an explicit audience + typed confirmation in the admin UI and
// confirm:true here; "all users" additionally requires important:true (a
// service announcement to verified, non-banned account holders). News /
// marketing goes only to people who opted in (waitlist/news toggle), always
// with an unsubscribe link. Every broadcast id can be sent once only.
const BROADCAST_AUDIENCES = ['test', 'opted_in', 'all_users'];
const cleanBroadcastText = (v, max) => typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : '';
function broadcastPayload(body) {
  const p = {
    subjectAr: cleanBroadcastText(body.subjectAr, 140), subjectEn: cleanBroadcastText(body.subjectEn, 140),
    titleAr: cleanBroadcastText(body.titleAr, 160), titleEn: cleanBroadcastText(body.titleEn, 160),
    messageAr: cleanBroadcastText(body.messageAr, 4000), messageEn: cleanBroadcastText(body.messageEn, 4000),
    ctaLabelAr: cleanBroadcastText(body.ctaLabelAr, 60), ctaLabelEn: cleanBroadcastText(body.ctaLabelEn, 60),
    ctaUrl: cleanBroadcastText(body.ctaUrl, 500),
  };
  if (!p.subjectAr || !p.subjectEn || !p.titleAr || !p.titleEn || !p.messageAr || !p.messageEn) return null;
  if (/[\r\n]/.test(p.subjectAr + p.subjectEn + p.titleAr + p.titleEn)) return null;
  if (p.ctaUrl) {
    let u; try { u = new URL(p.ctaUrl); } catch { return null; }
    // CTA links stay on EffectDraft domains — a broadcast must never be a
    // phishing springboard to an arbitrary site.
    if (u.protocol !== 'https:' || !/(^|\.)effectdraft\.com$/.test(u.hostname)) return null;
    p.ctaUrl = u.toString();
  }
  if ((p.ctaLabelAr || p.ctaLabelEn) && !p.ctaUrl) return null;
  return p;
}
async function broadcastRecipients(env, audience, owner) {
  if (audience === 'test')
    return [{ id: owner.id, name: owner.name, email: owner.email, lang: owner.lang, opted_in: 0 }];
  if (audience === 'all_users') {
    const r = await env.DB.prepare(
      `SELECT u.id,u.name,u.email,u.lang,(w.email IS NOT NULL) opted_in
       FROM users u LEFT JOIN waitlist w ON w.email=u.email
       WHERE u.verified_at IS NOT NULL AND u.banned_at IS NULL AND lower(u.email)<>?
       ORDER BY u.created_at LIMIT 501`).bind(ADMIN_EMAIL).all();
    return r.results || [];
  }
  // opted_in: registered users who turned news on + waitlist-only people.
  const r = await env.DB.prepare(
    `SELECT u.id,u.name,w.email,w.lang,1 opted_in FROM waitlist w
       LEFT JOIN users u ON u.email=w.email
       WHERE u.id IS NULL OR (u.verified_at IS NOT NULL AND u.banned_at IS NULL)
       ORDER BY w.created_at LIMIT 501`).all();
  return (r.results || []).filter(x => x.email.toLowerCase() !== ADMIN_EMAIL);
}
async function broadcastEmail(env, recipient, p, audience) {
  if (!env.RESEND_API_KEY) return { ok: false, error: 'email_not_configured' };
  const ar = recipient.lang === 'ar';
  const subject = ar ? p.subjectAr : p.subjectEn;
  const title = ar ? p.titleAr : p.titleEn;
  const message = ar ? p.messageAr : p.messageEn;
  const ctaLabel = p.ctaUrl ? (ar ? p.ctaLabelAr : p.ctaLabelEn) : '';
  const badge = audience === 'test' ? (ar ? 'تجربة — تحديث مهم' : 'Test — important update')
    : (ar ? 'تحديث مهم' : 'Important update');
  let footerHtml = '', footerText = '', unsubUrl = '';
  if (recipient.opted_in) {
    // Rotate the unsubscribe token so the link in this email works.
    const token = randToken();
    await env.DB.prepare('UPDATE waitlist SET unsubscribe_hash=? WHERE email=?')
      .bind(await sha256(token), recipient.email).run().catch(() => {});
    const unsub = unsubUrl = `https://effectdraft.com/api/waitlist/unsubscribe?email=${encodeURIComponent(recipient.email)}&token=${token}`;
    footerHtml = ar
      ? `وصلتك الرسالة لأنك طلبت أخبار EffectDraft. <a href="${unsub}" style="color:#a1a1aa;text-decoration:underline">إلغاء الاشتراك في الأخبار</a>`
      : `You received this because you asked for EffectDraft news. <a href="${unsub}" style="color:#a1a1aa;text-decoration:underline">Unsubscribe from news</a>`;
    footerText = (ar ? 'إلغاء الاشتراك في الأخبار: ' : 'Unsubscribe from news: ') + unsub;
  } else if (audience === 'all_users') {
    const manage = 'https://account.effectdraft.com' + (ar ? '/ar/' : '/');
    footerHtml = ar
      ? `وصلتك الرسالة لأن عندك حساب EffectDraft، وده تحديث خدمة مهم. تقدر تدير رسائل الأخبار من <a href="${manage}" style="color:#a1a1aa;text-decoration:underline">حسابك</a>.`
      : `You received this because you have an EffectDraft account and this is an important service update. Manage news emails in <a href="${manage}" style="color:#a1a1aa;text-decoration:underline">your account</a>.`;
    footerText = (ar ? 'إدارة رسائل الأخبار: ' : 'Manage news emails: ') + manage;
  }
  const text = title + '\n\n' + message
    + (ctaLabel && p.ctaUrl ? '\n\n' + ctaLabel + ': ' + p.ctaUrl : '')
    + (footerText ? '\n\n' + footerText : '') + '\n\nEffectDraft — effectdraft.com';
  const headers = unsubUrl ? { 'List-Unsubscribe': `<${unsubUrl}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : {};
  const r = await fetch('https://api.resend.com/emails', { method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'EffectDraft <email@effectdraft.com>', reply_to: 'support@effectdraft.com',
      to: [recipient.email], subject,
      html: brandedEmailHtml(ar, title, message, ctaLabel || null, p.ctaUrl || null, null, footerHtml, badge),
      text, headers }) }).catch(e => ({ ok: false, _err: e.message }));
  if (!r.ok) {
    let detail = r._err || ('resend_' + r.status);
    try { const j = await r.json(); detail = j.message || j.name || detail; } catch {}
    return { ok: false, error: String(detail).slice(0, 200) };
  }
  return { ok: true };
}

function planFromPaddle(env, sub, fallback) {
  const cd = sub.custom_data?.plan;
  if (PLAN_PRICE[cd]) return cd;
  const priceId = sub.items?.[0]?.price?.id;
  for (const [plan, key] of Object.entries(PLAN_PRICE)) if (priceId && env[key] === priceId) return plan;
  for (const [plan, key] of Object.entries(TRIAL_PRICE)) if (priceId && env[key] === priceId) return plan;
  return PLAN_PRICE[fallback] ? fallback : 'standard';
}
async function applyPaddleSub(env, sub, kindHint){
  const userId = sub.custom_data?.user_id;
  let u = userId ? await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(userId).first() : null;
  if (!u && sub.id) u = await env.DB.prepare('SELECT * FROM users WHERE paddle_subscription_id=?').bind(sub.id).first().catch(()=>null);
  if (!u && sub.customer_id) u = await env.DB.prepare('SELECT * FROM users WHERE paddle_customer_id=?').bind(sub.customer_id).first().catch(()=>null);
  if (!u) return;
  const plan = planFromPaddle(env, sub, u.plan);
  const map = { active:'active', trialing:'trialing', past_due:'past_due', paused:'paused', canceled:'cancelled' };
  let status = map[sub.status] || sub.status;
  if (status === 'trialing' && plan !== 'standard') { // no Pro trial, even via a stray Paddle price
    if (paddleReady(env) && sub.id) await paddle(env,'/subscriptions/'+sub.id+'/cancel','POST',{effective_from:'immediately'}).catch(()=>{});
    await env.DB.prepare('INSERT INTO billing_events(user_id,kind,detail,at) VALUES(?,?,?,?)').bind(u.id,'trial_pro_rejected',sub.id,nowISO()).run().catch(()=>{});
    return;
  }
  const sched = sub.scheduled_change;
  // Cancellation is immediate and final, with no return: even a scheduled
  // cancel coming from the Paddle portal is converted to immediate here.
  if (sched?.action === 'cancel' && (status === 'active' || status === 'trialing' || status === 'past_due')) {
    if (paddleReady(env) && sub.id) await paddle(env,'/subscriptions/'+sub.id+'/cancel','POST',{effective_from:'immediately'}).catch(()=>{});
    status = 'cancelled';
  }
  const end = status === 'cancelled' ? nowISO()
    : sub.current_billing_period?.ends_at || sub.next_billed_at || sched?.effective_at || u.plan_expires_at || null;
  const autoRenew = (status === 'active' || status === 'trialing') && !(sched && (sched.action === 'cancel' || sched.action === 'pause')) ? 1 : 0; // a Paddle trial converts to paid unless cancelled
  const prevStatus = u.plan_status, prevRenew = u.auto_renew;
  const cancelAt = sched && (sched.action === 'cancel' || sched.action === 'pause') ? (sched.effective_at || end) : null;
  const periodStart = sub.current_billing_period?.starts_at;
  const paddlePeriodDays = status === 'trialing' ? TRIAL_DAYS
    : status === 'cancelled' ? 0
    : periodStart && end ? Math.max(0, Math.ceil((Date.parse(end) - Date.parse(periodStart)) / 864e5)) : (u.plan_period_days || null);
  await env.DB.prepare('UPDATE users SET plan=?,plan_status=?,plan_expires_at=?,plan_period_days=?,auto_renew=?,cancel_scheduled_at=?,trial_started_at=COALESCE(trial_started_at,?),trial_ends_at=COALESCE(trial_ends_at,?),paddle_customer_id=?,paddle_subscription_id=? WHERE id=?')
    .bind(plan, status, end, paddlePeriodDays, autoRenew, cancelAt, status === 'trialing' ? nowISO() : null, status === 'trialing' ? end : null, sub.customer_id || u.paddle_customer_id, sub.id, u.id).run();
  await env.DB.prepare('INSERT INTO billing_events(user_id,kind,detail,at) VALUES(?,?,?,?)').bind(u.id, kindHint || sub.status, sub.id, nowISO()).run().catch(()=>{});
  if (status === 'cancelled' || status === 'paused') {
    await env.DB.prepare('UPDATE devices SET revoked_at=?,refresh_hash=NULL WHERE user_id=? AND revoked_at IS NULL').bind(nowISO(), u.id).run().catch(()=>{});
    // Cancelled trial days are gone: the trial cannot be resumed or reused.
    if (status === 'cancelled')
      await env.DB.prepare('UPDATE users SET trial_ends_at=? WHERE id=? AND trial_started_at IS NOT NULL AND trial_ends_at>?').bind(nowISO(), u.id, nowISO()).run().catch(()=>{});
  }
  // email only on real transitions, not on every subscription.updated
  let kind = null;
  if (kindHint === 'activated' && prevStatus !== 'active' && prevStatus !== 'trialing') kind = status === 'trialing' ? 'trial' : 'activated';
  else if (status === 'active' && prevStatus === 'trialing') kind = 'activated'; // trial converted: paid welcome
  else if (kindHint === 'renewed') kind = 'renewed';
  else if (status === 'past_due' && prevStatus !== 'past_due') kind = 'past_due';
  else if (status === 'active' && prevStatus === 'past_due') kind = 'renewed';
  else if (status === 'active' && sched?.action === 'cancel' && prevRenew) kind = 'cancelled';
  else if ((status === 'cancelled' || status === 'paused') && prevStatus !== status) kind = 'expired';
  if (kind) { const fresh = await env.DB.prepare('SELECT * FROM users WHERE id=?').bind(u.id).first(); await billingEmail(env, fresh, kind, end); }
}
// Create a Paddle Checkout transaction. This never activates anything by
// itself: the subscription/trial only turns on when Paddle's signed webhook
// confirms the customer completed checkout (payment method included).
async function paddleCheckout(env, u, plan, price, trial) {
  const row = await env.DB.prepare('SELECT paddle_customer_id FROM users WHERE id=?').bind(u.id).first().catch(()=>null);
  let customerId = row?.paddle_customer_id || null;
  if (!customerId) {
    try { customerId = (await paddle(env,'/customers','POST',{email:u.email,name:u.name||undefined,custom_data:{user_id:u.id}})).id; }
    catch (e) {
      const list = await paddle(env,'/customers?email='+encodeURIComponent(u.email)).catch(()=>[]);
      customerId = Array.isArray(list) && list[0] ? list[0].id : null;
      if (!customerId) throw e;
    }
    await env.DB.prepare('UPDATE users SET paddle_customer_id=? WHERE id=?').bind(customerId,u.id).run().catch(()=>{});
  }
  const ar = u.lang === 'ar';
  const txn = await paddle(env,'/transactions','POST',{
    items:[{price_id:price,quantity:1}], customer_id:customerId,
    custom_data:{user_id:u.id,plan,trial:trial?'true':'false'},
    checkout:{url:`https://checkout.effectdraft.com${ar?'/ar/':'/'}`}});
  return { url: txn.checkout?.url || (`https://checkout.effectdraft.com${ar?'/ar/':'/'}?_ptxn=`+txn.id), transactionId: txn.id };
}
async function verifyPaddle(env, raw, sig){
  if (!env.PADDLE_WEBHOOK_SECRET || !sig) return false;
  const parts = Object.fromEntries(sig.split(';').map(x => { const i = x.indexOf('='); return [x.slice(0,i).trim(), x.slice(i+1).trim()]; }));
  if (!parts.ts || !parts.h1 || Math.abs(Date.now()/1000 - +parts.ts) > 300) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(env.PADDLE_WEBHOOK_SECRET), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  const mac = await crypto.subtle.sign('HMAC', key, enc.encode(parts.ts + ':' + raw));
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2,'0')).join('');
  let d = hex.length ^ parts.h1.length; for (let i=0;i<Math.min(hex.length,parts.h1.length);i++) d |= hex.charCodeAt(i) ^ parts.h1.charCodeAt(i);
  return d === 0;
}

export default {
  async scheduled(event, env, ctx) {
    if (event.cron === '*/5 * * * *') {
      const checks = [
        ['site', 'https://effectdraft.com/'],
        ['account', 'https://account.effectdraft.com/'],
        ['downloads', 'https://get.effectdraft.com/'],
      ];
      for (const [service, target] of checks) {
        const t0 = Date.now(); let ok = 0;
        try { const r = await fetch(target, { method: 'GET', redirect: 'manual' }); ok = r.status < 500 ? 1 : 0; } catch {}
        await env.DB.prepare('INSERT INTO status_checks(service,ok,ms,checked_at) VALUES(?,?,?,?)')
          .bind(service, ok, Date.now() - t0, nowISO()).run().catch(() => {});
      }
      await env.DB.prepare('INSERT INTO status_checks(service,ok,ms,checked_at) VALUES(?,?,?,?)')
        .bind('email', env.RESEND_API_KEY ? 1 : 0, 0, nowISO()).run().catch(() => {});
      await runSocial(env, ADMIN_EMAIL); // the owner's posts whose time has come
      return;
    }
    await renewSocial(env);
    const rows = await env.DB.prepare("SELECT * FROM users WHERE plan_status='trialing' AND trial_ends_at>? AND banned_at IS NULL").bind(nowISO()).all().catch(() => ({ results: [] }));
    for (const u of rows.results || []) {
      const daysLeft = Math.ceil((Date.parse(u.trial_ends_at) - Date.now()) / 864e5);
      if (![3, 1].includes(daysLeft)) continue;
      const kind = 'trial_reminder_' + daysLeft;
      const sent = await env.DB.prepare('SELECT 1 AS x FROM billing_events WHERE user_id=? AND kind=? AND detail=?').bind(u.id, kind, u.trial_ends_at).first().catch(() => null);
      if (sent) continue;
      if (await billingEmail(env, u, 'trial_reminder', u.trial_ends_at, daysLeft))
        await env.DB.prepare('INSERT INTO billing_events(user_id,kind,detail,at) VALUES(?,?,?,?)').bind(u.id, kind, u.trial_ends_at, nowISO()).run().catch(() => {});
    }
  },
  // The pages of the apps, Draft Fonts, Home, the account and Downloads: a signed-in account only (src/gate.js).
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (!lockedPage(url.host, url.pathname)) return this.serve(req, env, ctx);
    const shut = await gate(req, env, url, { currentUser, mustSign, isOwner: isOwnerUser });
    return shut || keepPrivate(await this.serve(req, env, ctx));
  },
  async serve(req, env, ctx) {
    const url = new URL(req.url);
    const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
    if (url.host === 'www.effectdraft.com' && !path.startsWith('/api/') && ['GET', 'HEAD'].includes(req.method))
      return Response.redirect('https://effectdraft.com' + url.pathname + url.search, 301);
    const legacyDl = path.match(/^\/(ar\/)?(?:account\/)?downloads(?:\/(win|mac))?(?:\/.*)?$/);
    if (legacyDl && url.host !== 'get.effectdraft.com') return Response.redirect('https://get.effectdraft.com/' + (legacyDl[2] || (legacyDl[1] ? 'ar/' : '')), 302);
    if (legacyDl && url.host === 'get.effectdraft.com') return Response.redirect('https://get.effectdraft.com/' + (legacyDl[2] || (legacyDl[1] ? 'ar/' : '')), 302);
    // Each web app on its own address, like the big suites (owner decision 21 Dec 2026):
    // pdf.effectdraft.com = PDFDraft, ai.effectdraft.com = Draft AI, quick.effectdraft.com = QuickDraft.
    // The pages are the same files as under account.effectdraft.com; /api and /assets pass through.
    const APP_HOSTS = { 'pdf.effectdraft.com': { '': '/account/pdfdraft/' }, 'ai.effectdraft.com': { '': '/account/ai/' },
      'quick.effectdraft.com': { '': '/quickdraft/', '/editor': '/quickdraft/editor/' },
      'foto.effectdraft.com': { '': '/fotodraft/' } };
    if (APP_HOSTS[url.host]) {
      const a = APP_HOSTS[url.host], ar = path === '/ar' || path.startsWith('/ar/');
      const rest = (ar ? path.slice(3) : path).replace(/\/$/, '');
      if (a[rest] !== undefined) { const u = new URL(req.url); u.pathname = (ar ? '/ar' : '') + a[rest]; return env.ASSETS.fetch(new Request(u, req)); }
      if (!path.startsWith('/api/') && !path.startsWith('/assets/'))
        return Response.redirect('https://effectdraft.com' + url.pathname + url.search, 302);
    }
    if (url.host === 'account.effectdraft.com') {
      // Home, Apps, Files and Benefits lived here before; their links go to where they are now
      const moved = path.match(/^(\/ar)?(?:\/account)?\/(home|apps|files|benefits|discover)$/);
      if (moved) return Response.redirect(`${HOME_URL}${moved[1] || ''}/home/${moved[2] === 'home' ? '' : moved[2] + '/'}${url.search}`, 302);
      const map = { '/':'/account/', '/ar':'/ar/account/', '/pdfdraft':'/account/pdfdraft/', '/ar/pdfdraft':'/ar/account/pdfdraft/', '/ai':'/account/ai/', '/ar/ai':'/ar/account/ai/', '/signin':'/account/signin/', '/signup':'/account/signup/', '/verify':'/account/verify/', '/forgot':'/account/forgot/', '/reset':'/account/reset/', '/agreement':'/account/agreement/', '/ar/agreement':'/ar/account/agreement/',
        '/ar/signin':'/ar/account/signin/', '/ar/signup':'/ar/account/signup/', '/ar/verify':'/ar/account/verify/', '/ar/forgot':'/ar/account/forgot/', '/ar/reset':'/ar/account/reset/' };
      // the account sections, each its own page (owner decision 21 Dec 2026)
      const section = path.match(/^(\/ar)?\/(profile|security|privacy|plan|preferences)$/);
      if (section) map[path] = `${section[1] || ''}/account/${section[2]}/`;
      if (map[path]) { const u = new URL(req.url); u.pathname = map[path]; return env.ASSETS.fetch(new Request(u, req)); }
      if (path === '/downloads' || path === '/account/downloads') return Response.redirect('https://get.effectdraft.com/', 302);
      if (path === '/ar/downloads' || path === '/ar/account/downloads') return Response.redirect('https://get.effectdraft.com/ar/', 302);
      if (!path.startsWith('/api/') && !path.startsWith('/assets/') && !path.startsWith('/account/') && !path.startsWith('/ar/account/'))
        return Response.redirect('https://effectdraft.com' + url.pathname + url.search, 302);
    }
    if (url.host === 'checkout.effectdraft.com') {
      const arCheckout = path === '/ar' || path.startsWith('/ar/');
      // Free with an account: there is no checkout; the old links land on the free plans page.
      if (FREE && !path.startsWith('/api/') && !path.startsWith('/assets/'))
        return Response.redirect('https://effectdraft.com' + (arCheckout ? '/ar' : '') + '/plans/', 302);
      if (path === '/' || path === '/ar') { const u = new URL(req.url); u.pathname = arCheckout ? '/ar/checkout/' : '/checkout/'; return env.ASSETS.fetch(new Request(u, req)); }
      if (path === '/checkout' || path === '/plans') return Response.redirect('https://checkout.effectdraft.com/' + url.search, 302);
      if (path === '/ar/checkout' || path === '/ar/plans') return Response.redirect('https://checkout.effectdraft.com/ar/' + url.search, 302);
      if (!path.startsWith('/api/') && !path.startsWith('/assets/') && !path.startsWith('/checkout/') && !path.startsWith('/ar/checkout/'))
        return Response.redirect('https://effectdraft.com' + url.pathname + url.search, 302);
    }
    if (url.host === 'downloads.effectdraft.com') return Response.redirect('https://get.effectdraft.com' + url.pathname + url.search, 302);
    if (url.host === 'get.effectdraft.com') {
      const m = path.match(/^\/(mac|win)$/);
      if (m) { const u = new URL(req.url); u.host = 'effectdraft.com'; u.pathname = '/api/download/' + m[1]; return this.serve(new Request(u, req), env, ctx); }
      if (path === '/' || path === '/ar') { const u = new URL(req.url); u.pathname = path === '/ar' ? '/ar/account/downloads/' : '/account/downloads/'; return env.ASSETS.fetch(new Request(u, req)); }
      if (path === '/downloads' || path === '/account/downloads') return Response.redirect('https://get.effectdraft.com/', 302);
      if (path === '/ar/downloads' || path === '/ar/account/downloads') return Response.redirect('https://get.effectdraft.com/ar/', 302);
      if (!path.startsWith('/api/') && !path.startsWith('/assets/'))
        return Response.redirect('https://effectdraft.com' + url.pathname + url.search, 302);
    }
    if (path === '/account/downloads' || path === '/downloads') return Response.redirect('https://get.effectdraft.com/', 302);
    if (path === '/ar/account/downloads' || path === '/ar/downloads') return Response.redirect('https://get.effectdraft.com/ar/', 302);
    // Subdomains (SUBDOMAINS.md): pages live under dist/<name>/ and are
    // served as the subdomain root; the old main-domain path 301s there.
    const SUBS = { 'help.effectdraft.com':'help', 'blog.effectdraft.com':'blog', 'developer.effectdraft.com':'developer', 'status.effectdraft.com':'status', 'community.effectdraft.com':'community', 'exchange.effectdraft.com':'exchange' };
    const subName = SUBS[url.host];
    if (subName) {
      if (!path.startsWith('/api/') && !path.startsWith('/assets/')) {
        const u = new URL(req.url);
        u.pathname = path === '/' ? `/${subName}/` : path === '/ar' ? `/ar/${subName}/`
          : path.startsWith('/ar/') ? `/ar/${subName}${path.slice(3)}/`.replace(/\/+$/, '/')
          : `/${subName}${path}/`.replace(/\/+$/, '/');
        if (/\.(xml|txt|json)$/.test(path)) u.pathname = path === '/ar/feed.xml' ? `/${subName}/ar/feed.xml` : path.startsWith('/ar/') ? `/ar/${subName}${path.slice(3)}` : `/${subName}${path}`;
        return env.ASSETS.fetch(new Request(u, req));
      }
    } else if (url.host === 'effectdraft.com' || url.host === 'www.effectdraft.com') {
      const m = path.match(/^\/(ar\/)?(help|blog|developer|status|community|exchange)(\/.*)?$/);
      const moved = { help:'help', blog:'blog', developer:'developer', status:'status', community:'community', exchange:'exchange' };
      if (m && moved[m[2]]) {
        const rest = (m[3] || '').replace(/^\/(help|blog|developer|status|community|exchange)/, '');
        return Response.redirect(`https://${moved[m[2]]}.effectdraft.com/${m[1] || ''}${rest.replace(/^\//, '')}` + url.search, 301);
      }
      if (path === '/developers' || path === '/ar/developers')
        return Response.redirect(`https://developer.effectdraft.com/${path.startsWith('/ar') ? 'ar/' : ''}`, 301);
      if (path === '/news' || path === '/ar/news')
        return Response.redirect(`https://blog.effectdraft.com/${path.startsWith('/ar') ? 'ar/' : ''}`, 301);
    }
    if (url.host === 'fonts.effectdraft.com' && (path === '/' || path === '/ar')) {
      const u = new URL(req.url); u.pathname = path === '/ar' ? '/ar/fonts/' : '/fonts/';
      return env.ASSETS.fetch(new Request(u, req));
    }
    if (path === '/auth/google') return Response.redirect('https://effectdraft.com/api/auth/google' + url.search, 302);
    const oldPage = path.match(/^(\/ar)?\/(signin|signup|verify|forgot|reset)\/?$/);
    if (oldPage) return Response.redirect(`https://effectdraft.com${oldPage[1] || ''}/account/${oldPage[2]}/` + url.search, 302);
    if (path === '/admin' || path === '/admin/social' || path === '/admin/library') {
      if (!await isAdmin(req, env)) {
        const nf = await env.ASSETS.fetch(new Request(new URL('/404.html', req.url)));
        return new Response(nf.body, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...SEC_HEADERS, 'Content-Security-Policy': PAGE_CSP } });
      }
      if (path !== '/admin') { const nonce = randToken(); return (path === '/admin/social' ? socialPage : libraryPage)(themeLight(req), nonce, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', ...SEC_HEADERS, 'Content-Security-Policy': pageCsp(nonce) }); }
      return adminPage(themeLight(req));
    }
    if (path === '/activate' && req.method === 'GET') {
      const nonce = randToken(), code = (url.searchParams.get('code') || '').replace(/[^A-Za-z0-9-]/g, '').toUpperCase().slice(0, 12);
      return new Response(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>تفعيل EffectDraft</title><style>body{background:${themeLight(req) ? '#fff' : '#09090b'};color:${themeLight(req) ? '#131316' : '#f4f4f5'};font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0}.box{background:${themeLight(req) ? '#f4f4f6' : '#131316'};border:1px solid ${themeLight(req) ? '#e2e2e6' : '#26262b'};border-radius:20px;padding:32px;max-width:420px;text-align:center}button{background:${themeLight(req) ? '#131316' : '#f4f4f5'};color:${themeLight(req) ? '#fff' : '#09090b'};border:0;border-radius:999px;padding:14px 28px;font-size:17px;cursor:pointer}code{font-size:28px;letter-spacing:2px}a{color:#74aaff}::selection{background:#D65BFF;color:#fff}::-moz-selection{background:#D65BFF;color:#fff}h1::selection{background:#F0A34A;color:#0b0b0d}code::selection{background:#39C9D6;color:#0b0b0d}</style></head><body><div class="box"><h1>تفعيل البرنامج</h1><p>الكود:</p><code>${code}</code><p id="m">لو الكود ده ظاهر في برنامج EffectDraft عندك، دوس تفعيل.</p><button id="b">تفعيل الجهاز ده</button></div><script nonce="${nonce}">
document.getElementById('b').onclick=async()=>{const r=await fetch('/api/device/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:'${code}'})});
document.getElementById('m').innerHTML=r.ok?'تم التفعيل، ارجع للبرنامج.':(r.status===401?'سجل دخولك الأول: <a href="/api/auth/google?next=/activate?code=${code}">دخول بـ Google</a>':'الكود غلط أو انتهى، اطلب كود جديد من البرنامج.');};
</script></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...SEC_HEADERS, 'Content-Security-Policy': pageCsp(nonce) } });
    }
    if (path.startsWith('/assets/film/')) return serveFilm(req, env);
    if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);

    const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
    if (path === '/api/billing/webhook' && req.method === 'POST') {
      const raw = await req.text();
      if (!await verifyPaddle(env, raw, req.headers.get('Paddle-Signature'))) return json({error:'bad_signature'},400);
      let ev; try{ev=JSON.parse(raw)}catch{return json({error:'invalid'},400)}
      const seen = await env.DB.prepare('SELECT id FROM paddle_events WHERE id=?').bind(ev.event_id).first().catch(()=>null);
      if (seen) return json({received:true,duplicate:true});
      const o = ev.data || {};
      try{
        if (ev.event_type === 'subscription.created' || ev.event_type === 'subscription.activated')
          await applyPaddleSub(env, o, 'activated');
        else if (ev.event_type && ev.event_type.startsWith('subscription.'))
          await applyPaddleSub(env, o, null);
        else if (ev.event_type === 'transaction.completed' && o.subscription_id && o.origin === 'subscription_recurring') {
          const sub = await paddle(env, '/subscriptions/' + o.subscription_id);
          await applyPaddleSub(env, sub, 'renewed');
        } else if (ev.event_type === 'transaction.payment_failed' && o.subscription_id) {
          const u = await env.DB.prepare('SELECT * FROM users WHERE paddle_subscription_id=?').bind(o.subscription_id).first().catch(()=>null);
          if (u && u.plan && u.plan_status === 'active') {
            await env.DB.prepare("UPDATE users SET plan_status='past_due',auto_renew=1 WHERE id=?").bind(u.id).run();
            await billingEmail(env, u, 'past_due', u.plan_expires_at);
          }
        }
      }catch(e){console.error('paddle webhook',e.message);return json({error:'server'},500)}
      await env.DB.prepare('INSERT OR IGNORE INTO paddle_events(id,type,created_at) VALUES(?,?,?)').bind(ev.event_id, ev.event_type, nowISO()).run().catch(()=>{});
      return json({received:true});
    }
    // RFC 8058 one-click unsubscribe: mailbox providers POST form data with
    // no Origin — exempt only that path from the JSON/Origin gate; the signed
    // token in the URL is still verified by the handler below.
    const oneClickUnsub = path === '/api/waitlist/unsubscribe';
    // Community handoff callback is a form POST from account.effectdraft.com;
    // it is exempt from the JSON gate and verified by its single-use token
    // plus a strict Origin host check in the handler below.
    const communityCallback = path === '/api/community/callback';
    // Cloud/PDF uploads stream multipart or raw bytes: exempt them from the
    // JSON gate (the handler checks type, size, magic bytes and quota) and
    // never consume their body here. Origin is checked for every write
    // method, not just POST, so PATCH/PUT/DELETE get the same CSRF gate.
    const cloudUploadPath = isCloudUpload(path, req.method);
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
        !path.endsWith('/callback') && !oneClickUnsub && !communityCallback) {
      const origin = req.headers.get('Origin');
      if (origin && !/(^|\.)effectdraft\.com$/.test(new URL(origin).host)) return json({ error: 'invalid' }, 403);
      if (req.method === 'POST' && !cloudUploadPath &&
          !(req.headers.get('Content-Type') || '').includes('application/json')) return json({ error: 'invalid' }, 415);
    }
    let body = {};
    if ((req.method === 'POST' || req.method === 'PATCH') && !path.endsWith('/callback') &&
        !oneClickUnsub && !cloudUploadPath &&
        (req.headers.get('Content-Type') || '').includes('application/json')) {
      try { body = await req.json(); } catch { return json({ error: 'invalid' }, 400); }
      if (!body || typeof body !== 'object') body = {};
    }
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const lang = body.lang === 'ar' ? 'ar' : 'en';

    try {

      if (path.startsWith('/api/social/media/')) return await socialMedia(env, req, path.slice(18));
      if (path === '/api/admin/social' || path.startsWith('/api/admin/social/')) {
        if (!await isAdmin(req, env)) return json({ error: 'not_found' }, 404);
        return await handleSocial(req, env, ctx, url, path, body, ADMIN_EMAIL, json);
      }
      const desk = path === '/api/admin/library' || path.startsWith('/api/admin/library/');
      if (desk || path === '/api/library' || path.startsWith('/api/library/')) {
        if (desk && !await isAdmin(req, env)) return json({ error: 'not_found' }, 404);
        return await (desk ? handleLibraryDesk : handleLibrary)(req, env, ctx, url, path, body, { json, ip, owner: ADMIN_EMAIL,
          person: () => currentUser(req, env), admin: () => isAdmin(req, env), limit: (key, n, secs) => rateLimit(env, key, n, secs) });
      }
      if (path === '/api/cloud' || path.startsWith('/api/cloud/') ||
          path === '/api/pdf' || path.startsWith('/api/pdf/'))
        return await handleCloud(req, env, url, path, body);
      if (path === '/api/ai/models' || path === '/api/ai/chat' || path === '/api/ai/voice')
        return await draftAi(req, env, ctx, url, path, body);
      if (path === '/api/help/feedback' && req.method === 'POST') {
        if (!await verifyTurnstile(env, body.turnstileToken, ip)) return json({ error: 'captcha' }, 403);
        if (!await rateLimit(env, `help-feedback:${ip}`, 20, 3600)) return json({ error: 'locked' }, 429);
        const article = String(body.article || '').slice(0, 120);
        if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(article)) return json({ error: 'invalid' }, 400);
        await env.DB.prepare('INSERT INTO help_feedback(article,lang,helpful,created_at) VALUES(?,?,?,?)')
          .bind(article, lang, body.helpful ? 1 : 0, nowISO()).run();
        return json({ ok: true });
      }
      if (path === '/api/status' && req.method === 'GET') {
        const rows = await env.DB.prepare('SELECT service, ok, ms, checked_at FROM status_checks WHERE id IN (SELECT MAX(id) FROM status_checks GROUP BY service)').all().catch(() => ({ results: [] }));
        const latest = Object.fromEntries((rows.results || []).map(r => [r.service, r]));
        const services = ['site','account','downloads','email'].map(service => ({
          service, state: latest[service] ? (latest[service].ok ? 'up' : 'down') : 'unknown',
          ms: latest[service]?.ms ?? null, checked_at: latest[service]?.checked_at ?? null }));
        services.push({ service:'payments', state: paddleReady(env) ? 'up' : 'not_enabled', ms:null, checked_at:null });
        const since = new Date(Date.now() - 90 * 864e5).toISOString();
        const agg = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(ok) AS ok FROM status_checks WHERE checked_at > ?').bind(since).first().catch(() => null);
        const uptime90 = agg && agg.n ? Math.round((agg.ok / agg.n) * 10000) / 100 : null;
        return json({ services, uptime90 });
      }
      if (path === '/api/billing/status' && req.method === 'GET') {
        const u=await currentUser(req,env);
        return json({provider:'paddle',configured:paddleReady(env),environment:paddleEnv(env),
          clientToken:env.PADDLE_CLIENT_TOKEN||null,
          trialDays:TRIAL_DAYS,trialPlan:'standard',trialRequiresPaymentMethod:true,graceDays:PAYMENT_GRACE_DAYS,deviceLimit:DEVICE_LIMIT,plans:Object.fromEntries(Object.entries(PLAN_PRICE).map(([k,v])=>[k,{amount:PLAN_AMOUNTS[k],currency:'USD',interval:'month',configured:!!env[v],trialConfigured:k==='standard'&&!!env[TRIAL_PRICE[k]]}])),
          subscription:u?await subscriptionFor(env,u):null,owner:u?await isOwnerUser(env,u):false});
      }
      if (path === '/api/billing/trial' && req.method === 'POST') {
        if (FREE) return json({ error: 'free', message: 'EffectDraft is free. There is nothing to buy.' }, 410);
        const u=await currentUser(req,env); if(!u) return json({error:'signin'},401);
        if(await isOwnerUser(env,u)) return json({error:'owner_all_features',subscription:ownerSubscription(u)},409);
        // Adobe-style gate: verified account + explicit confirmation + a
        // Visa/payment method collected by Paddle Checkout. Clicking the
        // trial button alone never starts the trial, and this endpoint never
        // activates it either — it only opens Paddle Checkout. Activation
        // happens solely when Paddle's signed webhook confirms checkout
        // completed with a payment method (subscription trialing).
        if(body.plan && body.plan!=='standard') return json({error:'trial_standard_only',message:'The 7-day free trial is available on Standard only, not Pro.'},400);
        if(!u.verified_at) return json({error:'unverified',verifyUrl:'https://account.effectdraft.com'+(u.lang==='ar'?'/ar':'')+'/verify/?email='+encodeURIComponent(u.email)},403);
        if(body.confirm!==true) return json({error:'confirm_required'},400);
        const plan='standard';
        const cur=subscription(u);
        if(cur.programsActive) return json({error:'already_subscribed',subscription:cur},409);
        if(!cur.trialEligible) return json({error:'trial_used',subscription:cur},409);
        const price=env[TRIAL_PRICE[plan]];
        if(!paddleReady(env)||!price) return json({error:'billing_not_configured',message:'The Standard trial needs a payment method via Paddle and opens once Paddle approval and the Standard trial price are set.'},503);
        try {
          const out=await paddleCheckout(env,u,plan,price,true);
          await env.DB.prepare('INSERT INTO billing_events(user_id,kind,detail,at) VALUES(?,?,?,?)').bind(u.id,'trial_checkout_created',plan,nowISO()).run().catch(()=>{});
          return json({ok:true,...out,plan:'standard',requiresPaymentMethod:true,activation:'after_paddle_confirmation',trialDays:TRIAL_DAYS});
        } catch(e){ return json({error:'billing_provider',message:e.message},502); }
      }
      if (path === '/api/billing/resume' && req.method === 'POST') {
        // No return: a cancelled subscription/trial can never be resumed.
        return json({error:'no_resume',message:'Cancellation is immediate and final. Subscribe again from the plans page.'},409);
      }
      if (path === '/api/billing/cancel' && req.method === 'POST') {
        if (FREE) return json({ error: 'free', message: 'EffectDraft is free. There is nothing to cancel.' }, 410);
        const u=await currentUser(req,env); if(!u) return json({error:'signin'},401);
        if(await isOwnerUser(env,u)) return json({error:'owner_all_features',subscription:ownerSubscription(u)},409);
        if(body.confirm!==true) return json({error:'confirm_required'},400);
        const cur=subscription(u);
        if(!cur.programsActive) return json({error:'no_subscription',subscription:cur},409);
        const row=await env.DB.prepare('SELECT paddle_subscription_id FROM users WHERE id=?').bind(u.id).first().catch(()=>null);
        if(row?.paddle_subscription_id) {
          if(!paddleReady(env)) return json({error:'billing_not_configured'},503);
          try { await paddle(env,'/subscriptions/'+row.paddle_subscription_id+'/cancel','POST',{effective_from:'immediately'}); }
          catch(e){ return json({error:'billing_provider',message:e.message},502); }
        }
        // Immediate and final: remaining subscription/trial days are gone,
        // programs/downloads stop now, devices are signed out, no resume.
        const now=nowISO();
        await env.DB.prepare("UPDATE users SET plan_status='cancelled',plan_expires_at=?,auto_renew=0,cancel_scheduled_at=NULL,trial_ends_at=CASE WHEN trial_started_at IS NOT NULL AND trial_ends_at>? THEN ? ELSE trial_ends_at END WHERE id=?")
          .bind(now,now,now,u.id).run();
        await env.DB.prepare('UPDATE devices SET revoked_at=?,refresh_hash=NULL WHERE user_id=? AND revoked_at IS NULL').bind(now,u.id).run().catch(()=>{});
        await env.DB.prepare('INSERT INTO billing_events(user_id,kind,detail,at) VALUES(?,?,?,?)')
          .bind(u.id,'cancelled_immediate',cur.plan||'',now).run().catch(()=>{});
        const fresh=await fullUser(env,u.id);
        await billingEmail(env,fresh,'cancelled',now).catch(()=>{});
        return json({ok:true,cancelledImmediate:true,noResume:true,subscription:subscription(fresh)});
      }
      if (path === '/api/billing/checkout' && req.method === 'POST') {
        if (FREE) return json({ error: 'free', message: 'EffectDraft is free. There is nothing to buy.' }, 410);
        const u=await currentUser(req,env); if(!u) return json({error:'signin'},401);
        if(await isOwnerUser(env,u)) return json({error:'owner_all_features',subscription:ownerSubscription(u)},409);
        const plan=PLAN_PRICE[body.plan]?body.plan:null, price=plan?env[PLAN_PRICE[plan]]:null;
        if(!plan) return json({error:'invalid_plan'},400);
        if(!paddleReady(env)||!price) return json({error:'billing_not_configured',message:'Monthly billing is ready and waiting for Paddle keys/prices.'},503);
        const cur=subscription(u);
        const row=await env.DB.prepare('SELECT paddle_subscription_id FROM users WHERE id=?').bind(u.id).first().catch(()=>null);
        // A Paddle trial already converts to paid automatically; a local
        // (owner-granted) trial with no Paddle subscription may still convert.
        if((cur.programsActive&&(!cur.isTrial||row?.paddle_subscription_id))||cur.status==='past_due') return json({error:'already_subscribed'},409);
        try { return json(await paddleCheckout(env,u,plan,price,false)); }
        catch(e){ return json({error:'billing_provider',message:e.message},502); }
      }
      if (path === '/api/billing/portal' && req.method === 'POST') {
        if (FREE) return json({ error: 'free', message: 'EffectDraft is free. There is nothing to buy.' }, 410);
        const u=await currentUser(req,env); if(!u) return json({error:'signin'},401);
        if(await isOwnerUser(env,u)) return json({error:'owner_all_features',subscription:ownerSubscription(u)},409);
        if(!paddleReady(env)) return json({error:'billing_not_configured'},503);
        const row=await env.DB.prepare('SELECT paddle_customer_id,paddle_subscription_id FROM users WHERE id=?').bind(u.id).first().catch(()=>null);
        if(!row?.paddle_customer_id) return json({error:'no_customer'},404);
        const sess=await paddle(env,'/customers/'+row.paddle_customer_id+'/portal-sessions','POST',
          row.paddle_subscription_id?{subscription_ids:[row.paddle_subscription_id]}:{});
        const url=sess.urls?.general?.overview;
        if(!url) return json({error:'portal_unavailable'},502);
        return json({url});
      }
      if (path === '/api/admin/overview' && req.method === 'GET') {
        if (!await isAdmin(req, env)) return json({ error: 'not_found' }, 404);
        const [users, waitlist, counts, authEvents, devices, downloads, broadcasts, audienceCounts] = await Promise.all([
          env.DB.prepare(`SELECT u.id,u.name,u.email,u.lang,u.verified_at,u.created_at,u.plan,u.plan_status,u.plan_expires_at,u.plan_period_days,u.auto_renew,u.trial_started_at,u.trial_ends_at,u.cancel_scheduled_at,u.banned_at,u.ban_reason,
            e.kind last_kind,e.method last_method,e.ip last_ip,e.device_type last_device_type,e.device last_device,
            e.os last_os,e.browser last_browser,e.country last_country,e.city last_city,e.created_at last_seen_at,(SELECT 1 FROM oauth_accounts oa WHERE oa.user_id=u.id AND oa.provider='google') google_linked
            FROM users u LEFT JOIN auth_events e ON e.id=(SELECT id FROM auth_events WHERE user_id=u.id ORDER BY created_at DESC,id DESC LIMIT 1)
            ORDER BY u.created_at DESC LIMIT 1000`).all().catch(() =>
            env.DB.prepare('SELECT id,name,email,lang,verified_at,created_at,plan,plan_status,plan_expires_at,plan_period_days,auto_renew,trial_started_at,trial_ends_at,cancel_scheduled_at,banned_at,ban_reason FROM users ORDER BY created_at DESC LIMIT 1000').all()),
          env.DB.prepare('SELECT email,lang,created_at FROM waitlist ORDER BY created_at DESC LIMIT 200').all(),
          env.DB.prepare(`SELECT (SELECT COUNT(*) FROM users) users,(SELECT COUNT(*) FROM users WHERE verified_at IS NOT NULL) verified,(SELECT COUNT(*) FROM waitlist) waitlist,(SELECT COUNT(*) FROM sessions WHERE expires_at>?) sessions,(SELECT COUNT(*) FROM downloads_log) downloads,(SELECT COUNT(*) FROM users WHERE plan IS NOT NULL AND plan_status='active' AND (plan_expires_at IS NULL OR plan_expires_at>?)) activeSubs,(SELECT COUNT(*) FROM users WHERE plan_status='trialing' AND plan_expires_at>?) trials,(SELECT COUNT(*) FROM users WHERE banned_at IS NOT NULL) banned`).bind(nowISO(), nowISO(), nowISO()).first(),
          env.DB.prepare(`SELECT e.kind,e.method,e.ip,e.device_type,e.device,e.os,e.browser,e.country,e.city,e.created_at,u.name,u.email
            FROM auth_events e JOIN users u ON u.id=e.user_id ORDER BY e.created_at DESC,e.id DESC LIMIT 200`).all().catch(() => ({ results: [] })),
          env.DB.prepare(`SELECT d.id,d.user_id,d.name,d.platform,d.app_id,d.app_version,d.created_at,d.last_seen_at,d.revoked_at,u.name user_name,u.email FROM devices d JOIN users u ON u.id=d.user_id ORDER BY d.last_seen_at DESC LIMIT 100`).all().catch(() => ({ results: [] })),
          env.DB.prepare(`SELECT dl.platform,dl.at,u.name,u.email FROM downloads_log dl JOIN users u ON u.id=dl.user_id ORDER BY dl.at DESC LIMIT 100`).all().catch(() => ({ results: [] })),
          env.DB.prepare(`SELECT id,audience,subject_ar,subject_en,status,recipient_count,sent_count,failed_count,created_at,sent_at FROM broadcasts ORDER BY created_at DESC LIMIT 30`).all().catch(() => ({ results: [] })),
          env.DB.prepare(`SELECT
            (SELECT COUNT(*) FROM users WHERE verified_at IS NOT NULL AND banned_at IS NULL AND lower(email)<>?) all_users,
            (SELECT COUNT(*) FROM waitlist w LEFT JOIN users u ON u.email=w.email WHERE lower(w.email)<>? AND (u.id IS NULL OR (u.verified_at IS NOT NULL AND u.banned_at IS NULL))) opted_in`)
            .bind(ADMIN_EMAIL, ADMIN_EMAIL).first().catch(() => ({ all_users: 0, opted_in: 0 }))]);
        counts.devices=devices.results.filter(d=>!d.revoked_at).length; return json({ counts, users: users.results.map(u => ({ ...u, owner: !!u.google_linked && u.email.toLowerCase() === ADMIN_EMAIL, subscription: (!!u.google_linked && u.email.toLowerCase() === ADMIN_EMAIL) ? ownerSubscription(u) : (FREE ? freeSubscription(u) : subscription(u)), devices:devices.results.filter(d=>d.user_id===u.id), downloads:downloads.results.filter(d=>d.email===u.email).length })), waitlist: waitlist.results, authEvents: authEvents.results, devices:devices.results, downloads:downloads.results, broadcasts: broadcasts.results, audienceCounts });
      }

      if (path === '/api/admin/broadcast' && req.method === 'POST') {
        const owner = await currentUser(req, env);
        if (!await isOwnerUser(env, owner)) return json({ error: 'not_found' }, 404);
        const audience = BROADCAST_AUDIENCES.includes(body.audience) ? body.audience : null;
        if (!audience) return json({ error: 'invalid_audience' }, 400);
        const payload = broadcastPayload(body);
        if (!payload) return json({ error: 'invalid_message', message: 'اكتب العنوان والرسالة بالعربي والإنجليزي، وخلي رابط الزر على effectdraft.com.' }, 400);
        // A real send is never one accidental click: typed confirmation in
        // the UI, confirm:true here, and all-users means a genuinely
        // important service announcement (news goes to opted-in only).
        if (audience !== 'test' && body.confirm !== true)
          return json({ error: 'confirm_required' }, 400);
        if (audience === 'all_users' && body.important !== true)
          return json({ error: 'important_required', message: 'الإرسال لكل المستخدمين لتحديثات الخدمة المهمة بس. الأخبار والتسويق للمشتركين في الأخبار فقط.' }, 400);
        if (!env.RESEND_API_KEY) return json({ error: 'email_not_configured' }, 503);
        if (!await rateLimit(env, `broadcast:${audience}:${owner.id}`, audience === 'test' ? 10 : 3, 3600))
          return json({ error: 'locked', message: 'استنى شوية قبل إرسال تاني.' }, 429);
        const broadcastId = typeof body.broadcastId === 'string' && /^[0-9a-f-]{36}$/i.test(body.broadcastId)
          ? body.broadcastId : crypto.randomUUID();
        const existing = await env.DB.prepare('SELECT id,status,recipient_count,sent_count,failed_count FROM broadcasts WHERE id=?')
          .bind(broadcastId).first().catch(() => null);
        if (existing) return json({ ok: true, duplicate: true, broadcast: existing });
        const recipients = await broadcastRecipients(env, audience, owner);
        if (!recipients.length) return json({ error: 'no_recipients' }, 409);
        if (recipients.length > 500)
          return json({ error: 'too_many_recipients', message: 'الجمهور أكبر من 500، الإرسال على دفعات لسه مش متفعل.' }, 409);
        const createdAt = nowISO();
        try {
          await env.DB.prepare(`INSERT INTO broadcasts
            (id,audience,subject_ar,subject_en,title_ar,title_en,message_ar,message_en,cta_label_ar,cta_label_en,cta_url,status,recipient_count,created_by,created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
            .bind(broadcastId, audience, payload.subjectAr, payload.subjectEn, payload.titleAr, payload.titleEn,
              payload.messageAr, payload.messageEn, payload.ctaLabelAr || null, payload.ctaLabelEn || null,
              payload.ctaUrl || null, 'sending', recipients.length, owner.email, createdAt).run();
        } catch (e) {
          const again = await env.DB.prepare('SELECT id,status,recipient_count,sent_count,failed_count FROM broadcasts WHERE id=?')
            .bind(broadcastId).first().catch(() => null);
          if (again) return json({ ok: true, duplicate: true, broadcast: again });
          return json({ error: 'broadcast_log_unavailable', message: 'سجل الإرسال مش جاهز، ما اتبعتش حاجة.' }, 503);
        }
        let sent = 0, failed = 0;
        // Small batches with a pause: stay inside Resend rate limits and
        // never blast everyone in one burst.
        for (let i = 0; i < recipients.length; i += 2) {
          const batch = recipients.slice(i, i + 2);
          const results = await Promise.all(batch.map(async recipient => {
            const out = await broadcastEmail(env, recipient, payload, audience)
              .catch(e => ({ ok: false, error: String(e.message || e).slice(0, 200) }));
            await env.DB.prepare(`INSERT OR IGNORE INTO broadcast_deliveries
              (broadcast_id,user_id,email,lang,status,error,sent_at) VALUES (?,?,?,?,?,?,?)`)
              .bind(broadcastId, recipient.id || null, recipient.email, recipient.lang === 'ar' ? 'ar' : 'en',
                out.ok ? 'sent' : 'failed', out.ok ? null : (out.error || 'failed'), nowISO()).run().catch(() => {});
            return out.ok;
          }));
          sent += results.filter(Boolean).length;
          failed += results.filter(x => !x).length;
          if (i + 2 < recipients.length) await new Promise(r => setTimeout(r, 550));
        }
        const status = failed === 0 ? 'sent' : sent === 0 ? 'failed' : 'partial';
        await env.DB.prepare('UPDATE broadcasts SET status=?,sent_count=?,failed_count=?,sent_at=? WHERE id=?')
          .bind(status, sent, failed, nowISO(), broadcastId).run().catch(() => {});
        return json({ ok: sent > 0, broadcastId, audience, recipientCount: recipients.length, sent, failed, status },
          sent > 0 ? 200 : 502);
      }

      if (path === '/api/admin/signatures' && req.method === 'GET') {
        if (!await isAdmin(req, env)) return json({ error: 'not_found' }, 404);
        return json({ people: await signatureList(env) });
      }
      if (path === '/api/admin/subscription' && req.method === 'POST') {
        if (!await isAdmin(req, env)) return json({ error: 'not_found' }, 404);
        const target = email
          ? await env.DB.prepare('SELECT id FROM users WHERE email=?').bind(email).first()
          : await env.DB.prepare('SELECT id FROM users WHERE id=?').bind(String(body.userId || '')).first();
        if (!target) return json({ error: 'not_found' }, 404);
        if (['grant','revoke','expire','trial','reset-trial','extend','adjust'].includes(body.action) && await isOwnerUser(env, await fullUser(env, target.id)))
          return json({ error: 'owner_all_features' }, 409);
        if (['grant','trial','extend','adjust'].includes(body.action)) {
          const tu = await fullUser(env, target.id);
          if (tu.banned_at) return json({ error: 'banned', message: banMessage('ar', tu.ban_reason) }, 409);
        }
        if (body.action === 'grant') {
          // Admin chooses the exact number of days — there is no fixed period.
          // 0 days cancels the access immediately.
          const days = Math.min(3650, Math.max(0, parseInt(body.days, 10) || 0));
          const plan = ['standard', 'pro', 'single', 'all-apps', 'education', 'teams', 'test'].includes(body.plan) ? body.plan : 'pro';
          if (!days) {
            await env.DB.prepare("UPDATE users SET plan_status='cancelled', plan_expires_at=?, plan_period_days=0, auto_renew=0, cancel_scheduled_at=NULL WHERE id=?")
              .bind(nowISO(), target.id).run();
            await env.DB.prepare('UPDATE devices SET revoked_at=?, refresh_hash=NULL WHERE user_id=? AND revoked_at IS NULL')
              .bind(nowISO(), target.id).run();
          } else {
            const expires = new Date(Date.now() + days * 864e5);
            const prevGrant = await fullUser(env, target.id);
            await env.DB.prepare("UPDATE users SET plan=?, plan_status='active', plan_expires_at=?, plan_period_days=?, auto_renew=?, cancel_scheduled_at=NULL WHERE id=?")
              .bind(plan, expires.toISOString(), days, body.autoRenew ? 1 : 0, target.id).run();
            if (prevGrant.plan_status !== 'active') { const granted = await fullUser(env, target.id); await billingEmail(env, granted, 'activated', expires.toISOString(), null, { source: 'admin' }).catch(() => {}); }
          }
        } else if (body.action === 'revoke' || body.action === 'expire') {
          await env.DB.prepare("UPDATE users SET plan_status=?, plan_expires_at=?, plan_period_days=0, auto_renew=0, cancel_scheduled_at=NULL WHERE id=?")
            .bind(body.action === 'expire' ? 'expired' : 'cancelled', nowISO(), target.id).run();
          await env.DB.prepare('UPDATE devices SET revoked_at=?, refresh_hash=NULL WHERE user_id=? AND revoked_at IS NULL')
            .bind(nowISO(), target.id).run();
        } else if (body.action === 'trial') {
          const plan = 'standard'; // trial is Standard-only, whatever the plan selector says
          const ends = new Date(Date.now() + TRIAL_DAYS * 864e5); // trial is 7 days only
          await env.DB.prepare("UPDATE users SET plan=?,plan_status='trialing',plan_expires_at=?,plan_period_days=?,trial_started_at=?,trial_ends_at=?,auto_renew=0,cancel_scheduled_at=NULL WHERE id=?").bind(plan,ends.toISOString(),TRIAL_DAYS,nowISO(),ends.toISOString(),target.id).run();
          const trialUser = await fullUser(env, target.id); await billingEmail(env, trialUser, 'trial', ends.toISOString(), TRIAL_DAYS, { source: 'admin' }).catch(() => {});
        } else if (body.action === 'reset-trial') {
          // Owner-only reset: makes the trial visible again for an inactive
          // account by clearing the cancelled/expired subscription marker.
          await env.DB.prepare("UPDATE users SET trial_started_at=NULL,trial_ends_at=NULL,plan=CASE WHEN plan_status IN ('cancelled','expired') THEN NULL ELSE plan END,plan_status=CASE WHEN plan_status IN ('cancelled','expired') THEN 'waitlist' ELSE plan_status END,plan_expires_at=CASE WHEN plan_status IN ('cancelled','expired') THEN NULL ELSE plan_expires_at END,plan_period_days=CASE WHEN plan_status IN ('cancelled','expired') THEN 0 ELSE plan_period_days END,paddle_subscription_id=CASE WHEN plan_status IN ('cancelled','expired') THEN NULL ELSE paddle_subscription_id END WHERE id=?").bind(target.id).run();
        } else if (body.action === 'adjust' || body.action === 'extend') {
          // Signed adjustment: positive adds days, negative removes days,
          // reaching zero cancels immediately. Trial stays capped at 7 days.
          const delta = Math.min(3650, Math.max(-3650, parseInt(body.days, 10) || 0));
          if (!delta) return json({ error: 'days_required' }, 400);
          const cur = await fullUser(env, target.id);
          const wasTrial = cur.plan_status === 'trialing';
          const remaining = cur.plan_expires_at && (cur.plan_status === 'active' || wasTrial)
            ? Math.max(0, Math.ceil((Date.parse(cur.plan_expires_at) - Date.now()) / 864e5)) : 0;
          let next = remaining + delta;
          if (wasTrial) next = Math.min(TRIAL_DAYS, next);
          if (next <= 0) {
            await env.DB.prepare("UPDATE users SET plan_status='cancelled',plan_expires_at=?,plan_period_days=0,auto_renew=0,cancel_scheduled_at=NULL,trial_ends_at=CASE WHEN trial_started_at IS NOT NULL AND trial_ends_at>? THEN ? ELSE trial_ends_at END WHERE id=?")
              .bind(nowISO(), nowISO(), nowISO(), target.id).run();
            await env.DB.prepare('UPDATE devices SET revoked_at=?, refresh_hash=NULL WHERE user_id=? AND revoked_at IS NULL')
              .bind(nowISO(), target.id).run();
          } else {
            const plan = wasTrial ? 'standard' : (cur.plan || (body.plan === 'standard' ? 'standard' : 'pro'));
            const periodDays = wasTrial ? TRIAL_DAYS : Math.max(next, (parseInt(cur.plan_period_days, 10) || remaining) + delta);
            const ends = new Date(Date.now() + next * 864e5).toISOString();
            await env.DB.prepare("UPDATE users SET plan=?,plan_status=?,plan_expires_at=?,plan_period_days=?,trial_ends_at=CASE WHEN ? THEN ? ELSE trial_ends_at END,cancel_scheduled_at=NULL WHERE id=?")
              .bind(plan, wasTrial ? 'trialing' : 'active', ends, periodDays, wasTrial ? 1 : 0, ends, target.id).run();
          }
        } else if (body.action === 'revoke-device') {
          await env.DB.prepare('UPDATE devices SET revoked_at=?,refresh_hash=NULL WHERE id=? AND user_id=?').bind(nowISO(),String(body.deviceId||''),target.id).run();
        } else if (body.action === 'revoke-sessions') {
          await env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(target.id).run();
        } else if (body.action === 'verify') {
          await env.DB.prepare('UPDATE users SET verified_at=COALESCE(verified_at,?) WHERE id=?').bind(nowISO(),target.id).run();
        } else if (body.action === 'ban') {
          const tu = await fullUser(env, target.id);
          if (await isOwnerUser(env, tu)) return json({ error: 'owner_cannot_be_banned' }, 409);
          const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 500) : '';
          if (!reason) return json({ error: 'reason_required' }, 400);
          const now = nowISO();
          await env.DB.batch([
            env.DB.prepare('UPDATE users SET banned_at=?, ban_reason=? WHERE id=?').bind(now, reason, target.id),
            env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(target.id),
            env.DB.prepare('UPDATE devices SET revoked_at=?, refresh_hash=NULL WHERE user_id=? AND revoked_at IS NULL').bind(now, target.id),
            env.DB.prepare('DELETE FROM device_codes WHERE user_id=?').bind(target.id),
          ]);
          await banEmail(env, tu, true, reason).catch(() => {});
        } else if (body.action === 'unban') {
          const tu = await fullUser(env, target.id);
          await env.DB.prepare('UPDATE users SET banned_at=NULL, ban_reason=NULL WHERE id=?').bind(target.id).run();
          await banEmail(env, tu, false, '').catch(() => {});
        } else return json({ error: 'invalid' }, 400);
        const u = await fullUser(env, target.id);
        return json({ ok: true, email: u.email, banned: !!u.banned_at, banReason: u.ban_reason || null, subscription: await subscriptionFor(env, u) });
      }
      if (path === '/api/me' && req.method === 'GET') {
        const u = await currentUser(req, env);
        if (!u) return json({ user: null }, 401);
        await touchSession(env, SIGNIN, await sessionHash(req));
        const [dl, g, sc, wl, cf] = await Promise.all([
          env.DB.prepare('SELECT platform, at FROM downloads_log WHERE user_id = ? ORDER BY at DESC LIMIT 20').bind(u.id).all(),
          env.DB.prepare("SELECT 1 AS x FROM oauth_accounts WHERE user_id = ? AND provider = 'google'").bind(u.id).first().catch(() => null),
          env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ? AND expires_at > ?').bind(u.id, nowISO()).first(),
          // waitlist status is tied to the signed-in account email, so every
          // page can show "you are on the waitlist" for this account
          env.DB.prepare('SELECT created_at FROM waitlist WHERE email = ?').bind(u.email.toLowerCase()).first().catch(() => null),
          // cloud usage is null until migration 0018 is applied
          env.DB.prepare('SELECT COALESCE(SUM(size),0) AS used, COUNT(*) AS n FROM user_files WHERE user_id = ?').bind(u.id).first().catch(() => null)]);
        const owner = !!g && u.email.toLowerCase() === ADMIN_EMAIL, sub = owner ? ownerSubscription(u) : (u.banned_at ? bannedSubscription(u) : FREE ? freeSubscription(u) : subscription(u)); return json({ user: { ...publicUser(u), mustSign: await mustSign(env, u), google: !!g, owner, allFeatures: owner, sessions: sc.n, plan: sub.label, subscription: sub, downloadsOpen: sub.programsActive, news: !!wl, waitlist: !!wl, waitlistSince: wl ? wl.created_at : null }, downloads: dl.results, cloud: cf ? cloudUsageOut(cf) : null });
      }

      if (path === '/api/auth/signup' && req.method === 'POST') {
        if (!await verifyTurnstile(env, body.turnstileToken, ip)) return json({ error: 'captcha' }, 403);
        if (!await rateLimit(env, `signup:${ip}`, 5, 3600)) return json({ error: 'locked' }, 429);
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
        if (!name || !validEmail(email)) return json({ error: 'invalid' }, 400);
        if (typeof body.password !== 'string' || body.password.length < 10) return json({ error: 'weak' }, 400);
        const existing = await env.DB.prepare('SELECT id, name, lang, verified_at, banned_at, ban_reason FROM users WHERE email = ?').bind(email).first();
        if (existing && existing.banned_at) return json({ error: 'banned', message: banMessage(existing.lang, existing.ban_reason), banReason: existing.ban_reason || null }, 403);
        if (existing && existing.verified_at) return json({ error: 'exists' }, 409);
        // An address nobody proved never becomes an account: no email service, no sign-up.
        if (!env.RESEND_API_KEY) return json({ error: 'email_unavailable' }, 503);
        if (!await rateLimit(env, `signup-to:${email}`, 5, 3600)) return json({ error: 'locked' }, 429);
        if (await leaked(body.password)) return json({ error: 'leaked' }, 400);
        const passwordHash = await hashPassword(body.password), id = existing ? existing.id : crypto.randomUUID();
        if (!existing) {
          await env.DB.prepare('INSERT INTO users (id, name, email, password_hash, lang, verified_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)')
            .bind(id, name, email, NO_PASSWORD, lang, nowISO()).run();
          await recordAuthEvent(env, req, id, 'signup');
        }
        // The name and password wait with this browser until the code proves the email (src/signin.js).
        const held = await holdSignup(env, SIGNIN, { userId: id, email, name, passwordHash });
        let code;
        if (held) {
          await env.DB.batch([env.DB.prepare('UPDATE users SET password_hash=? WHERE id=? AND verified_at IS NULL').bind(NO_PASSWORD, id), env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id)]);
          code = await held.code();
        } else { // before migration 0020: the newest sign-up counts
          await env.DB.batch([env.DB.prepare('UPDATE users SET name=?, password_hash=? WHERE id=? AND verified_at IS NULL').bind(name, passwordHash, id),
            env.DB.prepare('DELETE FROM sessions WHERE user_id=?').bind(id), env.DB.prepare("DELETE FROM email_tokens WHERE user_id=? AND kind='verify-code'").bind(id)]);
          code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
          await env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
            .bind(await sha256(email + ':' + code), id, 'verify-code', new Date(Date.now() + 3600e3).toISOString(), nowISO()).run();
        }
        const sent = await sendEmail(env, email, lang, 'verify-code', { code, name }).catch(() => false);
        return json({ ok: true, emailSent: !!sent, emailConfigured: true }, 201, held ? { 'Set-Cookie': held.cookie } : {});
      }

      if (path === '/api/auth/signin' && req.method === 'POST') {
        if (!validEmail(email) || typeof body.password !== 'string') return json({ error: 'invalid' }, 400);
        if (!await rateLimit(env, `signin-ip:${ip}`, 20, 900) || !await rateLimit(env, `signin:${email}:${ip}`, 8, 900) || !await rateLimit(env, `signin-acct:${email}`, 40, 900))
          return json({ error: 'locked' }, 429);
        const u = await env.DB.prepare('SELECT id, name, lang, password_hash, verified_at, banned_at, ban_reason FROM users WHERE email = ?').bind(email).first();
        // same answer whether the email exists or not; still hash to keep timing even
        const ok = u && u.password_hash !== NO_PASSWORD ? await checkPassword(body.password, u.password_hash)
                     : (await hashPassword(body.password), false);
        if (!ok) {
          const held = u && await unconfirmed(env, SIGNIN, u, email, body.password);
          if (!held) return json({ error: 'invalid' }, 401);
          const code = await held.code();
          await sendEmail(env, email, u.lang, 'verify-code', { code, name: held.name }).catch(() => {});
          return json({ error: 'unverified' }, 403, { 'Set-Cookie': held.cookie });
        }
        if (u.banned_at) return json({ error: 'banned', message: banMessage(u.lang, u.ban_reason), banReason: u.ban_reason || null }, 403);
        await maybeRehash(env, u.id, body.password, u.password_hash);
        const remember = !('remember' in body) || !!body.remember;
        const second = await secondStep(env, SIGNIN, u, remember);
        if (second) return second;
        await alertNewPlace(env, req, { id: u.id, email, lang: u.lang, name: u.name });
        return json({ ok: true }, 200, { 'Set-Cookie': await loginCookies(env, u.id, req, 'signin', 'email', remember) });
      }
      { const r = await handleSignin(req, env, SIGNIN, path, body, ip); if (r) return r; }

      if (path === '/api/auth/verify' && req.method === 'POST') {
        let userId = null;
        if (body.code && validEmail(email)) {
          if (!await rateLimit(env, `verify:${email}:${ip}`, 8, 900) || !await rateLimit(env, `verify-acct:${email}`, 40, 900)) return json({ error: 'locked' }, 429);
          userId = await finishSignup(env, SIGNIN, req, email, String(body.code).trim());
          const hash = await sha256(email + ':' + String(body.code).trim());
          const row = await env.DB.prepare("SELECT user_id, expires_at, used_at FROM email_tokens WHERE token_hash = ? AND kind = 'verify-code'").bind(hash).first();
          if (!userId && row && !row.used_at && row.expires_at > nowISO()) {
            await env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE token_hash = ?').bind(nowISO(), hash).run();
            userId = row.user_id;
            await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run(); // nobody stays in from before the email was proved
          }
        } else userId = await useToken(env, body.token, 'verify');
        if (!userId) return json({ error: 'token' }, 400);
        const bannedV = await env.DB.prepare('SELECT lang, banned_at, ban_reason FROM users WHERE id = ?').bind(userId).first();
        if (bannedV && bannedV.banned_at) return json({ error: 'banned', message: banMessage(bannedV.lang, bannedV.ban_reason), banReason: bannedV.ban_reason || null }, 403);
        await env.DB.prepare('UPDATE users SET verified_at = ? WHERE id = ?').bind(nowISO(), userId).run();
        const uu = await env.DB.prepare('SELECT name, email, lang FROM users WHERE id = ?').bind(userId).first();
        if (uu && await sendEmail(env, uu.email, uu.lang, 'welcome', { name: uu.name }))
          await env.DB.prepare('UPDATE users SET welcomed_at = ? WHERE id = ?').bind(nowISO(), userId).run().catch(() => {});
        return json({ ok: true, next: HOME_URL + (uu && uu.lang === 'ar' ? '/ar' : '') + '/home/' }, 200, { 'Set-Cookie': await loginCookies(env, userId, req, 'verify') });
      }

      if (path === '/api/auth/resend' && req.method === 'POST') {
        if (!await rateLimit(env, `resend:${ip}`, 5, 3600)) return json({ error: 'locked' }, 429);
        if (validEmail(email) && env.RESEND_API_KEY) {
          const mine = await resendSignup(env, SIGNIN, req, email);
          if (mine) { await sendEmail(env, email, mine.lang, 'verify-code', { code: mine.code, name: mine.name }); return json({ ok: true }); }
          const u = await env.DB.prepare('SELECT id, name, lang, verified_at, password_hash FROM users WHERE email = ?').bind(email).first();
          if (u && !u.verified_at && u.password_hash !== NO_PASSWORD) {
            const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
            await env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
              .bind(await sha256(email + ':' + code), u.id, 'verify-code', new Date(Date.now() + 3600e3).toISOString(), nowISO()).run();
            await sendEmail(env, email, u.lang, 'verify-code', { code, name: u.name });
          }
        }
        return json({ ok: true });
      }

      if (path === '/api/auth/forgot' && req.method === 'POST') {
        if (!await verifyTurnstile(env, body.turnstileToken, ip)) return json({ error: 'captcha' }, 403);
        if (!await rateLimit(env, `forgot:${ip}`, 5, 3600)) return json({ error: 'locked' }, 429);
        const emailConfigured = !!env.RESEND_API_KEY;
        if (validEmail(email) && emailConfigured && await rateLimit(env, `forgot-to:${email}`, 4, 3600)) {
          const u = await env.DB.prepare('SELECT id, name, lang, verified_at FROM users WHERE email = ?').bind(email).first();
          if (u && u.verified_at) {
            await env.DB.prepare("DELETE FROM email_tokens WHERE user_id = ? AND kind = 'reset'").bind(u.id).run(); // only the newest link works
            const token = await makeToken(env, u.id, 'reset', 1);
            await sendEmail(env, email, u.lang, 'reset-password', { name: u.name, link: `https://effectdraft.com${u.lang === 'ar' ? '/ar' : ''}/account/reset/?token=${token}` });
          }
        }
        return json({ ok: true, emailConfigured });
      }

      if (path === '/api/auth/reset' && req.method === 'POST') {
        if (typeof body.password !== 'string' || body.password.length < 10) return json({ error: 'weak' }, 400);
        if (!await rateLimit(env, `reset:${ip}`, 10, 3600)) return json({ error: 'locked' }, 429);
        if (await leaked(body.password)) return json({ error: 'leaked' }, 400);
        const userId = await useToken(env, body.token, 'reset');
        if (!userId) return json({ error: 'token' }, 400);
        const bannedR = await env.DB.prepare('SELECT lang, banned_at, ban_reason FROM users WHERE id = ?').bind(userId).first();
        if (bannedR && bannedR.banned_at) return json({ error: 'banned', message: banMessage(bannedR.lang, bannedR.ban_reason), banReason: bannedR.ban_reason || null }, 403);
        await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(body.password), userId).run();
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
        const pu = await env.DB.prepare('SELECT name, email, lang FROM users WHERE id = ?').bind(userId).first();
        if (pu) await sendEmail(env, pu.email, pu.lang, 'password-changed', { name: pu.name });
        return json({ ok: true });
      }

      if (path === '/api/auth/signout' && req.method === 'POST') {
        const tok = sessionToken(req);
        if (tok) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(tok)).run();
        return json({ ok: true }, 200, { 'Set-Cookie': logoutCookies() });
      }

      if (path === '/api/auth/change-password' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        if (typeof body.password !== 'string' || body.password.length < 10) return json({ error: 'weak' }, 400);
        if (!await rateLimit(env, `change-password:${u.id}`, 8, 900)) return json({ error: 'locked' }, 429);
        const row = await env.DB.prepare('SELECT password_hash FROM users WHERE id = ?').bind(u.id).first();
        if (!await checkPassword(body.current || '', row.password_hash)) return json({ error: 'invalid' }, 401);
        if (await leaked(body.password)) return json({ error: 'leaked' }, 400);
        await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?').bind(await hashPassword(body.password), u.id).run();
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run();
        await sendEmail(env, u.email, u.lang, 'password-changed', { name: u.name });
        return json({ ok: true }, 200, { 'Set-Cookie': await loginCookies(env, u.id, req, 'signin') });
      }

      if (path === '/api/auth/signout-all' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id).run();
        return json({ ok: true }, 200, { 'Set-Cookie': logoutCookies() });
      }

      const oauthStart = path.match(/^\/api\/auth\/(google|apple|microsoft)$/);
      if (oauthStart && (req.method === 'GET' || req.method === 'HEAD')) {
        const p = oauthStart[1], langQ = url.searchParams.get('lang') === 'ar' ? 'ar' : 'en';
        const nextQ = url.searchParams.get('next') || '';
        if (!oauthReady(env, p) && !(p === 'apple' && env.APPLE_CLIENT_ID && env.APPLE_PRIVATE_KEY))
          return Response.redirect(`https://effectdraft.com${langQ === 'ar' ? '/ar' : ''}/account/signin/?oauth=pending&provider=${p}`, 302);
        const state = randToken();
        const stateVal = b64(enc.encode(JSON.stringify({ n: state, lang: langQ, next: nextQ.startsWith('/') && !nextQ.startsWith('//') ? nextQ : '' })));
        const q = new URLSearchParams({ client_id: OAUTH[p].id(env), redirect_uri: `https://effectdraft.com/api/auth/${p}/callback`,
          response_type: 'code', scope: OAUTH[p].scope, state: stateVal });
        if (p === 'apple') q.set('response_mode', 'form_post');
        if (p === 'google') q.set('prompt', 'select_account');
        return new Response(null, { status: 302, headers: { Location: OAUTH[p].auth + '?' + q,
          'Set-Cookie': `ed_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Domain=.effectdraft.com; Max-Age=600`, 'Cache-Control': 'no-store' } });
      }

      const oauthCb = path.match(/^\/api\/auth\/(google|apple|microsoft)\/callback$/);
      if (oauthCb && (req.method === 'GET' || req.method === 'POST')) {
        const p = oauthCb[1];
        let code = url.searchParams.get('code'), stateRaw = url.searchParams.get('state'), appleUser = null;
        if (req.method === 'POST') {
          const form = await req.formData().catch(() => null);
          if (form) { code = form.get('code'); stateRaw = form.get('state');
            try { appleUser = JSON.parse(form.get('user') || 'null'); } catch {} }
        }
        let st = { lang: 'en', next: '' };
        try { st = JSON.parse(new TextDecoder().decode(unb64(stateRaw || ''))); } catch {}
        const back = err => Response.redirect(`https://account.effectdraft.com${st.lang === 'ar' ? '/ar' : ''}/signin/?oauth=${err}&provider=${p}`, 302);
        const cookieState = (req.headers.get('Cookie') || '').match(/ed_oauth_state=([^;]+)/);
        if (!code || !cookieState || cookieState[1] !== st.n) return back('error');
        const secret = p === 'apple' ? await appleClientSecret(env) : OAUTH[p].secret(env);
        if (!secret) return back('pending');
        const tr = await fetch(OAUTH[p].token, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ code, client_id: OAUTH[p].id(env), client_secret: secret,
            redirect_uri: `https://effectdraft.com/api/auth/${p}/callback`, grant_type: 'authorization_code' }) });
        if (!tr.ok) return back('error');
        const tj = await tr.json();
        if (!tj.id_token) return back('error');
        const claims = jwtPayload(tj.id_token);
        // Token came straight from the provider over TLS, but still pin
        // issuer/audience/expiry so a token minted for another app or
        // provider can never sign anyone in here.
        const ISS = { google: ['https://accounts.google.com', 'accounts.google.com'],
          apple: ['https://appleid.apple.com'],
          microsoft: [] }; // tenant varies; validated by pattern below
        const audOk = Array.isArray(claims.aud) ? claims.aud.includes(OAUTH[p].id(env)) : claims.aud === OAUTH[p].id(env);
        const issOk = p === 'microsoft' ? /^https:\/\/login\.microsoftonline\.com\/[\w-]+\/v2\.0$/.test(claims.iss || '') : ISS[p].includes(claims.iss);
        const expOk = typeof claims.exp === 'number' && claims.exp > Math.floor(Date.now() / 1000);
        // Microsoft lets a tenant put any address in "email"; only its verified-domain claim makes it proof.
        const yes = v => v === true || v === 'true' || v === 1 || v === '1';
        const emailVerifiedOk = p === 'microsoft' ? yes(claims.xms_edov) : yes(claims.email_verified);
        if (!claims.sub || !claims.email || !audOk || !issOk || !expOk || !emailVerifiedOk) return back('error');
        const name = claims.name || (appleUser && appleUser.name ? [appleUser.name.firstName, appleUser.name.lastName].filter(Boolean).join(' ') : '');
        const bannedRow = claims.email ? await env.DB.prepare('SELECT banned_at, ban_reason FROM users WHERE email = ?').bind(String(claims.email).toLowerCase()).first().catch(() => null) : null;
        if (bannedRow && bannedRow.banned_at)
          return Response.redirect(`https://account.effectdraft.com${st.lang === 'ar' ? '/ar' : ''}/signin/?oauth=banned&reason=${encodeURIComponent(bannedRow.ban_reason || '')}`, 302);
        await claimEmail(env, String(claims.email).toLowerCase());
        const ou = await oauthUser(env, p, { sub: claims.sub, email: claims.email, name }, st.lang);
        if (!ou) return back('error');
        const userId = ou.userId;
        const uu = await env.DB.prepare('SELECT name, email, lang FROM users WHERE id = ?').bind(userId).first();
        if (uu) { if (ou.isNew) await welcomeOnce(env, { id: userId, ...uu }); else await alertNewPlace(env, req, { id: userId, ...uu }); }
        const dest = st.next || '/app-home'; // no place asked for: Home, not the account settings
        const destHost = /^\/(admin|activate)(\/|\?|$)/.test(dest) ? 'https://effectdraft.com' : 'https://account.effectdraft.com';
        // Exact sentinel only: Google sign-in that started on the exchange
        // returns to the exchange home (never a caller-supplied URL).
        const APP_DEST = { '/app-pdf': 'pdf', '/app-ai': 'ai', '/app-quick': 'quick', '/app-quick-editor': 'quick', '/app-foto': 'foto', '/app-fonts': 'fonts', '/app-downloads': 'get' };
        const inHome = /^\/app-(?:home-(apps|files|benefits|discover)|(create))$/.exec(dest);
        const destUrl = dest === '/exchange-home'
          ? 'https://exchange.effectdraft.com/' + (st.lang === 'ar' ? 'ar/' : '')
          : dest === '/app-home' ? HOME_URL + (st.lang === 'ar' ? '/ar' : '') + '/home/'
          : inHome ? HOME_URL + (st.lang === 'ar' ? '/ar' : '') + (inHome[2] ? '/create/' : `/home/${inHome[1]}/`)
          : dest === '/app-account' ? 'https://account.effectdraft.com/' + (st.lang === 'ar' ? 'ar/' : '')
          : Object.hasOwn(APP_DEST, dest)
            ? 'https://' + APP_DEST[dest] + '.effectdraft.com/' + (st.lang === 'ar' ? 'ar/' : '') + (dest === '/app-quick-editor' ? 'editor' : '')
            : destHost + dest;
        const oh = new Headers({ Location: destUrl, 'Cache-Control': 'no-store' });
        await recordAuthEvent(env, req, userId, ou.isNew ? 'signup' : 'signin', p);
        oh.append('Set-Cookie', sessionCookie(await createSession(env, userId, req, p)));
        oh.append('Set-Cookie', flagCookie(true));
        oh.append('Set-Cookie', 'ed_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/api/auth; Domain=.effectdraft.com; Max-Age=0');
        return new Response(null, { status: 302, headers: oh });
      }

      if (path === '/api/account/profile' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        const name = typeof body.name === 'string' ? body.name.trim().slice(0, 80) : '';
        if (name.length < 2) return json({ error: 'invalid' }, 400);
        await env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, u.id).run();
        return json({ ok: true });
      }
      if (path === '/api/account/agree' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'signin' }, 401);
        if (!await rateLimit(env, `agree:${u.id}`, 10, 3600)) return json({ error: 'locked' }, 429);
        return signTerms(env, u, body, json);
      }
      if (path === '/api/account/avatar' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'signin' }, 401);
        const img = body.image;
        if (img !== null && (typeof img !== 'string' || img.length > 400000 ||
            !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(img)))
          return json({ error: 'invalid' }, 400);
        await env.DB.prepare('UPDATE users SET avatar = ? WHERE id = ?').bind(img, u.id).run();
        return json({ ok: true, avatar: img });
      }

      if (path === '/api/account/news' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        // the news toggle IS the waitlist for this account: joining from the
        // account sends the branded waitlist email to the account email itself
        const acctEmail = u.email.toLowerCase();
        if (body.news) {
          const unsub = randToken();
          const res = await env.DB.prepare('INSERT OR IGNORE INTO waitlist (email, lang, unsubscribe_hash, created_at) VALUES (?, ?, ?, ?)')
            .bind(acctEmail, u.lang, await sha256(unsub), nowISO()).run();
          if (res.meta.changes) await sendEmail(env, acctEmail, u.lang, 'waitlist', { unsubscribe_link:
            `https://effectdraft.com/api/waitlist/unsubscribe?email=${encodeURIComponent(acctEmail)}&token=${unsub}` }).catch(() => {});
        } else await env.DB.prepare('DELETE FROM waitlist WHERE email = ?').bind(acctEmail).run();
        return json({ ok: true, waitlist: !!body.news, email: acctEmail });
      }
      if (path === '/api/account/export' && req.method === 'GET') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        const dl = await env.DB.prepare('SELECT platform, at FROM downloads_log WHERE user_id = ? ORDER BY at').bind(u.id).all();
        const wl = await env.DB.prepare('SELECT email, lang, created_at FROM waitlist WHERE email = ?').bind(u.email.toLowerCase()).first();
        const ae = await env.DB.prepare('SELECT kind, method, ip, device_type, device, os, browser, country, city, created_at FROM auth_events WHERE user_id = ? ORDER BY created_at').bind(u.id).all().catch(() => ({ results: [] }));
        const cf = await env.DB.prepare('SELECT id, name, size, mime, starred, created_at, updated_at FROM user_files WHERE user_id = ? ORDER BY created_at').bind(u.id).all().catch(() => ({ results: [] }));
        return new Response(JSON.stringify({ user: publicUser(u), downloads: dl.results, signinHistory: ae.results, waitlist: wl || null, agreements: await signaturesOf(env, u.id), shared: await libraryOf(env, u.id),
          cloudFiles: (cf.results || []).map(r => cloudOut(r)) }, null, 2),
          { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="effectdraft-my-data.json"' } });
      }

      if (path === '/api/account/delete' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        if (!await proved(env, await sessionHash(req))) return json({ error: 'prove' }, 403);
        // Cloud files go with the account: objects first, then rows (the
        // user_files table may not exist yet, hence the guarded query).
        const cf = await env.DB.prepare('SELECT r2_key FROM user_files WHERE user_id = ?')
          .bind(u.id).all().catch(() => null);
        if (cf && cf.results.length) {
          const bucket = cloudBucket(env);
          if (bucket) await Promise.all(cf.results
            .map(r => bucket.delete(r.r2_key).catch(() => {})));
        }
        await dropSignatures(env, u.id);
        await dropLibrary(env, u.id); // the fonts and assets this person gave
        const stmts = [
          env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(u.id),
          env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ?').bind(u.id),
          env.DB.prepare('DELETE FROM downloads_log WHERE user_id = ?').bind(u.id),
          env.DB.prepare('DELETE FROM auth_events WHERE user_id = ?').bind(u.id),
        ];
        if (cf) stmts.push(env.DB.prepare('DELETE FROM user_files WHERE user_id = ?').bind(u.id));
        stmts.push(env.DB.prepare('DELETE FROM users WHERE id = ?').bind(u.id));
        await env.DB.batch(stmts);
        return json({ ok: true }, 200, { 'Set-Cookie': logoutCookies() });
      }

      if (path === '/api/waitlist' && req.method === 'POST') {
        // Signed in: the waitlist entry is tied to the account email. Whatever
        // address was typed is ignored, the confirmation goes to the account
        // email itself, and no captcha is needed for an authenticated join.
        // Signed out: the typed email is used, with Turnstile as before.
        const u = await currentUser(req, env);
        if (u && await isOwnerUser(env, u)) return json({ error: 'owner_management_only' }, 409);
        const joinEmail = u ? u.email.toLowerCase() : email;
        if (!u && !await verifyTurnstile(env, body.turnstileToken, ip)) return json({ error: 'captcha' }, 403);
        if (!await rateLimit(env, `waitlist:${ip}`, 10, 3600)) return json({ error: 'locked' }, 429);
        if (!validEmail(joinEmail)) return json({ error: 'invalid' }, 400);
        const unsub = randToken();
        const res = await env.DB.prepare('INSERT OR IGNORE INTO waitlist (email, lang, unsubscribe_hash, created_at) VALUES (?, ?, ?, ?)')
          .bind(joinEmail, lang, await sha256(unsub), nowISO()).run();
        // send on repeat signup too (rate-limited above) so users always get the email;
        // rotate the unsubscribe token so the link in this email works
        if (!res.meta.changes)
          await env.DB.prepare('UPDATE waitlist SET unsubscribe_hash = ? WHERE email = ?').bind(await sha256(unsub), joinEmail).run();
        const sent = await sendEmail(env, joinEmail, lang, 'waitlist', { unsubscribe_link:
          `https://effectdraft.com/api/waitlist/unsubscribe?email=${encodeURIComponent(joinEmail)}&token=${unsub}` });
        return json({ ok: true, already: !res.meta.changes, emailSent: !!sent, email: joinEmail, waitlist: true, signedIn: !!u });
      }

      if (path === '/api/waitlist/unsubscribe' && (req.method === 'GET' || req.method === 'POST')) {
        const e = (url.searchParams.get('email') || '').toLowerCase();
        const row = await env.DB.prepare('SELECT unsubscribe_hash FROM waitlist WHERE email = ?').bind(e).first();
        if (row && row.unsubscribe_hash === await sha256(url.searchParams.get('token') || '')) {
          await env.DB.prepare('DELETE FROM waitlist WHERE email = ?').bind(e).run();
          return new Response('You have been removed from the waitlist. / تمت إزالتك من قائمة الانتظار.',
            { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
        }
        return json({ error: 'token' }, 400);
      }

      // ---- Licensing API (desktop apps) ----
      if (path === '/api/activate' && req.method === 'POST') {
        if (!await rateLimit(env, `activate:${ip}`, 20, 900) || !await rateLimit(env, `signin-acct:${email}`, 40, 900)) return json({ error: 'locked' }, 429);
        if (!validEmail(email) || typeof body.password !== 'string') return json({ error: 'invalid' }, 400);
        const row = await env.DB.prepare('SELECT id,password_hash,verified_at,lang,banned_at,ban_reason FROM users WHERE email=?').bind(email).first();
        const ok = row ? await checkPassword(body.password, row.password_hash) : (await hashPassword(body.password), false);
        if (!ok) return json({ error: 'invalid' }, 401);
        if (row.banned_at) return json({ error: 'banned', message: banMessage(row.lang, row.ban_reason), banReason: row.ban_reason || null }, 403);
        if (!row.verified_at) return json({ error: 'unverified' }, 403);
        // With the second step on, a password alone does not sign an app in: the app opens the browser (device code).
        if (await secondStep(env, SIGNIN, row, false)) return json({ error: 'browser_signin' }, 403);
        await maybeRehash(env, row.id, body.password, row.password_hash);
        const r = await activateDevice(env, await fullUser(env, row.id), body);
        return json(r, r.status || 200);
      }
      if (path === '/api/license/check' && req.method === 'POST') {
        if (!await rateLimit(env, `liccheck:${ip}`, 60, 900)) return json({ error: 'locked' }, 429);
        const deviceHash = await sha256('device:' + String(body.deviceId || ''));
        const dev = body.refreshToken && await env.DB.prepare(
          'SELECT id,user_id,app_id FROM devices WHERE refresh_hash=? AND device_hash=? AND revoked_at IS NULL')
          .bind(await sha256(String(body.refreshToken)), deviceHash).first();
        if (!dev) return json({ error: 'invalid' }, 401);
        const u = await fullUser(env, dev.user_id), sub = await subscriptionFor(env, u);
        if (!sub.programsActive) return json({ error: 'subscription_inactive', subscription: sub }, 403);
        const refresh = randToken(); // rotate on every check
        await env.DB.prepare('UPDATE devices SET refresh_hash=?, last_seen_at=?, app_version=? WHERE id=?')
          .bind(await sha256(refresh), nowISO(), String(body.appVersion || '').slice(0, 40), dev.id).run();
        const lic = await issueLicense(env, u, deviceHash, dev.app_id || 'suite');
        return json({ ok: true, license: lic.token, refreshToken: refresh, claims: lic.claims, subscription: sub });
      }
      if (path === '/api/license/deactivate' && req.method === 'POST') {
        const deviceHash = await sha256('device:' + String(body.deviceId || ''));
        if (body.refreshToken) await env.DB.prepare(
          'UPDATE devices SET revoked_at=?, refresh_hash=NULL WHERE refresh_hash=? AND device_hash=?')
          .bind(nowISO(), await sha256(String(body.refreshToken)), deviceHash).run();
        return json({ ok: true });
      }
      if (path === '/api/license/devices' && req.method === 'GET') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        const list = await env.DB.prepare(
          'SELECT id,name,platform,app_id,app_version,created_at,last_seen_at FROM devices WHERE user_id=? AND revoked_at IS NULL ORDER BY last_seen_at DESC')
          .bind(u.id).all();
        return json({ devices: list.results, limit: DEVICE_LIMIT, subscription: await subscriptionFor(env, u) });
      }
      if (path === '/api/license/devices/revoke' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'invalid' }, 401);
        await env.DB.prepare('UPDATE devices SET revoked_at=?, refresh_hash=NULL WHERE id=? AND user_id=?')
          .bind(nowISO(), String(body.id || ''), u.id).run();
        return json({ ok: true });
      }
      // Browser device-code flow (Google sign-in users, Adobe-style)
      if (path === '/api/device/code' && req.method === 'POST') {
        if (!await rateLimit(env, `devcode:${ip}`, 20, 900)) return json({ error: 'locked' }, 429);
        const deviceId = String(body.deviceId || '');
        if (deviceId.length < 8) return json({ error: 'invalid' }, 400);
        const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
        const raw = [...crypto.getRandomValues(new Uint8Array(8))].map(x => alphabet[x % alphabet.length]).join('');
        const userCode = raw.slice(0, 4) + '-' + raw.slice(4), deviceCode = randToken();
        await env.DB.prepare(`INSERT INTO device_codes (code_hash,device_code_hash,device_hash,name,platform,app_id,app_version,created_at,expires_at)
          VALUES (?,?,?,?,?,?,?,?,?)`).bind(await sha256(userCode), await sha256(deviceCode), await sha256('device:' + deviceId),
          String(body.deviceName || '').slice(0, 80), String(body.platform || '').slice(0, 40),
          APP_ID.test(String(body.appId || '')) ? body.appId : 'suite', String(body.appVersion || '').slice(0, 40),
          nowISO(), new Date(Date.now() + 600e3).toISOString()).run();
        return json({ userCode, deviceCode, verificationUrl: 'https://effectdraft.com/activate?code=' + userCode, expiresIn: 600, interval: 5 });
      }
      if (path === '/api/device/approve' && req.method === 'POST') {
        const u = await currentUser(req, env);
        if (!u) return json({ error: 'signin' }, 401);
        if (!await rateLimit(env, `device-approve:${u.id}`, 12, 900)) return json({ error: 'locked' }, 429);
        const code = String(body.code || '').trim().toUpperCase();
        const r = await env.DB.prepare('UPDATE device_codes SET user_id=? WHERE code_hash=? AND user_id IS NULL AND used_at IS NULL AND expires_at>?')
          .bind(u.id, await sha256(code), nowISO()).run();
        return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 400);
      }
      if (path === '/api/device/token' && req.method === 'POST') {
        const row = body.deviceCode && await env.DB.prepare(
          'SELECT * FROM device_codes WHERE device_code_hash=? AND used_at IS NULL AND expires_at>?')
          .bind(await sha256(String(body.deviceCode)), nowISO()).first();
        if (!row) return json({ error: 'expired' }, 400);
        if (!row.user_id) return json({ error: 'authorization_pending' }, 428);
        await env.DB.prepare('UPDATE device_codes SET used_at=? WHERE code_hash=?').bind(nowISO(), row.code_hash).run();
        const u = await fullUser(env, row.user_id);
        // reuse activateDevice with the already-hashed device: pass a synthetic id via direct path
        const r = await activateDevice(env, u, { deviceId: 'device-code', _deviceHash: row.device_hash, deviceName: row.name,
          platform: row.platform, appId: row.app_id, appVersion: row.app_version });
        return json(r, r.status || 200);
      }

      // What can be downloaded today. releases/latest.json may name the apps Suite can install: { "win": {...}, "apps": ["filmdraft-pro"] }
      if (path === '/api/download/status' && req.method === 'GET') {
        let j = null; try { const mf = env.DOWNLOADS && await env.DOWNLOADS.get('releases/latest.json'); if (mf) j = await mf.json(); } catch { /* nothing published */ }
        const has = async os => { const key = j && j[os] && typeof j[os].key === 'string' ? j[os].key : ''; return !!key && !key.includes('..') && !!await env.DOWNLOADS.head(key); };
        return json({ win: await has('win'), mac: await has('mac'), apps: Array.isArray(j?.apps) ? j.apps.filter(a => typeof a === 'string' && APP_ID.test(a)).slice(0, 40) : [] });
      }
      const dl = path.match(/^\/api\/download\/(mac|win)$/);
      if (dl && (req.method === 'GET' || req.method === 'HEAD')) {
        const u = await currentUser(req, env);
        if (!u) {
          if ((req.headers.get('Accept') || '').includes('application/json') || req.method === 'HEAD') return json({ error: 'signin' }, 401);
          return Response.redirect(`https://account.effectdraft.com/signin/?next=downloads`, 302);
        }
        // A person clicking Download in a browser must never land on raw JSON:
        // send them back to the downloads page, which shows a "coming soon" popup.
        // API/HEAD callers still get the JSON status.
        const wantsHtml = req.method === 'GET' && (req.headers.get('Accept') || '').includes('text/html');
        const arDl = (req.headers.get('Referer') || '').includes('/ar/') || /^ar\b/i.test(req.headers.get('Accept-Language') || '');
        const dlPage = 'https://get.effectdraft.com/' + (arDl ? 'ar/' : '');
        const notYet = () => wantsHtml ? Response.redirect(dlPage + '?soon=1', 302)
          : json({ ok: false, error: 'not_yet', message: 'Downloads open at launch.' }, 503);
        const sub = await subscriptionFor(env, u);
        if (!sub.programsActive) return wantsHtml ? Response.redirect(dlPage + '?need=subscription', 302)
          : json({ ok:false, error:'subscription_inactive', message:'An active subscription is required to download.', subscription: sub }, 403);
        if (!env.DOWNLOADS) return notYet();
        // Latest release manifest in the bucket lets new versions ship without redeploying:
        // releases/latest.json = {"mac":{"key":"releases/1.0/EffectDraftSuite-mac.dmg","filename":"EffectDraftSuite-mac.dmg","version":"1.0","sha256":"..."}, "win":{...}}
        let key = dl[1] === 'mac' ? 'EffectDraftSuite-mac.dmg' : 'EffectDraftSuite-win.exe';
        let filename = key, version = '', sha = '';
        try {
          const mf = await env.DOWNLOADS.get('releases/latest.json');
          if (mf) { const j = await mf.json(); const e = j && j[dl[1]];
            if (e && typeof e.key === 'string' && !e.key.includes('..')) { key = e.key; filename = String(e.filename || key.split('/').pop()).replace(/[^\w.\- ]/g, ''); version = String(e.version || ''); sha = String(e.sha256 || ''); } }
        } catch (e) { /* fall back to default key */ }
        // Asked for from an app's page: the installer's own file name carries the app, and Suite installs it when it opens
        // (docs/download-with-suite.md). The file itself is the same for everybody, so its signature stays whole.
        const wanted = url.searchParams.get('app') || '';
        if (FORUM_APPS.slice(1).includes(wanted)) filename = filename.replace(/(\.[a-z]+)?$/i, m => '--' + wanted + m);
        const head = await env.DOWNLOADS.head(key);
        if (!head) return notYet();
        const headers = new Headers({
          'Content-Type': (head.httpMetadata && head.httpMetadata.contentType) || 'application/octet-stream',
          'Content-Disposition': `attachment; filename="${filename}"`,
          'Cache-Control': 'private, no-store', 'Accept-Ranges': 'bytes',
          'ETag': head.httpEtag || `"${head.etag}"`, 'X-Content-Type-Options': 'nosniff',
        });
        if (version) headers.set('X-EffectDraft-Version', version);
        if (sha) headers.set('X-EffectDraft-SHA256', sha);
        if (req.method === 'HEAD') { headers.set('Content-Length', String(head.size)); return new Response(null, { headers }); }
        // Range support so browsers/download managers can resume large installers.
        const rangeHdr = req.headers.get('Range') || '';
        const rm = rangeHdr.match(/^bytes=(\d*)-(\d*)$/);
        let range, status = 200;
        if (rm && (rm[1] || rm[2])) {
          let start, end;
          if (!rm[1]) { const suffix = Math.min(+rm[2], head.size); start = head.size - suffix; end = head.size - 1; }
          else { start = +rm[1]; end = rm[2] ? Math.min(+rm[2], head.size - 1) : head.size - 1; }
          if (start >= head.size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${head.size}` } });
          range = { offset: start, length: end - start + 1 }; status = 206;
          headers.set('Content-Range', `bytes ${start}-${end}/${head.size}`);
          headers.set('Content-Length', String(range.length));
          if (start === 0) await env.DB.prepare('INSERT INTO downloads_log (user_id, platform, at) VALUES (?, ?, ?)').bind(u.id, dl[1], nowISO()).run();
        } else {
          headers.set('Content-Length', String(head.size));
          await env.DB.prepare('INSERT INTO downloads_log (user_id, platform, at) VALUES (?, ?, ?)').bind(u.id, dl[1], nowISO()).run();
        }
        const obj = await env.DOWNLOADS.get(key, range ? { range } : undefined);
        if (!obj) return notYet();
        return new Response(obj.body, { status, headers });
      }

      // ---- Community: cross-subdomain handoff (account -> community) ----
      if (path === '/api/community/handoff' && req.method === 'GET') {
        const ar = url.searchParams.get('lang') === 'ar';
        const ret = communityReturn(url.searchParams.get('return'));
        const u = await currentUser(req, env);
        if (!u) return Response.redirect('https://account.effectdraft.com' + (ar ? '/ar' : '') +
          '/signin/?next=community&return=' + encodeURIComponent(ret), 302);
        if (!u.verified_at) return Response.redirect('https://account.effectdraft.com' + (ar ? '/ar' : '') +
          '/verify/?email=' + encodeURIComponent(u.email), 302);
        if (!await rateLimit(env, `community-handoff:${u.id}`, 20, 3600)) return json({ error: 'locked' }, 429);
        const token = await makeToken(env, u.id, 'community-handoff', 5 / 60); // 5 minutes, single-use, hashed at rest
        const escH = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
        // Auto-submitting POST form: the token stays out of URLs, history and logs.
        return new Response(`<!doctype html><html lang="${ar ? 'ar' : 'en'}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>EffectDraft Community</title></head><body style="background:${themeLight(req) ? '#fff' : '#09090b'};color:${themeLight(req) ? '#131316' : '#f4f4f5'};font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0"><form method="POST" action="https://community.effectdraft.com/api/community/callback"><input type="hidden" name="token" value="${escH(token)}"><input type="hidden" name="return" value="${escH(ret)}"><p>${ar ? 'جارٍ تسجيل الدخول إلى المجتمع…' : 'Signing you in to the community…'}</p><button type="submit">${ar ? 'متابعة' : 'Continue'}</button></form><script>document.forms[0].submit()</script></body></html>`,
          { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...SEC_HEADERS,
            'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action https://community.effectdraft.com; frame-ancestors 'none'; base-uri 'none'" } });
      }
      if (path === '/api/community/callback' && req.method === 'POST') {
        const origin = req.headers.get('Origin');
        if (origin && new URL(origin).host !== 'account.effectdraft.com') return json({ error: 'invalid' }, 403);
        const form = await req.formData().catch(() => null);
        const token = form ? String(form.get('token') || '') : '';
        const ret = communityReturn(form ? form.get('return') : '/');
        const userId = await useToken(env, token, 'community-handoff'); // consumed even on later failure
        if (!userId) return Response.redirect('https://community.effectdraft.com/?signin=expired', 302);
        const u = await env.DB.prepare('SELECT id, banned_at, verified_at FROM users WHERE id=?').bind(userId).first();
        if (!u || u.banned_at || !u.verified_at) return Response.redirect('https://community.effectdraft.com/?signin=expired', 302);
        const h = new Headers({ Location: 'https://community.effectdraft.com' + ret, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
        for (const c of await loginCookies(env, userId, req, 'signin', 'community-handoff')) h.append('Set-Cookie', c);
        return new Response(null, { status: 302, headers: h });
      }

      // ---- Community forum API ----
      if (path === '/api/forum/me' && req.method === 'GET') {
        const u = await currentUser(req, env);
        if (!u) return json({ user: null });
        const owner = await isOwnerUser(env, u);
        const ban = owner ? null : await forumBan(env, u.id);
        return json({ user: { id: u.id, name: u.name, verified: !!u.verified_at, owner, moderator: owner,
          forumBan: ban ? { reason: ban.reason, expiresAt: ban.expires_at } : null } });
      }
      if (path === '/api/forum/threads' && req.method === 'GET') {
        const me = await currentUser(req, env);
        const owner = me ? await isOwnerUser(env, me) : false;
        const app = url.searchParams.get('app') || '';
        const q = cleanText(url.searchParams.get('q') || '', 80);
        const sort = url.searchParams.get('sort') === 'top' ? 'score DESC, t.last_post_at DESC' : 't.last_post_at DESC';
        const page = Math.max(1, Math.min(100, parseInt(url.searchParams.get('page') || '1', 10) || 1));
        const where = [], binds = [];
        if (!owner) { where.push('(t.hidden_at IS NULL OR t.author_id=?)'); binds.push(me ? me.id : ''); }
        if (FORUM_APPS.includes(app)) { where.push('t.app=?'); binds.push(app); }
        if (q) { where.push('(t.title LIKE ? OR t.body LIKE ?)'); binds.push('%' + q + '%', '%' + q + '%'); }
        const rows = await env.DB.prepare(
          `SELECT t.*, u.name AS author_name,
             (SELECT COALESCE(SUM(value),0) FROM forum_votes v WHERE v.target_type='thread' AND v.target_id=t.id) AS score,
             (SELECT value FROM forum_votes v WHERE v.target_type='thread' AND v.target_id=t.id AND v.user_id=?) AS my_vote,
             (SELECT COUNT(*) FROM forum_posts p WHERE p.thread_id=t.id AND p.hidden_at IS NULL) AS answers
           FROM forum_threads t JOIN users u ON u.id=t.author_id
           ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
           ORDER BY ${sort} LIMIT 30 OFFSET ?`).bind(me ? me.id : '', ...binds, (page - 1) * 30).all();
        return json({ threads: (rows.results || []).map(r => forumThreadOut(r, me && me.id, owner)), page });
      }
      if (path === '/api/forum/thread' && req.method === 'GET') {
        const me = await currentUser(req, env);
        const owner = me ? await isOwnerUser(env, me) : false;
        const id = String(url.searchParams.get('id') || '');
        const t = await env.DB.prepare(
          `SELECT t.*, u.name AS author_name,
             (SELECT COALESCE(SUM(value),0) FROM forum_votes v WHERE v.target_type='thread' AND v.target_id=t.id) AS score,
             (SELECT value FROM forum_votes v WHERE v.target_type='thread' AND v.target_id=t.id AND v.user_id=?) AS my_vote,
             (SELECT COUNT(*) FROM forum_posts p WHERE p.thread_id=t.id AND p.hidden_at IS NULL) AS answers
           FROM forum_threads t JOIN users u ON u.id=t.author_id WHERE t.id=?`).bind(me ? me.id : '', id).first();
        if (!t || (t.hidden_at && !owner && (!me || t.author_id !== me.id))) return json({ error: 'not_found' }, 404);
        const posts = await env.DB.prepare(
          `SELECT p.*, u.name AS author_name,
             (SELECT COALESCE(SUM(value),0) FROM forum_votes v WHERE v.target_type='post' AND v.target_id=p.id) AS score,
             (SELECT value FROM forum_votes v WHERE v.target_type='post' AND v.target_id=p.id AND v.user_id=?) AS my_vote
           FROM forum_posts p JOIN users u ON u.id=p.author_id WHERE p.thread_id=?
           ORDER BY (p.id=?) DESC, score DESC, p.created_at ASC LIMIT 200`)
          .bind(me ? me.id : '', id, t.accepted_post_id || '').all();
        const visible = (posts.results || []).filter(p => !p.hidden_at || owner || (me && p.author_id === me.id));
        return json({ thread: forumThreadOut(t, me && me.id, owner),
          posts: visible.map(p => forumPostOut(p, me && me.id, owner)) });
      }
      if (path === '/api/forum/threads' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        const app = String(body.app || ''), title = cleanText(body.title, 160), text = cleanText(body.body, 8000);
        if (!FORUM_APPS.includes(app) || title.length < 8 || text.length < 10) return json({ error: 'invalid' }, 400);
        if (hasBannedWord(title + ' ' + text)) return json({ error: 'banned_word' }, 400);
        if ((text.match(/https?:\/\//g) || []).length > 3) return json({ error: 'too_many_links' }, 400);
        if (!await rateLimit(env, `forum-thread:${a.u.id}`, 10, 3600)) return json({ error: 'locked' }, 429);
        const id = crypto.randomUUID(), now = nowISO();
        await env.DB.prepare('INSERT INTO forum_threads (id,app,author_id,title,body,lang,created_at,updated_at,last_post_at) VALUES (?,?,?,?,?,?,?,?,?)')
          .bind(id, app, a.u.id, title, text, body.lang === 'ar' ? 'ar' : 'en', now, now, now).run();
        return json({ ok: true, id }, 201);
      }
      if (path === '/api/forum/posts' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        const threadId = String(body.threadId || ''), text = cleanText(body.body, 8000);
        if (text.length < 2) return json({ error: 'invalid' }, 400);
        if (hasBannedWord(text)) return json({ error: 'banned_word' }, 400);
        if ((text.match(/https?:\/\//g) || []).length > 3) return json({ error: 'too_many_links' }, 400);
        const t = await env.DB.prepare('SELECT id, status, hidden_at FROM forum_threads WHERE id=?').bind(threadId).first();
        if (!t || t.hidden_at) return json({ error: 'not_found' }, 404);
        if (t.status === 'closed' && !a.owner) return json({ error: 'closed' }, 403);
        if (!await rateLimit(env, `forum-post:${a.u.id}`, 30, 3600)) return json({ error: 'locked' }, 429);
        const id = crypto.randomUUID(), now = nowISO();
        await env.DB.prepare('INSERT INTO forum_posts (id,thread_id,author_id,body,created_at,updated_at) VALUES (?,?,?,?,?,?)')
          .bind(id, threadId, a.u.id, text, now, now).run();
        await env.DB.prepare('UPDATE forum_threads SET last_post_at=?, updated_at=? WHERE id=?').bind(now, now, threadId).run();
        return json({ ok: true, id }, 201);
      }
      if (path === '/api/forum/vote' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        const type = body.targetType === 'post' ? 'post' : body.targetType === 'thread' ? 'thread' : '';
        const id = String(body.id || ''), value = [1, -1, 0].includes(body.value) ? body.value : null;
        if (!type || !id || value === null) return json({ error: 'invalid' }, 400);
        const target = await env.DB.prepare(type === 'thread'
          ? 'SELECT author_id, hidden_at FROM forum_threads WHERE id=?'
          : 'SELECT author_id, hidden_at FROM forum_posts WHERE id=?').bind(id).first();
        if (!target || target.hidden_at) return json({ error: 'not_found' }, 404);
        if (target.author_id === a.u.id) return json({ error: 'own_content' }, 400);
        if (!await rateLimit(env, `forum-vote:${a.u.id}`, 120, 3600)) return json({ error: 'locked' }, 429);
        if (value === 0) await env.DB.prepare('DELETE FROM forum_votes WHERE user_id=? AND target_type=? AND target_id=?').bind(a.u.id, type, id).run();
        else await env.DB.prepare('INSERT INTO forum_votes (user_id,target_type,target_id,value,created_at) VALUES (?,?,?,?,?) ON CONFLICT(user_id,target_type,target_id) DO UPDATE SET value=excluded.value')
          .bind(a.u.id, type, id, value, nowISO()).run();
        const s = await env.DB.prepare('SELECT COALESCE(SUM(value),0) AS score FROM forum_votes WHERE target_type=? AND target_id=?').bind(type, id).first();
        return json({ ok: true, score: s.score, myVote: value });
      }
      if (path === '/api/forum/accept' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        const postId = String(body.postId || '');
        const p = await env.DB.prepare('SELECT p.thread_id, t.author_id AS thread_author FROM forum_posts p JOIN forum_threads t ON t.id=p.thread_id WHERE p.id=? AND p.hidden_at IS NULL').bind(postId).first();
        if (!p) return json({ error: 'not_found' }, 404);
        if (!a.owner && p.thread_author !== a.u.id) return json({ error: 'forbidden' }, 403);
        await env.DB.prepare("UPDATE forum_threads SET accepted_post_id=?, status='answered', updated_at=? WHERE id=?")
          .bind(postId, nowISO(), p.thread_id).run();
        return json({ ok: true });
      }
      if (path === '/api/forum/report' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        const type = body.targetType === 'post' ? 'post' : body.targetType === 'thread' ? 'thread' : '';
        const id = String(body.id || ''), reason = cleanText(body.reason, 500);
        if (!type || !id || reason.length < 3) return json({ error: 'invalid' }, 400);
        const target = await env.DB.prepare(type === 'thread'
          ? 'SELECT id FROM forum_threads WHERE id=?' : 'SELECT id FROM forum_posts WHERE id=?').bind(id).first();
        if (!target) return json({ error: 'not_found' }, 404);
        if (!await rateLimit(env, `forum-report:${a.u.id}`, 20, 3600)) return json({ error: 'locked' }, 429);
        const dup = await env.DB.prepare("SELECT id FROM forum_reports WHERE reporter_id=? AND target_type=? AND target_id=? AND status='open'")
          .bind(a.u.id, type, id).first();
        if (dup) return json({ ok: true, duplicate: true });
        await env.DB.prepare('INSERT INTO forum_reports (id,reporter_id,target_type,target_id,reason,created_at) VALUES (?,?,?,?,?,?)')
          .bind(crypto.randomUUID(), a.u.id, type, id, reason, nowISO()).run();
        return json({ ok: true }, 201);
      }
      if (path === '/api/forum/reports' && req.method === 'GET') {
        const a = await forumActor(req, env, url); if (a.res) return a.res;
        if (!a.owner) return json({ error: 'forbidden' }, 403);
        const rows = await env.DB.prepare(
          `SELECT r.*, u.name AS reporter_name FROM forum_reports r JOIN users u ON u.id=r.reporter_id
           WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 100`).all();
        return json({ reports: (rows.results || []).map(r => ({ id: r.id, targetType: r.target_type, targetId: r.target_id,
          reason: r.reason, reporter: r.reporter_name, createdAt: r.created_at })) });
      }
      if (path === '/api/forum/moderate' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        if (!a.owner) return json({ error: 'forbidden' }, 403);
        const action = String(body.action || ''), type = body.targetType === 'post' ? 'post' : 'thread';
        const id = String(body.id || ''), now = nowISO();
        const table = type === 'thread' ? 'forum_threads' : 'forum_posts';
        if (action === 'hide' || action === 'unhide') {
          const r = await env.DB.prepare(`UPDATE ${table} SET hidden_at=?, hidden_by=? WHERE id=?`)
            .bind(action === 'hide' ? now : null, action === 'hide' ? a.u.id : null, id).run();
          return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404);
        }
        if (action === 'close' || action === 'reopen') {
          const r = await env.DB.prepare('UPDATE forum_threads SET status=?, updated_at=? WHERE id=?')
            .bind(action === 'close' ? 'closed' : 'open', now, id).run();
          return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404);
        }
        if (action === 'resolve-report') {
          const r = await env.DB.prepare("UPDATE forum_reports SET status='resolved', resolved_by=?, resolved_at=? WHERE id=? AND status='open'")
            .bind(a.u.id, now, id).run();
          return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 404);
        }
        if (action === 'ban' || action === 'unban') {
          const userId = String(body.userId || '');
          const target = await env.DB.prepare('SELECT id, email FROM users WHERE id=?').bind(userId).first();
          if (!target) return json({ error: 'not_found' }, 404);
          if (target.email.toLowerCase() === ADMIN_EMAIL) return json({ error: 'forbidden' }, 403);
          if (action === 'unban') {
            await env.DB.prepare('UPDATE forum_bans SET lifted_by=?, lifted_at=? WHERE user_id=? AND lifted_at IS NULL')
              .bind(a.u.id, now, userId).run();
            return json({ ok: true });
          }
          const reason = cleanText(body.reason, 500);
          if (reason.length < 3) return json({ error: 'invalid' }, 400);
          const days = parseInt(body.days, 10);
          const expires = days > 0 ? new Date(Date.now() + Math.min(days, 3650) * 864e5).toISOString() : null;
          await env.DB.prepare('INSERT INTO forum_bans (id,user_id,banned_by,reason,expires_at,created_at) VALUES (?,?,?,?,?,?)')
            .bind(crypto.randomUUID(), userId, a.u.id, reason, expires, now).run();
          return json({ ok: true, expiresAt: expires }, 201);
        }
        return json({ error: 'invalid' }, 400);
      }

      // ---- Exchange API (add-on store; buying opens later) ----
      if (path === '/api/exchange/listings' && req.method === 'GET') {
        const category = url.searchParams.get('category') || '';
        const app = url.searchParams.get('app') || '';
        const q = cleanText(url.searchParams.get('q') || '', 80);
        const where = ["l.status='approved'"], binds = [];
        if (EXCHANGE_CATEGORIES.includes(category)) { where.push('l.category=?'); binds.push(category); }
        if (app === 'all' || FORUM_APPS.includes(app)) { where.push('(l.app=? OR l.app=?)'); binds.push(app, 'all'); }
        if (q) { where.push('(l.name LIKE ? OR l.tagline LIKE ? OR l.description LIKE ?)'); binds.push('%' + q + '%', '%' + q + '%', '%' + q + '%'); }
        const rows = await env.DB.prepare(
          `SELECT l.*, u.name AS developer_name FROM exchange_listings l JOIN users u ON u.id=l.developer_id
           WHERE ${where.join(' AND ')} ORDER BY l.created_at DESC LIMIT 60`).bind(...binds).all();
        return json({ listings: (rows.results || []).map(r => exchangeOut(r)), buyingOpen: false });
      }
      if (path === '/api/exchange/listing' && req.method === 'GET') {
        const slug = String(url.searchParams.get('slug') || '');
        const me = await currentUser(req, env);
        const owner = me ? await isOwnerUser(env, me) : false;
        const row = await env.DB.prepare(
          `SELECT l.*, u.name AS developer_name FROM exchange_listings l JOIN users u ON u.id=l.developer_id
           WHERE l.slug=?`).bind(slug).first();
        if (!row || (row.status !== 'approved' && !owner && (!me || row.developer_id !== me.id)))
          return json({ error: 'not_found' }, 404);
        return json({ listing: exchangeOut(row, owner), buyingOpen: false });
      }
      if (path === '/api/exchange/submit' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        const name = cleanText(body.name, 80), tagline = cleanText(body.tagline, 160);
        const description = cleanText(body.description, 4000);
        const category = String(body.category || ''), app = String(body.app || '');
        const version = cleanText(body.version, 40);
        let website = cleanText(body.website, 200);
        if (website && !/^https:\/\/[^\s]+\.[^\s]+$/.test(website)) return json({ error: 'invalid_website' }, 400);
        if (name.length < 3 || description.length < 20 || !EXCHANGE_CATEGORIES.includes(category)
          || !(app === 'all' || FORUM_APPS.slice(1).includes(app))) return json({ error: 'invalid' }, 400);
        if (hasBannedWord(name + ' ' + tagline + ' ' + description)) return json({ error: 'banned_word' }, 400);
        if (!await rateLimit(env, `exchange-submit:${a.u.id}`, 5, 86400)) return json({ error: 'locked' }, 429);
        const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'add-on';
        const slug = base + '-' + randToken().slice(0, 6).toLowerCase().replace(/[^a-z0-9]/g, 'x');
        const now = nowISO();
        // Metadata only: no file upload, no price. Status stays pending
        // until the owner reviews it; nothing here can be bought.
        await env.DB.prepare(`INSERT INTO exchange_listings
          (id,slug,developer_id,name,tagline,description,category,app,version,website,created_at,updated_at)
          VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
          .bind(crypto.randomUUID(), slug, a.u.id, name, tagline, description, category, app, version, website, now, now).run();
        return json({ ok: true, slug, status: 'pending' }, 201);
      }
      if (path === '/api/exchange/mine' && req.method === 'GET') {
        const a = await forumActor(req, env, url); if (a.res) return a.res;
        const rows = await env.DB.prepare(
          `SELECT l.*, u.name AS developer_name FROM exchange_listings l JOIN users u ON u.id=l.developer_id
           WHERE l.developer_id=? ORDER BY l.created_at DESC LIMIT 60`).bind(a.u.id).all();
        return json({ listings: (rows.results || []).map(r => exchangeOut(r, true)) });
      }
      if (path === '/api/exchange/pending' && req.method === 'GET') {
        const a = await forumActor(req, env, url); if (a.res) return a.res;
        if (!a.owner) return json({ error: 'forbidden' }, 403);
        const rows = await env.DB.prepare(
          `SELECT l.*, u.name AS developer_name, u.email AS developer_email
           FROM exchange_listings l JOIN users u ON u.id=l.developer_id
           WHERE l.status IN ('pending','approved','hidden') ORDER BY l.created_at DESC LIMIT 100`).all();
        return json({ listings: (rows.results || []).map(r => ({ ...exchangeOut(r, true), developerEmail: r.developer_email })) });
      }
      if (path === '/api/exchange/moderate' && req.method === 'POST') {
        const a = await forumActor(req, env, url, { write: true }); if (a.res) return a.res;
        if (!a.owner) return json({ error: 'forbidden' }, 403);
        const status = { approve: 'approved', reject: 'rejected', hide: 'hidden' }[String(body.action || '')];
        if (!status) return json({ error: 'invalid' }, 400);
        const r = await env.DB.prepare('UPDATE exchange_listings SET status=?, reviewed_by=?, reviewed_at=?, updated_at=? WHERE slug=?')
          .bind(status, a.u.id, nowISO(), nowISO(), String(body.slug || '')).run();
        return json({ ok: !!r.meta.changes, status }, r.meta.changes ? 200 : 404);
      }

      return json({ error: 'not_found' }, 404);
    } catch (err) {
      console.error('api error', path, err && err.message);
      return json({ error: 'server' }, 500);
    }
  },
};
