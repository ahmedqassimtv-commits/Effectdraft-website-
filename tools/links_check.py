"""Every link of the built site has a page, and a name leads to the same place wherever it stands (docs/site-map.md).

Usage: python3 src3/build.py && python3 tools/links_check.py      exit code 1 when anything is found
"""
import collections, glob, os, sys
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'out')
HOST = {'account': 'account', 'ai': 'account/ai', 'quick': 'quickdraft', 'foto': 'fotodraft', 'pdf': 'account/pdfdraft', 'fonts': 'fonts', 'help': 'help', 'blog': 'blog',
        'status': 'status', 'community': 'community', 'exchange': 'exchange', 'developer': 'developer'}
ONE = {'EffectDraft Suite': '/home/', 'Open Suite': '/home/', 'Open EffectDraft Suite': '/home/', 'Draft AI': '/account/ai/', 'QuickDraft': '/quickdraft/', 'FotoDraft': '/fotodraft/',
       'PDFDraft': '/account/pdfdraft/', 'Draft Fonts': '/fonts/', 'AssetDraft': '/assetdraft/', 'Fonts': '/fonts/', 'Download': '/suite/', 'EffectDraft website': '/', 'Website': '/', 'Your account': '/account/', 'Plans': '/plans/', 'Help': '/help/'}
CHROME = {'header', 'nav', 'footer'}  # the names are checked in headers, bars, menus and footers; a sentence may link where it likes
SERVED = ('/api/', '/admin/')  # answered by the server, not a page of the build


class Links(HTMLParser):
    def __init__(self):
        super().__init__(); self.found, self.link, self.inside, self.hush, self.depth = [], None, 0, 0, 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in CHROME: self.inside += 1
        if tag == 'a': self.link, self.depth, self.hush = [a.get('href') or '', '', bool(self.inside), a.get('class') or ''], 0, 0
        elif self.link and tag == 'span':
            self.depth += 1
            if a.get('class') == 'cs': self.hush = self.depth  # the second copy of a label, for its motion

    def handle_endtag(self, tag):
        if tag in CHROME: self.inside -= 1
        if tag == 'a' and self.link: self.found.append(self.link); self.link = None
        elif self.link and tag == 'span':
            if self.hush == self.depth: self.hush = 0
            self.depth -= 1

    def handle_data(self, text):
        if self.link and not self.hush: self.link[1] += text


def place(page, href):
    u = urlparse(urljoin(f'https://effectdraft.com/{page}index.html', href)); path = u.path.removesuffix('index.html'); sub = u.netloc.split('.')[0]
    if u.scheme != 'https' or not u.netloc.endswith('effectdraft.com') or path.startswith(SERVED): return None
    if u.netloc == 'effectdraft.com': return path
    if sub not in HOST: return None
    ar = path.startswith('/ar/')
    return f"/{'ar/' if ar else ''}{HOST[sub]}/{path[4 if ar else 1:]}"


bad, n = collections.defaultdict(list), 0
for f in glob.glob(os.path.join(OUT, '**', 'index.html'), recursive=True):
    page = os.path.relpath(f, OUT).removesuffix('index.html'); p = Links(); p.feed(open(f, encoding='utf-8').read())
    for href, text, chrome, cls in p.found:
        to = place(page, href); name = ' '.join(text.split())
        if to is None: continue
        n += 1; on_disk = OUT + to + ('' if to.endswith('/') or '.' in to.rsplit('/', 1)[-1] else '/')
        if not (os.path.isfile(on_disk) or os.path.isfile(on_disk + 'index.html')): bad[f'no page   {name[:40]} -> {href}'].append(page)
        if chrome and not href.startswith('#') and name in ONE and to.removeprefix('/ar') != ONE[name] and 'crumb' not in cls: bad[f'name      {name} -> {to}, not {ONE[name]}'].append(page)
for k, v in sorted(bad.items()): print(f'{k}  [{len(v)}]  {v[0] or "home"}')
print(f'{n} links, {len(bad)} wrong'); sys.exit(bool(bad))
