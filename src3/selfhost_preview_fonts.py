#!/usr/bin/env python3
"""Self-host Draft Fonts preview families: download woff2 subsets from Google Fonts
once at build-prep time, rewrite CSS to local /assets/fonts/preview/ paths.
Runtime then needs no fonts.googleapis.com / fonts.gstatic.com (CSP can drop both)."""
import os, re, hashlib, urllib.request, urllib.parse
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = open(os.path.join(HERE, 'assets/js/fonts-data.js'), encoding='utf-8').read()
FAMS = re.findall(r"\{n:'([^']+)',g:'([^']+)'", DATA)
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36'}
FONTDIR = os.path.join(HERE, 'assets/fonts/preview')
CSSDIR = os.path.join(HERE, 'assets/css/font-previews')
os.makedirs(FONTDIR, exist_ok=True); os.makedirs(CSSDIR, exist_ok=True)
slug = lambda n: re.sub(r'[^a-z0-9]+', '-', n.lower()).strip('-')
total = files = 0
for name, axis in FAMS:
    url = 'https://fonts.googleapis.com/css2?family=' + urllib.parse.quote(name) + ':' + axis + '&display=swap'
    css = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read().decode()
    def repl(m):
        global total, files
        u = m.group(1)
        data = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
        fn = slug(name) + '-' + hashlib.sha256(data).hexdigest()[:10] + '.woff2'
        p = os.path.join(FONTDIR, fn)
        if not os.path.exists(p):
            open(p, 'wb').write(data); files += 1; total += len(data)
        return 'url(/assets/fonts/preview/' + fn + ')'
    css = re.sub(r'url\((https://fonts\.gstatic\.com/[^)]+)\)', repl, css)
    assert 'gstatic' not in css and 'googleapis' not in css, name
    open(os.path.join(CSSDIR, slug(name) + '.css'), 'w', encoding='utf-8').write(css)
    print(name, 'ok')
print(f'{len(FAMS)} families, {files} new woff2 files, {total/1e6:.1f} MB')
