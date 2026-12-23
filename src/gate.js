// Who may open which page (owner, 23 Dec 2026): the website is open to everybody; the apps, Draft Fonts, Home, the account
// and Downloads open only for a signed-in account. It is decided here, before a page leaves the server: a check in the
// browser alone can be skipped, and it shows the page for a moment first.
const APP_KEYS = { 'pdf.effectdraft.com': 'pdf', 'ai.effectdraft.com': 'ai', 'quick.effectdraft.com': 'quick', 'foto.effectdraft.com': 'foto' };
// these serve only their own part of the website (their addresses are read inside their own folder)
const OPEN_HOSTS = new Set(['help', 'blog', 'developer', 'status', 'community', 'exchange', 'checkout'].map(x => x + '.effectdraft.com'));
const OPEN_ACCOUNT = new Set(['signin', 'signup', 'verify', 'forgot', 'reset', 'agreement']); // the steps that get somebody in
const ACCOUNT_PAGES = new Set(['', 'profile', 'security', 'privacy', 'plan', 'preferences']);

// "/Fonts", "/%66onts/", "//fonts/index.html" and "/fonts.html" are all the page "/fonts"
export function plainPath(pathname) {
  let p = pathname;
  for (let i = 0; i < 3 && p.includes('%'); i++) { try { const d = decodeURIComponent(p); if (d === p) break; p = d; } catch { break; } }
  return p.replace(/\\/g, '/').replace(/\/+/g, '/').toLowerCase().replace(/(\/index)?(\.html?)?\/?$/, '').replace(/\/index$/, '');
}

/** The place to come back to after signing in, or null when the page is open to everybody. */
export function lockedPage(host, pathname) {
  if (OPEN_HOSTS.has(host)) return null;
  let p = plainPath(pathname);
  const ar = p === '/ar' || p.startsWith('/ar/');
  if (ar) p = p.slice(3);
  if (p.startsWith('/api/') || p.startsWith('/assets/')) return null;
  const at = next => ({ ar, next });
  if (APP_KEYS[host]) return p === '' ? at(APP_KEYS[host]) : host === 'quick.effectdraft.com' && p === '/editor' ? at('quick-editor') : null;
  const [, top = '', sub = '', third = ''] = p.split('/');
  if (host === 'get.effectdraft.com' && p === '') return at('downloads');
  if (host === 'fonts.effectdraft.com' && p === '') return at('fonts');
  if (host === 'account.effectdraft.com') {
    if (['home', 'apps', 'files', 'benefits', 'discover'].includes(top === 'account' ? sub : top)) return null; // old addresses: sent to effectdraft.com/home/, which has its own lock
    if (top === 'pdfdraft') return at('pdf');
    if (top === 'ai') return at('ai');
    if (!sub && ACCOUNT_PAGES.has(top)) return at('account');
  }
  if (top === 'fonts') return at('fonts');
  if (top === 'create') return at('create');
  if (top === 'home') return at(['apps', 'files', 'benefits', 'discover'].includes(sub) ? 'home-' + sub : 'home');
  if (top === 'quickdraft') return at(sub === 'editor' ? 'quick-editor' : 'quick');
  if (top === 'fotodraft') return at('foto');
  if (top === 'assetdraft') return at('assets');
  if (top === 'account' && !(OPEN_ACCOUNT.has(sub) && !third)) return at({ pdfdraft: 'pdf', ai: 'ai', downloads: 'downloads' }[sub] || 'account');
  return null;
}

/** null: go on. A Response: the visitor is sent to sign in, or to sign the agreement first. */
export async function gate(req, env, url, { currentUser, mustSign }) {
  const lock = lockedPage(url.host, url.pathname);
  if (!lock) return null;
  const go = page => new Response(null, { status: 302, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex',
    Location: `https://account.effectdraft.com${lock.ar ? '/ar' : ''}/${page}/?next=${lock.next}` } });
  try {
    const u = await currentUser(req, env);
    if (!u) return go('signin');
    return await mustSign(env, u) ? go('agreement') : null; // the owner signs too
  } catch (e) { console.error('gate', e && e.message); return go('signin'); } // when it cannot be checked, it stays shut
}

/** A page behind the gate is never kept by a shared cache, and the browser asks again each time (Back after signing out). */
export function keepPrivate(res) {
  const h = new Headers(res.headers); h.set('Cache-Control', 'private, no-cache'); h.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
