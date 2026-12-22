// Small parts used across the site: every dropdown list, EDUI.range (two dates), EDUI.confirm (a delete button that
// asks in place), EDUI.color (the colour picker) and the liquid Create button. Ideas from Arc UI's confirm morph and colour picker; written here for EffectDraft.
(() => {
'use strict';
const AR = document.documentElement.lang === 'ar', T = (en, ar) => AR ? ar : en;
const still = matchMedia('(prefers-reduced-motion:reduce)').matches, wait = ms => new Promise(r => setTimeout(r, ms));
const el = (tag, cls = '', txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt !== undefined) x.textContent = txt; return x; };
const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Shows a panel above everything, a dialog included, beside its owner. */
const float = (box, owner) => { box.setAttribute('popover', 'manual'); (owner.closest('dialog[open]') || document.body).append(box); box.showPopover?.(); };
/** Under the owner, or above it when there is no room; as wide as the owner at least. */
const under = (box, owner, gap = 6) => { const r = owner.getBoundingClientRect(), m = 10, down = innerHeight - r.bottom - gap - m, up = r.top - gap - m, h = box.scrollHeight, below = h <= down || down >= up;
  box.style.minWidth = r.width + 'px'; box.style.maxHeight = Math.max(120, Math.min(360, below ? down : up)) + 'px';
  const w = box.offsetWidth, rtl = getComputedStyle(owner).direction === 'rtl'; box.style.left = clamp(rtl ? r.right - w : r.left, m, Math.max(m, innerWidth - w - m)) + 'px';
  if (below) { box.style.top = r.bottom + gap + 'px'; box.style.bottom = 'auto'; } else { box.style.top = 'auto'; box.style.bottom = innerHeight - r.top + gap + 'px'; } box.dataset.side = below ? 'down' : 'up'; };
let openPanel = null;
const outside = (box, owner, shut) => { const out = e => { if (!box.contains(e.target) && !owner.contains(e.target)) shut(false); }, gone = e => { if (!box.contains(e.target)) shut(false); };
  document.addEventListener('pointerdown', out, true); addEventListener('scroll', gone, true); addEventListener('resize', gone); return () => { document.removeEventListener('pointerdown', out, true); removeEventListener('scroll', gone, true); removeEventListener('resize', gone); }; };

// ---------- dropdown lists: the <select> stays as it is, only the list it opens is ours (phones keep their own wheel) ----------
const TICK = '<path d="M5 12.500l4.500 4.500L19 7.500"/>';
function openList(sel) {
  if (openPanel) openPanel(false);
  const opts = [...sel.options], box = el('div', 'dd'), list = el('div', 'dd-l'), many = opts.length > 12; let at = sel.selectedIndex, typed = '', clear = 0;
  box.dir = getComputedStyle(sel).direction; list.setAttribute('role', 'listbox'); list.tabIndex = -1; list.setAttribute('aria-label', sel.getAttribute('aria-label') || sel.labels?.[0]?.querySelector('span')?.textContent || '');
  const rows = opts.map((o, i) => { const r = el('div', 'dd-i'); r.setAttribute('role', 'option'); r.id = 'dd-' + i; r.setAttribute('aria-selected', String(i === sel.selectedIndex)); if (o.disabled) r.setAttribute('aria-disabled', 'true'); r.hidden = o.hidden;
    if (o.dataset.c) { const d = el('i', 'dd-c'); d.style.background = o.dataset.c; r.append(d); }
    const t = el('span', '', o.textContent.trim()); t.dir = 'auto'; if (o.style.fontFamily) t.style.fontFamily = o.style.fontFamily; r.append(t); r.insertAdjacentHTML('beforeend', svg(TICK)); r.addEventListener('pointermove', () => go(i, false)); r.addEventListener('click', () => pick(i)); return r; });
  list.append(...rows);
  let find = null;
  if (many) { find = el('input', 'dd-f'); find.type = 'text'; find.placeholder = T('Search', 'دوّر'); find.setAttribute('aria-label', find.placeholder); box.append(find);
    find.addEventListener('input', () => { const q = find.value.trim().toLowerCase(); rows.forEach((r, i) => { r.hidden = !opts[i].textContent.toLowerCase().includes(q); }); const n = rows.findIndex(r => !r.hidden); if (n >= 0) go(n); }); }
  box.append(list);
  const can = i => rows[i] && !rows[i].hidden && !opts[i].disabled;
  const go = (i, show = true) => { if (!can(i)) return; rows[at]?.classList.remove('on'); at = i; rows[i].classList.add('on'); list.setAttribute('aria-activedescendant', rows[i].id); find?.setAttribute('aria-activedescendant', rows[i].id); if (show) rows[i].scrollIntoView({ block: 'nearest' }); };
  const by = d => { for (let i = at + d; i >= 0 && i < rows.length; i += d) if (can(i)) return go(i); };
  const pick = i => { if (!can(i)) return; const was = sel.selectedIndex; shut(true); if (i !== was) { sel.selectedIndex = i; for (const t of ['input', 'change']) sel.dispatchEvent(new Event(t, { bubbles: true })); } };
  box.addEventListener('keydown', e => { const k = e.key; e.stopPropagation();
    if (k === 'ArrowDown') by(1); else if (k === 'ArrowUp') by(-1); else if (k === 'Home' && !find) go(rows.findIndex((_, i) => can(i))); else if (k === 'End' && !find) go(rows.findLastIndex((_, i) => can(i)));
    else if (k === 'Enter' || k === ' ' && !find) pick(at); else if (k === 'Escape' || k === 'Tab') shut(true);
    else { if (!find && k.length === 1) { typed += k.toLowerCase(); clearTimeout(clear); clear = setTimeout(() => { typed = ''; }, 600); const i = opts.findIndex((o, n) => can(n) && o.textContent.trim().toLowerCase().startsWith(typed)); if (i >= 0) go(i); } return; }
    if (k !== 'Tab') e.preventDefault(); });
  float(box, sel); under(box, sel); sel.setAttribute('aria-expanded', 'true'); go(at); (find || list).focus({ preventScroll: true });
  const off = outside(box, sel, back => shut(back)), shut = back => { if (openPanel !== shut) return; openPanel = null; off(); sel.removeAttribute('aria-expanded'); box.classList.add('shut'); setTimeout(() => box.remove(), still ? 0 : 130); if (back) sel.focus({ preventScroll: true }); };
  openPanel = shut;
}
const listOf = e => { const s = e.target.closest?.('select'); return s && !s.multiple && !s.disabled && s.size < 2 ? s : null; };
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('mousedown', e => { const s = listOf(e); if (!s || e.button) return; e.preventDefault(); if (s.getAttribute('aria-expanded')) openPanel?.(true); else openList(s); });
  document.addEventListener('keydown', e => { const s = listOf(e); if (s && (e.key === ' ' || e.key === 'Enter' || (e.altKey && /^Arrow(Up|Down)$/.test(e.key)))) { e.preventDefault(); openList(s); } });
}

// ---------- two dates ----------
/** A button that opens a month and picks a range. The dates stay in the two inputs (YYYY-MM-DD, empty means open). */
function range(btn, from, to) {
  const loc = AR ? 'ar-EG-u-nu-latn' : 'en-GB', iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, of = v => v ? new Date(v + 'T00:00') : null, add = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const say = new Intl.DateTimeFormat(loc, { day: 'numeric', month: 'short' }), full = new Intl.DateTimeFormat(loc, { dateStyle: 'full' }), first = AR ? 6 : 1, lab = btn.querySelector('span');
  const write = () => { const a = of(from.value), b = of(to.value); lab.textContent = !a && !b ? T('Any date', 'أي تاريخ') : a && b ? (iso(a) === iso(b) ? say.format(a) : say.formatRange ? say.formatRange(a, b) : `${say.format(a)} – ${say.format(b)}`) : a ? T('From ', 'من ') + say.format(a) : T('Until ', 'لحد ') + say.format(b); btn.classList.toggle('set', !!(a || b)); };
  const save = (a, b) => { from.value = a ? iso(a) : ''; to.value = b ? iso(b) : ''; write(); from.dispatchEvent(new Event('change', { bubbles: true })); };
  write();
  btn.addEventListener('click', () => {
    if (btn.getAttribute('aria-expanded') === 'true') return openPanel?.(true); if (openPanel) openPanel(false);
    const today = of(iso(new Date())), box = el('div', 'cal'); let a = of(from.value), b = of(to.value), start = null, focus = b || a || today, view = new Date(focus.getFullYear(), focus.getMonth(), 1);
    box.dir = document.documentElement.dir || 'ltr'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', T('Choose dates', 'اختار التواريخ'));
    const quick = [[T('Today', 'النهاردة'), today, today], [T('Yesterday', 'امبارح'), add(today, -1), add(today, -1)], [T('Last 7 days', 'آخر 7 أيام'), add(today, -6), today], [T('Last 30 days', 'آخر 30 يوم'), add(today, -29), today], [T('Any date', 'أي تاريخ'), null, null]];
    box.innerHTML = `<div class="cal-q">${quick.map((q, i) => `<button type="button" data-q="${i}">${q[0]}</button>`).join('')}</div><div class="cal-m"><header><button type="button" data-mv="-1" aria-label="${T('Month before', 'الشهر اللي قبله')}">${svg('<path d="M14.500 6l-6 6 6 6"/>')}</button><b aria-live="polite"></b><button type="button" data-mv="1" aria-label="${T('Month after', 'الشهر اللي بعده')}">${svg('<path d="M9.500 6l6 6-6 6"/>')}</button></header>
      <div class="cal-w" aria-hidden="true">${[...Array(7)].map((_, i) => `<span>${new Intl.DateTimeFormat(loc, { weekday: 'narrow' }).format(new Date(2023, 0, 1 + (first + i) % 7))}</span>`).join('')}</div><div class="cal-g"></div></div>`;
    const grid = box.querySelector('.cal-g');
    const draw = (hover = null) => { box.querySelector('b').textContent = view.toLocaleDateString(loc, { month: 'long', year: 'numeric' }); box.querySelector('[data-mv="1"]').disabled = view.getFullYear() === today.getFullYear() && view.getMonth() === today.getMonth();
      let x = start || a, y = start ? hover || start : b; if (x && y && x > y) [x, y] = [y, x];
      const lead = (view.getDay() - first + 7) % 7, days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      grid.innerHTML = '<i></i>'.repeat(lead) + [...Array(days)].map((_, i) => { const d = new Date(view.getFullYear(), view.getMonth(), i + 1), s = iso(d), inn = x && y && d >= x && d <= y;
        return `<button type="button" data-d="${s}" class="${[inn && 'in', x && s === iso(x) && 'a', y && s === iso(y) && 'b', s === iso(today) && 'now'].filter(Boolean).join(' ')}" tabindex="${s === iso(focus) ? 0 : -1}" aria-label="${full.format(d)}"${d > today ? ' disabled' : ''}>${i + 1}</button>`; }).join(''); };
    const pickDay = d => { if (!start) { start = a = b = d; draw(); grid.querySelector(`[data-d="${iso(d)}"]`)?.focus(); return; } const [x, y] = start <= d ? [start, d] : [d, start]; save(x, y); shut(true); };
    grid.addEventListener('click', e => { const t = e.target.closest('[data-d]'); if (t) { focus = of(t.dataset.d); pickDay(focus); } });
    grid.addEventListener('pointerover', e => { const t = e.target.closest('[data-d]'); if (t && start) { const h = of(t.dataset.d); grid.querySelectorAll('[data-d]').forEach(n => { const d = of(n.dataset.d), [x, y] = start <= h ? [start, h] : [h, start]; n.classList.toggle('in', d >= x && d <= y); n.classList.toggle('a', +d === +x); n.classList.toggle('b', +d === +y); }); } });
    box.addEventListener('click', e => { const q = e.target.closest('[data-q]'), m = e.target.closest('[data-mv]'); if (q) { save(...quick[+q.dataset.q].slice(1)); shut(true); } if (m) { view = new Date(view.getFullYear(), view.getMonth() + +m.dataset.mv, 1); draw(); } });
    box.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') return shut(true); if (!e.target.dataset.d) return; const side = AR ? -1 : 1, n = { ArrowLeft: -side, ArrowRight: side, ArrowUp: -7, ArrowDown: 7 }[e.key]; if (!n) return; e.preventDefault(); const d = add(focus, n); if (d > today) return; focus = d; view = new Date(d.getFullYear(), d.getMonth(), 1); draw(d); grid.querySelector(`[data-d="${iso(d)}"]`).focus(); });
    draw(); float(box, btn); under(box, btn); box.style.maxHeight = 'none'; btn.setAttribute('aria-expanded', 'true');
    const off = outside(box, btn, back => shut(back)), shut = back => { if (openPanel !== shut) return; openPanel = null; off(); btn.setAttribute('aria-expanded', 'false'); box.classList.add('shut'); setTimeout(() => box.remove(), still ? 0 : 130); if (back) btn.focus({ preventScroll: true }); };
    openPanel = shut;
  });
  return write;
}

/**
 * The button turns into its own question, then a spinner, then the result (with Undo when it can be undone).
 * @param {HTMLElement} btn
 * @param {{ask:string, run:()=>Promise<unknown>|unknown, yes?:string, busy?:string, done?:string, undo?:()=>Promise<unknown>|unknown, after?:()=>void}} o
 * after() runs once the result has left, so a list redraws itself then.
 */
function confirmIn(btn, { ask, run, yes = T('Delete', 'احذف'), busy = T('Deleting', 'بيتحذف'), done = T('Deleted', 'اتحذف'), undo, after }) {
  if (btn.closest('.cf-host')) return;
  const host = el('span', 'cf-host'), pill = el('span', 'cf'), live = el('span', 'cf-live'), r = btn.getBoundingClientRect(), opened = performance.now();
  live.setAttribute('role', 'status'); pill.setAttribute('role', 'group');
  btn.replaceWith(host); host.append(btn, pill, live); host.style.cssText = `width:${r.width}px;height:${r.height}px`;
  pill.style.height = Math.max(36, r.height) + 'px'; pill.style.width = r.width + 'px';
  // it opens away from the nearer edge of the page
  const rtl = getComputedStyle(host).direction === 'rtl'; host.classList.toggle('end', (r.left + r.width / 2 > innerWidth / 2) !== rtl);
  let timer = 0, state = '';
  const face = (name, ...parts) => { state = name; const f = el('span', 'cf-face ' + name); f.append(...parts); pill.replaceChildren(f); pill.dataset.state = name;
    pill.style.width = Math.min(f.scrollWidth, innerWidth - 24) + 'px'; live.textContent = f.dataset.say || parts[0].textContent || ''; };
  const button = (txt, cls, fn) => { const b = el('button', cls, txt); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); fn(e); }); return b; };
  const close = async back => { clearTimeout(timer); document.removeEventListener('pointerdown', away, true); pill.style.width = r.width + 'px'; host.classList.add('shut'); await wait(still ? 0 : 190); if (host.isConnected) host.replaceWith(btn); if (back) btn.focus({ preventScroll: true }); };
  const away = e => { if (state === 'ask' && !host.contains(e.target)) close(false); };
  const spin = txt => face('busy', el('i', 'cf-spin'), el('span', '', txt));
  const go = async () => {
    spin(busy);
    try { await run(); } catch { face('bad', el('span', '', T('Could not finish', 'ما كملش')), button(T('Retry', 'حاول تاني'), 'cf-b', go), button(T('Close', 'اقفل'), 'cf-b', () => close(true))); return; }
    sound('trash'); const tick = el('i', 'cf-tick'); tick.innerHTML = svg('<path pathLength="1" d="M5 12.500l4.500 4.500L19 7.500"/>');
    const end = () => { document.removeEventListener('pointerdown', away, true); if (after) after(); else close(false); };
    if (!undo) { face('ok', tick, el('span', '', done)); timer = setTimeout(end, 900); return; }
    face('ok', tick, el('span', '', done), button(T('Undo', 'رجّعه'), 'cf-b', async () => { clearTimeout(timer); spin(T('Bringing it back', 'بيرجع')); await undo(); sound('undo'); close(true); }));
    timer = setTimeout(end, 5000);
  };
  pill.addEventListener('keydown', e => { if (e.key === 'Escape' && state === 'ask') { e.stopPropagation(); close(true); } });
  pill.addEventListener('click', e => e.stopPropagation());
  // the second half of a double click never says yes
  const sure = button(yes, 'cf-b yes', () => { if (performance.now() - opened > 280) go(); });
  face('ask', el('span', '', ask), button(T('Cancel', 'إلغاء'), 'cf-b', () => close(true)), sure);
  sure.focus({ preventScroll: true }); document.addEventListener('pointerdown', away, true);
  const idle = () => { clearTimeout(timer); timer = setTimeout(() => state === 'ask' && close(false), 8000); }; idle(); pill.addEventListener('pointermove', () => state === 'ask' && idle());
}

/**
 * A small window that asks for a line of text, a yes, or only says something.
 * @param {{title:string, text?:string, value?:string, input?:'text'|'number', yes?:string, max?:number, optional?:boolean, note?:boolean, danger?:boolean}} o
 * @returns {Promise<string|boolean|null>} the text, true, or null when it was closed
 */
function ask({ title, text = '', value = '', input = '', yes, max = 60, optional = false, note = false, danger = false }) {
  return new Promise(done => {
    const d = el('dialog', 'ask'), f = el('form'), h = el('h3', '', title), row = el('div', 'ask-row'), ok = el('button', 'ask-b yes' + (danger ? ' bad' : ''), yes || (note ? T('OK', 'تمام') : input ? T('Save', 'احفظ') : T('Continue', 'كمّل')));
    h.id = 'askT'; d.setAttribute('aria-labelledby', 'askT'); f.method = 'dialog'; f.noValidate = true; f.append(h); if (text) f.append(el('p', '', text));
    let i = null, out = null; if (input) { i = el('input'); i.type = input; i.value = value; i.maxLength = max; i.dir = 'auto'; i.setAttribute('aria-labelledby', 'askT'); if (input === 'number') i.min = 0; f.append(i); const can = () => { ok.disabled = !optional && !i.value.trim(); }; i.addEventListener('input', can); can(); }
    if (!note) { const no = el('button', 'ask-b', T('Cancel', 'إلغاء')); no.type = 'button'; no.addEventListener('click', () => d.close()); row.append(no); } row.append(ok); f.append(row); d.append(f); document.body.append(d);
    f.addEventListener('submit', e => { e.preventDefault(); if (ok.disabled) return; out = i ? i.value.trim() : true; d.close(); });
    d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => { setTimeout(() => d.remove(), 200); done(out); });
    d.showModal(); (i || ok).focus(); i?.select();
  });
}

// ---------- colour ----------
const hsv2rgb = ({ h, s, v }) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1)))); });
const rgb2hsv = ([r, g, b], keep = 0) => { r /= 255; g /= 255; b /= 255; const v = Math.max(r, g, b), d = v - Math.min(r, g, b);
  return { h: d ? (60 * (v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d) + 360) % 360 : keep, s: v ? d / v : 0, v }; };
const hex = rgb => '#' + rgb.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('').toUpperCase();
const lin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, gam = c => 255 * (c <= .0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - .055);
const toHsl = ([r, g, b]) => { const { h } = rgb2hsv([r, g, b]), M = Math.max(r, g, b) / 255, m = Math.min(r, g, b) / 255, l = (M + m) / 2; return [h, M === m ? 0 : (M - m) / (1 - Math.abs(2 * l - 1)), l]; };
const fromHsl = (h, s, l) => [0, 8, 4].map(n => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))); });
const toOk = rgb => { const [r, g, b] = rgb.map(lin), L = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), M = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), S = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b),
  A = 1.9779984951 * L - 2.428592205 * M + .4505937099 * S, B = .0259040371 * L + .7827717662 * M - .808675766 * S, c = Math.hypot(A, B); return [.2104542553 * L + .793617785 * M - .0040720468 * S, c, c < 1e-4 ? 0 : (Math.atan2(B, A) * 180 / Math.PI + 360) % 360]; };
const fromOk = (l, c, h) => { const a = c * Math.cos(h * Math.PI / 180), b = c * Math.sin(h * Math.PI / 180), L = (l + .3963377774 * a + .2158037573 * b) ** 3, M = (l - .1055613458 * a - .0638541728 * b) ** 3, S = (l - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * L - 3.3077115913 * M + .2309699292 * S, -1.2684380046 * L + 2.6097574011 * M - .3413193965 * S, -.0041960863 * L - .7034186147 * M + 1.707614701 * S].map(x => gam(clamp(x, 0, 1))); };
/** @param {string} t hex, rgb(), hsl() or oklch() @returns {number[]|null} red, green and blue */
function parse(t) {
  t = t.trim().toLowerCase(); let m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  if (m) { const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join('') : m[1]; return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
  m = /^(rgb|hsl|oklch)a?\(([^)]*)\)$/.exec(t); if (!m) return null;
  const raw = m[2].split(/[\s,/]+/).filter(Boolean), n = raw.map(parseFloat); if (n.length < 3 || n.slice(0, 3).some(Number.isNaN)) return null;
  if (m[1] === 'rgb') return n.slice(0, 3).map(x => clamp(x, 0, 255));
  if (m[1] === 'hsl') return fromHsl((n[0] % 360 + 360) % 360, clamp(n[1], 0, 100) / 100, clamp(n[2], 0, 100) / 100);
  return fromOk(clamp(raw[0].endsWith('%') ? n[0] / 100 : n[0], 0, 1), clamp(n[1], 0, .4), n[2]);
}
const r1 = (x, d = 0) => +x.toFixed(d);
const FORMATS = { HEX: hex, RGB: c => `rgb(${c.map(Math.round).join(' ')})`, HSL: c => { const [h, s, l] = toHsl(c); return `hsl(${r1(h)} ${r1(s * 100)}% ${r1(l * 100)}%)`; }, OKLCH: c => { const [l, k, h] = toOk(c); return `oklch(${r1(l, 3)} ${r1(k, 3)} ${r1(h, 1)})`; } };
const lum = c => { const [r, g, b] = c.map(lin); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const kept = () => { try { return JSON.parse(localStorage.getItem('ed-swatches') || '[]').filter(c => /^#[0-9A-F]{6}$/.test(c)).slice(0, 7); } catch { return []; } };
const keep = l => { try { localStorage.setItem('ed-swatches', JSON.stringify(l)); } catch { /* this browser keeps nothing */ } };
let panel = null, fmt = 'HEX';

/**
 * Opens the picker beside a colour input. The input gets 'input' while the colour moves and 'change' when it is let go,
 * as from the browser's own picker. find() returns the input again after a redraw.
 * @param {HTMLInputElement} input @param {{find?:()=>HTMLInputElement|null, on?:string, used?:string[]}} o on: the colour behind it
 */
function color(input, { find = () => input, on = '', used = [] } = {}) {
  if (panel) panel.shut();
  let c = rgb2hsv(parse(input.value) || [0, 0, 0]), dirty = false;
  const box = el('div', 'cp'), back = on && parse(on); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', input.getAttribute('aria-label') || input.closest('label')?.textContent.trim() || T('Colour', 'اللون'));
  box.dir = document.documentElement.dir || 'ltr';
  box.innerHTML = `<div class="cp-area" dir="ltr"><button type="button" class="cp-dot" role="slider" aria-label="${T('Saturation and brightness', 'التشبع والسطوع')}"></button></div>
<div class="cp-line">${window.EyeDropper ? `<button type="button" class="cp-ib" data-eye aria-label="${T('Pick from the screen', 'خد لون من الشاشة')}" title="${T('Pick from the screen', 'خد لون من الشاشة')}">${svg('<path d="M13 7l4 4M5 19l1-4 8-8 3 3-8 8zM14 7l2.500-2.500a2.100 2.100 0 0 1 3 3L17 10"/>')}</button>` : ''}<div class="cp-hue" dir="ltr"><button type="button" class="cp-dot" role="slider" aria-label="${T('Hue', 'درجة اللون')}" aria-valuemin="0" aria-valuemax="360"></button></div></div>
<div class="cp-line"><button type="button" class="cp-fmt" data-fmt aria-label="${T('Change the format', 'غيّر الصيغة')}"></button><input class="cp-in" dir="ltr" spellcheck="false" autocomplete="off" aria-label="${T('Colour value', 'قيمة اللون')}"></div>
${back ? `<div class="cp-con"><span class="cp-aa" style="background:${on}">Aa</span><b></b><span></span></div>` : ''}
<div class="cp-sw" role="group" aria-label="${T('Saved colours', 'ألوان محفوظة')}"></div>`;
  float(box, input);
  const $ = s => box.querySelector(s), area = $('.cp-area'), dot = $('.cp-area .cp-dot'), hue = $('.cp-hue'), hd = $('.cp-hue .cp-dot'), txt = $('.cp-in');
  const rgb = () => hsv2rgb(c);
  const send = type => { const i = find(); if (!i) return; if (type === 'input') i.value = hex(rgb()).toLowerCase(); i.dispatchEvent(new Event(type, { bubbles: true })); };
  const draw = (typing = false) => { const v = rgb(), h = hex(v);
    box.style.setProperty('--c', h); box.style.setProperty('--h', hex(hsv2rgb({ h: c.h, s: 1, v: 1 })));
    dot.style.left = c.s * 100 + '%'; dot.style.top = (1 - c.v) * 100 + '%'; hd.style.left = c.h / 3.6 + '%'; hd.setAttribute('aria-valuenow', Math.round(c.h));
    dot.setAttribute('aria-valuenow', Math.round(c.s * 100)); dot.setAttribute('aria-valuetext', T(`saturation ${Math.round(c.s * 100)}%, brightness ${Math.round(c.v * 100)}%`, `تشبع ${Math.round(c.s * 100)}%، سطوع ${Math.round(c.v * 100)}%`));
    if (!typing) { txt.value = FORMATS[fmt](v); txt.classList.remove('bad'); } $('[data-fmt]').textContent = fmt;
    if (back) { const k = contrast(v, back); $('.cp-aa').style.color = h; $('.cp-con b').textContent = k.toFixed(1) + ' : 1'; $('.cp-con>span:last-child').textContent = k >= 7 ? T('Very easy to read', 'سهل جدًا في القراءة') : k >= 4.5 ? T('Easy to read', 'سهل في القراءة') : k >= 3 ? T('For large text only', 'للكلام الكبير بس') : T('Hard to read', 'صعب في القراءة'); } };
  const change = (next, typing) => { c = { ...c, ...next }; dirty = true; draw(typing); send('input'); };
  const done = () => { if (dirty) { dirty = false; send('change'); } };
  const swatches = () => { const s = $('.cp-sw'), l = kept(); s.replaceChildren();
    for (const [h, mine] of [...l.map(x => [x, 1]), ...used.filter(x => !l.includes(x)).slice(0, 7 - l.length).map(x => [x, 0])]) { const b = el('button', 'cp-s'); b.type = 'button'; b.style.background = h; b.dataset.c = h; b.setAttribute('aria-label', h); b.title = mine ? h + T(' · Delete key removes it', ' · زر Delete بيشيله') : h; s.append(b);
      b.addEventListener('click', () => { change(rgb2hsv(parse(h), c.h)); done(); });
      if (mine) b.addEventListener('keydown', e => { if (e.key === 'Delete' || e.key === 'Backspace') { keep(kept().filter(x => x !== h)); swatches(); $('.cp-add').focus(); } }); }
    const add = el('button', 'cp-s cp-add'); add.type = 'button'; add.innerHTML = svg('<path d="M12 6v12M6 12h12"/>'); add.setAttribute('aria-label', T('Save this colour', 'احفظ اللون ده')); add.title = T('Save this colour', 'احفظ اللون ده');
    add.addEventListener('click', () => { const h = hex(rgb()); keep([h, ...kept().filter(x => x !== h)].slice(0, 7)); swatches(); $('.cp-add').focus({ preventScroll: true }); }); s.append(add); };
  const drag = (node, thumb, fn) => node.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); node.setPointerCapture(e.pointerId); thumb.focus({ preventScroll: true }); node.classList.add('on');
    const at = ev => { const r = node.getBoundingClientRect(); fn(clamp((ev.clientX - r.left) / r.width, 0, 1), clamp((ev.clientY - r.top) / r.height, 0, 1)); }; at(e);
    const up = () => { node.classList.remove('on'); node.removeEventListener('pointermove', at); done(); }; node.addEventListener('pointermove', at); node.addEventListener('lostpointercapture', up, { once: true }); });
  drag(area, dot, (x, y) => change({ s: x, v: 1 - y })); drag(hue, hd, x => change({ h: Math.min(359.99, x * 360) }));
  const keys = (n, fn) => { n.addEventListener('keydown', e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d) return; e.preventDefault(); fn(...d.map(v => v * (e.shiftKey ? 10 : 1))); }); n.addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) done(); }); };
  keys(dot, (x, y) => change({ s: clamp(c.s + x / 100, 0, 1), v: clamp(c.v + y / 100, 0, 1) })); keys(hd, (x, y) => change({ h: clamp(c.h + x + y, 0, 359.99) }));
  $('[data-fmt]').addEventListener('click', () => { const k = Object.keys(FORMATS); fmt = k[(k.indexOf(fmt) + 1) % k.length]; draw(); });
  $('[data-eye]')?.addEventListener('click', async () => { try { const r = await new window.EyeDropper().open(); change(rgb2hsv(parse(r.sRGBHex) || rgb(), c.h)); done(); } catch { /* closed without a pick */ } });
  txt.addEventListener('input', () => { const p = parse(txt.value); txt.classList.toggle('bad', !p); if (p) change(rgb2hsv(p, c.h), true); });
  txt.addEventListener('change', () => { if (!txt.classList.contains('bad')) { done(); draw(); } }); txt.addEventListener('focus', () => txt.select());
  const place = () => { const i = find(); if (!i) return shut(); const r = i.getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight, m = 12;
    let x = r.left - w - m; if (x < m) x = r.right + m; if (x + w > innerWidth - m) x = clamp(r.left, m, innerWidth - w - m);
    let y = clamp(r.top - 40, m, Math.max(m, innerHeight - h - m)); if (x < r.right && x + w > r.left) y = r.bottom + 8 + h < innerHeight ? r.bottom + 8 : Math.max(m, r.top - h - 8);
    box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.transformOrigin = `${clamp(r.left + r.width / 2 - x, 0, w)}px ${clamp(r.top + r.height / 2 - y, 0, h)}px`; };
  const out = e => { if (!box.contains(e.target) && e.target !== find()) shut(); };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); shut(); find()?.focus({ preventScroll: true }); } };
  const shut = () => { if (panel !== me) return; panel = null; done(); document.removeEventListener('pointerdown', out, true); removeEventListener('resize', place); box.inert = true; box.classList.add('shut'); setTimeout(() => box.remove(), still ? 0 : 160); };
  const me = panel = { shut };
  draw(); swatches(); place(); dot.focus({ preventScroll: true });
  document.addEventListener('pointerdown', out, true); box.addEventListener('keydown', esc); addEventListener('resize', place);
}

// ---------- a few quiet sounds ----------
/**
 * EDSound('pop' | 'back' | 'send' | 'done' | 'trash' | 'undo' | 'sign'). Each is worked out here in a moment, no file. All
 * from one scale (D, E, F sharp, A, B), so they sit together. Silent until the person has touched the page, when the
 * tab is hidden, and when Preferences > Sounds is off.
 */
let ac = null, bus = null, spoke = 0;
const NOTE = { d4: 293.66, a4: 440, b4: 493.88, d5: 587.33, e5: 659.26, fs5: 739.99, a5: 880, b5: 987.77, d6: 1174.66, fs6: 1479.98 };
const tone = (f, at, len, g, { to = f, type = 'sine', ring = 0 } = {}) => { const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len * .6);
  a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(a).connect(bus); o.start(t); o.stop(t + len + .02); if (ring) tone(f * 2.76, at, len * .35, g * ring); };
const air = (at, len, g, from, to) => { const t = ac.currentTime + at, n = Math.ceil(ac.sampleRate * len), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + len * .35); a.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(f).connect(a).connect(bus); s.start(t); };
const SOUND = {
  pop() { [NOTE.d5, NOTE.fs5, NOTE.a5, NOTE.d6].forEach((f, i) => tone(f * .72, i * .045, .13, .11 - i * .012, { to: f })); },
  back() { [NOTE.a5, NOTE.d5].forEach((f, i) => tone(f, i * .05, .11, .07, { to: f * .8 })); },
  send() { air(0, .2, .05, 700, 4200); tone(NOTE.a4, .02, .16, .06, { to: NOTE.a5 }); },
  done() { tone(NOTE.a5, 0, .5, .07, { ring: .3 }); tone(NOTE.d6, .09, .8, .075, { ring: .25 }); },
  trash() { air(0, .16, .07, 2600, 420); tone(NOTE.d4, .05, .16, .1, { to: 150 }); },
  undo() { tone(NOTE.d5, 0, .14, .07); tone(NOTE.a5, .07, .3, .07, { ring: .2 }); },
  sign() { [NOTE.d5, NOTE.a5, NOTE.d6, NOTE.fs6].forEach((f, i) => tone(f, i * .085, 1.1 - i * .1, .07, { ring: .25 })); },
};
function sound(name) {
  if (!SOUND[name] || document.hidden || window.EDPrefs?.sound?.() === false || !navigator.userActivation?.hasBeenActive || performance.now() - spoke < 60) return;
  try { if (!ac) { ac = new AudioContext(); const c = ac.createDynamicsCompressor(), g = ac.createGain(); g.gain.value = .75; bus = g; g.connect(c).connect(ac.destination); }
    spoke = performance.now(); ac.resume().then(() => SOUND[name]()).catch(() => {}); } catch { /* no sound here */ }
}
window.EDSound = sound;

// ---------- the liquid Create button: the shapes melt in their own layer, the icons and words stay sharp above it ----------
document.querySelectorAll('[data-goo]').forEach(g => {
  const b = g.querySelector('[data-goo-btn]'), items = [...g.querySelectorAll('.goo-i')].reverse();
  const set = on => { g.classList.toggle('open', on); b.setAttribute('aria-expanded', String(on)); items.forEach(i => { i.tabIndex = on ? 0 : -1; }); };
  set(false);
  b.addEventListener('click', e => { e.stopPropagation(); const on = !g.classList.contains('open'); set(on); sound(on ? 'pop' : 'back'); });
  document.addEventListener('click', e => { if (!g.contains(e.target)) set(false); });
  g.addEventListener('keydown', e => { if (!g.classList.contains('open')) return;
    if (e.key === 'Escape') { set(false); b.focus(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const all = [b, ...items], i = all.indexOf(document.activeElement); all[(i + (e.key === 'ArrowUp' ? 1 : all.length - 1)) % all.length].focus(); } });
});

window.EDUI = { confirm: confirmIn, color, range, list: openList, ask, parse, formats: FORMATS, contrast };
})();
