// What people give to Draft Fonts and AssetDraft: a font family with its styles, or a picture, a video or a sound. The person
// sends the files and says who made them; the owner looks and says yes or no; only then can anybody else see them.
// Routes (all under /api/library): GET ?kind= · GET /mine · POST · PUT /:id/files/:n · POST /:id/submit · DELETE /:id · GET /:id/:n
// The owner's desk: GET /api/admin/library · POST /api/admin/library/:id { status, note }
const MB = 1048576, now = () => new Date().toISOString();
const COVER = 90, SMALL = 91, MAX = { font: 5 * MB, asset: 50 * MB, picture: 2 * MB }, DRAFTS = 20, WAITING = 60;
const CLASSES = ['Sans serif', 'Serif', 'Slab serif', 'Display', 'Script', 'Handwritten', 'Monospaced', 'Naskh', 'Kufi'], LANGS = ['Latin', 'Arabic', 'Japanese'];
export const TYPES = ['photo', 'illustration', 'pattern', 'background', 'video', 'audio'];
const LICENSES = { font: ['ofl', 'free'], asset: ['cc0', 'free'] };
const line = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '';
const words = (v, n) => [...new Set((Array.isArray(v) ? v : []).map(x => line(x, 40).toLowerCase()).filter(Boolean))].slice(0, n);
const web = v => { try { const u = new URL(String(v || '')); return u.protocol === 'https:' ? u.href.slice(0, 200) : ''; } catch { return ''; } };

/** The kind of a file, from its first bytes; what the browser says about it is not believed. */
export function kindOf(b) {
  const s = String.fromCharCode(...b.subarray(0, 16)), h = [...b.subarray(0, 4)].map(x => x.toString(16).padStart(2, '0')).join('');
  if (h === '00010000' || s.startsWith('true')) return 'font/ttf'; if (s.startsWith('OTTO')) return 'font/otf'; if (s.startsWith('wOF2')) return 'font/woff2'; if (s.startsWith('wOFF')) return 'font/woff';
  if (h.startsWith('ffd8ff')) return 'image/jpeg'; if (h === '89504e47') return 'image/png'; if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'image/webp'; if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') return 'audio/wav';
  if (s.slice(4, 8) === 'ftyp') return 'video/mp4'; if (s.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe6) === 0xe2)) return 'audio/mpeg'; if (/^\ufeff?\s*<(svg|\?xml|!--)/.test(new TextDecoder().decode(b.subarray(0, 300)))) return 'image/svg+xml'; return '';
}
const FONT = /^font\/(ttf|otf)$/, PICTURE = /^image\/(jpeg|png|webp)$/;
const safeSvg = t => /<svg[\s>]/i.test(t) && !/<\s*(script|foreignObject|iframe|object|embed|use[^>]+href\s*=\s*["']?\s*(https?:|\/\/|data:))/i.test(t) && !/[\s\"'\/]on[a-z]+\s*=/i.test(t) && !/javascript:/i.test(t) && !/<!ENTITY/i.test(t);

/** What a person wrote about it, cleaned, or the name of what is missing. */
export function readMeta(kind, m) {
  if (!m || typeof m !== 'object') return { missing: 'meta' };
  if (!LICENSES[kind].includes(m.license)) return { missing: 'license' }; if (m.mine !== true) return { missing: 'mine' };
  const by = line(m.by, 80); if (!by) return { missing: 'by' };
  if (kind === 'font') { const title = line(String(m.family || '').replace(/["'`<>&\\;{}]/g, ' '), 60); /* it is written into styles */ if (title.length < 2) return { missing: 'family' }; if (!CLASSES.includes(m.cls)) return { missing: 'cls' }; const lang = LANGS.filter(l => (m.lang || []).includes(l)); if (!lang.length) return { missing: 'lang' };
    const styles = (Array.isArray(m.styles) ? m.styles : []).slice(0, 18).map(s => ({ w: Math.min(900, Math.max(100, Math.round((+s?.w || 400) / 100) * 100)), i: !!s?.i, v: Array.isArray(s?.v) && s.v.length === 2 && s.v.every(x => x >= 1 && x <= 1000) ? s.v.map(Math.round) : null })); if (!styles.length) return { missing: 'styles' };
    return { title, meta: { by, cls: m.cls, lang, tags: words(m.tags, 8), license: m.license, site: web(m.site), about: line(m.about, 400), styles } }; }
  const title = line(m.title, 90); if (title.length < 3) return { missing: 'title' }; if (!TYPES.includes(m.type)) return { missing: 'type' }; const tags = words(m.tags, 30); if (tags.length < 5) return { missing: 'tags' }; if (m.people && m.consent !== true) return { missing: 'consent' };
  const n = v => Math.min(100000, Math.max(0, Math.round(+v || 0))); return { title, meta: { by, type: m.type, tags, license: m.license, ai: !!m.ai, people: !!m.people, w: n(m.w), h: n(m.h), secs: n(m.secs) } };
}

const files = async (env, ids) => { const m = new Map(ids.map(i => [i, []])); for (let i = 0; i < ids.length; i += 80) { const part = ids.slice(i, i + 80); if (part.length) for (const f of (await env.DB.prepare(`SELECT * FROM library_files WHERE item_id IN (${part.map(() => '?').join()}) ORDER BY n`).bind(...part).all()).results) m.get(f.item_id).push({ n: f.n, name: f.name, mime: f.mime, size: f.size }); } return m; };
const shape = async (env, rows, own) => { const f = await files(env, rows.map(r => r.id)); return rows.map(r => ({ id: r.id, kind: r.kind, title: r.title, ...JSON.parse(r.meta), files: f.get(r.id), downloads: r.downloads, at: r.updated_at, ...(own ? { status: r.status, note: r.note } : {}) })); };
const wipe = async (env, id) => { const l = (await env.DB.prepare('SELECT n FROM library_files WHERE item_id=?').bind(id).all()).results; if (l.length) await env.DOWNLOADS.delete(l.map(f => `library/${id}/${f.n}`)); await env.DB.batch([env.DB.prepare('DELETE FROM library_files WHERE item_id=?').bind(id), env.DB.prepare('DELETE FROM library_items WHERE id=?').bind(id)]); };
/** Everything a person gave goes when their account goes. */
export async function dropLibrary(env, userId) { const l = await env.DB.prepare('SELECT id FROM library_items WHERE user_id=?').bind(userId).all().catch(() => null); for (const r of l?.results || []) await wipe(env, r.id); }
export const libraryOf = async (env, userId) => { const l = await env.DB.prepare('SELECT * FROM library_items WHERE user_id=? ORDER BY created_at').bind(userId).all().catch(() => null); return l ? shape(env, l.results, true) : []; };
const mail = (env, to, subject, text) => env.RESEND_API_KEY && to ? fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'EffectDraft <email@effectdraft.com>', reply_to: 'support@effectdraft.com', to: [to], subject, text }) }).catch(e => console.error('library mail', e.message)) : null;

/** site: { json, person(): the signed-in account or null, admin(): boolean, limit(key, n, secs), owner: address } */
export async function handleLibrary(req, env, ctx, url, path, body, site) {
  const { json } = site; if (!env.DOWNLOADS) return json({ error: 'not_ready' }, 503);
  if (path === '/api/library' && req.method === 'GET') { const kind = url.searchParams.get('kind') === 'asset' ? 'asset' : 'font', l = await env.DB.prepare("SELECT * FROM library_items WHERE kind=? AND status='approved' ORDER BY updated_at DESC LIMIT 600").bind(kind).all(); return json({ items: await shape(env, l.results) }); }
  const css = path.match(/^\/api\/library\/([0-9a-f]{32})\/font\.css$/); if (css && req.method === 'GET') return fontCss(env, css[1]);
  const one = path.match(/^\/api\/library\/([0-9a-f]{32})\/(\d{1,2})$/);
  if (one && ['GET', 'HEAD'].includes(req.method)) return serve(req, env, url, one[1], +one[2], site);
  const u = await site.person(); if (!u) return json({ error: 'signin' }, 401);
  if (path === '/api/library/mine' && req.method === 'GET') return json({ items: (await libraryOf(env, u.id)).reverse(), owner: await site.admin() });
  if (path === '/api/library' && req.method === 'POST') {
    const kind = body.kind === 'asset' ? 'asset' : body.kind === 'font' ? 'font' : null; if (!kind) return json({ error: 'kind' }, 400); if (!u.verified_at) return json({ error: 'unverified' }, 403);
    const m = readMeta(kind, body.meta); if (m.missing) return json({ error: 'missing', what: m.missing }, 400); if (!await site.limit(`library:${u.id}`, 60, 3600)) return json({ error: 'locked' }, 429);
    if (kind === 'font' && await env.DB.prepare("SELECT 1 AS x FROM library_items WHERE kind='font' AND lower(title)=lower(?) AND status IN ('approved','pending') AND user_id<>?").bind(m.title, u.id).first()) return json({ error: 'taken' }, 409);
    const c = await env.DB.prepare("SELECT SUM(status='draft') AS d, SUM(status='pending') AS p FROM library_items WHERE user_id=?").bind(u.id).first(); if (c.p >= WAITING) return json({ error: 'waiting' }, 429);
    if (c.d >= DRAFTS) for (const r of (await env.DB.prepare("SELECT id FROM library_items WHERE user_id=? AND status='draft' ORDER BY created_at LIMIT 10").bind(u.id).all()).results) await wipe(env, r.id); // uploads that were never finished
    const id = crypto.randomUUID().replace(/-/g, ''), t = now(); await env.DB.prepare("INSERT INTO library_items(id,kind,user_id,title,meta,status,created_at,updated_at) VALUES(?,?,?,?,?,'draft',?,?)").bind(id, kind, u.id, m.title, JSON.stringify(m.meta), t, t).run(); return json({ id }, 201); }
  const put = path.match(/^\/api\/library\/([0-9a-f]{32})\/files\/(\d{1,2})$/), act = path.match(/^\/api\/library\/([0-9a-f]{32})(\/submit)?$/), id = (put || act || [])[1]; if (!id) return json({ error: 'not_found' }, 404);
  const it = await env.DB.prepare('SELECT * FROM library_items WHERE id=? AND user_id=?').bind(id, u.id).first(); if (!it) return json({ error: 'not_found' }, 404); const meta = JSON.parse(it.meta);
  if (put && req.method === 'PUT') {
    const n = +put[2]; if (it.status !== 'draft' && !(n === COVER && (it.status === 'pending' || await site.admin()))) return json({ error: 'sent' }, 409); // what was reviewed does not change; the owner may change a cover at any time
    const main = it.kind === 'font' ? n < meta.styles.length : n === 0; if (!main && n !== COVER && n !== SMALL) return json({ error: 'place' }, 400);
    const size = +req.headers.get('Content-Length') || 0, top = main ? MAX[it.kind] : MAX.picture; if (!size || !req.body) return json({ error: 'empty' }, 400); if (size > top) return json({ error: 'size', max: top }, 413); if (!await site.limit(`library-up:${u.id}`, 400, 3600)) return json({ error: 'locked' }, 429);
    const data = new Uint8Array(await req.arrayBuffer()); if (!data.length) return json({ error: 'empty' }, 400); if (data.length > top) return json({ error: 'size', max: top }, 413);
    const mime = kindOf(data.subarray(0, 400)), sound = ['audio/mpeg', 'audio/wav'].includes(mime);
    const fits = !main ? PICTURE.test(mime) : it.kind === 'font' ? FONT.test(mime) : meta.type === 'video' ? mime === 'video/mp4' : meta.type === 'audio' ? sound : PICTURE.test(mime) || mime === 'image/svg+xml'; if (!fits) return json({ error: 'type' }, 415);
    if (mime === 'image/svg+xml' && (data.length > 4 * MB || !safeSvg(new TextDecoder().decode(data)))) return json({ error: 'svg' }, 415);
    await env.DOWNLOADS.put(`library/${id}/${n}`, data);
    await env.DB.prepare('INSERT INTO library_files(item_id,n,name,mime,size) VALUES(?,?,?,?,?) ON CONFLICT(item_id,n) DO UPDATE SET name=excluded.name,mime=excluded.mime,size=excluded.size').bind(id, n, line(url.searchParams.get('name'), 100) || 'file', mime, data.length).run(); if (it.status !== 'draft') await env.DB.prepare('UPDATE library_items SET updated_at=? WHERE id=?').bind(now(), id).run(); return json({ ok: true, mime, size: data.length }); }
  if (act && act[2] && req.method === 'POST') {
    if (it.status !== 'draft') return json({ error: 'sent' }, 409); const have = new Set((await files(env, [id])).get(id).map(f => f.n)), need = it.kind === 'font' ? meta.styles.map((_, i) => i) : [0, ...(meta.type === 'audio' ? [] : [SMALL])], lack = need.filter(n => !have.has(n)); if (lack.length) return json({ error: 'files', lack }, 400);
    const mine = await site.admin(); await env.DB.prepare('UPDATE library_items SET status=?,updated_at=? WHERE id=?').bind(mine ? 'approved' : 'pending', now(), id).run();
    if (!mine) ctx.waitUntil(Promise.resolve(mail(env, site.owner, `للمراجعة: ${it.title}`, `${it.kind === 'font' ? 'خط جديد' : 'ملف جديد'} مستني رأيك: ${it.title}، من ${meta.by}.\n\nراجعه من هنا: https://effectdraft.com/admin/library`))); return json({ ok: true, status: mine ? 'approved' : 'pending' }); }
  if (act && !act[2] && req.method === 'DELETE') { await wipe(env, id); return json({ ok: true }); }
  return json({ error: 'not_found' }, 404);
}
/** One line in the head of a website brings the family (Draft Fonts, web projects). */
async function fontCss(env, id) {
  const it = await env.DB.prepare("SELECT title,meta FROM library_items WHERE id=? AND kind='font' AND status='approved'").bind(id).first(); if (!it) return new Response('/* not found */', { status: 404, headers: { 'Content-Type': 'text/css', 'Cache-Control': 'no-store' } });
  const name = JSON.stringify(it.title).replace(/[<>]/g, ''), css = JSON.parse(it.meta).styles.map((s, n) => `@font-face{font-family:${name};font-style:${s.i ? 'italic' : 'normal'};font-weight:${s.v ? s.v.join(' ') : s.w};font-display:swap;src:url(https://effectdraft.com/api/library/${id}/${n})}`).join('\n');
  return new Response(css, { headers: { 'Content-Type': 'text/css; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' } });
}
async function serve(req, env, url, id, n, site) {
  const it = await env.DB.prepare('SELECT i.kind,i.status,i.user_id,f.name,f.mime,f.size FROM library_files f JOIN library_items i ON i.id=f.item_id WHERE i.id=? AND f.n=?').bind(id, n).first(), no = () => new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } }); if (!it) return no();
  const open = it.status === 'approved'; if (!open && !await site.admin()) { const u = await site.person(); if (!u || u.id !== it.user_id) return no(); }
  const take = url.searchParams.has('download'); if (take && open && req.method === 'GET' && await site.limit(`library-dl:${id}:${site.ip}`, 1, 86400)) await env.DB.prepare('UPDATE library_items SET downloads=downloads+1 WHERE id=?').bind(id).run();
  const h = new Headers({ 'Content-Type': it.mime, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'Cache-Control': open ? 'public, max-age=3600' : 'private, no-store', 'Accept-Ranges': 'bytes', 'Cross-Origin-Resource-Policy': 'cross-origin' }); if (open) h.set('Access-Control-Allow-Origin', '*');
  if (take) h.set('Content-Disposition', `attachment; filename="${it.name.replace(/[^\x20-\x7e]|["\\/]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(it.name).replace(/['()*]/g, c => '%' + c.charCodeAt(0).toString(16))}`);
  let range, status = 200; const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('Range') || ''); if (r && (r[1] || r[2])) { const a = r[1] ? +r[1] : Math.max(0, it.size - +r[2]), z = r[1] && r[2] ? Math.min(+r[2], it.size - 1) : it.size - 1; if (a > z) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${it.size}` } }); range = { offset: a, length: z - a + 1 }; status = 206; h.set('Content-Range', `bytes ${a}-${z}/${it.size}`); } h.set('Content-Length', String(range ? range.length : it.size));
  if (req.method === 'HEAD') return new Response(null, { status, headers: h }); const o = await env.DOWNLOADS.get(`library/${id}/${n}`, range ? { range } : undefined); return o ? new Response(o.body, { status, headers: h }) : no();
}
/** The owner's side: what waits, and yes or no. */
export async function handleLibraryDesk(req, env, ctx, url, path, body, site) {
  const { json } = site;
  if (path === '/api/admin/library' && req.method === 'GET') { const l = await env.DB.prepare("SELECT i.*,u.name AS who,u.lang AS lang FROM library_items i JOIN users u ON u.id=i.user_id WHERE i.status<>'draft' ORDER BY (i.status='pending') DESC, i.updated_at DESC LIMIT 300").all(), out = await shape(env, l.results, true); return json({ items: out.map((o, i) => ({ ...o, who: l.results[i].who })) }); }
  const m = path.match(/^\/api\/admin\/library\/([0-9a-f]{32})$/); if (!m || req.method !== 'POST') return json({ error: 'not_found' }, 404); if (body.status === 'delete') { await wipe(env, m[1]); return json({ ok: true }); } if (!['approved', 'rejected'].includes(body.status)) return json({ error: 'status' }, 400);
  const note = line(body.note, 400); if (body.status === 'rejected' && !note) return json({ error: 'note' }, 400); const it = await env.DB.prepare("SELECT i.title,i.kind,i.status,i.updated_at,u.email,u.name,u.lang FROM library_items i JOIN users u ON u.id=i.user_id WHERE i.id=? AND i.status<>'draft'").bind(m[1]).first(); if (!it) return json({ error: 'not_found' }, 404); if (it.status === body.status) return json({ ok: true }); if (body.at !== it.updated_at) return json({ error: 'changed' }, 409); // the cover changed after the owner looked
  await env.DB.prepare('UPDATE library_items SET status=?,note=?,updated_at=? WHERE id=?').bind(body.status, body.status === 'rejected' ? note : '', now(), m[1]).run(); const ar = it.lang === 'ar', yes = body.status === 'approved', where = it.kind === 'font' ? 'Draft Fonts' : 'AssetDraft';
  ctx.waitUntil(Promise.resolve(mail(env, it.email, yes ? (ar ? `"${it.title}" بقى على ${where}` : `"${it.title}" is on ${where}`) : (ar ? `بخصوص "${it.title}"` : `About "${it.title}"`), yes ? (ar ? `أهلًا ${it.name}،\n\nراجعنا "${it.title}" وبقى متاح لكل الناس على ${where}. شكرًا إنك شاركته.\n\nEffectDraft` : `Hi ${it.name},\n\nWe looked at "${it.title}" and it is now open to everybody on ${where}. Thank you for sharing it.\n\nEffectDraft`)
    : (ar ? `أهلًا ${it.name}،\n\nشكرًا إنك بعت "${it.title}". ما قدرناش ننزّله على ${where} دلوقتي، والسبب: ${note}\n\nتقدر تعدّله وتبعته تاني في أي وقت، ولو عندك سؤال رد على الرسالة دي.\n\nEffectDraft` : `Hi ${it.name},\n\nThank you for sending "${it.title}". We could not put it on ${where} this time, because: ${note}\n\nYou can change it and send it again at any time, and if you have a question, reply to this email.\n\nEffectDraft`)))); return json({ ok: true });
}
