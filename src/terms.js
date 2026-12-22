// The agreement signed at a person's first sign-in. New accounts sign the current terms once; accounts made before
// this existed are not stopped. If the table is not there yet, nobody is asked and nothing breaks.
export const TERMS_VERSION = '2026-12-18';
const FROM = '2026-12-23T00:00:00.000Z';
const POINTS = 6000, SIDE = [3000, 1800, 200]; // the pad is 300 × 180, in tenths; the last is the pen's width

/** Strokes of whole numbers inside the pad, or null. */
export function readSignature(v) {
  if (!Array.isArray(v) || !v.length || v.length > 200) return null;
  let n = 0;
  for (const s of v) {
    if (!Array.isArray(s) || !s.length || (n += s.length) > POINTS) return null;
    for (const p of s) if (!Array.isArray(p) || p.length !== 3 || !p.every((x, i) => Number.isInteger(x) && x >= -SIDE[i] && x <= SIDE[i] * 2)) return null;
  }
  return n >= 5 ? JSON.stringify(v) : null; // a dot is not a signature
}
export async function mustSign(env, u) {
  try {
    return !!(await env.DB.prepare('SELECT 1 AS x FROM users WHERE id=? AND created_at>=? AND NOT EXISTS (SELECT 1 FROM terms_signatures WHERE user_id=? AND version=?)')
      .bind(u.id, FROM, u.id, TERMS_VERSION).first());
  } catch { return false; }
}
export async function signTerms(env, u, body, json) {
  const name = typeof body.name === 'string' ? body.name.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 80) : '';
  const signature = body.signature === undefined ? null : readSignature(body.signature);
  if (!signature && name.length < 2) return json({ error: 'signature_required' }, 400);
  try {
    await env.DB.prepare('INSERT OR IGNORE INTO terms_signatures (user_id,version,signed_name,signature,lang,signed_at) VALUES (?,?,?,?,?,?)')
      .bind(u.id, TERMS_VERSION, signature ? null : name, signature, body.lang === 'ar' ? 'ar' : 'en', new Date().toISOString()).run();
  } catch (e) { console.error('terms', e && e.message); return json({ error: 'not_ready' }, 503); }
  return json({ ok: true, version: TERMS_VERSION });
}
export const signaturesOf = (env, id) => env.DB.prepare('SELECT version, signed_name, signature, lang, signed_at FROM terms_signatures WHERE user_id=? ORDER BY signed_at')
  .bind(id).all().then(r => r.results || []).catch(() => []);
export const dropSignatures = (env, id) => env.DB.prepare('DELETE FROM terms_signatures WHERE user_id=?').bind(id).run().catch(() => {});

// ---- For the owner's console: everyone who signed, and everyone with a violation ----
/** A violation is a fact already on record: an account ban, a community ban, or something of theirs that was hidden. */
export async function signatureList(env) {
  const all = (sql) => env.DB.prepare(sql).all().then(r => r.results || []).catch(() => []);
  const [signed, bans, forum, hidden] = await Promise.all([
    all('SELECT s.user_id, s.version, s.signed_name, s.signature, s.lang, s.signed_at, u.name, u.email FROM terms_signatures s JOIN users u ON u.id=s.user_id ORDER BY s.signed_at DESC LIMIT 1000'),
    all('SELECT id AS user_id, name, email, ban_reason AS reason, banned_at AS at FROM users WHERE banned_at IS NOT NULL'),
    all('SELECT b.user_id, u.name, u.email, b.reason, b.created_at AS at, b.lifted_at, b.expires_at FROM forum_bans b JOIN users u ON u.id=b.user_id ORDER BY b.created_at DESC LIMIT 1000'),
    all(`SELECT x.author_id AS user_id, u.name, u.email, x.what AS reason, x.hidden_at AS at FROM (
           SELECT author_id, title AS what, hidden_at FROM forum_threads WHERE hidden_at IS NOT NULL
           UNION ALL SELECT author_id, substr(body,1,120), hidden_at FROM forum_posts WHERE hidden_at IS NOT NULL) x JOIN users u ON u.id=x.author_id ORDER BY x.hidden_at DESC LIMIT 1000`),
  ]);
  const people = new Map(), who = r => { if (!people.has(r.user_id)) people.set(r.user_id, { name: r.name, email: r.email, signatures: [], violations: [] }); return people.get(r.user_id); };
  for (const r of signed) who(r).signatures.push({ version: r.version, typed: r.signed_name, drawn: r.signature, lang: r.lang, at: r.signed_at });
  for (const r of bans) who(r).violations.push({ kind: 'account_ban', reason: r.reason, at: r.at, active: true });
  const now = new Date().toISOString();
  for (const r of forum) who(r).violations.push({ kind: 'forum_ban', reason: r.reason, at: r.at, active: !r.lifted_at && (!r.expires_at || r.expires_at > now) });
  for (const r of hidden) who(r).violations.push({ kind: 'hidden', reason: r.reason, at: r.at, active: false });
  return [...people.values()].sort((a, b) => b.violations.length - a.violations.length || (b.signatures[0]?.at || '').localeCompare(a.signatures[0]?.at || ''));
}
/** The console's section. It runs inside the console's own script, which has esc() and when(). */
export const SIGNATURES_SECTION = String.raw`
const sigDraw=s=>{try{const c=document.createElementNS('http://www.w3.org/2000/svg','svg');c.setAttribute('viewBox','0 0 3000 1800');c.setAttribute('width','150');c.setAttribute('height','90');c.setAttribute('role','img');c.setAttribute('aria-label','التوقيع');
for(const line of JSON.parse(s))for(let i=1;i<line.length;i++){const p=document.createElementNS(c.namespaceURI,'path');p.setAttribute('d','M'+(+line[i-1][0])+' '+(+line[i-1][1])+'L'+(+line[i][0])+' '+(+line[i][1]));p.setAttribute('stroke','currentColor');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-width',String(+line[i][2]));c.appendChild(p);}return c.outerHTML;}catch(e){return '—';}};
const vioName={account_ban:'حظر الحساب',forum_ban:'حظر في المجتمع',hidden:'محتوى اتخفى'};
fetch('/api/admin/signatures',{credentials:'same-origin',cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(s=>{
const box=document.createElement('div');box.className='box';
const signed=s.people.filter(p=>p.signatures.length).length,bad=s.people.filter(p=>p.violations.length).length;
box.innerHTML='<h2>التوقيعات والمخالفات</h2><p class="muted">'+signed+' وقّعوا على الاتفاقية · '+bad+' عليهم مخالفات. البحث اللي فوق بيشتغل هنا كمان.</p><p class="toolbar"><button class="ghost" data-sf="all">الكل</button><button class="ghost" data-sf="signed">الموقّعين</button><button class="ghost" data-sf="bad">المخالفات بس</button></p><div class="tablewrap"><table><tr><th>الاسم</th><th>الإيميل</th><th>التوقيع</th><th>الاتفاقية</th><th>المخالفات</th></tr><tbody>'
+(s.people.map(p=>{const g=p.signatures[0];return '<tr data-signed="'+(g?1:0)+'" data-bad="'+(p.violations.length?1:0)+'"><td data-label="الاسم">'+esc(p.name)+'</td><td data-label="الإيميل">'+esc(p.email)+'</td><td data-label="التوقيع">'+(g?(g.drawn?sigDraw(g.drawn):'<b>'+esc(g.typed)+'</b><br><span class="muted">مكتوب</span>'):'<span class="muted">ما وقّعش</span>')+'</td><td data-label="الاتفاقية">'+(g?p.signatures.map(x=>'نسخة '+esc(x.version)+'<br><span class="muted">'+esc(when(x.at))+'</span>').join('<br>'):'—')+'</td><td data-label="المخالفات">'+(p.violations.map(v=>'<span class="'+(v.active?'banned-badge':'muted')+'">'+vioName[v.kind]+'</span> '+esc(v.reason||'')+'<br><span class="muted">'+esc(when(v.at))+'</span>').join('<br>')||'—')+'</td></tr>';}).join('')||'<tr><td colspan="5">لسه محدش وقّع.</td></tr>')+'</tbody></table></div>';
app.appendChild(box);
box.querySelectorAll('[data-sf]').forEach(b=>b.onclick=()=>box.querySelectorAll('tbody tr').forEach(tr=>{tr.style.display=b.dataset.sf==='all'||tr.dataset[b.dataset.sf]==='1'?'':'none';}));
}).catch(()=>{const p=document.createElement('p');p.className='muted';p.textContent='قسم التوقيعات ما حملش. حدّث الصفحة.';app.appendChild(p);});
`;
