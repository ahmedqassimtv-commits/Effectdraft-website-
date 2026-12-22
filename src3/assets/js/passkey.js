// Passkeys in the browser, and "confirm it is you" before something that matters. Used by the sign-in page and the account pages.
(() => {
'use strict';
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const bytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const text = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const ids = l => (l || []).map(x => ({ ...x, id: bytes(x.id) }));
const plain = c => {
  const r = c.response, out = { id: c.id, rawId: text(c.rawId), type: c.type, clientExtensionResults: c.getClientExtensionResults(), authenticatorAttachment: c.authenticatorAttachment || undefined, response: { clientDataJSON: text(r.clientDataJSON) } };
  for (const k of ['attestationObject', 'authenticatorData', 'signature', 'userHandle']) if (r[k]) out.response[k] = text(r[k]);
  if (r.getTransports) out.response.transports = r.getTransports();
  return out;
};
const supported = !!window.PublicKeyCredential;
const get = async (o, extra = {}) => plain(await navigator.credentials.get({ ...extra, publicKey: { ...o, challenge: bytes(o.challenge), allowCredentials: ids(o.allowCredentials) } }));
const create = async o => plain(await navigator.credentials.create({ publicKey: { ...o, challenge: bytes(o.challenge), user: { ...o.user, id: bytes(o.user.id) }, excludeCredentials: ids(o.excludeCredentials) } }));
/** Every answer has `ok`, `status` and what the server said. A lost connection is an answer too. */
const post = async (url, data) => {
  try { const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(data || {}) }); return { ...await r.json().catch(() => ({})), ok: r.ok, status: r.status }; }
  catch { return { ok: false, status: 0, error: 'offline' }; }
};
// what went wrong, in words someone can act on. Null: they closed the browser's own window, which needs no message.
const why = e => {
  if (e?.name === 'NotAllowedError' || e?.name === 'AbortError') return null;
  if (e?.name === 'InvalidStateError') return T('This device already has a passkey for your account.', 'الجهاز ده عليه مفتاح مرور لحسابك بالفعل.');
  return ({ offline: T('You are offline. Check your connection and try again.', 'مفيش اتصال بالإنترنت. اتأكد من الاتصال وحاول تاني.'), locked: T('Too many tries. Wait 15 minutes and try again.', 'محاولات كتير. استنى 15 دقيقة وحاول تاني.'),
    expired: T('That took too long. Try again.', 'الوقت خلص. حاول تاني.'), passkey: T('We do not know that passkey. Use another way to sign in.', 'مفتاح المرور ده مش معروف عندنا. ادخل بطريقة تانية.'), invalid: T('That password is not right.', 'كلمة المرور مش صحيحة.'),
    code: T('That code is not right, or it was used before.', 'الكود مش صحيح أو اتستخدم قبل كده.'), last_passkey: T('This is your only passkey. Turn the second step off first, or add another one.', 'ده مفتاح المرور الوحيد. اقفل الخطوة التانية الأول، أو ضيف واحد تاني.'),
    too_many: T('Ten passkeys is the most an account can have.', 'أقصى حاجة 10 مفاتيح للحساب.'), unverified: T('Confirm your email first.', 'أكّد بريدك الأول.'), not_ready: T('This opens in a moment. Try again soon.', 'الميزة دي بتتجهز. حاول بعد شوية.') })[e?.error] || T('Something went wrong. Try again.', 'حصلت مشكلة. حاول تاني.');
};

/** Asks for a passkey or the password. True once the server is sure it is them. */
const ask = async () => {
  const d = document.createElement('dialog'); d.className = 'ac-dlg pv-dlg'; d.setAttribute('aria-labelledby', 'pvT');
  const o = supported ? await post('/api/account/security/prove/options') : {};
  d.innerHTML = `<form method="dialog" novalidate><h3 id="pvT">${T('Confirm it is you', 'أكّد إنك انت')}</h3><p>${T('This protects your account if someone else is at your computer.', 'ده بيحمي حسابك لو حد تاني قاعد على جهازك.')}</p>
${o.options ? `<button type="button" class="btn wide" data-key>${T('Use a passkey', 'استخدم مفتاح المرور')}</button><div class="or"><span>${T('or', 'أو')}</span></div>` : ''}
<div class="field"><label for="pvP">${T('Password', 'كلمة المرور')}</label><div class="inp"><input id="pvP" type="password" dir="ltr" autocomplete="current-password"></div></div>
<p class="msg" role="status" aria-live="polite"></p><p class="pv-g"><a href="/api/auth/google?lang=${AR ? 'ar' : 'en'}&next=${encodeURIComponent(location.pathname)}">${T('I sign in with Google', 'أنا بدخل بجوجل')}</a></p>
<div class="row"><button type="button" class="btn ghost sm" data-no>${T('Cancel', 'إلغاء')}</button><button class="btn sm" data-ok>${T('Confirm', 'تأكيد')}</button></div></form>`;
  document.body.append(d); d.showModal();
  const msg = d.querySelector('.msg'), inp = d.querySelector('input'); if (o.options) d.querySelector('[data-key]').focus();
  return new Promise(done => {
    let sure = false; const tell = t => { if (t) { msg.textContent = t; msg.classList.add('bad'); } };
    const send = async data => { const r = await post('/api/account/security/prove', data); if (r.ok) { sure = true; d.close(); } else tell(r.error === 'passkey_only' ? T('The second step is on, so use your passkey here.', 'الخطوة التانية شغالة، فاستخدم مفتاح المرور هنا.') : why(r)); };
    d.querySelector('[data-key]')?.addEventListener('click', async () => { try { const f = await post('/api/account/security/prove/options'); await send({ response: await get(f.options) }); } catch (e) { tell(why(e)); } });
    d.querySelector('form').addEventListener('submit', e => { e.preventDefault(); if (inp.value) send({ password: inp.value }); else { tell(T('Write your password.', 'اكتب كلمة المرور.')); inp.focus(); } });
    d.querySelector('[data-no]').addEventListener('click', () => d.close());
    d.addEventListener('close', () => { d.remove(); done(sure); });
  });
};
/** A request that may need them to confirm first: asks, then sends it again. Null: they changed their mind. */
const guarded = async (url, data) => { let r = await post(url, data); if (r.error === 'prove') { if (!await ask()) return null; r = await post(url, data); } return r; };
window.EDKey = { supported, get, create, post, guarded, why };
})();
