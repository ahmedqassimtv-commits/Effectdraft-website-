// The publishing desk's page, /admin/social. Everything a network or a post says reaches the page as text, never as markup.
export const socialPage = (light, nonce, headers) => new Response(`<!doctype html><html lang="ar" dir="rtl"${light ? ' class="light"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>النشر - EffectDraft</title><link rel="icon" href="/assets/brand/favicon.svg"><link rel="stylesheet" href="/assets/css/type.css"><style>
:root{color-scheme:dark;--bg:#0b0b0d;--card:#151518;--soft:#1f1f24;--line:#ffffff1a;--ink:#f4f4f5;--sub:#a8a8b2;--key:#74AAFF;--ok:#63d68f;--bad:#ff8a8a;--wait:#f2c94c;--f:'Thmanyah Sans',system-ui,sans-serif}
.light{color-scheme:light;--bg:#fff;--card:#f5f5f7;--soft:#e9e9ee;--line:#0000001a;--ink:#131316;--sub:#55555f;--key:#1d5fd6;--ok:#157a3d;--bad:#b3261e;--wait:#8a5a00}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.7 var(--f)}
button,input,textarea,select{font:inherit;color:inherit}button{cursor:pointer}
header{border-bottom:1px solid var(--line)}header>div,main{width:min(1180px,100% - 40px);margin-inline:auto}
header>div{display:flex;align-items:center;gap:20px;height:68px}header img{display:block;height:20px;width:auto}.light header img{filter:invert(1)}header a:last-child{margin-inline-start:auto;color:var(--sub);text-decoration:none}header a:last-child:hover{color:var(--ink)}
main{padding:40px 0 96px}h1{font-size:clamp(30px,4vw,42px);font-weight:700;line-height:1.3;margin:0}h2{font-size:22px;font-weight:700;margin:0 0 16px}
.two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:28px;margin-top:28px;align-items:start}
.box{background:var(--card);border-radius:24px;padding:28px}[hidden]{display:none!important}
label.f,.f>span{display:block;color:var(--sub);font-size:15px;font-weight:500}.f+.f,.f+fieldset,fieldset+.f{margin-top:22px}
textarea,input[type=text],input[type=password],input[type=datetime-local]{display:block;width:100%;margin-top:8px;padding:13px 16px;border:1px solid transparent;border-radius:14px;background:var(--soft);outline:0}textarea{min-height:170px;resize:vertical;line-height:1.7}
:is(textarea,input):focus{border-color:var(--key)}:is(button,a,input[type=checkbox],input[type=radio]):focus-visible{outline:2px solid var(--key);outline-offset:3px}
fieldset{border:0;padding:0;margin:0}legend{color:var(--sub);font-size:15px;font-weight:500;padding:0 0 8px}
.nets{display:grid;grid-template-columns:repeat(auto-fill,minmax(148px,1fr));gap:10px}
.net{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;padding:8px 14px;border-radius:14px;background:var(--soft);cursor:pointer;font-weight:500;white-space:nowrap}.net input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}.net small{color:var(--sub);font-size:13px;font-weight:400}
.net:has(:checked){background:var(--key);color:#0b0b0d}.light .net:has(:checked){color:#fff}.net:has(:checked) small{color:inherit}.net:has(:focus-visible){outline:2px solid var(--key);outline-offset:3px}.net.over small{color:var(--bad);font-weight:700}.net.over:has(:checked){background:var(--bad);color:#0b0b0d}.light .net.over:has(:checked){color:#fff}.net.over:has(:checked) small{color:inherit}
.drop{position:relative;display:grid;place-items:center;min-height:120px;margin-top:8px;border:1.5px dashed var(--line);border-radius:16px;color:var(--sub);text-align:center;padding:16px;overflow:hidden}.drop.on{border-color:var(--key)}.drop input{position:absolute;inset:0;opacity:0;cursor:pointer}.drop :is(img,video){display:block;max-width:100%;max-height:300px;border-radius:10px}
.when{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.when label{display:flex;gap:8px;align-items:center;min-height:44px}.when input[type=datetime-local]{width:auto;flex:1 1 200px;margin:0}.when input[type=radio]{accent-color:var(--key);width:18px;height:18px}
.row{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-top:26px}
.b{min-height:46px;padding:0 24px;border:0;border-radius:23px;background:var(--ink);color:var(--bg);font-weight:700}.b.s{min-height:40px;padding:0 18px;border-radius:20px;background:var(--soft);color:var(--ink);font-weight:500;font-size:15px;display:inline-flex;align-items:center;text-decoration:none}.b:hover{opacity:.88}.b:disabled{opacity:.45;cursor:default}
.say{color:var(--sub);margin:0}#top:not(:empty){margin-top:12px}.say.bad{color:var(--bad)}.say.ok{color:var(--ok)}
.app{padding:16px 0;border-top:1px solid var(--line)}.app:first-of-type{border-top:0;padding-top:0}.app .h{display:flex;align-items:center;justify-content:space-between;gap:12px}.app b{font-weight:700}.app p{margin:2px 0 0;color:var(--sub);font-size:15px}.app details{margin-top:10px}.app summary{cursor:pointer;color:var(--key);font-size:15px}.app code{display:block;direction:ltr;text-align:left;word-break:break-all;background:var(--soft);border-radius:10px;padding:10px 12px;margin:8px 0;font:14px/1.5 ui-monospace,monospace;user-select:all}.app ol{padding-inline-start:20px;margin:10px 0;font-size:15px;color:var(--sub)}
.post{display:grid;grid-template-columns:104px minmax(0,1fr);gap:20px;padding:22px 0;border-top:1px solid var(--line)}.post:first-child{border-top:0;padding-top:0}.post.bare{grid-template-columns:1fr}.post>.m{width:104px;height:104px;border-radius:14px;background:var(--soft);overflow:hidden}.post .m :is(img,video){width:100%;height:100%;object-fit:cover;display:block}
.post .t{white-space:pre-line;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:2px 0 12px;unicode-bidi:plaintext}.post time{color:var(--sub);font-size:15px}
.st{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:9px 0;border-top:1px solid var(--line)}.st>b{min-width:92px;font-weight:500}.st>span{flex:1 1 140px;color:var(--sub);font-size:15px}.st .sent{color:var(--ok)}.st .failed{color:var(--bad)}.st .manual{color:var(--wait)}
.none{color:var(--sub);margin:0}@media(max-width:900px){.two{grid-template-columns:1fr}}@media(max-width:560px){.net{padding:8px 12px;gap:6px}header>div,main{width:calc(100% - 32px)}.box{padding:20px;border-radius:20px}.post{grid-template-columns:1fr}.post>.m{width:100%;height:180px}main{padding-top:28px}}
</style></head><body><header><div><a href="/ar/" aria-label="EffectDraft"><img src="/assets/brand/effectdraft-logo-white.svg" alt="EffectDraft" width="150" height="20"></a><a href="/admin">لوحة المالك</a></div></header>
<main><h1>النشر على السوشيال ميديا</h1><p class="say" id="top" role="status"></p>
<div class="two"><form class="box" id="new"><h2>منشور جديد</h2>
<label class="f">الكلام<textarea id="text" maxlength="5000" dir="auto" required></textarea></label>
<label class="f">العنوان (ليوتيوب وReddit)<input type="text" id="title" maxlength="100" dir="auto"></label>
<div class="f"><span>صورة أو فيديو MP4 (لحد 95 ميجا)</span><div class="drop" id="drop"><span id="dropsay">اسحب الملف هنا أو اضغط للاختيار</span><input type="file" id="file" accept="image/*,video/mp4" aria-label="اختار صورة أو فيديو"></div><button type="button" class="b s" id="nofile" hidden style="margin-top:10px">شيل الملف</button></div>
<fieldset style="margin-top:22px"><legend>المنصات</legend><div class="nets" id="nets"></div></fieldset>
<fieldset style="margin-top:22px"><legend>الموعد</legend><div class="when"><label><input type="radio" name="w" value="now" checked>دلوقتي</label><label><input type="radio" name="w" value="at">في موعد</label><input type="datetime-local" id="at" aria-label="موعد النشر" disabled></div></fieldset>
<div class="row"><button class="b" id="send">انشر</button><span class="say" id="say" role="status"></span></div></form>
<section class="box"><h2>ربط الحسابات</h2><div id="apps"></div></section></div>
<section class="box" style="margin-top:28px"><h2>المنشورات</h2><div id="posts"><p class="none">بيحمّل…</p></div></section></main>
<script nonce="${nonce}">
(() => { 'use strict';
const $ = i => document.getElementById(i), el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k.filter(x => x != null)); return e; };
const NAME = { youtube: 'يوتيوب', instagram: 'إنستجرام', facebook: 'فيسبوك', tiktok: 'تيك توك', x: 'X', threads: 'Threads', linkedin: 'لينكدإن', reddit: 'Reddit' }, APP = { meta: 'فيسبوك وإنستجرام', threads: 'Threads', linkedin: 'لينكدإن', youtube: 'يوتيوب' };
const GO = { youtube: ['https://studio.youtube.com/', 'افتح يوتيوب'], instagram: ['https://www.instagram.com/', 'افتح إنستجرام'], facebook: ['https://www.facebook.com/EffectDraft/', 'افتح فيسبوك'], tiktok: ['https://www.tiktok.com/tiktokstudio/upload', 'افتح تيك توك'], threads: ['https://www.threads.com/', 'افتح Threads'], linkedin: ['https://www.linkedin.com/feed/', 'افتح لينكدإن'] };
const DEV = { meta: ['https://developers.facebook.com/apps/', 'اعمل تطبيق من نوع Business، وضيف له Facebook Login وInstagram.'], threads: ['https://developers.facebook.com/apps/', 'اعمل تطبيق واختار Access the Threads API.'], linkedin: ['https://www.linkedin.com/developers/apps', 'اعمل تطبيق، وضيف له Share on LinkedIn وSign In with LinkedIn using OpenID Connect.'], youtube: ['https://console.cloud.google.com/apis/credentials', 'فعّل YouTube Data API v3، واعمل OAuth client من نوع Web application.'] };
const STATE = { waiting: 'مستني موعده', sending: 'بيتنشر دلوقتي', processing: 'المنصة بتجهّز الملف', manual: 'جه موعده، انشره بإيدك', sent: 'اتنشر', failed: 'ما اتنشرش' };
const WHY = { no_answer: 'المنصة ما ردتش. افتحها واتأكد إنه ما نزلش قبل ما تعيد.', private_until_audit: 'اترفع، بس يوتيوب سايبه خاص لحد ما جوجل تراجع التطبيق. خليه عام من YouTube Studio.', media_gone: 'الملف مش موجود.' };
const PROBLEM = { state: 'الربط وقف لأن الصفحة فضلت مفتوحة وقت طويل. جرّب تاني.', refused: 'ما وافقتش على الربط، فمفيش حاجة اتغيرت.', no_page: 'الحساب ده مفيش فيه صفحة فيسبوك.', no_channel: 'الحساب ده مفيش فيه قناة يوتيوب.', no_refresh: 'جوجل ما بعتتش إذن دايم. جرّب الربط تاني.' };
const tell = (n, t, c = '') => { n.textContent = t; n.className = 'say ' + c; };
const ask = async (path, method = 'GET', body) => { const r = await fetch('/api/admin/social' + path, { method, credentials: 'same-origin', cache: 'no-store', ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : method === 'POST' ? { headers: { 'Content-Type': 'application/json' }, body: '{}' } : {}) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error || 'http'), j); return j; };
const when = d => new Date(d).toLocaleString('ar-EG-u-nu-latn', { dateStyle: 'full', timeStyle: 'short' });
let D = null, media = null, busy = false; const chosen = new Set();

const show = m => m.endsWith('.mp4') ? el('video', { src: '/api/social/media/' + m, muted: true, preload: 'metadata', controls: false }) : el('img', { src: '/api/social/media/' + m, alt: '' });
const nets = () => { const n = [...$('text').value].length; $('nets').replaceChildren(...Object.keys(NAME).map(k => { const c = el('input', { type: 'checkbox', value: k, checked: chosen.has(k) }); c.setAttribute('aria-label', NAME[k]); const max = D?.limits[k] || 0; c.onchange = () => { c.checked ? chosen.add(k) : chosen.delete(k); };
  return el('label', { className: 'net' + (max && n > max ? ' over' : '') }, c, el('span', { textContent: NAME[k] }), el('small', { textContent: max && max <= 5000 ? n + '/' + max : '' })); })); };
$('text').addEventListener('input', nets);
document.querySelectorAll('[name=w]').forEach(r => r.onchange = () => { const at = r.value === 'at' && r.checked; $('at').disabled = !at; $('send').textContent = at ? 'جدول' : 'انشر'; if (at) $('at').focus(); });

// ---------- the file: any picture becomes a JPEG here, which every network takes ----------
const jpeg = async f => { const b = await createImageBitmap(f), k = Math.min(1, 4096 / Math.max(b.width, b.height)), c = el('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) }), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height); return new Promise(r => c.toBlob(r, 'image/jpeg', .94)); };
const noFile = () => { media = null; $('drop').querySelector('img,video')?.remove(); $('dropsay').hidden = false; $('dropsay').textContent = 'اسحب الملف هنا أو اضغط للاختيار'; $('nofile').hidden = true; $('file').value = ''; };
const take = async f => { if (!f) return; noFile(); busy = true; $('dropsay').textContent = 'بيترفع…';
  try { const film = f.type === 'video/mp4', b = film ? f : await jpeg(f); if (b.size > 95 * 1048576) throw new Error('size');
    const r = await fetch('/api/admin/social/media', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': film ? 'video/mp4' : 'image/jpeg' }, body: b }), j = await r.json(); if (!r.ok) throw new Error(j.error);
    media = j.media; const m = show(media); if (film) m.controls = true; m.style.pointerEvents = 'none'; $('drop').prepend(m); $('dropsay').hidden = true; $('nofile').hidden = false; }
  catch (e) { $('dropsay').textContent = e.message === 'size' ? 'الملف أكبر من 95 ميجا.' : 'الملف ده ما اترفعش. جرّب صورة أو فيديو MP4.'; } finally { busy = false; } };
$('file').onchange = e => take(e.target.files[0]); $('nofile').onclick = noFile;
for (const [n, on] of [['dragover', 1], ['dragleave', 0], ['drop', 0]]) $('drop').addEventListener(n, e => { e.preventDefault(); $('drop').classList.toggle('on', !!on); if (n === 'drop') take(e.dataTransfer.files[0]); });

$('new').onsubmit = async e => { e.preventDefault(); const at = document.querySelector('[name=w]:checked').value === 'at';
  if (busy) return tell($('say'), 'استنى لما الملف يخلص رفع.', 'bad'); if (!chosen.size) return tell($('say'), 'اختار منصة واحدة على الأقل.', 'bad'); if (at && !(Date.parse($('at').value) > Date.now())) return tell($('say'), 'اختار موعد لسه ما جاش.', 'bad');
  const film = !!media && media.endsWith('.mp4'); $('send').disabled = true; try { await ask('/post', 'POST', { text: $('text').value, title: $('title').value, networks: [...chosen], media, publishAt: at ? new Date($('at').value).toISOString() : null });
    tell($('say'), at ? 'اتجدول.' : film ? 'اتحفظ. الفيديو هينزل خلال 5 دقايق.' : 'اتحفظ وبيتنشر.', 'ok'); $('text').value = $('title').value = ''; noFile(); await load(); if (!at) setTimeout(load, 8000); }
  catch (x) { tell($('say'), x.message === 'too_long' ? 'الكلام أطول من المسموح على ' + NAME[x.network] + '.' : 'ما اتحفظش. راجع الكلام والموعد وجرّب تاني.', 'bad'); } finally { $('send').disabled = false; } };

// ---------- linking ----------
const appBox = (k, a) => { const names = Object.values(a.names).join('، '), left = a.expires ? Math.floor((Date.parse(a.expires) - Date.now()) / 864e5) : null, box = el('div', { className: 'app' });
  const act = (t, fn) => { const b = el('button', { type: 'button', className: 'b s', textContent: t }); b.onclick = async () => { b.disabled = true; try { await fn(); } catch { tell($('top'), 'ما تمش. جرّب تاني.', 'bad'); } b.disabled = false; }; return b; };
  const start = act(a.linked ? 'جدّد الربط' : 'اربط', async () => { location.href = (await ask('/start/' + k, 'POST')).url; });
  box.append(el('div', { className: 'h' }, el('b', { textContent: APP[k] }), a.set ? start : null), el('p', { textContent: a.linked ? 'مربوط: ' + names + (left != null ? '. باقي ' + left + ' يوم على التجديد' : '') : a.set ? 'المفاتيح محفوظة. اضغط اربط ووافق.' : 'مش مربوط. المنشور هيستناك وقت موعده.' }));
  const id = el('input', { type: 'text', autocomplete: 'off', dir: 'ltr' }), sec = el('input', { type: 'password', autocomplete: 'new-password', dir: 'ltr' }), d = el('details', {}, el('summary', { textContent: a.set ? 'غيّر المفاتيح' : 'جهّز الربط' }),
    el('ol', {}, el('li', {}, el('a', { href: DEV[k][0], target: '_blank', rel: 'noopener', textContent: 'افتح صفحة التطبيقات', style: 'color:var(--key)' })), el('li', { textContent: DEV[k][1] }), el('li', { textContent: 'حط اللينك ده في خانة Redirect URI:' })), el('code', { textContent: a.back }),
    el('label', { className: 'f' }, 'Client ID أو App ID', id), el('label', { className: 'f' }, 'Client secret أو App secret', sec));
  const save = act('احفظ المفاتيح', async () => { await ask('/link/' + k, 'POST', { clientId: id.value, secret: sec.value }); await load(); }); save.style.marginTop = '14px'; d.append(save);
  if (a.set) { const un = act('افصل', async () => { await ask('/unlink/' + k, 'POST'); await load(); }); un.style.cssText = 'margin:14px 8px 0'; d.append(un); } box.append(d); return box; };

// ---------- the posts ----------
const target = (p, t) => { const r = el('div', { className: 'st' }, el('b', { textContent: NAME[t.network] }), el('span', { className: t.status, textContent: STATE[t.status] + (t.error ? '. ' + (WHY[t.error] || t.error) : '') })), b = (n, f) => { const x = el('button', { type: 'button', className: 'b s', textContent: n }); x.onclick = async () => { x.disabled = true; try { await f(x); } catch { tell($('top'), 'ما تمش. جرّب تاني.', 'bad'); } x.disabled = false; }; return x; }, a = (n, h) => el('a', { className: 'b s', href: h, target: '_blank', rel: 'noopener', textContent: n });
  if (t.status === 'sent' && t.link && /^https:\\/\\//.test(t.link)) r.append(a('شوفه', t.link));
  if (t.status === 'manual' || t.status === 'failed') { const q = new URLSearchParams(t.network === 'x' ? { text: p.text } : { title: p.title || p.text.split('\\n')[0], text: p.text });
    r.append(b('انسخ الكلام', async x => { await navigator.clipboard.writeText(p.text); x.textContent = 'اتنسخ'; }));
    if (p.media) r.append(Object.assign(a('نزّل الملف', '/api/social/media/' + p.media), { download: 'EffectDraft.' + p.media.split('.')[1] }));
    r.append(t.network === 'x' ? a('افتح X', 'https://x.com/intent/post?' + q) : t.network === 'reddit' ? a('افتح Reddit', 'https://www.reddit.com/submit?' + q) : a(GO[t.network][1], GO[t.network][0]));
    r.append(b('اتنشر', async () => { await ask('/post/' + p.id + '/done', 'POST', { network: t.network }); await load(); }));
    if (t.status === 'failed') r.append(b('جرّب تاني', async () => { await ask('/post/' + p.id + '/again', 'POST', { network: t.network }); await load(); setTimeout(load, 8000); })); }
  return r; };
const postBox = p => { const m = p.media ? el('div', { className: 'm' }, show(p.media)) : null; const del = el('button', { type: 'button', className: 'b s', textContent: 'احذف من هنا' }); let sure = false;
  del.onclick = async () => { if (!sure) { sure = true; del.textContent = 'متأكد؟ احذف'; setTimeout(() => { sure = false; del.textContent = 'احذف من هنا'; }, 4000); return; } try { await ask('/post/' + p.id, 'DELETE'); await load(); } catch (e) { tell($('top'), e.message === 'busy' ? 'المنشور بيتنشر دلوقتي. استنى لما يخلص.' : 'ما اتحذفش.', 'bad'); } };
  return el('article', { className: 'post' + (m ? '' : ' bare') }, m, el('div', {}, el('time', { dateTime: p.at, textContent: when(p.at) }), el('p', { className: 't', textContent: p.text }), ...p.targets.map(t => target(p, t)), el('div', { className: 'row', style: 'margin-top:12px' }, del))); };
const load = async () => { try { D = await ask(''); } catch { return tell($('top'), 'الصفحة ما حمّلتش. حدّثها.', 'bad'); }
  nets(); $('apps').replaceChildren(...Object.entries(D.apps).map(([k, a]) => appBox(k, a))); $('posts').replaceChildren(...(D.posts.length ? D.posts.map(postBox) : [el('p', { className: 'none', textContent: 'لسه مفيش منشورات. اكتب أول واحد فوق.' })])); };
const q = new URLSearchParams(location.search); if (q.get('linked') && APP[q.get('linked')]) tell($('top'), APP[q.get('linked')] + ' اتربط.', 'ok'); else if (q.get('problem')) tell($('top'), PROBLEM[q.get('problem')] || 'الربط ما كملش: ' + q.get('problem'), 'bad'); if (location.search) history.replaceState(null, '', location.pathname);
load();
})();
</script></body></html>`, { headers });
