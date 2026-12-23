#!/usr/bin/env python3
"""Protected build: minifies and mangles JS, minifies CSS and HTML, no source maps, adds security headers files.
   Reads ../out (from build.py), writes ../dist."""
import os, shutil, subprocess, json, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
OUT, DIST = os.path.join(HERE, '..', 'out'), os.path.join(HERE, '..', 'dist')
# where esbuild and html-minifier-terser live: $NPM_BIN, else wherever they are on the PATH
# (install once with: npm i -g esbuild html-minifier-terser)
BIN = os.environ.get('NPM_BIN') or os.path.dirname(shutil.which('esbuild') or '/home/claude/.npm-global/bin/esbuild')
BANNER = '/*! EffectDraft © 2027 EffectDraft. All rights reserved. Unauthorised copying, reuse or redistribution of this code is prohibited. */'

shutil.rmtree(DIST, ignore_errors=True)
shutil.copytree(OUT, DIST)

def run(*a):
    r = subprocess.run(a, capture_output=True, text=True)
    if r.returncode: raise SystemExit(r.stderr)
    return r.stdout

js = css = html = 0
for root, _, files in os.walk(DIST):
    for f in files:
        p = os.path.join(root, f)
        if f.endswith('.js'):
            run(f'{BIN}/esbuild', p, '--minify', '--target=es2020', '--legal-comments=none', '--charset=utf8',
                f'--banner:js={BANNER}', '--allow-overwrite', f'--outfile={p}'); js += 1
        elif f.endswith('.css'):
            run(f'{BIN}/esbuild', p, '--minify', '--legal-comments=none', '--charset=utf8',
                f'--banner:css={BANNER}', '--allow-overwrite', f'--outfile={p}'); css += 1
        elif f.endswith('.html'):
            run(f'{BIN}/html-minifier-terser', '--collapse-whitespace', '--conservative-collapse', '--remove-comments',
                '--remove-redundant-attributes', '--remove-script-type-attributes', '--remove-style-link-type-attributes',
                '--minify-css', 'true', '--decode-entities', '-o', p, p); html += 1

# fingerprint JS and CSS so browsers can cache them for a year
manifest = {}
for root, _, files in os.walk(os.path.join(DIST, 'assets')):
    for f in files:
        if f.endswith(('.js', '.css')) and 'font-previews' not in root:  # preview CSS is loaded by stable slug URL from JS
            p = os.path.join(root, f); h = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:10]
            n = f.rsplit('.', 1); new = f'{n[0]}.{h}.{n[1]}'; os.rename(p, os.path.join(root, new)); manifest[f] = new
            if f == 'type.css': shutil.copy(os.path.join(root, new), p)  # the owner's pages come from the server and ask for it by its plain name
for root, _, files in os.walk(DIST):
    for f in files:
        if f.endswith('.html'):
            p = os.path.join(root, f); s = open(p, encoding='utf-8').read()
            for a, b in manifest.items(): s = s.replace(f'/{a}"', f'/{b}"').replace(f'/{a}>', f'/{b}>')
            open(p, 'w', encoding='utf-8').write(s)

# security headers, for whichever host serves the site
WAITLIST = ''  # the waitlist endpoint's origin, if it is on another domain, e.g. https://api.effectdraft.com
CSP = ("default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://challenges.cloudflare.com https://cdn.paddle.com https://public.profitwell.com; "
       "style-src 'self' https://cdn.paddle.com; style-src-attr 'unsafe-inline'; "
       "font-src 'self' https://cdn.paddle.com; img-src 'self' data: blob: https://*.paddle.com; media-src 'self' blob:; "
       "connect-src 'self' https://challenges.cloudflare.com https://*.paddle.com https://*.paddle.io https://*.profitwell.com" + (' ' + WAITLIST if WAITLIST else '') +
       # frame-src blob: is PDFDraft's in-browser page preview (a blob: PDF in
       # an iframe; the file never leaves the device). Without it: blank preview.
       "; object-src 'none'; frame-src blob: https://challenges.cloudflare.com https://*.paddle.com https://*.paddle.io; "
       "frame-ancestors 'none'; base-uri 'self'; form-action 'self' https://*.paddle.com; upgrade-insecure-requests")
H = {'Content-Security-Policy': CSP, 'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
     'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'strict-origin-when-cross-origin',
     'Permissions-Policy': 'camera=(), microphone=(self), geolocation=(), payment=*, usb=(), interest-cohort=(), browsing-topics=(), display-capture=(), serial=(), bluetooth=()',
     'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
     'X-Permitted-Cross-Domain-Policies': 'none', 'Origin-Agent-Cluster': '?1'}
LONG = 'public, max-age=31536000, immutable'

# pointing at Home, Apps, Files, Benefits or Create gets that page ready, so the press opens it at once (Chrome and Edge)
json.dump({'prerender': [{'where': {'and': [{'or': [{'href_matches': '/' + x} for x in ('home/*', 'ar/home/*', 'create/*', 'ar/create/*')]}, {'not': {'selector_matches': '[download], [target=_blank]'}}]}, 'eagerness': 'moderate'}]}, open(os.path.join(DIST, 'assets', 'speculation.json'), 'w'))
open(os.path.join(DIST, '_headers'), 'w').write('/*\n' + ''.join(f'  {k}: {v}\n' for k, v in H.items()) +
    f'\n/assets/js/*\n  Cache-Control: {LONG}\n/assets/css/*\n  Cache-Control: {LONG}\n/assets/fonts/*\n  Cache-Control: {LONG}\n/assets/speculation.json\n  Content-Type: application/speculationrules+json\n/assets/fonts/preview/*\n  Access-Control-Allow-Origin: *\n/assets/css/font-previews/*\n  ! Cross-Origin-Resource-Policy\n/assets/brand/social/*\n  Access-Control-Allow-Origin: *\n/assets/film/*\n  Access-Control-Allow-Origin: *\n/create/*\n  Speculation-Rules: "/assets/speculation.json"\n/ar/create/*\n  Speculation-Rules: "/assets/speculation.json"\n'
    f'/home/*\n  Cache-Control: no-cache\n  Speculation-Rules: "/assets/speculation.json"\n  X-Robots-Tag: noindex\n/ar/home/*\n  Cache-Control: no-cache\n  Speculation-Rules: "/assets/speculation.json"\n  X-Robots-Tag: noindex\n/account/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n/ar/account/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n'
    f'/checkout/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n/ar/checkout/*\n  Cache-Control: no-store\n  X-Robots-Tag: noindex\n')
json.dump({'cleanUrls': False, 'trailingSlash': True, 'headers': [{'source': '/(.*)', 'headers': [{'key': k, 'value': v} for k, v in H.items()]},
           {'source': '/assets/(js|css|fonts)/(.*)', 'headers': [{'key': 'Cache-Control', 'value': LONG}]}]},
          open(os.path.join(DIST, 'vercel.json'), 'w'), indent=2)
open(os.path.join(DIST, '.htaccess'), 'w').write(
    'Options -Indexes\nErrorDocument 404 /404.html\nDirectoryIndex index.html\n\n<IfModule mod_headers.c>\n' +
    ''.join(f'  Header always set {k} "{v}"\n' for k, v in H.items()) +
    f'  <FilesMatch "\\.(js|css|woff2)$">\n    Header set Cache-Control "{LONG}"\n  </FilesMatch>\n</IfModule>\n\n'
    '<IfModule mod_rewrite.c>\n  RewriteEngine On\n  RewriteCond %{HTTPS} off\n  RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]\n'
    '  RewriteCond %{HTTP_HOST} ^www\\.effectdraft\\.com$ [NC]\n  RewriteRule ^ https://effectdraft.com%{REQUEST_URI} [L,R=301]\n'
    '  RewriteRule (^|/)\\. - [F]\n</IfModule>\n')
os.makedirs(os.path.join(DIST, '..', 'server'), exist_ok=True)
open(os.path.join(DIST, '..', 'server', 'nginx-effectdraft.conf'), 'w').write(
    'server {\n  listen 80;\n  server_name effectdraft.com www.effectdraft.com;\n  return 301 https://effectdraft.com$request_uri;\n}\n\n'
    'server {\n  listen 443 ssl http2;\n  server_name effectdraft.com;\n  root /var/www/effectdraft.com;\n  index index.html;\n'
    '  server_tokens off;\n  autoindex off;\n  error_page 404 /404.html;\n\n' +
    ''.join(f'  add_header {k} "{v}" always;\n' for k, v in H.items()) +
    f'\n  location ~ /\\. {{ deny all; }}\n  location ~* ^/assets/(js|css|fonts)/ {{\n    add_header Cache-Control "{LONG}";\n' +
    ''.join(f'    add_header {k} "{v}" always;\n' for k, v in H.items()) +
    '  }\n  location / { try_files $uri $uri/ =404; }\n}\n')
shutil.copy(os.path.join(DIST, '_headers'), os.path.join(DIST, '..', 'server', '_headers'))
print(f'protected: {js} js, {css} css, {html} html -> {os.path.abspath(DIST)}')
