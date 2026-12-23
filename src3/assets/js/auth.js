// effectdraft.com — the account pages: sign in, create an account, forgot password, verify email, new password.
// Where each form posts is set in AUTH below; the server side (Cloudflare) answers with JSON.
(() => {
'use strict';
const { $, $$, still, AR } = window.ED;
const APPS = window.ED_APPS || [];
const AUTH = {
  google: '/api/auth/google',          // starts "Continue with Google" (OAuth), then comes back signed in
  signin: '/api/auth/signin',      // { email, password }                    -> { ok, next }
  signup: '/api/auth/signup',      // { name, email, password, lang }        -> { ok } and a 6-digit code is emailed
  forgot: '/api/auth/forgot',      // { email }                              -> { ok } and a reset link is emailed
  verify: '/api/auth/verify',      // { email, code }                        -> { ok, next }
  resend: '/api/auth/resend',      // { email }                              -> { ok }
  reset:  '/api/auth/reset',       // { token, password }                    -> { ok }
};
const T = (en, ar) => AR ? ar : en;
const say = (form, text, bad) => { const m = form.querySelector('.msg'); m.textContent = text; m.classList.toggle('bad', !!bad); };
const fieldErr = (inp, text) => { const f = inp.closest('.field'); f.classList.toggle('err', !!text); f.querySelector('.hint-err').textContent = text || ''; };
const post = async (url, data) => {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(data) });
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 404 || r.status === 405) throw Object.assign(new Error('soon'), { soon: true });
  if (!r.ok || j.ok === false) throw Object.assign(new Error(j.error || 'failed'), { msg: j.message });
  return j;
};
const busy = (btn, on) => { btn.disabled = on; btn.classList.toggle('busy', on); };
const isEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

// After sign-in, only two fixed destinations may be requested (never a raw
// URL): the community (via its account handoff) and the exchange home.
const nextDest = () => {
  const q = new URLSearchParams(location.search), n = q.get('next');
  if (n === 'community') {
    const ret = q.get('return') || '/';
    const safe = /^\/(ar\/)?([a-z0-9-]+\/)?(\?id=[A-Za-z0-9-]+)?$/.test(ret) ? ret : '/';
    return 'https://account.effectdraft.com/api/community/handoff?lang=' + (AR ? 'ar' : 'en')
      + '&return=' + encodeURIComponent(safe);
  }
  if (n === 'exchange') return 'https://exchange.effectdraft.com/' + (AR ? 'ar/' : '');
  return window.ED.nextUrl(n || 'home');
};
// already signed in: the sign-in and sign-up pages have nothing to ask, so they go straight on (a session that ended answers 401 and stays)
if (/\/sign(in|up)\/?(index\.html)?$/.test(location.pathname) && !/[?&](oauth|verified|reset)=/.test(location.search) && document.documentElement.dataset.in)
  fetch('/api/me', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).then(j => { if (j?.user) location.replace(j.user.mustSign ? window.ED.nextUrl('home') : nextDest()); }).catch(() => {});

// "Continue with Google" (the OAuth callback only accepts local paths, so
// community goes via its handoff path and exchange via an exact sentinel
// the callback maps to the exchange home; see src/worker.js).
$$('[data-google]').forEach(a => { const d = nextDest(), n = new URLSearchParams(location.search).get('next');
  const gnext = !d || !n ? '' : d.includes('/api/community/handoff')
    ? new URL(d).pathname + new URL(d).search
    : n === 'exchange' ? '/exchange-home' : '/app-' + n;
  a.href = AUTH.google + '?lang=' + (AR ? 'ar' : 'en') + (a.dataset.google === 'signup' ? '&signup=1' : '')
    + (gnext ? '&next=' + encodeURIComponent(gnext) : ''); });

// show / hide the password
$$('.pw-eye').forEach(b => b.addEventListener('click', () => {
  const i = b.parentElement.querySelector('input'), show = i.type === 'password';
  i.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', show); b.setAttribute('aria-label', show ? T('Hide password', 'إخفاء كلمة المرور') : T('Show password', 'إظهار كلمة المرور'));
}));

// password strength: four simple rules, ticked as you type
$$('[data-strength]').forEach(inp => {
  const box = inp.closest('form').querySelector('.pw-rules'), bar = inp.closest('form').querySelector('.pw-bar');
  const rules = { len: v => v.length >= 10, case: v => /[a-z]/.test(v) && /[A-Z]/.test(v), num: v => /\d/.test(v), sym: v => /[^A-Za-z0-9]/.test(v) };
  const upd = () => { const v = inp.value; let n = 0; for (const [k, f] of Object.entries(rules)) { const ok = f(v); n += ok; box.querySelector(`[data-r=${k}]`).classList.toggle('ok', ok); } bar.style.setProperty('--s', n / 4); bar.dataset.n = v ? n : 0; inp.dataset.score = n; };
  inp.addEventListener('input', upd); upd();
});

// the code: one real field (so a phone can fill it from the message) under six drawn boxes that show it
$$('.code').forEach(box => {
  const i = box.querySelector('input'), s = [...box.querySelectorAll('.otp-s')]; let shown = '';
  const draw = () => { const v = i.value, on = document.activeElement === i, at = Math.min(v.length, 5);
    s.forEach((b, n) => { if (b.textContent !== (v[n] || '')) { b.textContent = v[n] || ''; b.classList.remove('in'); if (v[n]) { void b.offsetWidth; b.classList.add('in'); } } b.classList.toggle('now', on && n === at); b.classList.toggle('caret', on && n === at && !v[n]); }); };
  i.addEventListener('input', () => { i.value = i.value.replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/\D/g, '').slice(0, 6); box.classList.remove('bad'); draw(); if (i.value.length === 6 && i.value !== shown) { shown = i.value; box.closest('form').requestSubmit(); } });
  ['focus', 'blur', 'keyup', 'click'].forEach(e => i.addEventListener(e, () => { i.setSelectionRange(i.value.length, i.value.length); draw(); })); draw();
  if (matchMedia('(pointer: fine)').matches) i.focus();
});
// "send the code again", after a 45 second wait
$$('[data-resend]').forEach(b => {
  let left = 45; const lab = b.querySelector('.t');
  const tick = () => { if (left > 0) { b.disabled = true; lab.textContent = ` (${left}s)`; left--; setTimeout(tick, 1000); } else { b.disabled = false; lab.textContent = ''; } };
  tick();
  b.addEventListener('click', async () => {
    const f = b.closest('form'); left = 45; tick();
    try { await post(AUTH.resend, { email: f.dataset.email || sessionStorage.getItem('ed-email') || '' }); say(f, T('We sent a new code.', 'أرسلنا رمزًا جديدًا.')); }
    catch (e) { say(f, e.soon ? T('Accounts open soon.', 'الحسابات تفتح قريبًا.') : T('We could not send the code. Try again.', 'تعذّر إرسال الرمز. حاول مرة أخرى.'), true); }
  });
});
const mailed = new URLSearchParams(location.search).get('email') || sessionStorage.getItem('ed-email'); if (mailed) sessionStorage.setItem('ed-email', mailed); if (mailed) $$('[data-email-out]').forEach(x => x.textContent = mailed);
// Google sign-in bounced back because the account is banned: show the reason.
if (new URLSearchParams(location.search).get('oauth') === 'banned') {
  const reason = new URLSearchParams(location.search).get('reason') || '';
  const f = document.querySelector('form[data-auth="signin"]');
  if (f) say(f, T('Your account is banned from EffectDraft.', 'حسابك محظور من استخدام EffectDraft.')
    + (reason ? T(' Reason: ', ' السبب: ') + reason : '')
    + T(' If you think this is a mistake, contact support@effectdraft.com.', ' لو شايف إن ده غلط، كلّمنا على support@effectdraft.com.'), true);
}

// the forms
$$('form[data-auth]').forEach(f => f.addEventListener('submit', async e => {
  e.preventDefault();
  const kind = f.dataset.auth, btn = f.querySelector('button[type=submit]'), v = n => (f.elements[n]?.value || '').trim();
  let ok = true;
  const need = (n, test, msg) => { const i = f.elements[n]; if (!i) return; const bad = !test(i.value.trim()); fieldErr(i, bad ? msg : ''); if (bad && ok) { i.focus(); ok = false; } };
  need('name', x => x.length > 1, T('Please enter your name.', 'من فضلك اكتب اسمك.'));
  need('email', isEmail, T('Please enter a valid email address.', 'من فضلك أدخل بريدًا إلكترونيًا صحيحًا.'));
  if (kind === 'signin') need('password', x => x.length > 0, T('Please enter your password.', 'من فضلك اكتب كلمة المرور.'));
  if (kind === 'signup' || kind === 'reset') need('password', () => +f.elements.password.dataset.score >= 3 && f.elements.password.value.length >= 10, T('Use at least 10 characters, with three of the four rules below.', 'استخدم 10 أحرف على الأقل، مع ثلاث من القواعد الأربع بالأسفل.'));
  if (kind === 'reset') need('confirm', x => x === f.elements.password.value, T('The two passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
  if (kind === 'signup' && f.elements.terms && !f.elements.terms.checked) { say(f, T('Please accept the terms to continue.', 'من فضلك وافق على الشروط للمتابعة.'), true); ok = false; }
  const code = f.querySelector('.code input')?.value || '';
  if (kind === 'verify' && code.length < 6) { say(f, T('Enter the six digits from the email.', 'اكتب الأرقام الستة من البريد.'), true); ok = false; }
  if (!ok) return;
  say(f, ''); busy(btn, true);
  try {
    const data = kind === 'verify' ? { email: f.dataset.email || mailed || '', code } : kind === 'reset' ? { token: new URLSearchParams(location.search).get('token') || '', password: f.elements.password.value }
      : Object.fromEntries([...new FormData(f)].filter(([k]) => k !== 'terms' && k !== 'confirm'));
    if (kind === 'signup') data.lang = AR ? 'ar' : 'en';
    if (kind === 'signup' || kind === 'forgot') data.turnstileToken = await window.ED.turnstileToken(f);
    if (kind === 'signin') data.remember = !!f.elements.remember?.checked;
    const j = await post(AUTH[kind], data);
    if (j.step === 'passkey') { secondStep(j.options); return; }
    if (kind === 'signup' || kind === 'forgot') sessionStorage.setItem('ed-email', v('email'));
    if (kind === 'forgot') { f.closest('.auth-card').classList.add('sent'); return; }
    if (kind === 'signup') { const n = new URLSearchParams(location.search).get('next');
      location.href = f.dataset.next + (window.ED.nextUrl(n) ? '?next=' + encodeURIComponent(n) : ''); return; }
    if (kind === 'reset') { f.closest('.auth-card').classList.add('sent'); return; }
    location.href = nextDest() || j.next || f.dataset.next || '/';
  } catch (err) {
    if (kind === 'verify') { const c = f.querySelector('.code'); c.classList.remove('bad'); void c.offsetWidth; c.classList.add('bad'); c.querySelector('input').select(); }
    if (err.message === 'unverified') { sessionStorage.setItem('ed-email', v('email')); location.href = location.pathname.replace('signin', 'verify'); return; }
    const known = { leaked: T('This password has appeared in a leak from another site. Choose a different one.', 'كلمة المرور دي ظهرت في تسريب من موقع تاني. اختار واحدة غيرها.'), locked: T('Too many tries. Wait 15 minutes and try again.', 'محاولات كتير. استنى 15 دقيقة وحاول تاني.'),
      exists: T('There is already an account with this email. Sign in instead.', 'فيه حساب بالبريد ده بالفعل. سجّل الدخول.'), email_unavailable: T('We cannot send emails right now, so new accounts wait. Try again later.', 'مش قادرين نبعت إيميلات دلوقتي، فالحسابات الجديدة واقفة. حاول بعد شوية.') }[err.message];
    say(f, known ? known : err.soon ? T('Accounts open soon. Join the waitlist and we will tell you first.', 'الحسابات تفتح قريبًا. انضم لقائمة الانتظار وسنخبرك أولًا.')
      : err.msg || (kind === 'signin' ? T('That email and password do not match.', 'البريد وكلمة المرور غير متطابقين.') : kind === 'verify' ? T('That code is not right, or it has expired.', 'الرمز غير صحيح أو انتهت صلاحيته.') : T('Something went wrong. Please try again.', 'حدث خطأ. حاول مرة أخرى.')), true);
  } finally { busy(btn, false); }
}));
// a passkey: alone, or as the second step after the password
const EDKey = window.EDKey, first = $('.si-first'), second = $('.si-second');
let stepOptions = null;
const enter = () => { location.href = nextDest() || $('form[data-auth=signin]').dataset.next || '/'; };
const secondSay = (t, bad = true) => { const m = second.querySelector('.msg'); m.textContent = t || ''; m.classList.toggle('bad', bad); };
const secondStep = options => { stepOptions = options; first.hidden = true; second.hidden = false; $('.auth-card h1').textContent = T('One more step', 'خطوة أخيرة'); $('.auth-card > .sub').hidden = true; if (EDKey.supported) useStep(); else { second.querySelector('details').open = true; second.querySelector('[data-step]').hidden = true; } };
const useStep = async () => { secondSay(''); try { const r = await EDKey.post('/api/auth/passkey', { response: await EDKey.get(stepOptions) }); if (r.ok) enter(); else if (['expired', 'passkey'].includes(r.error)) secondSay(T('Start again with your password.', 'ابدأ تاني بكلمة المرور.')); else secondSay(r.message || EDKey.why(r)); } catch (e) { secondSay(EDKey.why(e)); } };
if (first && EDKey) {
  const b = $('[data-passkey]'), f = $('form[data-auth=signin]'); b.hidden = !EDKey.supported;
  let quiet = null; // the passkeys the browser offers in the email box by itself; it stops before anything else asks
  const sign = async (opts = {}) => { const o = await EDKey.post('/api/auth/passkey/options'); if (!o.ok) throw o; const r = await EDKey.post('/api/auth/passkey', { response: await EDKey.get(o.options, opts) }); if (!r.ok) throw r; enter(); };
  b.addEventListener('click', async () => { quiet?.abort(); quiet = null; say(f, ''); b.disabled = true; try { await sign(); } catch (e) { const w = e.message && e.error === 'banned' ? e.message : EDKey.why(e); if (w) say(f, w, true); } finally { b.disabled = false; } });
  window.PublicKeyCredential?.isConditionalMediationAvailable?.().then(yes => { if (!yes) return; quiet = new AbortController(); f.elements.email.autocomplete = 'username webauthn'; return sign({ mediation: 'conditional', signal: quiet.signal }); }).catch(() => {});
  f.addEventListener('submit', () => { quiet?.abort(); quiet = null; }, true);
  second.querySelector('[data-step]').addEventListener('click', useStep);
  second.querySelector('[data-restart]').addEventListener('click', () => location.reload());
  second.querySelector('[data-recovery]').addEventListener('submit', async e => { e.preventDefault(); const i = e.target.elements.code; if (!i.value.trim()) { fieldErr(i, T('Write one of your ten codes.', 'اكتب كود من الأكواد العشرة.')); i.focus(); return; } const r = await EDKey.post('/api/auth/recovery', { code: i.value }); if (r.ok) enter(); else fieldErr(i, r.message || EDKey.why(r)); });
}
$$('.field input').forEach(i => i.addEventListener('input', () => i.closest('.field').classList.remove('err')));

// the picture beside the form: the wall of app icons through the EffectDraft mark, sharp at any pixel density
const cv = $('#authCv'); if (!cv || !APPS.length) return;
const c = cv.getContext('2d'), N = APPS.length;
const url = a => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="228" fill="${a.c}"/><rect x="4" y="4" width="1016" height="1016" rx="224" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="8"/><path d="${a.d}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></svg>`);
let W = 0, H = 0, D = 1, drift = 0, done = 0;
const imgs = APPS.map(a => { const im = new Image(); im.onload = () => { im.ok = 1; draw(); }; im.src = url(a); return im; });
const cache = new Map();
const tileAt = (i, px) => { let b = 32; while (b < px && b < 1024) b *= 2; const k = i * 4096 + b; let t = cache.get(k); if (!t && imgs[i].ok) { t = document.createElement('canvas'); t.width = t.height = b; t.getContext('2d').drawImage(imgs[i], 0, 0, b, b); cache.set(k, t); } return t; };
const size = () => { W = cv.clientWidth; H = cv.clientHeight; D = Math.min(devicePixelRatio || 1, 3); cv.width = Math.round(W * D); cv.height = Math.round(H * D); draw(); };
function draw() {
  if (!W) return;
  const M = Math.min(W * .56, Math.max(280, H - 190) * .68), cx = W / 2, cy = Math.max(M / 2 + 24, (H - 132) / 2), x0 = cx - M / 2, y0 = cy - M / 2, s = M / 240, T = M / 9.6, pitch = T * 1.12;
  c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, W, H); c.save();
  c.beginPath(); c.rect(x0, y0, M, M);
  c.moveTo(x0 + 240 * s, y0 + 56 * s); c.lineTo(x0 + 96 * s, y0 + 92 * s); c.lineTo(x0 + 240 * s, y0 + 92 * s); c.closePath();
  c.moveTo(x0 + 240 * s, y0 + 148 * s); c.lineTo(x0 + 96 * s, y0 + 184 * s); c.lineTo(x0 + 240 * s, y0 + 184 * s); c.closePath();
  c.clip('evenodd'); c.fillStyle = '#0b0b0d'; c.fillRect(x0, y0, M, M);
  const dy = (drift % 1) * pitch, dr = Math.floor(drift);
  for (let r = -5; r <= 5; r++) for (let col = -5; col <= 5; col++) {
    const x = cx + (col + .37) * pitch - T / 2, y = cy + (r + .5) * pitch + dy - T / 2, i = (((col * 7 + (r - dr) * 3) % N) + N) % N, t = tileAt(i, T * D);
    if (t) c.drawImage(t, x, y, T, T); else { c.fillStyle = APPS[i].c; c.fillRect(x, y, T, T); }
  }
  c.restore();
}
addEventListener('resize', size); size();
if (!still) { let last = 0, raf = 0; const loop = t => { const dt = Math.min(.05, (t - (last || t)) / 1000); last = t; drift += dt * .1; draw(); raf = document.hidden ? 0 : requestAnimationFrame(loop); }; const run = () => { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } }; run(); document.addEventListener('visibilitychange', run); }
})();
