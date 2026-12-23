// The owner's publishing desk: write once, choose the networks and the time, and every network gets its post.
// Where a network has a free, open door for a program (Facebook, Instagram, Threads, LinkedIn, YouTube) the server posts by
// itself once the account is linked. Where it has none, or nothing is linked yet, the post waits for the owner at its time with
// its text and picture ready, and an email says so. Nothing is ever sent twice: a post whose answer never came is marked, not repeated.
const GRAPH = 'https://graph.facebook.com/v27.0', THREADS = 'https://graph.threads.com', LI = 'https://api.linkedin.com';
const LI_HEAD = { 'Linkedin-Version': '202611', 'X-Restli-Protocol-Version': '2.0.0' };
const HOME = 'https://effectdraft.com', MAX_MEDIA = 95 * 1048576, STALE = 15 * 60e3;
export const NETWORKS = ['youtube', 'instagram', 'facebook', 'tiktok', 'x', 'threads', 'linkedin', 'reddit'];
const APP_OF = { facebook: 'meta', instagram: 'meta', threads: 'threads', linkedin: 'linkedin', youtube: 'youtube' };
export const LIMITS = { youtube: 5000, instagram: 2200, facebook: 60000, tiktok: 2200, x: 280, threads: 500, linkedin: 3000, reddit: 40000 };
const TYPES = { 'image/jpeg': 'jpg', 'video/mp4': 'mp4' }, now = () => new Date().toISOString();
const back = app => `${HOME}/api/admin/social/back/${app}`;

const APPS = {
  meta: { ask: 'https://www.facebook.com/v27.0/dialog/oauth', scope: 'pages_show_list,pages_manage_posts,pages_read_engagement,instagram_basic,instagram_content_publish,business_management' },
  threads: { ask: 'https://threads.com/oauth/authorize', scope: 'threads_basic,threads_content_publish' },
  linkedin: { ask: 'https://www.linkedin.com/oauth/v2/authorization', scope: 'openid profile w_member_social' },
  youtube: { ask: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.readonly', more: { access_type: 'offline', prompt: 'consent' } },
};

// ---------- secrets at rest ----------
const b64 = u => btoa(String.fromCharCode(...u)), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** The key comes from a Worker secret, so a copy of the database alone opens nothing. */
async function vault(env) {
  const seed = env.SOCIAL_KEY || env.RESEND_API_KEY; if (!seed) throw new Error('no_key');
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(seed), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(16), info: new TextEncoder().encode('effectdraft social links') }, raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function seal(env, v) { const iv = crypto.getRandomValues(new Uint8Array(12)); return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await vault(env), new TextEncoder().encode(JSON.stringify(v))))); }
export async function open(env, s) { const [iv, d] = s.split('.'); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, await vault(env), un64(d)))); }

// ---------- talking to the networks ----------
/** What a network said, short and with nothing secret in it. */
const clean = s => String(s || '').replace(/(access_token|client_secret|code|refresh_token)=[^&\s"]+/gi, '$1=…').replace(/\b(EAA|THAA|ya29\.|AQ)[\w.-]{20,}/g, '…').slice(0, 300);
async function call(url, init = {}) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(init.wait || 25000) }), text = await r.text(); let j; try { j = JSON.parse(text); } catch { j = {}; }
  if (!r.ok || j.error) { const e = new Error(clean(j.error?.error_user_msg || j.error?.message || j.error_description || j.message || (typeof j.error === 'string' ? j.error : '') || `HTTP ${r.status}`)); e.answered = true; throw e; }
  return { j, r };
}
const form = o => ({ method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')) });
const post = (o, headers = {}) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(o) });
const inSecs = s => new Date(Date.now() + s * 1000).toISOString();

/** The code from a consent page becomes tokens and the names of the accounts. */
const REDEEM = {
  async meta(id, secret, code) {
    const { j: a } = await call(`${GRAPH}/oauth/access_token`, form({ client_id: id, client_secret: secret, redirect_uri: back('meta'), code }));
    const { j: b } = await call(`${GRAPH}/oauth/access_token`, form({ grant_type: 'fb_exchange_token', client_id: id, client_secret: secret, fb_exchange_token: a.access_token }));
    const { j: c } = await call(`${GRAPH}/me/accounts?${new URLSearchParams({ fields: 'id,name,access_token,instagram_business_account{id,username}', limit: '100', access_token: b.access_token })}`);
    const page = c.data?.find(p => /effect\s*draft/i.test(p.name)) || c.data?.[0]; if (!page) throw new Error('no_page');
    const ig = page.instagram_business_account; // a page's token taken from a long-lived one has no end date
    return { tokens: { page: page.id, token: page.access_token, ig: ig?.id }, names: { facebook: page.name, ...(ig ? { instagram: '@' + ig.username } : {}) } };
  },
  async threads(id, secret, code) {
    const { j: a } = await call(`${THREADS}/oauth/access_token`, form({ client_id: id, client_secret: secret, grant_type: 'authorization_code', redirect_uri: back('threads'), code }));
    const { j: b } = await call(`${THREADS}/access_token?${new URLSearchParams({ grant_type: 'th_exchange_token', client_secret: secret, access_token: a.access_token })}`);
    const { j: me } = await call(`${THREADS}/v1.0/me?${new URLSearchParams({ fields: 'id,username', access_token: b.access_token })}`);
    return { tokens: { user: me.id, token: b.access_token }, names: { threads: '@' + me.username }, expires: inSecs(b.expires_in) };
  },
  async linkedin(id, secret, code) {
    const { j: a } = await call('https://www.linkedin.com/oauth/v2/accessToken', form({ grant_type: 'authorization_code', code, client_id: id, client_secret: secret, redirect_uri: back('linkedin') }));
    const { j: me } = await call(`${LI}/v2/userinfo`, { headers: { Authorization: 'Bearer ' + a.access_token } });
    return { tokens: { author: 'urn:li:person:' + me.sub, token: a.access_token }, names: { linkedin: me.name }, expires: inSecs(a.expires_in) };
  },
  async youtube(id, secret, code) {
    const { j: a } = await call('https://oauth2.googleapis.com/token', form({ grant_type: 'authorization_code', code, client_id: id, client_secret: secret, redirect_uri: back('youtube') }));
    if (!a.refresh_token) throw new Error('no_refresh');
    const { j: c } = await call('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { Authorization: 'Bearer ' + a.access_token } });
    if (!c.items?.length) throw new Error('no_channel');
    return { tokens: { refresh: a.refresh_token }, names: { youtube: c.items[0].snippet.title } };
  },
};

const fileUrl = m => `${HOME}/api/social/media/${m}`, isVideo = m => !!m && m.endsWith('.mp4');
const pause = ms => new Promise(r => setTimeout(r, ms));
/** A picture or film is prepared by Meta first. Not ready in ten seconds: the next round, five minutes on, asks again. */
async function container(k, host, tokens, target, field) {
  for (let i = 0; i < 3; i++) {
    if (i) await pause(4000);
    const { j } = await call(`${host}/${target.remote}?${new URLSearchParams({ fields: field, access_token: tokens.token })}`);
    const s = j[field]; if (s === 'FINISHED') return true; if (s === 'ERROR' || s === 'EXPIRED') { const e = new Error(k + ': ' + s); e.answered = true; throw e; }
  }
  return false;
}
/** Each returns { remote, link } when it is out, or { remote, wait: true } when the network is still preparing it. */
const SEND = {
  async facebook(env, t, p) {
    if (!p.media) { const { j } = await call(`${GRAPH}/${t.page}/feed`, form({ message: p.text, access_token: t.token })); return { remote: j.id, link: 'https://www.facebook.com/' + j.id }; }
    const { j } = isVideo(p.media) ? await call(`${GRAPH}/${t.page}/videos`, form({ file_url: fileUrl(p.media), description: p.text, title: p.title, access_token: t.token }))
      : await call(`${GRAPH}/${t.page}/photos`, form({ url: fileUrl(p.media), caption: p.text, access_token: t.token }));
    return { remote: j.post_id || j.id, link: 'https://www.facebook.com/' + (j.post_id || j.id) };
  },
  async instagram(env, t, p, target) {
    if (!target.remote) { const { j } = await call(`${GRAPH}/${t.ig}/media`, form({ caption: p.text, access_token: t.token, ...(isVideo(p.media) ? { media_type: 'REELS', video_url: fileUrl(p.media) } : { image_url: fileUrl(p.media) }) })); target.remote = j.id; await keep(env, target, 'sending'); }
    if (!await container('Instagram', GRAPH, t, target, 'status_code')) return { remote: target.remote, wait: true };
    const { j } = await call(`${GRAPH}/${t.ig}/media_publish`, form({ creation_id: target.remote, access_token: t.token }));
    const link = await call(`${GRAPH}/${j.id}?${new URLSearchParams({ fields: 'permalink', access_token: t.token })}`).then(x => x.j.permalink, () => null);
    return { remote: j.id, link };
  },
  async threads(env, t, p, target) {
    const at = `${THREADS}/v1.0`;
    if (!target.remote) { const { j } = await call(`${at}/${t.user}/threads`, form({ text: p.text, access_token: t.token, media_type: !p.media ? 'TEXT' : isVideo(p.media) ? 'VIDEO' : 'IMAGE', ...(p.media ? { [isVideo(p.media) ? 'video_url' : 'image_url']: fileUrl(p.media) } : {}) })); target.remote = j.id; await keep(env, target, 'sending'); }
    if (!await container('Threads', at, t, target, 'status')) return { remote: target.remote, wait: true };
    const { j } = await call(`${at}/${t.user}/threads_publish`, form({ creation_id: target.remote, access_token: t.token }));
    const link = await call(`${at}/${j.id}?${new URLSearchParams({ fields: 'permalink', access_token: t.token })}`).then(x => x.j.permalink, () => null);
    return { remote: j.id, link };
  },
  async linkedin(env, t, p) {
    const head = { ...LI_HEAD, Authorization: 'Bearer ' + t.token }; let content;
    if (p.media) {
      const file = await env.DOWNLOADS.get('social/' + p.media); if (!file) throw new Error('media_gone');
      if (isVideo(p.media)) {
        const { j } = await call(`${LI}/rest/videos?action=initializeUpload`, post({ initializeUploadRequest: { owner: t.author, fileSizeBytes: file.size, uploadCaptions: false, uploadThumbnail: false } }, head)), v = j.value, ids = [];
        for (const part of v.uploadInstructions) {
          const piece = await env.DOWNLOADS.get('social/' + p.media, { range: { offset: part.firstByte, length: part.lastByte - part.firstByte + 1 } });
          const { r } = await call(part.uploadUrl, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: await piece.arrayBuffer(), wait: 60000 }); ids.push(r.headers.get('etag'));
        }
        await call(`${LI}/rest/videos?action=finalizeUpload`, post({ finalizeUploadRequest: { video: v.video, uploadToken: v.uploadToken || '', uploadedPartIds: ids } }, head));
        content = { media: { title: p.title || 'EffectDraft', id: v.video } };
      } else {
        const { j } = await call(`${LI}/rest/images?action=initializeUpload`, post({ initializeUploadRequest: { owner: t.author } }, head));
        await call(j.value.uploadUrl, { method: 'PUT', headers: { Authorization: 'Bearer ' + t.token }, body: await file.arrayBuffer(), wait: 60000 });
        content = { media: { title: p.title || 'EffectDraft', id: j.value.image } };
      }
    }
    const { r } = await call(`${LI}/rest/posts`, post({ author: t.author, commentary: p.text.replace(/[\\|{}@[\]()<>*_~]/g, '\\$&'), visibility: 'PUBLIC', distribution: { feedDistribution: 'MAIN_FEED', targetEntities: [], thirdPartyDistributionChannels: [] }, ...(content ? { content } : {}), lifecycleState: 'PUBLISHED', isReshareDisabledByAuthor: false }, head));
    const id = r.headers.get('x-restli-id'); return { remote: id, link: id && 'https://www.linkedin.com/feed/update/' + id };
  },
  async youtube(env, t, p, target, link) {
    const { j: a } = await call('https://oauth2.googleapis.com/token', form({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: link.client_id, client_secret: await open(env, link.secret) }));
    const file = await env.DOWNLOADS.get('social/' + p.media); if (!file) throw new Error('media_gone');
    const title = (p.title || p.text.split('\n')[0]).replace(/[<>]/g, '').slice(0, 100);
    const { r } = await call('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', post({ snippet: { title, description: p.text.replace(/[<>]/g, ''), categoryId: '28' }, status: { privacyStatus: 'public', selfDeclaredMadeForKids: false } }, { Authorization: 'Bearer ' + a.access_token, 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(file.size) }));
    const { j } = await call(r.headers.get('Location'), { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(file.size) }, body: file.body, wait: 240000 });
    // Google keeps films from a project it has not audited private; the desk says so instead of calling them published
    return { remote: j.id, link: 'https://youtu.be/' + j.id, note: j.status?.privacyStatus === 'public' ? null : 'private_until_audit' };
  },
};

// ---------- the round ----------
const keep = (env, t, status, x = {}) => env.DB.prepare('UPDATE social_targets SET status=?,remote=?,link=?,error=?,updated_at=? WHERE post_id=? AND network=?').bind(status, x.remote ?? t.remote ?? null, x.link ?? null, x.error ?? null, now(), t.post_id, t.network).run();
/** Can the server post this there by itself? */
const able = (network, media, links) => { const l = links[APP_OF[network]]; if (!l?.tokens || !JSON.parse(l.names || '{}')[network]) return false; return network === 'youtube' ? isVideo(media) : network === 'instagram' ? !!media : true; };
const linksOf = async env => Object.fromEntries(((await env.DB.prepare('SELECT * FROM social_links').all()).results || []).map(l => [l.app, l]));

export async function runSocial(env, owner) {
  const due = await env.DB.prepare(`SELECT t.*, p.title, p.text, p.media FROM social_targets t JOIN social_posts p ON p.id=t.post_id
    WHERE p.publish_at<=? AND t.status IN ('waiting','processing','sending') ORDER BY p.publish_at LIMIT 12`).bind(now()).all().then(r => r.results || [], () => []);
  if (!due.length) return 0;
  const links = await linksOf(env), byHand = [];
  await Promise.all(due.map(async t => {
    const old = Date.now() - Date.parse(t.updated_at) > STALE;
    if (t.status === 'sending') { if (old) await keep(env, t, 'failed', { error: 'no_answer' }); return; }
    if (t.status === 'waiting' && !able(t.network, t.media, links)) {
      const got = await env.DB.prepare("UPDATE social_targets SET status='manual',updated_at=? WHERE post_id=? AND network=? AND status='waiting'").bind(now(), t.post_id, t.network).run();
      if (got.meta.changes) byHand.push(t); return;
    }
    // one round takes a post, whatever else runs at the same time
    const got = await env.DB.prepare("UPDATE social_targets SET status='sending',updated_at=? WHERE post_id=? AND network=? AND status=? AND updated_at=?").bind(now(), t.post_id, t.network, t.status, t.updated_at).run();
    if (!got.meta.changes) return;
    const link = links[APP_OF[t.network]];
    try {
      const r = await SEND[t.network](env, await open(env, link.tokens), t, t, link);
      await keep(env, t, r.wait ? 'processing' : 'sent', { ...r, error: r.note });
    } catch (e) {
      // an error the network answered with is final; silence may mean the post is out, so it is never sent again by itself
      await keep(env, t, 'failed', { error: e.answered || !/abort|timeout|network/i.test(e.name + e.message) ? clean(e.message) : 'no_answer' });
    }
  }));
  if (byHand.length && owner && env.RESEND_API_KEY) await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: 'EffectDraft <email@effectdraft.com>', to: [owner], subject: 'منشور جه معاده', text: `المنشور ده جاهز للنشر على: ${[...new Set(byHand.map(x => x.network))].join('، ')}\n\n${byHand[0].text.slice(0, 300)}\n\nالكلام والصورة جاهزين هنا: ${HOME}/admin/social` }) }).catch(() => {});
  return due.length;
}
/** Once a day: Threads gives another sixty days to a token before it ends. LinkedIn has no such door, so the desk shows the date. */
export async function renewSocial(env) {
  const l = await env.DB.prepare("SELECT * FROM social_links WHERE app='threads' AND tokens IS NOT NULL").first().catch(() => null);
  if (!l || Date.parse(l.expires_at) - Date.now() > 30 * 864e5) return;
  try { const t = await open(env, l.tokens), { j } = await call(`${THREADS}/refresh_access_token?${new URLSearchParams({ grant_type: 'th_refresh_token', access_token: t.token })}`);
    await env.DB.prepare("UPDATE social_links SET tokens=?,expires_at=? WHERE app='threads'").bind(await seal(env, { ...t, token: j.access_token }), inSecs(j.expires_in)).run(); } catch (e) { console.error('threads renew', clean(e.message)); }
}

// ---------- the pictures and films ----------
const MEDIA = /^[0-9a-f]{32}\.(jpg|mp4)$/;
/** Open to the networks, which fetch the file themselves; its name is 128 random bits. */
export async function socialMedia(env, req, name) {
  if (!MEDIA.test(name) || !['GET', 'HEAD'].includes(req.method)) return new Response(null, { status: 404 });
  const head = await env.DOWNLOADS.head('social/' + name); if (!head) return new Response(null, { status: 404 });
  const h = new Headers({ 'Content-Type': isVideo(name) ? 'video/mp4' : 'image/jpeg', 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'private, max-age=3600' });
  const m = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get('Range') || ''); let range, status = 200;
  if (m && +m[1] < head.size) { const end = Math.min(m[2] ? +m[2] : head.size - 1, head.size - 1); if (end >= +m[1]) { range = { offset: +m[1], length: end - m[1] + 1 }; status = 206; h.set('Content-Range', `bytes ${m[1]}-${end}/${head.size}`); } }
  h.set('Content-Length', String(range ? range.length : head.size));
  if (req.method === 'HEAD') return new Response(null, { status, headers: h });
  return new Response((await env.DOWNLOADS.get('social/' + name, range ? { range } : undefined)).body, { status, headers: h });
}
async function putMedia(env, req, json) {
  const ext = TYPES[(req.headers.get('Content-Type') || '').split(';')[0]], size = +req.headers.get('Content-Length');
  if (!ext) return json({ error: 'type' }, 415); if (!(size > 0) || size > MAX_MEDIA) return json({ error: 'size' }, 413);
  const name = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('') + '.' + ext;
  await env.DOWNLOADS.put('social/' + name, req.body, { httpMetadata: { contentType: req.headers.get('Content-Type') } });
  const first = new Uint8Array(await (await env.DOWNLOADS.get('social/' + name, { range: { offset: 0, length: 12 } })).arrayBuffer());
  const real = ext === 'jpg' ? first[0] === 0xff && first[1] === 0xd8 && first[2] === 0xff : String.fromCharCode(...first.slice(4, 8)) === 'ftyp';
  if (!real) { await env.DOWNLOADS.delete('social/' + name); return json({ error: 'type' }, 415); }
  return json({ media: name });
}

// ---------- the desk's own requests; the caller has already checked that this is the owner ----------
const line = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, n) : '';
function readPost(b) {
  const text = line(b.text, 5000), title = line(b.title, 100), at = b.publishAt ? Date.parse(b.publishAt) : Date.now();
  const networks = Array.isArray(b.networks) ? [...new Set(b.networks)].filter(n => NETWORKS.includes(n)) : [], media = b.media ? String(b.media) : null;
  if (!text || !networks.length || !Number.isFinite(at) || at > Date.now() + 366 * 864e5 || (media && !MEDIA.test(media))) return null;
  const long = networks.find(n => [...text].length > LIMITS[n]); if (long) return { error: 'too_long', network: long };
  return { text, title, networks, media, at: new Date(Math.max(at, Date.now())).toISOString() };
}
export async function handleSocial(req, env, ctx, url, path, body, owner, json) {
  const rest = path.slice('/api/admin/social'.length), go = () => ctx.waitUntil(runSocial(env, owner));
  if (rest === '' && req.method === 'GET') {
    const [links, posts, targets] = await Promise.all([linksOf(env), env.DB.prepare('SELECT * FROM social_posts ORDER BY publish_at DESC LIMIT 200').all(), env.DB.prepare('SELECT t.post_id,t.network,t.status,t.link,t.error FROM social_targets t JOIN (SELECT id FROM social_posts ORDER BY publish_at DESC LIMIT 200) p ON p.id=t.post_id').all()]);
    const by = Map.groupBy(targets.results, t => t.post_id);
    return json({ limits: LIMITS, apps: Object.fromEntries(Object.keys(APPS).map(a => [a, { set: !!links[a], linked: !!links[a]?.tokens, names: JSON.parse(links[a]?.names || '{}'), expires: links[a]?.expires_at || null, back: back(a) }])),
      posts: posts.results.map(p => ({ id: p.id, title: p.title, text: p.text, media: p.media, at: p.publish_at, targets: (by.get(p.id) || []).map(({ network, status, link, error }) => ({ network, status, link, error })) })) });
  }
  if (rest === '/media' && req.method === 'PUT') return putMedia(env, req, json);
  if (rest === '/post' && req.method === 'POST') {
    const p = readPost(body); if (!p || p.error) return json(p || { error: 'invalid' }, 400);
    if (p.media && !await env.DOWNLOADS.head('social/' + p.media)) return json({ error: 'media' }, 400);
    const id = crypto.randomUUID();
    await env.DB.batch([env.DB.prepare('INSERT INTO social_posts(id,title,text,media,publish_at,created_at) VALUES(?,?,?,?,?,?)').bind(id, p.title, p.text, p.media, p.at, now()),
      ...p.networks.map(n => env.DB.prepare("INSERT INTO social_targets(post_id,network,status,updated_at) VALUES(?,?,'waiting',?)").bind(id, n, now()))]);
    // a request may work for thirty seconds after its answer: enough for words and pictures. A film leaves with the next five-minute round.
    if (Date.parse(p.at) <= Date.now() + 1000 && !isVideo(p.media)) go(); return json({ ok: true, id }, 201);
  }
  const one = /^\/post\/([0-9a-f-]{36})(?:\/(done|again))?$/.exec(rest);
  if (one && req.method === 'DELETE' && !one[2]) { // what is already out stays out; only what waits is dropped
    const busy = await env.DB.prepare("SELECT 1 AS x FROM social_targets WHERE post_id=? AND status IN ('sending','processing')").bind(one[1]).first(); if (busy) return json({ error: 'busy' }, 409);
    const p = await env.DB.prepare('SELECT media FROM social_posts WHERE id=?').bind(one[1]).first(); if (!p) return json({ error: 'not_found' }, 404);
    await env.DB.batch([env.DB.prepare('DELETE FROM social_targets WHERE post_id=?').bind(one[1]), env.DB.prepare('DELETE FROM social_posts WHERE id=?').bind(one[1])]);
    if (p.media && !await env.DB.prepare('SELECT 1 AS x FROM social_posts WHERE media=?').bind(p.media).first()) await env.DOWNLOADS.delete('social/' + p.media);
    return json({ ok: true });
  }
  if (one && one[2] && req.method === 'POST' && NETWORKS.includes(body.network)) {
    const [from, to] = one[2] === 'done' ? ["('manual','failed')", 'sent'] : ["('failed')", 'waiting'];
    const r = await env.DB.prepare(`UPDATE social_targets SET status=?,error=NULL,remote=NULL,updated_at=? WHERE post_id=? AND network=? AND status IN ${from}`).bind(to, now(), one[1], body.network).run();
    if (r.meta.changes && to === 'waiting' && !isVideo((await env.DB.prepare('SELECT media FROM social_posts WHERE id=?').bind(one[1]).first()).media)) go(); return json({ ok: !!r.meta.changes }, r.meta.changes ? 200 : 409);
  }
  const app = /^\/(link|start|back|unlink)\/(\w+)$/.exec(rest); if (!app || !Object.hasOwn(APPS, app[2])) return json({ error: 'not_found' }, 404);
  const name = app[2], A = APPS[name];
  if (app[1] === 'link' && req.method === 'POST') {
    const id = line(body.clientId, 200), secret = line(body.secret, 300); if (!/^[\w.-]{5,200}$/.test(id) || secret.length < 8) return json({ error: 'invalid' }, 400);
    await env.DB.prepare('INSERT INTO social_links(app,client_id,secret) VALUES(?,?,?) ON CONFLICT(app) DO UPDATE SET client_id=excluded.client_id,secret=excluded.secret,tokens=NULL,names=NULL,expires_at=NULL,linked_at=NULL').bind(name, id, await seal(env, secret)).run();
    return json({ ok: true });
  }
  if (app[1] === 'unlink' && req.method === 'POST') { await env.DB.prepare('DELETE FROM social_links WHERE app=?').bind(name).run(); return json({ ok: true }); }
  const l = await env.DB.prepare('SELECT * FROM social_links WHERE app=?').bind(name).first();
  if (app[1] === 'start' && req.method === 'POST') {
    if (!l) return json({ error: 'not_set' }, 409);
    const state = crypto.randomUUID() + crypto.randomUUID();
    await env.DB.batch([env.DB.prepare('DELETE FROM social_states WHERE until<?').bind(now()), env.DB.prepare('INSERT INTO social_states(state,app,until) VALUES(?,?,?)').bind(state, name, inSecs(600))]);
    return json({ url: `${A.ask}?${new URLSearchParams({ client_id: l.client_id, redirect_uri: back(name), response_type: 'code', scope: A.scope, state, ...A.more })}` });
  }
  if (app[1] === 'back' && req.method === 'GET') {
    const home = why => Response.redirect(`${HOME}/admin/social?${why}`, 302);
    const st = await env.DB.prepare('DELETE FROM social_states WHERE state=? AND app=? AND until>? RETURNING app').bind(url.searchParams.get('state') || '', name, now()).first();
    if (!st || !l) return home('problem=state'); if (!url.searchParams.get('code')) return home('problem=refused');
    try {
      const r = await REDEEM[name](l.client_id, await open(env, l.secret), url.searchParams.get('code'));
      await env.DB.prepare('UPDATE social_links SET tokens=?,names=?,expires_at=?,linked_at=? WHERE app=?').bind(await seal(env, r.tokens), JSON.stringify(r.names), r.expires || null, now(), name).run(); return home('linked=' + name);
    } catch (e) { console.error('social link', name, clean(e.message)); return home('problem=' + encodeURIComponent(clean(e.message))); }
  }
  return json({ error: 'not_found' }, 404);
}
