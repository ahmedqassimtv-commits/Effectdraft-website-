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
