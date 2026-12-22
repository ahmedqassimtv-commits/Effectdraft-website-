// The opening film's files. Safari plays a video only when the server answers byte ranges (206),
// so ranges are answered here whatever the asset store does with them.
const YEAR = 'public, max-age=31536000, immutable';

/** @param {string} header @param {number} size @returns {[number, number] | null} first and last byte, or null when it can't be met */
export const byteRange = (header, size) => {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  const from = m[1] ? +m[1] : Math.max(0, size - +m[2]);
  const to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  return from <= to && from < size ? [from, to] : null;
};

export const serveFilm = async (req, env) => {
  if (!['GET', 'HEAD'].includes(req.method)) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const range = req.headers.get('Range');
  const res = await env.ASSETS.fetch(new Request(req.url, { method: range ? 'GET' : req.method }));
  if (res.status !== 200) return res;
  const headers = new Headers(res.headers);
  headers.set('Accept-Ranges', 'bytes'); headers.set('Cache-Control', YEAR);
  if (!range) return new Response(res.body, { status: 200, headers });
  const all = await res.arrayBuffer(), r = byteRange(range, all.byteLength);
  if (!r) { headers.set('Content-Range', `bytes */${all.byteLength}`); headers.delete('Content-Length'); return new Response(null, { status: 416, headers }); }
  headers.set('Content-Range', `bytes ${r[0]}-${r[1]}/${all.byteLength}`); headers.set('Content-Length', String(r[1] - r[0] + 1));
  return new Response(req.method === 'HEAD' ? null : all.slice(r[0], r[1] + 1), { status: 206, headers });
};
