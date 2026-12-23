// effectdraft.com — EffectDraft on the web, the signed-in shell (Home, Apps, Files,
// PDFDraft, Create, Discover). Signed-in only: it reads GET /api/me and sends a signed-out
// visitor to sign in. It fills the avatar and the rich account menu (name, email, plan),
// runs the app launcher, the Desktop apps panel, the search popup (apps, PDF tools, quick
// actions and pages, from the index build.py embeds), and the tabs/chips that filter a page.
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = $('.edh'); if (!root) return;
const AR = document.documentElement.lang === 'ar';
const T = (en, ar) => AR ? ar : en;
// the opening plays its film once per app and visit; after that it leaves as soon as the page knows who you are
const op = $('[data-opening]'), OPENING = 1750;
const first = (() => { if (!op || document.prerendering || matchMedia('(prefers-reduced-motion:reduce)').matches) return false;
  try { const k = 'ed-open-' + op.dataset.opening; if (sessionStorage.getItem(k)) return false; sessionStorage.setItem(k, '1'); return true; } catch { return false; } })();
// the opening's own drawing keeps moving in the file: once it is out of sight it is stopped, or every frame after it costs a layout
const still = () => setTimeout(() => op && op.querySelectorAll('svg').forEach(v => v.pauseAnimations && v.pauseAnimations()), 600);
// EffectDraft Suite and Draft AI open with their film: whole the first time on this browser (Skip, a click or Escape ends it), its last seconds after that
const reel = $('[data-reel]', op || root); let playing = null;
if (reel && first) playing = new Promise(done => { const K = `ed-reel-2-${op.dataset.opening}`, bar = $('[data-reelbar]'), sound = $('[data-reelsound]'); let whole = true; try { whole = !localStorage.getItem(K); localStorage.setItem(K, '1'); } catch { /* it plays whole again */ }
  if (navigator.connection?.saveData) whole = false;
  const end = () => { clearTimeout(slow); removeEventListener('keydown', key, true); done(); setTimeout(() => { reel.pause(); reel.removeAttribute('src'); reel.load(); }, 700); }, key = e => { if (e.key === 'Escape') end(); };
  let slow = setTimeout(end, 3500); // a slow line never holds the page back
  reel.addEventListener('playing', () => { clearTimeout(slow); slow = setTimeout(end, (whole ? +reel.dataset.secs : reel.dataset.secs - reel.dataset.last) * 1000 + 1600); op.setAttribute('aria-hidden', 'false'); if (whole) bar.hidden = false; }, { once: true });
  // browsers only start a film without sound; the switch beside Skip turns it on, and does not end the film
  sound.addEventListener('click', e => { e.stopPropagation(); reel.muted = !reel.muted; sound.setAttribute('aria-pressed', String(!reel.muted)); sound.setAttribute('aria-label', reel.muted ? sound.dataset.on : sound.dataset.off); });
  reel.addEventListener('ended', end); reel.addEventListener('error', end); op.addEventListener('click', end); addEventListener('keydown', key, true);
  if (!whole) reel.addEventListener('loadedmetadata', () => { reel.currentTime = +reel.dataset.last; }, { once: true });
  const size = to => reel.dataset.reel.replace(/\.mp4$/, to + '.mp4'); reel.src = innerHeight > innerWidth ? reel.dataset.tall : innerWidth < 900 ? size('-phone') : innerWidth * devicePixelRatio > 1500 && !(navigator.connection?.downlink < 5) ? size('-wide') : reel.dataset.reel; reel.play().catch(end); });
const ready = () => playing ? playing.then(() => { root.classList.add('ready'); still(); }) : setTimeout(() => { root.classList.add('ready'); still(); }, first ? Math.max(0, OPENING - performance.now()) : 0);
setTimeout(ready, OPENING);
// signed in a moment ago on this tab: the page shows at once and its names arrive after; the server still decides
try { if (!first && sessionStorage.getItem('ed-in')) root.classList.add('ready'); } catch { /* wait for the answer */ }

const appNext = () => {
  const k = { 'pdf.effectdraft.com': 'pdf', 'ai.effectdraft.com': 'ai', 'quick.effectdraft.com': 'quick', 'foto.effectdraft.com': 'foto' }[location.host];
  if (!k) return /\/assetdraft\//.test(location.pathname) ? 'assets' : 'home';
  return k === 'quick' && /\/editor\/?$/.test(location.pathname) ? 'quick-editor' : k;
};
fetch('/api/me', { credentials: 'same-origin', cache: 'no-store' }).then(r => {
  if (r.status === 401) { try { sessionStorage.removeItem('ed-in'); } catch { /* nothing kept */ } location.href = root.dataset.signin + '?next=' + encodeURIComponent(appNext()); return null; }
  return r.ok ? r.json() : null;
}).then(j => {
  const u = j && j.user;
  // a new account signs the agreement once, then comes back here
  if (u && u.mustSign) { location.href = root.dataset.signin.replace('/signin/', '/agreement/') + '?next=' + encodeURIComponent(appNext()); return; }
  ready(); if (!u) return; try { sessionStorage.setItem('ed-in', '1'); } catch { /* nothing kept */ }
  const name = (u.name || '').trim(), email = (u.email || '').trim();
  const iniText = (name || email).split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || 'E';
  $$('[data-esw="initial"]').forEach(el => { el.textContent = iniText; if (u.avatar) el.hidden = true; });
  if (u.avatar) $$('[data-esw="avatar"]').forEach(el => { el.src = u.avatar; el.hidden = false; });
  $$('[data-me-name]').forEach(el => { el.textContent = name; });
  $$('[data-me-name-comma]').forEach(el => { el.textContent = name ? (AR ? '،' : ',') : ''; });
  $$('[data-me-email]').forEach(el => { el.textContent = email; });
  const plan = u.owner ? T('Owner', 'المالك')
    : (u.subscription && u.subscription.label) || u.plan || T('Free with your account', 'مجاني بحسابك');
  $$('[data-me-plan]').forEach(el => { el.textContent = /^(waitlist|free)$/i.test(plan)
    ? T('Free with your account', 'مجاني بحسابك') : plan; });
  document.dispatchEvent(new CustomEvent('ed-me', { detail: u }));
}).catch(ready);

const press = (list, b) => list.forEach(x => { const on = x === b; x.classList.toggle('on', on);
  x.setAttribute(x.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed', String(on)); });

// popups: launcher, Desktop apps, account menu — one open at a time
const pops = [];
function popup(btnSel, popSel) { popupEl($(btnSel), $(popSel)); }
function popupEl(b, pop) {
  if (!b || !pop) return;
  const set = open => { window.EDAnimHide ? window.EDAnimHide(pop, !open) : (pop.hidden = !open); b.setAttribute('aria-expanded', String(open));
    if (open) { pops.forEach(p => { if (p.pop !== pop) p.set(false); }); const sp = $('[data-search-pop]'); if (sp) sp.hidden = true; } };
  pops.push({ pop, set });
  b.addEventListener('click', e => { e.stopPropagation(); set(pop.hidden); });
  pop.addEventListener('click', e => e.stopPropagation());
}
popup('[data-launch]', '[data-pop]');
popup('[data-desktop]', '[data-desk-pop]');
popup('[data-avbtn]', '[data-avmenu]');
popup('[data-help]', '[data-help-pop]');
popup('[data-notif]', '[data-notif-pop]');
// any dropdown: a [data-dd="x"] button opens the [data-dd-pop="x"] next to it (one open at a time)
$$('[data-dd]').forEach(b => popupEl(b, $('[data-dd-pop="' + b.dataset.dd + '"]')));
$$('[data-dd-pop] a, [data-dd-pop] [data-pdf-tool]').forEach(a => a.addEventListener('click', () => pops.forEach(p => p.set(false))));
$$('[data-notif-close]').forEach(b => b.addEventListener('click', () => pops.forEach(p => p.set(false))));
window.EDClosePops = () => pops.forEach(p => p.set(false));
document.addEventListener('click', () => pops.forEach(p => p.set(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') pops.forEach(p => p.set(false)); });
const out = $('[data-avout]');
if (out) out.addEventListener('click', () => fetch('/api/auth/signout', { method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' }, body: '{}' })
  .finally(() => { try { localStorage.removeItem('ed-me'); localStorage.removeItem('ed-waitlist'); } catch {}
    location.href = 'https://effectdraft.com/'; }));

// Search: the field grows into a panel (hub.css). Empty, it offers the apps and a row of quick actions; typing narrows both and
// adds pages. Arrows, Enter, Escape and Ctrl K work, and nothing typed leaves the page.
const indexEl = $('#edh-index');
let INDEX = []; try { INDEX = JSON.parse(indexEl ? indexEl.textContent : '[]'); } catch {}
const searchInput = $('[data-search]'), searchPop = $('[data-search-pop]'), searchWrap = searchInput?.closest('.eds-searchwrap');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plain = x => x.toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
let sel = -1;
const hits = () => $$('[data-sp]', searchPop);
const choose = i => { const a = hits(); if (!a.length) { sel = -1; searchInput.removeAttribute('aria-activedescendant'); return; } sel = (i + a.length) % a.length; a.forEach((el, k) => { el.classList.toggle('sel', k === sel); el.id = 'sp-' + k; el.setAttribute('aria-selected', String(k === sel)); }); a[sel].scrollIntoView({ block: 'nearest', inline: 'nearest' }); searchInput.setAttribute('aria-activedescendant', 'sp-' + sel); };
const appIcon = r => { const s = searchWrap.querySelector('template')?.content.querySelector(`[data-spi="${r.i}"]`); return s ? s.innerHTML : ''; };
function renderSearch(q) {
  if (!searchPop) return;
  q = plain(q); const words = q.split(/\s+/).map(w => w.length > 4 ? w.replace(/^ال/, '').replace(/(ات|ه)$/, '') : w.length > 3 ? w.replace(/ه$/, '') : w).filter(Boolean), fit = r => { const x = plain(r.t + ' ' + r.s); return words.every(w => x.includes(w)); }, near = (a, b) => plain(b.t).startsWith(q) - plain(a.t).startsWith(q);
  const all = q ? INDEX.filter(fit).sort(near) : INDEX, inPdf = searchWrap?.classList.contains('pd-search'), tools = inPdf ? all.filter(r => r.k === 'pdf').slice(0, 7) : [], apps = inPdf ? (q ? all.filter(r => r.k === 'app').slice(0, 2) : []) : q ? all.filter(r => r.k === 'app').slice(0, 4) : ['draftai', 'quickdraft', 'fotodraft', 'pdfdraft'].map(k => INDEX.find(r => r.i === k)).filter(Boolean);
  const quick = inPdf ? [] : all.filter(r => r.k === 'pdf' || r.k === 'quick').sort((a, b) => q ? 0 : (a.k === 'pdf') - (b.k === 'pdf')).slice(0, q ? 8 : 14), pages = q ? all.filter(r => r.k === 'page').slice(0, 5) : [];
  const row = r => `<a class="sp-a" role="option" data-sp href="${esc(r.h)}">${r.i ? `<i>${appIcon(r)}</i>` : r.g ? `<i class="pg" style="color:${esc(r.c)}">${r.g}</i>` : '<i class="pg"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3.500h7l4.500 4.500v12.500H7zM14 3.500V8h4.500"/></svg></i>'}<span><b>${esc(r.t)}</b><small>${esc(r.s)}</small></span><em>${r.i ? esc(r.w) : T('Go', 'افتح')}</em></a>`;
  searchPop.innerHTML = (tools.length ? `<p class="sp-h">${T('PDF tools', 'أدوات PDF')}</p>${tools.map(row).join('')}` : '') + (apps.length ? `<p class="sp-h">${T('Apps', 'البرامج')}</p>${apps.map(row).join('')}` : '') + (pages.length ? `<p class="sp-h">${T('Pages', 'صفحات')}</p>${pages.map(row).join('')}` : '')
    + (quick.length ? `<div class="sp-q"><p class="sp-h">${T('Quick actions', 'إجراءات سريعة')}<a href="${esc(searchPop.dataset.all)}">${T('View all', 'شوف الكل')}</a></p><div class="sp-row">${quick.map(r => `<a class="sp-c" role="option" data-sp href="${esc(r.h)}" style="--c:${esc(r.c)}">${r.g || ''}<span>${esc(r.t)}</span></a>`).join('')}</div></div>` : '')
    + (tools.length + apps.length + pages.length + quick.length ? '' : '<p class="edh-sp-none">' + T('Nothing matches that yet. Try an app name, or "merge".', 'مفيش حاجة مطابقة. جرّب اسم برنامج، أو «ادمج».') + '</p>');
  if (q) choose(0); else { sel = -1; searchInput.removeAttribute('aria-activedescendant'); }
}
const openSearch = on => { if (!searchWrap || searchWrap.classList.contains('open') === on) return; if (on) { pops.forEach(p => p.set(false)); renderSearch(searchInput.value); searchPop.hidden = false; void searchPop.offsetWidth; window.EDSound?.('open'); }
  searchWrap.classList.toggle('open', on); searchInput.setAttribute('aria-expanded', String(on)); if (!on) setTimeout(() => { if (!searchWrap.classList.contains('open')) searchPop.hidden = true; }, 260); };
let cat = 'all';
function filterApps(q) {
  const cards = $$('[data-applist] [data-cat]'); if (!cards.length) return;
  q = (q || '').trim().toLowerCase();
  cards.forEach(c => { c.hidden = cat === 'yours' || (cat !== 'all' && c.dataset.cat !== cat) ||
    (q && !c.dataset.name.includes(q)); });
  const em = $('[data-empty]'); if (em) em.hidden = cards.some(c => !c.hidden);
}
if (searchInput && searchPop) {
  searchInput.addEventListener('focus', () => openSearch(true)); searchInput.addEventListener('click', () => openSearch(true));
  searchInput.addEventListener('input', () => { openSearch(true); renderSearch(searchInput.value); filterApps(searchInput.value); });
  searchWrap.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); choose(sel + (e.key === 'ArrowDown' ? 1 : sel < 0 ? 0 : -1)); }
    else if (e.key === 'Enter' && e.target === searchInput && !e.isComposing) { e.preventDefault(); hits()[Math.max(0, sel)]?.click(); }
    else if (e.key === 'Escape') { if (searchInput.value) { searchInput.value = ''; renderSearch(''); filterApps(''); } openSearch(false); searchInput.blur(); }
  });
  searchWrap.addEventListener('focusout', e => { if (e.relatedTarget && !searchWrap.contains(e.relatedTarget)) openSearch(false); });
  document.addEventListener('pointerdown', e => { if (!searchWrap.contains(e.target)) openSearch(false); });
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' && searchInput.offsetParent) { e.preventDefault(); searchInput.focus(); searchInput.select(); }
  });
  const q0 = new URLSearchParams(location.search).get('q');
  if (q0) { searchInput.value = q0; filterApps(q0); }
}
const chips = $$('.edh-chips [data-filter]');
chips.forEach(b => b.addEventListener('click', () => { cat = b.dataset.filter; press(chips, b);
  filterApps(searchInput ? searchInput.value : ''); }));

// tabs: Home kinds, Create kinds, PDFDraft panes, Files panes
const homeTabs = $$('[data-tab]');
homeTabs.forEach(b => b.addEventListener('click', () => { press(homeTabs, b); const k = b.dataset.tab;
  $$('[data-minis] [data-cat]').forEach(m => { m.hidden = k !== 'all' && m.dataset.cat !== k; }); }));
const ctabs = $$('[data-ctab]');
ctabs.forEach(b => b.addEventListener('click', () => { press(ctabs, b); const k = b.dataset.ctab;
  $$('[data-cards] [data-tabk]').forEach(c => { c.hidden = k !== 'all' && c.dataset.tabk !== k; }); }));
const pdfTabs = $$('[data-pdftab]');
const showPdfPane = k => { pdfTabs.forEach(b => { const on = b.dataset.pdftab === k;
    b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); });
  $$('[data-pdf-pane]').forEach(pn => { pn.hidden = pn.dataset.pdfPane !== k; }); };
pdfTabs.forEach(b => b.addEventListener('click', () => showPdfPane(b.dataset.pdftab)));
window.EDShowPdfPane = showPdfPane;
const fileTabs = $$('[data-files-tab]');
fileTabs.forEach(b => b.addEventListener('click', () => { press(fileTabs, b);
  $$('[data-files-pane]').forEach(pn => { pn.hidden = pn.dataset.filesPane !== b.dataset.filesTab; }); }));

// Home: the apps card chevron opens the app tiles; a tab other than Featured opens them too
const ccBtn = $('[data-cc-toggle]'), minis = $('[data-minis]');
const openMinis = on => { if (!ccBtn || !minis) return; minis.hidden = !on; ccBtn.setAttribute('aria-expanded', String(on)); };
if (ccBtn) ccBtn.addEventListener('click', () => openMinis(minis.hidden));
homeTabs.forEach(b => b.addEventListener('click', () => { if (b.dataset.tab !== 'all') openMinis(true); }));

// Home promo card: closing it is remembered on this browser
const promo = $('[data-promo]');
try { if (promo && localStorage.getItem('ed-promo-closed') === '1') promo.hidden = true; } catch (e) {}
$$('[data-promo-close]').forEach(b => b.addEventListener('click', () => { if (promo) promo.hidden = true;
  try { localStorage.setItem('ed-promo-closed', '1'); } catch (e) {} }));

// rows of cards that scroll sideways, with arrows that hide at each end
$$('.eds-rowwrap').forEach(w => { const prev = $('[data-row-prev]', w), next = $('[data-row-next]', w);
  const rows = () => $$('[data-row], .pt-set:not([hidden])', w).filter(r => r.offsetParent);
  const row = () => rows().pop(); if (!prev && !next) return;
  const upd = () => { const r = row(); if (!r) return; const x = Math.abs(r.scrollLeft), max = r.scrollWidth - r.clientWidth - 2;
    if (prev) prev.hidden = x <= 2; if (next) next.hidden = x >= max; };
  const go = d => { const r = row(); if (!r) return; const rtl = getComputedStyle(r).direction === 'rtl';
    r.scrollBy({ left: d * (rtl ? -1 : 1) * r.clientWidth * .8, behavior: 'smooth' }); };
  if (prev) prev.addEventListener('click', () => go(-1)); if (next) next.addEventListener('click', () => go(1));
  $$('[data-row], .pt-set', w).forEach(r => r.addEventListener('scroll', upd, { passive: true }));
  addEventListener('resize', upd); setTimeout(upd, 50); w.EDUpd = upd; });

// Create: pill tabs show their rows
$$('[data-ctab]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.ctab;
  $$('[data-ctabk]').forEach(c => { c.hidden = k !== 'all' && c.dataset.ctabk !== k; }); }));

// Benefits pills
const bpills = $$('[data-bpill]');
bpills.forEach(b => b.addEventListener('click', () => { press(bpills, b); const k = b.dataset.bpill;
  $$('[data-bpane]').forEach(c => { c.hidden = !c.dataset.bpane.split(' ').includes(k); });
  $$('.edh-sec').forEach(sec => { const items = $$('[data-bpane]', sec); if (items.length) sec.hidden = items.every(i => i.hidden); }); }));

// PDFDraft: header items switch the app's pages (Home, Documents, All tools); the menu button opens them on small screens
const pdfNav = $$('[data-pdfnav]');
const showPdf = k => { $$('[data-pdfpane]').forEach(p => { p.hidden = p.dataset.pdfpane !== k; });
  $$('.pn-i[data-pdfnav]').forEach(b => b.classList.toggle('on', b.dataset.pdfnav === k));
  if (window.EDPdfClose) window.EDPdfClose(); const m = $('.pd-main'); if (m) m.scrollTop = 0;
  const nav = $('[data-pdfmenu-pop]'); if (nav) nav.classList.remove('open'); };
pdfNav.forEach(b => b.addEventListener('click', () => showPdf(b.dataset.pdfnav)));
const burger = $('[data-pdfmenu]');
if (burger) burger.addEventListener('click', e => { e.stopPropagation(); const nav = $('[data-pdfmenu-pop]');
  const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); burger.setAttribute('aria-expanded', String(open)); });
$$('.pd-nav [data-pdf-tool]').forEach(a => a.addEventListener('click', () => { const nav = $('[data-pdfmenu-pop]'); if (nav) nav.classList.remove('open'); }));
const banner = $('[data-pdf-banner]'), bx = $('[data-pdf-banner-close]');
try { if (banner && localStorage.getItem('ed-pdf-banner') === 'min') banner.classList.add('min'); } catch (e) {}
if (bx) bx.addEventListener('click', () => { const min = banner.classList.toggle('min');
  try { localStorage.setItem('ed-pdf-banner', min ? 'min' : 'open'); } catch (e) {} });
pdfTabs.forEach(b => b.addEventListener('click', () => $$('.eds-rowwrap').forEach(w => w.EDUpd && setTimeout(w.EDUpd, 30))));

// homepage reveal, same easing and stagger as effectdraft.com
(() => {
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const main = $('.edh-main'); if (!main) return;
const els = [...main.querySelectorAll(':scope > *, .edh-cards > *, .edh-apps > *, .edh-minis > *, .edh-feats > *, .edh-tiles > *, .ap-grid > *, .eds-esss > *, .eds-feats > *, .mw-grid > *')];
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const el = e.target; el.classList.add('in'); io.unobserve(el); setTimeout(() => { el.classList.remove('fx'); el.style.removeProperty('--d'); }, 800); } // done: the entrance timing must not slow the hover
  }),
  { root: main, threshold: 0, rootMargin: '0px 0px -6% 0px' });
// what is on screen comes in together, one short ripple; what is further down is simply there when it is reached
const low = main.getBoundingClientRect().top + main.clientHeight; let k = 0;
els.filter(el => !els.some(o => o !== el && el.contains(o)) && el.getBoundingClientRect().top < low).forEach(el => { el.classList.add('fx'); el.style.setProperty('--d', Math.min(k++, 9) * 22 + 'ms'); io.observe(el); });
setTimeout(() => els.forEach(el => el.classList.add('in')), 1200);
})();
})();
