// The account's "Sign-in and security" page: passkeys, the second step and its codes, where the account is signed in, what happened lately.
(() => {
'use strict';
const root = document.querySelector('[data-security]'), K = window.EDKey; if (!root || !K) return;
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en, $ = s => root.querySelector(s);
const el = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt !== undefined) x.textContent = txt; return x; };
const icon = k => { const s = document.getElementById('sec-ic-' + k); return s ? s.content.firstElementChild.cloneNode(true) : el('i'); };
const day = new Intl.DateTimeFormat(AR ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), rel = new Intl.RelativeTimeFormat(AR ? 'ar-EG' : 'en-GB', { numeric: 'auto' });
const ago = iso => { if (!iso) return ''; const s = (Date.parse(iso) - Date.now()) / 1e3, a = Math.abs(s); return a < 90 ? T('just now', 'دلوقتي') : a < 5400 ? rel.format(Math.round(s / 60), 'minute') : a < 129600 ? rel.format(Math.round(s / 3600), 'hour') : a < 1.8e6 ? rel.format(Math.round(s / 86400), 'day') : day.format(Date.parse(iso)); };
const button = (label, fn, cls = 'btn ghost sm') => { const b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', async () => { b.disabled = true; try { await fn(b); } finally { b.disabled = false; } }); return b; };
const row = (ic, title, note, act, badge) => { const r = el('li', 'sec-row'), t = el('div', 'ax-t'), b = el('b', '', title); if (badge) b.append(' ', el('span', 'ac-pill', badge)); t.append(b, el('span', '', note)); const i = el('span', 'sec-ic'); i.append(icon(ic)); r.append(i, t); if (act) r.append(act); return r; };
const tell = (where, txt, bad) => { const m = $(`[data-msg=${where}]`); m.textContent = txt || ''; m.classList.toggle('bad', !!bad); };
let S = null;

const load = async () => {
  try { const r = await fetch('/api/account/security', { credentials: 'same-origin' }); if (r.status === 401) return; S = r.ok ? await r.json() : null; if (!S) throw r; root.classList.remove('off'); draw(); }
  catch { root.classList.add('off'); tell('keys', T('This part could not load. Refresh the page to try again.', 'الجزء ده ما حملش. حدّث الصفحة وحاول تاني.'), true); }
};
const kindOf = s => /iphone|android|mobile|pixel|sm-/i.test(`${s.device} ${s.os}`) ? 'phone' : 'laptop';
const METHOD = { email: T('password', 'كلمة المرور'), google: 'Google', passkey: T('passkey', 'مفتاح مرور'), recovery: T('recovery code', 'كود استرجاع') };
const DID = { signin: T('Signed in', 'تسجيل دخول'), signup: T('Account created', 'إنشاء الحساب'), verify: T('Email confirmed', 'تأكيد البريد'), passkey_added: T('Passkey added', 'إضافة مفتاح مرور'), passkey_removed: T('Passkey removed', 'حذف مفتاح مرور'), two_step_on: T('Second step turned on', 'تشغيل الخطوة التانية'), two_step_off: T('Second step turned off', 'إيقاف الخطوة التانية') };
const join = (...x) => x.filter(Boolean).join(T(', ', '، '));

function draw() {
  $('[data-sec=keys]').replaceChildren(...S.passkeys.map(p => row('key', p.name, join(T('Added ', 'اتضاف ') + ago(p.createdAt), p.lastUsedAt ? T('used ', 'آخر استخدام ') + ago(p.lastUsedAt) : T('not used yet', 'لسه ما اتستخدمش')),
    button(T('Remove', 'احذف'), b => remove(p, b)), p.synced ? T('Synced', 'متزامن') : '')));
  $('[data-sec-empty]').hidden = !!S.passkeys.length;
  const sw = $('[data-two]'); sw.checked = S.twoStep; sw.disabled = !S.passkeys.length && !S.twoStep;
  $('[data-two-note]').textContent = S.twoStep ? T('A password alone does not open your account. It also needs your passkey.', 'كلمة المرور لوحدها مش بتفتح حسابك. لازم معاها مفتاح المرور.')
    : S.passkeys.length ? T('After your password, we also ask for your passkey.', 'بعد كلمة المرور بنطلب مفتاح المرور كمان.') : T('Add a passkey first, then turn this on.', 'ضيف مفتاح مرور الأول، وبعدين شغّلها.');
  const c = $('[data-codes]'); c.hidden = !S.twoStep; $('[data-codes-note]').textContent = T(`${S.codesLeft} of 10 left. Each one works once.`, `فاضل ${S.codesLeft} من 10. كل كود بيشتغل مرة واحدة.`);
  $('[data-sec=sessions]').replaceChildren(...S.sessions.map(s => row(kindOf(s), join(s.browser, s.device || s.os) || T('Earlier sign-in', 'دخول أقدم'), join(s.place, s.here ? T('active now', 'نشط دلوقتي') : ago(s.lastSeenAt || s.createdAt), s.method && METHOD[s.method]),
    s.here ? null : button(T('Sign out', 'اخرج'), async () => { const r = await K.post('/api/account/security/session', { id: s.id }); if (r.ok || r.status === 404) load(); else tell('sessions', K.why(r), true); }), s.here ? T('This device', 'الجهاز ده') : '')));
  $('[data-others]').hidden = S.sessions.length < 2;
  $('[data-sec=activity]').replaceChildren(...S.activity.map(a => { const li = el('li', 'sec-act'), t = el('time', '', ago(a.at)); t.dateTime = a.at; t.title = new Date(a.at).toLocaleString(AR ? 'ar-EG' : 'en-GB'); li.append(el('b', '', DID[a.kind] || a.kind), el('span', '', join(a.browser, a.device || a.os, a.place)), t); return li; }));
}
async function add() {
  tell('keys', '');
  if (!K.supported) return tell('keys', T('This browser does not support passkeys. Update it, or use another one.', 'المتصفح ده مش بيدعم مفاتيح المرور. حدّثه أو استخدم متصفح تاني.'), true);
  try {
    const o = await K.guarded('/api/account/security/passkey/options'); if (!o) return;
    if (!o.ok) throw o;
    const r = await K.post('/api/account/security/passkey', { response: await K.create(o.options) }); if (!r.ok) throw r;
    tell('keys', T('Passkey added. Next time, sign in with it alone.', 'مفتاح المرور اتضاف. المرة الجاية ادخل بيه لوحده.')); await load();
  } catch (e) { const w = K.why(e); if (w) tell('keys', w, true); }
}
async function drop(p) { const r = await K.guarded('/api/account/security/passkey/remove', { id: p.id }); if (!r) return load(); if (r.ok) { tell('keys', T(`${p.name} was removed.`, `${p.name} اتحذف.`)); load(); } else { tell('keys', K.why(r), true); load(); } }
const remove = (p, b) => window.EDUI.confirm(b, { ask: T('Remove this passkey?', 'تحذف مفتاح المرور ده؟'), yes: T('Remove', 'احذف'), busy: T('Removing', 'بيتحذف'), done: T('Removed', 'اتحذف'), run: () => drop(p) });
function codes(list) {
  const d = el('dialog', 'ac-dlg cd-dlg'); d.setAttribute('aria-labelledby', 'cdT'); const h = el('h3', '', T('Keep these codes somewhere safe', 'احفظ الأكواد دي في مكان آمن')); h.id = 'cdT';
  const ol = el('ol', 'cd-list'); ol.dir = 'ltr'; list.forEach(c => ol.append(el('li', '', c)));
  const r = el('div', 'row'), text = list.join('\n'), cp = button(T('Copy', 'انسخ'), async () => { try { await navigator.clipboard.writeText(text); cp.textContent = T('Copied', 'اتنسخت'); } catch { getSelection().selectAllChildren(ol); } });
  r.append(cp, button(T('Download', 'نزّلها'), () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([`EffectDraft\n\n${text}\n`], { type: 'text/plain' })); a.download = 'effectdraft-recovery-codes.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }), button(T('I saved them', 'حفظتها'), () => d.close(), 'btn sm'));
  d.append(h, el('p', '', T('If you lose the device with your passkey, one of these lets you in. We cannot show them again.', 'لو ضاع منك الجهاز اللي عليه مفتاح المرور، كود منهم بيدخّلك. مش هنقدر نعرضهم تاني.')), ol, r); d.addEventListener('close', () => d.remove()); d.addEventListener('cancel', e => e.preventDefault()); document.body.append(d); d.showModal();
}
$('[data-add-key]').addEventListener('click', add);
$('[data-two]').addEventListener('change', async e => { const on = e.target.checked, r = await K.guarded('/api/account/security/two-step', { on }); if (r?.ok) { S.twoStep = r.twoStep; if (r.codes) codes(r.codes); tell('two', on ? T('The second step is on.', 'الخطوة التانية اشتغلت.') : T('The second step is off.', 'الخطوة التانية اتقفلت.')); load(); } else { e.target.checked = !on; if (r) tell('two', K.why(r), true); } });
$('[data-new-codes]').addEventListener('click', async () => { const r = await K.guarded('/api/account/security/codes'); if (r?.ok) { codes(r.codes); load(); } else if (r) tell('two', K.why(r), true); });
$('[data-others]').addEventListener('click', async () => { const r = await K.post('/api/account/security/others'); if (r.ok) { tell('sessions', T('Signed out everywhere else.', 'خرجت من كل الأجهزة التانية.')); load(); } else tell('sessions', K.why(r), true); });
load();
})();
