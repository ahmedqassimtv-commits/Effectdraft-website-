// effectdraft.com — the account page. It reads GET /api/me and sends each change to its own address under /api/.
(() => {
'use strict';
const { $, $$, AR } = window.ED;
const T = (en, ar) => AR ? ar : en;
const main = $('.acct'); if (!main) return;
// one stable greeting: fill from cache first, then reveal avatar + greeting together in one smooth entrance
let revealedAt = 0;
const reveal = () => { if (revealedAt) return; revealedAt = performance.now();
  requestAnimationFrame(() => requestAnimationFrame(() => main.classList.add('ready'))); };
// never swap the greeting/avatar while the entrance is still running — that reads as a cut
const settle = () => revealedAt ? new Promise(r => setTimeout(r, Math.max(0, 1750 - (performance.now() - revealedAt)))) : Promise.resolve();
const post = (url, data) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(data || {}) });
const soon = () => { reveal(); if ($('.ac-soon')) return; main.querySelector('.ac-grid').insertAdjacentHTML('afterbegin', `<p class="ac-soon" role="status">${T('Your account could not load. Check your connection and refresh the page.', 'حسابك ما حمّلش. اتأكد من الاتصال وحدّث الصفحة.')}</p>`); };
let isOwner = false;
const fill = (u, authoritative = false) => {
  const name = u.name || u.email || '';
  isOwner = !!u.owner;
  // Owner is management-only, not a normal account: no account/downloads page.
  if (isOwner && authoritative) { location.replace('https://effectdraft.com/admin/'); return; }
  if (isOwner) return; // cached owner state is never trusted; wait for /api/me
  // Owner: no trial/subscription/billing UI at all — every feature is open.
  $$('[data-me="sub-expires"],[data-me="sub-remaining"],[data-me="sub-state"]').forEach(el => { const r = el.closest('.ac-row'); if (r) r.hidden = isOwner; });
  $$('[data-billing="portal"]').forEach(b => b.hidden = isOwner);
  $$('a[href*="/plans"]').forEach(a => { if (isOwner) a.hidden = true; });
  const planCard = $('[data-me="plan"]')?.closest('.ac-card');
  if (planCard && isOwner) planCard.querySelector('h2').textContent = T('Owner', 'المالك');
  $$('[data-me]').forEach(el => {
    const k = el.dataset.me;
    if (k === 'initial') el.textContent = (name.trim()[0] || 'E').toUpperCase();
    else if (k === 'name') el.textContent = name ? T('Hello, ', 'أهلًا، ') + name.split(' ')[0] : el.textContent;
    else if (k === 'google') el.textContent = u.google ? T('Connected', 'مربوط') : T('Not connected', 'غير مربوط');
    else if (k === 'sessions') el.textContent = u.sessions > 1 ? T(`${u.sessions} devices`, `${u.sessions} أجهزة`) : T('This device', 'هذا الجهاز');
    else if (k === 'plan') el.textContent = isOwner ? T('Owner — management only', 'المالك — إدارة فقط') : (u.plan || T('On the waitlist', 'في قائمة الانتظار'));
    else if (k === 'sub-expires') el.textContent = u.subscription?.expiresAt ? new Date(u.subscription.expiresAt).toLocaleDateString(document.documentElement.lang==='ar'?'ar-EG':'en-GB') + (u.subscription.autoRenew ? T(' (auto-renews)',' (تجديد تلقائي)') : '') : T('At launch','عند الإطلاق');
    else if (k === 'sub-programs') el.textContent = u.subscription?.programsActive ? T('Active','شغالة') : T('Stopped — an active subscription is required','واقفة — لازم اشتراك نشط');
    else if (k === 'sub-remaining') { const sb = u.subscription;
      el.textContent = sb?.programsActive ? (sb.isTrial ? T(`${sb.daysRemaining} of 7 trial days left`, `باقي ${sb.daysRemaining} يوم من 7 أيام تجربة`) : T(`${sb.daysRemaining} days left`, `باقي ${sb.daysRemaining} يوم`)) : T('No active subscription', 'لا يوجد اشتراك نشط'); }
    else if (k === 'sub-state') { const sb = u.subscription;
      el.textContent = sb?.status === 'cancelled' ? T('Cancelled immediately — remaining days are gone, the trial is gone, and there is no resume. Subscribe paid to reopen downloads.', 'اتلغى فورًا — الأيام المتبقية راحت والتجربة راحت ومفيش استئناف. اشترك مدفوع عشان التنزيلات تفتح تاني.')
        : sb?.isTrial ? T(`Free trial — ${sb.daysRemaining} days left. Your payment method is confirmed with Paddle; the Standard $3 monthly price charges automatically when the trial ends unless you cancel.`, `تجربة مجانية — باقي ${sb.daysRemaining} يوم. وسيلة الدفع مؤكدة عند Paddle؛ وسعر Standard الشهري 3$ هيتخصم تلقائيًا لما التجربة تخلص إلا لو لغيت.`)
        : sb?.inGrace ? T(`Payment failed — grace period, ${sb.daysRemaining} days left. Update payment to keep the apps on.`, `الدفع فشل — فترة سماح، باقي ${sb.daysRemaining} يوم. حدّث الدفع عشان البرامج تفضل شغالة.`)
        : sb?.programsActive ? T('Renews automatically each month. Cancel any time.', 'بيتجدد تلقائيًا كل شهر. ألغِ في أي وقت.')
        : sb?.trialNeedsVerification ? T('Verify your account first to start the 7-day Standard free trial.', 'وثّق حسابك الأول عشان تبدأ تجربة Standard المجانية 7 أيام.')
        : sb?.trialEligible ? T('7-day free trial of Standard available — a Visa/payment method via Paddle is required to confirm it; no charge during the trial.', 'تجربة مجانية 7 أيام لخطة Standard متاحة — لازم Visa/وسيلة دفع عبر Paddle لتأكيدها؛ ومفيش خصم أثناء التجربة.')
        : T('Free trial already used.', 'التجربة المجانية اتستخدمت قبل كده.'); }
    else if (k === 'downloads') { const sb = u.subscription;
      el.textContent = isOwner ? T('Owner account — management only.', 'حساب المالك — إدارة فقط.')
        : u.downloadsOpen ? T('Downloads are open with your account.', 'التنزيلات مفتوحة بحسابك.') : T('Downloads open when the apps are released. Nothing to pay.', 'التنزيل بيفتح مع إصدار البرامج. ومفيش حاجة تدفعها.'); }
    else if (k === 'email') el.textContent = u.email || '';
  });
  $$('[data-me-bar]').forEach(b => { const sb = u.subscription;
    b.style.width = sb?.programsActive ? Math.min(100, Math.round(100 * (sb.daysRemaining || 0) / (sb.periodDays || sb.daysRemaining || 1))) + '%' : '0'; });
  $$('[data-me-img]').forEach(img => { const on = !!u.avatar; img.hidden = !on;
    if (on && img.src !== u.avatar) { img.style.opacity = '0'; img.src = u.avatar; img.decode?.().catch(() => {}).finally(() => requestAnimationFrame(() => img.style.opacity = '')); }
    const sib = img.parentElement.querySelector('[data-me=initial]'); if (sib) sib.hidden = on; });
  $$('[data-dl]').forEach(a => { const open = !!u.downloadsOpen;
    a.classList.toggle('is-disabled', !open); a.setAttribute('aria-disabled', String(!open));
    if (!open) { a.dataset.href = a.dataset.href || a.getAttribute('href'); a.removeAttribute('href'); }
    else if (a.dataset.href) a.setAttribute('href', a.dataset.href); });
  $$('[data-billing-action]').forEach(b => { const sb = u.subscription, a = b.dataset.billingAction;
    b.hidden = isOwner || (a === 'trial' ? !(sb?.trialEligible || sb?.trialNeedsVerification)
      : a === 'subscribe' ? !!sb?.programsActive
      : a === 'cancel' ? !sb?.programsActive
      : true); }); // no resume: cancellation is final; owner never sees billing actions
  $$('[data-owner]').forEach(el => el.hidden = !u.owner);
  const rm = $('[data-acct=avatar-remove]'); if (rm) rm.hidden = !u.avatar;
  $$('[data-me-val]').forEach(i => i.value = u[i.dataset.meVal] || '');
  $$('[data-me-check]').forEach(i => i.checked = !!u[i.dataset.meCheck]);
};
try { const cached = JSON.parse(localStorage.getItem('ed-me') || 'null');
  if (cached && (cached.name || cached.avatar)) { fill(cached); reveal(); } } catch {}
fetch('/api/me', { credentials: 'same-origin' }).then(r => {
  if (r.status === 401) { location.href = main.dataset.signin + '?next=account'; return null; }
  if (!r.ok) { soon(); return null; }
  return r.json();
}).then(async j => { if (j && j.user) {
  if (j.user.mustSign) { location.href = main.dataset.signin.replace('/signin/', '/agreement/') + '?next=account'; return; }
  if (j.user.avatar) { const im = new Image(); im.src = j.user.avatar; await im.decode?.().catch(() => {}); }
  await settle(); fill(j.user, true); reveal();
  try { localStorage.setItem('ed-me', JSON.stringify({ name: j.user.name, email: j.user.email, avatar: j.user.avatar || null, owner: !!j.user.owner, waitlist: !!j.user.waitlist, news: !!j.user.news }));
        if (j.user.waitlist) localStorage.setItem('ed-waitlist', j.user.email);
        if (j.user.name) localStorage.setItem('ed-name', j.user.name); } catch {} } }).catch(() => { soon(); reveal(); });


// Download buttons: check the installer exists first; until launch, show a popup, never raw JSON.
const soonDlg = $('#soonDlg');
const showSoon = needSub => { if (!soonDlg) return;
  const m = $('#soonMsg'), h = $('#soonTitle');
  if (needSub && !isOwner) { if (h) h.textContent = T('Coming soon', 'قريبًا');
    if (m) m.textContent = T('Downloads open when the apps are released. Nothing to pay.', 'التنزيل بيفتح مع إصدار البرامج. ومفيش حاجة تدفعها.'); }
  else if (isOwner) { if (h) h.textContent = T('Coming soon', 'قريبًا');
    if (m) m.textContent = T('Owner account — management only.', 'التنزيل يفتح مع الإطلاق. حساب المالك — إدارة فقط، والمثبّتات في الطريق.'); }
  if (!soonDlg.open) soonDlg.showModal(); };
$('#soonOk')?.addEventListener('click', () => soonDlg?.close());
soonDlg?.addEventListener('click', e => { if (e.target === soonDlg) soonDlg.close(); });
$$('[data-dl]').forEach(a => a.addEventListener('click', async e => {
  const href = a.getAttribute('href'); if (!href) return;
  e.preventDefault();
  try { const r = await fetch(href, { method: 'HEAD', credentials: 'same-origin' });
    if (r.ok) { location.href = href; return; }
    showSoon(r.status === 403);
  } catch { showSoon(false); }
}));
{ const q = new URLSearchParams(location.search);
  if (q.has('soon') || q.has('need')) { showSoon(q.has('need'));
    history.replaceState(null, '', location.pathname); } }

const say = (f, txt, bad) => { const m = f.querySelector('.msg'); if (m) { m.textContent = txt; m.classList.toggle('bad', !!bad); } };
$('form[data-acct=profile]')?.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, name = f.elements.name.value.trim();
  if (name.length < 2) { say(f, T('Please enter your name.', 'من فضلك اكتب اسمك.'), true); return; }
  try { const r = await post('/api/account/profile', { name }); if (!r.ok) throw r; say(f, T('Saved.', 'تم الحفظ.')); fill({ name, email: f.elements.email.value }); }
  catch { say(f, T('Could not save. Please try again.', 'تعذّر الحفظ. حاول مرة أخرى.'), true); }
});
// the news toggle is the waitlist for this account email; keep the sitewide
// "you are on the waitlist" state in sync with it
$('[data-acct=news]')?.addEventListener('change', async e => {
  const on = e.target.checked;
  try { const r = await post('/api/account/news', { news: on }); if (!r.ok) throw r;
    const d = await r.json().catch(() => ({}));
    try { const c = JSON.parse(localStorage.getItem('ed-me') || 'null');
      if (c) { c.waitlist = on; c.news = on; localStorage.setItem('ed-me', JSON.stringify(c)); }
      if (on && (d.email || c?.email)) localStorage.setItem('ed-waitlist', d.email || c.email);
      else if (!on && localStorage.getItem('ed-waitlist') === (d.email || c?.email)) localStorage.removeItem('ed-waitlist');
      window.ED?.applyWaitlistState?.({ email: d.email || c?.email || '', waitlist: on }); } catch {}
  } catch { e.target.checked = !on; }
});
$('[data-acct=signout]')?.addEventListener('click', () => post('/api/auth/signout').finally(() => { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {} location.href = 'https://effectdraft.com/' + (AR ? 'ar/' : ''); }));
$('[data-acct=signout-all]')?.addEventListener('click', () => post('/api/auth/signout-all').finally(() => { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {} location.href = main.dataset.signin; }));
$('[data-acct=export]')?.addEventListener('click', () => { location.href = '/api/account/export'; });
const dlg = $('#delDlg'), ok = $('#delOk');
$('[data-acct=delete]')?.addEventListener('click', () => { dlg.querySelector('input').value = ''; ok.disabled = true; dlg.showModal(); });
dlg?.querySelector('input').addEventListener('input', e => { ok.disabled = e.target.value.trim() !== 'DELETE'; });
dlg?.addEventListener('close', async () => {
  if (dlg.returnValue !== 'ok') return;
  const r = await window.EDKey.guarded('/api/account/delete', { confirm: 'DELETE' });
  if (!r) return; // they chose not to confirm it was them
  if (r && r.ok) { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {} location.href = 'https://effectdraft.com/' + (AR ? 'ar/' : ''); } else soon();
});
const avIn = $('[data-acct=avatar]');
const avMsg = (txt, bad) => { const f = $('form[data-acct=profile]'); if (f) say(f, txt, bad); };
const showAvatar = src => {
  $$('[data-me-img]').forEach(img => { img.hidden = !src;
    if (src) { img.style.opacity = '0'; img.src = src; requestAnimationFrame(() => requestAnimationFrame(() => img.style.opacity = '')); }
    const sib = img.parentElement.querySelector('[data-me=initial]'); if (sib) sib.hidden = !!src; });
  const rm = $('[data-acct=avatar-remove]'); if (rm) rm.hidden = !src;
  const mb = $('.me-btn'); if (mb && src) mb.innerHTML = `<img class="me-img" src="${src}" alt="">`;
  try { const c = JSON.parse(localStorage.getItem('ed-me') || '{}'); c.avatar = src || null; localStorage.setItem('ed-me', JSON.stringify(c)); } catch {}
};
// Your own picture: placed by hand inside the circle, turned and brought closer, then saved as a 256 px square.
avIn?.addEventListener('change', () => {
  const f = avIn.files[0]; avIn.value = ''; if (!f) return;
  const fail = () => avMsg(T('Could not use that picture. Try a JPG or PNG.', 'تعذّر استخدام هذه الصورة. جرّب JPG أو PNG.'), true);
  // FileReader gives a data: URL, which the CSP allows
  const rd = new FileReader(); rd.onerror = fail;
  rd.onload = () => { const img = new Image(); img.onerror = fail; img.onload = () => { if (Math.min(img.width, img.height)) place(img, fail); else fail(); }; img.src = rd.result; };
  rd.readAsDataURL(f);
});
function place(img, fail) {
  const d = document.getElementById('avCrop'), stage = d.querySelector('[data-avc-stage]'), cv = stage.firstElementChild, g = cv.getContext('2d'), zoom = d.querySelector('[data-avc-zoom]'), S = cv.width, HOLE = S * .84, end = new AbortController(), on = { signal: end.signal };
  let turn = 0, x = 0, y = 0, z = 0; const size = () => turn % 2 ? [img.height, img.width] : [img.width, img.height], scale = () => HOLE / Math.min(...size()) * (1 + z / 100 * 3);
  const keep = () => { const [w, h] = size(), k = scale(), mx = Math.max(0, (w * k - HOLE) / 2), my = Math.max(0, (h * k - HOLE) / 2); x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); };
  const put = (c, n, f) => { c.save(); c.translate(n / 2 + x * f, n / 2 + y * f); c.rotate(turn * Math.PI / 2); const k = scale() * f; c.imageSmoothingQuality = 'high'; c.drawImage(img, -img.width * k / 2, -img.height * k / 2, img.width * k, img.height * k); c.restore(); };
  const draw = () => { keep(); g.clearRect(0, 0, S, S); put(g, S, 1); g.fillStyle = '#0b0b0dB8'; g.beginPath(); g.rect(0, 0, S, S); g.arc(S / 2, S / 2, HOLE / 2, 0, 7, true); g.fill(); g.strokeStyle = '#ffffffe6'; g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, HOLE / 2, 0, 7); g.stroke(); zoom.style.setProperty('--at', z + '%'); };
  const to = n => { const k = scale(); z = Math.max(0, Math.min(100, n)); const r = scale() / k; x *= r; y *= r; zoom.value = z; draw(); };
  const hands = new Map(); let wide = 0; // one finger moves it, two bring it closer
  stage.addEventListener('pointerdown', e => { hands.set(e.pointerId, e); stage.setPointerCapture(e.pointerId); wide = 0; }, on);
  stage.addEventListener('pointermove', e => { const p = hands.get(e.pointerId); if (!p) return; const f = S / stage.clientWidth; hands.set(e.pointerId, e); if (hands.size > 1) { const [a, b] = [...hands.values()], w = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (wide) to(z + (w - wide) * .5); wide = w; return; } x += (e.clientX - p.clientX) * f; y += (e.clientY - p.clientY) * f; draw(); }, on);
  ['pointerup', 'pointercancel'].forEach(n => stage.addEventListener(n, e => hands.delete(e.pointerId), on));
  stage.addEventListener('wheel', e => { e.preventDefault(); to(z - Math.sign(e.deltaY) * 4); }, { ...on, passive: false });
  stage.addEventListener('keydown', e => { const m = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (m) { x += m[0]; y += m[1]; draw(); } else if (e.key === '+' || e.key === '=') to(z + 5); else if (e.key === '-') to(z - 5); else return; e.preventDefault(); }, on);
  zoom.addEventListener('input', () => to(+zoom.value), on); d.querySelector('[data-avc-turn]').addEventListener('click', () => { turn = (turn + 1) % 4; [x, y] = [-y, x]; draw(); }, on);
  d.querySelector('[data-avc-no]').addEventListener('click', () => d.close(), on); d.addEventListener('close', () => end.abort(), { once: true });
  const ok = d.querySelector('[data-avc-ok]'); ok.disabled = false;
  ok.addEventListener('click', async () => { ok.disabled = true; const c = document.createElement('canvas'), N = c.width = c.height = 256, q = c.getContext('2d'); q.fillStyle = '#fff'; q.fillRect(0, 0, N, N); put(q, N, N / HOLE); const data = c.toDataURL('image/jpeg', .88);
    try { const r = await post('/api/account/avatar', { image: data }); if (!r.ok) throw r; showAvatar(data); avMsg(T('Picture saved.', 'تم حفظ الصورة.')); window.EDSound?.('done'); } catch { fail(); } d.close(); }, on);
  z = 0; zoom.value = 0; draw(); d.showModal(); stage.focus();
}
$('[data-acct=avatar-remove]')?.addEventListener('click', () =>
  post('/api/account/avatar', { image: null }).then(r => r.ok && location.reload()).catch(() => {}));
// Trial (Paddle Visa checkout) / cancel (site-themed popup, immediate, no return)
const cancelPopup = (msg, done) => {
  const dlg = document.createElement('dialog'); dlg.className = 'ac-dlg'; dlg.setAttribute('aria-labelledby', 'cancelTitle');
  const h = document.createElement('h3'); h.id = 'cancelTitle';
  h.textContent = T('Cancel immediately?', 'تلغي فورًا؟');
  const lines = [
    T('This takes effect right now, not at the end of the period.', 'الإلغاء هيتنفذ دلوقتي فورًا، مش في نهاية الفترة.'),
    T('Your remaining subscription/trial days are gone. Downloads and app activation stop at once and activated devices are signed out.', 'الأيام المتبقية من الاشتراك/التجربة هتروح. التنزيلات وتفعيل البرامج هيقفوا فورًا والأجهزة المفعّلة هتتسجل خروجها.'),
    T('There is no resume and no return — a cancelled trial cannot be used again. To use EffectDraft again, subscribe again from the plans page.', 'مفيش استئناف ومفيش رجوع — التجربة الملغية مش هينفع تستخدمها تاني. ولاستخدام EffectDraft تاني اشترك من جديد من صفحة الخطط.'),
  ].map(t => { const p = document.createElement('p'); p.textContent = t; return p; });
  const row = document.createElement('div'); row.className = 'row';
  const keep = document.createElement('button'); keep.type = 'button'; keep.className = 'btn ghost sm';
  keep.textContent = T('Keep it', 'خلّيه شغال');
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn sm';
  ok.textContent = T('Cancel now — final', 'إلغاء الآن — نهائي');
  row.append(keep, ok); dlg.append(h, ...lines, row); document.body.appendChild(dlg);
  keep.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { dlg.remove(); done(); });
  ok.addEventListener('click', async () => {
    ok.disabled = true; keep.disabled = true;
    try {
      const r = await post('/api/billing/cancel', { confirm: true });
      if (!r.ok) throw r;
      location.reload();
    } catch { dlg.close(); if (msg) msg.textContent = T('Something went wrong. Please try again.', 'حصل خطأ، حاول تاني.'); }
  });
  dlg.showModal();
};
$$('[data-billing-action]').forEach(b => b.addEventListener('click', async () => {
  const a = b.dataset.billingAction, msg = $('[data-billing-msg]');
  if (a === 'trial') { // verified account + explicit confirmation, then Paddle Visa checkout (common.js)
    b.disabled = true;
    await window.ED.startTrial('standard', msg, () => location.reload());
    b.disabled = false; return;
  }
  if (a === 'cancel') { b.disabled = true; cancelPopup(msg, () => { b.disabled = false; }); }
}));
// Profile picture: upload your own, or pick one of the ready-made pictures. A pick is drawn to a 256 px JPEG and saved
// the same way as an upload, so it shows wherever the account picture shows (account, web apps, website header).
(() => {
  const dlg = document.getElementById('avDlg'), grid = dlg && dlg.querySelector('[data-av-grid]'); if (!grid) return;
  const C = ['#74AAFF', '#4F7BFF', '#7C6CFF', '#F2A33A', '#E0453A', '#2DBE7E', '#D65BFF', '#F5D547', '#3CC8D8', '#101114', '#F4F1EA', '#FF7A59'];
  const svg = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">${inner}</svg>`;
  const P = [
    svg(`<rect width="256" height="256" fill="${C[1]}"/><circle cx="128" cy="128" r="74" fill="${C[7]}"/><circle cx="128" cy="128" r="34" fill="${C[1]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[9]}"/><path d="M0 256A256 256 0 0 1 256 0V256Z" fill="${C[3]}"/><circle cx="182" cy="182" r="40" fill="${C[9]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[2]}"/><path d="M64 56h128v32H96v24h80v32H96v24h96v32H64z" fill="#fff"/>`),
    svg(`<rect width="256" height="256" fill="${C[5]}"/><rect x="0" y="0" width="128" height="128" fill="${C[9]}"/><circle cx="192" cy="192" r="64" fill="${C[7]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[4]}"/>${[0, 1, 2, 3, 4].map(i => `<rect x="0" y="${i * 56 + 12}" width="256" height="24" fill="${C[10]}" opacity="${.25 + i * .15}"/>`).join('')}`),
    svg(`<rect width="256" height="256" fill="${C[10]}"/><path d="M128 28l100 200H28z" fill="${C[0]}"/><path d="M128 108l46 92H82z" fill="${C[9]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[6]}"/><circle cx="88" cy="88" r="60" fill="${C[0]}"/><circle cx="168" cy="168" r="60" fill="${C[9]}" opacity=".85"/>`),
    svg(`<rect width="256" height="256" fill="${C[8]}"/><path d="M0 128h256v128H0z" fill="${C[9]}"/><circle cx="128" cy="128" r="56" fill="${C[3]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[9]}"/>${[0, 1, 2, 3].map(i => `<circle cx="128" cy="128" r="${110 - i * 26}" fill="none" stroke="${C[[0, 2, 6, 4][i]]}" stroke-width="12"/>`).join('')}`),
    svg(`<rect width="256" height="256" fill="${C[7]}"/><path d="M0 0h256L0 256z" fill="${C[11]}"/><rect x="96" y="96" width="64" height="64" rx="14" fill="${C[9]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[0]}"/><path d="M40 176c40-80 136-80 176 0" stroke="${C[9]}" stroke-width="28" fill="none" stroke-linecap="round"/><circle cx="128" cy="86" r="26" fill="${C[9]}"/>`),
    svg(`<rect width="256" height="256" fill="${C[11]}"/>${[0, 1, 2].map(r => [0, 1, 2].map(c => `<circle cx="${52 + c * 76}" cy="${52 + r * 76}" r="${(r + c) % 2 ? 14 : 26}" fill="${C[(r + c) % 2 ? 10 : 9]}"/>`).join('')).join('')}`),
  ];
  const url = s => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  grid.innerHTML = P.map((s, i) => `<button type="button" class="av-pick" data-i="${i}" aria-label="${T('Picture', 'صورة')} ${i + 1}"><img src="${url(s)}" alt=""></button>`).join('');
  const open = () => { dlg.showModal(); };
  $('[data-acct=avatar-pick]')?.addEventListener('click', open);
  dlg.querySelector('[data-av-close]').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  avIn?.addEventListener('change', () => dlg.close());
  grid.addEventListener('click', e => {
    const b = e.target.closest('.av-pick'); if (!b) return;
    grid.querySelectorAll('.av-pick').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    const img = new Image();
    img.onload = async () => {
      const c = document.createElement('canvas'); c.width = c.height = 256; c.getContext('2d').drawImage(img, 0, 0, 256, 256);
      const data = c.toDataURL('image/jpeg', 0.9);
      try { const r = await post('/api/account/avatar', { image: data }); if (!r.ok) throw 0;
        showAvatar(data); dlg.close(); avMsg(T('Picture saved.', 'تم حفظ الصورة.'));
      } catch { avMsg(T('Could not save the picture. Try again.', 'الصورة ما اتحفظتش. جرّب تاني.'), true); dlg.close(); }
    };
    img.src = url(P[+b.dataset.i]);
  });
})();
// Preferences: theme, motion and the apps in the bar. Each choice applies and saves at once.
document.querySelectorAll('[data-pref]').forEach(g => {
  const kind = g.dataset.pref, P = window.EDPrefs; if (!P) return;
  const now = () => kind === 'theme' ? P.theme() : kind === 'sound' ? (P.sound() ? 'on' : 'off') : P.less() ? 'less' : 'full', opts = [...g.querySelectorAll('[data-val]')];
  const mark = v => opts.forEach(b => { const on = b.dataset.val === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
  const set = v => { kind === 'theme' ? P.setTheme(v) : kind === 'sound' ? (P.setSound(v === 'on'), v === 'on' && window.EDSound?.('done')) : P.setLess(v === 'less'); mark(v); };
  mark(now()); opts.forEach(b => b.addEventListener('click', () => set(b.dataset.val)));
  g.addEventListener('keydown', e => { if (!/^Arrow/.test(e.key)) return; e.preventDefault(); const i = opts.indexOf(document.activeElement), n = opts[(i + 1) % opts.length]; n.focus(); set(n.dataset.val); });
});
addEventListener('DOMContentLoaded', () => barSwitches()); // appbar.js is deferred
function barSwitches() { if (!window.EDBar) return; const h = window.EDBar.hidden();
  $$('[data-bar-app]').forEach(i => { i.checked = !h.includes(i.dataset.barApp); i.onchange = () => window.EDBar.set(i.dataset.barApp, i.checked); }); }
barSwitches();
$$('[data-clear]').forEach(b => { const keys = b.dataset.clear.split(','), has = () => keys.some(k => { try { return localStorage.getItem(k) != null; } catch { return false; } });
  const sync = () => { b.disabled = !has(); if (b.disabled) b.textContent = T('Nothing saved', 'مفيش حاجة محفوظة'); }; sync();
  b.addEventListener('click', () => { keys.forEach(k => { try { localStorage.removeItem(k); } catch {} }); if (keys.includes('ed-recent-files')) try { indexedDB.deleteDatabase('ed-files'); } catch {} sync(); }); });
const store = $('[data-ax-store]');
if (store) fetch('/api/cloud/files', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).then(j => { if (!j) return;
  const z = j.usage || j, used = z.usedBytes ?? z.used ?? 0, all = z.quotaBytes ?? z.quota ?? 524288000, mb = n => n < 1048576 ? Math.ceil(n / 1024) + T(' KB', ' كيلوبايت') : Math.round(n / 1048576) + T(' MB', ' ميجابايت');
  store.querySelector('i').style.width = Math.min(100, 100 * used / all) + '%'; store.querySelector('[data-ax-used]').textContent = T(`${mb(used)} of ${mb(all)} used`, `مستخدم ${mb(used)} من ${mb(all)}`); }).catch(() => {});
})();

