// effectdraft.com — what every page shares: the nav, filters, galleries, counters and the waitlist.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const AR = document.documentElement.lang === 'ar';
const CONFIG = { waitlistEndpoint: '/api/waitlist' }; // set to your form endpoint on effectdraft.com
window.ED = { $, $$, still, AR };
// Where to go after signing in or signing the agreement. "next" is a short name from this list, never an address,
// so a link can not send anybody to another site. The server (src/gate.js) uses the same names.
window.ED.nextUrl = n => {
  const at = (host, path = '') => 'https://' + host + 'effectdraft.com/' + (AR ? 'ar/' : '') + path;
  const to = { home: ['', 'home/'], 'home-apps': ['', 'home/apps/'], 'home-files': ['', 'home/files/'], 'home-benefits': ['', 'home/benefits/'], 'home-discover': ['', 'home/discover/'],
    create: ['', 'create/'], account: ['account.'], fonts: ['fonts.'], downloads: ['get.'],
    pdf: ['pdf.'], ai: ['ai.'], quick: ['quick.'], 'quick-editor': ['quick.', 'editor'], foto: ['foto.'], assets: ['', 'assetdraft/'] };
  return Object.hasOwn(to, n || '') ? at(...to[n]) : '';
};

// selection colours: never the browser's plain blue, and never one colour
// for the whole site — every heading, paragraph, link and field takes the
// next app colour in turn, so a selection crossing elements changes colour
// as it goes. The fonts page is left alone: each family already selects in
// its own colour there. New content (account, menus) is painted as it lands.
const SEL = [['#F0A34A', '#0b0b0d'], ['#D65BFF', '#fff'], ['#39C9D6', '#0b0b0d'], ['#2FB983', '#0b0b0d'], ['#F3743F', '#0b0b0d'], ['#E86DB1', '#0b0b0d'], ['#978DA7', '#0b0b0d'], ['#9EEB50', '#0b0b0d'], ['#D2BC8E', '#0b0b0d'], ['#C98B6B', '#0b0b0d'], ['#A5A34C', '#0b0b0d'], ['#FAB7F3', '#0b0b0d'], ['#F2CF24', '#0b0b0d'], ['#62E8C0', '#0b0b0d'], ['#F8D5CF', '#0b0b0d'], ['#FF5A4E', '#fff'], ['#E4F25A', '#0b0b0d']];
const SELQ = 'h1,h2,h3,h4,p,li,td,th,label,button,a,summary,figcaption,blockquote,dt,dd,input,textarea,select';
let selAt = [...location.pathname].reduce((n, c) => n + c.charCodeAt(0), 0) % SEL.length;
const paintSel = root => {
  const els = root.matches?.(SELQ) ? [root, ...root.querySelectorAll(SELQ)] : [...(root.querySelectorAll?.(SELQ) || [])];
  for (const el of els) {
    if (el.closest('.fx-main') || el.style.getPropertyValue('--sel')) continue;
    const [bg, ink] = SEL[selAt++ % SEL.length];
    el.style.setProperty('--sel', bg); el.style.setProperty('--sel-ink', ink);
  }
};
paintSel(document);
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) paintSel(n); })
  .observe(document.body, { childList: true, subtree: true });

// nav: turns solid and a little slimmer once you scroll, shows how far down the page you are,
// a soft pill follows the pointer across the links, and the mobile menu opens with its links one after another
const nav = $('#nav'), menuBtn = $('#menuBtn'), menu = $('#menu'), pill = menu?.querySelector('.pill');
if (nav) {
  const fixed = nav.hasAttribute('data-fixed'); let solid = null, compact = null, queued = false;
  const frame = () => {
    queued = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    const s = fixed || y > 40, c = y > 140;
    if (s !== solid) { nav.classList.toggle('solid', s); solid = s; }
    if (c !== compact) { nav.classList.toggle('compact', c); compact = c; }
    nav.style.setProperty('--sp', max > 0 ? Math.min(1, y / max).toFixed(4) : 0);
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(frame); } }, { passive: true }); frame();
}
if (pill) {
  const place = a => { const r = a.getBoundingClientRect(), m = menu.getBoundingClientRect(); menu.style.setProperty('--px', (r.left - m.left) + 'px'); menu.style.setProperty('--pw', r.width + 'px'); };
  menu.querySelectorAll('li:not(.pill):not(.m-only) > :is(a,button)').forEach(a => {
    a.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; if (!menu.classList.contains('hovering')) { pill.style.transition = 'none'; place(a); void pill.offsetWidth; pill.style.transition = ''; } place(a); menu.classList.add('hovering'); });
    a.addEventListener('focus', () => { place(a); menu.classList.add('hovering'); });
    a.addEventListener('blur', () => menu.classList.remove('hovering'));
  });
  menu.addEventListener('pointerleave', () => menu.classList.remove('hovering'));
}
// the two menus of the header (Apps, Help): a press opens and closes, a mouse that rests on the name opens it too,
// arrows and Escape work, and only one is open at a time
const tops = [...document.querySelectorAll('#nav [data-nv]')];
if (tops.length) {
  let wait = 0; const pop = b => document.getElementById('nv-' + b.dataset.nv), shut = now => tops.forEach(b => { b.setAttribute('aria-expanded', 'false'); const p = pop(b); if (now === true) { p.classList.remove('ed-out'); p.hidden = true; } else window.EDAnimHide(p, true); });
  const show = b => { clearTimeout(wait); if (b.getAttribute('aria-expanded') === 'true') return; const last = tops.find(x => x.getAttribute('aria-expanded') === 'true'), was = last && pop(last).getBoundingClientRect(); shut(true); const p = pop(b); p.classList.toggle('swap', !!last); window.EDAnimHide(p, false); b.setAttribute('aria-expanded', 'true');
    const r = b.getBoundingClientRect(), n = nav.getBoundingClientRect(), w = p.offsetWidth, x = document.dir === 'rtl' ? r.right - w + 14 : r.left - 14; p.style.left = Math.max(16, Math.min(n.width - w - 16, x)) + 'px';
    if (was && !matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.hasAttribute('data-less-motion')) { const t = p.getBoundingClientRect(); // from one menu to the other the panel does not close: it takes the place and the size of the next
      p.animate([{ clipPath: `inset(-20px ${t.right - was.right}px ${t.bottom - was.bottom}px ${was.left - t.left}px round 24px)` }, { clipPath: 'inset(-20px -70px -90px round 24px)' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); } };
  tops.forEach(b => { const p = pop(b); let by = 0;
    b.addEventListener('click', () => { if (b.getAttribute('aria-expanded') === 'true' && performance.now() - by > 400) shut(); else show(b); });
    b.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; clearTimeout(wait); wait = setTimeout(() => { by = performance.now(); show(b); }, tops.some(x => x.getAttribute('aria-expanded') === 'true') ? 60 : 130); });
    for (const x of [b, p]) x.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(wait); wait = setTimeout(shut, 260); });
    p.addEventListener('pointerenter', () => clearTimeout(wait));
    const go = d => { const a = [...p.querySelectorAll('a')], i = a.indexOf(document.activeElement); a[(i + d + a.length) % a.length].focus(); };
    b.addEventListener('keydown', e => { if (e.key === 'ArrowDown') { e.preventDefault(); show(b); p.querySelector('a').focus(); } });
    p.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); go(e.key === 'ArrowDown' ? 1 : -1); } });
  });
  nav.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const b = tops.find(x => x.getAttribute('aria-expanded') === 'true'); if (b) { shut(true); b.focus(); } });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.nv-p,[data-nv]')) shut(); }); nav.addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('.nv-p,[data-nv]')) shut(); });
}
let menuCloseTimer;
const toggleMenu = on => {
  clearTimeout(menuCloseTimer);
  if (on) nav.classList.remove('closing');
  else if (nav.classList.contains('open') && !still) { // let the close play out, then drop the class
    nav.classList.add('closing');
    // the page stays locked while the panel is still leaving, so it cannot
    // scroll or jump behind the closing menu; unlocked when the motion ends
    menuCloseTimer = setTimeout(() => { nav.classList.remove('closing'); if (!nav.classList.contains('open')) document.documentElement.style.overflow = ''; }, 1480);
  }
  nav.classList.toggle('open', on); menuBtn.setAttribute('aria-expanded', on);
  if (on || still || !nav.classList.contains('closing')) document.documentElement.style.overflow = on ? 'hidden' : '';
};
// coming back (bfcache) must never restore a half-open menu with the page locked
addEventListener('pageshow', e => { if (!e.persisted || !nav) return;
  clearTimeout(menuCloseTimer); nav.classList.remove('open', 'closing');
  menuBtn?.setAttribute('aria-expanded', 'false'); document.documentElement.style.overflow = '';
  $$('#menu a.tap').forEach(a => a.classList.remove('tap')); });
// the menu answers on press, not on release: pointerdown toggles at once
// (icon, panel and aria-expanded move in the same frame as the touch), and
// the click that follows a press is ignored so it never toggles twice.
// Keyboard and assistive activation arrive as a plain click and still work.
let menuPressedAt = -1e9;
menuBtn?.addEventListener('pointerdown', e => {
  if (e.button > 0) return; // primary button / touch / pen only
  menuPressedAt = performance.now(); e.preventDefault();
  toggleMenu(!nav.classList.contains('open'));
});
menuBtn?.addEventListener('click', () => {
  if (performance.now() - menuPressedAt < 700) return;
  toggleMenu(!nav.classList.contains('open'));
});
const tapGo = !still && matchMedia('(hover: none)').matches;
$$('#menu a').forEach(a => a.addEventListener('click', () => !tapGo && nav.classList.contains('open') && toggleMenu(false)));
// on a touch screen there is no hover, so a tapped link plays its roll first and then goes on
if (tapGo) document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]'); if (!a || a.classList.contains('tap')) return;
  if (!a.querySelector('.roll')) { if (menu?.contains(a) && nav.classList.contains('open')) toggleMenu(false); return; }
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank' || a.hasAttribute('download')) return;
  e.preventDefault(); a.classList.add('tap');
  setTimeout(() => {
    const u = new URL(a.href, location.href);
    if (u.pathname === location.pathname && u.hash) { // same page: close smoothly, then glide to the anchor
      if (nav?.classList.contains('open')) toggleMenu(false);
      document.documentElement.style.overflow = '';
      const el = document.getElementById(u.hash.slice(1));
      history.replaceState(null, '', u.hash);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => a.classList.remove('tap'), 300);
      return;
    }
    location.href = a.href; setTimeout(() => { a.classList.remove('tap'); if (nav?.classList.contains('open')) toggleMenu(false); }, 300);
  }, 460);
});
// the nav logo parts along its slanted cut on press, phones included:
// touch has no hover, so a tap plays the split first, then navigates
if (matchMedia('(hover: none)').matches && !still) document.addEventListener('click', e => {
  const a = e.target.closest?.('.logo.split'); if (!a || a.classList.contains('tap')) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  e.preventDefault(); a.classList.add('tap');
  setTimeout(() => { location.href = a.href; setTimeout(() => a.classList.remove('tap'), 300); }, 460);
});
addEventListener('keydown', e => { if (e.key === 'Escape' && nav?.classList.contains('open')) { toggleMenu(false); menuBtn.focus(); } });
matchMedia('(min-width: 901px)').addEventListener?.('change', e => { if (e.matches && nav?.classList.contains('open')) toggleMenu(false); });

// app filters
const filters = $('#filters'), grid = $('#appGrid');
filters?.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  filters.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
  grid.querySelectorAll('.app').forEach(a => a.hidden = b.dataset.cat !== 'All' && a.dataset.cat !== b.dataset.cat);
});

// galleries: buttons and arrow keys, the right way round in Arabic
$$('.gallery').forEach(g => {
  const step = d => g.scrollBy({ left: d * g.clientWidth * .86 * (AR ? -1 : 1), behavior: still ? 'auto' : 'smooth' });
  g.parentElement.querySelectorAll('[data-g]').forEach(b => b.addEventListener('click', () => step(+b.dataset.g)));
  g.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(AR ? -1 : 1); if (e.key === 'ArrowLeft') step(AR ? 1 : -1); });
  // where you are: the picture in front is whole, the others stand back, and the arrows stop at the ends
  const figs = [...g.children], dots = [...g.parentElement.querySelectorAll('[data-gi]')], [bk, fw] = g.parentElement.querySelectorAll('[data-g]'); if (figs.length < 2) return; let raf = 0;
  const see = () => { raf = 0; const x = Math.abs(g.scrollLeft), max = g.scrollWidth - g.clientWidth, w = figs[1].offsetLeft - figs[0].offsetLeft, i = x > max - 4 ? figs.length - 1 : Math.round(x / Math.abs(w || 1));
    figs.forEach((f, n) => f.classList.toggle('back', n !== i)); dots.forEach((d, n) => d.setAttribute('aria-current', String(n === i))); if (bk) bk.disabled = x < 4; if (fw) fw.disabled = x > max - 4; };
  g.addEventListener('scroll', () => { raf ||= requestAnimationFrame(see); }, { passive: true }); new ResizeObserver(see).observe(g);
  dots.forEach((d, n) => d.addEventListener('click', () => g.scrollTo({ left: figs[n].offsetLeft - figs[0].offsetLeft, behavior: still ? 'auto' : 'smooth' })));
  // a mouse can throw it, like a finger
  g.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; let last = e.clientX, v = 0, far = 0; g.classList.add('drag'); g.setPointerCapture(e.pointerId);
    const mv = ev => { const d = ev.clientX - last; last = ev.clientX; v = v * .6 + d * .4; far += Math.abs(d); g.scrollLeft -= d; };
    g.addEventListener('pointermove', mv); g.addEventListener('lostpointercapture', () => { g.removeEventListener('pointermove', mv); const w = figs[1].offsetLeft - figs[0].offsetLeft, i = Math.max(0, Math.min(figs.length - 1, Math.round((g.scrollLeft - v * 14) / w))); if (far > 4) g.scrollTo({ left: i * w, behavior: still ? 'auto' : 'smooth' }); setTimeout(() => g.classList.remove('drag'), 420); }, { once: true }); });
});

// count up figures as they come into view
const cnt = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; cnt.unobserve(e.target);
  const to = +e.target.dataset.count; if (still || to < 3) return;
  const t0 = performance.now();
  const step = t => { const n = Math.round(to * Math.max(0, Math.min(1, (t - t0) / 1200)) ** .6); e.target.textContent = n; if (n < to) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: .6 });
$$('[data-count]').forEach(el => cnt.observe(el));


// Turnstile (managed): loaded only on forms that need it
const TS_KEY='0x4AAAAAAG0iZz5RVyccHuoj'; let tsLoad=null;
const turnstileToken=form=>new Promise((resolve,reject)=>{
  if(!tsLoad) tsLoad=new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';sc.async=true;sc.onload=res;sc.onerror=rej;document.head.append(sc);});
  tsLoad.then(()=>{ let box=form.querySelector('.ed-ts'); if(!box){box=document.createElement('div');box.className='ed-ts';const go=form.querySelector('[type=submit],button:not([type=button])');if(go)go.before(box);else form.append(box);}
    if(box.dataset.id) turnstile.reset(box.dataset.id);
    box.dataset.id=turnstile.render(box,{sitekey:TS_KEY,theme:document.documentElement.dataset.theme==='light'?'light':'dark',size:'flexible',appearance:'interaction-only','before-interactive-callback':()=>box.classList.add('on'),'after-interactive-callback':()=>box.classList.remove('on'),language:AR?'ar':'en',callback:resolve,'error-callback':()=>reject(new Error('captcha')),'expired-callback':()=>{}});
  }).catch(reject);
});
window.ED.turnstileToken=turnstileToken;

// waitlist: tied to the signed-in account email. Signed in, the form is
// locked to that email and the confirmation is sent to it; once on the list,
// every page shows "you are on the waitlist" instead of the form — from the
// server (/api/me) while signed in, and from this browser's memory otherwise.
const wlForms = $$('form[data-waitlist]');
// the nav waitlist button (desktop bar + mobile menu) mirrors the same state:
// joined accounts read "You're on the waitlist" instead of "Join the waitlist",
// and the owner (management only) does not see the button at all
const wlCtas = $$('#nav a[data-waitlist-cta]');
// the button's original motion, exactly as build.py's roll() renders it: every
// letter rolls up on its own, staggered — Arabic letters held in their joined
// shape by zero-width joiners. Rebuilding the label any other way (one whole
// copy flipping) changes the motion, so state changes go through this.
const AR_DUAL = new Set('بتثجحخسشصضطظعغفقكلمنهيىئـپچژگکی');
const AR_MARK = /[\u064B-\u065F\u0670]/g;
const arUnits = text => {
  const units = [];
  for (const ch of text) {
    if (/[\u064B-\u065F\u0670]/.test(ch) && units.length) units[units.length - 1] += ch;
    else if (units.length && 'اأإآ'.includes(ch) && units[units.length - 1].replace(AR_MARK, '') === 'ل') units[units.length - 1] += ch;
    else units.push(ch);
  }
  const lat = u => !!u && /[A-Za-z0-9.]/.test(u[0]), merged = [];
  for (const u of units) {
    if (merged.length && lat(u) && lat(merged[merged.length - 1])) merged[merged.length - 1] += u;
    else if (merged.length > 1 && lat(u) && merged[merged.length - 1] === ' ' && lat(merged[merged.length - 2])) { merged.pop(); merged[merged.length - 1] += ' ' + u; }
    else merged.push(u);
  }
  return merged;
};
const rollLabel = text => {
  const roll = document.createElement('span');
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text;
  const cs = document.createElement('span'); cs.className = 'cs'; cs.setAttribute('aria-hidden', 'true');
  const letter = (i, shaped, cls, dataC = shaped) => {
    const c = document.createElement('span');
    c.className = cls; c.style.setProperty('--i', i);
    c.dataset.c = dataC;
    c.textContent = shaped === ' ' ? '\u00A0' : shaped;
    cs.append(c);
  };
  if (!/[\u0600-\u06FF]/.test(text)) {
    roll.className = 'roll ch';
    [...text].forEach((ch, i) => letter(i, ch, 'c'));
  } else {
    roll.className = 'roll ch ar';
    const ZWJ = '\u200D', units = arUnits(text);
    units.forEach((u, i) => {
      if (u === ' ') { letter(i, ' ', 'c', '\u00A0'); return; }
      const isAr = u[0] >= '\u0600' && u[0] <= '\u06FF';
      if (!isAr) { letter(i, u, 'c lt'); return; }
      const prev = units[i - 1] || '', nxt = units[i + 1] || '';
      const before = !!prev && AR_DUAL.has(prev.replace(AR_MARK, '').slice(-1));
      let after = AR_DUAL.has(u[0]) && !!nxt && nxt[0] >= '\u0600' && nxt[0] <= '\u06FF';
      if (u.replace(AR_MARK, '').length > 1) after = false; // lam-alef: joins before only
      letter(i, (before ? ZWJ : '') + u + (after ? ZWJ : ''), 'c');
    });
  }
  roll.append(sr, cs);
  return roll;
};
const setWaitlistCta = (joined, email, owner) => wlCtas.forEach(a => {
  const li = a.closest('li.m-cta');
  if (li) li.hidden = !!owner; else a.hidden = !!owner;
  if (owner) return;
  const label = joined ? (AR ? 'أنت في قائمة الانتظار' : "You're on the waitlist")
                       : (AR ? 'انضم لقائمة الانتظار' : 'Join the waitlist');
  // keep the server-rendered label (and its original per-letter motion) when
  // it already says this; only a real state change rebuilds it, same motion
  const current = a.querySelector('.roll.ch .sr')?.textContent;
  if (a.dataset.wlLabel !== label && current !== label) {
    a.dataset.wlLabel = label;
    a.replaceChildren(rollLabel(label));
  } else a.dataset.wlLabel = label;
  a.setAttribute('aria-label', joined && email ? wlDoneText(email, false) : label);
  a.title = joined && email ? email : '';
  a.classList.toggle('wl-joined', !!joined);
});
const wlDoneText = (email, already) => AR
  ? (already ? `الإيميل ${email} مسجل بالفعل في قائمة الانتظار. بعتنا لك الإيميل تاني.` : `أنت في قائمة الانتظار بالإيميل ${email}. هنبعت لك قبل الإطلاق.`)
  : (already ? `${email} is already on the waitlist. We sent the email again.` : `You are on the waitlist with ${email}. We will email you before launch.`);
const showWaitlistDone = (f, email, already) => {
  const msg = f.parentElement.querySelector('.msg');
  f.hidden = true;
  msg.classList.add('wl-done');
  msg.innerHTML = '<img src="/assets/brand/effectdraft-logo-white.svg" alt="EffectDraft"><span></span>';
  msg.querySelector('span').textContent = email ? wlDoneText(email, already) : (already ? (f.dataset.already || f.dataset.ok) : f.dataset.ok);
};
const applyWaitlistState = u => {
  // nav button first, so it updates even on pages with no waitlist form
  if (u && u.owner) setWaitlistCta(false, '', true);
  else if (u && u.email) setWaitlistCta(!!u.waitlist, u.email, false);
  else { let saved = ''; try { saved = localStorage.getItem('ed-waitlist') || ''; } catch {} setWaitlistCta(!!saved, saved, false); }
  wlForms.forEach(f => {
  const wrap = f.closest('.wl'), input = f.querySelector('input[type=email]'), msg = f.parentElement.querySelector('.msg');
  if (u && u.owner) { if (wrap) wrap.hidden = true; return; } // owner is management only
  if (wrap) wrap.hidden = false;
  if (u && u.email) { // signed in: server state for THIS account email wins
    f.dataset.accountEmail = u.email;
    if (u.waitlist) { try { localStorage.setItem('ed-waitlist', u.email); } catch {} showWaitlistDone(f, u.email, false); return; }
    f.hidden = false; msg.classList.remove('wl-done');
    input.value = u.email; input.readOnly = true;
    input.title = AR ? 'إيميل حسابك المسجل' : 'Your signed-in account email';
    msg.textContent = AR ? `هتنضم بإيميل حسابك ${u.email}، والتأكيد هيتبعت عليه.` : `You will join with your account email ${u.email}, and the confirmation will be sent to it.`;
    return;
  }
  // signed out: remember a previous join on this browser, sitewide
  delete f.dataset.accountEmail;
  let saved = ''; try { saved = localStorage.getItem('ed-waitlist') || ''; } catch {}
  if (saved) { showWaitlistDone(f, saved, false); return; }
  f.hidden = false; msg.classList.remove('wl-done'); input.readOnly = false; input.title = '';
  if (msg.querySelector('img')) msg.textContent = '';
  });
};
window.ED.applyWaitlistState = applyWaitlistState; // account news toggle keeps the nav button in sync
applyWaitlistState(null);
wlForms.forEach(f => f.addEventListener('submit', async e => {
  e.preventDefault();
  const accountEmail = f.dataset.accountEmail || '';
  const em = accountEmail || f.querySelector('input[type=email]').value.trim(), msg = f.parentElement.querySelector('.msg');
  if (!/^\S+@\S+\.\S+$/.test(em)) { msg.textContent = f.dataset.bad; return; }
  if (!CONFIG.waitlistEndpoint) { msg.textContent = f.dataset.soon; return; }
  const post = token => fetch(CONFIG.waitlistEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ email: em, lang: AR ? 'ar' : 'en', turnstileToken: token }) });
  try {
    // signed in: no captcha, the server joins the account email itself
    let r = await post(accountEmail ? '' : await turnstileToken(f));
    if (r.status === 403 && accountEmail) r = await post(await turnstileToken(f)); // stale session: fall back to captcha
    const d = r.ok ? await r.json().catch(() => ({})) : {};
    if (r.ok) {
      const joined = d.email || em;
      try { localStorage.setItem('ed-waitlist', joined);
        const c = JSON.parse(localStorage.getItem('ed-me') || 'null');
        if (c && c.email === joined) { c.waitlist = true; c.news = true; localStorage.setItem('ed-me', JSON.stringify(c)); } } catch {}
      setWaitlistCta(true, joined, false); // nav/mobile-menu button flips to "on the waitlist" at once
      showWaitlistDone(f, joined, !!d.already);
    } else msg.textContent = f.dataset.err;
  } catch { msg.textContent = f.dataset.err; }
}));

// signed in: the "Sign in" link becomes a round badge with the first letter of the name and a small menu.
// The server sets a readable flag cookie ed_in=1 next to the real (HttpOnly) session, so a visitor who is
// not signed in never calls /api/me.
// Owner account: no trial, no subscription, no billing UI anywhere on the
// site — every feature is unlocked. Customers see the normal plans/trial.
const hideOwnerBilling = () => {
  const T = (en, ar) => AR ? ar : en;
  document.querySelectorAll('[data-subscribe],[data-trial],[data-billing="portal"],[data-billing-action]').forEach(el => { el.hidden = true; el.dataset.ownerHidden = ''; });
  document.querySelectorAll('a[href*="/plans"]').forEach(a => { const li = a.closest('li'); const el = li || a; el.hidden = true; el.dataset.ownerHidden = ''; });
  document.querySelectorAll('.plan .price').forEach(el => { el.hidden = true; el.dataset.ownerHidden = ''; });
  if (/\/plans\//.test(location.pathname)) {
    document.querySelectorAll('.phero .lead, main .sec').forEach(el => { el.hidden = true; el.dataset.ownerHidden = ''; });
    const hero = document.querySelector('.phero .wrap');
    if (hero && !hero.querySelector('[data-owner-banner]')) {
      const b = document.createElement('p');
      b.dataset.ownerBanner = ''; b.className = 'lead';
      b.textContent = T('Owner account — management only. No trial and no subscription.', 'حساب المالك — إدارة فقط. مفيش تجربة ومفيش اشتراك.');
      hero.appendChild(b);
    }
  }
};
const ME_ICONS = { site: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.600 2.400 3.700 5.200 3.700 8.500s-1.100 6.100-3.700 8.500c-2.600-2.400-3.700-5.200-3.700-8.500s1.100-6.100 3.700-8.500z"/>', home: '<path d="M4 11l8-7 8 7v8.500a1 1 0 0 1-1 1h-4.500v-6h-5v6H5a1 1 0 0 1-1-1z"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6"/>', key: '<path d="M12 3l7.500 3v5.500c0 4.500-3 7.700-7.500 9.500-4.500-1.800-7.500-5-7.500-9.500V6z"/><path d="M9 11.800l2.200 2.200L15.300 10"/>', down: '<path d="M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14"/>', out: '<path d="M14 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h8M10.500 12H20M16.500 8.500L20 12l-3.500 3.500"/>' };
const meIcon = k => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ME_ICONS[k]}</svg>`;
const renderMe = u => {
  // signed in: the header's "Start free" becomes "Open Suite" and leads to the web home
  document.querySelectorAll('[data-start-cta]').forEach(a => { if (a.dataset.signed) return; a.dataset.signed = '1';
    a.href = a.dataset.home; a.replaceChildren(rollLabel(a.dataset.labelIn)); });
  if (!u) return;
  document.documentElement.dataset.in = '1';
  applyWaitlistState(u); // waitlist status follows the signed-in email, sitewide
  if (u.subscription) { const sb = u.subscription, showTrial = !u.owner && (sb.trialEligible || sb.trialNeedsVerification);
    document.querySelectorAll('[data-trial]').forEach(el => el.hidden = !showTrial || el.dataset.trial !== 'standard'); // trial is Standard-only
    document.querySelectorAll('[data-subscribe]').forEach(el => el.hidden = !!u.owner || !!sb.programsActive); }
  if (u.owner) hideOwnerBilling();
  else { document.querySelectorAll('[data-owner-hidden]').forEach(el => { el.hidden = false; delete el.dataset.ownerHidden; }); document.querySelector('[data-owner-banner]')?.remove(); }
  const existingMe = nav.querySelector('.wrap > .me');
  if (existingMe) { const a = document.createElement('a'); a.className = 'signin'; a.href = `https://account.effectdraft.com/${AR ? 'ar/' : ''}signin/`; existingMe.replaceWith(a); }
  document.querySelectorAll('[data-ed-me-extra]').forEach(el => el.remove());
  const link = nav.querySelector('.wrap > .signin'); if (!link) return;
  const base = link.getAttribute('href').replace(/account\/signin\/index\.html$/, ''), name = (u.name || u.email || 'E').trim();
  const T = (en, ar) => AR ? ar : en, owner = !!u.owner;
  const acct = `https://account.effectdraft.com/${AR ? 'ar/' : ''}`, esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), initials = n => n.split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
  // the four web apps, from the menu phones use, so names and icons live in one place
  const site = nav.hasAttribute('data-fixed') ? [['site', `https://effectdraft.com/${AR ? 'ar/' : ''}`, T('EffectDraft website', 'موقع EffectDraft')]] : []; // from inside an app, the way back to the website
  const meApps = () => [...nav.querySelectorAll('.m-apps .m-app')].slice(0, 4).map(a => `<a href="${esc(a.href)}">${a.querySelector('svg').outerHTML}<span>${esc(a.textContent.trim())}</span></a>`).join('');
  link.outerHTML = `<div class="me${owner ? ' is-owner' : ''}">${owner ? `<span class="owner-badge">${T('Owner', 'المالك')}</span>` : ''}<button type="button" class="me-btn" aria-haspopup="true" aria-expanded="false" aria-label="${owner ? T('Owner account', 'حساب المالك') : T('Your account', 'حسابك')}">${u.avatar ? `<img class="me-img" src="${u.avatar}" alt="">` : name[0].toUpperCase()}</button>
<div class="me-menu" hidden><div class="mm-id"><span class="mm-av">${u.avatar ? `<img src="${u.avatar}" alt="">` : `<i>${esc(initials(name))}</i>`}</span><span class="mm-who"><b dir="auto">${esc(name)}</b>${u.email && u.email !== name ? `<small dir="ltr">${esc(u.email)}</small>` : ''}</span></div>
<div class="mm-apps">${meApps()}</div>
<nav class="mm-links">${([...(owner ? [['key', 'https://effectdraft.com/admin/', T('Owner console', 'لوحة المالك')]] : []), ['home', `https://effectdraft.com/${AR ? 'ar/' : ''}home/`, 'EffectDraft Suite'], ['user', acct, T('Your account', 'حسابك')], ['key', acct + 'security/', T('Sign-in and security', 'الدخول والأمان')], ['down', acct + 'downloads/', T('Downloads', 'التنزيلات')], ...site])
    .map(([ic, href, label]) => `<a href="${href}">${meIcon(ic)}<span>${label}</span></a>`).join('')}</nav>
<button type="button" data-out>${meIcon('out')}<span>${T('Sign out', 'تسجيل الخروج')}</span></button></div></div>`;
  const me = nav.querySelector('.me'), btn = me.querySelector('.me-btn'), menu = me.querySelector('.me-menu');
  const open = on => { window.EDAnimHide(menu, !on); btn.setAttribute('aria-expanded', on); };
  me.addEventListener('keydown', e => { // Escape closes; the arrows walk the menu
    if (e.key === 'Escape' && !menu.hidden) { open(false); btn.focus(); }
    if (!/^Arrow(Up|Down)$/.test(e.key) || menu.hidden) return; e.preventDefault();
    const items = [...menu.querySelectorAll('a,button')], i = items.indexOf(document.activeElement); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - (i < 0 ? 0 : 1))) % items.length].focus(); });
  btn.addEventListener('click', e => { e.stopPropagation(); open(menu.hidden); });
  document.addEventListener('click', e => { if (!me.contains(e.target)) open(false); });
  menu.querySelector('[data-out]').addEventListener('click', () => fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).finally(() => { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {} location.reload(); })); // sign out clears the waitlist status too
  const mob = menu && nav.querySelector('#menu a[href*="/signin/"]');
  if (mob) {
    // Account/Downloads/Sign out take the menu's own text motion: the same
    // per-letter rollLabel() the rest of the menu is built with, never a
    // whole-word copy flipping at once
    const li = mob.closest('li');
    const extra = (href, label) => { const n = document.createElement('li'); n.className = 'm-only'; n.dataset.edMeExtra = ''; const a = document.createElement('a'); a.href = href; a.append(rollLabel(label)); n.append(a); li.after(n); return n; };
    let outLi;
    if (owner) { // management only: no Account, no Downloads in the menu
      mob.setAttribute('href', 'https://effectdraft.com/admin/'); mob.replaceChildren(rollLabel(T('Owner console', 'لوحة المالك')));
      outLi = extra('#', T('Sign out', 'تسجيل الخروج'));
    } else {
      mob.setAttribute('href', acct); mob.replaceChildren(rollLabel(T('Your account', 'حسابك')));
      outLi = extra('#', T('Sign out', 'تسجيل الخروج'));
      extra(acct + 'downloads/', T('Downloads', 'التنزيلات'));
    }
    outLi.querySelector('a').addEventListener('click', e => { e.preventDefault(); fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' }).finally(() => { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {} location.reload(); }); }); // sign out clears the waitlist status too
  }
};
if (nav) {
  try { const c = JSON.parse(localStorage.getItem('ed-me') || 'null'); if (c && !c.owner) renderMe(c); } catch {} // never trust cached owner state
  fetch('/api/me', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).then(j => {
    const u = j && j.user;
    if (!u) { document.querySelectorAll('[data-subscribe]').forEach(el => el.hidden = false); document.querySelectorAll('[data-trial]').forEach(el => el.hidden = el.dataset.trial !== 'standard');
      applyWaitlistState(null); delete document.documentElement.dataset.in;
      try { if (localStorage.getItem('ed-me')) localStorage.removeItem('ed-waitlist'); localStorage.removeItem('ed-me'); } catch {} if (nav.querySelector('.me') && !sessionStorage.getItem('ed-me-reloaded')) { try { sessionStorage.setItem('ed-me-reloaded','1'); } catch {} location.reload(); } return; }
    try { sessionStorage.removeItem('ed-me-reloaded'); localStorage.setItem('ed-me', JSON.stringify({ name: u.name, email: u.email, avatar: u.avatar || null, owner: !!u.owner, waitlist: !!u.waitlist, news: !!u.news })); if (u.name) localStorage.setItem('ed-name', u.name); } catch {}
    renderMe(u); // server state always wins over any cached account/owner state
  }).catch(() => {});
} else if (wlForms.length) { // no nav on this page: still tie the waitlist to the signed-in email
  fetch('/api/me', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null)
    .then(j => applyWaitlistState(j && j.user ? j.user : null)).catch(() => {});
}
})();

// monthly subscription checkout (Paddle) / billing portal
let paddleLoading=null;
const loadPaddle=()=>{
  if(window.Paddle) return Promise.resolve(true);
  if(paddleLoading) return paddleLoading;
  paddleLoading=fetch('/api/billing/status',{credentials:'same-origin'}).then(r=>r.json()).then(j=>{
    if(!j.clientToken) return false;
    return new Promise(res=>{
      const s=document.createElement('script');
      s.src='https://cdn.paddle.com/paddle/v2/paddle.js';
      s.onload=()=>{try{
        if(j.environment==='sandbox') Paddle.Environment.set('sandbox');
        Paddle.Initialize({token:j.clientToken,eventCallback:e=>{
          const status=document.querySelector('[data-checkout-status]'), reopen=document.querySelector('[data-checkout-reopen]');
          if(e?.name==='checkout.closed'&&status){status.textContent=AR?'قفلت الدفع. تقدر تفتحه تاني من هنا.':'Checkout closed. You can reopen it here.';if(reopen)reopen.hidden=false;}
          if(e?.name==='checkout.completed'&&status){status.textContent=AR?'تم الدفع. بنفعّل اشتراكك دلوقتي.':'Payment complete. Activating your subscription now.';if(reopen)reopen.hidden=true;}
        },checkout:{settings:{locale:AR?'ar':'en',theme:'dark',
          successUrl:'https://account.effectdraft.com/'+(AR?'ar/':'')+'?billing=success'}}});
        res(true);
      }catch{res(false)}};
      s.onerror=()=>res(false);
      document.head.appendChild(s);
    });
  }).catch(()=>false);
  return paddleLoading;
};
// Paddle payment links always open on checkout.effectdraft.com, never on the plans page.
const paddleParams=new URLSearchParams(location.search);
if(paddleParams.has('_ptxn')&&location.hostname!=='checkout.effectdraft.com'){
  location.replace('https://checkout.effectdraft.com/'+(AR?'ar/':'')+location.search);
} else if(paddleParams.has('_ptxn')) loadPaddle();
document.querySelector('[data-checkout-reopen]')?.addEventListener('click',async()=>{
  const transactionId=new URLSearchParams(location.search).get('_ptxn');
  if(transactionId&&await loadPaddle()&&window.Paddle) Paddle.Checkout.open({transactionId});
});
document.querySelectorAll('[data-subscribe],[data-billing=portal]').forEach(b=>b.addEventListener('click',async()=>{
  const msg=b.parentElement.querySelector('.msg');
  b.disabled=true;
  try{
    const portal=b.dataset.billing==='portal';
    const r=await fetch(portal?'/api/billing/portal':'/api/billing/checkout',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(portal?{}:{plan:b.dataset.subscribe})});
    const j=await r.json().catch(()=>({}));
    if(r.status===401){location.href='https://account.effectdraft.com'+(AR?'/ar':'')+'/signin/?next='+encodeURIComponent(location.pathname);return;}
    if(j.url){location.href=j.url;return;}
    if(msg)msg.textContent=j.error==='billing_not_configured'?(AR?'الدفع الشهري جاهز وهيفتح عند الإطلاق.':'Monthly billing is ready and opens at launch.')
      :j.error==='already_subscribed'?(AR?'عندك اشتراك شغال بالفعل، أدره من حسابك.':'You already have a subscription — manage it from your account.')
      :j.error==='no_customer'?(AR?'اشترك الأول عشان تدير الدفع.':'Subscribe first to manage billing.')
      :(AR?'حصل خطأ، حاول تاني.':'Something went wrong. Please try again.');
  }catch{if(msg)msg.textContent=AR?'حصل خطأ، حاول تاني.':'Something went wrong. Please try again.';}
  b.disabled=false;
}));

// 7-day free trial (Standard only, never Pro), Adobe-style: signed-in + verified account first, then an
// explicit confirmation, then Paddle Checkout collects a Visa/payment method.
// Clicking the button alone never starts the trial, and confirming only opens
// Paddle — activation happens after Paddle confirms the payment method.
// Shared by the plans page and the account page.
window.ED.startTrial = async (plan, msg, onDone) => {
  const T = (en, ar) => AR ? ar : en;
  const say = t => { if (msg) msg.textContent = t; };
  if (plan !== 'standard') { say(T('The free trial is available on Standard only.', 'التجربة المجانية متاحة لخطة Standard فقط.')); return; }
  let me;
  try {
    const r = await fetch('/api/me', { credentials: 'same-origin' });
    if (r.status === 401) { location.href = 'https://account.effectdraft.com' + (AR ? '/ar' : '') + '/signin/?next=' + encodeURIComponent(location.pathname); return; }
    me = (await r.json()).user;
  } catch { say(T('Something went wrong. Please try again.', 'حصل خطأ، حاول تاني.')); return; }
  if (!me) return;
  if (!me.verified) { // verify the account first, like Adobe
    say(T('Verify your account first — we sent you a code by email.', 'وثّق حسابك الأول — بعتنا لك رمز على الإيميل.'));
    location.href = 'https://account.effectdraft.com' + (AR ? '/ar' : '') + '/verify/?email=' + encodeURIComponent(me.email);
    return;
  }
  const sb = me.subscription || {};
  if (sb.owner) { say(T('Owner account — management only, no trial needed.', 'حساب المالك — إدارة فقط، مفيش تجربة.')); return; }
  if (sb.programsActive) { say(T('You already have an active subscription or trial.', 'عندك اشتراك أو تجربة شغالة بالفعل.')); return; }
  if (!sb.trialEligible) { say(T('You already used your free trial.', 'استخدمت التجربة المجانية قبل كده.')); return; }
  const amount = '$3'; // Standard-only trial
  const dlg = document.createElement('dialog'); dlg.className = 'ac-dlg'; dlg.setAttribute('aria-labelledby', 'trialTitle');
  const h = document.createElement('h3'); h.id = 'trialTitle'; h.textContent = T('Confirm your free trial', 'أكّد تجربتك المجانية');
  const lines = [
    T('Account: ', 'الحساب: ') + me.email + T(' (verified)', ' (موثّق)'),
    T('Plan: ', 'الخطة: ') + 'Standard — $3' + T('/month after the trial', '/شهر بعد التجربة'),
    T('Next, Paddle asks for a Visa/payment method to confirm the trial. No charge today and nothing is charged during the 7 days.', 'بعد كده Paddle هيطلب Visa/وسيلة دفع لتأكيد التجربة. مفيش خصم النهارده ولا خلال الـ7 أيام.'),
    T('The trial activates only after Paddle confirms your payment method. Then ', 'التجربة بتتفعّل بس بعد ما Paddle يؤكد وسيلة الدفع. وبعدها ') + amount + T('/month is charged automatically when the 7 days end, unless you cancel before then. Once per account; downloads and activation on 2 devices open during the trial.', '/شهر هيتخصم تلقائيًا لما الـ7 أيام يخلصوا، إلا لو لغيت قبلها. مرة واحدة لكل حساب؛ والتنزيلات وتفعيل جهازين مفتوحين أثناء التجربة.'),
  ].map(t => { const p = document.createElement('p'); p.textContent = t; return p; });
  const row = document.createElement('div'); row.className = 'row';
  const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn ghost sm'; cancel.textContent = T('Not now', 'مش دلوقتي');
  const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'btn sm'; ok.textContent = T('Confirm and continue to Paddle', 'تأكيد والمتابعة إلى Paddle');
  row.append(cancel, ok); dlg.append(h, ...lines, row); document.body.appendChild(dlg);
  cancel.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => dlg.remove());
  ok.addEventListener('click', async () => {
    ok.disabled = true; cancel.disabled = true;
    try {
      const r = await fetch('/api/billing/trial', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ plan: 'standard', confirm: true }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.url) { dlg.close(); location.href = j.url; return; } // Paddle Checkout: Visa first, activation after its confirmation
      dlg.close();
      if (j.error === 'unverified' && j.verifyUrl) { location.href = j.verifyUrl; return; }
      say(j.error === 'trial_standard_only' ? T('The free trial is available on Standard only.', 'التجربة المجانية متاحة لخطة Standard فقط.')
        : j.error === 'trial_used' ? T('You already used your free trial.', 'استخدمت التجربة المجانية قبل كده.')
        : j.error === 'already_subscribed' ? T('You already have an active subscription or trial.', 'عندك اشتراك أو تجربة شغالة بالفعل.')
        : j.error === 'billing_not_configured' ? T('The trial opens once Paddle approval is complete — a payment method will be required to confirm it.', 'التجربة هتفتح بعد اكتمال موافقة Paddle — وهيتطلب وسيلة دفع لتأكيدها.')
        : T('Something went wrong. Please try again.', 'حصل خطأ، حاول تاني.'));
    } catch { dlg.close(); say(T('Something went wrong. Please try again.', 'حصل خطأ، حاول تاني.')); }
  });
  dlg.showModal();
};
document.querySelectorAll('[data-trial]').forEach(b => b.addEventListener('click', async () => {
  const msg = b.parentElement.querySelector('.msg'); b.disabled = true;
  await window.ED.startTrial(b.dataset.trial, msg);
  b.disabled = false;
}));
