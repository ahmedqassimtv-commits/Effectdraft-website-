import re
#!/usr/bin/env python3
"""effectdraft.com, v3: the original design, in English (site root) and Arabic (/ar/), with a page for every product.
   python3 build.py  ->  ../out (readable)      python3 protect.py  ->  ../dist (protected) + ../server"""
import json, os, shutil, html, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content import APP, CAT, W
from help_content import HELP_ARTICLES
from blog_content import BLOG_POSTS
from learn_content import LESSONS
from developer_content import DEV_PAGES
SUBS = {'help':'help.effectdraft.com','blog':'blog.effectdraft.com','developer':'developer.effectdraft.com','status':'status.effectdraft.com','community':'community.effectdraft.com','exchange':'exchange.effectdraft.com','fonts':'fonts.effectdraft.com','checkout':'checkout.effectdraft.com'}

SRC = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(SRC, '..', 'out')
APPS = json.loads(open(os.path.join(SRC, 'assets/js/apps.js')).read().split('= ', 1)[1].rstrip().rstrip(';'))
AK = {a['k']: a for a in APPS}
E = html.escape
SUITE_E = 'M22 0H218A22 22 0 0 1 240 22V56L96 92H240V148L96 184H240V218A22 22 0 0 1 218 240H22A22 22 0 0 1 0 218V22A22 22 0 0 1 22 0Z'
ICO = {'chev': '<path d="M6 9l6 6 6-6"/>', 'x': '<path d="M6 6l12 12M18 6L6 18"/>', 'down': '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', 'spark': '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>', 'tag': '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="7.5" r="1.5"/>', 'grid': '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>', 'type': '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', 'code': '<path d="M8.5 8 4.5 12l4 4M15.5 8l4 4-4 4"/>', 'pen': '<path d="M4 20l4-1L19 8l-3-3L5 16z"/>', 'info': '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.01"/>', 'cpu': '<path d="M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>', 'map': '<path d="M4 5h6v5H4zM14 14h6v5h-6zM10 7.5h4v9"/>', 'box': '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>', 'arrow': '<path d="M5 12h14M13 6l6 6-6 6"/>', 'check': '<path d="M5 12.5l4.5 4.5L19 7.5"/>', 'menu': '<path d="M4 8h16M4 16h16"/>',
       'prev': '<path d="M15 6l-6 6 6 6"/>', 'next': '<path d="M9 6l6 6-6 6"/>',
       'apple': '<path fill="currentColor" stroke="none" d="M16.4 12.6c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.9-.9-3.1-.8a4.6 4.6 0 0 0-3.9 2.4c-1.7 2.9-.4 7.2 1.2 9.5.8 1.1 1.7 2.4 2.9 2.4s1.6-.8 3-.8 1.8.8 3 .7 2-1.1 2.8-2.3a9.8 9.8 0 0 0 1.3-2.6 3.9 3.9 0 0 1-2.3-3.6zM14.1 5.8A3.9 3.9 0 0 0 15 3a4 4 0 0 0-2.6 1.4 3.7 3.7 0 0 0-.9 2.7 3.3 3.3 0 0 0 2.6-1.3z"/>',
       'win': '<path fill="currentColor" stroke="none" d="M3 5.5l7.5-1v7H3zM11.5 4.3L21 3v8.5h-9.5zM3 12.5h7.5v7L3 18.5zM11.5 12.5H21V21l-9.5-1.3z"/>'}
def I(k, s=20, cls='icon'): return f'<svg class="{cls}" style="width:{s}px;height:{s}px" viewBox="0 0 24 24" aria-hidden="true">{ICO[k]}</svg>'
def tile(a, s): return f'<svg class="tile" width="{s}" height="{s}" viewBox="0 0 1024 1024" aria-hidden="true"><rect width="1024" height="1024" rx="228" fill="{a["c"]}"/><rect width="1024" height="1024" rx="228" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="8"/><g class="gl"><path d="{a["d"]}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></g></svg>'
MARK = 'M0 0H240V240H0Z M240 56L96 92H240Z M240 148L96 184H240Z'
SUITE_MARK = lambda cls='mark', extra='': f'<svg class="{cls}" {extra} viewBox="0 0 240 240" aria-hidden="true"><path fill="#74AAFF" d="{SUITE_E}"/></svg>'

class Page:
    def __init__(s, lang, path):  # path like '' or 'apps/filmdraft-pro/'
        s.L, s.path = lang, path
        s.root = '' if lang == 'en' else 'ar/'
        s.up = '../' * (s.root + path).count('/')
    def t(s, en, ar): return ar if s.L == 'ar' else en
    def w(s, k): return W[k][1 if s.L == 'ar' else 0]
    def href(s, path, hash=''):
        cur = s.path.split('/')[0]
        if cur in SUBS and path.split('/')[0] != cur:
            return f'https://effectdraft.com/{s.root}{path}' + (f'#{hash}' if hash else '')
        return f'{s.up}{s.root}{path}index.html' + (f'#{hash}' if hash else '')
    def sub(s, name, path=''): return f'https://{SUBS[name]}/{s.root}{path}'
    def account(s, path=''): return 'https://account.effectdraft.com/' + s.root + path
    def fonts(s, hash=''): return 'https://fonts.effectdraft.com/' + s.root + (f'#{hash}' if hash else '')
    def asset(s, p): return f'{s.up}assets/{p}'
    def other(s):
        seg = s.path.split('/')[0]
        if seg in SUBS:  # subdomain pages: language twin lives on the same subdomain
            rest = s.path[len(seg) + 1:]
            return f'https://{SUBS[seg]}/{"ar/" if s.L == "en" else ""}{rest}'
        return f'{s.up}{"ar/" if s.L == "en" else ""}{s.path}index.html'
    def more(s, text, href): return f'<a class="more" href="{href}">{E(text)} {I("arrow", 16, "icon flip")}</a>'

# ---------------- shell: the original head, nav and footer ----------------
def head(p, title, desc, search, css=(), router=False):
    seg = p.path.split('/')[0]
    if seg in SUBS:
        rest = p.path[len(seg) + 1:]
        canon = f'https://{SUBS[seg]}/{p.root}{rest}'
        en_url = f'https://{SUBS[seg]}/{rest}'
        ar_url = f'https://{SUBS[seg]}/ar/{rest}'
    else:
        canon = f'https://effectdraft.com/{p.root}{p.path}'
        en_url = f'https://effectdraft.com/{p.path}'
        ar_url = f'https://effectdraft.com/ar/{p.path}'
    og_img = 'https://effectdraft.com/assets/brand/og-image.png'
    graph = [
        {"@type": "Organization", "@id": "https://effectdraft.com/#organization", "name": "EffectDraft", "url": "https://effectdraft.com/", "logo": "https://effectdraft.com/assets/brand/email-logo.png", "email": "support@effectdraft.com", "slogan": "Every effect starts as a draft."},
        {"@type": "WebSite", "@id": "https://effectdraft.com/#website", "name": "EffectDraft", "url": "https://effectdraft.com/", "publisher": {"@id": "https://effectdraft.com/#organization"}, "inLanguage": ["en", "ar"]},
        {"@type": "WebPage", "@id": canon + "#webpage", "url": canon, "name": title, "description": desc, "isPartOf": {"@id": "https://effectdraft.com/#website"}, "about": {"@id": "https://effectdraft.com/#organization"}, "inLanguage": p.L, "primaryImageOfPage": og_img},
    ]
    if p.path.startswith('apps/') and p.path != 'apps/' or p.path in ('suite/', 'draft-ai/', 'fonts/'):
        graph.append({"@type": "SoftwareApplication", "name": title.split(' — ')[0], "url": canon, "description": desc, "applicationCategory": "MultimediaApplication", "operatingSystem": "macOS, Windows", "publisher": {"@id": "https://effectdraft.com/#organization"}, "inLanguage": p.L})
    ld = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace('</', '<\\/')
    return f'''<!DOCTYPE html>
<html lang="{p.L}" dir="{"rtl" if p.L == "ar" else "ltr"}"{f' style="--acc:{p.acc}"' if getattr(p, "acc", None) else ""}>
<head>
<meta charset="utf-8">
<title>{E(title)}</title>
<meta name="claude:search" content="{E(search)}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{E(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<meta name="author" content="EffectDraft">
<meta name="theme-color" content="#09090b">
<meta property="og:type" content="website"><meta property="og:site_name" content="EffectDraft"><meta property="og:locale" content="{"ar_EG" if p.L == "ar" else "en_US"}"><meta property="og:locale:alternate" content="{"en_US" if p.L == "ar" else "ar_EG"}"><meta property="og:title" content="{E(title)}"><meta property="og:description" content="{E(desc)}"><meta property="og:url" content="{canon}"><meta property="og:image" content="{og_img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="EffectDraft — Every effect starts as a draft">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{E(title)}"><meta name="twitter:description" content="{E(desc)}"><meta name="twitter:image" content="{og_img}"><meta name="twitter:image:alt" content="EffectDraft — Every effect starts as a draft">
<link rel="canonical" href="{canon}">
<link rel="alternate" hreflang="en" href="{en_url}"><link rel="alternate" hreflang="ar" href="{ar_url}"><link rel="alternate" hreflang="x-default" href="{en_url}">
<link rel="icon" href="{p.asset("brand/favicon.svg")}" type="image/svg+xml">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="https://effectdraft.com/assets/brand/email-logo.png">
<script type="application/ld+json">{ld}</script>
<link rel="preload" href="{p.asset("fonts/" + ("thmanyah/thmanyahsans-Regular.woff2" if p.L == "ar" else "ibm-plex-sans-latin-400-normal.woff2"))}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{p.asset("fonts/geist-latin-600-normal.woff2")}" as="font" type="font/woff2" crossorigin>
<script src="{p.asset("js/theme.js")}"></script>
<link rel="stylesheet" href="{p.asset("css/type.css")}">
<link rel="stylesheet" href="{p.asset("css/site.css")}">
{"".join(f'<link rel="stylesheet" href="{p.asset(c)}">' for c in css)}
</head>
<body{' data-router="1"' if router else ''}>
<a class="skip" href="#main">{p.w("skip")}</a>
'''

def theme_btn(p):
    sun = '<svg class="icon th-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
    moon = '<svg class="icon th-moon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 13.5A8.5 8.5 0 1 1 10.5 4a7 7 0 0 0 9.5 9.5z"/></svg>'
    return (f'<button type="button" class="theme-btn" data-theme-toggle aria-pressed="false" '
            f'aria-label="{p.t("White theme", "الثيم الأبيض")}" title="{p.t("White theme", "الثيم الأبيض")}">{sun}{moon}</button>')

def lang_link(p):
    o = 'ar' if p.L == 'en' else 'en'
    return f'<a class="lang" href="{p.other()}" hreflang="{o}" lang="{o}" aria-label="{"العربية" if o == "ar" else "English"}">{roll(p.w("lang"))}</a>'

# Arabic letters that join to the next letter (dual-joining); the rest only join to the letter before them
AR_DUAL = set('بتثجحخسشصضطظعغفقكلمنهيىئـ' + 'پچژگکی')
AR_RIGHT = set('اأإآٱدذرزوؤة')
AR_MARK = re.compile('[\u064B-\u065F\u0670]')
def ar_units(text):
    # one unit per letter, with its marks; lam-alef stays together as one ligature
    units = []
    for ch in text:
        if AR_MARK.match(ch) and units: units[-1] += ch
        elif units and ch in 'اأإآ' and units[-1].rstrip('\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652') .endswith('ل') and len(units[-1].rstrip('\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652')) == 1: units[-1] += ch
        else: units.append(ch)
    # Latin runs (product names) stay whole, so their letters keep their order inside the right-to-left label
    lat = lambda u: bool(u) and bool(re.match('[A-Za-z0-9.]', u[0]))
    merged = []
    for u in units:
        if merged and lat(u) and lat(merged[-1]): merged[-1] += u
        elif merged and lat(u) and len(merged) > 1 and merged[-1] == ' ' and lat(merged[-2]): merged.pop(); merged[-1] += ' ' + u
        else: merged.append(u)
    return merged
def roll(text):
    # labels roll letter by letter. Arabic letters are split too, each one held in its joined shape by
    # zero-width joiners, so the word still reads connected while every letter moves on its own
    if not re.search('[\u0600-\u06FF]', text):
        cs = ''.join(f'<span class="c" style="--i:{i}" data-c="{E(ch)}">{"&nbsp;" if ch == " " else E(ch)}</span>' for i, ch in enumerate(text))
        return f'<span class="roll ch"><span class="sr">{E(text)}</span><span class="cs" aria-hidden="true">{cs}</span></span>'
    ZWJ = '\u200d'
    units = ar_units(text); out = []
    base = lambda u: u[0] if u else ''
    for i, u in enumerate(units):
        prev = units[i - 1] if i else ''; nxt = units[i + 1] if i + 1 < len(units) else ''
        last = lambda x: x[-1] if x else ''
        if u == ' ': out.append('<span class="c" style="--i:%d" data-c="&nbsp;">&nbsp;</span>' % i); continue
        is_ar = '\u0600' <= base(u) <= '\u06FF'
        if not is_ar:
            out.append(f'<span class="c lt" style="--i:{i}" data-c="{E(u)}">{E(u)}</span>'); continue
        before = is_ar and (prev and last(AR_MARK.sub('', prev)) in AR_DUAL)
        after = is_ar and base(u) in AR_DUAL and nxt and '\u0600' <= base(nxt) <= '\u06FF'
        if len(AR_MARK.sub('', u)) > 1:  # lam-alef: joins before only
            after = False
        shaped = (ZWJ if before else '') + u + (ZWJ if after else '')
        out.append(f'<span class="c" style="--i:{i}" data-c="{E(shaped)}">{E(shaped)}</span>')
    return f'<span class="roll ch ar"><span class="sr">{E(text)}</span><span class="cs" aria-hidden="true">{"".join(out)}</span></span>'

def nav(p, cur):
    links = [('apps/', 'apps'), ('suite/', 'suite'), ('draft-ai/', 'ai'), ('fonts/', 'fonts'), ('plans/', 'plans')]
    li = ''.join(f'<li><a href="{p.fonts() if k == 'fonts' else p.href(h)}"{" aria-current=page" if cur == k else ""}>{roll(p.w(k))}</a></li>' for h, k in links)
    return f'''<header class="nav" id="nav">
<div class="wrap">
<a class="logo split" href="https://effectdraft.com/{p.root}" aria-label="{p.t("EffectDraft home", "الصفحة الرئيسية لـ EffectDraft")}"><span class="lg-a"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="150" height="20"></span><span class="lg-b" aria-hidden="true"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="" width="150" height="20"></span></a>
<ul id="menu"><li class="pill" aria-hidden="true"></li>{li}<li class="m-only"><a href="{p.account('signin/')}">{roll(p.t("Sign in", "تسجيل الدخول"))}</a></li><li class="m-only m-cta"><a class="btn wlb" data-waitlist-cta href="{p.href("plans/", "waitlist")}">{roll(p.w("waitlist"))}</a></li></ul>
{lang_link(p)}
{theme_btn(p)}
<a class="signin" href="{p.account('signin/')}">{roll(p.t("Sign in", "تسجيل الدخول"))}</a>
<a class="btn wlb" data-waitlist-cta href="{p.href("plans/", "waitlist")}">{roll(p.w("waitlist"))}</a>
<button class="menu-btn" id="menuBtn" aria-label="{p.w("menu")}" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button>
</div>
<span class="nav-progress" aria-hidden="true"></span>
</header>
'''

def foot(p, scripts):
    col = lambda title, items: f'<div><h4>{title}</h4><ul>{"".join(f"<li><a href={chr(34)}{h}{chr(34)}>{E(n)}</a></li>" for n, h in items)}</ul></div>'
    return f'''<footer class="foot">
<div class="wrap">
<div class="cols">
<div><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="150" height="20" style="height:20px;width:auto"><p style="margin-top:16px;max-width:300px">{p.w("studio")} {p.w("tagline")}</p></div>
{col(p.w("apps"), [("FilmDraft Pro", p.href("apps/filmdraft-pro/")), ("MotionDraft Pro", p.href("apps/motiondraft-pro/")), ("FotoDraft", p.href("apps/fotodraft/")), (p.w("all_apps"), p.href("apps/"))])}
{col("Suite", [("EffectDraft Suite", p.href("suite/")), (p.w("download"), p.href("suite/", "download")), ("Draft AI", p.href("draft-ai/")), (p.w("plans"), p.href("plans/"))])}
{col(p.w("fonts"), [(p.w("browse_fonts"), p.fonts("browse")), (p.w("packs"), p.fonts("packs")), (p.w("web_projects"), p.fonts("web"))])}
{col(p.t("Resources", "الموارد"), [(p.t("Help", "المساعدة"), p.sub("help")), (p.t("Learn", "تعلّم"), p.href("learn/")), (p.t("Blog", "المدونة"), p.sub("blog")), (p.t("Developers", "المطوّرون"), p.sub("developer")), (p.t("Status", "الحالة"), p.sub("status")), (p.t("Community", "المجتمع"), p.sub("community")), (p.t("Exchange", "المتجر"), p.sub("exchange"))])}
{col(p.w("company"), [(p.w("engine"), p.href("engine/")), (p.w("overview"), p.href("overview/")), (p.t("About", "عن EffectDraft"), p.href("about/")), (p.t("Contact", "تواصل"), p.href("contact/")), (p.t("Security", "الأمان"), p.href("security/")), (p.t("العربية", "English"), p.other())])}
</div>
<div class="base"><span>{p.w("rights")}</span><span class="base-links"><a href="{p.href("privacy/")}">{p.t("Privacy", "الخصوصية")}</a><a href="{p.href("terms/")}">{p.t("Terms", "الشروط")}</a><a href="{p.href("refund/")}">{p.t("Refund Policy", "سياسة الاسترداد")}</a><a href="mailto:support@effectdraft.com" dir="ltr">support@effectdraft.com</a></span></div>
</div>
</footer>
<script src="{p.asset("js/apps.js")}"></script>
<script src="{p.asset("js/common.js")}"></script>
{"".join(f'<script src="{p.asset("js/" + s)}"></script>' for s in scripts)}
<script src="{p.asset("js/smooth.js")}"></script>
</body>
</html>
'''

def write(p, body):
    # app screenshots come in three sizes (1440, 2880 and 4320 pixels wide); the browser takes the one the screen needs,
    # so 4K and 8K screens get the full-resolution picture and phones the light one
    def sizes(m):
        src = m.group(2); base = src[:-4]; w = 720 if base.endswith('suite-splash') else 1440
        return f'{m.group(1)}src="{src}" srcset="{src} {w}w, {base}@2x.jpg {w * 2}w, {base}@3x.jpg {w * 3}w" sizes="(max-width: 900px) 100vw, {"720px" if w == 720 else "min(1240px, 92vw)"}"'
    body = re.sub(r'(<img[^>]*?\s)src="([^"]*assets/shots/[^"@]+\.jpg)"', sizes, body)
    f = os.path.join(OUT, p.root, p.path, 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w').write(body)

# ---------------- shared pieces ----------------
def desc(p, k): return p.t(APP[k]['d'][0], APP[k]['d'][1])
def cat(p, c): return p.t(c, CAT[c])
def app_card(p, a, size, tag):
    label = f'<i>{E(cat(p, a["cat"]))}</i>' if tag else ''
    return f'<a class="app" href="{p.href("apps/" + a["k"] + "/")}" data-cat="{E(a["cat"])}" style="--c:{a["c"]}">{tile(a, size)}<div style="display:flex;flex-direction:column;gap:4px"><b>{E(a["n"])}</b><span>{E(desc(p, a["k"]))}</span></div>{label}</a>'
def app_cards(p, apps, size=56, tag=True): return ''.join(app_card(p, a, size, tag) for a in apps)
def filters(p):
    cats = ['All'] + list(dict.fromkeys(a['cat'] for a in APPS))
    return f'<div class="filters reveal" id="filters" role="group" aria-label="{p.t("Filter apps", "تصفية التطبيقات")}">' + ''.join(f'<button type="button" data-cat="{E(c)}" aria-pressed="{str(i == 0).lower()}">{E(p.t("All", "الكل") if c == "All" else cat(p, c))}</button>' for i, c in enumerate(cats)) + '</div>'

def plan_data(p):
    t = p.t
    return [(t('Standard', 'Standard'), t('$3 / month', '3$ / شهريًا'), [t('All 19 apps and EffectDraft Suite', 'التطبيقات الـ 19 وEffectDraft Suite'), t('100 GB of cloud storage', '100 جيجابايت تخزين سحابي'), t('The full Draft Fonts library', 'مكتبة Draft Fonts كاملة'), t('Downloads and activation while subscribed', 'التنزيلات والتفعيل أثناء الاشتراك')], False),
            (t('Pro', 'Pro'), t('$7 / month', '7$ / شهريًا'), [t('Everything in Standard', 'كل ما في Standard'), t('Monthly Draft AI credits', 'رصيد شهري من Draft AI'), t('Priority support', 'دعم ذو أولوية'), t('Downloads and activation while subscribed', 'التنزيلات والتفعيل أثناء الاشتراك')], True)]
def plan_cards(p):
    chk = I('check', 16); keys=['standard','pro']; cards=[]
    for i,(a,b,xs,m) in enumerate(plan_data(p)):
        # The 7-day free trial is Standard-only; Pro is paid from day one.
        # Standard order: trial first, then the paid button below it.
        # Plans wording: Standard paid is plain "Subscribe paid"; only Pro
        # carries "all features" here. The account page keeps its own
        # "Subscribe paid — all features" label (account_page below).
        if keys[i] == 'standard':
            actions = (f'<button type="button" class="btn ghost sm" style="margin-top:auto" data-trial="standard" hidden>{roll(p.t("Start 7-day free trial", "ابدأ تجربة مجانية 7 أيام"))}</button>'
                       f'<button type="button" class="btn sm" style="margin-top:10px" data-subscribe="standard">{roll(p.t("Subscribe paid", "اشترك مدفوع"))}</button>')
        else:
            actions = f'<button type="button" class="btn sm" style="margin-top:auto" data-subscribe="pro">{roll(p.t("Subscribe paid — all features", "اشترك مدفوع — كل المميزات"))}</button>'
        cards.append(f'<article class="plan{" main" if m else ""}"><h3>{E(a)}</h3><span class="price">{E(b)}</span><ul>{"".join(f"<li>{chk}<span>{E(x)}</span></li>" for x in xs)}</ul>{actions}<p class="msg" role="status"></p></article>')
    return ''.join(cards)
def waitlist(p, big=False):
    t = p.t
    return f'''<div class="wl reveal" id="waitlist"><div><h3 style="font-size:clamp(24px,2.6vw,32px)">{p.w("waitlist")}</h3><p class="lead" style="margin-top:10px">{t("Early access to EffectDraft Suite and the flagship apps.", "وصول مبكر إلى EffectDraft Suite والتطبيقات الرئيسية.")}</p></div>
<form data-waitlist novalidate data-ok="{E(t("You are on the list. We will email you before launch.", "أنت في القائمة. سنراسلك قبل الإطلاق."))}" data-already="{E(t("This email is already on the waitlist. We sent the email again.", "الإيميل ده مسجل بالفعل في قائمة الانتظار. بعتنا لك الإيميل تاني."))}" data-bad="{E(t("Please enter a valid email address.", "من فضلك أدخل بريدًا إلكترونيًا صحيحًا."))}" data-soon="{E(t("The waitlist opens soon. Please check back.", "قائمة الانتظار تفتح قريبًا. عد لاحقًا من فضلك."))}" data-err="{E(t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى."))}"><label class="sr" for="wlEmail">{t("Email address", "البريد الإلكتروني")}</label><input id="wlEmail" type="email" placeholder="email@example.com" autocomplete="email" required dir="ltr"><button class="btn wlb" type="submit">{roll(t("Join", "انضم"))}</button></form>
<p class="msg" role="status"></p></div>'''
def gallery(p, items):
    return (f'<div class="gnav"><button type="button" data-g="-1" aria-label="{p.t("Previous", "السابق")}">{I("prev", 18, "icon flip")}</button><button type="button" data-g="1" aria-label="{p.t("Next", "التالي")}">{I("next", 18, "icon flip")}</button></div>'
            '<div class="gallery" tabindex="0">' + ''.join(f'<figure><div class="shot"><img src="{p.asset("shots/" + s + ".jpg")}" alt="{E(c)}" loading="lazy" width="1440" height="900"></div><figcaption>{E(c)}</figcaption></figure>' for s, c in items) + '</div>')

# ---------------- home: the original page, in both languages, with links to the new pages ----------------
def home(L):
    p = Page(L, ''); t = p.t
    FLAG = [('filmdraft-pro', t('Edit stories, not settings.', 'حرّر القصة، لا الإعدادات.'), 'filmdraft', t('FilmDraft Pro · Editing workspace', 'FilmDraft Pro · مساحة المونتاج'), [t('A timeline that feels like Premiere, with ripple, roll, slip and slide', 'خط زمني يشبه Premiere، مع أدوات القص والإزاحة والانزلاق'), t('Captions in Arabic and English from speech', 'ترجمة بالعربية والإنجليزية من الكلام'), t('Colour, audio and effects without leaving the edit', 'الألوان والصوت والمؤثرات دون مغادرة المونتاج')]),
            ('filmdraft-pro', t('Grade with real scopes.', 'لوّن بمقاييس حقيقية.'), 'filmdraft-color', t('FilmDraft Pro · Colour workspace', 'FilmDraft Pro · مساحة الألوان'), [t('Waveform, vectorscope and histogram computed from every frame', 'شكل الموجة والفيكتورسكوب والهيستوجرام من كل إطار'), t('Colour wheels, curves and looks', 'عجلات الألوان والمنحنيات والأنماط'), t('Match one shot to another in a click', 'طابق لقطة بأخرى بنقرة')]),
            ('motiondraft-pro', t('Animate anything.', 'حرّك أي شيء.'), 'motiondraft', t('MotionDraft Pro · Composition', 'MotionDraft Pro · التركيبة'), [t('Layers, keyframes and a graph editor for timing', 'طبقات وإطارات مفتاحية ومحرر منحنيات للتوقيت'), t('Text, shapes and Arabic type animators', 'تحريك النصوص والأشكال والخط العربي'), t('Send compositions straight to FilmDraft Pro', 'أرسل التركيبات مباشرة إلى FilmDraft Pro')]),
            ('fotodraft', t('Edit and composite photos.', 'حرّر الصور وركّبها.'), 'fotodraft', t('FotoDraft · Edit workspace', 'FotoDraft · مساحة التحرير'), [t('Layers, masks, adjustments and smart objects', 'طبقات وأقنعة وطبقات ضبط وكائنات ذكية'), t('Develop raw photos inside the edit', 'حمّض صور Raw داخل التحرير'), t('Generative fill with Draft AI', 'التعبئة التوليدية مع Draft AI')])]
    steps = ''.join(f'''<article class="step" data-i="{i}" data-c="{AK[k]["c"]}" style="--c:{AK[k]["c"]}">
<span class="name">{tile(AK[k], 36)}{AK[k]["n"]}</span><h3>{E(h)}</h3><ul>{"".join(f"<li>{E(x)}</li>" for x in pts)}</ul>{p.more(t("More about", "المزيد عن") + " " + AK[k]["n"], p.href("apps/" + k + "/"))}
<img class="mshot" src="{p.asset("shots/" + sh + ".jpg")}" alt="{E(c)}" loading="lazy" style="display:none" width="1440" height="900"></article>''' for i, (k, h, sh, c, pts) in enumerate(FLAG))
    shots = ''.join(f'<img src="{p.asset("shots/" + sh + ".jpg")}" alt="{E(c)}" data-cap="{E(c)}" loading="lazy" width="1440" height="900"{" class=on" if i == 0 else ""}>' for i, (k, h, sh, c, pts) in enumerate(FLAG))
    half = (len(APPS) + 1) // 2
    chips = lambda xs: ''.join(f'<a class="chip-app" style="--c:{a["c"]}" href="{p.href("apps/" + a["k"] + "/")}">{tile(a, 40)}{E(a["n"])}</a>' for a in xs) * 3
    prompts = [[t('Replace the sky with a warmer sunset, keep the boat', 'استبدل السماء بغروب أدفأ، وأبقِ القارب'), 'fotodraft-genfill', t('FotoDraft · Generative fill', 'FotoDraft · التعبئة التوليدية')],
               [t('Find every interview shot and add captions in Arabic', 'اعثر على كل لقطات المقابلة وأضف ترجمة عربية'), 'filmdraft', t('FilmDraft Pro · Scene search and captions', 'FilmDraft Pro · البحث في المشاهد والترجمة')],
               [t('Ease the title in and settle it with a soft overshoot', 'أدخل العنوان بنعومة واجعله يستقر بارتداد خفيف'), 'motiondraft-graph', t('MotionDraft Pro · Graph editor', 'MotionDraft Pro · محرر المنحنيات')],
               [t('Match the colour of this shot to the opening scene', 'طابق ألوان هذه اللقطة مع المشهد الافتتاحي'), 'filmdraft-color', t('FilmDraft Pro · Colour match', 'FilmDraft Pro · مطابقة الألوان')]]
    gens = ''.join(f'<img src="{p.asset("shots/" + x[1] + ".jpg")}" alt="{E(x[2])}" loading="lazy">' for x in prompts)
    spec = [['Every effect starts as a draft.', 'Geist', 'Vercel', t('Sans serif', 'بلا تذييل'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Reem Kufi', 'Khaled Hosny', t('Kufi display', 'كوفي للعناوين'), 'rtl'], ['Every effect starts as a draft.', 'Fraunces', 'Undercase Type', t('Serif', 'بتذييل'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Amiri', 'Khaled Hosny', t('Naskh', 'نسخ'), 'rtl'],
            ['EVERY EFFECT STARTS AS A DRAFT', 'Bebas Neue', 'Dharma Type', t('Display', 'للعناوين'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Lalezar', 'Borna Izadpanah', t('Display', 'للعناوين'), 'rtl'], ['Every effect starts as a draft.', 'Instrument Serif', 'Instrument', t('Serif', 'بتذييل'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Cairo', 'Mohamed Gaber', t('Sans serif', 'بلا تذييل'), 'rtl']]
    if L == 'ar': spec = spec[1:] + spec[:1]
    feats = [(t('Apps', 'التطبيقات'), t('Install, update and roll back every app, or let them update on their own.', 'ثبّت كل تطبيق وحدّثه وارجع لإصدار سابق، أو اتركها تتحدّث وحدها.')), (t('Files', 'الملفات'), t('100 GB of cloud storage, libraries, review links and version history.', '100 جيجابايت تخزين سحابي، ومكتبات، وروابط مراجعة، وسجل للإصدارات.')),
             (t('Fonts', 'الخطوط'), t('Add a family or a whole pack and it shows up in every app at once.', 'أضف عائلة أو باقة كاملة فتظهر في كل التطبيقات فورًا.')), (t('Marketplace', 'المتجر'), t('Stock photos, video, music and plugins, licensed in a click.', 'صور وفيديو وموسيقى وإضافات مرخصة بنقرة.'))]
    body = head(p, t('EffectDraft — Every effect starts as a draft', 'EffectDraft — كل أثرٍ يبدأ بمسودة'), t('EffectDraft makes FilmDraft Pro, MotionDraft Pro, FotoDraft and sixteen more creative apps, on one engine of its own.', 'EffectDraft تصنع FilmDraft Pro وMotionDraft Pro وFotoDraft وستة عشر تطبيقًا إبداعيًا آخر، على محرك واحد من صنعها.'),
                'The website of EffectDraft, a creative technology studio that makes nineteen creative apps bundled in EffectDraft Suite. A dark, cinematic page whose hero is the EffectDraft logo opening onto a wall of app icons, with real app screenshots, Draft AI, Draft Fonts, an app directory and plans, in English and Arabic.') + nav(p, '') + f'''<main id="main">
<section class="hero" id="top" aria-label="EffectDraft">
<div class="hero-pin" id="heroPin">
<div class="hero-photo" id="heroPhoto"><div class="wall" id="wall" aria-hidden="true"></div></div>
<div class="hero-shade"></div>
<div class="hero-copy">
<h1 class="text-shine">{p.w("tagline")}</h1>
<p>{t("EffectDraft makes FilmDraft Pro, MotionDraft Pro, FotoDraft and sixteen more creative apps, all on one engine of our own.", "EffectDraft تصنع FilmDraft Pro وMotionDraft Pro وFotoDraft وستة عشر تطبيقًا إبداعيًا آخر، كلها على محرك واحد صنعناه بأنفسنا.")}</p>
<div class="row"><a class="btn" href="{p.href("apps/")}">{t("Explore the apps", "اكتشف التطبيقات")}</a><a class="btn ghost" href="{p.fonts()}">{t("Browse Draft Fonts", "تصفح Draft Fonts")}</a></div>
</div>
<div class="hero-end"><div class="wrap"><h2>{t("Nineteen apps. One engine.", "تسعة عشر تطبيقًا. محرك واحد.")}</h2><p>{t("Video, motion, photo, design, documents and 3D, all made by EffectDraft.", "فيديو وموشن وصور وتصميم ومستندات وثلاثي الأبعاد، كلها من صنع EffectDraft.")}</p></div></div>
</div>
</section>

<section class="strip" aria-label="{p.w("apps")}">
<p>{t("Nineteen apps. One studio. One engine.", "تسعة عشر تطبيقًا. استوديو واحد. محرك واحد.")}</p>
<div class="marq">{chips(APPS[:half])}</div>
<div class="marq rev">{chips(APPS[half:])}</div>
</section>

<section class="flag sec" id="apps" aria-label="{t("Flagship apps", "التطبيقات الرئيسية")}">
<div class="wrap">
<p class="kicker reveal">{t("The flagship apps", "التطبيقات الرئيسية")}</p>
<h2 class="reveal" style="max-width:820px;margin-top:10px">{t("Professional tools, laid out the way you already work.", "أدوات احترافية، مرتبة بالطريقة التي تعمل بها بالفعل.")}</h2>
<div class="grid"><div class="steps" id="steps">{steps}</div><div class="frame" aria-hidden="true"><div class="shots" id="shots">{shots}</div><span class="cap" id="shotCap"></span></div></div>
</div>
</section>

<section class="suite sec" id="suite" aria-label="EffectDraft Suite">
<div class="wrap">
<div class="head">
<div><p class="kicker reveal">EffectDraft Suite</p><h2 class="reveal" style="margin-top:10px">{t("One place for every app, file and font.", "مكان واحد لكل تطبيق وملف وخط.")}</h2>
<p class="lead reveal">{t("Install and update all nineteen apps, open your cloud files on any computer, add fonts in one click and ask Draft AI to set things up for you.", "ثبّت التطبيقات التسعة عشر وحدّثها، وافتح ملفاتك السحابية على أي جهاز، وأضف الخطوط بنقرة، واطلب من Draft AI أن يجهّز كل شيء لك.")}</p></div>
{SUITE_MARK("mark reveal", 'data-speed=".14"')}
</div>
<div class="stage" id="stage"><div class="win"><img src="{p.asset("shots/suite.jpg")}" alt="{t("EffectDraft Suite home screen, with installed apps, shortcuts and recent files", "الشاشة الرئيسية في EffectDraft Suite مع التطبيقات المثبتة والاختصارات والملفات الأخيرة")}" loading="lazy" width="1440" height="900"></div></div>
<div class="feat">{"".join(f'<div class="reveal"><b>{E(a)}</b><span>{E(b)}</span></div>' for a, b in feats)}</div>
<div class="splash">
<img class="reveal" src="{p.asset("shots/suite-splash.jpg")}" alt="{t("The EffectDraft Suite opening screen: the sky blue E lit by a band of light", "شاشة بداية EffectDraft Suite: حرف E الأزرق السماوي يمر عليه شريط من الضوء")}" loading="lazy" width="720" height="440">
<div class="reveal"><h3 style="font-size:clamp(26px,3vw,38px)">{t("Made for macOS and Windows.", "مصمم لـ macOS وWindows.")}</h3><p class="lead">{t("The Suite runs quietly in the menu bar or the taskbar, keeps your apps and fonts in sync, and tells you when an update is ready.", "يعمل Suite بهدوء من شريط القوائم أو شريط المهام، ويزامن تطبيقاتك وخطوطك، ويخبرك عندما يجهز تحديث.")}</p>
<div class="row" style="margin-top:24px"><a class="btn" href="{p.href("suite/", "download")}">{t("Download the Suite", "نزّل Suite")}</a><a class="btn ghost" href="{p.href("suite/")}">{t("Learn more", "اعرف المزيد")}</a></div></div>
</div>
</div>
</section>

<section class="ai sec" id="draft-ai" aria-label="Draft AI">
<div class="wrap">
<p class="kicker reveal">Draft AI</p>
<h2 class="reveal" style="margin-top:10px;max-width:860px">{t("Describe it. Draft AI does the first draft.", "صِفه، وDraft AI يصنع المسودة الأولى.")}</h2>
<div class="grid">
<div style="display:flex;flex-direction:column;gap:20px">
<div class="prompt reveal"><div class="typed" id="typed" aria-live="polite" data-prompts="{E(json.dumps(prompts, ensure_ascii=False))}"></div><div class="bar"><span id="typedApp"></span><span class="btn shine" style="min-height:36px;padding:0 16px;font-size:14px">{t("Generate", "توليد")}</span></div></div>
<div class="uses reveal"><span>{t("Generative fill in FotoDraft", "التعبئة التوليدية في FotoDraft")}</span><span>{t("Scene search in FilmDraft Pro", "البحث في المشاهد في FilmDraft Pro")}</span><span>{t("Arabic and English captions", "ترجمة عربية وإنجليزية")}</span><span>{t("Set up the Suite for you", "يجهّز Suite لك")}</span></div>
{p.more(t("All about Draft AI", "كل شيء عن Draft AI"), p.href("draft-ai/"))}
</div>
<div><div class="gens" id="gens">{gens}</div><p class="note" id="gensCap"></p></div>
</div>
</div>
</section>

<section class="fonts sec" id="fonts" aria-label="Draft Fonts">
<div class="wrap">
<p class="kicker reveal">Draft Fonts</p>
<h2 class="reveal" style="margin-top:10px;max-width:880px">{t("Arabic and Latin type, ready in every app.", "خطوط عربية ولاتينية، جاهزة في كل تطبيق.")}</h2>
<p class="lead reveal">{t("Browse by classification, language, weight and width, try your own words, add a family or a whole pack, and use it on your website with one line of code.", "تصفّح حسب التصنيف واللغة والسُمك والعرض، وجرّب كلماتك، وأضف عائلة أو باقة كاملة، واستخدمها على موقعك بسطر كود واحد.")}</p>
<div class="spec reveal"><div class="word" id="fWord" data-spec="{E(json.dumps(spec, ensure_ascii=False))}">{E(spec[0][0])}</div><div class="meta"><span><b id="fName">{spec[0][1]}</b> · <span id="fBy">{spec[0][2]}</span></span><span id="fClass">{E(spec[0][3])}</span></div></div>
<div class="row reveal"><a class="btn" href="{p.fonts("browse")}">{p.w("browse_fonts")}</a><a class="btn ghost" href="{p.fonts("packs")}">{t("See font packs", "شاهد باقات الخطوط")}</a><a class="btn ghost" href="{p.fonts("web")}">{p.w("web_projects")}</a></div>
</div>
</section>

<section class="all sec" id="all-apps" aria-label="{p.w("all_apps")}">
<div class="wrap">
<p class="kicker reveal">{t("The whole family", "العائلة كاملة")}</p>
<h2 class="reveal" style="margin-top:10px">{t("Nineteen apps, one look.", "تسعة عشر تطبيقًا، بشكل واحد.")}</h2>
<p class="lead reveal">{t("Every app shares the same engine, the same panels and the same shortcuts, so what you learn in one works in all of them.", "كل التطبيقات تتشارك المحرك نفسه واللوحات نفسها والاختصارات نفسها، فما تتعلمه في واحد يعمل في الباقي.")}</p>
{filters(p)}
<div class="apps" id="appGrid">{app_cards(p, APPS)}</div>
</div>
</section>

<section class="engine sec" id="engine" aria-label="{p.w("engine")}">
<div class="wrap">
<p class="kicker reveal">{t("Under the hood", "تحت الغطاء")}</p>
<h2 class="reveal" style="margin-top:10px;max-width:900px">{t("Built on an engine we wrote ourselves.", "مبنية على محرك كتبناه بأنفسنا.")}</h2>
<p class="lead reveal">{t("A native C++ engine with a Qt interface, shared by every app. Timelines, colour, audio and effects run on the GPU, in Arabic and in English.", "محرك أصلي مكتوب بـ C++ بواجهة Qt، يتشاركه كل تطبيق. الخط الزمني والألوان والصوت والمؤثرات تعمل على كرت الشاشة، بالعربية والإنجليزية.")}</p>
<div class="facts">
<div class="reveal"><b data-count="19">19</b><span>{t("apps on one engine", "تطبيقًا على محرك واحد")}</span></div>
<div class="reveal"><b>1</b><span>{t("engine, written in C++", "محرك مكتوب بـ C++")}</span></div>
<div class="reveal"><b>2</b><span>{t("languages, with right to left built in", "لغتان، مع دعم كامل للكتابة من اليمين")}</span></div>
<div class="reveal"><b>2</b><span>{t("systems: macOS and Windows", "نظامان: macOS وWindows")}</span></div>
</div>
<div class="engine shot reveal" data-fluid="{p.asset("shots/filmdraft-color-raw.jpg")}"><img src="{p.asset("shots/filmdraft-color.jpg")}" alt="{t("FilmDraft Pro colour workspace with scopes and colour wheels", "مساحة الألوان في FilmDraft Pro مع المقاييس وعجلات الألوان")}" loading="lazy" width="1440" height="900"></div>
<div class="row" style="margin-top:40px"><a class="btn ghost" href="{p.href("engine/")}">{t("How the engine works", "كيف يعمل المحرك")}</a><a class="btn ghost" href="{p.href("overview/")}">{t("How everything fits together", "كيف يترابط كل شيء")}</a></div>
</div>
</section>

<section class="plans sec" id="plans" aria-label="{p.w("plans")}">
<div class="wrap">
<p class="kicker reveal">{p.w("plans")}</p>
<h2 class="reveal" style="margin-top:10px">{t("Pick one app, or take them all.", "اختر تطبيقًا واحدًا، أو خذها كلها.")}</h2>
<p class="lead reveal">{t("Standard is $3/month and Pro is $7/month for our own creative software. Join the waitlist and you will hear first.", "Standard بسعر 3 دولارات شهريًا وPro بسعر 7 دولارات شهريًا لبرامجنا الإبداعية. انضم لقائمة الانتظار وستعرف أولًا.")}</p>
<div class="cards">{plan_cards(p)}</div>
<div class="row" style="margin-top:28px">{p.more(t("Compare the plans", "قارن الخطط"), p.href("plans/"))}</div>
{waitlist(p)}
</div>
</section>
</main>
''' + foot(p, ['home.js', 'fluid.js'])
    write(p, body)

# ---------------- inner pages ----------------
def phero(p, kicker, title, lead, extra='', bg=False):
    return f'<section class="phero"{' data-noise' if bg else ''}><div class="wrap"><p class="kicker">{kicker}</p><h1>{E(title)}</h1><p class="lead">{E(lead)}</p>{extra}</div></section>'

def apps_index(L):
    p = Page(L, 'apps/'); t = p.t
    body = head(p, t('All apps — EffectDraft', 'كل التطبيقات — EffectDraft'), t('All nineteen EffectDraft apps for video, motion, photo, design, documents and 3D.', 'تطبيقات EffectDraft التسعة عشر للفيديو والموشن والصور والتصميم والمستندات والثلاثي الأبعاد.'), 'The EffectDraft app directory: nineteen creative apps with filters by category, each linking to its own page.') + nav(p, 'apps') + f'''<main id="main">
{phero(p, p.w("apps"), t("Nineteen apps, one engine.", "تسعة عشر تطبيقًا، ومحرك واحد."), t("Pick an app to see what it does, how it looks and what it works with. Every one is included in the All Apps plan.", "اختر تطبيقًا لترى ما يفعله وشكله وما يعمل معه. كلها ضمن خطة كل التطبيقات."))}
<section class="all" style="padding:0 0 clamp(80px,12vw,160px);background:none"><div class="wrap">{filters(p)}<div class="apps" id="appGrid">{app_cards(p, APPS)}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def app_page(L, k):
    a = AK[k]; d = APP[k]; p = Page(L, f'apps/{k}/'); t = p.t
    p.acc = a['c']  # the motions on an app's page take that app's colour
    feats = ''.join(f'<div><span class="num">{i + 1:02d}</span><b>{E(f[2] if L == "ar" else f[0])}</b><span>{E(f[3] if L == "ar" else f[1])}</span></div>' for i, f in enumerate(d['f']))
    vis = gallery(p, [(s, f'{a["n"]}') for s in d['shots']]) if d.get('shots') else f'<div class="big-icon" style="--c:{a["c"]}">{tile(a, 300)}</div>'
    rel = d.get('rel') or [x['k'] for x in APPS if x['cat'] == a['cat'] and x['k'] != k][:4]
    body = head(p, f'{a["n"]} — EffectDraft', f'{a["n"]}: {desc(p, k)}. {t(d["t"][0], d["t"][1])}', f'The {a["n"]} page on the EffectDraft website: what the app does, its main features, screenshots, the apps it works with and how to install it from EffectDraft Suite.') + nav(p, 'apps') + f'''<main id="main">
<section class="phero" style="padding-bottom:48px;--c:{a["c"]}"><div class="wrap">
<div class="crumbs"><a href="{p.href("apps/")}">{p.w("apps")}</a><span>/</span><span>{a["n"]}</span></div>
<div class="ahero">{tile(a, 140)}<div><p class="kicker">{E(cat(p, a["cat"]))} · {E(desc(p, k))}</p><h1>{a["n"]}</h1></div></div>
<p class="tagline">{E(t(d["t"][0], d["t"][1]))}</p>
<div class="row" style="margin-top:30px"><a class="btn" href="{p.href("suite/", "download")}">{p.w("open_in_suite")}</a><a class="btn ghost" href="{p.href("plans/")}">{p.w("included")}</a></div></div></section>
<section><div class="wrap">{vis}</div></section>
<section class="sec"><div class="wrap"><p class="kicker reveal">{a["n"]}</p><h2 class="reveal" style="margin-top:10px">{p.w("features")}</h2><div class="cards4">{feats}</div></div></section>
<section class="all sec"><div class="wrap"><p class="kicker reveal">{p.w("apps")}</p><h2 class="reveal" style="margin-top:10px">{p.w("works_with")}</h2><div class="apps">{app_cards(p, [AK[r] for r in rel], 48, False)}</div>
<div class="row" style="margin-top:32px">{p.more(p.t("See all 19 apps", "شاهد التطبيقات الـ 19"), p.href("apps/"))}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def suite(L):
    p = Page(L, 'suite/'); t = p.t
    p.acc = '#74AAFF'  # Suite's own sky blue
    feats = [(t('Apps', 'التطبيقات'), t('Install, update and roll back all nineteen apps, or let them update on their own.', 'ثبّت التطبيقات التسعة عشر وحدّثها وارجع لإصدار سابق، أو اتركها تتحدّث وحدها.')),
             (t('Files', 'الملفات'), t('100 GB of cloud storage, libraries, review links and version history.', '100 جيجابايت تخزين سحابي، ومكتبات، وروابط مراجعة، وسجل للإصدارات.')),
             (t('Fonts', 'الخطوط'), t('Add a family or a whole pack and it shows up in every app at once.', 'أضف عائلة خط أو باقة كاملة فتظهر في كل التطبيقات فورًا.')),
             (t('Marketplace', 'المتجر'), t('Stock photos, video, music and plugins, licensed in a click.', 'صور وفيديو وموسيقى وإضافات مرخصة بنقرة.')),
             ('Draft AI', t('Ask the assistant to install apps, open a project or find a tutorial.', 'اطلب من المساعد تثبيت التطبيقات أو فتح مشروع أو إيجاد درس.')),
             ('Draft Review', t('Share cuts and designs for comments, then bring notes back into the app.', 'شارك المونتاج والتصميمات للتعليق، ثم أعد الملاحظات إلى التطبيق.')),
             (t('Missing fonts, fixed', 'الخطوط الناقصة'), t('Open a project with fonts you do not have and the Suite adds them for you.', 'افتح مشروعًا بخطوط ليست عندك فيضيفها Suite لك.')),
             (t('Quiet in the background', 'هادئ في الخلفية'), t('Lives in the menu bar or the taskbar and tells you when updates are ready.', 'يعمل من شريط القوائم أو شريط المهام ويخبرك عندما تجهز التحديثات.'))]
    gal = [('suite', t('Home', 'الرئيسية')), ('suite-Apps-All', t('All apps', 'كل التطبيقات')), ('suite-Apps-Detail', t('An app page', 'صفحة تطبيق')), ('suite-Fonts-Browse', t('Browse fonts', 'تصفح الخطوط')), ('suite-Fonts-Packs', t('Font packs', 'باقات الخطوط')), ('suite-Win-Home', t('On Windows', 'على Windows')), ('suite-Prefs-General', t('Preferences', 'الإعدادات'))]
    req = [(t('System', 'النظام'), t('macOS 14 or later, or Windows 11', 'macOS 14 أو أحدث، أو Windows 11')), (t('Processor', 'المعالج'), t('Apple silicon, or Intel 8th gen and later', 'Apple silicon، أو Intel الجيل الثامن وأحدث')), (t('Memory', 'الذاكرة'), t('8 GB, 16 GB for the pro apps', '8 جيجابايت، و16 للتطبيقات الاحترافية')), (t('Disk', 'المساحة'), t('2 GB for the Suite, plus each app', '2 جيجابايت للـ Suite، بالإضافة لكل تطبيق')), (t('Internet', 'الإنترنت'), t('To sign in, install and sync', 'لتسجيل الدخول والتثبيت والمزامنة'))]
    body = head(p, t('EffectDraft Suite — Download', 'EffectDraft Suite — التنزيل'), t('Download EffectDraft Suite for macOS and Windows: install every EffectDraft app, sync files and fonts, and use Draft AI.', 'نزّل EffectDraft Suite لـ macOS وWindows: ثبّت كل تطبيقات EffectDraft، وزامن الملفات والخطوط، واستخدم Draft AI.'), 'The EffectDraft Suite page: download buttons for macOS and Windows, its features, screenshots of the app, its opening screen and system requirements.') + nav(p, 'suite') + f'''<main id="main">
<section class="phero suite"><div class="wrap"><div class="head">
<div><p class="kicker">EffectDraft Suite</p><h1>{t("Every app. One place.", "كل التطبيقات. في مكان واحد.")}</h1><p class="lead">{t("The Suite installs and updates every EffectDraft app, keeps your files and fonts in sync, and puts Draft AI one click away.", "Suite يثبّت كل تطبيقات EffectDraft ويحدّثها، ويزامن ملفاتك وخطوطك، ويضع Draft AI على بُعد نقرة.")}</p>
<div class="row" id="download" style="margin-top:30px"><a class="btn" data-dl="mac" href="/api/download/mac">{I("apple", 18)}{t("Download for macOS", "تنزيل لـ macOS")}</a><a class="btn ghost" data-dl="win" href="/api/download/win">{I("win", 18)}{t("Download for Windows", "تنزيل لـ Windows")}</a></div>
<p class="dl-note" id="dlNote" data-soon="{E(t("Downloads open at launch. Join the waitlist to hear first.", "التنزيل يفتح مع الإطلاق. انضم لقائمة الانتظار لتعرف أولًا."))}">{t("Version 7.0 · free with any EffectDraft plan", "الإصدار 7.0 · مجاني مع أي خطة EffectDraft")}</p></div>
{SUITE_MARK("mark", 'data-speed=".14" style="width:clamp(110px,14vw,180px);height:auto"')}
</div></div></section>
<section class="suite"><div class="wrap"><div class="stage" id="stage" style="margin-top:0"><div class="win"><img src="{p.asset("shots/suite.jpg")}" alt="{t("EffectDraft Suite home screen", "الشاشة الرئيسية في EffectDraft Suite")}" width="1440" height="900"></div></div></div></section>
<section class="sec"><div class="wrap"><p class="kicker reveal">{t("Features", "المميزات")}</p><h2 class="reveal" style="margin-top:10px">{t("What the Suite does", "ما الذي يفعله Suite")}</h2><div class="cards4">{"".join(f'<div><b>{E(a)}</b><span>{E(b)}</span></div>' for a, b in feats)}</div></div></section>
<section class="sec alt"><div class="wrap"><p class="kicker reveal">{t("Screens", "الشاشات")}</p><h2 class="reveal" style="margin-top:10px;margin-bottom:28px">{t("A look inside", "نظرة من الداخل")}</h2>{gallery(p, gal)}</div></section>
<section class="sec suite"><div class="wrap"><div class="splash" style="margin-top:0"><img src="{p.asset("shots/suite-splash.jpg")}" alt="{t("The EffectDraft Suite opening screen", "شاشة بداية EffectDraft Suite")}" loading="lazy" width="720" height="440">
<div><h2 class="reveal" style="font-size:clamp(28px,3.4vw,44px)">{t("Made for macOS and Windows.", "مصمم لـ macOS وWindows.")}</h2><table class="req"><tbody>{"".join(f"<tr><td>{E(a)}</td><td>{E(b)}</td></tr>" for a, b in req)}</tbody></table></div></div></div></section>
<section class="sec plans" style="padding-top:0"><div class="wrap">{waitlist(p)}</div></section>
</main>
''' + foot(p, ['suite.js'])
    write(p, body)

def draft_ai(L):
    p = Page(L, 'draft-ai/'); t = p.t
    uses = [('fotodraft-genfill', 'FotoDraft', t('Generative fill and expand', 'التعبئة والتوسيع التوليدي'), t('Select an area, describe what goes there and choose from three variations. Extend a photo past its edges.', 'حدّد منطقة وصف ما تريده واختر من ثلاث نسخ. ووسّع الصورة خارج حدودها.')),
            ('filmdraft', 'FilmDraft Pro', t('Scene search and captions', 'البحث في المشاهد والترجمة'), t('Find shots by describing them, and turn speech into Arabic and English captions.', 'اعثر على اللقطات بوصفها، وحوّل الكلام إلى ترجمة عربية وإنجليزية.')),
            ('motiondraft-graph', 'MotionDraft Pro', t('Motion help', 'مساعدة في الحركة'), t('Describe how something should move and get keyframes you can refine in the graph editor.', 'صِف كيف يجب أن يتحرك العنصر واحصل على إطارات مفتاحية تحسّنها في محرر المنحنيات.')),
            ('suite', 'EffectDraft Suite', t('The assistant', 'المساعد'), t('Ask the Suite to install the right apps, open a project or find a tutorial.', 'اطلب من Suite تثبيت التطبيقات المناسبة أو فتح مشروع أو إيجاد درس.'))]
    rows = ''.join(f'<section class="sec{" ai" if i % 2 else ""}"><div class="wrap grid2"><div{" style=order:2" if i % 2 else ""}><p class="kicker reveal">{n}</p><h2 class="reveal" style="margin-top:10px">{E(h)}</h2><p class="lead reveal">{E(dsc)}</p></div><div class="shot"><img src="{p.asset("shots/" + s + ".jpg")}" alt="{E(n)} · {E(h)}" loading="lazy" width="1440" height="900"></div></div></section>' for i, (s, n, h, dsc) in enumerate(uses))
    body = head(p, 'Draft AI — EffectDraft', t('Draft AI is the assistant inside every EffectDraft app: generative fill, scene search, captions and more.', 'Draft AI هو المساعد داخل كل تطبيقات EffectDraft: التعبئة التوليدية والبحث في المشاهد والترجمة وغيرها.'), 'The Draft AI page: what the EffectDraft assistant does in FotoDraft, FilmDraft Pro, MotionDraft Pro and EffectDraft Suite, with real screenshots and monthly credits explained.') + nav(p, '') + f'''<main id="main">
{phero(p, "Draft AI", t("Describe it. Draft AI does the first draft.", "صِفه، وDraft AI يصنع المسودة الأولى."), t("Draft AI lives inside the apps you already use, so the first draft happens where the real work does.", "Draft AI يعيش داخل التطبيقات التي تستخدمها، فالمسودة الأولى تحدث حيث يحدث العمل الحقيقي."))}
{rows}
<section class="sec"><div class="wrap"><p class="kicker reveal">Draft AI</p><h2 class="reveal" style="margin-top:10px">{t("How it works with you", "كيف يعمل معك")}</h2><div class="cards3"><div><b>{t("Monthly credits", "رصيد شهري")}</b><span>{t("Every plan includes Draft AI credits each month. The Suite shows what is left.", "كل خطة تتضمن رصيدًا شهريًا من Draft AI، وSuite يعرض المتبقي.")}</span></div><div><b>{t("Arabic and English", "بالعربية والإنجليزية")}</b><span>{t("Prompts and captions work in Arabic as well as English.", "الأوامر والترجمة تعمل بالعربية كما بالإنجليزية.")}</span></div><div><b>{t("You stay in charge", "أنت المتحكم")}</b><span>{t("Every result is a layer or a clip you can change or delete.", "كل نتيجة طبقة أو مقطع يمكنك تعديله أو حذفه.")}</span></div></div>
<div class="row" style="margin-top:40px"><a class="btn" href="{p.href("plans/")}">{t("See plans", "شاهد الخطط")}</a></div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def plans(L):
    p = Page(L, 'plans/'); t = p.t
    chk = I('check', 16)
    P = plan_data(p)
    rows = [(t('Price', 'السعر'), [t('$3 / month', '3$ / شهريًا'), t('$7 / month', '7$ / شهريًا')]), (t('Apps', 'التطبيقات'), ['19', '19']), ('EffectDraft Suite', ['y'] * 2), (t('Cloud storage', 'التخزين السحابي'), [t('100 GB', '100 جيجابايت')] * 2), ('Draft Fonts', ['y', 'y']),
            (t('Draft AI credits', 'رصيد Draft AI'), ['n', 'y']), (t('Priority support', 'دعم ذو أولوية'), ['n', 'y'])]
    cell = lambda v: f'<td>{chk}</td>' if v == 'y' else ('<td class="n">—</td>' if v == 'n' else f'<td>{E(v)}</td>')
    table = f'<table class="compare"><thead><tr><th></th>{"".join(f"<th>{E(x[0])}</th>" for x in P)}</tr></thead><tbody>{"".join(f"<tr><td>{E(r)}</td>{chr(10).join(cell(v) for v in vs)}</tr>" for r, vs in rows)}</tbody></table>'
    faq = [(t('How much is it?', 'كم السعر؟'), t('Standard is $3 a month and Pro is $7 a month. Both renew monthly until you cancel.', 'Standard بـ 3$ شهريًا وPro بـ 7$ شهريًا، ويتجددان شهريًا حتى الإلغاء.')), (t('Can I switch plans later?', 'هل يمكنني تغيير الخطة لاحقًا؟'), t('Yes. Manage or cancel your subscription any time from your account.', 'نعم، أدر اشتراكك أو ألغه في أي وقت من حسابك.')), (t('Does Draft Fonts cost extra?', 'هل Draft Fonts بتكلفة إضافية؟'), t('No. Every plan includes Draft Fonts.', 'لا، كل الخطط تتضمن Draft Fonts.'))]
    body = head(p, t('Plans — EffectDraft', 'الخطط — EffectDraft'), t('EffectDraft plans: Standard for $3 a month and Pro for $7 a month. Compare what each one includes and subscribe.', 'خطط EffectDraft: Standard بـ 3$ شهريًا وPro بـ 7$ شهريًا. قارن ما تتضمنه كل خطة واشترك.'), 'The EffectDraft plans page: Standard and Pro plan cards, a comparison table, common questions and the waitlist form.') + nav(p, 'plans') + f'''<main id="main">
{phero(p, p.w("plans"), t("Standard $3. Pro $7. Monthly.", "Standard بـ 3$. وPro بـ 7$. شهريًا."), t("Start with a 7-day free trial of Standard on your verified account; Pro has no free trial. Like Adobe, a Visa/payment method via Paddle is required to confirm the trial — no charge during the 7 days, then the Standard monthly price charges automatically unless you cancel before the trial ends. Both plans renew monthly; cancelling stops access immediately, with no return.", "ابدأ بتجربة مجانية 7 أيام لخطة Standard بحسابك الموثّق؛ وخطة Pro مفيهاش تجربة مجانية. زي Adobe، لازم Visa/وسيلة دفع عبر Paddle لتأكيد التجربة — مفيش خصم خلال الـ7 أيام، وبعدها سعر Standard الشهري هيتخصم تلقائيًا إلا لو لغيت قبل نهاية التجربة. الخطتان تتجددان شهريًا؛ والإلغاء بيوقف الوصول فورًا ومن غير رجوع."))}
<section class="plans" style="padding-bottom:40px"><div class="wrap"><div class="cards" style="margin-top:0">{plan_cards(p)}</div></div></section>
<section class="sec"><div class="wrap"><p class="kicker reveal">{p.w("plans")}</p><h2 class="reveal" style="margin-top:10px">{t("Compare plans", "قارن الخطط")}</h2><div class="scroll">{table}</div></div></section>
<section class="sec alt"><div class="wrap"><h2 class="reveal">{t("Questions", "أسئلة شائعة")}</h2><div class="cards3">{"".join(f"<div><b>{E(a)}</b><span>{E(b)}</span></div>" for a, b in faq)}</div></div></section>
<section class="sec plans"><div class="wrap">{waitlist(p)}</div></section>
</main>
''' + foot(p, [])
    write(p, body)

def engine(L):
    p = Page(L, 'engine/'); t = p.t
    pipe = [(t('Import', 'الاستيراد'), t('Media, projects and fonts come in', 'الوسائط والمشاريع والخطوط')), (t('Decode', 'فك الترميز'), t('Frames and audio, ready to play', 'إطارات وصوت جاهزة للتشغيل')), (t('Timeline', 'الخط الزمني'), t('Edits, layers and keyframes', 'التعديلات والطبقات والإطارات المفتاحية')),
            (t('Effects and colour', 'المؤثرات والألوان'), t('Computed on the GPU', 'تُحسب على كرت الشاشة')), (t('Audio', 'الصوت'), t('Mixed and measured', 'مزج وقياس')), (t('Render', 'التصدير'), t('Encoded by DraftEncoder', 'ترميز عبر DraftEncoder'))]
    layers = [(t('The apps', 'التطبيقات'), t('FilmDraft Pro, MotionDraft Pro, FotoDraft and sixteen more, each with its own tools.', 'FilmDraft Pro وMotionDraft Pro وFotoDraft وستة عشر غيرها، لكل منها أدواته.'), ''),
              (t('The interface', 'الواجهة'), t('Built with Qt: the same panels, shortcuts and right-to-left layout in every app.', 'مبنية بـ Qt: نفس اللوحات والاختصارات والتخطيط من اليمين لليسار في كل تطبيق.'), ''),
              (t('Shared services', 'الخدمات المشتركة'), t('Sign-in, cloud files, Draft Fonts, Draft AI and updates, provided once through EffectDraft Suite.', 'تسجيل الدخول والملفات السحابية وDraft Fonts وDraft AI والتحديثات، تُقدَّم مرة واحدة عبر Suite.'), ''),
              (t('The core engine', 'المحرك الأساسي'), t('Written in C++: media, the GPU pipeline, audio and the project format every app reads.', 'مكتوب بـ C++: الوسائط ومسار المعالجة على كرت الشاشة والصوت وصيغة المشروع التي يقرأها كل تطبيق.'), ' class="core"')]
    why = [(t('Learn once', 'تعلّم مرة واحدة'), t('Panels and shortcuts work the same in every app.', 'اللوحات والاختصارات تعمل بالطريقة نفسها في كل تطبيق.')), (t('Move work between apps', 'انقل العمل بين التطبيقات'), t('A composition, a mix or a photo opens in the next app without exporting.', 'التركيبة أو المزج أو الصورة تُفتح في التطبيق التالي دون تصدير.')), (t('Arabic built in', 'العربية في الأساس'), t('Right-to-left text and layout come from the core, not from each app.', 'النص والتخطيط من اليمين لليسار يأتيان من المحرك، لا من كل تطبيق.'))]
    body = head(p, t('The engine — EffectDraft', 'المحرك — EffectDraft'), t('The EffectDraft engine: a C++ core with a Qt interface, shared by all nineteen apps.', 'محرك EffectDraft: نواة مكتوبة بـ C++ مع واجهة Qt، يتشاركها التطبيقات التسعة عشر.'), 'The EffectDraft engine page: what the shared engine is, how media flows through it from import to render, its layers from the core to the apps, and why one engine helps.') + nav(p, '') + f'''<main id="main">
{phero(p, p.w("engine"), t("One engine under every app.", "محرك واحد تحت كل تطبيق."), t("We wrote our own engine so every EffectDraft app plays, edits and renders the same way, in Arabic and in English.", "كتبنا محركنا بأنفسنا لكي يعرض ويحرّر ويصدّر كل تطبيق من EffectDraft بالطريقة نفسها، بالعربية والإنجليزية."), bg=True)}
<section class="engine" style="padding-bottom:40px"><div class="wrap"><div class="facts" style="margin-top:0">
<div><b data-count="19">19</b><span>{t("apps on one engine", "تطبيقًا على محرك واحد")}</span></div><div><b>1</b><span>{t("engine, written in C++", "محرك مكتوب بـ C++")}</span></div><div><b>2</b><span>{t("languages, with right to left built in", "لغتان، مع دعم كامل للكتابة من اليمين")}</span></div><div><b>2</b><span>{t("systems: macOS and Windows", "نظامان: macOS وWindows")}</span></div></div></div></section>
<section class="sec"><div class="wrap"><p class="kicker reveal">{t("The pipeline", "مسار المعالجة")}</p><h2 class="reveal" style="margin-top:10px">{t("How a frame travels", "رحلة الإطار")}</h2><p class="lead reveal">{t("From the moment you import a clip to the moment it is exported, the same pipeline runs in every app.", "من لحظة استيراد المقطع حتى تصديره، يعمل المسار نفسه في كل تطبيق.")}</p>
<div class="pipe">{"".join(f'<div style="--i:{i}"><span class="pulse" aria-hidden="true"></span><span class="num">{i + 1:02d}</span><b>{E(a)}</b><span>{E(b)}</span></div>' for i, (a, b) in enumerate(pipe))}</div></div></section>
<section class="sec alt"><div class="wrap"><p class="kicker reveal">{t("The layers", "الطبقات")}</p><h2 class="reveal" style="margin-top:10px">{t("What it is made of", "مما يتكوّن")}</h2><div class="layers">{"".join(f"<div{c}><b>{E(a)}</b><span>{E(b)}</span></div>" for a, b, c in layers)}</div></div></section>
<section class="sec engine"><div class="wrap"><p class="kicker reveal">{t("Why", "لماذا")}</p><h2 class="reveal" style="margin-top:10px">{t("Why one engine", "لماذا محرك واحد")}</h2><div class="cards3">{"".join(f"<div><b>{E(a)}</b><span>{E(b)}</span></div>" for a, b in why)}</div>
<div class="engine shot" data-fluid="{p.asset("shots/filmdraft-color-raw.jpg")}"><img src="{p.asset("shots/filmdraft-color.jpg")}" alt="{t("FilmDraft Pro colour workspace", "مساحة الألوان في FilmDraft Pro")}" loading="lazy" width="1440" height="900"></div>
<div class="row" style="margin-top:40px"><a class="btn" href="{p.href("overview/")}">{t("See how everything fits together", "شاهد كيف يترابط كل شيء")}</a><a class="btn ghost" href="{p.href("apps/")}">{p.w("all_apps")}</a></div></div></section>
</main>
''' + foot(p, ['fluid.js'])
    write(p, body)

def overview(L):
    p = Page(L, 'overview/'); t = p.t
    def box(id, title, sub, to, extra='', cls=''):
        return f'<div class="box{cls}" id="b-{id}" data-to="{to}" tabindex="0" role="button" aria-describedby="d-{id}"><b>{title}</b><span id="d-{id}">{E(sub)}</span>{extra}</div>'
    tiles = '<div class="tiles">' + ''.join(f'<a href="{p.href("apps/" + a["k"] + "/")}" title="{E(a["n"])}">{tile(a, 28)}</a>' for a in APPS) + '</div>'
    sm = f'<svg viewBox="0 0 240 240" width="18" height="18" aria-hidden="true"><path fill="#74AAFF" d="{SUITE_E}"/></svg>'
    body = head(p, t('How it fits together — EffectDraft', 'كيف يترابط كل شيء — EffectDraft'), t('A box diagram of EffectDraft: the account and plan, EffectDraft Suite, the nineteen apps, the shared services and the engine underneath.', 'مخطط يوضح EffectDraft: الحساب والخطة، وEffectDraft Suite، والتطبيقات التسعة عشر، والخدمات المشتركة، والمحرك في الأساس.'), 'An interactive box diagram of the EffectDraft product family: website and plans at the top, the account, EffectDraft Suite, the nineteen apps, shared services such as cloud files, Draft Fonts and Draft AI, and the engine at the base. Clicking a box highlights what it connects to.') + nav(p, '') + f'''<main id="main">
{phero(p, p.w("overview"), t("How everything fits together.", "كيف يترابط كل شيء."), t("Tap a box to see what it connects to. Each one links to its own page.", "اضغط على أي صندوق لترى ما يتصل به. كل صندوق له صفحته."))}
<section style="padding-bottom:clamp(80px,12vw,160px)"><div class="wrap"><div class="map" id="map" style="margin-top:0"><svg class="wires" id="wires" aria-hidden="true"></svg>
<div class="tier"><h4>{t("On the web", "على الويب")}</h4><div class="boxes">{box("site", "effectdraft.com", t("This website: apps, plans and downloads.", "هذا الموقع: التطبيقات والخطط والتنزيلات."), "plans account")}{box("plans", f'<a href="{p.href("plans/")}">{p.w("plans")}</a>', t("Single app, All Apps, education and teams.", "تطبيق واحد، كل التطبيقات، التعليم والفرق."), "account")}{box("webfonts", f'<a href="{p.fonts("web")}">{p.w("web_projects")}</a>', t("Draft Fonts on your own website.", "Draft Fonts على موقعك."), "fonts")}</div></div>
<div class="tier"><h4>{t("You", "أنت")}</h4><div class="boxes">{box("account", t("Your account", "حسابك"), t("One sign-in for the Suite, every app and the web.", "تسجيل دخول واحد للـ Suite وكل التطبيقات والويب."), "suite")}</div></div>
<div class="tier"><h4>{t("On your computer", "على جهازك")}</h4><div class="boxes">{box("suite", f'{sm}<a href="{p.href("suite/")}">EffectDraft Suite</a>', t("Installs and updates apps, syncs files and fonts.", "يثبّت التطبيقات ويحدّثها ويزامن الملفات والخطوط."), "apps cloud fonts ai market review")}</div>
<div class="boxes">{box("apps", f'<a href="{p.href("apps/")}">{t("19 apps", "19 تطبيقًا")}</a>', t("Video, motion, photo, design, documents and 3D.", "فيديو وموشن وصور وتصميم ومستندات وثلاثي الأبعاد."), "engine cloud fonts ai", tiles, " wide")}</div></div>
<div class="tier"><h4>{t("Shared services", "خدمات مشتركة")}</h4><div class="boxes">{box("cloud", t("Cloud files", "الملفات السحابية"), t("100 GB, libraries and versions.", "100 جيجابايت ومكتبات وإصدارات."), "")}{box("fonts", f'<a href="{p.fonts()}">Draft Fonts</a>', t("Fonts in every app and on the web.", "خطوط في كل تطبيق وعلى الويب."), "")}{box("ai", f'<a href="{p.href("draft-ai/")}">Draft AI</a>', t("Generate, search and caption.", "توليد وبحث وترجمة."), "")}{box("market", t("Marketplace", "المتجر"), t("Stock and plugins.", "مواد جاهزة وإضافات."), "")}{box("review", "Draft Review", t("Comments on cuts and designs.", "تعليقات على المونتاج والتصميم."), "cloud")}</div></div>
<div class="tier"><h4>{t("Underneath", "في الأساس")}</h4><div class="boxes">{box("engine", f'<a href="{p.href("engine/")}">{t("The EffectDraft engine", "محرك EffectDraft")}</a>', t("C++ core and Qt interface shared by every app.", "نواة C++ وواجهة Qt يتشاركها كل تطبيق."), "", "", " wide")}</div></div>
</div></div></section>
</main>
''' + foot(p, ['overview.js'])
    write(p, body)

def fonts(L):
    p = Page(L, 'fonts/'); t = p.t
    links = [('browse', t('Browse all', 'تصفح الكل')), ('packs', t('Font packs', 'باقات الخطوط')), ('foundries', t('Foundries', 'المصممون')), ('web', t('Web projects', 'مشاريع الويب')), ('about', t('About', 'عن المكتبة'))]
    body = head(p, 'Draft Fonts — EffectDraft', t('Draft Fonts: Arabic, Latin and Japanese typefaces for every EffectDraft app and for the web.', 'Draft Fonts: خطوط عربية ولاتينية ويابانية لكل تطبيقات EffectDraft وللويب.'), 'Draft Fonts, the EffectDraft font library: browse typefaces by classification, language, weight and width, try your own text, open a family page, add families or packs, and create web projects with embed code, in English and Arabic.', ['css/fonts.css'], router=True) + f'''<header class="nav solid" id="nav" data-fixed>
<div class="wrap">
<a class="logo" href="https://effectdraft.com/{p.root}" aria-label="{p.t("EffectDraft home", "الصفحة الرئيسية لـ EffectDraft")}"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="150" height="20"></a>
<a href="#" class="fx-brand">{p.w("fonts")}</a>
<ul id="menu"><li class="pill" aria-hidden="true"></li>{"".join(f'<li><a href="#{h}" data-v="{h}">{roll(n)}</a></li>' for h, n in links)}</ul>
{lang_link(p)}
{theme_btn(p)}
<a class="btn ghost" href="#manage" id="manageBtn">{t("Manage fonts", "خطوطك")} <span class="count" id="addedCount">0</span></a>
<button class="menu-btn" id="menuBtn" aria-label="{p.w("menu")}" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button>
</div>
</header>
<main id="main" class="fx-main" tabindex="-1"><section class="fx-hero wrap"><h1>{t("Find the perfect font.", "اعثر على الخط المثالي.")}</h1></section></main>
<div class="dlg" id="dlg" hidden><div class="dlg-box" role="dialog" aria-modal="true" aria-labelledby="dlgTitle" id="dlgBox"></div></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
''' + foot(p, ['fonts-data.js', 'fonts.js'])
    write(p, body)

# ---------------- account: sign in, create an account, forgot password, verify email, new password ----------------
GOOGLE = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/><path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/><path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/><path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/></svg>'
EYE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg>'
def auth_page(L, kind):
    p = Page(L, f'account/{kind}/'); t = p.t
    def field(name, label, typ='text', auto='', extra='', ltr=False, after=''):
        eye = f'<button type="button" class="pw-eye" aria-pressed="false" aria-label="{t("Show password", "إظهار كلمة المرور")}">{EYE}</button>' if typ == 'password' else ''
        return f'<div class="field"><label for="f-{name}">{label}</label><div class="inp"><input id="f-{name}" name="{name}" type="{typ}" autocomplete="{auto}"{" dir=ltr" if ltr else ""} {extra}>{eye}</div>{after}<span class="hint-err" role="alert"></span></div>'
    google = lambda mode: f'<a class="gbtn" data-google="{mode}" href="#">{GOOGLE}<span>{roll(t("Continue with Google", "المتابعة باستخدام Google"))}</span></a><div class="or"><span>{t("or", "أو")}</span></div>'
    email = field('email', t('Email', 'البريد الإلكتروني'), 'email', 'email', 'inputmode="email" placeholder="email@example.com" required', True)
    rules = ('<div class="pw-meter"><span class="pw-bar" aria-hidden="true"><i></i></span><ul class="pw-rules">'
             f'<li data-r="len">{I("check", 13)}{t("10 characters or more", "10 أحرف أو أكثر")}</li><li data-r="case">{I("check", 13)}{t("Upper and lower case", "حروف كبيرة وصغيرة")}</li>'
             f'<li data-r="num">{I("check", 13)}{t("A number", "رقم")}</li><li data-r="sym">{I("check", 13)}{t("A symbol", "رمز")}</li></ul></div>')
    sub = lambda txt: f'<button class="btn wide" type="submit">{roll(txt)}</button>'
    msg = '<p class="msg" role="status" aria-live="polite"></p>'
    back = lambda href, txt: f'<p class="auth-alt"><a class="back" href="{href}">{I("prev", 16, "icon flip")}<span>{txt}</span></a></p>'
    if kind == 'signin':
        title, lead = t('Sign in to EffectDraft', 'سجّل الدخول إلى EffectDraft'), t('One account for every app, your files and your fonts.', 'حساب واحد لكل التطبيقات وملفاتك وخطوطك.')
        body = (google('signin') + f'<form data-auth="signin" data-next="{p.account()}" novalidate>{email}'
                + field("password", t("Password", "كلمة المرور"), "password", "current-password", "required", True, f'<a class="forgot" href="{p.account('forgot/')}">{t("Forgot password?", "نسيت كلمة المرور؟")}</a>')
                + f'<label class="check"><input type="checkbox" name="remember" checked><span>{t("Keep me signed in", "ابقَ مسجّلًا")}</span></label>'
                + sub(t("Sign in", "تسجيل الدخول")) + msg + '</form>'
                + f'<p class="auth-alt">{t("New to EffectDraft?", "جديد على EffectDraft؟")} <a href="{p.account('signup/')}">{t("Create an account", "أنشئ حسابًا")}</a></p>')
    elif kind == 'signup':
        title, lead = t('Create your EffectDraft account', 'أنشئ حسابك في EffectDraft'), t('It is free, and it works in EffectDraft Suite, Draft Fonts and every app.', 'مجاني، ويعمل في EffectDraft Suite و Draft Fonts وكل التطبيقات.')
        body = (google('signup') + f'<form data-auth="signup" data-next="{p.account('verify/')}" novalidate>'
                + field("name", t("Full name", "الاسم الكامل"), "text", "name", "required") + email
                + field("password", t("Password", "كلمة المرور"), "password", "new-password", "required data-strength", True, rules)
                + f'<label class="check"><input type="checkbox" name="terms"><span>{t("I agree to the EffectDraft terms and privacy policy.", "أوافق على شروط EffectDraft وسياسة الخصوصية.")}</span></label>'
                + f'<label class="check"><input type="checkbox" name="news"><span>{t("Send me news about new apps and fonts.", "أرسل لي أخبار التطبيقات والخطوط الجديدة.")}</span></label>'
                + sub(t("Create account", "إنشاء الحساب")) + msg + '</form>'
                + f'<p class="auth-alt">{t("Already have an account?", "لديك حساب بالفعل؟")} <a href="{p.account('signin/')}">{t("Sign in", "سجّل الدخول")}</a></p>')
    elif kind == 'forgot':
        title, lead = t('Reset your password', 'استعادة كلمة المرور'), t('Enter the email you signed up with and we will send you a link to choose a new password.', 'اكتب البريد الذي سجّلت به وسنرسل لك رابطًا لاختيار كلمة مرور جديدة.')
        body = (f'<form data-auth="forgot" novalidate>{email}' + sub(t("Send the link", "أرسل الرابط")) + msg + '</form>'
                + f'<div class="done"><span class="done-ic">{I("check", 22)}</span><h2>{t("Check your email", "راجع بريدك")}</h2><p>{t("If an account uses", "إذا كان هناك حساب بالبريد")} <b data-email-out dir="ltr"></b>{t(", a link to reset its password is on its way. It works for one hour.", "، فرابط استعادة كلمة المرور في الطريق إليك. يعمل لمدة ساعة.")}</p></div>'
                + back(p.account('signin/'), t("Back to sign in", "العودة لتسجيل الدخول")))
    elif kind == 'verify':
        title = t('Verify your email', 'أكّد بريدك الإلكتروني')
        lead = t('We sent a six-digit code to', 'أرسلنا رمزًا من ستة أرقام إلى') + f' <b data-email-out dir="ltr">{t("your email", "بريدك")}</b>.'
        boxes = ''.join(f'<input inputmode="numeric" autocomplete="{"one-time-code" if i == 0 else "off"}" maxlength="1" aria-label="{t("Digit", "الرقم")} {i + 1}">' for i in range(6))
        body = (f'<form data-auth="verify" data-next="{p.account()}" novalidate><div class="code" dir="ltr">{boxes}</div>' + sub(t("Verify", "تأكيد")) + msg
                + f'<p class="auth-alt">{t("No email?", "لم يصلك البريد؟")} <button type="button" class="linkish" data-resend>{t("Send the code again", "أرسل الرمز مرة أخرى")}<span class="t"></span></button></p></form>'
                + back(p.account('signup/'), t("Use another email", "استخدم بريدًا آخر")))
    else:
        title, lead = t('Choose a new password', 'اختر كلمة مرور جديدة'), t('Use it from now on in every EffectDraft app.', 'ستستخدمها من الآن في كل تطبيقات EffectDraft.')
        body = ('<form data-auth="reset" novalidate>' + field("password", t("New password", "كلمة المرور الجديدة"), "password", "new-password", "required data-strength", True, rules)
                + field("confirm", t("Confirm the new password", "أكّد كلمة المرور الجديدة"), "password", "new-password", "required", True) + sub(t("Save the password", "احفظ كلمة المرور")) + msg + '</form>'
                + f'<div class="done"><span class="done-ic">{I("check", 22)}</span><h2>{t("Password changed", "تم تغيير كلمة المرور")}</h2><p>{t("You can sign in with your new password now.", "يمكنك تسجيل الدخول بكلمة المرور الجديدة الآن.")}</p><a class="btn" href="{p.account('signin/')}">{t("Sign in", "تسجيل الدخول")}</a></div>')
    plain_lead = re.sub(r'<[^>]+>', '', lead)
    page = (head(p, f'{title} — EffectDraft', plain_lead, f'The EffectDraft account page ({kind}): a dark split page with the form on one side and the EffectDraft mark full of app icons on the other, in English and Arabic.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            + f'<header class="auth-top"><div class="wrap"><a class="logo" href="https://effectdraft.com/{p.root}" aria-label="{t("EffectDraft home", "الصفحة الرئيسية لـ EffectDraft")}"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="150" height="20"></a>'
            + theme_btn(p) + f'<a class="lang" href="{p.other()}" hreflang="{"ar" if L == "en" else "en"}"">{roll(p.w("lang"))}</a></div></header>'
            + f'<main id="main" class="auth"><div class="auth-grid"><section class="auth-card"><h1>{title}</h1><p class="sub">{lead}</p>{body}<p class="auth-foot">\u00a9 2027 EffectDraft \u00b7 <a href="mailto:support@effectdraft.com" dir="ltr">support@effectdraft.com</a></p></section>'
            + f'<aside class="auth-art" aria-hidden="true"><canvas id="authCv"></canvas><div class="cap"><b>{t("Nineteen apps. One account.", "تسعة عشر تطبيقًا. حساب واحد.")}</b><span>{t("FilmDraft Pro, MotionDraft Pro, FotoDraft, Draft Fonts and EffectDraft Suite.", "FilmDraft Pro, MotionDraft Pro, FotoDraft, Draft Fonts, EffectDraft Suite.")}</span></div></aside></div>'
            + '</main>'
            + f'<script src="{p.asset("js/apps.js")}"></script><script src="{p.asset("js/common.js")}"></script><script src="{p.asset("js/auth.js")}"></script>\n</body>\n</html>\n')
    write(p, page)

# ---------------- privacy policy, terms of use and refund policy (final, owner-approved 2026-12-18) ----------------
PRIVACY = [
 ('Who we are', 'من نحن', [
  ('EffectDraft is a creative technology studio. It makes FilmDraft Pro, MotionDraft Pro, FotoDraft and the other apps in EffectDraft Suite, and runs effectdraft.com.', 'EffectDraft استوديو للتكنولوجيا الإبداعية. يصنع FilmDraft Pro وMotionDraft Pro وFotoDraft وباقي تطبيقات EffectDraft Suite، ويدير موقع effectdraft.com.'),
  ('For anything about your data, write to support@effectdraft.com.', 'لأي شيء يخص بياناتك، راسلنا على support@effectdraft.com.')]),
 ('What we collect', 'ما نجمعه', [
  ('Your account: your name, your email address and your password. We keep only a one-way hash of the password, never the password itself.', 'حسابك: اسمك وبريدك الإلكتروني وكلمة المرور. نحتفظ ببصمة مشفّرة لا يمكن عكسها لكلمة المرور فقط، ولا نحتفظ بكلمة المرور نفسها أبدًا.'),
  ('If you continue with Google: the name, email address and profile picture that Google shares with us.', 'إذا تابعت باستخدام Google: الاسم والبريد الإلكتروني وصورة الحساب التي يشاركها Google معنا.'),
  ('The waitlist: your email address and the language you chose.', 'قائمة الانتظار: بريدك الإلكتروني واللغة التي اخترتها.'),
  ('Downloads: which installer you downloaded and when.', 'التنزيلات: أي ملف تثبيت نزّلته ومتى.'),
  ('Security details: your IP address, browser, device and approximate city/country each time you sign up or sign in. We keep this security log for 90 days, only the site admin can see it, and we use it to spot sign-ins that are not you, warn you and stop abuse. It is included in Download my data and deleted with your account. If an account is banned, we keep the ban reason while the ban lasts so we can show it to the account holder.', 'بيانات الأمان: عنوان IP والمتصفح والجهاز والمدينة/الدولة التقريبية في كل مرة تسجّل حسابًا أو تسجّل الدخول. نحتفظ بسجل الأمان هذا 90 يومًا، ولا يراه إلا مشرف الموقع، ونستخدمه لاكتشاف أي دخول ليس منك وتحذيرك ومنع إساءة الاستخدام. وهو موجود في "نزّل بياناتي" ويُحذف مع حسابك. وإذا حُظر حساب، نحتفظ بسبب الحظر طوال مدة الحظر لعرضه على صاحب الحساب.'),
  ('Payments are processed by the payment provider shown at checkout, which acts as merchant of record where stated at checkout. We never see or store your full card details; that provider receives the payment data needed to complete the purchase, issue invoices, calculate taxes and handle refunds. We receive subscription status, plan, billing period and transaction references.', 'تتم معالجة المدفوعات بواسطة مزوّد الدفع الموضّح عند إتمام الدفع، ويعمل كتاجر مسجّل حيث يُذكر ذلك عند الدفع. لا نرى بيانات بطاقتك الكاملة ولا نحتفظ بها أبدًا؛ يتلقى هذا المزوّد بيانات الدفع اللازمة لإتمام الشراء وإصدار الفواتير وحساب الضرائب ومعالجة الاستردادات. ونتلقى نحن حالة الاشتراك والخطة وفترة الفوترة ومراجع المعاملات.')]),
 ('Why we use it', 'لماذا نستخدمها', [
  ('To create and run your account, send you sign-in codes and security alerts, give you downloads, answer you when you write to us, and keep the site safe from abuse.', 'لإنشاء حسابك وتشغيله، وإرسال رموز الدخول وتنبيهات الأمان، وإتاحة التنزيلات، والرد عليك عندما تراسلنا، وحماية الموقع من إساءة الاستخدام.'),
  ('To email you news about launches and new apps only if you asked for it. Every such email has a link to stop them.', 'لإرسال أخبار الإطلاق والتطبيقات الجديدة فقط إذا طلبت ذلك. كل رسالة منها فيها رابط لإيقافها.'),
  ('To email account holders important service updates about their account, subscription, security or access to the apps. These are not marketing emails.', 'لإرسال تحديثات خدمة مهمة لأصحاب الحسابات عن حسابهم أو اشتراكهم أو الأمان أو الوصول إلى التطبيقات. هذه ليست رسائل تسويقية.')]),
 ('Cookies', 'ملفات تعريف الارتباط', [
  ('We use one cookie to keep you signed in and one small flag that tells the page you are signed in. We use no advertising or tracking cookies.', 'نستخدم ملف تعريف واحدًا ليبقيك مسجّلًا، وعلامة صغيرة تخبر الصفحة أنك مسجّل. لا نستخدم ملفات تعريف للإعلانات أو التتبّع.')]),
 ('Who we share it with', 'مع من نشاركها', [
  ('Only with companies that run parts of the service for us: Cloudflare (hosting and security), our email delivery provider, the payment provider shown at checkout (payments, invoices, taxes and refunds), and Google if you choose to sign in with it. They may use the data only to do that work.', 'فقط مع الشركات التي تشغّل أجزاء من الخدمة لنا: Cloudflare (الاستضافة والحماية)، ومزوّد إرسال البريد، ومزوّد الدفع الموضّح عند إتمام الدفع (المدفوعات والفواتير والضرائب والاستردادات)، وGoogle إذا اخترت الدخول به. ولا يحق لهم استخدام البيانات إلا لأداء هذا العمل.'),
  ('We do not sell your data, and we do not share it for advertising.', 'لا نبيع بياناتك، ولا نشاركها لأغراض إعلانية.')]),
 ('How long we keep it', 'مدة الاحتفاظ بها', [
  ('Account data stays while your account is open and is deleted within 30 days after you delete the account, except records we must keep longer for tax, accounting, fraud-prevention or legal reasons. Waitlist emails stay until you leave the list. Security logs are kept for 90 days.', 'تبقى بيانات الحساب ما دام حسابك مفتوحًا، وتُحذف خلال 30 يومًا من حذفك للحساب، باستثناء السجلات التي يجب الاحتفاظ بها مدة أطول لأسباب ضريبية أو محاسبية أو لمنع الاحتيال أو لأسباب قانونية. تبقى عناوين قائمة الانتظار حتى تخرج منها. وتُحفظ سجلات الأمان 90 يومًا.'),
  ('Our providers may process data outside Egypt, including in the EU/UK and the United States, under their data-protection terms and the safeguards the law requires. We process data to perform our contract with you, with your consent where we ask for it, to meet legal duties, and for our legitimate interest in running and securing the service.', 'قد يعالج مزوّدونا البيانات خارج مصر، بما في ذلك الاتحاد الأوروبي والمملكة المتحدة والولايات المتحدة، وفق شروط حماية البيانات لديهم والضمانات التي يشترطها القانون. نعالج البيانات لتنفيذ عقدنا معك، وبموافقتك حيث نطلبها، وللوفاء بالتزامات قانونية، ولمصلحتنا المشروعة في تشغيل الخدمة وتأمينها.')]),
 ('Your rights', 'حقوقك', [
  ('You can see, correct, download and delete your data. Most of it is on your account page: Download my data and Delete account. For anything else, write to support@effectdraft.com and we will answer within 30 days.', 'يمكنك الاطلاع على بياناتك وتصحيحها وتنزيلها وحذفها. معظم ذلك في صفحة حسابك: "نزّل بياناتي" و"احذف الحساب". ولأي طلب آخر راسلنا على support@effectdraft.com وسنرد خلال 30 يومًا.'),
  ('These rights come from the Egyptian Personal Data Protection Law (No. 151 of 2020) and, where it applies, the EU General Data Protection Regulation. You can also complain to the data protection authority in your country.', 'هذه الحقوق مصدرها قانون حماية البيانات الشخصية المصري رقم 151 لسنة 2020، واللائحة الأوروبية العامة لحماية البيانات حيث تنطبق. ويمكنك أيضًا تقديم شكوى إلى جهة حماية البيانات في بلدك.')]),
 ('Keeping it safe', 'حماية البيانات', [
  ('The whole site runs over HTTPS, passwords are hashed, and only the people who need it can reach the data. If something goes wrong that affects you, we will tell you.', 'الموقع كله يعمل عبر HTTPS، وكلمات المرور مشفّرة، ولا يصل إلى البيانات إلا من يحتاجها. وإذا حدث ما يمسّك، سنخبرك.')]),
 ('Children', 'الأطفال', [
  ('Accounts are for people aged 13 and over, or 16 and over where the law asks for that.', 'الحسابات لمن عمره 13 عامًا فأكثر، أو 16 عامًا فأكثر حيث يشترط القانون ذلك.')]),
 ('Changes', 'التغييرات', [
  ('When this policy changes, we update the date at the top. If the change matters, we email you first.', 'عندما تتغيّر هذه السياسة نحدّث التاريخ في أعلاها. وإذا كان التغيير مهمًا، نراسلك قبلها.')]),
]
TERMS = [
 ('These terms', 'هذه الشروط', [
  ('These terms cover effectdraft.com, your EffectDraft account, the waitlist and the downloads offered here. By creating an account or joining the waitlist, you agree to them.', 'تغطي هذه الشروط موقع effectdraft.com وحسابك في EffectDraft وقائمة الانتظار والتنزيلات المتاحة هنا. بإنشاء حساب أو الانضمام لقائمة الانتظار فأنت توافق عليها.'),
  ('EffectDraft is operated by Ahmed Mahrous Hussein Mahdi, sole proprietor, Egypt. Questions: support@effectdraft.com.', 'يدير EffectDraft أحمد محروس حسين مهدي، مالك فردي، مصر. للأسئلة: support@effectdraft.com.')]),
 ('What you are buying', 'ما الذي تشتريه', [
  ('A paid plan is a subscription to EffectDraft first-party creative software — the apps we develop and operate ourselves. Draft AI is an assistant feature inside those apps that helps you edit your own projects; the plans do not sell standalone access to an AI model, and they do not include a third-party marketplace.', 'الخطة المدفوعة اشتراك في برامج EffectDraft الإبداعية التي نطوّرها ونشغّلها بأنفسنا. Draft AI ميزة مساعدة داخل هذه التطبيقات تساعدك على تحرير مشاريعك؛ والخطط لا تبيع وصولًا مستقلًا إلى نموذج ذكاء اصطناعي، ولا تشمل متجرًا لمنتجات طرف ثالث.')]),
 ('Your account', 'حسابك', [
  ('Give your real name and an email address you use. Keep your password to yourself; you are responsible for what happens in your account. One account is for one person.', 'اكتب اسمك الحقيقي وبريدًا تستخدمه. احتفظ بكلمة المرور لنفسك، فأنت مسؤول عما يحدث في حسابك. الحساب الواحد لشخص واحد.'),
  ('You must be 13 or older, or 16 or older where the law asks for that.', 'يجب أن يكون عمرك 13 عامًا فأكثر، أو 16 عامًا فأكثر حيث يشترط القانون ذلك.')]),
 ('Plans, billing and refunds', 'الخطط والفوترة والاسترداد', [
  ('Joining the waitlist is free and does not oblige you to buy anything.', 'الانضمام لقائمة الانتظار مجاني ولا يلزمك بشراء أي شيء.'),
  ('Paid plans are billed monthly: Standard is $3/month and Pro is $7/month. Subscriptions renew automatically each month until cancelled. Taxes may apply depending on your location.', 'الخطط المدفوعة تُفوتر شهريًا: Standard بسعر 3 دولارات شهريًا وPro بسعر 7 دولارات شهريًا. تتجدد الاشتراكات تلقائيًا كل شهر حتى الإلغاء. قد تنطبق ضرائب حسب موقعك.'),
  ('The 7-day free trial is available on the Standard plan only (not Pro) and requires a verified account, your explicit confirmation, and a payment method (such as Visa) confirmed through the checkout of the payment provider shown there. Nothing is charged during the trial. The trial activates only after that provider confirms the payment method; when the 7 days end, the Standard monthly price is charged automatically unless you cancel before the trial ends. One trial per account.', 'التجربة المجانية لمدة 7 أيام متاحة لخطة Standard فقط (مش Pro) وتتطلب حسابًا موثّقًا وتأكيدك الصريح ووسيلة دفع (مثل Visa) مؤكدة عبر صفحة دفع مزوّد الدفع الموضّح هناك. لا يُخصم أي مبلغ أثناء التجربة. لا تتفعّل التجربة إلا بعد أن يؤكد هذا المزوّد وسيلة الدفع؛ وعند انتهاء الـ7 أيام يُخصم سعر Standard الشهري تلقائيًا ما لم تلغِ قبل نهاية التجربة. تجربة واحدة لكل حساب.'),
  ('Cancelling is immediate and final: access, downloads and app activation stop at once, activated devices are signed out, and a cancelled subscription or trial cannot be resumed or restored. To use EffectDraft again you subscribe again from the plans page.', 'الإلغاء فوري ونهائي: الوصول والتنزيلات وتفعيل البرامج بيقفوا فورًا، والأجهزة المفعّلة بتتسجل خروجها، والاشتراك أو التجربة الملغية لا يمكن استئنافها أو استرجاعها. ولاستخدام EffectDraft تاني بتشترك من جديد من صفحة الخطط.'),
  ('Payments are processed by the payment provider shown at checkout, which is the merchant of record and authorised reseller where stated at checkout. That provider handles payment, invoices, taxes and refunds under its own checkout terms. You can cancel anytime from your account; cancelling takes effect immediately and cannot be undone, without affecting any mandatory consumer rights you have by law.', 'تتم معالجة المدفوعات بواسطة مزوّد الدفع الموضّح عند إتمام الدفع، وهو التاجر المسجّل والموزّع المعتمد حيث يُذكر ذلك عند الدفع. يتولى هذا المزوّد الدفع والفواتير والضرائب والاستردادات وفق شروط الدفع الخاصة به. يمكنك الإلغاء في أي وقت من حسابك؛ والإلغاء يسري فورًا ولا يمكن التراجع عنه، دون أن يؤثر ذلك على أي حقوق مستهلك إلزامية يمنحها لك القانون.'),
  ('Refunds are handled under our Refund Policy at effectdraft.com/refund/.', 'تتم الاستردادات وفق سياسة الاسترداد على effectdraft.com/refund/.')]),
 ('The apps and Draft Fonts', 'التطبيقات وDraft Fonts', [
  ('Each app comes with its own licence, shown when you install it. Fonts in Draft Fonts are used under the licence of each family; you may use them in your work but not pass the font files on.', 'لكل تطبيق رخصته الخاصة التي تظهر عند تثبيته. خطوط Draft Fonts تُستخدم وفق رخصة كل عائلة، فيمكنك استخدامها في أعمالك دون إعادة توزيع ملفات الخطوط.'),
  ('Features marked beta or preview may change or stop.', 'المزايا الموسومة بتجريبي أو معاينة قد تتغيّر أو تتوقف.')]),
 ('Your work', 'أعمالك', [
  ('What you make is yours. Where a feature needs to process your files, such as cloud storage or Draft AI, you let us do that only to provide the feature to you.', 'ما تصنعه ملكك. وحين تحتاج ميزة إلى معالجة ملفاتك، مثل التخزين السحابي أو Draft AI، فإنك تسمح لنا بذلك فقط لتقديم الميزة لك.'),
  ('Draft AI can generate or alter content. You are responsible for reviewing AI output before you publish or rely on it, and for making sure your use of it is lawful and does not infringe anyone else\'s rights.', 'يمكن أن يولّد Draft AI محتوى أو يعدّله. أنت مسؤول عن مراجعة مخرجات الذكاء الاصطناعي قبل نشرها أو الاعتماد عليها، وعن التأكد من أن استخدامك لها قانوني ولا ينتهك حقوق أي شخص آخر.')]),
 ('Fair use', 'الاستخدام المقبول', [
  ('Do not use the site or the apps to break the law, to harm others, to attack or overload the service, to copy or reverse-engineer it, or to collect data from it automatically.', 'لا تستخدم الموقع أو التطبيقات لمخالفة القانون أو إيذاء الآخرين أو مهاجمة الخدمة أو إثقالها، أو لنسخها أو تفكيكها، أو لجمع البيانات منها آليًا.')]),
 ('Our names and designs', 'أسماؤنا وتصميماتنا', [
  ('EffectDraft, the EffectDraft mark, FilmDraft Pro, MotionDraft Pro, FotoDraft, EffectDraft Suite and the other app names, logos and designs belong to EffectDraft.', 'EffectDraft وعلامة EffectDraft وFilmDraft Pro وMotionDraft Pro وFotoDraft وEffectDraft Suite وباقي أسماء التطبيقات وشعاراتها وتصميماتها ملك لـ EffectDraft.')]),
 ('Ending', 'الإنهاء', [
  ('You can delete your account at any time from your account page. We may suspend an account that breaks these terms, and we will tell you why unless the law stops us.', 'يمكنك حذف حسابك في أي وقت من صفحة حسابك. وقد نوقف حسابًا يخالف هذه الشروط، وسنخبرك بالسبب ما لم يمنعنا القانون.')]),
 ('Responsibility', 'المسؤولية', [
  ('We work to keep the service running and correct, but it is offered as it is. As far as the law allows, EffectDraft is not responsible for indirect losses, such as lost profits or lost data you did not back up, and our total liability for a claim is limited to the amount you paid us in the 12 months before the claim. Nothing in these terms limits liability that cannot be limited by law, or your mandatory consumer rights.', 'نعمل على أن تبقى الخدمة تعمل بشكل صحيح، لكنها تُقدَّم كما هي. وفي حدود ما يسمح به القانون، لا تتحمّل EffectDraft المسؤولية عن الخسائر غير المباشرة، مثل الأرباح الفائتة أو البيانات التي لم تحتفظ بنسخة منها، وتقتصر مسؤوليتنا الإجمالية عن أي مطالبة على المبلغ الذي دفعته لنا في الاثني عشر شهرًا السابقة للمطالبة. ولا يحدّ أي بند في هذه الشروط من مسؤولية لا يجوز تحديدها قانونًا، ولا من حقوقك الإلزامية كمستهلك.')]),
 ('Law', 'القانون', [
  ('These terms follow the laws of the Arab Republic of Egypt, without removing any protection the law of your own country gives you as a consumer. If any part of these terms cannot be enforced, the rest still applies. The English and Arabic texts are intended to say the same thing; if they differ, the English text governs.', 'تخضع هذه الشروط لقوانين جمهورية مصر العربية، دون أن تنتقص من أي حماية يمنحها لك قانون بلدك كمستهلك. وإذا تعذّر تنفيذ أي جزء من هذه الشروط، يظل باقيها ساريًا. النصان الإنجليزي والعربي مقصود بهما المعنى نفسه؛ وإذا اختلفا، يُعتد بالنص الإنجليزي.')]),
 ('Changes and contact', 'التغييرات والتواصل', [
  ('When these terms change, we update the date at the top and email account holders about important changes. Questions go to support@effectdraft.com.', 'عندما تتغيّر هذه الشروط نحدّث التاريخ في أعلاها ونراسل أصحاب الحسابات بالتغييرات المهمة. ولأي سؤال راسلنا على support@effectdraft.com.')]),
]
REFUND = [
 ('How billing works', 'كيف تتم الفوترة', [
  ('EffectDraft subscriptions are billed monthly through the payment provider shown at checkout, which is the merchant of record and authorised reseller where stated at checkout. That provider handles payment, invoices, taxes and refunds. Standard is $3/month and Pro is $7/month, renewing automatically each month until cancelled.', 'اشتراكات EffectDraft تُفوتر شهريًا عبر مزوّد الدفع الموضّح عند إتمام الدفع، وهو التاجر المسجّل والموزّع المعتمد حيث يُذكر ذلك عند الدفع. يتولى هذا المزوّد الدفع والفواتير والضرائب والاستردادات. Standard بسعر 3 دولارات شهريًا وPro بسعر 7 دولارات شهريًا، وتتجدد تلقائيًا كل شهر حتى الإلغاء.')]),
 ('Cancelling', 'الإلغاء', [
  ('You can cancel anytime from your account. Cancelling is immediate and final: access, downloads and app activation stop at once, activated devices are signed out, remaining days — including any remaining free-trial days — are gone, and a cancelled subscription or trial cannot be resumed or restored. To use EffectDraft again you subscribe again from the plans page.', 'يمكنك الإلغاء في أي وقت من حسابك. الإلغاء فوري ونهائي: الوصول والتنزيلات وتفعيل البرامج بيقفوا فورًا، والأجهزة المفعّلة بتتسجل خروجها، والأيام المتبقية — بما فيها أي أيام متبقية من التجربة المجانية — بتروح، والاشتراك أو التجربة الملغية لا يمكن استئنافها أو استرجاعها. ولاستخدام EffectDraft تاني بتشترك من جديد من صفحة الخطط.')]),
 ('Refunds', 'الاسترداد', [
  ('Refund requests made within 14 days of a charge are reviewed case by case. This does not affect any statutory withdrawal or refund rights that apply to you by law, including the 14-day withdrawal right where it applies in the EU/UK.', 'طلبات الاسترداد المقدّمة خلال 14 يومًا من أي خصم تُراجع حالة بحالة. ولا يؤثر ذلك على أي حقوق قانونية في الانسحاب أو الاسترداد تنطبق عليك بموجب القانون، بما في ذلك حق الانسحاب لمدة 14 يومًا حيث ينطبق في الاتحاد الأوروبي والمملكة المتحدة.'),
  ('If a refund is issued for a subscription charge, access to the paid plan ends.', 'إذا صدر استرداد لرسوم اشتراك، ينتهي الوصول إلى الخطة المدفوعة.'),
  ('Duplicate charges, charges made without your authorisation, and charges for a plan that never activated are refunded in full. Cancelling alone does not create a pro-rata refund for the remaining days, except where the law requires one. Approved refunds go back to the original payment method; how long they take to appear depends on the payment provider and your bank.', 'الخصومات المكررة، والخصومات التي تمت دون تفويض منك، ورسوم خطة لم تتفعّل أبدًا تُسترد بالكامل. الإلغاء وحده لا ينشئ استردادًا نسبيًا عن الأيام المتبقية، إلا حيث يشترط القانون ذلك. وتعود الاستردادات المعتمدة إلى وسيلة الدفع الأصلية؛ ومدة ظهورها تعتمد على مزوّد الدفع والبنك الذي تتعامل معه.'),
  ('The 7-day Standard free trial charges nothing during the trial, so there is nothing to refund for the trial itself. If you do not want the paid plan, cancel before the trial ends.', 'التجربة المجانية لمدة 7 أيام لخطة Standard لا تخصم أي مبلغ أثناء التجربة، فلا يوجد ما يُسترد عن التجربة نفسها. وإذا لم تكن تريد الخطة المدفوعة، فألغِ قبل انتهاء التجربة.')]),
 ('How to request a refund', 'كيفية طلب الاسترداد', [
  ('Use the link in your payment receipt, or write to support@effectdraft.com with the email address on your account and the date of the charge. Please contact us before asking your bank for a chargeback so we can fix it faster.', 'استخدم الرابط في إيصال الدفع، أو راسلنا على support@effectdraft.com مع البريد الإلكتروني لحسابك وتاريخ الخصم. ويُرجى التواصل معنا قبل طلب ردّ الخصم من البنك حتى نصلح الأمر بشكل أسرع.')]),
]
def legal(L, kind):
    p = Page(L, f'{kind}/'); t = p.t
    data, title, lead = (PRIVACY, t('Privacy policy', 'سياسة الخصوصية'), t('What we collect, why, and what you can do about it.', 'ما نجمعه، ولماذا، وما يمكنك فعله.')) if kind == 'privacy' else \
                        (REFUND, t('Refund Policy', 'سياسة الاسترداد'), t('How cancelling and refunds work for EffectDraft subscriptions.', 'كيف يعمل الإلغاء والاسترداد لاشتراكات EffectDraft.')) if kind == 'refund' else \
                        (TERMS, t('Terms of use', 'شروط الاستخدام'), t('The rules for using effectdraft.com and your EffectDraft account.', 'قواعد استخدام effectdraft.com وحسابك في EffectDraft.'))
    secs = ''.join(f'<section class="lg-sec" id="s{i + 1}"><h2>{i + 1}. {E(t(h, ha))}</h2>' + ''.join(f'<p>{E(t(a, b))}</p>' for a, b in ps) + '</section>' for i, (h, ha, ps) in enumerate(data))
    toc = ''.join(f'<li><a href="#s{i + 1}">{E(t(h, ha))}</a></li>' for i, (h, ha, ps) in enumerate(data))
    body = head(p, f'{title} — EffectDraft', lead, f'The EffectDraft {kind} page, in English and Arabic.') + nav(p, '') + f'''<main id="main">
<section class="phero"><div class="wrap"><p class="kicker">{t("Legal", "قانوني")}</p><h1>{title}</h1><p class="lead">{lead}</p>
<p class="lg-date">{t("Last updated 18 December 2026", "آخر تحديث 18 ديسمبر 2026")}</p></div></section>
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc" aria-label="{t("On this page", "في هذه الصفحة")}"><ol>{toc}</ol></nav><div class="lg-body">{secs}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

# ---------------- the account page (filled from GET /api/me once signed in) ----------------
def account_page(L):
    p = Page(L, 'account/'); t = p.t
    row = lambda label, val, act='', cls='': f'<div class="ac-row{cls}"><span class="ac-k">{label}</span><span class="ac-v">{val}</span>{act}</div>'
    btn = lambda txt, extra='', cls='btn ghost sm': f'<button type="button" class="{cls}" {extra}>{roll(txt)}</button>'
    body = (head(p, t('Your account — EffectDraft', 'حسابك — EffectDraft'), t('Your EffectDraft account.', 'حسابك في EffectDraft.'), 'The EffectDraft account page: profile, sign-in, downloads, plan and data, in English and Arabic.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            + nav(p, '') + f'''<main id="main" class="acct" data-signin="{p.account('signin/')}">
<section class="phero ac-hero"><div class="wrap"><div class="ac-id"><span class="ac-av" data-me="initial">E</span><img class="ac-av ac-av-img" data-me-img="avatar" alt="" hidden><div><p class="kicker">{t("Your account", "حسابك")}</p><h1 data-me="name">{t("Welcome", "أهلًا")}</h1><p class="lead" data-me="email" dir="ltr"></p><p class="owner-row" data-owner hidden><span class="owner-badge">{t("Owner", "المالك")}</span><a href="https://effectdraft.com/admin/">{t("Owner console", "لوحة المالك")}</a></p></div></div></div></section>
<section class="sec ac-wrap"><div class="wrap ac-grid">
<article class="ac-card"><h2>{t("Profile", "الملف الشخصي")}</h2>
<div class="ac-row"><span class="ac-k">{t("Profile picture", "الصورة الشخصية")}</span><span class="ac-v"><img class="ac-av ac-av-sm" data-me-img="avatar" alt="" hidden><span class="ac-av ac-av-sm" data-me="initial">E</span></span><label class="btn ghost sm ac-upload">{roll(t("Change", "تغيير"))}<input type="file" accept="image/*" data-acct="avatar" hidden></label><button type="button" class="btn ghost sm" data-acct="avatar-remove" hidden>{roll(t("Remove", "إزالة"))}</button></div>
<form class="ac-form" data-acct="profile" novalidate><div class="field"><label for="a-name">{t("Name", "الاسم")}</label><div class="inp"><input id="a-name" name="name" autocomplete="name" data-me-val="name"></div><span class="hint-err" role="alert"></span></div>
<div class="field"><label for="a-email">{t("Email", "البريد الإلكتروني")}</label><div class="inp"><input id="a-email" name="email" type="email" dir="ltr" autocomplete="email" data-me-val="email" readonly></div></div>
<button class="btn sm" type="submit">{roll(t("Save", "احفظ"))}</button><p class="msg" role="status"></p></form></article>
<article class="ac-card"><h2>{t("Sign-in and security", "الدخول والأمان")}</h2>
{row(t("Password", "كلمة المرور"), "••••••••••", f'<a class="btn ghost sm" href="{p.account('forgot/')}">{roll(t("Change", "تغيير"))}</a>')}
{row("Google", f'<span data-me="google">{t("Not connected", "غير مربوط")}</span>', f'<a class="btn ghost sm" data-google="link" href="/api/auth/google?link=1">{roll(t("Connect", "اربط"))}</a>')}
{row(t("Signed in on", "مسجّل على"), f'<span data-me="sessions">{t("This device", "هذا الجهاز")}</span>', btn(t("Sign out everywhere", "اخرج من كل الأجهزة"), 'data-acct="signout-all"'))}
</article>
<article class="ac-card"><h2>{t("Plan", "الخطة")}</h2>{row(t("Status", "الحالة"), f'<span class="ac-pill" data-me="plan">{t("On the waitlist", "في قائمة الانتظار")}</span>', f'<a class="btn ghost sm" href="{p.href("plans/")}">{roll(t("See plans", "اعرض الخطط"))}</a>')}
{row(t("Renews / expires", "التجديد / الانتهاء"), f'<span data-me="sub-expires">{t("At launch", "عند الإطلاق")}</span>', f'<button type="button" class="btn ghost sm" data-billing="portal">{roll(t("Manage billing", "إدارة الدفع"))}</button>')}
{row(t("Programs", "البرامج"), f'<span data-me="sub-programs">{t("Open at launch", "تفتح مع الإطلاق")}</span>')}
{row(t("Subscription remaining", "المتبقي من الاشتراك"), f'<span data-me="sub-remaining">{t("No active subscription", "لا يوجد اشتراك نشط")}</span><span class="sub-bar" aria-hidden="true"><i data-me-bar="sub"></i></span>')}
{row(t("Trial / cancellation", "التجربة / الإلغاء"), f'<span data-me="sub-state">{t("7-day Standard free trial available", "تجربة Standard مجانية 7 أيام متاحة")}</span>', f'<span class="ac-actions"><button type="button" class="btn sm" data-billing-action="trial" hidden>{roll(t("Start Standard free trial", "ابدأ تجربة Standard"))}</button><a class="btn sm" data-billing-action="subscribe" href="{p.href("plans/")}" hidden>{roll(t("Subscribe paid — all features", "اشترك مدفوع — كل المميزات"))}</a><button type="button" class="btn ghost sm" data-billing-action="cancel" hidden>{roll(t("Cancel subscription", "إلغاء الاشتراك"))}</button></span><p class="msg" role="status" data-billing-msg></p>', ' ac-trial-row')}
{row(t("News emails", "رسائل الأخبار"), f'<label class="sw"><input type="checkbox" data-acct="news" data-me-check="news"><span></span></label>')}</article>
<article class="ac-card"><h2>{t("Your data", "بياناتك")}</h2><p class="ac-note">{t("Get a copy of everything we keep about you, as a file.", "احصل على نسخة من كل ما نحتفظ به عنك، في ملف.")}</p>
{btn(t("Download my data", "نزّل بياناتي"), 'data-acct="export"')}</article>
<article class="ac-card danger"><h2>{t("Delete account", "حذف الحساب")}</h2><p class="ac-note">{t("Your account, files and settings are deleted for good within 30 days. This cannot be undone.", "يُحذف حسابك وملفاتك وإعداداتك نهائيًا خلال 30 يومًا. لا يمكن التراجع عن ذلك.")}</p>
{btn(t("Delete my account", "احذف حسابي"), 'data-acct="delete"', 'btn danger sm')}</article>
<p class="ac-out"><button type="button" class="linkish" data-acct="signout">{t("Sign out", "تسجيل الخروج")}</button> · <a href="{p.href("privacy/")}">{t("Privacy policy", "سياسة الخصوصية")}</a> · <a href="{p.href("terms/")}">{t("Terms of use", "شروط الاستخدام")}</a></p>
</div></section>
<dialog class="ac-dlg" id="delDlg"><form method="dialog"><h3>{t("Delete your account?", "تحذف حسابك؟")}</h3><p>{t("Type DELETE to confirm.", "اكتب DELETE للتأكيد.")}</p><div class="field"><div class="inp"><input name="confirm" dir="ltr" autocomplete="off" aria-label="DELETE"></div></div>
<div class="row"><button class="btn ghost sm" value="cancel">{roll(t("Keep it", "أبقِه"))}</button><button class="btn danger sm" value="ok" id="delOk" disabled>{roll(t("Delete for good", "احذف نهائيًا"))}</button></div></form></dialog>
</main>
''' + foot(p, ['account.js']))
    write(p, body)

def downloads_card(p):
    t = p.t; L = p.L
    row = lambda label, val, act='': f'<div class="ac-row"><span class="ac-k">{label}</span><span class="ac-v">{val}</span>{act}</div>'
    return f'''<article class="ac-card" style="grid-column:1/-1"><h2>{t("Downloads", "التنزيلات")}</h2><p class="ac-note">{t("EffectDraft Suite installs and updates every app.", "EffectDraft Suite يثبّت كل التطبيقات ويحدّثها.")}</p>
<div class="ac-dl"><a class="btn sm" data-dl="mac" href="/api/download/mac">{I("apple", 18)}{roll("macOS")}</a><a class="btn sm" data-dl="win" href="/api/download/win">{I("win", 18)}{roll("Windows")}</a></div>
<p class="ac-note" data-me="downloads">{t("Downloads open at launch.", "التنزيل يفتح مع الإطلاق.")}</p><p><a class="btn sm" data-billing-action="subscribe" href="{p.href("plans/")}" hidden>{roll(t("Subscribe paid", "اشترك مدفوع"))}</a></p>
<dialog class="ac-dlg" id="soonDlg" aria-labelledby="soonTitle"><h3 id="soonTitle">{t("Coming soon", "قريبًا")}</h3><p id="soonMsg">{t("Downloads open at launch. Your subscription is ready — the installers are on their way.", "التنزيل يفتح مع الإطلاق. اشتراكك جاهز، والمثبّتات في الطريق.")}</p><div class="row"><button type="button" class="btn sm" id="soonOk">{roll(t("Got it", "تمام"))}</button></div></dialog>
<div class="ac-list">{''.join(row(t(CAT.get(a['cat'], a['cat']), CAT.get(a['cat'], a['cat'])) if L=='ar' else a['cat'], tile(a, 34) + ' ' + a['n'] + ' — ' + (t(APP[a['k']]['d'][0], APP[a['k']]['d'][1]) if a['k'] in APP else a['desc']), f'<span class="ac-pill">{t("In Suite", "في Suite")}</span>') for a in APPS)}</div></article>'''

def downloads_page(L):
    p = Page(L, 'account/downloads/'); t = p.t
    body = (head(p, t('Downloads — EffectDraft', 'التنزيلات — EffectDraft'), t('Your EffectDraft downloads.', 'تنزيلاتك في EffectDraft.'), 'The EffectDraft downloads page, in English and Arabic.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            + nav(p, '') + f'''<main id="main" class="acct" data-signin="{p.account('signin/')}">
<section class="phero ac-hero"><div class="wrap"><p class="kicker">{t("Downloads", "التنزيلات")}</p><h1>{t("Your downloads", "تنزيلاتك")}</h1></div></section>
<section class="sec ac-wrap"><div class="wrap ac-grid">
{downloads_card(p)}
</div></section>
</main>
''' + foot(p, ['account.js']))
    write(p, body)


SUITE_DESIGN = os.path.join(SRC, 'suite-design')
SUITE_CATS = [  # the Suite design's own categories (Apps-All board), in its order
    ('Video and audio', 'الفيديو والصوت', ('filmdraft-pro', 'motiondraft-pro', 'audiodraft', 'draftencoder', 'characterdraft')),
    ('Photo', 'الصور', ('fotodraft',)),
    ('Graphic design', 'التصميم الجرافيكي', ('vectordraft', 'drawdraft', 'colordraft', 'quickdraft')),
    ('Documents and PDF', 'المستندات وPDF', ('layoutdraft', 'documentdraft', 'pdfdraft')),
    ('UI and UX', 'واجهات وتجربة المستخدم', ('interfacedraft',)),
    ('3D', 'ثلاثي الأبعاد', ('modeldraft', 'texturedraft', 'materialdraft', 'scenedraft')),
    ('Utilities', 'أدوات', ('assetdraft',)),
]

def suite_icon(glyph, size):
    svg = open(os.path.join(SUITE_DESIGN, 'icons', glyph + '.svg'), encoding='utf-8').read()
    return svg.replace('width="24" height="24"', f'width="{size}" height="{size}" aria-hidden="true"', 1)

def suite_app_icon(k, size):
    svg = open(os.path.join(SUITE_DESIGN, 'app-icons', k + '.svg'), encoding='utf-8').read()
    return re.sub(r'width="1024" height="1024"', f'width="{size}" height="{size}" aria-hidden="true" style="flex-shrink:0;display:block"', svg, count=1)

def suite_shell(p, active, main, aside='', title=('', ''), desc='', brand=None, nav_html=None, scripts=('suite-web.js',)):
    """The Suite window on the web: top bar, sidebar and a main area, exactly as the Suite design draws them.
    active: 'home' or 'apps'. Signed-in only (suite-web.js sends a signed-out visitor to sign in)."""
    t = p.t; later = t('Coming soon', 'قادم قريبًا')
    nav_big = lambda glyph, label, href='', on=False, why='': (
        f'<a class="esw-nb{" on" if on else ""}" href="{href}"{" aria-current=page" if on else ""}><span class="esw-ic">{suite_icon(glyph, 18)}</span><span>{label}</span></a>' if href else
        f'<span class="esw-nb" aria-disabled="true" title="{E(why)}"><span class="esw-ic">{suite_icon(glyph, 18)}</span><span>{label}</span></span>')
    nav_sub = lambda label, n, flt='', on=False, why='': (
        f'<button type="button" class="esw-ns{" on" if on else ""}" data-filter="{E(flt)}" aria-pressed="{str(on).lower()}"><span class="nw" style="flex:1">{label}</span><span class="mono">{n}</span></button>' if flt else
        f'<span class="esw-ns" aria-disabled="true" title="{E(why)}"><span class="nw" style="flex:1">{label}</span><span class="mono">{n}</span></span>')
    nav = nav_big('home', t('Home', 'الرئيسية'), p.account('home/'), active == 'home') + nav_big('apps', t('Apps', 'التطبيقات'), p.account('apps/'), active == 'apps')
    if active == 'apps':
        nav += (nav_sub(t('All apps', 'كل التطبيقات'), len(APPS), 'all', True)
                + nav_sub(t('Updates', 'التحديثات'), 0, why=t('No app is installed yet', 'مفيش تطبيق متثبّت لسه'))
                + nav_sub(t('Beta apps', 'تطبيقات تجريبية'), 0, why=later)
                + '<span class="esw-hr"></span>'
                + ''.join(nav_sub(t(en, ar), len(ks), en) for en, ar, ks in SUITE_CATS))
    if nav_html is not None: nav = nav_html(nav_big)
    else: nav += (nav_big('files', t('Files', 'الملفات'), why=t('Your files stay on your computer', 'ملفاتك بتفضل على جهازك'))
            + nav_big('fontF', t('Fonts', 'الخطوط'), p.fonts())
            + nav_big('market', t('Marketplace', 'المتجر'), 'https://exchange.effectdraft.com/' + p.root)
            + nav_big('discover', t('Discover', 'اكتشف'), p.href('learn/')))
    ib = lambda glyph, label, href='', why='': (f'<a class="esw-ib" href="{href}" aria-label="{E(label)}" title="{E(label)}"><span style="display:flex">{suite_icon(glyph, 18)}</span></a>' if href
        else f'<button type="button" class="esw-ib" disabled aria-label="{E(label)}" title="{E(label + " — " + why)}"><span style="display:flex">{suite_icon(glyph, 18)}</span></button>')
    shell = f'''<div class="esw" id="main" data-signin="{p.account('signin/')}">
<header class="esw-top">
{brand or f'<a class="esw-brand" href="{p.account('home/')}">{suite_app_icon("effectdraft-suite", 24)}<span class="esw-word">EffectDraft <span>Suite</span></span></a>'}
<div class="esw-searchwrap"><label class="esw-search esw-search-top"><span style="display:flex">{suite_icon("search", 16)}</span><input type="search" data-search{" data-go=" + chr(34) + p.account("apps/") + chr(34) if active != "apps" else ""} placeholder="{t("Search apps, files, fonts and tutorials", "دوّر على تطبيقات وملفات وخطوط ودروس")}" aria-label="{t("Search apps", "دوّر على التطبيقات")}"></label></div>
<button type="button" class="esw-ai" disabled title="{t("Draft AI is coming soon", "Draft AI قادم قريبًا")}"><span style="color:#A8CBFF;display:flex">{suite_icon("sparkle", 16)}</span>{t("Ask Draft AI", "اسأل Draft AI")}</button>
<div style="display:flex;align-items:center;gap:2px">{ib("fontF", t("Fonts", "الخطوط"), p.fonts())}{ib("cloud", t("Cloud storage and sync", "التخزين السحابي والمزامنة"), why=t("not offered", "مش متاح"))}{ib("bell", t("Notifications", "الإشعارات"), why=later)}{ib("help", t("Help", "المساعدة"), "https://help.effectdraft.com/" + p.root)}</div>
<a class="esw-avatar" href="{p.account()}" aria-label="{t("Account", "الحساب")}"><img data-esw="avatar" alt="" hidden><span data-esw="initial">E</span></a>
</header>
<div class="esw-body"><nav class="esw-nav" aria-label="{t("Main", "الرئيسية")}">{nav}
<div class="esw-foot"><span style="display:flex;justify-content:space-between;gap:8px"><span>{t("Signed in", "مسجّل الدخول")}</span><span class="nw" data-esw="name"></span></span>
<span style="color:var(--dui-color-gray-600)">{t("Free with your EffectDraft account", "مجانًا بحساب EffectDraft بتاعك")}</span></div></nav>
<main class="esw-main">{main}</main>{aside}</div></div>
'''
    body = (head(p, title[0] if p.L == 'en' else title[1], t('Your EffectDraft apps.', 'تطبيقات EffectDraft بتاعتك.'), desc, css=('css/draftui.css', 'css/suite-web.css'))
            .replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            .replace('<body>', '<body class="esw-page">', 1)
            + shell + ''.join(f'<script src="{p.asset("js/" + sc)}"></script>\n' for sc in scripts) + '</body>\n</html>\n')
    write(p, body)

def suite_web(L):
    """EffectDraft Suite on the web, Apps (account.effectdraft.com/apps/): the Apps-All board of the Suite design,
    as it is, with real data. What cannot work yet stays visible and disabled, with the reason as its tooltip."""
    p = Page(L, 'account/apps/'); t = p.t
    soon_first = ('filmdraft-pro',)  # released together with EffectDraft Suite
    byk = {a['k']: a for a in APPS}
    later = t('Coming soon', 'قادم قريبًا')
    cat_of = {k: en for en, ar, ks in SUITE_CATS for k in ks}
    def row(a):
        first = a['k'] in soon_first
        st = (f'<span style="color:#82B3FF">{t("Coming very soon · with the Suite", "قادم قريبًا جدًا · مع Suite")}</span>' if first
              else f'<span style="color:var(--dui-color-gray-700)">{later}</span>')
        why = t('Opens when it is released, from EffectDraft Suite', 'يفتح لما يصدر، من EffectDraft Suite')
        d = t(APP[a['k']]['d'][0], APP[a['k']]['d'][1]) if a['k'] in APP else a['desc']
        return (f'<div class="esw-row" data-cat="{E(cat_of[a["k"]])}" data-name="{E(a["n"].lower())}">{suite_app_icon(a["k"], 40)}'
                f'<div class="esw-rt"><span class="nw esw-rn">{E(a["n"])}</span><span class="nw esw-rd">{E(d)}</span></div>'
                f'<span class="nw esw-rs">{st}</span><div class="esw-ra"><button type="button" class="esw-b2" disabled title="{E(why)}">{t("Install", "تثبيت")}</button></div>'
                f'<button type="button" class="esw-ib" disabled aria-label="{E(t("More actions for ", "إجراءات أكتر لـ ") + a["n"])}" title="{E(why)}"><span style="display:flex">{suite_icon("more", 18)}</span></button></div>')
    chip = lambda label, f, on=False: f'<button type="button" class="esw-chip{" on" if on else ""}" data-chip="{f}" aria-pressed="{str(on).lower()}">{label}</button>'
    main = f'''
<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap"><div><h1 class="esw-h1">{t("All apps", "كل التطبيقات")}</h1><p class="esw-sub">{t("19 apps in your EffectDraft account · none installed yet", "19 تطبيق في حساب EffectDraft بتاعك · مفيش حاجة متثبّتة لسه")}</p></div>
<div style="display:flex;gap:8px"><button type="button" class="esw-b2" disabled title="{t("Nothing to update yet", "مفيش حاجة تتحدّث لسه")}"><span style="display:flex">{suite_icon("refresh", 16)}</span>{t("Check for updates", "دوّر على تحديثات")}</button></div></div>
<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><div style="display:flex;gap:8px;flex-wrap:wrap">{chip(t("All", "الكل"), "all", True)}{chip(t("Installed", "متثبّت"), "installed")}{chip(t("Not installed", "مش متثبّت"), "all")}{chip(t("Desktop", "الكمبيوتر"), "all")}{chip(t("Web and mobile", "الويب والموبايل"), "none")}</div>
<label class="esw-search" style="width:220px"><span style="display:flex">{suite_icon("search", 16)}</span><input type="search" data-search placeholder="{t("Filter apps", "فلتر التطبيقات")}" aria-label="{t("Filter apps", "فلتر التطبيقات")}"></label></div>
<section class="esw-sec" data-group><h2 class="esw-h2">{t("Coming very soon", "قادم قريبًا جدًا")}</h2><div>{"".join(row(byk[k]) for k in soon_first)}</div></section>
<section class="esw-sec" data-group><h2 class="esw-h2">{t("Coming soon", "قادم قريبًا")}</h2><div>{"".join(row(a) for a in APPS if a["k"] not in soon_first)}</div></section>
<p class="esw-empty" data-empty hidden>{t("No apps here yet.", "مفيش تطبيقات هنا لسه.")}</p>
'''
    suite_shell(p, 'apps', main, title=('Apps — EffectDraft Suite', 'التطبيقات — EffectDraft Suite'),
                desc='EffectDraft Suite on the web: the Apps screen of the Suite, with each app and when it arrives.')

def suite_home(L):
    """EffectDraft Suite on the web, Home (account.effectdraft.com/home/): the Home board of the Suite design,
    as it is, with real data (no sample files, no fake installs)."""
    p = Page(L, 'account/home/'); t = p.t
    later = t('Coming soon', 'قادم قريبًا')
    soon = t('Coming very soon, with the Suite', 'قادم قريبًا جدًا، مع Suite')
    card = lambda k, a, b, href='', why='': (
        (f'<a class="esw-qc" href="{href}">' if href else f'<span class="esw-qc" aria-disabled="true" title="{E(why)}">')
        + f'{suite_app_icon(k, 36)}<div style="min-width:0;display:flex;flex-direction:column"><span class="nw esw-qt">{a}</span><span class="nw esw-qs">{b}</span></div>'
        + ('</a>' if href else '</span>'))
    sc = lambda k, n: f'<a class="esw-sc" href="{p.href("apps/" + k + "/")}">{suite_app_icon(k, 52)}<span class="nw">{E(n)}</span></a>'
    side_app = lambda k, n, st, cls='': (f'<div class="esw-ia">{suite_app_icon(k, 30)}<div style="flex:1;min-width:0;display:flex;flex-direction:column"><span class="nw esw-in">{E(n)}</span>'
                                         f'<span class="nw esw-is{cls}">{st}</span></div><button type="button" class="esw-b3" disabled title="{E(soon)}">{t("Open", "افتح")}</button></div>')
    main = f'''
<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;flex-wrap:wrap"><div><h1 class="esw-h1" data-esw="greet">{t("Welcome", "أهلًا")}</h1><p class="esw-sub">{t("Pick up where you left off, or start something new.", "كمّل من حيث وقفت، أو ابدأ حاجة جديدة.")}</p></div>
<a class="esw-b2" href="{p.href("quickdraft/")}"><span style="display:flex">{suite_icon("plus", 16)}</span>{t("Create new", "إنشاء جديد")}</a></div>
<div class="esw-gen"><span style="display:flex;color:#0E1116">{suite_icon("sparkle", 22)}</span>
<input class="esw-gen-in" disabled placeholder="{t("Describe an image or a short clip to generate…", "اوصف صورة أو كليب قصير عشان يتولّد…")}" title="{t("Draft AI is coming soon", "Draft AI قادم قريبًا")}">
<button type="button" class="esw-gen-b" disabled title="{t("Draft AI is coming soon", "Draft AI قادم قريبًا")}">{t("Generate", "ولّد")}</button></div>
<div class="esw-qcs">{card("filmdraft-pro", t("New video", "فيديو جديد"), "1920 × 1080 · 25 fps", why=soon)}{card("motiondraft-pro", t("Motion graphic", "موشن جرافيك"), t("1920 × 1080 · 10 s", "1920 × 1080 · 10 ث"), why=later)}{card("fotodraft", t("Edit a photo", "عدّل صورة"), t("Open from your device", "افتحها من جهازك"), p.href("quickdraft/") + "#photo")}{card("quickdraft", t("Social post", "بوست سوشيال"), t("Square, story or reel", "مربع أو ستوري أو ريل"), why=later)}</div>
<section class="esw-sec" style="gap:12px"><div class="esw-sh"><h2 class="esw-h2">{t("Shortcuts", "الاختصارات")}</h2><span style="font-size:13px;color:#82B3FF;opacity:.5" title="{E(later)}">{t("Edit shortcuts", "عدّل الاختصارات")}</span></div>
<div class="esw-scs">{sc("filmdraft-pro", "FilmDraft Pro")}{sc("motiondraft-pro", "MotionDraft Pro")}{sc("fotodraft", "FotoDraft")}{sc("audiodraft", "AudioDraft")}{sc("draftencoder", "DraftEncoder")}{sc("assetdraft", "AssetDraft")}
<span class="esw-sc" aria-disabled="true" title="{E(later)}"><span class="esw-add">{suite_icon("plus", 20)}</span><span class="nw" style="color:var(--dui-color-gray-700)">{t("Add shortcut", "أضف اختصار")}</span></span></div></section>
<section class="esw-sec" style="gap:12px"><div class="esw-sh"><h2 class="esw-h2">{t("Suggested", "مقترح")}</h2></div>
<div class="esw-sug"><span style="display:flex">{suite_app_icon("effectdraft-suite", 32)}</span><span style="display:flex;margin-inline-start:-18px">{suite_app_icon("filmdraft-pro", 32)}</span>
<div style="flex:1;min-width:0;display:flex;flex-direction:column"><span class="esw-qt">{t("EffectDraft Suite and FilmDraft Pro 2027 are coming very soon", "EffectDraft Suite وFilmDraft Pro 2027 قادمين قريبًا جدًا")}</span><span class="esw-qs" style="font-size:13px">{t("They arrive together. Sign in with this account and they are ready to use.", "هيصدروا مع بعض. سجّل الدخول بالحساب ده وهيبقوا جاهزين.")}</span></div>
<a class="esw-b2" style="box-shadow:none;color:var(--dui-color-gray-800)" href="{p.account("apps/")}">{t("See all apps", "شوف كل التطبيقات")}</a></div></section>
<section class="esw-sec" style="gap:12px"><div class="esw-sh"><h2 class="esw-h2">{t("Recent", "الأخيرة")}</h2>
<div style="display:flex;align-items:center;gap:8px"><span class="esw-dd" aria-disabled="true" style="width:140px"><span class="nw">{t("Everything", "كل حاجة")}</span><span style="display:flex;color:var(--dui-color-gray-700)">{suite_icon("chevronDown", 14)}</span></span><span class="esw-dd" aria-disabled="true" style="width:120px"><span class="nw">{t("Modified", "آخر تعديل")}</span><span style="display:flex;color:var(--dui-color-gray-700)">{suite_icon("chevronDown", 14)}</span></span>
<button type="button" class="esw-ib" disabled title="{E(later)}" aria-label="{t("Search recent files", "دوّر في الملفات الأخيرة")}" style="width:30px;height:30px"><span style="display:flex">{suite_icon("search", 18)}</span></button><button type="button" class="esw-ib" disabled aria-label="{t("Grid view", "عرض شبكة")}" style="width:30px;height:30px;background:#ffffff1f"><span style="display:flex">{suite_icon("grid", 18)}</span></button><button type="button" class="esw-ib" disabled aria-label="{t("List view", "عرض قائمة")}" style="width:30px;height:30px"><span style="display:flex">{suite_icon("list", 18)}</span></button></div></div>
<p class="esw-empty">{t("Files you open in the apps on this computer show up here. They stay on your computer.", "الملفات اللي بتفتحها في التطبيقات على جهازك هتظهر هنا، وهتفضل على جهازك.")}</p></section>
'''
    aside = f'''<aside class="esw-aside"><div class="esw-aside-in">
<div style="padding:0 8px;display:flex;align-items:center;justify-content:space-between"><h2 class="esw-h2" style="font-size:15px">{t("Installed apps", "التطبيقات المتثبّتة")}</h2></div>
<p class="esw-is" style="padding:0 8px;margin:0 0 4px">{t("None yet. These come first:", "لسه مفيش. دول أول اللي جاي:")}</p>
{side_app("effectdraft-suite", "EffectDraft Suite", soon, " esw-blue")}{side_app("filmdraft-pro", "FilmDraft Pro", soon, " esw-blue")}
<div class="esw-credits"><span class="esw-qt">Draft AI</span><span class="esw-qs" style="font-size:13px">{t("Coming soon, free with your account.", "قادم قريبًا، ومجاني بحسابك.")}</span></div>
</div></aside>'''
    suite_shell(p, 'home', main, aside, title=('Home — EffectDraft Suite', 'الرئيسية — EffectDraft Suite'),
                desc='EffectDraft Suite on the web: the Home screen of the Suite, with quick starts, shortcuts and what is coming.')

def quickdraft_web(L):
    """QuickDraft on the web (effectdraft.com/quickdraft/): the quick actions, each a single step that runs in the
    browser on the user's own computer. Nothing is uploaded. Signed-in only, free. Drawn in the Suite window."""
    p = Page(L, 'quickdraft/'); t = p.t
    later = t('Coming soon', 'قادم قريبًا')
    acts = [  # key, icon, title, line, working
        ('resize', 'image', t('Resize image', 'غيّر مقاس الصورة'), t('Set the size in pixels or pick a size for a platform.', 'حدّد المقاس بالبكسل أو اختار مقاس منصة.'), True),
        ('crop', 'grid', t('Crop image', 'قص الصورة'), t('Crop to square, portrait, story or wide.', 'قص مربع أو طولي أو ستوري أو عريض.'), True),
        ('convert', 'refresh', t('Convert image', 'حوّل الصورة'), t('Save as JPG, PNG or WebP, and pick the quality.', 'احفظها JPG أو PNG أو WebP، واختار الجودة.'), True),
        ('removebg', 'sparkle', t('Remove background', 'شيل الخلفية'), later, False),
        ('gif', 'video', t('Convert to GIF', 'حوّل لـ GIF'), later, False),
        ('trim', 'video', t('Trim video', 'قص الفيديو'), later, False),
        ('pdf', 'pdf', t('Combine PDFs', 'ادمج ملفات PDF'), later, False),
        ('qr', 'grid', t('QR code', 'كود QR'), later, False),
    ]
    cards = ''.join(
        (f'<button type="button" class="qd-card" data-act="{k}">' if ok else f'<span class="qd-card" aria-disabled="true" title="{E(later)}">')
        + f'<span class="qd-ic">{suite_icon(ic, 22)}</span><span class="qd-ct">{ti}</span><span class="qd-cl">{li}</span>'
        + ('</button>' if ok else '</span>') for k, ic, ti, li, ok in acts)
    presets = [('', t('Custom', 'مخصص')), ('1080x1080', t('Square post · 1080 × 1080', 'بوست مربع · 1080 × 1080')), ('1080x1350', t('Portrait post · 1080 × 1350', 'بوست طولي · 1080 × 1350')),
               ('1080x1920', t('Story or reel · 1080 × 1920', 'ستوري أو ريل · 1080 × 1920')), ('1280x720', t('Video thumbnail · 1280 × 720', 'صورة فيديو مصغّرة · 1280 × 720')), ('1920x1080', 'Full HD · 1920 × 1080')]
    ratios = [('1:1', t('Square 1:1', 'مربع 1:1')), ('4:5', t('Portrait 4:5', 'طولي 4:5')), ('9:16', t('Story 9:16', 'ستوري 9:16')), ('16:9', t('Wide 16:9', 'عريض 16:9')), ('3:2', t('Photo 3:2', 'صورة 3:2'))]
    nav = lambda nb: (nb('home', t('Home', 'الرئيسية'), p.account('home/')) + nb('sparkle', t('Quick actions', 'الإجراءات السريعة'), p.href('quickdraft/'), True)
                      + nb('grid', t('Templates', 'القوالب'), why=later) + nb('files', t('Your stuff', 'حاجاتك'), why=later)
                      + nb('apps', t('All apps', 'كل التطبيقات'), p.account('apps/')))
    brand = f'<a class="esw-brand" href="{p.href("quickdraft/")}">{suite_app_icon("quickdraft", 24)}<span class="esw-word">QuickDraft</span></a>'
    main = f'''
<div><h1 class="esw-h1">{t("Quick actions", "الإجراءات السريعة")}</h1><p class="esw-sub">{t("One step, right here in your browser. Your file never leaves your computer.", "خطوة واحدة، هنا في المتصفح. ملفك ما بيخرجش من جهازك.")}</p></div>
<div class="qd-grid">{cards}</div>
<section class="qd-tool" data-tool hidden>
<div class="esw-sh"><h2 class="esw-h2" data-tool-title></h2><button type="button" class="esw-ib" data-close aria-label="{t("Close", "اقفل")}"><span style="display:flex">{suite_icon("close", 18)}</span></button></div>
<label class="qd-drop" data-drop><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif" data-file hidden>
<span class="qd-ic">{suite_icon("upload", 22)}</span><b>{t("Drop an image here, or browse", "اسحب صورة هنا، أو اختار من جهازك")}</b><span class="esw-qs">PNG · JPG · WebP · GIF · AVIF</span></label>
<div class="qd-work" data-work hidden>
<div class="qd-prev"><canvas data-canvas></canvas></div>
<div class="qd-opts">
<div data-opt="resize"><label class="qd-l">{t("Size", "المقاس")}<select class="qd-in" data-preset>{"".join(f'<option value="{v}">{E(n)}</option>' for v, n in presets)}</select></label>
<div class="qd-two"><label class="qd-l">{t("Width", "العرض")}<input class="qd-in" type="number" min="1" max="12000" data-w></label><label class="qd-l">{t("Height", "الارتفاع")}<input class="qd-in" type="number" min="1" max="12000" data-h></label></div>
<label class="qd-chk"><input type="checkbox" data-lock checked> {t("Keep proportions", "حافظ على النسبة")}</label></div>
<div data-opt="crop"><span class="qd-l">{t("Shape", "الشكل")}</span><div class="qd-chips">{"".join(f'<button type="button" class="esw-chip{" on" if i == 0 else ""}" data-ratio="{v}" aria-pressed="{str(i == 0).lower()}">{E(n)}</button>' for i, (v, n) in enumerate(ratios))}</div></div>
<div data-opt="all"><label class="qd-l">{t("Save as", "احفظ كـ")}<select class="qd-in" data-fmt><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label>
<label class="qd-l" data-qwrap><span>{t("Quality", "الجودة")} <span data-qval>90</span>%</span><input type="range" min="40" max="100" value="90" data-q></label></div>
<p class="esw-qs" data-info></p>
<div class="qd-btns"><button type="button" class="esw-b2 qd-pri" data-dl><span style="display:flex">{suite_icon("download", 16)}</span>{t("Download", "نزّل")}</button>
<button type="button" class="esw-b2" disabled title="{t("The QuickDraft editor is coming soon", "محرر QuickDraft قادم قريبًا")}">{t("Open in editor", "افتح في المحرر")}</button>
<button type="button" class="esw-b2" data-again style="box-shadow:none">{t("Another image", "صورة تانية")}</button></div>
</div></div></section>
'''
    suite_shell(p, 'quickdraft', main, title=('Quick actions — QuickDraft', 'الإجراءات السريعة — QuickDraft'),
                desc='QuickDraft on the web: quick actions that resize, crop and convert images in the browser, free with an EffectDraft account.',
                brand=brand, nav_html=nav, scripts=('suite-web.js', 'quickdraft.js'))

def checkout_page(L):
    p = Page(L, 'checkout/'); t = p.t
    body = (head(p, t('Checkout — EffectDraft', 'إتمام الدفع — EffectDraft'), t('Secure EffectDraft checkout powered by Paddle.', 'إتمام دفع EffectDraft بأمان عبر Paddle.'), 'The EffectDraft checkout page on checkout.effectdraft.com, powered by Paddle, in English and Arabic.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            + nav(p, 'plans') + f'''<main id="main">
{phero(p, t("Secure checkout", "دفع آمن"), t("Checkout", "إتمام الدفع"), t("Payment is completed securely with Paddle on checkout.effectdraft.com. We never see or store your card details.", "الدفع بيتم بأمان عبر Paddle على checkout.effectdraft.com، ومش بنشوف بيانات بطاقتك ولا بنخزنها."))}
<section class="plans" style="padding-bottom:40px"><div class="wrap">
<article class="ac-card checkout-status" style="margin-bottom:18px"><h2>{t("Paddle checkout", "دفع Paddle")}</h2><p class="ac-note" data-checkout-status role="status">{t("Choose a plan below to continue to secure payment.", "اختار خطة تحت عشان تكمل للدفع الآمن.")}</p><p><button type="button" class="btn sm" data-checkout-reopen hidden>{roll(t("Open secure checkout", "افتح الدفع الآمن"))}</button></p></article>
<div class="cards" style="margin-top:0">{plan_cards(p)}</div>
</div></section>
</main>
''' + foot(p, ['checkout.js']))
    write(p, body)

# ---------------- subdomains + new pages (SUBDOMAINS.md) ----------------
def cards(p, items):
    return '<div class="cards3">' + ''.join(f'<div><b><a href="{h}">{E(ti)}</a></b><span>{E(d)}</span></div>' for ti, d, h in items) + '</div>'

def help_home(L):
    p = Page(L, 'help/'); t = p.t
    cats = []
    for a in HELP_ARTICLES:
        c = t(a[2], a[3])
        if c not in cats: cats.append(c)
    items = [(t(a[4], a[5]), t(a[2], a[3]), p.sub('help', f'{a[0]}/{a[1]}/')) for a in HELP_ARTICLES]
    apps = [(a['n'], t('Help articles roll out from launch.', 'مقالات المساعدة تتوفر تباعًا بدءًا من الإطلاق.'), p.sub('help', a['k'] + '/')) for a in APPS if a['k'] != 'filmdraft-pro']
    body = head(p, t('Help — EffectDraft', 'المساعدة — EffectDraft'), t('EffectDraft help: getting started, install and update, account and billing, troubleshooting and FilmDraft Pro articles.', 'مساعدة EffectDraft: البداية، والتثبيت والتحديث، والحساب والفواتير، والأعطال، ومقالات FilmDraft Pro.'), 'The EffectDraft help center with search and articles in English and Arabic.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Help", "المساعدة"), t("How can we help?", "كيف يمكننا مساعدتك؟"), t("This page is the EffectDraft help center: search the articles, or browse by topic and by app.", "هذه الصفحة هي مركز مساعدة EffectDraft: ابحث في المقالات، أو تصفّح حسب الموضوع والتطبيق."))}
<section class="sec"><div class="wrap">
<div class="wl"><form data-help-search novalidate><label class="sr" for="helpQ">{t("Search help", "ابحث في المساعدة")}</label><div class="inp"><input id="helpQ" type="search" placeholder="{E(t("Search help articles", "ابحث في مقالات المساعدة"))}" autocomplete="off"></div></form></div>
<div data-help-results></div>
<h2 style="margin-top:48px">{t("Articles", "المقالات")}</h2>{cards(p, items)}
<h2 style="margin-top:48px">{t("Help by app", "المساعدة حسب التطبيق")}</h2>
<p class="lead">{t("FilmDraft Pro articles are above. Help for the other apps rolls out from launch.", "مقالات FilmDraft Pro أعلاه. مساعدة باقي التطبيقات تتوفر تباعًا بدءًا من الإطلاق.")}</p>{cards(p, apps)}
</div></section>
</main>
''' + foot(p, ['help.js'])
    write(p, body)

def help_app(L, k):
    a = AK[k]; p = Page(L, f'help/{k}/'); t = p.t
    arts = [(t(x[4], x[5]), t(x[2], x[3]), p.sub('help', f'{x[0]}/{x[1]}/')) for x in HELP_ARTICLES if x[0] == k]
    inner = cards(p, arts) if arts else f'<p class="lead">{t("Help articles for", "مقالات مساعدة")} {a["n"]} {t("roll out from launch.", "تتوفر تباعًا بدءًا من الإطلاق.")}</p>'
    body = head(p, f'{a["n"]} {t("help", "مساعدة")} — EffectDraft', t(f'Help articles for {a["n"]}.', f'مقالات مساعدة {a["n"]}.'), f'Help for {a["n"]} on the EffectDraft help center.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Help", "المساعدة"), a["n"], t(f"This page collects the help articles for {a['n']}.", f"تجمع هذه الصفحة مقالات مساعدة {a['n']}."))}
<section class="sec"><div class="wrap">{inner}</div></section>
</main>
''' + foot(p, [])
    write(p, body)

def help_article(L, a):
    p = Page(L, f'help/{a[0]}/{a[1]}/'); t = p.t
    title, paras = t(a[4], a[5]), t(a[6], a[7])
    secs = ''.join(f'<section class="lg-sec"><p>{E(x)}</p></section>' for x in paras)
    body = head(p, f'{title} — EffectDraft', paras[0][:150], f'EffectDraft help article: {a[4]}.') + nav(p, '') + f'''<main id="main">
{phero(p, t(a[2], a[3]), title, paras[0])}
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc"><ol><li><a href="{p.sub('help')}">{t("All help articles", "كل مقالات المساعدة")}</a></li></ol></nav><div class="lg-body">{secs}
<div class="lg-sec" data-help-feedback data-article="{a[0]}/{a[1]}"><p><b>{t("Was this article helpful?", "هل ساعدك هذا المقال؟")}</b></p>
<div class="row"><button type="button" class="btn ghost sm" data-helpful="1">{t("Yes", "نعم")}</button><button type="button" class="btn ghost sm" data-helpful="0">{t("No", "لا")}</button></div>
<p class="msg" role="status"></p></div>
</div></div></section>
</main>
''' + foot(p, ['help.js'])
    write(p, body)

def blog_home(L):
    p = Page(L, 'blog/'); t = p.t
    items = [(t(x[2], x[3]), x[0], p.sub('blog', f'{x[0][:4]}/{x[1]}/')) for x in BLOG_POSTS]
    body = head(p, t('Blog — EffectDraft', 'المدونة — EffectDraft'), t('EffectDraft news and development notes, newest first.', 'أخبار EffectDraft وملاحظات التطوير، الأحدث أولًا.'), 'The EffectDraft blog.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Blog", "المدونة"), t("News and development notes", "الأخبار وملاحظات التطوير"), t("This page lists EffectDraft news and development notes, newest first, with real dates.", "تسرد هذه الصفحة أخبار EffectDraft وملاحظات التطوير، الأحدث أولًا، بتواريخ حقيقية."))}
<section class="sec"><div class="wrap">{cards(p, items)}
<p style="margin-top:32px"><a href="{p.sub('blog', 'feed.xml')}">RSS</a></p></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def blog_post(L, x):
    p = Page(L, f'blog/{x[0][:4]}/{x[1]}/'); t = p.t
    title, paras = t(x[2], x[3]), t(x[4], x[5])
    secs = ''.join(f'<section class="lg-sec"><p>{E(y)}</p></section>' for y in paras)
    body = head(p, f'{title} — EffectDraft', paras[0][:150], f'EffectDraft blog post: {x[2]}.') + nav(p, '') + f'''<main id="main">
{phero(p, x[0], title, paras[0])}
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc"><ol><li><a href="{p.sub('blog')}">{t("All posts", "كل المقالات")}</a></li></ol></nav><div class="lg-body">{secs}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def developer(L):
    p = Page(L, 'developer/'); t = p.t
    secs_data = [
      (t('Overview', 'نظرة عامة'), t('This page is the EffectDraft developer portal: the SDK, effect plugins, HTML panels and open formats.', 'هذه الصفحة هي بوابة مطوّري EffectDraft: حزمة التطوير، وإضافات المؤثرات، ولوحات HTML، والصيغ المفتوحة.')),
      ('Draft Core SDK', t('The public C interface in draft.h is the only surface apps and plugins talk to. The full reference opens to developers after launch.', 'الواجهة العامة بلغة C في draft.h هي السطح الوحيد الذي تتحدث معه التطبيقات والإضافات. المرجع الكامل يفتح للمطوّرين بعد الإطلاق.')),
      (t('Effect plugins', 'إضافات المؤثرات'), t('Effect plugins roll out from launch, with the same node graph the built-in effects use.', 'إضافات المؤثرات تتوفر تباعًا بدءًا من الإطلاق، برسم العقد نفسه الذي تستخدمه المؤثرات المدمجة.')),
      (t('HTML panels', 'لوحات HTML'), t('Panels are small web pages inside the apps. A project-insights example panel already exists in the engine repository; the panel kit opens after launch.', 'اللوحات صفحات ويب صغيرة داخل التطبيقات. توجد لوحة مثال لبيانات المشروع في ريبو المحرك؛ وحزمة اللوحات تفتح بعد الإطلاق.')),
      (t('Open formats', 'الصيغ المفتوحة'), t('Projects exchange with other tools through Premiere XML, FCPXML, EDL and OTIO, rolling out from launch.', 'تتبادل المشاريع مع الأدوات الأخرى عبر Premiere XML وFCPXML وEDL وOTIO، وتتوفر تباعًا بدءًا من الإطلاق.'))]
    items = [(secs_data[0][0], secs_data[0][1], p.sub('developer'))] + [(t(x[1], x[2]), t(x[3], x[4]), p.sub('developer', x[0] + '/')) for x in DEV_PAGES]
    body = head(p, t('Developers — EffectDraft', 'المطوّرون — EffectDraft'), secs_data[0][1], 'The EffectDraft developer portal.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Developers", "المطوّرون"), t("Build on Draft Core", "ابنِ على Draft Core"), secs_data[0][1])}
<section class="sec"><div class="wrap">{cards(p, items)}
<p class="lead" style="margin-top:32px">{t("Every section here opens to developers after launch. Join the waitlist to hear first.", "كل قسم هنا يفتح للمطوّرين بعد الإطلاق. انضم إلى قائمة الانتظار لتعرف أولًا.")}</p>
{waitlist(p)}</div></section>
</main>
''' + foot(p, [])
    write(p, body)

def developer_page(L, x):
    p = Page(L, f'developer/{x[0]}/'); t = p.t
    title, intro = t(x[1], x[2]), t(x[3], x[4])
    secs = ''.join(f'<section class="lg-sec" id="s{i+1}"><h2>{E(t(a, b))}</h2><p>{E(t(c, d))}</p></section>' for i, (a, b, c, d) in enumerate(x[5]))
    toc = ''.join(f'<li><a href="#s{i+1}">{E(t(a, b))}</a></li>' for i, (a, b, c, d) in enumerate(x[5]))
    body = head(p, f'{title} — EffectDraft', intro[:150], f'EffectDraft developer page: {x[1]}.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Developers", "المطوّرون"), title, intro)}
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc"><ol><li><a href="{p.sub('developer')}">{t("Developer portal", "بوابة المطوّرين")}</a></li>{toc}</ol></nav><div class="lg-body">{secs}</div></div></section>
<section class="sec plans"><div class="wrap">{waitlist(p)}</div></section>
</main>
''' + foot(p, [])
    write(p, body)

def learn_home(L):
    p = Page(L, 'learn/'); t = p.t
    items = [(t(x[2], x[3]), AK[x[0]]['n'] if x[0] in AK else 'EffectDraft Space', p.href(f'learn/{x[0]}/{x[1]}/')) for x in LESSONS]
    body = head(p, t('Learn — EffectDraft', 'تعلّم — EffectDraft'), t('Step-by-step EffectDraft lessons in English and Arabic.', 'دروس EffectDraft خطوة بخطوة بالإنجليزية والعربية.'), 'EffectDraft lessons.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Learn", "تعلّم"), t("Learn EffectDraft, step by step", "تعلّم EffectDraft خطوة بخطوة"), t("This page lists text lessons with numbered steps. Video lessons roll out from launch.", "تسرد هذه الصفحة دروسًا نصية بخطوات مرقّمة. دروس الفيديو تتوفر تباعًا بدءًا من الإطلاق."))}
<section class="sec"><div class="wrap">{cards(p, items)}</div></section>
</main>
''' + foot(p, [])
    write(p, body)

def learn_lesson(L, x):
    p = Page(L, f'learn/{x[0]}/{x[1]}/'); t = p.t
    title, steps = t(x[2], x[3]), t(x[4], x[5])
    ol = '<ol>' + ''.join(f'<li>{E(s)}</li>' for s in steps) + '</ol>'
    body = head(p, f'{title} — EffectDraft', steps[0], f'EffectDraft lesson: {x[2]}.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Learn", "تعلّم"), title, t("This lesson walks through the task in numbered steps.", "يشرح هذا الدرس المهمة في خطوات مرقّمة."))}
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc"><ol><li><a href="{p.href('learn/')}">{t("All lessons", "كل الدروس")}</a></li></ol></nav><div class="lg-body"><section class="lg-sec">{ol}</section></div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def simple_page(L, kind):
    p = Page(L, f'{kind}/'); t = p.t
    data = {
     'about': (t('About — EffectDraft', 'عن EffectDraft'), t('About EffectDraft', 'عن EffectDraft'),
       t('This page is about EffectDraft and the person behind it.', 'هذه الصفحة عن EffectDraft والشخص الذي يقف خلفها.'),
       [(t('The studio', 'الاستوديو'), t('EffectDraft is a creative technology studio making nineteen apps on one engine of its own, in English and Arabic. Every effect starts as a draft.', 'EffectDraft استوديو تقنية إبداعية يصنع تسعة عشر تطبيقًا على محرك واحد من صنعه، بالإنجليزية والعربية. كل أثرٍ يبدأ بمسودة.')),
        (t('The owner', 'المالك'), t('EffectDraft is owned and built by Ahmed Qassim. The first app is FilmDraft Pro 2027 on Windows; the rest roll out from launch.', 'EffectDraft مملوكة ويبنيها أحمد قاسم. أول تطبيق هو FilmDraft Pro 2027 على Windows؛ وباقي التطبيقات تتوفر تباعًا بدءًا من الإطلاق.'))]),
     'contact': (t('Contact — EffectDraft', 'تواصل — EffectDraft'), t('Contact us', 'تواصل معنا'),
       t('This page tells you how to reach EffectDraft support.', 'تخبرك هذه الصفحة كيف تصل إلى دعم EffectDraft.'),
       [(t('Support email', 'بريد الدعم'), t('Write to support@effectdraft.com with your account email. We reply within two business days.', 'راسل support@effectdraft.com مع بريد حسابك. نرد خلال يومي عمل.')),
        (t('Before you write', 'قبل أن تراسلنا'), t('Check the help center and the status page first; many answers are already there.', 'تحقق من مركز المساعدة وصفحة الحالة أولًا؛ فإجابات كثيرة موجودة هناك بالفعل.'))]),
     'security': (t('Security — EffectDraft', 'الأمان — EffectDraft'), t('Security at EffectDraft', 'الأمان في EffectDraft'),
       t('Your account and your work deserve care. This page says, in plain words, how we look after them.', 'حسابك وشغلك يستحقان العناية. هذه الصفحة تقول بكلمات بسيطة كيف نعتني بهما.'),
       [(t('Your account', 'حسابك'), t('Your password is yours alone: we never see it, never ask for it, and never store it as you typed it. Sign-in is watched for anything unusual, and we warn you if something looks wrong.', 'كلمة مرورك لك وحدك: لا نراها أبدًا، ولا نطلبها منك أبدًا، ولا نحتفظ بها كما كتبتها. نراقب تسجيل الدخول لأي شيء غير معتاد، ونحذّرك إذا بدا شيء غير سليم.')),
        (t('Your data', 'بياناتك'), t('We collect only what the service needs, keep it on protected connections, and never sell it. You can download your data or delete your account at any time from your account page.', 'نجمع فقط ما تحتاجه الخدمة، ونحتفظ به عبر اتصالات محمية، ولا نبيعه أبدًا. يمكنك تنزيل بياناتك أو حذف حسابك في أي وقت من صفحة حسابك.')),
        (t('Something looks wrong?', 'شيء يبدو غير سليم؟'), t('If you get a message that claims to be from EffectDraft and asks for your password or payment outside the site, do not reply — write to support@effectdraft.com and we will check it with you.', 'إذا وصلك بريد يدّعي أنه من EffectDraft ويطلب كلمة مرورك أو دفعًا خارج الموقع، فلا ترد — راسل support@effectdraft.com وسنتحقق منه معك.'))]),
    }[kind]
    secs = ''.join(f'<section class="lg-sec" id="s{i+1}"><h2>{E(a)}</h2><p>{E(b)}</p></section>' for i, (a, b) in enumerate(data[3]))
    toc = ''.join(f'<li><a href="#s{i+1}">{E(a)}</a></li>' for i, (a, b) in enumerate(data[3]))
    body = head(p, data[0], data[2], f'The EffectDraft {kind} page.') + nav(p, '') + f'''<main id="main">
{phero(p, 'EffectDraft', data[1], data[2])}
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc"><ol>{toc}</ol></nav><div class="lg-body">{secs}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def status_page(L):
    p = Page(L, 'status/'); t = p.t
    rows = ''.join(f'<div class="ac-row"><span class="ac-k">{E(n)}</span><span class="ac-v" data-status="{k}">{t("Checking…", "جارٍ الفحص…")}</span></div>' for k, n in [
      ('site', t('Website', 'الموقع')), ('account', t('Account API', 'واجهة الحسابات')), ('downloads', t('Downloads', 'التنزيلات')),
      ('email', t('Email sending', 'إرسال البريد')), ('payments', t('Payments', 'الدفع'))])
    body = head(p, t('Status — EffectDraft', 'الحالة — EffectDraft'), t('Live status of EffectDraft services, measured by real checks.', 'الحالة المباشرة لخدمات EffectDraft، مقاسة بفحوص حقيقية.'), 'The EffectDraft status page.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Status", "الحالة"), t("Service status", "حالة الخدمات"), t("This page shows the real state of EffectDraft services, from checks that run every five minutes. Payments show as not yet enabled until they are.", "تعرض هذه الصفحة الحالة الحقيقية لخدمات EffectDraft، من فحوص تعمل كل خمس دقائق. يظهر الدفع على أنه لم يُفعَّل بعد حتى يُفعَّل."))}
<section class="sec"><div class="wrap"><article class="ac-card">{rows}
<p class="ac-note" data-status-uptime></p></article></div></section>
</main>
''' + foot(p, ['status.js'])
    write(p, body)

def community_shell(p, app=''):
    # Shared forum shell: the thread list, search, ask form and (for the
    # owner-moderator) the reports panel are rendered by community.js from
    # /api/forum/*; the static page carries the honest empty/loading states.
    t = p.t
    app_opts = ''.join(f'<option value="{a["k"]}"{" selected" if a["k"] == app else ""}>{E(a["n"])}</option>' for a in APPS)
    return f'''<section class="sec" style="padding-top:24px"><div class="wrap">
<div data-forum data-app="{E(app)}">
<article class="ac-card" data-forum-me><p class="ac-note">{t("Checking your account…", "جارٍ التحقق من حسابك…")}</p></article>
<div class="wl" style="grid-template-columns:minmax(0,1fr)"><form data-forum-search novalidate>
<label class="sr" for="forumQ">{t("Search questions", "ابحث في الأسئلة")}</label>
<input id="forumQ" type="search" placeholder="{E(t("Search questions", "ابحث في الأسئلة"))}" autocomplete="off">
<button class="btn ghost" type="button" data-forum-sort="latest">{t("Latest", "الأحدث")}</button>
<button class="btn ghost" type="button" data-forum-sort="top">{t("Top voted", "الأعلى تصويتًا")}</button>
</form></div>
<div data-forum-list><p class="lead">{t("Loading questions…", "جارٍ تحميل الأسئلة…")}</p></div>
<article class="ac-card" style="margin-top:48px" data-forum-ask>
<h2>{t("Ask a question", "اسأل سؤالًا")}</h2>
<p class="ac-note">{t("Sign in with your EffectDraft account to ask and answer. Be kind, be specific, and never share your password or license keys.", "سجّل الدخول بحساب EffectDraft لتسأل وتجيب. كن لطيفًا ومحددًا، ولا تشارك كلمة المرور أو مفاتيح الترخيص أبدًا.")}</p>
<form class="ac-form" data-forum-ask-form hidden>
<div class="field"><label for="askApp">{t("App", "التطبيق")}</label><div class="inp"><select id="askApp" name="app"><option value="general">{t("General", "عام")}</option>{app_opts}</select></div></div>
<div class="field"><label for="askTitle">{t("Question title", "عنوان السؤال")}</label><div class="inp"><input id="askTitle" name="title" maxlength="160" required placeholder="{E(t("What are you trying to do?", "ما الذي تحاول فعله؟"))}"></div></div>
<div class="field"><label for="askBody">{t("Details", "التفاصيل")}</label><div class="inp"><textarea id="askBody" name="body" rows="6" maxlength="8000" required placeholder="{E(t("What did you try, and what happened?", "ما الذي جرّبته، وماذا حدث؟"))}"></textarea></div></div>
<button class="btn" type="submit">{t("Post question", "انشر السؤال")}</button>
<p class="msg" role="status"></p></form>
<p data-forum-signin><a class="btn" href="https://account.effectdraft.com/api/community/handoff?lang={p.L}&amp;return={E('/' + p.root + (app + '/' if app else ''))}">{t("Sign in to ask", "سجّل الدخول لتسأل")}</a></p>
</article>
<div data-forum-reports></div>
</div></div></section>'''

def community_page(L):
    p = Page(L, 'community/'); t = p.t
    items = [(a['n'], t('Questions and answers for', 'أسئلة وإجابات عن') + ' ' + a['n'] + '.', p.sub('community', a['k'] + '/')) for a in APPS]
    items.insert(0, (t('General', 'عام'), t('Questions about EffectDraft as a whole.', 'أسئلة عن EffectDraft ككل.'), p.sub('community', 'general/')))
    body = head(p, t('Community — EffectDraft', 'المجتمع — EffectDraft'), t('The EffectDraft community: questions and answers for every app, with your same account.', 'مجتمع EffectDraft: أسئلة وإجابات لكل تطبيق، بحسابك نفسه.'), 'The EffectDraft community forum with a section for every app.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Community", "المجتمع"), t("Ask. Answer. Draft together.", "اسأل. أجب. واصنع المسودة معًا."), t("This page is the EffectDraft community: questions and answers for every app, signed in with your same EffectDraft account.", "هذه الصفحة هي مجتمع EffectDraft: أسئلة وإجابات لكل تطبيق، بتسجيل دخولك بحساب EffectDraft نفسه."))}
<section class="sec" style="padding-bottom:0"><div class="wrap"><h2>{t("Sections", "الأقسام")}</h2>{cards(p, items)}</div></section>
{community_shell(p)}
</main>
''' + foot(p, ['community.js'])
    write(p, body)

def community_app(L, k):
    p = Page(L, f'community/{k}/'); t = p.t
    name = t('General', 'عام') if k == 'general' else AK[k]['n']
    body = head(p, f'{name} {t("community", "مجتمع")} — EffectDraft', t(f'Questions and answers about {name}.', f'أسئلة وإجابات عن {name}.'), f'The {name} section of the EffectDraft community.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Community", "المجتمع"), name, t(f"This page collects the community questions and answers about {name}.", f"تجمع هذه الصفحة أسئلة وإجابات المجتمع عن {name}."))}
{community_shell(p, k)}
</main>
''' + foot(p, ['community.js'])
    write(p, body)

def community_thread(L):
    p = Page(L, 'community/thread/'); t = p.t
    body = head(p, t('Question — EffectDraft Community', 'سؤال — مجتمع EffectDraft'), t('A question and its answers in the EffectDraft community.', 'سؤال وإجاباته في مجتمع EffectDraft.'), 'A thread in the EffectDraft community forum.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, follow">', 1) + nav(p, '') + f'''<main id="main">
{phero(p, t("Community", "المجتمع"), t("Question", "سؤال"), t("This page shows one community question and its answers. Vote for the answers that help, and report anything that breaks the rules.", "تعرض هذه الصفحة سؤالًا واحدًا من المجتمع وإجاباته. صوّت للإجابات المفيدة، وبلّغ عن أي مخالفة للقواعد."))}
<section class="sec" style="padding-top:24px"><div class="wrap">
<div data-forum-thread><p class="lead">{t("Loading the question…", "جارٍ تحميل السؤال…")}</p></div>
<p style="margin-top:32px"><a href="{p.sub('community')}">{t("All questions", "كل الأسئلة")}</a></p>
</div></section>
</main>
''' + foot(p, ['community.js'])
    write(p, body)


EXCHANGE_CATS = [
    ('effects', 'Effect plugins', 'إضافات المؤثرات', 'Video and audio effects built on the Draft Core SDK.', 'مؤثرات فيديو وصوت مبنية على حزمة تطوير Draft Core.'),
    ('templates', 'Templates', 'القوالب', 'Project, title and layout templates for the apps.', 'قوالب مشاريع وعناوين وتخطيطات للتطبيقات.'),
    ('presets', 'Presets', 'الإعدادات الجاهزة', 'Color, effect and export presets.', 'إعدادات جاهزة للألوان والمؤثرات والتصدير.'),
    ('panels', 'HTML panels', 'لوحات HTML', 'Small web panels that live inside the apps.', 'لوحات ويب صغيرة تعيش داخل التطبيقات.'),
    ('scripts', 'Scripts & automation', 'السكربتات والأتمتة', 'Scripts that automate repetitive work.', 'سكربتات تؤتمت العمل المتكرر.'),
    ('assets', 'Assets', 'الأصول', 'Textures, materials and other creative assets.', 'خامات ومواد وأصول إبداعية أخرى.'),
]

def exchange_shell(p, category=''):
    # Honest store shell: listings come from /api/exchange/listings (approved
    # only). Buying is closed until the owner settles a payment provider;
    # the page says so plainly and shows no invented add-ons or prices.
    t = p.t
    app_opts = ''.join(f'<option value="{a["k"]}">{E(a["n"])}</option>' for a in APPS)
    return f'''<section class="sec" style="padding-top:24px"><div class="wrap">
<div data-exchange data-category="{E(category)}">
<article class="ac-card"><p class="ac-note"><b>{t("Buying opens later.", "الشراء يفتح لاحقًا.")}</b> {t("You can browse approved add-ons and submit your own for review now. Checkout opens after the payment provider is settled, so nothing here can be bought yet and no prices are shown.", "يمكنك الآن تصفح الإضافات المعتمدة وتقديم إضافتك للمراجعة. يفتح الدفع بعد حسم مزود الدفع، فلا شيء هنا يمكن شراؤه بعد ولا تُعرض أسعار.")}</p></article>
<div class="wl" style="grid-template-columns:minmax(0,1fr)"><form data-exchange-search novalidate>
<label class="sr" for="exQ">{t("Search add-ons", "ابحث في الإضافات")}</label>
<input id="exQ" type="search" placeholder="{E(t("Search add-ons", "ابحث في الإضافات"))}" autocomplete="off">
</form></div>
<div class="field" style="max-width:340px;margin-top:18px"><label for="exApp">{t("App", "التطبيق")}</label><div class="inp"><select id="exApp"><option value="">{t("All apps", "كل التطبيقات")}</option>{app_opts}</select></div></div>
<div data-exchange-list><p class="lead">{t("Loading add-ons…", "جارٍ تحميل الإضافات…")}</p></div>
<p style="margin-top:40px"><a class="btn" href="{p.sub('exchange', 'submit/')}">{t("Submit an add-on", "قدّم إضافة")}</a></p>
<div data-exchange-mine></div>
<div data-exchange-review></div>
</div></div></section>'''

def exchange_page(L):
    p = Page(L, 'exchange/'); t = p.t
    items = [(t(c[1], c[2]), t(c[3], c[4]), p.sub('exchange', f'category/{c[0]}/')) for c in EXCHANGE_CATS]
    body = head(p, t('Exchange — EffectDraft', 'المتجر — EffectDraft'), t('The EffectDraft Exchange: add-ons for the 19 apps. Browsing and submissions are open; buying opens later.', 'متجر EffectDraft: إضافات للتطبيقات الـ19. التصفح والتقديم مفتوحان؛ والشراء يفتح لاحقًا.'), 'The EffectDraft add-on store.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Exchange", "المتجر"), t("Add-ons for every draft.", "إضافات لكل مسودة."), t("This page is the EffectDraft Exchange: browse approved add-ons by category and app, or submit your own for review. Buying opens later, after the payment provider is settled.", "هذه الصفحة هي متجر EffectDraft: تصفّح الإضافات المعتمدة حسب الفئة والتطبيق، أو قدّم إضافتك للمراجعة. الشراء يفتح لاحقًا، بعد حسم مزود الدفع."))}
<section class="sec" style="padding-bottom:0"><div class="wrap"><h2>{t("Categories", "الفئات")}</h2>{cards(p, items)}</div></section>
{exchange_shell(p)}
</main>
''' + foot(p, ['exchange.js'])
    write(p, body)

def exchange_category(L, c):
    p = Page(L, f'exchange/category/{c[0]}/'); t = p.t
    name = t(c[1], c[2])
    body = head(p, f'{name} — EffectDraft Exchange', t(c[3], c[4]), f'The {c[1]} category in the EffectDraft Exchange.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Exchange", "المتجر"), name, t(c[3], c[4]) + ' ' + t("Buying opens later.", "الشراء يفتح لاحقًا."))}
{exchange_shell(p, c[0])}
</main>
''' + foot(p, ['exchange.js'])
    write(p, body)

def exchange_listing(L):
    p = Page(L, 'exchange/listing/'); t = p.t
    body = head(p, t('Add-on — EffectDraft Exchange', 'إضافة — متجر EffectDraft'), t('One add-on in the EffectDraft Exchange. Buying opens later.', 'إضافة واحدة في متجر EffectDraft. الشراء يفتح لاحقًا.'), 'An add-on page in the EffectDraft Exchange.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, follow">', 1) + nav(p, '') + f'''<main id="main">
{phero(p, t("Exchange", "المتجر"), t("Add-on", "إضافة"), t("This page shows one approved add-on. Buying opens later, after the payment provider is settled, so there is no price and no checkout yet.", "تعرض هذه الصفحة إضافة معتمدة واحدة. الشراء يفتح لاحقًا، بعد حسم مزود الدفع، فلا سعر ولا دفع بعد."))}
<section class="sec" style="padding-top:24px"><div class="wrap">
<div data-exchange-listing><p class="lead">{t("Loading the add-on…", "جارٍ تحميل الإضافة…")}</p></div>
<p style="margin-top:32px"><a href="{p.sub('exchange')}">{t("All add-ons", "كل الإضافات")}</a></p>
</div></section>
</main>
''' + foot(p, ['exchange.js'])
    write(p, body)

def exchange_submit(L):
    p = Page(L, 'exchange/submit/'); t = p.t
    cat_opts = ''.join(f'<option value="{c[0]}">{E(t(c[1], c[2]))}</option>' for c in EXCHANGE_CATS)
    app_opts = ''.join(f'<option value="{a["k"]}">{E(a["n"])}</option>' for a in APPS)
    body = head(p, t('Submit an add-on — EffectDraft Exchange', 'قدّم إضافة — متجر EffectDraft'), t('Submit an add-on to the EffectDraft Exchange for review. No file upload and no price yet; buying opens later.', 'قدّم إضافة إلى متجر EffectDraft للمراجعة. لا رفع ملفات ولا سعر بعد؛ والشراء يفتح لاحقًا.'), 'Submit an add-on to the EffectDraft Exchange.') + nav(p, '') + f'''<main id="main">
{phero(p, t("Exchange", "المتجر"), t("Submit an add-on", "قدّم إضافة"), t("This page submits your add-on for review: name, category, app and description only. There is no file upload and no price at this stage, and buying opens later after the payment provider is settled.", "تقدّم هذه الصفحة إضافتك للمراجعة: الاسم والفئة والتطبيق والوصف فقط. لا رفع ملفات ولا سعر في هذه المرحلة، والشراء يفتح لاحقًا بعد حسم مزود الدفع."))}
<section class="sec" style="padding-top:24px"><div class="wrap">
<article class="ac-card" data-exchange-submit-card>
<h2>{t("Your add-on", "إضافتك")}</h2>
<p class="ac-note">{t("Sign in with your EffectDraft account. Submissions are reviewed before they appear in the store.", "سجّل الدخول بحساب EffectDraft. تُراجع التقديمات قبل ظهورها في المتجر.")}</p>
<form class="ac-form" data-exchange-submit-form hidden>
<div class="field"><label for="subName">{t("Name", "الاسم")}</label><div class="inp"><input id="subName" name="name" maxlength="80" required></div></div>
<div class="field"><label for="subTagline">{t("One-line summary", "ملخص في سطر")}</label><div class="inp"><input id="subTagline" name="tagline" maxlength="160"></div></div>
<div class="field"><label for="subCategory">{t("Category", "الفئة")}</label><div class="inp"><select id="subCategory" name="category">{cat_opts}</select></div></div>
<div class="field"><label for="subApp">{t("App", "التطبيق")}</label><div class="inp"><select id="subApp" name="app"><option value="all">{t("All apps", "كل التطبيقات")}</option>{app_opts}</select></div></div>
<div class="field"><label for="subVersion">{t("Version", "الإصدار")}</label><div class="inp"><input id="subVersion" name="version" maxlength="40" placeholder="1.0.0" dir="ltr"></div></div>
<div class="field"><label for="subWebsite">{t("Website (https, optional)", "الموقع (https، اختياري)")}</label><div class="inp"><input id="subWebsite" name="website" maxlength="200" placeholder="https://…" dir="ltr"></div></div>
<div class="field"><label for="subDesc">{t("Description", "الوصف")}</label><div class="inp"><textarea id="subDesc" name="description" rows="7" maxlength="4000" required placeholder="{E(t("What does it do, and which app versions does it support?", "ماذا تفعل، وأي إصدارات من التطبيق تدعم؟"))}"></textarea></div></div>
<button class="btn" type="submit">{t("Submit for review", "قدّم للمراجعة")}</button>
<p class="msg" role="status"></p></form>
<p data-exchange-signin><a class="btn" href="https://account.effectdraft.com/{p.root}signin/?next=exchange">{t("Sign in to submit", "سجّل الدخول لتقدّم")}</a></p>
</article>
</div></section>
</main>
''' + foot(p, ['exchange.js'])
    write(p, body)


def notfound():
    p = Page('en', ''); p.up = '/'
    body = head(p, 'Page not found — EffectDraft', 'This page does not exist.', 'The EffectDraft not found page, in English and Arabic, with links home.') + nav(p, '') + '''<main id="main">
<section class="phero" style="min-height:80vh;display:flex;align-items:center"><div class="wrap"><p class="kicker">404</p><h1>This page does not exist.</h1><p class="lead" lang="ar" dir="rtl" style="text-align:start">هذه الصفحة غير موجودة.</p><div class="row" style="margin-top:30px"><a class="btn" href="/index.html">Home</a><a class="btn ghost" href="/ar/index.html" lang="ar">الرئيسية</a></div></div></section>
</main>
''' + foot(p, [])
    open(os.path.join(OUT, '404.html'), 'w').write(body)

if __name__ == '__main__':
    import draftui_css; draftui_css.main()  # DraftUI tokens -> assets/css/draftui.css, before assets are copied
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copytree(os.path.join(SRC, 'assets'), os.path.join(OUT, 'assets'))
    for L in ('en', 'ar'):
        home(L); apps_index(L); suite(L); draft_ai(L); plans(L); engine(L); overview(L); fonts(L)
        for k in APP: app_page(L, k)
        for k in ('signin', 'signup', 'forgot', 'verify', 'reset'): auth_page(L, k)
        legal(L, 'privacy'); legal(L, 'terms'); legal(L, 'refund'); account_page(L); downloads_page(L); suite_web(L); suite_home(L); quickdraft_web(L); checkout_page(L)
        help_home(L); blog_home(L); developer(L); learn_home(L); status_page(L); community_page(L)
        community_thread(L)
        exchange_page(L); exchange_listing(L); exchange_submit(L)
        for c in EXCHANGE_CATS: exchange_category(L, c)
        for k in ['general'] + list(AK): community_app(L, k)
        for k in AK: help_app(L, k)
        for a in HELP_ARTICLES: help_article(L, a)
        for x in BLOG_POSTS: blog_post(L, x)
        for x in LESSONS: learn_lesson(L, x)
        for x in DEV_PAGES: developer_page(L, x)
        for k in ('about','contact','security'): simple_page(L, k)
    notfound()
    # robots.txt and sitemap.xml: every public page in both languages; the account pages stay out of search
    pages = sorted({os.path.relpath(r, OUT).replace(os.sep, '/') for r, _, f in os.walk(OUT) if 'index.html' in f})
    pub = [x for x in pages if not x.startswith(('ar', 'account', 'assets') + tuple(SUBS)) and '/account' not in x]
    loc = lambda x: 'https://fonts.effectdraft.com/' if x == 'fonts' else 'https://effectdraft.com/' + ('' if x == '.' else x + '/')
    aloc = lambda x: 'https://fonts.effectdraft.com/ar/' if x == 'fonts' else loc('ar' if x == '.' else 'ar/' + x)
    import datetime; today = datetime.date.today().isoformat()
    urls = ''.join(f'<url><loc>{loc(x)}</loc><lastmod>{today}</lastmod><xhtml:link rel="alternate" hreflang="en" href="{loc(x)}"/><xhtml:link rel="alternate" hreflang="ar" href="{aloc(x)}"/><xhtml:link rel="alternate" hreflang="x-default" href="{loc(x)}"/></url>'
                   + f'<url><loc>{aloc(x)}</loc><lastmod>{today}</lastmod><xhtml:link rel="alternate" hreflang="en" href="{loc(x)}"/><xhtml:link rel="alternate" hreflang="ar" href="{aloc(x)}"/></url>' for x in pub)
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' + urls + '</urlset>\n')
    open(os.path.join(OUT, '2ab7d6cb39b5110fcb22122fd1796bac.txt'), 'w').write('2ab7d6cb39b5110fcb22122fd1796bac')
    open(os.path.join(OUT, 'manifest.webmanifest'), 'w').write(json.dumps({'name':'EffectDraft','short_name':'EffectDraft','start_url':'/','display':'standalone','background_color':'#09090b','theme_color':'#09090b','icons':[{'src':'/assets/brand/og-image.png','sizes':'1200x630','type':'image/png'}]}))
    # AI search bots may fetch and cite pages; AI training crawlers may not take the content
    ai_allow = ''.join(f'User-agent: {b}\nAllow: /\nDisallow: /account/\nDisallow: /ar/account/\nDisallow: /checkout/\nDisallow: /ar/checkout/\nDisallow: /api/\n\n' for b in ('OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot'))
    ai_block = ''.join(f'User-agent: {b}\nDisallow: /\n\n' for b in ('GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot', 'Applebot-Extended'))
    open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nDisallow: /account/\nDisallow: /ar/account/\nDisallow: /checkout/\nDisallow: /ar/checkout/\nDisallow: /api/\n\n' + ai_allow + ai_block + 'Sitemap: https://effectdraft.com/sitemap.xml\n')
    # llms.txt: short guide for AI search engines, generated from the real app list
    app_lines = '\n'.join(f"- [{a['n']}](https://effectdraft.com/apps/{k}/): {APP[k]['d'][0]}" for k, a in ((k, next((x for x in APPS if x.get('k') == k), {'n': k})) for k in APP))
    open(os.path.join(OUT, 'llms.txt'), 'w', encoding='utf-8').write(
        '# EffectDraft\n\n'
        '> EffectDraft is a creative software suite by Ahmed Qassim: 19 desktop apps for video editing, motion graphics, photo, audio, design, documents and 3D, in English and Arabic, for macOS and Windows. Every effect starts as a draft. The programs are under construction; the site is live at https://effectdraft.com/ (Arabic: https://effectdraft.com/ar/).\n\n'
        '## Main pages\n\n'
        '- [Home](https://effectdraft.com/): what EffectDraft is\n'
        '- [Apps](https://effectdraft.com/apps/): all 19 programs\n'
        '- [Suite](https://effectdraft.com/suite/): the full suite together\n'
        '- [Draft AI](https://effectdraft.com/draft-ai/): the in-app assistant\n'
        '- [Plans](https://effectdraft.com/plans/): Standard and Pro pricing\n'
        '- [Fonts](https://fonts.effectdraft.com/): free Arabic and Latin fonts\n\n'
        '## Apps\n\n' + app_lines + '\n\n'
        '## Notes\n\n'
        '- Please cite EffectDraft by name with a link to the page you used.\n'
        '- Support: support@effectdraft.com\n')
    import xml.etree.ElementTree as ET
    for name, host in SUBS.items():
        if name in ('fonts','checkout'): continue
        sub_pages = sorted(x[len(name)+1:] for x in pages if x.startswith(name + '/') or x == name)
        su = ''.join(f'<url><loc>https://{host}/{r}{"" if x in (".", "") else x+"/"}</loc><lastmod>{today}</lastmod></url>' for r in ('','ar/') for x in sub_pages)
        d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
        open(os.path.join(d, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + su + '</urlset>\n')
        open(os.path.join(d, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: https://{host}/sitemap.xml\n')
    # help search index (both languages)
    idx = [{'app':a[0],'slug':a[1],'title_en':a[4],'title_ar':a[5],'cat_en':a[2],'cat_ar':a[3],
            'text_en':' '.join(a[6]),'text_ar':' '.join(a[7]),
            'url_en':f'https://help.effectdraft.com/{a[0]}/{a[1]}/','url_ar':f'https://help.effectdraft.com/ar/{a[0]}/{a[1]}/'} for a in HELP_ARTICLES]
    open(os.path.join(OUT, 'help', 'help-index.json'), 'w').write(json.dumps(idx, ensure_ascii=False))
    # blog RSS (en + ar)
    for lang, root in (('en',''),('ar','ar/')):
        items = ''.join(f'<item><title>{E(x[2] if lang=="en" else x[3])}</title><link>https://blog.effectdraft.com/{root}{x[0][:4]}/{x[1]}/</link><guid>https://blog.effectdraft.com/{root}{x[0][:4]}/{x[1]}/</guid><pubDate>{x[0]}T00:00:00Z</pubDate><description>{E((x[4] if lang=="en" else x[5])[0])}</description></item>' for x in BLOG_POSTS)
        feed = f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>EffectDraft Blog</title><link>https://blog.effectdraft.com/{root}</link><description>EffectDraft news and development notes</description><language>{lang}</language>{items}</channel></rss>\n'
        dd = os.path.join(OUT, 'blog', root) if root else os.path.join(OUT, 'blog')
        os.makedirs(dd, exist_ok=True); open(os.path.join(dd, 'feed.xml'), 'w').write(feed)
    print('built', sum(len(f) for _, _, f in os.walk(OUT)), 'files into', os.path.abspath(OUT))
