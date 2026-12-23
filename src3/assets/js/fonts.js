// Draft Fonts — browsing, family pages, packs, foundries, web projects and added fonts, in English and Arabic.
(() => {
'use strict';
const F = window.EDF_FONTS || [], PACKS = window.EDF_PACKS || [];
const AR = document.documentElement.lang === 'ar';
document.body.dataset.router = '1';
const $ = s => document.querySelector(s), view = $('#main');
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const byName = n => F.find(f => f.n === n);
const slug = n => { const f = byName(n); return f?.id ? 'by-' + f.id.slice(0, 12) : n.toLowerCase().replace(/[^a-z0-9]+/g, '-'); }; // a family somebody gave can have an Arabic name
const T = (en, ar) => AR ? ar : en;
const N = n => n; // Western digits on both languages, like the rest of the site
const CLS = { 'Sans serif': 'بلا تذييل', 'Serif': 'بتذييل', 'Slab serif': 'تذييل مربع', 'Display': 'للعناوين', 'Script': 'خط يد منساب', 'Handwritten': 'كتابة يدوية', 'Monospaced': 'ثابت العرض', 'Naskh': 'نسخ', 'Kufi': 'كوفي' };
const LANG = { Latin: 'اللاتينية', Arabic: 'العربية', Japanese: 'اليابانية' };
const TAG = { arabic: 'عربي', headlines: 'عناوين', interface: 'واجهات', editorial: 'تحريري', condensed: 'ضيق', 'film titles': 'عناوين أفلام', calligraphy: 'خط عربي', code: 'برمجة', retro: 'كلاسيكي', book: 'كتب' };
const WID = { Narrow: 'ضيق', Normal: 'عادي', Wide: 'عريض' }, CON = { Low: 'منخفض', Medium: 'متوسط', High: 'عالٍ' };
const cl = c => T(c, CLS[c] || c), lg = l => T(l, LANG[l] || l), tg = t => T(t, TAG[t] || t);
const WN = { 100: ['Thin', 'رفيع جدًا'], 200: ['ExtraLight', 'خفيف جدًا'], 300: ['Light', 'خفيف'], 400: ['Regular', 'عادي'], 500: ['Medium', 'متوسط'], 600: ['SemiBold', 'شبه عريض'], 700: ['Bold', 'عريض'], 800: ['ExtraBold', 'عريض جدًا'], 900: ['Black', 'أسود'] };
const wn = w => (WN[w] || [w, w])[AR ? 1 : 0];
const styles = n => AR ? `${N(n)} ${n === 1 ? 'وزن' : n === 2 ? 'وزنان' : n <= 10 ? 'أوزان' : 'وزنًا'}` : `${n} ${n === 1 ? 'style' : 'styles'}`;
const fams = n => AR ? `${N(n)} ${n === 1 ? 'عائلة' : n === 2 ? 'عائلتان' : n <= 10 ? 'عائلات' : 'عائلة'}` : `${n} ${n === 1 ? 'family' : 'families'}`;
const SAMPLE = { Latin: 'Every effect starts as a draft.', Arabic: 'كل أثرٍ يبدأ بمسودة', Japanese: '光と影の物語' };
const ico = { plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>', code: '<path d="M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>', grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', list: '<path d="M4 6h16M4 12h16M4 18h16"/>', trash: '<path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/>', copy: '<path d="M8 8h11v11H8z"/><path d="M5 16V5h11"/>' };
const I = (k, s = 18) => `<svg class="icon" style="width:${s}px;height:${s}px" viewBox="0 0 24 24" aria-hidden="true">${ico[k]}</svg>`;

// one visitor's added fonts and web projects, kept in this browser
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let added = store.get('edf.added', []), projects = store.get('edf.projects', []);
const isAdded = n => added.includes(n);
const toast = t => { const el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200); };
const toggleAdd = n => { if (isAdded(n)) { added = added.filter(x => x !== n); toast(T(`${n} removed`, `أُزيل ${n}`)); } else { added.push(n); toast(T(`${n} added to your apps`, `أُضيف ${n} إلى تطبيقاتك`)); } store.set('edf.added', added); };

// load a self-hosted preview family the first time it is shown (no Google Fonts at runtime)
const loaded = new Set();
const load = f => { if (!f || loaded.has(f.n)) return; loaded.add(f.n); if (f.id) { host.load(f); return; } const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `/assets/css/font-previews/${slug(f.n)}.css`; document.head.appendChild(l); };
const ff = f => `font-family:'${f.n}',${f.cls === 'Serif' || f.cls === 'Naskh' ? 'serif' : 'sans-serif'}`;
const sampleFor = (f, own) => own || (AR && f.lang.includes('Arabic') ? SAMPLE.Arabic : f.lang[0] === 'Arabic' ? SAMPLE.Arabic : f.lang[0] === 'Japanese' ? SAMPLE.Japanese : SAMPLE.Latin);
const dirFor = (f, own) => /[\u0600-\u06FF]/.test(sampleFor(f, own)) ? 'rtl' : 'ltr';
const seen = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { load(byName(e.target.dataset.f)); seen.unobserve(e.target); } }), { rootMargin: '300px' });
// Text selection takes the 19 app colours in turn, so every family selects in its own colour.
const SEL = ['#F0A34A', '#D65BFF', '#39C9D6', '#2FB983', '#2A9DF4', '#F3743F', '#E86DB1', '#978DA7', '#9DB4FF', '#9EEB50', '#D2BC8E', '#C98B6B', '#A5A34C', '#FAB7F3', '#F2CF24', '#62E8C0', '#F8D5CF', '#FF5A4E', '#E4F25A'];
const paintSel = el => {
  const n = el.dataset.f || el.dataset.family, i = F.findIndex(f => f.n === n);
  if (i < 0) return;
  const bg = SEL[i % SEL.length], [r, g, b] = [1, 3, 5].map(k => parseInt(bg.slice(k, k + 2), 16) / 255);
  const lum = .2126 * r + .7152 * g + .0722 * b;
  el.style.setProperty('--sel', bg);
  el.style.setProperty('--sel-ink', lum > .52 ? '#0b0b0d' : '#fff');
};
const paintRange = el => { const min = +el.min || 0, max = +el.max || 100; el.style.setProperty('--fill', ((+el.value - min) / (max - min) * 100) + '%'); };
const watch = () => { view.querySelectorAll('[data-f],[data-family]').forEach(el => { paintSel(el); if (el.dataset.f) seen.observe(el); }); view.querySelectorAll('.range input').forEach(paintRange); };

// A specimen poster for the shelves: one family, set in itself, with art direction — giant cropped glyphs,
// a weight waterfall, duotone photos, split colour fields. Six layouts, picked by the family's name so a family
// always gets the same poster. Colours come in tuned pairs from the EffectDraft palette.
const PHOTO_BASE = (() => { const l = document.querySelector('link[href*="fonts.css"]'); return l ? l.href.replace(/css\/fonts\.css.*$/, 'img/photos/') : '/assets/img/photos/'; })();
const PAL = [ // field, ink, second field
  ['#7C6CFF', '#F4F1FF', '#2A1F6E'], ['#FF5A4E', '#FFF1E6', '#7A1710'], ['#E4F25A', '#141A05', '#9DB4FF'], ['#0E2C3A', '#39C9D6', '#F8D5CF'],
  ['#F0A34A', '#2A1406', '#FFF1E6'], ['#1B1240', '#D65BFF', '#F4F1FF'], ['#2FB983', '#04241A', '#E4F25A'], ['#F8D5CF', '#5A1D10', '#FF5A4E']];
const hashN = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const GLYPH = { Latin: 'Ag', Arabic: 'عـ', Japanese: '永' };
const LINE = { Latin: 'The quick brown fox jumps over the lazy dog', Arabic: 'نص حكيم له سر قاطع وذو شأن عظيم', Japanese: 'いろはにほへと ちりぬるを' };
function poster(f) {
  if (f.cover) return `<div class="poster ps-cover"><img src="${esc(f.cover)}" alt="" loading="lazy"></div>`;
  const script = f.lang[0] === 'Arabic' || (AR && f.lang.includes('Arabic')) ? 'Arabic' : f.lang[0] === 'Japanese' ? 'Japanese' : 'Latin';
  const h = hashN(f.n), v = h % 6, [bg, ink, bg2] = PAL[(h >>> 3) % PAL.length], dir = script === 'Arabic' ? 'rtl' : 'ltr';
  const st = ff(f), name = script === 'Latin' ? f.n : sampleFor(f);
  const size = (txt, max, width) => Math.max(20, Math.min(max, Math.floor(width / (Math.max(3, [...txt].length) * 0.6))));
  const ws = [...new Set(f.w)].sort((a, b) => a - b), wLo = ws[0] || 400, wHi = ws[ws.length - 1] || 700, wMid = ws[Math.floor(ws.length / 2)] || 500;
  const photo = ['cat', 'coffee', 'rocket', 'sky'][(h >>> 5) % 4];
  const nm = (txt, px, css = '') => `<span class="ps-name" dir="${dir}" style="${st};font-size:${px}px;${css}">${esc(txt)}</span>`;
  const by = col => `<span class="ps-by" style="color:${col}">${esc(f.by)}</span>`;
  // A: a giant glyph pair cropped off the corner, the name set small and exact in the opposite corner
  if (v === 0) return `<div class="poster ps-glyph" style="background:${bg};color:${ink}"><span class="ps-giant" dir="${dir}" style="${st};font-weight:${wHi};color:color-mix(in srgb,${ink} 16%,${bg})">${GLYPH[script]}</span>
    ${nm(name, size(name, 30, 220), `font-weight:${wMid}`)}${by(ink)}</div>`;
  // B: duotone photo, the family large over it
  if (v === 1) return `<div class="poster ps-duo" style="background:${bg}"><img src="${PHOTO_BASE}${photo}.jpg" alt="" loading="lazy"><span class="ps-tint" style="background:${bg2}"></span>
    ${nm(name, size(name, 48, 400), `font-weight:${wHi};color:#fff`)}${by('#ffffffd9')}</div>`;
  // C: a weight waterfall, each line one weight heavier, bleeding off the edge
  if (v === 2) return `<div class="poster ps-fall" style="background:${bg};color:${ink}">${[wLo, wMid, wHi].map((w, i) => `<span class="ps-row" dir="${dir}" style="${st};font-weight:${w};opacity:${.45 + i * .27}">${esc(name)}</span>`).join('')}${by(ink)}</div>`;
  // D: split colour fields, the glyph on the narrow one, the line of text on the wide one
  if (v === 3) return `<div class="poster ps-split" style="background:${bg};color:${ink}"><span class="ps-field" style="background:${bg2}"><span class="ps-mid" style="${st};font-weight:${wHi};color:${bg}">${GLYPH[script].slice(0, 1)}</span></span>
    <span class="ps-col">${nm(name, size(name, 22, 220), `font-weight:${wHi};white-space:normal`)}<span class="ps-line" dir="${dir}" style="${st};font-weight:${wLo}">${esc(LINE[script])}</span></span></div>`;
  // E: a sentence set as a text block, justified to the frame, with the family name as the signature
  if (v === 4) return `<div class="poster ps-text" style="background:linear-gradient(160deg,${bg} 0%,${bg} 60%,${bg2} 140%);color:${ink}"><span class="ps-para" dir="${dir}" style="${st};font-weight:${wMid}">${esc(LINE[script])}</span>
    <span class="ps-sig" style="${st};font-weight:${wHi}">${esc(f.n)}</span></div>`;
  // F: a disc of colour cropping a single huge letter, the name sitting on its edge
  return `<div class="poster ps-disc" style="background:${bg2};color:${ink}"><span class="ps-circle" style="background:${bg}"><span style="${st};font-weight:${wHi}">${GLYPH[script].slice(0, 1)}</span></span>
    ${nm(name, size(name, 28, 200), `font-weight:${wMid};max-width:62%;white-space:normal`)}${by(ink)}</div>`;
}
const card = (f, own, size) => `<article class="fcard" data-f="${esc(f.n)}" data-open="${slug(f.n)}" tabindex="0" aria-label="${esc(f.n)}">
<div class="top"><div><b>${esc(f.n)}</b><small><bdi>${esc(f.by)}</bdi> · ${styles(f.w.length)}${f.vf ? ' · ' + T('Variable', 'متغير') : ''}</small></div>
<button class="ib" data-web="${esc(f.n)}" aria-label="${T('Add to a web project', 'أضف إلى مشروع ويب')}: ${esc(f.n)}" title="${T('Add to a web project', 'أضف إلى مشروع ويب')}">${I('code')}</button>
<button class="ib" data-add="${esc(f.n)}" aria-pressed="${isAdded(f.n)}" aria-label="${isAdded(f.n) ? T('Remove', 'إزالة') : T('Add', 'إضافة')} ${esc(f.n)}" title="${isAdded(f.n) ? T('Added', 'مضاف') : T('Add family', 'أضف العائلة')}">${I(isAdded(f.n) ? 'check' : 'plus')}</button></div>
${poster(f)}<div class="spec" dir="${dirFor(f, own)}" style="${ff(f)};${size ? `--fs:${size}px` : ''}">${esc(sampleFor(f, own))}</div>
<span class="tag">${esc(cl(f.cls))} · ${esc(f.lang.map(lg).join(T(', ', '، ')))}</span></article>`;


// ---------- views ----------
const V = {};
V[''] = () => {
  // on the Arabic page, Arabic families come first on every shelf and get a shelf of their own at the top
  const arFirst = list => AR ? [...list.filter(f => f.lang.includes('Arabic')), ...list.filter(f => !f.lang.includes('Arabic'))] : list;
  const shelf = (id, t, d) => `<section class="shelf"><div class="shelf-head"><div><h2>${t}</h2><p>${d}</p></div><a href="#browse"${id === 'arabic' ? ' data-lang="Arabic"' : ''}>${T('View all', 'عرض الكل')}</a></div><div class="rail">${arFirst(F.filter(f => id === 'arabic' ? f.lang.includes('Arabic') : f.shelf === id)).map(f => card(f)).join('')}</div></section>`;
  const sugg = AR ? [['arabic', 'عربي'], ['film titles', 'عناوين أفلام'], ['editorial', 'تحريري'], ['condensed', 'ضيق'], ['Khaled Hosny', 'خالد حسني'], ['code', 'برمجة']] : [['arabic', 'arabic'], ['film titles', 'film titles'], ['editorial', 'editorial'], ['condensed', 'condensed'], ['Khaled Hosny', 'Khaled Hosny'], ['code', 'code']];
  return `<section class="fx-hero wrap"><h1>${T('Find the perfect font.', 'اعثر على الخط المثالي.')}</h1><p class="lead">${T(`${F.length} families in Arabic, Latin and Japanese, ready in every EffectDraft app and on the web.`, `${N(F.length)} عائلة خطوط بالعربية واللاتينية واليابانية، جاهزة في كل تطبيقات EffectDraft وعلى الويب.`)}</p>
<form class="search" id="homeSearch" role="search">${I('search', 22)}<input id="homeQ" type="search" placeholder="${T('Search fonts, designers and tags', 'ابحث عن خط أو مصمم أو وسم')}" aria-label="${T('Search fonts', 'ابحث عن الخطوط')}"></form>
<div class="sugg"><span>${T('Try', 'جرّب')}</span>${sugg.map(([q, n]) => `<button class="pill" data-q="${esc(q)}">${esc(n)}</button>`).join('')}</div></section>
<div class="wrap">${AR ? shelf('arabic', 'خطوط عربية', 'عائلات بتكتب عربي، من الكوفي للنسخ للحديث') : ''}${shelf('new', T('New releases', 'أحدث الإصدارات'), T('The latest families in Draft Fonts', 'أحدث العائلات في مكتبة الخطوط'))}${shelf('trending', T('Trending now', 'الرائج الآن'), T('What creators are adding this month', 'ما يضيفه المبدعون هذا الشهر'))}${shelf('gems', T('Hidden gems', 'جواهر مخفية'), T('Quality families you may have missed', 'عائلات مميزة ربما فاتتك'))}
<section class="shelf"><div class="shelf-head"><div><h2>${T('Explore by language', 'استكشف حسب اللغة')}</h2></div></div><div class="langs">
<a href="#browse" data-lang="Arabic"><span class="big" style="font-family:'Reem Kufi',sans-serif" dir="rtl" data-f="Reem Kufi">أبجد</span><b>${lg('Arabic')}</b><span class="tag">${fams(F.filter(f => f.lang.includes('Arabic')).length)}</span></a>
<a href="#browse" data-lang="Latin"><span class="big" style="font-family:'Fraunces',serif" data-f="Fraunces" dir="ltr">Aa</span><b>${lg('Latin')}</b><span class="tag">${fams(F.filter(f => f.lang.includes('Latin')).length)}</span></a>
<a href="#browse" data-lang="Japanese"><span class="big" style="font-family:'Noto Serif JP',serif" data-f="Noto Serif JP">文字</span><b>${lg('Japanese')}</b><span class="tag">${fams(F.filter(f => f.lang.includes('Japanese')).length)}</span></a></div></section>
<section class="shelf"><div class="shelf-head"><div><h2>${T('Simplified licensing', 'ترخيص بسيط')}</h2><p>${T('Every family can be used for personal and commercial work.', 'كل العائلات يمكن استخدامها في الأعمال الشخصية والتجارية.')}</p></div></div><div class="lic">
<div><b>${T('Design projects', 'مشاريع التصميم')}</b><span>${T('Images, video, print and logos.', 'الصور والفيديو والطباعة والشعارات.')}</span></div><div><b>${T('Websites', 'المواقع')}</b><span>${T('Add any family to a web project with one line of code.', 'أضف أي عائلة إلى مشروع ويب بسطر كود واحد.')}</span></div>
<div><b>PDF</b><span>${T('Embed fonts in PDFs for viewing and printing.', 'ضمّن الخطوط في ملفات PDF للعرض والطباعة.')}</span></div><div><b>${T('Video and broadcast', 'الفيديو والبث')}</b><span>${T('Titles and captions for any video.', 'العناوين والترجمة لأي فيديو.')}</span></div></div></section></div>`;
};

const S = { q: '', cls: [], lang: '', w: '', width: '', con: '', vf: false, text: '', size: 34, sort: 'featured', layout: 'grid', tag: '' };
const SORTS = () => [['featured', T('Featured', 'المميز'), '#D65BFF'], ['name', T('Name', 'الاسم'), '#39C9D6'], ['styles', T('Most styles', 'الأكثر أوزانًا'), '#F0A34A']];
V.browse = () => {
  const classes = [...new Set(F.map(f => f.cls))], tags = Object.keys(TAG);
  const radios = (name, opts) => opts.map(o => `<label><input type="radio" name="${name}" value="${esc(o[0])}" ${S[name] === o[0] ? 'checked' : ''}>${esc(o[1])}</label>`).join('');
  return `<div class="tools"><div class="wrap">
<label class="field">${I('search')}<input id="q" type="search" placeholder="${T('Search fonts', 'ابحث عن الخطوط')}" value="${esc(S.q)}" aria-label="${T('Search fonts', 'ابحث عن الخطوط')}"></label>
<label class="field sample-field"><input id="text" placeholder="${T('Type your own sample text', 'اكتب جملتك للتجربة')}" value="${esc(S.text)}" aria-label="${T('Sample text', 'نص التجربة')}"></label>
<label class="range">${T('Size', 'المقاس')}<input id="size" type="range" min="16" max="96" value="${S.size}" aria-label="${T('Sample size', 'مقاس التجربة')}"><span id="sizeV" dir="ltr">${N(S.size)} px</span></label>
<button type="button" class="filt" id="filt" aria-expanded="false">${T('Filters', 'الفلاتر')}</button><div class="sortdd" id="sortDd"><button type="button" class="sort-btn" id="sortBtn" aria-haspopup="listbox" aria-expanded="false" aria-label="${T('Sort', 'الترتيب')}"><span>${esc(SORTS().find(o => o[0] === S.sort)[1])}</span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="sort-menu" role="listbox" aria-label="${T('Sort', 'الترتيب')}" hidden>${SORTS().map(o => `<button type="button" role="option" data-sort="${o[0]}" aria-selected="${S.sort === o[0]}" style="--opt:${o[2]}"><i></i><span>${esc(o[1])}</span>${S.sort === o[0] ? I('check', 16) : ''}</button>`).join('')}</div></div>
<button class="ib" id="lay" aria-label="${S.layout === 'grid' ? T('List view', 'عرض كقائمة') : T('Grid view', 'عرض كشبكة')}">${I(S.layout === 'grid' ? 'list' : 'grid')}</button></div></div>
<div class="wrap browse"><aside class="side" aria-label="${T('Filters', 'الفلاتر')}">
<div><h3>${T('Tags', 'الوسوم')}</h3><div class="opts">${tags.map(t => `<button class="pill" data-tag="${esc(t)}" aria-pressed="${S.tag === t}">${esc(tg(t))}</button>`).join('')}</div></div>
<div><h3>${T('Classification', 'التصنيف')}</h3>${classes.map(c => `<label><input type="checkbox" name="cls" value="${esc(c)}" ${S.cls.includes(c) ? 'checked' : ''}>${esc(cl(c))}</label>`).join('')}</div>
<div><h3>${T('Language', 'اللغة')}</h3>${radios('lang', [['', T('All languages', 'كل اللغات')], ['Arabic', lg('Arabic')], ['Latin', lg('Latin')], ['Japanese', lg('Japanese')]])}</div>
<div><h3>${T('Weight', 'السُمك')}</h3>${radios('w', [['', T('Any', 'أي')], ['light', T('Has light weights', 'فيه أوزان خفيفة')], ['bold', T('Has bold weights', 'فيه أوزان عريضة')], ['many', T('6 weights or more', '6 أوزان أو أكثر')]])}</div>
<div><h3>${T('Width', 'العرض')}</h3>${radios('width', [['', T('Any', 'أي')], ['Narrow', T('Narrow', WID.Narrow)], ['Normal', T('Normal', WID.Normal)], ['Wide', T('Wide', WID.Wide)]])}</div>
<div><h3>${T('Contrast', 'التباين')}</h3>${radios('con', [['', T('Any', 'أي')], ['Low', T('Low', CON.Low)], ['Medium', T('Medium', CON.Medium)], ['High', T('High', CON.High)]])}</div>
<div><h3>${T('Technology', 'التقنية')}</h3><label><input type="checkbox" id="vf" ${S.vf ? 'checked' : ''}>${T('Variable fonts', 'خطوط متغيرة')}</label></div>
<button class="pill" id="clear" style="align-self:flex-start">${T('Clear filters', 'مسح الفلاتر')}</button></aside>
<div><p class="res" id="res"></p><div class="cards${S.layout === 'list' ? ' list' : ''}" id="cards"></div></div></div>`;
};
const filtered = () => {
  const q = S.q.trim().toLowerCase();
  let r = F.filter(f => (!q || [f.n, f.by, f.cls, cl(f.cls), ...f.tags, ...f.tags.map(tg), ...f.lang, ...f.lang.map(lg)].join(' ').toLowerCase().includes(q))
    && (!S.cls.length || S.cls.includes(f.cls)) && (!S.lang || f.lang.includes(S.lang)) && (!S.width || f.width === S.width) && (!S.con || f.con === S.con) && (!S.vf || f.vf) && (!S.tag || f.tags.includes(S.tag))
    && (!S.w || (S.w === 'light' ? f.w[0] <= 300 : S.w === 'bold' ? f.w.at(-1) >= 700 : f.w.length >= 6)));
  if (AR && S.sort === 'featured') r = [...r.filter(f => f.lang.includes('Arabic')), ...r.filter(f => !f.lang.includes('Arabic'))];
  if (S.sort === 'name') r = [...r].sort((a, b) => a.n.localeCompare(b.n));
  if (S.sort === 'styles') r = [...r].sort((a, b) => b.w.length - a.w.length);
  return r;
};
const drawCards = () => {
  const r = filtered(), el = $('#cards'); if (!el) return;
  $('#res').textContent = fams(r.length);
  el.innerHTML = r.length ? r.map(f => card(f, S.text, S.size)).join('') : `<p class="empty">${T('No families match these filters. Try clearing one.', 'لا توجد عائلات تطابق هذه الفلاتر. جرّب إزالة واحد منها.')}</p>`;
  watch();
};

V.family = name => {
  const f = F.find(x => slug(x.n) === name);
  if (!f) return `<div class="wrap fam"><a class="back" href="#browse">${T('‹ Browse all', '› تصفح الكل')}</a><h1 style="margin-top:20px">${T('Family not found', 'العائلة غير موجودة')}</h1></div>`;
  load(f);
  const s = sampleFor(f), dir = dirFor(f), pack = PACKS.find(p => p.f.includes(f.n));
  const glyphs = (f.lang.includes('Arabic') ? 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي٠١٢٣٤٥٦٧٨٩' : f.lang[0] === 'Japanese' ? 'あいうえおかきくけこ日本語文字光影' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789&?!€$').split('');
  return `<div class="wrap fam" data-family="${esc(f.n)}"><a class="back" href="#browse">${T('‹ Browse all', '› تصفح الكل')}</a>
<div class="fam-head"><div><h1 style="${ff(f)}" dir="ltr">${esc(f.n)}</h1><p>${T('By', 'تصميم')} <bdi>${esc(f.by)}</bdi> · ${styles(f.w.length)} · ${esc(cl(f.cls))} · ${esc(f.lang.map(lg).join(T(', ', '، ')))}${f.vf ? ' · ' + T('Variable', 'متغير') : ''}</p></div>
<div class="fam-acts"><button class="btn" data-add="${esc(f.n)}" aria-pressed="${isAdded(f.n)}">${I(isAdded(f.n) ? 'check' : 'plus')}<span>${isAdded(f.n) ? T('Added', 'مضاف') : T('Add family', 'أضف العائلة')}</span></button><button class="btn ghost" data-web="${esc(f.n)}">${I('code')}<span>${T('Add to web project', 'أضف إلى مشروع ويب')}</span></button></div></div>
<div class="tabs" role="tablist"><button role="tab" aria-selected="true" data-tab="styles">${T('Styles', 'الأوزان')}</button><button role="tab" aria-selected="false" data-tab="glyphs">${T('Glyphs', 'الحروف')}</button><button role="tab" aria-selected="false" data-tab="details">${T('Details', 'التفاصيل')}</button></div>
<section data-pane="styles"><div class="tools" style="position:static"><label class="field" style="flex:1 1 260px"><input id="famText" placeholder="${T('Type your own sample text', 'اكتب جملتك للتجربة')}" aria-label="${T('Sample text', 'نص التجربة')}"></label><label class="range">${T('Size', 'المقاس')}<input id="famSize" type="range" min="18" max="120" value="48" aria-label="${T('Sample size', 'مقاس التجربة')}"><span id="famSizeV" dir="ltr">${N(48)} px</span></label></div>
<div class="ot" role="group" aria-label="OpenType">${[['liga', T('Ligatures', 'الوصلات'), 1], ['tnum', T('Tabular figures', 'أرقام متساوية'), 0], ['onum', T('Oldstyle figures', 'أرقام قديمة'), 0], ['ss01', T('Stylistic set 1', 'مجموعة أسلوبية 1'), 0]].map(o => `<button class="pill" data-ot="${o[0]}" aria-pressed="${!!o[2]}">${o[1]}</button>`).join('')}</div>
<div class="styles" id="styles">${f.w.map(w => `<div class="style"><span>${wn(w)} · ${N(w)}</span><div dir="${dir}" style="${ff(f)};font-weight:${w}">${esc(s)}</div></div>`).join('')}</div>${f.id ? host.files(f) : ''}</section>
<section data-pane="glyphs" hidden><div class="glyphs" style="${ff(f)}">${glyphs.map(g => `<span>${esc(g)}</span>`).join('')}</div></section>
<section data-pane="details" hidden><div class="about"><div><p class="lead" style="margin-top:0">${AR ? `${esc(f.n)} عائلة خطوط ${esc(cl(f.cls))} من تصميم ${esc(f.by)}، فيها ${styles(f.w.length)}${f.vf ? ' ومحور وزن متغير' : ''}، وتدعم ${esc(f.lang.map(lg).join(' و'))}.` : `${esc(f.n)} is a ${esc(f.cls.toLowerCase())} family by ${esc(f.by)}, with ${styles(f.w.length)}${f.vf ? ' and a variable weight axis' : ''}. It covers ${esc(f.lang.join(' and '))}.`}</p>${f.about ? `<p class="lead" dir="auto">${esc(f.about)}</p>` : ''}
<p class="lead">${T('Tags', 'الوسوم')}: ${f.tags.map(t => `<button class="pill" data-q="${esc(t)}">${esc(tg(t))}</button>`).join(' ')}</p>${pack ? `<p class="lead">${T('Part of the', 'ضمن باقة')} <a href="#packs" style="text-decoration:underline">${esc(AR ? pack.ar || pack.n : pack.n)}</a>${T(' pack.', '.')}</p>` : ''}</div>
<div class="box2"><div class="kv"><span>${T('Designer', 'المصمم')}</span><span>${esc(f.by)}</span></div><div class="kv"><span>${T('Classification', 'التصنيف')}</span><span>${esc(cl(f.cls))}</span></div>${f.width ? `<div class="kv"><span>${T('Width', 'العرض')}</span><span>${esc(T(f.width, WID[f.width]))}</span></div>` : ''}${f.con ? `<div class="kv"><span>${T('Contrast', 'التباين')}</span><span>${esc(T(f.con, CON[f.con]))}</span></div>` : ''}<div class="kv"><span>${T('Licence', 'الترخيص')}</span><span>${f.id ? host.license(f) : T('Personal and commercial', 'شخصي وتجاري')}</span></div>${f.site ? `<div class="kv"><span>${T('Website', 'الموقع')}</span><a href="${esc(f.site)}" target="_blank" rel="noopener nofollow" dir="ltr">${esc(new URL(f.site).host)}</a></div>` : ''}<div class="kv"><span>${T('Use', 'الاستخدام')}</span><span>${T('Apps, web, PDF, video', 'التطبيقات والويب وPDF والفيديو')}</span></div></div></div></section></div>`;
};

V.packs = () => `<div class="wrap fam"><h1 class="fx-title">${T('Font packs', 'باقات الخطوط')}</h1><p class="lead">${T('Hand-picked families for one job. Add a whole pack in one click.', 'عائلات مختارة لمهمة واحدة. أضف الباقة كاملة بنقرة.')}</p>
<div class="packs">${PACKS.map(p => `<article class="pack"><div><b style="font:600 19px var(--head)">${esc(AR ? p.ar || p.n : p.n)}</b><p style="color:var(--sub);font-size:15px;margin-top:4px">${esc(AR ? p.dar || p.d : p.d)}</p></div>
${p.f.map(n => { const f = byName(n); return f ? `<a class="line" href="#family-${slug(n)}" data-f="${esc(n)}"><span dir="${/[\u0600-\u06FF]/.test(p.s) && f.lang.includes('Arabic') ? 'rtl' : 'ltr'}" style="${ff(f)}">${esc(p.s)}</span><span>${esc(n)}</span></a>` : ''; }).join('')}
<div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px"><span style="color:var(--sub);font-size:14px">${fams(p.f.length)}</span><button class="btn ghost" data-pack="${esc(p.id)}" style="min-height:40px">${p.f.every(isAdded) ? I('check') + `<span>${T('Added', 'مضافة')}</span>` : I('plus') + `<span>${T('Add pack', 'أضف الباقة')}</span>`}</button></div></article>`).join('')}</div></div>`;

V.foundries = () => {
  const g = {}; F.forEach(f => (g[f.by] = g[f.by] || []).push(f));
  return `<div class="wrap fam"><h1 class="fx-title">${T('Foundries and designers', 'المصممون والمسابك')}</h1><p class="lead">${T('The people behind the type in Draft Fonts.', 'الأشخاص وراء خطوط مكتبة الخطوط.')}</p>
<div class="found">${Object.keys(g).sort().map(k => `<a href="#browse" data-q="${esc(k)}"><b dir="auto">${esc(k)}</b><span dir="ltr">${g[k].map(f => esc(f.n)).join(', ')}</span></a>`).join('')}</div></div>`;
};

const embed = p => {
  const code = p.fams.map(x => byName(x.n)).filter(Boolean).map(f => `<link rel="stylesheet" href="https://effectdraft.com/${f.id ? `api/library/${f.id}/font.css` : `assets/css/font-previews/${slug(f.n)}.css`}">`).join('\n');
  const css = p.fams.map(x => `font-family: "${x.n}", ${byName(x.n)?.cls === 'Serif' ? 'serif' : 'sans-serif'};`).join('\n');
  return `<div style="display:flex;flex-direction:column;gap:8px"><span style="font-size:14px;color:var(--sub)">${T('Add this to the &lt;head&gt; of your page', 'أضف هذا داخل &lt;head&gt; في صفحتك')}</span><pre class="code" dir="ltr">${esc(code)}</pre><button class="pill" data-copy="${esc(code)}" style="align-self:flex-start">${I('copy', 16)}${T('Copy', 'نسخ')}</button><span style="font-size:14px;color:var(--sub)">${T('Then use it in your CSS', 'ثم استخدمه في ملف CSS')}</span><pre class="code" dir="ltr">${esc(css)}</pre></div>`;
};
const projList = () => projects.length ? projects.map(p => `<article class="proj"><div style="display:flex;justify-content:space-between;gap:12px;align-items:center"><b style="font:600 19px var(--head)">${esc(p.name)}</b><button class="ib" data-delproj="${esc(p.id)}" aria-label="${T('Delete', 'حذف')} ${esc(p.name)}">${I('trash')}</button></div>
<span style="color:var(--sub);font-size:14.5px" dir="ltr">${p.fams.map(x => `${esc(x.n)} (${x.w.join(', ')})`).join(' · ')}</span>${embed(p)}</article>`).join('') : `<p class="empty" style="margin-top:24px">${T('No web projects yet. Press the code button on any family to make one.', 'لا توجد مشاريع ويب بعد. اضغط زر الكود على أي عائلة لإنشاء واحد.')}</p>`;

V.web = () => `<div class="wrap fam"><h1 class="fx-title">${T('Web projects', 'مشاريع الويب')}</h1><p class="lead">${T('Use Draft Fonts on your own website. Put families in a project and paste its code into your page.', 'استخدم مكتبة الخطوط على موقعك. ضع العائلات في مشروع والصق الكود بتاعه في صفحتك.')}</p>
<div class="steps3">${[[T('Pick families', 'اختر العائلات'), T('Press the code button on any family and choose its weights.', 'اضغط زر الكود على أي عائلة واختر أوزانها.')], [T('Name the project', 'سمِّ المشروع'), T('One project per website keeps things tidy.', 'مشروع لكل موقع يجعل الأمور مرتبة.')], [T('Paste the code', 'الصق الكود'), T('A link for each family in your page head, then use it in CSS.', 'رابط لكل عائلة في رأس الصفحة، ثم استخدم الخط في CSS.')]].map((s, i) => `<div class="card"><span class="num">${N(i + 1)}</span><b>${s[0]}</b><p>${s[1]}</p></div>`).join('')}</div>
<h2 style="font-size:clamp(26px,3vw,36px);margin-top:56px">${T('Your projects', 'مشاريعك')}</h2>${projList()}
<p style="margin-top:28px"><a class="btn" href="#browse"><span>${T('Browse fonts', 'تصفح الخطوط')}</span></a></p></div>`;

V.about = () => `<div class="wrap fam" style="max-width:820px"><h1 class="fx-title">${T('About Draft Fonts', 'عن مكتبة الخطوط')}</h1>
<p class="lead">${T("Draft Fonts is the type library inside every EffectDraft plan. Add a family here and it shows up in FilmDraft Pro, MotionDraft Pro, FotoDraft and every other EffectDraft app on each computer you sign in to.", 'مكتبة الخطوط هي مكتبة الخطوط داخل كل خطة من EffectDraft. أضف عائلة من هنا فتظهر في FilmDraft Pro وMotionDraft Pro وFotoDraft وكل تطبيقات EffectDraft على كل جهاز تسجّل الدخول منه.')}</p>
<p class="lead">${T("Open a project that uses a font you don't have, and EffectDraft Suite adds it for you. For websites, put families in a web project and paste one line of code into your page.", 'افتح مشروعًا فيه خط ليس عندك، وسيضيفه EffectDraft Suite لك. وللمواقع، ضع العائلات في مشروع ويب والصق سطر كود واحد في صفحتك.')}</p>
<p class="lead">${T('The families shown here are open-source typefaces, and typefaces that their designers chose to share, each with the designer’s name and licence.', 'العائلات المعروضة هنا خطوط مفتوحة المصدر، وخطوط اختار مصمموها يشاركوها، وكل واحد عليه اسم مصممه وترخيصه.')}</p>
<p><a class="btn" href="#share"><span>${T('Share your font', 'شارك خطك')}</span></a></p></div>`;

V.manage = () => `<div class="wrap fam"><h1 class="fx-title">${T('Your fonts', 'خطوطك')}</h1>
${added.length ? added.map(n => { const f = byName(n); return f ? `<div class="row" data-f="${esc(n)}"><div class="nm"><b>${esc(n)}</b><small><bdi>${esc(f.by)}</bdi> · ${styles(f.w.length)}</small></div><div class="sp" dir="${dirFor(f)}" style="${ff(f)}">${esc(sampleFor(f))}</div><button class="ib" data-add="${esc(n)}" aria-pressed="true" aria-label="${T('Remove', 'إزالة')} ${esc(n)}">${I('trash')}</button></div>` : ''; }).join('') : `<p class="empty" style="margin-top:24px">${T('No fonts added yet. Browse fonts and press + on a family.', 'لم تضف خطوطًا بعد. تصفح الخطوط واضغط + على أي عائلة.')}</p>`}
<p style="color:var(--dim);font-size:13.5px;margin-top:16px">${T('On this website your list is kept in this browser. In EffectDraft Suite it syncs to your account.', 'على هذا الموقع تُحفظ قائمتك في هذا المتصفح. وفي EffectDraft Suite تتزامن مع حسابك.')}</p></div>`;

// web project dialog
const dlg = $('#dlg'), box = $('#dlgBox'); let lastFocus = null;
const openDlg = h => { lastFocus = document.activeElement; box.innerHTML = h; dlg.hidden = false; box.querySelector('input,button')?.focus(); };
const closeDlg = () => { dlg.hidden = true; lastFocus?.focus?.(); };
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) closeDlg(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.hidden) closeDlg(); });
const webDialog = n => { const f = byName(n); load(f);
  openDlg(`<h2 id="dlgTitle">${T('Add', 'أضف')} ${esc(n)} ${T('to a web project', 'إلى مشروع ويب')}</h2>
<label class="field"><input id="pName" placeholder="${T('Project name', 'اسم المشروع')}" value="${projects.length ? '' : T('My website', 'موقعي')}" aria-label="${T('Project name', 'اسم المشروع')}"></label>
${projects.length ? `<label class="field"><select id="pPick" aria-label="${T('Project', 'المشروع')}"><option value="">${T('Create a new project', 'أنشئ مشروعًا جديدًا')}</option>${projects.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}
<span style="color:var(--sub);font-size:14.5px">${T('Styles to include', 'الأوزان المطلوبة')}</span><div class="checks">${f.w.map(w => `<label><input type="checkbox" value="${w}" ${[400, 700].includes(w) || f.w.length === 1 ? 'checked' : ''}>${wn(w)} ${N(w)}</label>`).join('')}</div>
<p id="pErr" style="color:#fca5a5;font-size:14px;min-height:1.2em"></p>
<div class="acts"><button class="btn ghost" data-close><span>${T('Cancel', 'إلغاء')}</span></button><button class="btn" id="pMake" data-fam="${esc(n)}"><span>${T('Save project', 'احفظ المشروع')}</span></button></div>`); };
box.addEventListener('click', e => {
  const mk = e.target.closest('#pMake'); if (!mk) return;
  const n = mk.dataset.fam, w = [...box.querySelectorAll('.checks input:checked')].map(i => +i.value), pick = box.querySelector('#pPick')?.value, name = box.querySelector('#pName').value.trim();
  if (!w.length) { $('#pErr').textContent = T('Choose at least one style.', 'اختر وزنًا واحدًا على الأقل.'); return; }
  if (!pick && !name) { $('#pErr').textContent = T('Give the project a name.', 'اكتب اسمًا للمشروع.'); return; }
  let p = projects.find(x => x.id === pick);
  if (!p) { p = { id: Array.from(crypto.getRandomValues(new Uint8Array(5)), b => b.toString(36).padStart(2, '0')).join('').slice(0, 9), name, fams: [] }; projects.unshift(p); }
  p.fams = p.fams.filter(x => x.n !== n).concat({ n, w }); store.set('edf.projects', projects);
  box.innerHTML = `<h2 id="dlgTitle">${esc(p.name)} ${T('is ready', 'جاهز')}</h2>${embed(p)}<div class="acts"><a class="btn ghost" href="#web" data-close><span>${T('See all projects', 'كل المشاريع')}</span></a><button class="btn" data-close><span>${T('Done', 'تم')}</span></button></div>`;
});

// families given by people, and the page where a designer gives one (fonts-share.js)
const host = { F, V, T, AR, esc, toast, I, cl, lg, wn, slug, byName, view, styles, CLS, go: () => go(), redraw: () => redraw() };

// router
const go = () => {
  if (!dlg.hidden) dlg.hidden = true;
  const h = location.hash.slice(1), [k, ...rest] = h.split('-'), name = k === 'family' ? rest.join('-') : null;
  const key = name ? 'family' : (k in V ? k : '');
  view.innerHTML = name ? V.family(name) : V[key]();
  document.querySelectorAll('#menu a').forEach(a => a.toggleAttribute('aria-current', a.dataset.v === (name ? 'browse' : key)));
  $('#addedCount').textContent = added.length;
  if (key === 'browse') drawCards();
  watch(); scrollTo(0, 0);
  const titles = { about: T('About', 'عن المكتبة'), browse: T('Browse all', 'تصفح الكل'), packs: T('Font packs', 'باقات الخطوط'), foundries: T('Foundries', 'المصممون'), web: T('Web projects', 'مشاريع الويب'), share: T('Share your font', 'شارك خطك'), manage: T('Your fonts', 'خطوطك') };
  document.title = (name ? (F.find(x => slug(x.n) === name)?.n || '') + ' — ' : titles[key] ? titles[key] + ' — ' : '') + 'Draft Fonts — EffectDraft';
};
addEventListener('hashchange', go);
const redraw = () => (location.hash.slice(1) === 'browse' ? (drawCards(), $('#addedCount').textContent = added.length) : go());

const closeSort = () => { const dd = $('#sortDd'); if (!dd) return; dd.classList.remove('open'); dd.querySelector('.sort-menu').hidden = true; $('#sortBtn').setAttribute('aria-expanded', 'false'); };
view.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('#sortBtn')) { const dd = $('#sortDd'), open = dd.classList.toggle('open'); dd.querySelector('.sort-menu').hidden = !open; $('#sortBtn').setAttribute('aria-expanded', String(open)); return; }
  const so = t.closest('[data-sort]'); if (so) { S.sort = so.dataset.sort; closeSort(); $('#sortBtn span').textContent = SORTS().find(o => o[0] === S.sort)[1]; view.querySelectorAll('[data-sort]').forEach(b => { const on = b.dataset.sort === S.sort; b.setAttribute('aria-selected', String(on)); b.querySelector('.icon')?.remove(); if (on) b.insertAdjacentHTML('beforeend', I('check', 16)); }); drawCards(); $('#sortBtn').focus(); return; }
  if (!t.closest('#sortDd')) closeSort();
  const add = t.closest('[data-add]'); if (add) { e.stopPropagation(); toggleAdd(add.dataset.add); redraw(); return; }
  const web = t.closest('[data-web]'); if (web) { e.stopPropagation(); webDialog(web.dataset.web); return; }
  const pack = t.closest('[data-pack]'); if (pack) { const p = PACKS.find(x => x.id === pack.dataset.pack), all = p.f.every(isAdded); added = all ? added.filter(n => !p.f.includes(n)) : [...new Set([...added, ...p.f])]; store.set('edf.added', added); toast(all ? T(`${p.n} removed`, 'أُزيلت الباقة') : T(`${p.n} added`, 'أُضيفت الباقة')); go(); return; }
  const del = t.closest('[data-delproj]'); if (del) { projects = projects.filter(p => p.id !== del.dataset.delproj); store.set('edf.projects', projects); go(); return; }
  const cp = t.closest('[data-copy]'); if (cp) { navigator.clipboard?.writeText(cp.dataset.copy).then(() => toast(T('Copied', 'تم النسخ')), () => toast(T('Select the code and copy it', 'حدد الكود وانسخه'))); return; }
  const q = t.closest('[data-q]'); if (q) { e.preventDefault(); Object.assign(S, { q: q.dataset.q, cls: [], lang: '', tag: '' }); location.hash === '#browse' ? go() : location.hash = 'browse'; return; }
  const lang = t.closest('[data-lang]'); if (lang) { S.lang = lang.dataset.lang; return; }
  const tag = t.closest('[data-tag]'); if (tag) { S.tag = S.tag === tag.dataset.tag ? '' : tag.dataset.tag; view.querySelectorAll('[data-tag]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tag === S.tag)); drawCards(); return; }
  const fl = t.closest('#filt'); if (fl) { fl.setAttribute('aria-expanded', String($('.side').classList.toggle('open'))); return; }
  const tab = t.closest('[data-tab]'); if (tab) { const bx = tab.closest('.fam'); bx.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b === tab)); bx.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== tab.dataset.tab); return; }
  const ot = t.closest('[data-ot]'); if (ot) { ot.setAttribute('aria-pressed', ot.getAttribute('aria-pressed') !== 'true'); $('#styles').style.fontFeatureSettings = [...view.querySelectorAll('[data-ot]')].map(b => `"${b.dataset.ot}" ${b.getAttribute('aria-pressed') === 'true' ? 1 : 0}`).join(','); return; }
  if (t.closest('#clear')) { Object.assign(S, { q: '', cls: [], lang: '', w: '', width: '', con: '', vf: false, tag: '' }); go(); return; }
  if (t.closest('#lay')) { S.layout = S.layout === 'grid' ? 'list' : 'grid'; go(); return; }
  const c = t.closest('[data-open]'); if (c) location.hash = 'family-' + c.dataset.open;
});
view.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#sortDd')?.classList.contains('open')) { closeSort(); $('#sortBtn').focus(); return; }
  if (e.key === 'ArrowDown' && e.target.id === 'sortBtn') { e.preventDefault(); const dd = $('#sortDd'); dd.classList.add('open'); dd.querySelector('.sort-menu').hidden = false; e.target.setAttribute('aria-expanded', 'true'); dd.querySelector('[aria-selected=true]')?.focus(); return; }
  const c = e.target.closest?.('[data-open]'); if (c && e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); location.hash = 'family-' + c.dataset.open; }
});
view.addEventListener('input', e => {
  const t = e.target;
  if (t.type === 'range') paintRange(t);
  if (t.id === 'q') { S.q = t.value; drawCards(); }
  if (t.id === 'text') { S.text = t.value; drawCards(); }
  if (t.id === 'size') { S.size = +t.value; $('#sizeV').textContent = N(S.size) + ' px'; view.querySelectorAll('.fcard .spec').forEach(c => c.style.setProperty('--fs', S.size + 'px')); }
  if (t.id === 'famText') { const fam = byName(view.querySelector('[data-family]').dataset.family); view.querySelectorAll('#styles .style div').forEach(d => { d.textContent = t.value || sampleFor(fam); d.dir = dirFor(fam, t.value); }); }
  if (t.id === 'famSize') { $('#famSizeV').textContent = N(+t.value) + ' px'; $('#styles').style.setProperty('--fs', t.value + 'px'); }
});
view.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'cls') { S.cls = [...view.querySelectorAll('input[name=cls]:checked')].map(i => i.value); drawCards(); }
  if (['lang', 'w', 'width', 'con'].includes(t.name)) { S[t.name] = t.value; drawCards(); }
  if (t.id === 'vf') { S.vf = t.checked; drawCards(); }
});
view.addEventListener('submit', e => { if (e.target.id === 'homeSearch') { e.preventDefault(); S.q = $('#homeQ').value; location.hash = 'browse'; } });
window.EDFontsShare?.(host);
go();
})();
