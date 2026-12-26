import re
#!/usr/bin/env python3
"""effectdraft.com, v3: the original design, in English (site root) and Arabic (/ar/), with a page for every product.
   python3 build.py  ->  ../out (readable)      python3 protect.py  ->  ../dist (protected) + ../server"""
import glob, json, os, shutil, subprocess, html, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sys
from story import story_page
from content import APP, CAT, W
from help_content import HELP_ARTICLES
from blog_content import BLOG_POSTS
from learn_content import LESSONS
from developer_content import DEV_PAGES
import foto_page
from openings import opening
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
    def home(s, path=''):
        """Your EffectDraft (effectdraft.com/home/): Home, Apps, Files and Benefits. The account is a place of its own."""
        return f'https://effectdraft.com/{s.root}home/{path}'
    WEB_APPS = {'pdfdraft': 'pdf', 'draftai': 'ai', 'quickdraft': 'quick', 'fotodraft': 'foto', 'assetdraft': ''}
    def web_app(s, k, path=''):
        if k == 'assetdraft': return f'https://effectdraft.com/{s.root}assetdraft/{path}'  # no address of its own yet
        return f'https://{s.WEB_APPS[k]}.effectdraft.com/{s.root}{path}'
    def fonts(s, hash=''): return 'https://fonts.effectdraft.com/' + s.root + (f'#{hash}' if hash else '')
    def asset(s, p): return f'{s.up}assets/{p}'
    def other(s):
        app = {'account/pdfdraft/': ('pdf', ''), 'account/ai/': ('ai', ''), 'quickdraft/': ('quick', ''), 'quickdraft/editor/': ('quick', 'editor'), 'fotodraft/': ('foto', '')}.get(s.path)
        if app: return f'https://{app[0]}.effectdraft.com/{"ar/" if s.L == "en" else ""}{app[1]}'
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
    og_img = 'https://effectdraft.com/assets/brand/og-image-2.jpg'
    graph = [
        {"@type": "Organization", "@id": "https://effectdraft.com/#organization", "name": "EffectDraft", "url": "https://effectdraft.com/", "logo": "https://effectdraft.com/assets/brand/email-logo.png", "email": "support@effectdraft.com", "slogan": "Every effect starts as a draft.", "sameAs": [u for _, _, u in SOCIAL]},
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
<link rel="apple-touch-icon" href="{p.asset("brand/email-logo.png")}">
<script type="application/ld+json">{ld}</script>
<link rel="preload" href="{p.asset("fonts/thmanyah/thmanyahsans-Regular.woff2")}" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="{p.asset("fonts/thmanyah/thmanyahsans-Bold.woff2")}" as="font" type="font/woff2" crossorigin>
<script src="{p.asset("js/theme.js")}"></script>
<link rel="stylesheet" href="{p.asset("css/type.css")}">
<link rel="stylesheet" href="{p.asset("css/site.css")}">
{"".join(f'<link rel="stylesheet" href="{p.asset(c)}">' for c in css)}
<link rel="stylesheet" href="{p.asset("css/ui-kit.css")}">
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

# the site's own signs, drawn like the icons beside them
SITE_MARK = f'<svg width="22" height="22" viewBox="0 0 240 240" fill="currentColor" aria-hidden="true"><path d="{SUITE_E}" transform="translate(22 22) scale(.8167)"/></svg>'
CARET = '<svg class="nv-c" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10l5 5 5-5"/></svg>'
FIND = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM15.500 15.500L20 20"/></svg>'

def on_web(p):
    """The apps that open in the browser. The name of one of these always opens the app, wherever it stands on the site;
    the page that talks about it is named 'About …'."""
    t = p.t
    return [('draftai', 'Draft AI', p.web_app('draftai'), t('Ask, write and plan', 'اسأل واكتب وخطّط')), ('quickdraft', 'QuickDraft', p.web_app('quickdraft'), t('Posts and quick designs', 'بوستات وتصميمات سريعة')),
            ('fotodraft', 'FotoDraft', p.web_app('fotodraft'), t('Photos with layers', 'تعديل صور بالطبقات')), ('pdfdraft', 'PDFDraft', p.web_app('pdfdraft'), t('Merge, sign and convert', 'ادمج ووقّع وحوّل')),
            ('draftfonts', t('Draft Fonts', 'الخطوط'), p.fonts(), t('Free Arabic and Latin fonts', 'خطوط عربي ولاتيني مجانية')), ('assetdraft', 'AssetDraft', p.web_app('assetdraft'), t('Patterns, backgrounds and sounds', 'باترن وخلفيات وأصوات'))]

def nav(p, cur):
    """The website's header. Two menus (Apps, Help) and four links; each name leads to one place, on every page:
    docs/site-map.md has the list."""
    t = p.t
    links = [('apps', t('Apps', 'التطبيقات'), ''), ('ai', 'Draft AI', p.web_app('draftai')), ('fonts', p.w('fonts'), p.fonts()), ('plans', p.w('plans'), p.href('plans/')),
             ('suite', t('Download', 'التنزيل'), p.href('suite/')), ('help', t('Help', 'المساعدة'), '')]
    # on phones the menu is three groups: the web apps with their icons, then the site, then the account
    head_ = lambda s_: f'<li class="m-only m-h" aria-hidden="true">{s_}</li>'
    tiles = ''.join(f'<a class="m-app" href="{h}">{suite_app_icon(k, 44)}<span>{n}</span></a>' for k, n, h in
                    [(k, n, h) for k, n, h, _ in on_web(p)] + [('effectdraft-suite', 'EffectDraft Suite', p.home())])
    find_m = f'<li class="m-only m-find"><button type="button" data-find>{FIND}<span>{t("Search the site", "دوّر في الموقع")}</span></button></li>'
    m = lambda n, h: f'<li class="m-only"><a href="{h}">{roll(n)}</a></li>'
    mtop = find_m + head_(t('On the web', 'على الويب')) + f'<li class="m-only m-apps">{tiles}</li>' + head_('EffectDraft')
    mend = (m(t('All 19 apps', 'كل التطبيقات الـ 19'), p.href('apps/')) + m(p.w('plans'), p.href('plans/')) + m(t('Download', 'التنزيل'), p.href('suite/'))
            + m(t('Learn', 'تعلّم'), p.href('learn/')) + m(t('Help', 'المساعدة'), p.sub('help')) + m(t('Contact us', 'كلّمنا'), p.href('contact/')) + head_(t('Your account', 'حسابك')))
    li = ''.join(f'<li class="d-only"><button type="button" class="nv-b{" on" if cur == k else ""}" data-nv="{k}" aria-expanded="false" aria-controls="nv-{k}">{roll(n)}{CARET}</button></li>' if not h
                 else f'<li class="d-only"><a href="{h}"{" aria-current=page" if cur == k else ""}>{roll(n)}</a></li>' for k, n, h in links)
    row = lambda pic, n, d, h: f'<a class="nv-i" href="{h}">{pic}<span><b>{n}</b><small>{d}</small></span></a>'
    ic = lambda g: f'<i class="nv-ic">{suite_icon(g, 20)}</i>'
    desk = [('filmdraft-pro', t('Video editing', 'مونتاج الفيديو')), ('motiondraft-pro', t('Motion graphics and effects', 'موشن جرافيك ومؤثرات')), ('audiodraft', t('Record, mix and repair', 'تسجيل ومكساج وإصلاح')),
            ('vectordraft', t('Logos and drawings', 'شعارات ورسومات')), ('layoutdraft', t('Books and magazines', 'كتب ومجلات'))]
    apps_pop = f"""<div class="nv-p nv-apps" id="nv-apps" hidden><div class="nv-g"><section><h3>{t("Open now, in your browser", "افتح دلوقتي في المتصفح")}</h3>{"".join(row(suite_app_icon(k, 40), n, d, h) for k, n, h, d in on_web(p))}</section>
<section><h3>{t("For your computer", "للكمبيوتر")}</h3>{"".join(row(suite_app_icon(k, 40), AK[k]["n"], d, p.href(f"apps/{k}/")) for k, d in desk)}</section></div>
<div class="nv-f"><a href="{p.href("apps/")}">{ic("apps")}{t("All 19 apps", "كل التطبيقات الـ 19")}</a><a href="{p.home()}">{suite_app_icon("effectdraft-suite", 28)}{t("Open EffectDraft Suite", "افتح EffectDraft Suite")}</a></div></div>"""
    help_pop = f"""<div class="nv-p nv-help" id="nv-help" hidden>{"".join(row(ic(g), n, d, h) for g, n, d, h in (
        ("help", t("Help centre", "مركز المساعدة"), t("Answers for every app", "إجابات لكل برنامج"), p.sub("help")), ("book", t("Learn", "تعلّم"), t("Short lessons, step by step", "دروس قصيرة خطوة بخطوة"), p.href("learn/")),
        ("people", t("Community", "المجتمع"), t("Ask, and answer others", "اسأل، وجاوب غيرك"), p.sub("community")), ("send", t("Contact us", "كلّمنا"), t("Write to the team", "ابعت للفريق"), p.href("contact/")),
        ("note", t("Blog", "المدونة"), t("What is new, and how it is made", "الجديد وإزاي بيتعمل"), p.sub("blog")), ("cloud", t("Status", "الحالة"), t("Is everything working?", "كله شغال؟"), p.sub("status"))))}</div>"""
    return f'''<header class="nav" id="nav">
<div class="wrap">
<a class="logo split" href="https://effectdraft.com/{p.root}" aria-label="{p.t("EffectDraft home", "الصفحة الرئيسية لـ EffectDraft")}"><span class="lg-a"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="150" height="20"></span><span class="lg-b" aria-hidden="true"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="" width="150" height="20"></span></a>
<ul id="menu"><li class="pill" aria-hidden="true"></li>{mtop}{li}{mend}<li class="m-only"><a href="{p.account('signin/')}">{roll(p.t("Sign in", "تسجيل الدخول"))}</a></li><li class="m-only m-cta"><a class="btn wlb" data-start-cta data-home="{p.home()}" data-label-in="{E(p.t("Open Suite", "افتح Suite"))}" href="{p.account("signup/")}">{roll(p.t("Start free", "ابدأ مجانًا"))}</a></li></ul>
<button type="button" class="nv-find" data-find aria-label="{t("Search the site", "دوّر في الموقع")}" title="{t("Search the site", "دوّر في الموقع")} (Ctrl K)">{FIND}</button>
{lang_link(p)}
{theme_btn(p)}
<a class="signin" href="{p.account('signin/')}">{roll(p.t("Sign in", "تسجيل الدخول"))}</a>
<a class="btn wlb" data-start-cta data-home="{p.home()}" data-label-in="{E(p.t("Open Suite", "افتح Suite"))}" href="{p.account("signup/")}">{roll(p.t("Start free", "ابدأ مجانًا"))}</a>
<button class="menu-btn" id="menuBtn" aria-label="{p.w("menu")}" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button>
</div>
{apps_pop}{help_pop}
<span class="nav-progress" aria-hidden="true"></span>
</header>
'''

# Our accounts elsewhere, in the order they are shown: (key, name, address). Only accounts that exist and are ours; the footer
# and the Organization data for search engines read this one list. The signs are the platforms' own (Simple Icons, CC0).
SOCIAL = [("youtube", "YouTube", "https://www.youtube.com/@effectdraft"), ("instagram", "Instagram", "https://www.instagram.com/effectdraft/"), ("tiktok", "TikTok", "https://www.tiktok.com/@effect.draft"),
          ("x", "X", "https://x.com/effectdraft"), ("threads", "Threads", "https://www.threads.com/@effectdraft"), ("facebook", "Facebook", "https://www.facebook.com/EffectDraft/"), ("linkedin", "LinkedIn", "https://www.linkedin.com/in/effectdraft/")]
SIGNS = {
    "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z",
    "instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077",
    "threads": "M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z",
    "x": "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z",
    "tiktok": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z",
    "youtube": "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
    "linkedin": "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
    "reddit": "M12 0C5.373 0 0 5.373 0 12c0 3.314 1.343 6.314 3.515 8.485l-2.286 2.286C.775 23.225 1.097 24 1.738 24H12c6.627 0 12-5.373 12-12S18.627 0 12 0Zm4.388 3.199c1.104 0 1.999.895 1.999 1.999 0 1.105-.895 2-1.999 2-.946 0-1.739-.657-1.947-1.539v.002c-1.147.162-2.032 1.15-2.032 2.341v.007c1.776.067 3.4.567 4.686 1.363.473-.363 1.064-.58 1.707-.58 1.547 0 2.802 1.254 2.802 2.802 0 1.117-.655 2.081-1.601 2.531-.088 3.256-3.637 5.876-7.997 5.876-4.361 0-7.905-2.617-7.998-5.87-.954-.447-1.614-1.415-1.614-2.538 0-1.548 1.255-2.802 2.803-2.802.645 0 1.239.218 1.712.585 1.275-.79 2.881-1.291 4.64-1.365v-.01c0-1.663 1.263-3.034 2.88-3.207.188-.911.993-1.595 1.959-1.595Zm-8.085 8.376c-.784 0-1.459.78-1.506 1.797-.047 1.016.64 1.429 1.426 1.429.786 0 1.371-.369 1.418-1.385.047-1.017-.553-1.841-1.338-1.841Zm7.406 0c-.786 0-1.385.824-1.338 1.841.047 1.017.634 1.385 1.418 1.385.785 0 1.473-.413 1.426-1.429-.046-1.017-.721-1.797-1.506-1.797Zm-3.703 4.013c-.974 0-1.907.048-2.77.135-.147.015-.241.168-.183.305.483 1.154 1.622 1.964 2.953 1.964 1.33 0 2.47-.81 2.953-1.964.057-.137-.037-.29-.184-.305-.863-.087-1.795-.135-2.769-.135Z",
}
def social(p):
    return f'''<ul class="soc" aria-label="{p.t("EffectDraft on social media", "EffectDraft على السوشيال ميديا")}">{"".join(f'<li><a href="{u}" target="_blank" rel="me noopener" title="{n}" aria-label="{p.t(f"EffectDraft on {n}", f"EffectDraft على {n}")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{SIGNS[k]}"/></svg></a></li>' for k, n, u in SOCIAL)}</ul>'''

def foot(p, scripts):
    col = lambda title, items: f'<div><h4>{title}</h4><ul>{"".join(f"<li><a href={chr(34)}{h}{chr(34)}>{E(n)}</a></li>" for n, h in items)}</ul></div>'
    return f'''<footer class="foot">
<div class="wrap">
<div class="cols">
<div><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="150" height="20" style="height:20px;width:auto"><p style="margin-top:16px;max-width:300px">{p.w("studio")} {p.w("tagline")}</p>{social(p)}</div>
{col(p.t("For your computer", "للكمبيوتر"), [("FilmDraft Pro", p.href("apps/filmdraft-pro/")), ("MotionDraft Pro", p.href("apps/motiondraft-pro/")), ("AudioDraft", p.href("apps/audiodraft/")), ("VectorDraft", p.href("apps/vectordraft/")), (p.t("All 19 apps", "كل التطبيقات الـ 19"), p.href("apps/"))])}
{col(p.t("On the web", "على الويب"), [("EffectDraft Suite", p.home())] + [(n, h) for k, n, h, d in on_web(p)])}
{col(p.t("Get started", "ابدأ"), [(p.t("Download", "التنزيل"), p.href("suite/")), (p.w("plans"), p.href("plans/")), (p.t("About Draft AI", "عن Draft AI"), p.href("draft-ai/")), (p.t("Your account", "حسابك"), p.account())])}
{col(p.t("Resources", "الموارد"), [(p.t("Help", "المساعدة"), p.sub("help")), (p.t("Learn", "تعلّم"), p.href("learn/")), (p.t("Blog", "المدونة"), p.sub("blog")), (p.t("Developers", "المطوّرون"), p.sub("developer")), (p.t("Status", "الحالة"), p.sub("status")), (p.t("Community", "المجتمع"), p.sub("community")), (p.t("Exchange", "المتجر"), p.sub("exchange"))])}
{col(p.w("company"), [(p.w("engine"), p.href("engine/")), (p.w("overview"), p.href("overview/")), (p.t("About", "عن EffectDraft"), p.href("about/")), (p.t("Our story and name", "قصتنا واسمنا"), p.href("story/")), (p.t("Contact", "تواصل"), p.href("contact/")), (p.t("Security", "الأمان"), p.href("security/")), (p.t("العربية", "English"), p.other())])}
</div>
<div class="base"><span>{p.w("rights")}</span><span class="base-links"><a href="{p.href("privacy/")}">{p.t("Privacy", "الخصوصية")}</a><a href="{p.href("terms/")}">{p.t("Terms", "الشروط")}</a><a href="{p.href("refund/")}">{p.t("Refund Policy", "سياسة الاسترداد")}</a><a href="mailto:support@effectdraft.com" dir="ltr">support@effectdraft.com</a></span></div>
</div>
</footer>
<script src="{p.asset("js/apps.js")}"></script>
<script src="{p.asset("js/common.js")}"></script>
<script src="{p.asset("js/ui-kit.js")}"></script>
<script src="{p.asset("js/find.js")}" data-index="{p.asset(f"find-{p.L}.json")}"></script>
{"".join(f'<script src="{p.asset("js/" + s)}"></script>' for s in scripts)}
<script src="{p.asset("js/smooth.js")}"></script>
</body>
</html>
'''

def write(p, body):
    if not p.path: body = body.replace('<body>', '<body class="has-hero">', 1)
    # app screenshots come in three sizes (1440, 2880 and 4320 pixels wide); the browser takes the one the screen needs,
    # (asked for at nearly twice its size on the page: small words in a shrunken screenshot need it) so 4K and 8K screens get the full-resolution picture and phones the light one
    def sizes(m):
        src = m.group(2); base = src[:-4]; w = 720 if base.endswith('suite-splash') else 1440
        return f'{m.group(1)}src="{src}" srcset="{src} {w}w, {base}@2x.jpg {w * 2}w, {base}@3x.jpg {w * 3}w" sizes="(max-width: 900px) 170vw, {"1300px" if w == 720 else "min(2480px, 184vw)"}"'
    body = re.sub(r'(<img[^>]*?\s)src="([^"]*assets/shots/[^"@]+\.jpg)"', sizes, body)
    f = os.path.join(OUT, p.root, p.path, 'index.html'); os.makedirs(os.path.dirname(f), exist_ok=True)
    open(f, 'w').write(body)

# ---------------- shared pieces ----------------
def desc(p, k): return p.t(APP[k]['d'][0], APP[k]['d'][1])
def cat(p, c): return p.t(c, CAT[c])
FIRST_OUT = ('filmdraft-pro', 'effectdraft-suite')  # the owner, 23 Dec 2026: these two come first; every other desktop app is "soon"
def when(p, k):
    """What a card or a page says about an app: open it now, very soon, or soon."""
    return ('now', p.t('On the web', 'على الويب')) if k in p.WEB_APPS else ('first', p.t('Coming very soon', 'قريبًا جدًا')) if k in FIRST_OUT else ('soon', p.t('Coming soon', 'قريبًا'))
def when_tag(p, k, get=False):
    """get: the word itself turns into the app's download button on the day it opens (common.js, /api/download/status)."""
    return '<em class="wh wh-{}"{}>{}</em>'.format(when(p, k)[0], f' data-get="win" data-app="{k}" data-app-name="{E(AK[k]["n"])}"' if get else '', when(p, k)[1])
def app_card(p, a, size, tag):
    label = (f'<i>{E(cat(p, a["cat"]))}</i>' if tag else '') + when_tag(p, a['k'])
    return f'<a class="app" href="{p.href("apps/" + a["k"] + "/")}" data-cat="{E(a["cat"])}" style="--c:{a["c"]}">{tile(a, size)}<div style="display:flex;flex-direction:column;gap:4px"><b>{E(a["n"])}</b><span>{E(desc(p, a["k"]))}</span></div>{label}</a>'
def app_cards(p, apps, size=56, tag=True): return ''.join(app_card(p, a, size, tag) for a in apps)
def filters(p):
    cats = ['All'] + list(dict.fromkeys(a['cat'] for a in APPS))
    return f'<div class="filters reveal" id="filters" role="group" aria-label="{p.t("Filter apps", "تصفية التطبيقات")}">' + ''.join(f'<button type="button" data-cat="{E(c)}" aria-pressed="{str(i == 0).lower()}">{E(p.t("All", "الكل") if c == "All" else cat(p, c))}</button>' for i, c in enumerate(cats)) + '</div>'

def plan_data(p):
    """EffectDraft is free with an account (owner decision, 21 December 2026): one free offer, and what it needs."""
    t = p.t
    return [(t('Free', 'مجاني'), t('$0 · with an EffectDraft account', '0$ · بحساب EffectDraft'), [t('All 19 apps as each one releases, and EffectDraft Suite', 'التطبيقات الـ 19 مع صدور كل واحد منها، وEffectDraft Suite'), t('QuickDraft quick actions, right in your browser', 'إجراءات QuickDraft السريعة، في المتصفح على طول'), t('The full Draft Fonts library', 'مكتبة Draft Fonts كاملة'), t('Draft AI, right in your browser', 'Draft AI، في المتصفح على طول')], True),
            (t('What you need', 'اللي محتاجه'), t('An account', 'حساب'), [t('An email address you confirm once', 'إيميل تأكّده مرة واحدة'), t('Windows 11 for the apps and EffectDraft Suite', 'Windows 11 للتطبيقات وSuite'), t('Sign in once on each computer', 'تسجّل الدخول مرة واحدة على كل جهاز'), t('No card, no trial, nothing to cancel', 'من غير كارت، ولا تجربة، ولا حاجة تلغيها')], False)]
def plan_cards(p):
    chk = I('check', 16); cards = []
    for i, (a, b, xs, m) in enumerate(plan_data(p)):
        actions = (f'<a class="btn sm" style="margin-top:auto" href="{p.account("signup/")}">{roll(p.t("Create a free account", "اعمل حساب مجاني"))}</a>' if i == 0
                   else f'<a class="btn ghost sm" style="margin-top:auto" href="{p.account("signin/")}">{roll(p.t("Sign in", "سجّل الدخول"))}</a>')
        cards.append(f'<article class="plan{" main" if m else ""}" data-guest><h3>{E(a)}</h3><span class="price">{E(b)}</span><ul>{"".join(f"<li>{chk}<span>{E(x)}</span></li>" for x in xs)}</ul>{actions}</article>')
    # somebody who is signed in is never asked to make an account or to sign in: they see what the account already opens
    t = p.t
    for name, note, xs, href, go in (
        (t('Open now', 'مفتوحة دلوقتي'), t('In your browser, with your account', 'في المتصفح، بحسابك'), [t('Draft AI', 'Draft AI'), t('FotoDraft, QuickDraft and PDFDraft', 'FotoDraft وQuickDraft وPDFDraft'), t('The full Draft Fonts library', 'مكتبة Draft Fonts كاملة'), t('Your files, on every computer', 'ملفاتك، على كل جهاز')], p.home(), t('Open Suite', 'افتح Suite')),
        (t('Coming to your account', 'جايين على حسابك'), t('Free, like the rest', 'مجانًا، زي الباقي'), [t('EffectDraft Suite and FilmDraft Pro, very soon', 'EffectDraft Suite وFilmDraft Pro، قريبًا جدًا'), t('The other desktop apps as each one is ready', 'باقي برامج الكمبيوتر، كل واحد لما يجهز'), t('Nothing to buy and nothing to renew', 'مفيش حاجة تشتريها ولا تجددها')], p.home('apps/'), t('Your apps', 'تطبيقاتك'))):
        first = not any('data-member' in c for c in cards)
        cards.append(f'<article class="plan{" main" if first else ""}" data-member><h3>{E(name)}</h3><span class="price">{E(note)}</span><ul>{"".join(f"<li>{chk}<span>{E(x)}</span></li>" for x in xs)}</ul><a class="btn{"" if first else " ghost"} sm" style="margin-top:auto" href="{href}">{roll(go)}</a></article>')
    return ''.join(cards)
def waitlist(p, big=False):
    t = p.t
    return f'''<div class="wl reveal" id="waitlist"><div><h3 style="font-size:clamp(24px,2.6vw,32px)">{p.w("waitlist")}</h3><p class="lead" style="margin-top:10px">{t("Early access to EffectDraft Suite and the flagship apps.", "وصول مبكر إلى EffectDraft Suite والتطبيقات الرئيسية.")}</p></div>
<form data-waitlist novalidate data-ok="{E(t("You are on the list. We will email you before launch.", "أنت في القائمة. سنراسلك قبل الإطلاق."))}" data-already="{E(t("This email is already on the waitlist. We sent the email again.", "الإيميل ده مسجل بالفعل في قائمة الانتظار. بعتنا لك الإيميل تاني."))}" data-bad="{E(t("Please enter a valid email address.", "من فضلك أدخل بريدًا إلكترونيًا صحيحًا."))}" data-soon="{E(t("The waitlist opens soon. Please check back.", "قائمة الانتظار تفتح قريبًا. عد لاحقًا من فضلك."))}" data-err="{E(t("Something went wrong. Please try again.", "حدث خطأ. حاول مرة أخرى."))}"><label class="sr" for="wlEmail">{t("Email address", "البريد الإلكتروني")}</label><input id="wlEmail" type="email" placeholder="email@example.com" autocomplete="email" required dir="ltr"><button class="btn wlb" type="submit">{roll(t("Join", "انضم"))}</button></form>
<p class="msg" role="status"></p></div>'''
def gallery(p, items):
    return (f'<div class="gnav"><button type="button" data-g="-1" aria-label="{p.t("Previous", "السابق")}">{I("prev", 18, "icon flip")}</button><button type="button" data-g="1" aria-label="{p.t("Next", "التالي")}">{I("next", 18, "icon flip")}</button></div>'
            '<div class="gallery" tabindex="0">' + ''.join(f'<figure><div class="shot"><img src="{p.asset("shots/" + s + ".jpg")}" alt="{E(c)}" loading="lazy" width="1440" height="900" draggable="false"></div><figcaption>{E(c)}</figcaption></figure>' for s, c in items) + '</div>'
            + (f'<div class="gdots" role="group" aria-label="{p.t("Pictures", "الصور")}">' + ''.join(f'<button type="button" data-gi="{i}" aria-label="{E(c)}"></button>' for i, (s, c) in enumerate(items)) + '</div>' if len(items) > 1 else ''))

# ---------------- home: the original page, in both languages, with links to the new pages ----------------
def home(L):
    p = Page(L, ''); t = p.t
    FLAG = [('filmdraft-pro', t('Edit stories, not settings.', 'حرّر القصة، لا الإعدادات.'), 'filmdraft', t('FilmDraft Pro · Editing workspace', 'FilmDraft Pro · مساحة المونتاج'), [t('A timeline that feels like Premiere, with ripple, roll, slip and slide', 'خط زمني يشبه Premiere، مع أدوات القص والإزاحة والانزلاق'), t('Captions in Arabic and English from speech', 'ترجمة بالعربية والإنجليزية من الكلام'), t('Colour, audio and effects without leaving the edit', 'الألوان والصوت والمؤثرات دون مغادرة المونتاج')]),
            ('filmdraft-pro', t('Grade with real scopes.', 'لوّن بمقاييس حقيقية.'), 'filmdraft-color', t('FilmDraft Pro · Colour workspace', 'FilmDraft Pro · مساحة الألوان'), [t('Waveform, vectorscope and histogram computed from every frame', 'شكل الموجة والفيكتورسكوب والهيستوجرام من كل إطار'), t('Colour wheels, curves and looks', 'عجلات الألوان والمنحنيات والأنماط'), t('Match one shot to another in a click', 'طابق لقطة بأخرى بنقرة')]),
            ('motiondraft-pro', t('Animate anything.', 'حرّك أي شيء.'), 'motiondraft', t('MotionDraft Pro · Composition', 'MotionDraft Pro · التركيبة'), [t('Layers, keyframes and a graph editor for timing', 'طبقات وإطارات مفتاحية ومحرر منحنيات للتوقيت'), t('Text, shapes and Arabic type animators', 'تحريك النصوص والأشكال والخط العربي'), t('Send compositions straight to FilmDraft Pro', 'أرسل التركيبات مباشرة إلى FilmDraft Pro')]),
            ('fotodraft', t('Edit and composite photos.', 'حرّر الصور وركّبها.'), 'fotodraft', t('FotoDraft · Edit workspace', 'FotoDraft · مساحة التحرير'), [t('Layers, masks, adjustments and smart objects', 'طبقات وأقنعة وطبقات ضبط وكائنات ذكية'), t('Develop raw photos inside the edit', 'حمّض صور Raw داخل التحرير'), t('Opens and saves PSD files', 'بيفتح ملفات PSD ويحفظها')])]
    steps = ''.join(f'''<article class="step" data-i="{i}" data-c="{AK[k]["c"]}" style="--c:{AK[k]["c"]}">
<span class="name">{tile(AK[k], 36)}{AK[k]["n"]}</span><h3>{E(h)}</h3><ul>{"".join(f"<li>{E(x)}</li>" for x in pts)}</ul>{p.more(t("More about", "المزيد عن") + " " + AK[k]["n"], p.href("apps/" + k + "/"))}
<img class="mshot" src="{p.asset("shots/" + sh + ".jpg")}" alt="{E(c)}" loading="lazy" style="display:none" width="1440" height="900"></article>''' for i, (k, h, sh, c, pts) in enumerate(FLAG))
    shots = ''.join(f'<img src="{p.asset("shots/" + sh + ".jpg")}" alt="{E(c)}" data-cap="{E(c)}" loading="lazy" width="1440" height="900"{" class=on" if i == 0 else ""}>' for i, (k, h, sh, c, pts) in enumerate(FLAG))
    half = (len(APPS) + 1) // 2
    chips = lambda xs: ''.join(f'<a class="chip-app" style="--c:{a["c"]}" href="{p.href("apps/" + a["k"] + "/")}">{tile(a, 40)}{E(a["n"])}</a>' for a in xs) * 4
    prompts = [[t('Write a thirty-second script about a cup of coffee', 'اكتب سكريبت 30 ثانية عن فنجان قهوة'), 'draftai', 'Draft AI'],
               [t('Find every interview shot and add captions in Arabic', 'اعثر على كل لقطات المقابلة وأضف ترجمة عربية'), 'filmdraft', t('FilmDraft Pro · Scene search and captions', 'FilmDraft Pro · البحث في المشاهد والترجمة')],
               [t('Ease the title in and settle it with a soft overshoot', 'أدخل العنوان بنعومة واجعله يستقر بارتداد خفيف'), 'motiondraft-graph', t('MotionDraft Pro · Graph editor', 'MotionDraft Pro · محرر المنحنيات')],
               [t('Match the colour of this shot to the opening scene', 'طابق ألوان هذه اللقطة مع المشهد الافتتاحي'), 'filmdraft-color', t('FilmDraft Pro · Colour match', 'FilmDraft Pro · مطابقة الألوان')]]
    gens = ''.join(f'<img src="{p.asset("shots/" + x[1] + ".jpg")}" alt="{E(x[2])}" loading="lazy">' for x in prompts)
    spec = [['Every effect starts as a draft.', 'Geist', 'Vercel', t('Sans serif', 'بلا تذييل'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Reem Kufi', 'Khaled Hosny', t('Kufi display', 'كوفي للعناوين'), 'rtl'], ['Every effect starts as a draft.', 'Fraunces', 'Undercase Type', t('Serif', 'بتذييل'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Amiri', 'Khaled Hosny', t('Naskh', 'نسخ'), 'rtl'],
            ['EVERY EFFECT STARTS AS A DRAFT', 'Bebas Neue', 'Dharma Type', t('Display', 'للعناوين'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Lalezar', 'Borna Izadpanah', t('Display', 'للعناوين'), 'rtl'], ['Every effect starts as a draft.', 'Instrument Serif', 'Instrument', t('Serif', 'بتذييل'), 'ltr'], ['كل أثرٍ يبدأ بمسودة', 'Cairo', 'Mohamed Gaber', t('Sans serif', 'بلا تذييل'), 'rtl']]
    if L == 'ar': spec = spec[1:] + spec[:1]
    feats = [(t('Apps', 'التطبيقات'), t('Install, update and roll back every app, or let them update on their own.', 'ثبّت كل تطبيق وحدّثه وارجع لإصدار سابق، أو اتركها تتحدّث وحدها.')), (t('Files', 'الملفات'), t('Your recent projects from every app, in one place on your computer.', 'آخر مشاريعك من كل التطبيقات، في مكان واحد على جهازك.')),
             (t('Fonts', 'الخطوط'), t('Add a family or a whole pack and it shows up in every app at once.', 'أضف عائلة أو باقة كاملة فتظهر في كل التطبيقات فورًا.')), (t('Marketplace', 'المتجر'), t('Stock photos, video, music and plugins, licensed in a click. Buying opens later.', 'صور وفيديو وموسيقى وإضافات مرخصة بنقرة. الشراء يفتح لاحقًا.'))]
    body = head(p, t('EffectDraft — Every effect starts as a draft', 'EffectDraft — كل أثرٍ يبدأ بمسودة'), t('EffectDraft makes FilmDraft Pro, MotionDraft Pro, FotoDraft and sixteen more creative apps, on one engine of its own.', 'EffectDraft تصنع FilmDraft Pro وMotionDraft Pro وFotoDraft وستة عشر تطبيقًا إبداعيًا آخر، على محرك واحد من صنعها.'),
                'The website of EffectDraft, a creative technology studio that makes nineteen creative apps bundled in EffectDraft Suite. A dark, cinematic page whose hero is the EffectDraft logo opening onto a wall of app icons, with real app screenshots, Draft AI, Draft Fonts, an app directory and plans, in English and Arabic.') + nav(p, '') + f'''<main id="main">
<section class="hero" id="top" aria-label="EffectDraft">
<div class="hero-pin" id="heroPin">
<div class="hero-photo" id="heroPhoto"><canvas class="wall" id="wall" aria-hidden="true"></canvas></div>
<div class="hero-shade"></div>
<div class="hero-copy">
<h1 class="text-shine">{p.w("tagline")}</h1>
<p>{t("EffectDraft makes FilmDraft Pro, MotionDraft Pro, FotoDraft and sixteen more creative apps, all on one engine of our own.", "EffectDraft تصنع FilmDraft Pro وMotionDraft Pro وFotoDraft وستة عشر تطبيقًا إبداعيًا آخر، كلها على محرك واحد صنعناه بأنفسنا.")}</p>
<div class="row"><a class="btn" href="{p.href("apps/")}">{t("Explore the apps", "اكتشف التطبيقات")}</a><a class="btn ghost" href="{p.fonts()}">{t("Browse Draft Fonts", "تصفح Draft Fonts")}</a></div>
<button class="film-again" id="watchFilm" type="button"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>{t("Watch the film", "شاهد الفيلم")}</button>
</div>
<div class="hero-end"><div class="wrap"><h2>{t("Nineteen apps. One engine.", "تسعة عشر تطبيقًا. محرك واحد.")}</h2><p>{t("Video, motion, photo, design, documents and 3D, all made by EffectDraft.", "فيديو وموشن وصور وتصميم ومستندات وثلاثي الأبعاد، كلها من صنع EffectDraft.")}</p></div></div>
<div class="film" id="film" hidden data-wide="{p.asset("film/showreel-1.mp4")}" data-tall="{p.asset("film/showreel-1-phone.mp4")}" data-big="{p.asset("film/showreel-1-4k.mp4")}">
<video playsinline muted preload="auto" disablepictureinpicture aria-label="{t("EffectDraft film, 15 seconds: the logo is drawn, animated, edited, modelled in 3D and built from the nineteen app icons", "فيلم EffectDraft، 15 ثانية: الشعار يُرسم ويتحرّك ويُمنتج ويتجسّم ثم يتكوّن من أيقونات التطبيقات التسعة عشر")}"></video>
<div class="film-bar"><button type="button" class="film-btn round" data-sound aria-pressed="false" data-on="{t("Turn sound on", "شغّل الصوت")}" data-off="{t("Turn sound off", "أوقف الصوت")}" aria-label="{t("Turn sound on", "شغّل الصوت")}"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z"/><path class="on" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/><path class="off" d="M16 9.500l5 5M21 9.500l-5 5"/></svg></button><button type="button" class="film-btn" data-skip>{t("Skip", "تخطي")}</button></div>
</div>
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
<p class="lead reveal">{t("Install and update all nineteen apps, open your recent projects, add fonts in one click and ask Draft AI to set things up for you.", "ثبّت التطبيقات التسعة عشر وحدّثها، وافتح آخر مشاريعك، وأضف الخطوط بنقرة، واطلب من Draft AI أن يجهّز كل شيء لك.")}</p></div>
{SUITE_MARK("mark reveal", 'data-speed=".14"')}
</div>
<div class="stage" id="stage"><div class="win"><img src="{p.asset("shots/suite.jpg")}" alt="{t("EffectDraft Suite home screen, with installed apps, shortcuts and recent files", "الشاشة الرئيسية في EffectDraft Suite مع التطبيقات المثبتة والاختصارات والملفات الأخيرة")}" loading="lazy" width="1440" height="900"></div></div>
<div class="feat">{"".join(f'<div class="reveal"><b>{E(a)}</b><span>{E(b)}</span></div>' for a, b in feats)}</div>
<div class="splash">
<img class="reveal" src="{p.asset("shots/suite-splash.jpg")}" alt="{t("The EffectDraft Suite opening screen: the sky blue E lit by a band of light", "شاشة بداية EffectDraft Suite: حرف E الأزرق السماوي يمر عليه شريط من الضوء")}" loading="lazy" width="720" height="440">
<div class="reveal"><h3 style="font-size:clamp(26px,3vw,38px)">{t("Windows first. macOS soon.", "Windows الأول، وmacOS قريبًا.")}</h3><p class="lead">{t("EffectDraft Suite runs quietly in the menu bar or the taskbar, keeps your apps and fonts in sync, and tells you when an update is ready.", "يعمل Suite بهدوء من شريط القوائم أو شريط المهام، ويزامن تطبيقاتك وخطوطك، ويخبرك عندما يجهز تحديث.")}</p>
<div class="row" style="margin-top:24px"><span class="btn is-soon" aria-disabled="true" data-get="win"><bdi>EffectDraft Suite</bdi><small>{t("Coming very soon", "قريبًا جدًا")}</small></span><a class="btn ghost" href="{p.href("suite/")}">{t("Learn more", "اعرف المزيد")}</a></div></div>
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
<div class="uses reveal"><span>{t("Answers from the web, with sources", "بيدوّر على الويب ويقولك المصدر")}</span><span>{t("Reads your pictures and PDFs", "بيقرا صورك وملفات PDF")}</span><span>{t("Two models side by side", "نموذجين جنب بعض")}</span><span>{t("Arabic and English", "عربي وإنجليزي")}</span></div>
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
<p class="lead reveal">{t("A native C++ engine with its own DraftUI interface, shared by every app. Timelines, colour, audio and effects run on the GPU, in Arabic and in English.", "محرك أصلي مكتوب بـ C++ بواجهة DraftUI الخاصة بنا، يتشاركه كل تطبيق. الخط الزمني والألوان والصوت والمؤثرات تعمل على كرت الشاشة، بالعربية والإنجليزية.")}</p>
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
<h2 class="reveal" style="margin-top:10px">{t("Every app, free, with one account.", "كل التطبيقات، مجانًا، بحساب واحد.")}</h2>
<p class="lead reveal" data-guest>{t("Every EffectDraft app is free. All you need is an EffectDraft account. Join the waitlist and you will hear first.", "كل تطبيقات EffectDraft مجانية. كل اللي محتاجه حساب EffectDraft. انضم لقائمة الانتظار وهتعرف الأول.")}</p>
<div class="cards">{plan_cards(p)}</div>
<div class="row" style="margin-top:28px">{p.more(t("Compare the plans", "قارن الخطط"), p.href("plans/"))}</div>
{waitlist(p)}
</div>
</section>

<section class="follow sec" id="follow" aria-label="{t("EffectDraft on social media", "EffectDraft على السوشيال ميديا")}">
<div class="wrap">
<h2 class="reveal">{t("Follow the work.", "تابع الشغل.")}</h2>
<p class="lead reveal">{t("New apps, films and releases, on whichever one you already use.", "البرامج والأفلام والإصدارات الجديدة، على المنصة اللي بتستخدمها.")}</p>
<ul class="fl reveal">{"".join(f'<li><a href="{u}" target="_blank" rel="me noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{SIGNS[k]}"/></svg><bdi>{n}</bdi></a></li>' for k, n, u in SOCIAL)}</ul>
<div class="row reveal" style="margin-top:20px">{p.more(t("Edit our posts, logo and banners in QuickDraft", "عدّل منشوراتنا واللوجو والبانرات في QuickDraft"), p.web_app("quickdraft", "editor") + "?template=ed-hello")}</div>
<img class="reveal" src="{p.asset("brand/social-wall.jpg")}" alt="{t("The EffectDraft E standing among 3D shapes: ribbons, chrome, glass and the app icons", "حرف E بتاع EffectDraft وسط أشكال ثلاثية الأبعاد: شرايط وكروم وزجاج وأيقونات التطبيقات")}" loading="lazy" width="2400" height="800">
</div>
</section>
</main>
''' + foot(p, ['home.js', 'film.js', 'fluid.js'])
    write(p, body)

# ---------------- inner pages ----------------
def phero(p, kicker, title, lead, extra='', bg=False):
    return f'<section class="phero"{' data-noise' if bg else ''}><div class="wrap"><p class="kicker">{kicker}</p><h1>{E(title)}</h1><p class="lead">{E(lead)}</p>{extra}</div></section>'

def apps_index(L):
    p = Page(L, 'apps/'); t = p.t
    body = head(p, t('All apps — EffectDraft', 'كل التطبيقات — EffectDraft'), t('All nineteen EffectDraft apps for video, motion, photo, design, documents and 3D.', 'تطبيقات EffectDraft التسعة عشر للفيديو والموشن والصور والتصميم والمستندات والثلاثي الأبعاد.'), 'The EffectDraft app directory: nineteen creative apps with filters by category, each linking to its own page.') + nav(p, 'apps') + f'''<main id="main">
{phero(p, p.w("apps"), t("Nineteen apps, one engine.", "تسعة عشر تطبيقًا، ومحرك واحد."), t("Pick an app to see what it does, how it looks and what it works with. Every one is free with an EffectDraft account.", "اختر تطبيقًا لترى ما يفعله وشكله وما يعمل معه. كلها مجانية بحساب EffectDraft."))}
<section class="all" style="padding:0 0 clamp(80px,12vw,160px);background:none"><div class="wrap">{filters(p)}<div class="apps" id="appGrid">{app_cards(p, APPS)}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def song_player(p):
    """AudioDraft's page: a real player with three short pieces made for it (film/songs.py)."""
    t = p.t; peaks = json.load(open(os.path.join(SRC, 'assets/film/songs.json')))
    sq = lambda inner, bg: f'<svg viewBox="0 0 120 120"><rect width="120" height="120" fill="{bg}"/>{inner}</svg>'
    songs = [('night', t('Night bus', 'أتوبيس بالليل'), t('Electric piano, bass and brushes', 'بيانو كهربا وباص ودرامز'), '#F0A34A',
              sq('<circle cx="84" cy="34" r="16" fill="#F6E3B4"/><path d="M0 78h120v42H0z" fill="#0e1330"/><rect x="12" y="50" width="86" height="42" rx="9" fill="#F0A34A"/><path d="M20 58h16v14H20zM41 58h16v14H41zM62 58h16v14H62zM83 58h9v14h-9z" fill="#FFF3D2"/><circle cx="32" cy="93" r="8" fill="#0b0d1c"/><circle cx="78" cy="93" r="8" fill="#0b0d1c"/>', '#2b3a86')),
             ('khan', t('Noon at the Khan', 'الضهر في الخان'), t('Oud and darbuka in maqam Hijaz', 'عود ودربكة، مقام حجاز'), '#39C9D6',
              sq('<path d="M16 120V62a44 44 0 0 1 88 0v58z" fill="#0f5d66"/><path d="M30 120V66a30 30 0 0 1 60 0v54z" fill="#39C9D6"/><path d="M44 120V72a16 16 0 0 1 32 0v48z" fill="#F7E9C8"/><circle cx="60" cy="16" r="6" fill="#F7E9C8"/>', '#E8A33D')),
             ('dawn', t('First light', 'أول نور'), t('Slow pads and bells', 'طبقات هادية وأجراس'), '#FF8FB0',
              sq('<circle cx="60" cy="74" r="30" fill="#FFD9A0"/><path d="M0 74h120v46H0z" fill="#5b3f9e"/><path d="M30 84h60M38 94h44M46 104h28" stroke="#FFD9A0" stroke-width="4" stroke-linecap="round"/>', '#FF8FB0'))]
    data = {'base': p.asset('film/'), 'songs': [{'name': n, 'by': by, 'c': c, 'art': art, 'file': f'song-{k}.m4a', **peaks[k]} for k, n, by, c, art in songs]}
    return f'''<section class="sec pl-sec"><div class="wrap"><div><p class="kicker reveal">{t("Listen", "اسمع")}</p><h2 class="reveal" style="margin-top:10px">{t("Three pieces, made for this page.", "تلات مقطوعات، معمولين للصفحة دي.")}</h2>
<p class="lead">{t("Written and mixed at EffectDraft. Press play, then open the player to see each one’s real wave.", "متألفين ومتمكسين في EffectDraft. شغّل، وبعدين افتح المشغّل وشوف موجة كل واحدة الحقيقية.")}</p></div>
<div class="pl-box" data-player><script type="application/json">{json.dumps(data, ensure_ascii=False).replace("</", "<\\/")}</script></div></div></section>'''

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
<div class="row" style="margin-top:30px">{f'<a class="btn" href="{p.web_app(k)}">{t("Open", "افتح")} {a["n"]}</a>' if k in p.WEB_APPS else f'<span class="btn is-soon" aria-disabled="true" data-get="win" data-app="{k}" data-app-name="{E(a["n"])}">{when(p, k)[1]}</span>'}<a class="btn ghost" href="{p.href("plans/")}">{p.w("included")}</a></div></div></section>
<section><div class="wrap">{vis}</div></section>{song_player(p) if k == "audiodraft" else ""}
<section class="sec"><div class="wrap"><p class="kicker reveal">{a["n"]}</p><h2 class="reveal" style="margin-top:10px">{p.w("features")}</h2><div class="cards4">{feats}</div></div></section>
<section class="all sec"><div class="wrap"><p class="kicker reveal">{p.w("apps")}</p><h2 class="reveal" style="margin-top:10px">{p.w("works_with")}</h2><div class="apps">{app_cards(p, [AK[r] for r in rel], 48, False)}</div>
<div class="row" style="margin-top:32px">{p.more(p.t("See all 19 apps", "شاهد التطبيقات الـ 19"), p.href("apps/"))}</div></div></section>
</main>
''' + foot(p, ['player.js'] if k == 'audiodraft' else [])
    write(p, body)

def suite(L):
    p = Page(L, 'suite/'); t = p.t
    p.acc = '#74AAFF'  # Suite's own sky blue
    feats = [(t('Apps', 'التطبيقات'), t('Install, update and roll back all nineteen apps, or let them update on their own.', 'ثبّت التطبيقات التسعة عشر وحدّثها وارجع لإصدار سابق، أو اتركها تتحدّث وحدها.')),
             (t('Files', 'الملفات'), t('Your recent projects from every app, in one place on your computer.', 'آخر مشاريعك من كل التطبيقات، في مكان واحد على جهازك.')),
             (t('Fonts', 'الخطوط'), t('Add a family or a whole pack and it shows up in every app at once.', 'أضف عائلة خط أو باقة كاملة فتظهر في كل التطبيقات فورًا.')),
             (t('Marketplace', 'المتجر'), t('Stock photos, video, music and plugins, licensed in a click. Buying opens later.', 'صور وفيديو وموسيقى وإضافات مرخصة بنقرة. الشراء يفتح لاحقًا.')),
             ('Draft AI', t('Ask the assistant to install apps, open a project or find a tutorial.', 'اطلب من المساعد تثبيت التطبيقات أو فتح مشروع أو إيجاد درس.')),
             (t('Shortcuts', 'الاختصارات'), t('Pin the apps and project types you use most to the home screen.', 'ثبّت التطبيقات وأنواع المشاريع اللي بتستخدمها أكتر على الشاشة الرئيسية.')),
             (t('Missing fonts, fixed', 'الخطوط الناقصة'), t('Open a project with fonts you do not have and EffectDraft Suite adds them for you.', 'افتح مشروعًا بخطوط ليست عندك فيضيفها Suite لك.')),
             (t('Quiet in the background', 'هادئ في الخلفية'), t('Lives in the menu bar or the taskbar and tells you when updates are ready.', 'يعمل من شريط القوائم أو شريط المهام ويخبرك عندما تجهز التحديثات.'))]
    gal = [('suite', t('Home', 'الرئيسية')), ('suite-apps', t('Every app', 'كل البرامج')), ('suite-create', t('Create', 'إنشاء')), ('draftai', 'Draft AI'), ('fonts', t('Draft Fonts', 'الخطوط')), ('suite-benefits', t('Benefits', 'المزايا'))]
    req = [(t('System', 'النظام'), t('Windows 11. macOS 14 soon', 'Windows 11. وmacOS 14 قريبًا')), (t('Processor', 'المعالج'), t('Apple silicon, or Intel 8th gen and later', 'Apple silicon، أو Intel الجيل الثامن وأحدث')), (t('Memory', 'الذاكرة'), t('8 GB, 16 GB for the pro apps', '8 جيجابايت، و16 للتطبيقات الاحترافية')), (t('Disk', 'المساحة'), t('2 GB for EffectDraft Suite, plus each app', '2 جيجابايت للـ Suite، بالإضافة لكل تطبيق')), (t('Internet', 'الإنترنت'), t('To sign in, install and sync', 'لتسجيل الدخول والتثبيت والمزامنة'))]
    body = head(p, t('EffectDraft Suite — Download', 'EffectDraft Suite — التنزيل'), t('EffectDraft Suite, coming very soon on Windows and then macOS: it installs every EffectDraft app, adds fonts and opens Draft AI.', 'EffectDraft Suite قريبًا جدًا على Windows وبعده macOS: يثبّت كل تطبيقات EffectDraft، ويضيف الخطوط، ويفتح Draft AI.'), 'The EffectDraft Suite page: download buttons for macOS and Windows, its features, screenshots of the app, its opening screen and system requirements.') + nav(p, 'suite') + f'''<main id="main">
<section class="phero suite"><div class="wrap"><div class="head">
<div><p class="kicker">EffectDraft Suite</p><h1>{t("Every app. One place.", "كل التطبيقات. في مكان واحد.")}</h1><p class="lead">{t("EffectDraft Suite installs and updates every EffectDraft app, adds your fonts to every app, and puts Draft AI one click away.", "Suite يثبّت كل تطبيقات EffectDraft ويحدّثها، ويضيف خطوطك لكل التطبيقات، ويضع Draft AI على بُعد نقرة.")}</p>
<div class="row" id="download" style="margin-top:30px">{soon_downloads(p)}</div>
<p class="dl-note" id="dlNote" data-soon="{E(t("Downloads open at launch. Join the waitlist to hear first.", "التنزيل يفتح مع الإطلاق. انضم لقائمة الانتظار لتعرف أولًا."))}">{t("Included with every EffectDraft plan · opens at launch", "مشمول مع كل خطط EffectDraft · يفتح مع الإطلاق")}</p></div>
{SUITE_MARK("mark", 'data-speed=".14" style="width:clamp(110px,14vw,180px);height:auto"')}
</div></div></section>
<section class="suite"><div class="wrap"><div class="stage" id="stage" style="margin-top:0"><div class="win"><img src="{p.asset("shots/suite.jpg")}" alt="{t("EffectDraft Suite home screen", "الشاشة الرئيسية في EffectDraft Suite")}" width="1440" height="900"></div></div></div></section>
<section class="sec"><div class="wrap"><p class="kicker reveal">{t("Features", "المميزات")}</p><h2 class="reveal" style="margin-top:10px">{t("What EffectDraft Suite does", "ما الذي يفعله Suite")}</h2><div class="cards4">{"".join(f'<div><b>{E(a)}</b><span>{E(b)}</span></div>' for a, b in feats)}</div></div></section>
<section class="sec alt"><div class="wrap"><p class="kicker reveal">{t("Screens", "الشاشات")}</p><h2 class="reveal" style="margin-top:10px;margin-bottom:28px">{t("A look inside", "نظرة من الداخل")}</h2>{gallery(p, gal)}</div></section>
<section class="sec suite"><div class="wrap"><div class="splash" style="margin-top:0"><img src="{p.asset("shots/suite-splash.jpg")}" alt="{t("The EffectDraft Suite opening screen", "شاشة بداية EffectDraft Suite")}" loading="lazy" width="720" height="440">
<div><h2 class="reveal" style="font-size:clamp(28px,3.4vw,44px)">{t("What it needs", "محتاج إيه عشان يشتغل")}</h2><table class="req"><tbody>{"".join(f"<tr><td>{E(a)}</td><td>{E(b)}</td></tr>" for a, b in req)}</tbody></table></div></div></div></section>
<section class="sec plans" style="padding-top:0"><div class="wrap">{waitlist(p)}</div></section>
</main>
''' + foot(p, ['suite.js'])
    write(p, body)

def draft_ai(L):
    p = Page(L, 'draft-ai/'); t = p.t
    uses = [('draftai', 'Draft AI', t('A real conversation', 'محادثة حقيقية'), t('Ask, attach a picture or a PDF, or speak. It answers while you watch, looks things up on the web when it needs to, and two models can answer side by side.', 'اسأل، أو أرفق صورة أو PDF، أو اتكلم. بيرد قدامك، وبيدوّر على الويب لما يحتاج، ونموذجين يقدروا يردوا جنب بعض.')),
            ('filmdraft', 'FilmDraft Pro', t('Scene search and captions', 'البحث في المشاهد والترجمة'), t('Find shots by describing them, and turn speech into Arabic and English captions.', 'اعثر على اللقطات بوصفها، وحوّل الكلام إلى ترجمة عربية وإنجليزية.')),
            ('motiondraft-graph', 'MotionDraft Pro', t('Motion help', 'مساعدة في الحركة'), t('Describe how something should move and get keyframes you can refine in the graph editor.', 'صِف كيف يجب أن يتحرك العنصر واحصل على إطارات مفتاحية تحسّنها في محرر المنحنيات.')),
            ('suite', 'EffectDraft Suite', t('The assistant', 'المساعد'), t('Ask EffectDraft Suite to install the right apps, open a project or find a tutorial.', 'اطلب من Suite تثبيت التطبيقات المناسبة أو فتح مشروع أو إيجاد درس.'))]
    rows = ''.join(f'<section class="sec{" ai" if i % 2 else ""}"><div class="wrap grid2"><div{" style=order:2" if i % 2 else ""}><p class="kicker reveal">{n}</p><h2 class="reveal" style="margin-top:10px">{E(h)}</h2><p class="lead reveal">{E(dsc)}</p></div><div class="shot"><img src="{p.asset("shots/" + s + ".jpg")}" alt="{E(n)} · {E(h)}" loading="lazy" width="1440" height="900"></div></div></section>' for i, (s, n, h, dsc) in enumerate(uses))
    body = head(p, 'Draft AI — EffectDraft', t('Draft AI answers questions, writes scripts and captions, and reads pictures and PDFs, free in your browser.', 'Draft AI يجيب عن أسئلتك ويكتب السكريبت والكابشن ويقرأ الصور وملفات PDF، مجانًا في متصفحك.'), 'The Draft AI page: what the EffectDraft assistant does in FotoDraft, FilmDraft Pro, MotionDraft Pro and EffectDraft Suite, with real screenshots.') + nav(p, '') + f'''<main id="main">
{phero(p, "Draft AI", t("Describe it. Draft AI does the first draft.", "صِفه، وDraft AI يصنع المسودة الأولى."), t("Draft AI lives inside the apps you already use, so the first draft happens where the real work does.", "Draft AI يعيش داخل التطبيقات التي تستخدمها، فالمسودة الأولى تحدث حيث يحدث العمل الحقيقي.")).replace("</div></section>", f'<div class="row" style="margin-top:28px"><a class="btn" href="{p.web_app("draftai")}">{t("Open Draft AI", "افتح Draft AI")}</a></div></div></section>', 1)}
{rows}
<section class="sec"><div class="wrap"><p class="kicker reveal">Draft AI</p><h2 class="reveal" style="margin-top:10px">{t("How it works with you", "كيف يعمل معك")}</h2><div class="cards3"><div><b>{t("Free with your account", "مجاني بحسابك")}</b><span>{t("Open it in your browser and ask. No card and no plan to pick.", "افتحه في متصفحك واسأل. من غير كارت ولا خطة تختارها.")}</span></div><div><b>{t("Arabic and English", "بالعربية والإنجليزية")}</b><span>{t("Prompts and captions work in Arabic as well as English.", "الأوامر والترجمة تعمل بالعربية كما بالإنجليزية.")}</span></div><div><b>{t("You stay in charge", "أنت المتحكم")}</b><span>{t("Every result is a layer or a clip you can change or delete.", "كل نتيجة طبقة أو مقطع يمكنك تعديله أو حذفه.")}</span></div></div>
<div class="row" style="margin-top:40px"><a class="btn" href="{p.web_app("draftai")}">{t("Open Draft AI", "افتح Draft AI")}</a></div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

def promises(p):
    """What EffectDraft promises, answering what people most often complain about in other creative suites:
    surprise fees, credits spent on failed AI answers, tools locked to higher tiers, uploads they did not want, and
    weak Arabic. Owner approved these on 21 December 2026."""
    t = p.t
    items = [('star', t('Nothing to cancel, no fees', 'مفيش حاجة تلغيها، ومفيش رسوم'), t('Your account is free. No card, no annual contract, no early cancellation fee, ever. If paid extras ever come, you stop them in one click from your account.', 'حسابك مجاني. من غير كارت ولا عقد سنوي ولا رسوم إلغاء، خالص. ولو جت إضافات مدفوعة في يوم، توقفها بضغطة واحدة من حسابك.')),
             ('sparkle', t('A failed AI answer never counts', 'رد الـ AI اللي يفشل ما بيتحسبش'), t('If Draft AI cannot answer, or the answer fails, it is not taken from your daily answers.', 'لو Draft AI ما قدرش يرد، أو الرد فشل، ما بيتخصمش من إجاباتك اليومية.')),
             ('laptop', t('Your file stays with you', 'ملفك بيفضل معاك'), t('PDFDraft, FotoDraft and QuickDraft work inside your browser. Nothing is uploaded unless you press Save to Files.', 'PDFDraft وFotoDraft وQuickDraft بيشتغلوا جوه متصفحك. مفيش حاجة بتترفع إلا لو دوست «احفظ في الملفات».')),
             ('apps', t('Every tool for every account', 'كل أداة لكل حساب'), t('No tool is locked behind a higher tier. The web apps give every account the same tools.', 'مفيش أداة مقفولة ورا خطة أعلى. برامج الويب بتدّي كل حساب نفس الأدوات.')),
             ('download', t('Export in every format, no watermark', 'صدّر بكل الصيغ، من غير علامة مائية'), t('PNG, JPG, WebP and PDF, at full size, with nothing stamped on your work.', 'PNG وJPG وWebP وPDF، بالمقاس الكامل، ومن غير أي حاجة مختومة على شغلك.')),
             ('fontF', t('Arabic from the start', 'العربي من الأساس'), t('Every screen in Arabic, Arabic fonts first in Draft Fonts, and Arabic text that comes out right in your PDFs and designs.', 'كل شاشة بالعربي، والخطوط العربي الأول في Draft Fonts، والنص العربي بيطلع مظبوط في ملفات PDF والتصميمات.'))]
    return (f'<section class="sec promises"><div class="wrap"><h2 class="reveal">{t("Our promises", "وعودنا")}</h2>'
            f'<p class="lead reveal" style="max-width:640px">{t("Written down, so you can hold us to them.", "مكتوبة، عشان تحاسبنا عليها.")}</p><div class="pr-grid">'
            + ''.join(f'<div class="pr reveal">{suite_icon(g, 24)}<b>{a}</b><span>{b}</span></div>' for g, a, b in items) + '</div></div></section>')

def plans(L):
    p = Page(L, 'plans/'); t = p.t
    faq = [(t('Is it really free?', 'هل هو مجاني فعلًا؟'), t('Yes. Every app and EffectDraft Suite are free. There is no plan to pick and nothing to pay.', 'أيوه. كل التطبيقات وEffectDraft Suite مجانية. مفيش خطة تختارها ومفيش حاجة تدفعها.')),
           (t('Why do I need an account?', 'ليه محتاج حساب؟'), t('The apps open when you are signed in, so your settings, fonts and computers stay yours. One account works in every app.', 'التطبيقات بتفتح وانت مسجّل الدخول، عشان إعداداتك وخطوطك وأجهزتك تفضل بتاعتك. وحساب واحد بيشتغل في كل التطبيقات.')),
           (t('Do I need a card?', 'محتاج كارت؟'), t('No. We never ask for a card or a payment method.', 'لأ. إحنا عمرنا ما بنطلب كارت ولا وسيلة دفع.')),
           (t('When can I download?', 'إمتى أقدر أنزّل؟'), t('EffectDraft Suite and FilmDraft Pro 2027 come first, together, very soon. Join the waitlist to hear the day they open.', 'EffectDraft Suite وFilmDraft Pro 2027 جايين الأول، مع بعض، قريب جدًا. انضم لقائمة الانتظار عشان تعرف يوم ما يفتحوا.'))]
    body = head(p, t('Free — EffectDraft', 'مجاني — EffectDraft'), t('EffectDraft is free: every app and EffectDraft Suite with an EffectDraft account. No card, no trial, nothing to cancel.', 'EffectDraft مجاني: كل التطبيقات وEffectDraft Suite بحساب EffectDraft. من غير كارت، ولا تجربة، ولا حاجة تلغيها.'), 'The EffectDraft plans page: EffectDraft is free with an account; what you get and what you need.') + nav(p, 'plans') + f'''<main id="main">
{phero(p, p.w("plans"), t("Free. Every app.", "مجاني. كل التطبيقات."), t("Sign in with an EffectDraft account and every app is yours to use. No card, no trial, no plan to pick.", "سجّل الدخول بحساب EffectDraft وكل التطبيقات تبقى بتاعتك. من غير كارت، ولا تجربة، ولا خطة تختارها."))}
<section class="plans" style="padding-bottom:40px"><div class="wrap"><div class="cards" style="margin-top:0">{plan_cards(p)}</div></div></section>
{promises(p)}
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
              (t('The interface', 'الواجهة'), t('Built with DraftUI, our own interface system: the same panels, shortcuts and right-to-left layout in every app.', 'مبنية بـ DraftUI، نظام الواجهة بتاعنا: نفس اللوحات والاختصارات والتخطيط من اليمين لليسار في كل تطبيق.'), ''),
              (t('Shared services', 'الخدمات المشتركة'), t('Sign-in, Draft Fonts, Draft AI and updates, provided once through EffectDraft Suite.', 'تسجيل الدخول وDraft Fonts وDraft AI والتحديثات، تُقدَّم مرة واحدة عبر EffectDraft Suite.'), ''),
              (t('The core engine', 'المحرك الأساسي'), t('Written in C++: media, the GPU pipeline, audio and the project format every app reads.', 'مكتوب بـ C++: الوسائط ومسار المعالجة على كرت الشاشة والصوت وصيغة المشروع التي يقرأها كل تطبيق.'), ' class="core"')]
    why = [(t('Learn once', 'تعلّم مرة واحدة'), t('Panels and shortcuts work the same in every app.', 'اللوحات والاختصارات تعمل بالطريقة نفسها في كل تطبيق.')), (t('Move work between apps', 'انقل العمل بين التطبيقات'), t('A composition, a mix or a photo opens in the next app without exporting.', 'التركيبة أو المزج أو الصورة تُفتح في التطبيق التالي دون تصدير.')), (t('Arabic built in', 'العربية في الأساس'), t('Right-to-left text and layout come from the core, not from each app.', 'النص والتخطيط من اليمين لليسار يأتيان من المحرك، لا من كل تطبيق.'))]
    body = head(p, t('The engine — EffectDraft', 'المحرك — EffectDraft'), t('The EffectDraft engine: a C++ core with its own DraftUI interface, shared by all nineteen apps.', 'محرك EffectDraft: نواة مكتوبة بـ C++ مع واجهة DraftUI الخاصة بنا، يتشاركها التطبيقات التسعة عشر.'), 'The EffectDraft engine page: what the shared engine is, how media flows through it from import to render, its layers from the core to the apps, and why one engine helps.') + nav(p, '') + f'''<main id="main">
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
    body = head(p, t('How it fits together — EffectDraft', 'كيف يترابط كل شيء — EffectDraft'), t('A box diagram of EffectDraft: the account and plan, EffectDraft Suite, the nineteen apps, the shared services and the engine underneath.', 'مخطط يوضح EffectDraft: الحساب والخطة، وEffectDraft Suite، والتطبيقات التسعة عشر، والخدمات المشتركة، والمحرك في الأساس.'), 'An interactive box diagram of the EffectDraft product family: website and plans at the top, the account, EffectDraft Suite, the nineteen apps, shared services such as Draft Fonts and Draft AI, and the engine at the base. Clicking a box highlights what it connects to.') + nav(p, '') + f'''<main id="main">
{phero(p, p.w("overview"), t("How everything fits together.", "كيف يترابط كل شيء."), t("Tap a box to see what it connects to. Each one links to its own page.", "اضغط على أي صندوق لترى ما يتصل به. كل صندوق له صفحته."))}
<section style="padding-bottom:clamp(80px,12vw,160px)"><div class="wrap"><div class="map" id="map" style="margin-top:0"><svg class="wires" id="wires" aria-hidden="true"></svg>
<div class="tier"><h4>{t("On the web", "على الويب")}</h4><div class="boxes">{box("site", "effectdraft.com", t("This website: apps, plans and downloads.", "هذا الموقع: التطبيقات والخطط والتنزيلات."), "plans account")}{box("plans", f'<a href="{p.href("plans/")}">{p.w("plans")}</a>', t("Single app, All Apps, education and teams.", "تطبيق واحد، كل التطبيقات، التعليم والفرق."), "account")}{box("webfonts", f'<a href="{p.fonts("web")}">{p.w("web_projects")}</a>', t("Draft Fonts on your own website.", "Draft Fonts على موقعك."), "fonts")}</div></div>
<div class="tier"><h4>{t("You", "أنت")}</h4><div class="boxes">{box("account", t("Your account", "حسابك"), t("One sign-in for EffectDraft Suite, every app and the web.", "تسجيل دخول واحد للـ Suite وكل التطبيقات والويب."), "suite")}</div></div>
<div class="tier"><h4>{t("On your computer", "على جهازك")}</h4><div class="boxes">{box("suite", f'{sm}<a href="{p.href("suite/")}">EffectDraft Suite</a>', t("Installs and updates apps, and adds fonts to every app.", "يثبّت التطبيقات ويحدّثها، ويضيف الخطوط لكل التطبيقات."), "apps fonts ai market")}</div>
<div class="boxes">{box("apps", f'<a href="{p.href("apps/")}">{t("19 apps", "19 تطبيقًا")}</a>', t("Video, motion, photo, design, documents and 3D.", "فيديو وموشن وصور وتصميم ومستندات وثلاثي الأبعاد."), "engine cloud fonts ai", tiles, " wide")}</div></div>
<div class="tier"><h4>{t("Shared services", "خدمات مشتركة")}</h4><div class="boxes">{box("fonts", f'<a href="{p.fonts()}">Draft Fonts</a>', t("Fonts in every app and on the web.", "خطوط في كل تطبيق وعلى الويب."), "")}{box("ai", f'<a href="{p.href("draft-ai/")}">Draft AI</a>', t("Generate, search and caption.", "توليد وبحث وترجمة."), "")}{box("market", t("Marketplace", "المتجر"), t("Stock and plugins.", "مواد جاهزة وإضافات."), "")}</div></div>
<div class="tier"><h4>{t("Underneath", "في الأساس")}</h4><div class="boxes">{box("engine", f'<a href="{p.href("engine/")}">{t("The EffectDraft engine", "محرك EffectDraft")}</a>', t("C++ core and DraftUI interface shared by every app.", "نواة C++ وواجهة DraftUI يتشاركها كل تطبيق."), "", "", " wide")}</div></div>
</div></div></section>
</main>
''' + foot(p, ['overview.js'])
    write(p, body)

def fonts(L):
    p = Page(L, 'fonts/'); t = p.t
    links = [('browse', t('Browse all', 'تصفح الكل')), ('packs', t('Font packs', 'باقات الخطوط')), ('foundries', t('Foundries', 'المصممون')), ('web', t('Web projects', 'مشاريع الويب')), ('share', t('Share a font', 'شارك خطك')), ('about', t('About', 'عن المكتبة'))]
    body = head(p, t('Draft Fonts — EffectDraft', 'الخطوط — EffectDraft'), t('Draft Fonts: Arabic, Latin and Japanese typefaces for every EffectDraft app and for the web.', 'Draft Fonts: خطوط عربية ولاتينية ويابانية لكل تطبيقات EffectDraft وللويب.'), 'Draft Fonts, the EffectDraft font library: browse typefaces by classification, language, weight and width, try your own text, open a family page, add families or packs, and create web projects with embed code, in English and Arabic.', ['css/fonts.css', 'css/appbar.css'], router=True).replace(f'<link rel="icon" href="{p.asset("brand/favicon.svg")}" type="image/svg+xml">', f'<link rel="icon" href="{p.asset("brand/app-draftfonts.svg")}" type="image/svg+xml">', 1) + f'''<link rel="stylesheet" href="{p.asset("css/openings.css")}">{opening(p, "draftfonts", suite_app_icon("draftfonts", 112))}<script src="{p.asset("js/opening.js")}"></script>{app_bar(p, "draftfonts")}<header class="nav solid" id="nav" data-fixed>
<div class="wrap">
<a href="https://effectdraft.com/{p.root}" class="fx-home" aria-label="{t("EffectDraft website", "موقع EffectDraft")}" title="{t("EffectDraft website", "موقع EffectDraft")}">{suite_app_icon("effectdraft-suite", 28)}</a><a href="{p.fonts()}" class="fx-brand" aria-label="{t("Draft Fonts", "الخطوط")}">{suite_app_icon("draftfonts", 28)}<span>{t("Draft Fonts", "الخطوط")}</span></a>
<ul id="menu"><li class="pill" aria-hidden="true"></li>{"".join(f'<li><a href="#{h}" data-v="{h}">{roll(n)}</a></li>' for h, n in links)}</ul>
{lang_link(p)}
{theme_btn(p)}
<a class="signin" href="{p.account("signin/")}" hidden></a>
<a class="btn ghost" href="#manage" id="manageBtn">{t("Manage fonts", "خطوطك")} <span class="count" id="addedCount">0</span></a>
<button class="menu-btn" id="menuBtn" aria-label="{p.w("menu")}" aria-expanded="false" aria-controls="menu"><i></i><i></i><i></i></button>
</div>
</header>
<main id="main" class="fx-main" tabindex="-1"><section class="fx-hero wrap"><h1>{t("Find the perfect font.", "اعثر على الخط المثالي.")}</h1></section></main>
<div class="dlg" id="dlg" hidden><div class="dlg-box" role="dialog" aria-modal="true" aria-labelledby="dlgTitle" id="dlgBox"></div></div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
''' + foot(p, ['fonts-data.js', 'library.js', 'fonts-share.js', 'fonts.js', 'appbar.js'])
    write(p, body)

# ---------------- account: sign in, create an account, forgot password, verify email, new password ----------------
GOOGLE = '<svg class="g" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"/><path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"/><path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"/><path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"/></svg>'
EYE = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg>'
def fx_name():
    """The effects (src3/fx) are built once; their entry's name carries a fingerprint."""
    if not hasattr(fx_name, 'v'):
        out = os.path.join(OUT, 'assets', 'js', 'fx'); os.makedirs(out, exist_ok=True)
        r = subprocess.run(['node', os.path.join(SRC, 'fx', 'build.mjs'), out], capture_output=True, text=True)
        if r.returncode: raise SystemExit(r.stderr)
        fx_name.v = r.stdout.strip().split('\n')[-1]
        shutil.copy(os.path.join(SRC, 'fx', 'LICENSES.txt'), out)
    return fx_name.v
def fx_tag(p): return f'<script src="{p.asset("js/fx-loader.js")}" data-fx="fx/{fx_name()}"></script>'

def agreement_page(L):
    """The agreement at the first sign-in (account.effectdraft.com/agreement/): sign, then the wave opens the welcome."""
    p = Page(L, 'account/agreement/'); t = p.t
    apps = [{'name': n, 'icon': p.asset(f'brand/app-{k}.svg'), 'href': p.web_app(k)} for k, n in (('quickdraft', 'QuickDraft'), ('fotodraft', 'FotoDraft'), ('pdfdraft', 'PDFDraft'), ('draftai', 'Draft AI'))]
    data = {'home': p.home(), 'signin': p.account('signin/'), 'links': {'terms': p.href('terms/'), 'privacy': p.href('privacy/')}, 'apps': apps}
    title = t('Sign the agreement', 'وقّع الاتفاقية')
    write(p, head(p, f'{title} — EffectDraft', title, title, css=('css/fx.css',)).replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
          + f'<main id="main" class="agr-frame" data-agreement></main><script type="application/json" id="agr-data">{json.dumps(data, ensure_ascii=False).replace("</", "<\\/")}</script>'
          + f'<script src="{p.asset("js/common.js")}"></script>{fx_tag(p)}<script src="{p.asset("js/agreement.js")}"></script>\n</body>\n</html>\n')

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
        body = (f'<div class="si-first">' + google('signin').replace('<div class="or">', f'<button type="button" class="gbtn key" data-passkey hidden>{suite_icon("key", 20)}<span>{roll(t("Sign in with a passkey", "الدخول بمفتاح المرور"))}</span></button><div class="or">') + f'<form data-auth="signin" data-next="{p.account()}" novalidate>{email}'
                + field("password", t("Password", "كلمة المرور"), "password", "current-password", "required", True, f'<a class="forgot" href="{p.account('forgot/')}">{t("Forgot password?", "نسيت كلمة المرور؟")}</a>')
                + f'<label class="check"><input type="checkbox" name="remember" checked><span>{t("Keep me signed in", "ابقَ مسجّلًا")}</span></label>'
                + sub(t("Sign in", "تسجيل الدخول")) + msg + '</form>'
                + f'<p class="auth-alt">{t("New to EffectDraft?", "جديد على EffectDraft؟")} <a href="{p.account('signup/')}">{t("Create an account", "أنشئ حسابًا")}</a></p></div>'
                + f'<div class="si-second" hidden><p class="sub">{t("Your password is right. This account also asks for your passkey.", "كلمة المرور صحيحة. الحساب ده بيطلب مفتاح المرور كمان.")}</p><button type="button" class="btn wide" data-step>{t("Use your passkey", "استخدم مفتاح المرور")}</button><p class="msg" role="status" aria-live="polite"></p>'
                + f'<details class="si-code"><summary>{t("I do not have my passkey with me", "مفتاح المرور مش معايا")}</summary><form data-recovery novalidate>' + field("code", t("Recovery code", "كود استرجاع"), "text", "off", 'maxlength="14" spellcheck="false" autocapitalize="characters" placeholder="ABCDE-12345"', True) + sub(t("Sign in with the code", "ادخل بالكود")) + '</form></details>'
                + f'<p class="auth-alt"><button type="button" class="linkish" data-restart>{t("Use another account", "استخدم حساب تاني")}</button></p></div>')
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
        boxes = (f'<input id="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*" aria-label="{t("Six-digit code", "رمز من ستة أرقام")}">'
                 + ''.join('<i class="otp-s"></i>' + ('<b class="otp-d"></b>' if i == 2 else '') for i in range(6)))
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
            + f'<script src="{p.asset("js/apps.js")}"></script><script src="{p.asset("js/common.js")}"></script><script src="{p.asset("js/passkey.js")}"></script><script src="{p.asset("js/auth.js")}"></script>\n</body>\n</html>\n')
    write(p, page)

# ---------------- privacy policy, terms of use and refund policy (final, owner-approved 2026-12-18) ----------------
PRIVACY = [
 ('Who we are', 'من نحن', [
  ('EffectDraft is a creative technology studio. It makes FilmDraft Pro, MotionDraft Pro, FotoDraft and the other apps in EffectDraft Suite, and runs effectdraft.com.', 'EffectDraft استوديو للتكنولوجيا الإبداعية. يصنع FilmDraft Pro وMotionDraft Pro وFotoDraft وباقي تطبيقات EffectDraft Suite، ويدير موقع effectdraft.com.'),
  ('For anything about your data, write to support@effectdraft.com.', 'لأي شيء يخص بياناتك، راسلنا على support@effectdraft.com.')]),
 ('What we collect', 'ما نجمعه', [
  ('Your account: your name, your email address and your password. We keep only a one-way hash of the password, never the password itself.', 'حسابك: اسمك وبريدك الإلكتروني وكلمة المرور. نحتفظ ببصمة مشفّرة لا يمكن عكسها لكلمة المرور فقط، ولا نحتفظ بكلمة المرور نفسها أبدًا.'),
  ('If you continue with Google: the name, email address and profile picture that Google shares with us.', 'إذا تابعت باستخدام Google: الاسم والبريد الإلكتروني وصورة الحساب التي يشاركها Google معنا.'),
  ('The agreement: when you first sign in we keep the signature you draw, or the name you type, with the date and the version of the terms. It is included in Download my data and deleted with your account.', 'الاتفاقية: عند أول دخول نحتفظ بالتوقيع اللي بترسمه، أو الاسم اللي بتكتبه، مع التاريخ ونسخة الشروط. بيظهر في "نزّل بياناتي" وبيتحذف مع حسابك.'),
  ('The waitlist: your email address and the language you chose.', 'قائمة الانتظار: بريدك الإلكتروني واللغة التي اخترتها.'),
  ('Sign-in: where your account is signed in now (device, browser and approximate place), and the public half of each passkey you add. Your face, fingerprint and PIN never leave your device. When you choose a password we ask a leak-checking service whether it is known; only the first five characters of its fingerprint are sent, never the password or your name.', 'الدخول: الأماكن اللي حسابك مفتوح فيها دلوقتي (الجهاز والمتصفح والمكان التقريبي)، والنص العام من كل مفتاح مرور تضيفه. وشك وبصمتك والـ PIN ما بيخرجوش من جهازك. ولما تختار كلمة مرور بنسأل خدمة كشف التسريبات إذا كانت معروفة؛ وبنبعت أول خمس حروف بس من بصمتها، مش الكلمة ولا اسمك.'),
  ('What you share: when you send a font to Draft Fonts or a file to AssetDraft we keep the file, the name you want shown with it and your answers about its licence. After our review they are public. You can delete them at any time, and they are deleted with your account.', 'اللي بتشاركه: لما تبعت خط لـ Draft Fonts أو ملف لـ AssetDraft بنحتفظ بالملف والاسم اللي عايزه يظهر عليه وإجاباتك عن الترخيص. وبعد مراجعتنا بيبقوا متاحين لكل الناس. تقدر تمسحهم في أي وقت، وبيتمسحوا مع حسابك.'),
  ('Downloads: which installer you downloaded and when.', 'التنزيلات: أي ملف تثبيت نزّلته ومتى.'),
  ('Security details: your IP address, browser, device and approximate city/country each time you sign up or sign in. We keep this security log for 90 days, only the site admin can see it, and we use it to spot sign-ins that are not you, warn you and stop abuse. It is included in Download my data and deleted with your account. If an account is banned, we keep the ban reason while the ban lasts so we can show it to the account holder.', 'بيانات الأمان: عنوان IP والمتصفح والجهاز والمدينة/الدولة التقريبية في كل مرة تسجّل حسابًا أو تسجّل الدخول. نحتفظ بسجل الأمان هذا 90 يومًا، ولا يراه إلا مشرف الموقع، ونستخدمه لاكتشاف أي دخول ليس منك وتحذيرك ومنع إساءة الاستخدام. وهو موجود في "نزّل بياناتي" ويُحذف مع حسابك. وإذا حُظر حساب، نحتفظ بسبب الحظر طوال مدة الحظر لعرضه على صاحب الحساب.'),
  ('EffectDraft is free, so we do not process payments and do not collect card or bank details.', 'EffectDraft مجاني، فإحنا ما بنعالجش أي مدفوعات ولا بنجمع بيانات بطاقات أو حسابات بنكية.'),
  ('Your cloud files: the files you choose to upload to your EffectDraft storage (500 MB with every account), with their names, sizes and dates. They are stored with Cloudflare and only your account can reach them. Tools that run in your browser, like PDFDraft and QuickDraft, do not upload your file to run — a file goes to your storage only when you save it there.', 'ملفاتك السحابية: الملفات اللي تختار ترفعها لتخزين EffectDraft بتاعك (500 MB مع كل حساب)، بأسمائها وأحجامها وتواريخها. بتتخزن عند Cloudflare وحسابك بس هو اللي يوصلها. الأدوات اللي بتشتغل في متصفحك، زي PDFDraft وQuickDraft، ما بترفعش ملفك عشان تشتغل — الملف بيروح لتخزينك بس لما تحفظه هناك بنفسك.'),
  ('Draft AI: what you write in Draft AI, the pictures and the text of the files you add, and the conversation so far are sent to OpenRouter and the free model that answers you, so it can write the answer. When a question needs fresh information, or you ask for a search, the question you typed (not your files or pictures) is also sent to Tavily, a web search service; you can turn this off in the Draft AI settings. When you speak instead of typing, the recording is sent to Cloudflare, which tells the language and writes the words, and your browser may send the sound to its own speech service; we do not keep the recording. Your conversations are kept only on your own browser, not on our servers; we only count how many answers you used today, so the daily limit works. Do not put passwords, keys or other secrets in the Draft AI box.', 'Draft AI: الكلام اللي بتكتبه في Draft AI، والصور ونصوص الملفات اللي بتضيفها، والمحادثة لحد دلوقتي، بيتبعتوا لـ OpenRouter وللنموذج المجاني اللي بيرد عليك، عشان يكتب الإجابة. ولما السؤال يحتاج معلومة حديثة، أو تطلب بحث، السؤال اللي كتبته (من غير ملفاتك ولا صورك) بيتبعت كمان لـ Tavily، خدمة بحث على الويب؛ وتقدر تقفل ده من إعدادات Draft AI. ولما تتكلم بدل ما تكتب، التسجيل بيتبعت لـ Cloudflare عشان يعرف اللغة ويكتب الكلام، ومتصفحك ممكن يبعت الصوت لخدمته هو كمان؛ والتسجيل ما بيتحفظش عندنا. محادثاتك بتتحفظ على متصفحك إنت بس، مش على سيرفراتنا؛ بنعدّ بس كام إجابة استخدمتها النهاردة عشان الحد اليومي يشتغل. ما تحطش كلمات مرور أو مفاتيح أو أي أسرار في صندوق Draft AI.')]),
 ('Why we use it', 'لماذا نستخدمها', [
  ('To create and run your account, send you sign-in codes and security alerts, give you downloads, answer you when you write to us, and keep the site safe from abuse.', 'لإنشاء حسابك وتشغيله، وإرسال رموز الدخول وتنبيهات الأمان، وإتاحة التنزيلات، والرد عليك عندما تراسلنا، وحماية الموقع من إساءة الاستخدام.'),
  ('To email you news about launches and new apps only if you asked for it. Every such email has a link to stop them.', 'لإرسال أخبار الإطلاق والتطبيقات الجديدة فقط إذا طلبت ذلك. كل رسالة منها فيها رابط لإيقافها.'),
  ('To email account holders important service updates about their account, subscription, security or access to the apps. These are not marketing emails.', 'لإرسال تحديثات خدمة مهمة لأصحاب الحسابات عن حسابهم أو اشتراكهم أو الأمان أو الوصول إلى التطبيقات. هذه ليست رسائل تسويقية.')]),
 ('Cookies', 'ملفات تعريف الارتباط', [
  ('We use one cookie to keep you signed in and one small flag that tells the page you are signed in. We use no advertising or tracking cookies.', 'نستخدم ملف تعريف واحدًا ليبقيك مسجّلًا، وعلامة صغيرة تخبر الصفحة أنك مسجّل. لا نستخدم ملفات تعريف للإعلانات أو التتبّع.')]),
 ('Who we share it with', 'مع من نشاركها', [
  ('Only with companies that run parts of the service for us: Cloudflare (hosting, security and your cloud files), our email delivery provider, Google if you choose to sign in with it, and — only for the text you send to Draft AI — OpenRouter, the model provider that answers and, for web search, Tavily. They may use the data only to do that work, under their own privacy terms; free model providers may log Draft AI text under those terms, which is why secrets do not belong in the box.', 'فقط مع الشركات التي تشغّل أجزاء من الخدمة لنا: Cloudflare (الاستضافة والحماية وملفاتك السحابية)، ومزوّد إرسال البريد، وGoogle إذا اخترت الدخول به، و— للنص اللي تبعته لـ Draft AI بس — OpenRouter ومزوّد النموذج اللي بيرد، وTavily للبحث على الويب. ولا يحق لهم استخدام البيانات إلا لأداء هذا العمل، وفق شروط الخصوصية بتاعتهم؛ ومزوّدو النماذج المجانية ممكن يسجّلوا نص Draft AI وفق الشروط دي، وعشان كده الأسرار ما تتحطش في الصندوق.'),
  ('We do not sell your data, and we do not share it for advertising.', 'لا نبيع بياناتك، ولا نشاركها لأغراض إعلانية.')]),
 ('How long we keep it', 'مدة الاحتفاظ بها', [
  ('Account data stays while your account is open and is deleted within 30 days after you delete the account, except records we must keep longer for tax, accounting, fraud-prevention or legal reasons. Waitlist emails stay until you leave the list. Security logs are kept for 90 days. Your cloud files stay until you delete them or delete your account, and then they are deleted with it. The Draft AI daily counter is deleted within a few days.', 'تبقى بيانات الحساب ما دام حسابك مفتوحًا، وتُحذف خلال 30 يومًا من حذفك للحساب، باستثناء السجلات التي يجب الاحتفاظ بها مدة أطول لأسباب ضريبية أو محاسبية أو لمنع الاحتيال أو لأسباب قانونية. تبقى عناوين قائمة الانتظار حتى تخرج منها. وتُحفظ سجلات الأمان 90 يومًا. ملفاتك السحابية بتفضل لحد ما تحذفها أو تحذف حسابك، وساعتها بتتحذف معاه. وعدّاد Draft AI اليومي بيتحذف خلال كام يوم.'),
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
 ('What you get', 'إيه اللي بتاخده', [
  ('A free EffectDraft account gives you EffectDraft first-party creative software — the apps we develop and operate ourselves — and EffectDraft Suite, 500 MB of cloud storage for your files, and Draft AI, an assistant that answers with free models up to a daily limit that renews each day. If the model you pick is busy, Draft AI may answer with another free model instead. Keep your own copies of important files: cloud storage is not a backup.', 'حساب EffectDraft المجاني بيديك برامج EffectDraft الإبداعية اللي بنطوّرها ونشغّلها بنفسنا، ومعاها EffectDraft Suite، و500 MB تخزين سحابي لملفاتك، وDraft AI، مساعد بيرد بنماذج مجانية لحد حد يومي بيتجدد كل يوم. لو النموذج اللي اخترته مشغول، Draft AI ممكن يرد بنموذج مجاني تاني بدلًا منه. احتفظ بنسخك من الملفات المهمة: التخزين السحابي مش نسخة احتياطية.')]),
 ('Your account', 'حسابك', [
  ('Give your real name and an email address you use. Keep your password to yourself; you are responsible for what happens in your account. One account is for one person.', 'اكتب اسمك الحقيقي وبريدًا تستخدمه. احتفظ بكلمة المرور لنفسك، فأنت مسؤول عما يحدث في حسابك. الحساب الواحد لشخص واحد.'),
  ('You must be 13 or older, or 16 or older where the law asks for that.', 'يجب أن يكون عمرك 13 عامًا فأكثر، أو 16 عامًا فأكثر حيث يشترط القانون ذلك.')]),
 ('Price', 'السعر', [
  ('EffectDraft is free. You need a verified EffectDraft account to download, activate and use the apps and EffectDraft Suite. Nothing is charged and no payment method is asked for.', 'EffectDraft مجاني. محتاج حساب EffectDraft متأكّد عشان تنزّل التطبيقات وEffectDraft Suite وتفعّلها وتستخدمها. مفيش أي خصم، ومش هنطلب منك أي وسيلة دفع.'),
  ('If a paid feature is ever offered, it will be optional and separate, and these terms will be updated and shown to you before anything could be charged.', 'لو اتعرضت في يوم أي ميزة مدفوعة، هتكون اختيارية ومنفصلة، والشروط دي هتتحدّث وتتعرض عليك قبل أي خصم ممكن.'),
  ('Joining the waitlist is free and does not oblige you to anything.', 'الانضمام لقائمة الانتظار مجاني ومش بيلزمك بأي حاجة.')]),
 ('The apps and Draft Fonts', 'التطبيقات وDraft Fonts', [
  ('Each app comes with its own licence, shown when you install it. Fonts in Draft Fonts are used under the licence of each family; you may use them in your work but not pass the font files on.', 'لكل تطبيق رخصته الخاصة التي تظهر عند تثبيته. خطوط Draft Fonts تُستخدم وفق رخصة كل عائلة، فيمكنك استخدامها في أعمالك دون إعادة توزيع ملفات الخطوط.'),
  ('Features marked beta or preview may change or stop.', 'المزايا الموسومة بتجريبي أو معاينة قد تتغيّر أو تتوقف.')]),
 ('Your work', 'أعمالك', [
  ('What you make is yours. Where a feature needs to process your files, such as Draft AI, you let us do that only to provide the feature to you.', 'ما تصنعه ملكك. وحين تحتاج ميزة إلى معالجة ملفاتك، مثل Draft AI، فإنك تسمح لنا بذلك فقط لتقديم الميزة لك.'),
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
 ('EffectDraft is free', 'EffectDraft مجاني', [
  ('EffectDraft, its apps and EffectDraft Suite are free with an EffectDraft account. We do not charge you and we do not ask for a payment method, so there is nothing to refund.', 'EffectDraft وتطبيقاته وEffectDraft Suite مجانية بحساب EffectDraft. إحنا ما بنخصمش منك حاجة ولا بنطلب وسيلة دفع، فمفيش حاجة تترد.'),
  ('If you see a charge that names EffectDraft, it did not come from us. Contact support@effectdraft.com and your bank.', 'لو لقيت أي خصم باسم EffectDraft، فده مش مننا. كلّمنا على support@effectdraft.com وكلّم البنك بتاعك.')]),
 ('If this ever changes', 'لو ده اتغيّر', [
  ('If a paid feature is ever offered, this page will say how billing and refunds work before anything can be charged, and your statutory rights will apply.', 'لو اتعرضت أي ميزة مدفوعة في يوم، الصفحة دي هتقول إزاي الدفع والاسترداد بيشتغلوا قبل أي خصم، وحقوقك القانونية هتنطبق.')]),
]
def legal(L, kind):
    p = Page(L, f'{kind}/'); t = p.t
    data, title, lead = (PRIVACY, t('Privacy policy', 'سياسة الخصوصية'), t('What we collect, why, and what you can do about it.', 'ما نجمعه، ولماذا، وما يمكنك فعله.')) if kind == 'privacy' else \
                        (REFUND, t('Refund Policy', 'سياسة الاسترداد'), t('EffectDraft is free, so nothing is charged and nothing needs refunding.', 'EffectDraft مجاني، فمفيش خصم ومفيش حاجة تترد.')) if kind == 'refund' else \
                        (TERMS, t('Terms of use', 'شروط الاستخدام'), t('The rules for using effectdraft.com and your EffectDraft account.', 'قواعد استخدام effectdraft.com وحسابك في EffectDraft.'))
    secs = ''.join(f'<section class="lg-sec" id="s{i + 1}"><h2>{i + 1}. {E(t(h, ha))}</h2>' + ''.join(f'<p>{E(t(a, b))}</p>' for a, b in ps) + '</section>' for i, (h, ha, ps) in enumerate(data))
    toc = ''.join(f'<li><a href="#s{i + 1}">{E(t(h, ha))}</a></li>' for i, (h, ha, ps) in enumerate(data))
    body = head(p, f'{title} — EffectDraft', lead, f'The EffectDraft {kind} page, in English and Arabic.') + nav(p, '') + f'''<main id="main">
<section class="phero"><div class="wrap"><p class="kicker">{t("Legal", "قانوني")}</p><h1>{title}</h1><p class="lead">{lead}</p>
<p class="lg-date">{t("Last updated 21 December 2026", "آخر تحديث 21 ديسمبر 2026")}</p></div></section>
<section class="sec lg"><div class="wrap lg-grid"><nav class="lg-toc" aria-label="{t("On this page", "في هذه الصفحة")}"><ol>{toc}</ol></nav><div class="lg-body">{secs}</div></div></section>
</main>
''' + foot(p, [])
    write(p, body)

# ---------------- the account page (filled from GET /api/me once signed in) ----------------
ACCOUNT_PAGES = ('', 'profile/', 'security/', 'privacy/', 'plan/', 'preferences/')  # each is its own page under account.effectdraft.com

def account_header(p, cur):
    """The account site, arranged like the big suites' account site (owner, 21 Dec 2026): a header with the sections as
    tabs, each tab its own page, and a side list only inside 'Account and security', whose three entries are pages too."""
    t = p.t; group = 'account' if cur in ('profile', 'security', 'privacy') else cur
    tabs = ''.join(f'<a href="{h}"{" aria-current=page" if k == group else ""}>{l}</a>' for k, l, h in (
        ('overview', t('Overview', 'نظرة عامة'), p.account()), ('plan', t('Plan', 'الخطة'), p.account('plan/')),
        ('account', t('Account and security', 'الحساب والأمان'), p.account('profile/')), ('preferences', t('Preferences', 'التفضيلات'), p.account('preferences/')),
        ('downloads', t('Downloads', 'التنزيلات'), p.account('downloads/'))))
    side = '' if group != 'account' else f'<nav class="acx-side" aria-label="{t("Account and security", "الحساب والأمان")}">' + ''.join(
        f'<a href="{h}"{" aria-current=page" if k == cur else ""}>{suite_icon(g, 20)}<span>{l}</span></a>' for k, g, l, h in (
        ('profile', 'user', t('Profile', 'الملف الشخصي'), p.account('profile/')), ('security', 'laptop', t('Sign-in and security', 'الدخول والأمان'), p.account('security/')),
        ('privacy', 'files', t('Data and privacy', 'البيانات والخصوصية'), p.account('privacy/')))) + '</nav>'
    return (f'<link rel="stylesheet" href="{p.asset("css/appbar.css")}"><link rel="stylesheet" href="{p.asset("css/account-x.css")}"><script src="{p.asset("js/appbar.js")}" defer></script>'
            + app_bar(p, 'account') + f"""<header class="acx-top"><a class="acx-back" href="{p.home()}" title="EffectDraft Suite" aria-label="EffectDraft Suite">{suite_icon("home", 20)}</a><a class="acx-brand" href="{p.account()}">{suite_app_icon("effectdraft-suite", 28)}<span>{t("EffectDraft account", "حساب EffectDraft")}</span></a>
<nav class="acx-links" aria-label="{t("Account", "الحساب")}">{tabs}</nav><a class="acx-me" href="{p.account('profile/')}" aria-label="{t("Your profile", "ملفك الشخصي")}"><img data-me-img="avatar" alt="" hidden><span data-me="initial">E</span></a></header>
{side}""")

def account_page(L, path=''):
    p = Page(L, 'account/' + path); t = p.t; cur = path.strip('/') or 'overview'
    btn = lambda txt, extra='', cls='btn ghost sm': f'<button type="button" class="{cls}" {extra}>{roll(txt)}</button>'
    go = lambda txt, href, cls='btn ghost sm', extra='': f'<a class="{cls}" href="{href}" {extra}>{roll(txt)}</a>'
    # one setting: what it is, a line under it, and its action at the end
    row = lambda label, val, act='': f'<div class="ax-row"><div class="ax-t"><b>{label}</b><span>{val}</span></div>{act}</div>'
    card = lambda title, note, body, cls='': f'<article class="ac-card ax-card{cls}"><header><h2>{title}</h2>{f"<p>{note}</p>" if note else ""}</header>{body}</article>'
    avatar = lambda cls: f'<span class="ax-av {cls}"><img data-me-img="avatar" alt="" hidden><span data-me="initial">E</span></span>'
    titles = {'overview': (t('Overview', 'نظرة عامة'), ''),
              'profile': (t('Profile', 'الملف الشخصي'), t('Your name and picture, as they appear in every EffectDraft app.', 'اسمك وصورتك زي ما بيظهروا في كل برامج EffectDraft.')),
              'security': (t('Sign-in and security', 'الدخول والأمان'), t('How you sign in, and where you are signed in now.', 'بتسجّل دخولك إزاي، ومسجّل فين دلوقتي.')),
              'privacy': (t('Data and privacy', 'البيانات والخصوصية'), t('Get your data, clear what this browser keeps, or delete the account.', 'خد بياناتك، أو امسح اللي المتصفح ده محتفظ بيه، أو احذف الحساب.')),
              'plan': (t('Plan', 'الخطة'), t('What your account includes.', 'حسابك فيه إيه.')),
              'preferences': (t('Preferences', 'التفضيلات'), t('Make EffectDraft on the web yours. Changes save as you make them.', 'خلّي EffectDraft على الويب على مزاجك. التغييرات بتتحفظ لوحدها.'))}
    title, lead = titles[cur]
    if cur == 'overview':
        tile = lambda icon, ti, li, href, label: f'<article class="ax-tile">{icon}<b>{ti}</b><p>{li}</p>{go(label, href)}</article>'
        webs = ''.join(f'<a class="ax-app" href="{h}">{draft_icon(k, 40)}<span>{E(n)}</span></a>' for k, n, h in web_apps(p)[1:7])
        body = f"""<section class="ax-hello">{avatar("xl")}<div><h1 data-me="name">{t("Welcome", "أهلًا")}</h1><p data-me="email" dir="ltr"></p>
<p class="owner-row" data-owner hidden><span class="owner-badge">{t("Owner", "المالك")}</span><a href="https://effectdraft.com/admin/">{t("Owner console", "لوحة المالك")}</a></p></div>{go(t("Edit profile", "عدّل ملفك"), p.account("profile/"))}</section>
<div class="ax-two">{card(t("Your plan", "خطتك"), "", f'<div class="ax-plan">{suite_app_icon("effectdraft-suite", 48)}<div><b>{t("Free with your account", "مجاني بحسابك")}</b><span>{t("Every app, every tool. No card and nothing to cancel.", "كل البرامج وكل الأدوات. من غير كارت، ومفيش حاجة تلغيها.")}</span></div></div>' + go(t("View your plan", "شوف خطتك"), p.account("plan/")))}
{card(t("Storage", "التخزين"), "", f'<div class="ax-store" data-ax-store><span class="ax-bar"><i></i></span><span data-ax-used>{t("500 MB with your account", "500 ميجابايت مع حسابك")}</span></div>' + go(t("Manage files", "إدارة الملفات"), p.home("files/")))}</div>
<section class="ax-sec"><h2>{t("Open a web app", "افتح برنامج على الويب")}</h2><div class="ax-apps">{webs}</div></section>
<section class="ax-sec"><h2>{t("Set up your account", "ظبّط حسابك")}</h2><div class="ax-tiles">
{tile(suite_icon("user", 24), t("Add your picture", "ضيف صورتك"), t("Upload one or pick a ready-made picture.", "ارفع صورة أو اختار واحدة جاهزة."), p.account("profile/"), t("Add picture", "ضيف صورة"))}
{tile(suite_icon("laptop", 24), t("Check where you are signed in", "شوف انت مسجّل فين"), t("Sign out of computers you no longer use.", "اخرج من أي جهاز ما بقتش تستخدمه."), p.account("security/"), t("Review sign-in", "راجع الدخول"))}
{tile(suite_icon("palette", 24), t("Make it yours", "خلّيها على مزاجك"), t("Theme, language, motion and the apps in your bar.", "الثيم واللغة والحركة والبرامج اللي في البار."), p.account("preferences/"), t("Open preferences", "افتح التفضيلات"))}</div></section>"""
    elif cur == 'profile':
        body = card(t('Profile picture', 'الصورة الشخصية'), t('It shows on your account, in every web app and on the website.', 'بتظهر في حسابك وفي كل برامج الويب وعلى الموقع.'), f"""<div class="ax-pic">{avatar("xl")}
<div class="ax-acts"><button type="button" class="btn sm" data-acct="avatar-pick">{roll(t("Change picture", "غيّر الصورة"))}</button><button type="button" class="btn ghost sm" data-acct="avatar-remove" hidden>{roll(t("Remove", "إزالة"))}</button></div></div>
<dialog class="ac-dlg av-dlg" id="avDlg" aria-labelledby="avTitle"><h3 id="avTitle">{t("Profile picture", "الصورة الشخصية")}</h3>
<label class="av-up"><input type="file" accept="image/*" data-acct="avatar" hidden>{suite_icon("upload", 20)}<span>{t("Upload from your device", "ارفع من جهازك")}</span></label>
<p class="av-or">{t("Or pick one", "أو اختار واحدة")}</p><div class="av-grid" data-av-grid></div>
<div class="row"><button type="button" class="btn ghost sm" data-av-close>{roll(t("Close", "اقفل"))}</button></div></dialog>
<dialog class="ac-dlg av-crop" id="avCrop" aria-labelledby="avCropT"><h3 id="avCropT">{t("Place your picture", "ظبّط صورتك")}</h3><p>{t("Drag it to move. The circle is what people see.", "اسحبها عشان تحرّكها. اللي جوه الدايرة هو اللي هيبان.")}</p>
<div class="avc-stage" data-avc-stage tabindex="0" role="application" aria-label="{t("Picture. Use the arrow keys to move it, plus and minus to zoom.", "الصورة. حرّكها بالأسهم، وكبّر وصغّر بزائد وناقص.")}"><canvas width="640" height="640"></canvas></div>
<div class="avc-row"><button type="button" class="hd-turn" data-avc-turn aria-label="{t("Turn", "لفّ")}">{suite_icon("refresh", 20)}</button><input type="range" min="0" max="100" value="0" data-avc-zoom aria-label="{t("Zoom", "تكبير")}"></div>
<div class="row"><button type="button" class="btn ghost sm" data-avc-no>{roll(t("Cancel", "إلغاء"))}</button><button type="button" class="btn sm" data-avc-ok>{roll(t("Use this picture", "استخدم الصورة"))}</button></div></dialog>""")
        body += card(t('Your details', 'بياناتك الأساسية'), '', f"""<form class="ac-form ax-form" data-acct="profile" novalidate><div class="field"><label for="a-name">{t("Name", "الاسم")}</label><div class="inp"><input id="a-name" name="name" autocomplete="name" data-me-val="name"></div><span class="hint-err" role="alert"></span></div>
<div class="field"><label for="a-email">{t("Email", "البريد الإلكتروني")}</label><div class="inp"><input id="a-email" name="email" type="email" dir="ltr" autocomplete="email" data-me-val="email" readonly></div></div>
<div class="ax-foot"><p class="msg" role="status"></p><button class="btn sm" type="submit">{roll(t("Save", "احفظ"))}</button></div></form>""")
    elif cur == 'security':
        msg = lambda k: f'<p class="msg" role="status" aria-live="polite" data-msg="{k}"></p>'
        tpl = ''.join(f'<template id="sec-ic-{k}">{suite_icon(g, 20)}</template>' for k, g in (('key', 'key'), ('laptop', 'laptop'), ('phone', 'phone')))
        body = tpl + card(t('Passkeys', 'مفاتيح المرور'), t('Sign in with your face, your fingerprint or your computer PIN. There is no password to steal, and it does not work on fake sites.', 'ادخل بوشك أو بصمتك أو رقم الـ PIN بتاع جهازك. مفيش كلمة مرور تتسرق، ومش بيشتغل على المواقع المزيفة.'),
                    '<ul class="sec-list" data-sec="keys"></ul>' + f'<p class="sec-empty" data-sec-empty>{t("You have no passkeys yet.", "لسه معندكش مفاتيح مرور.")}</p>' + f'<div class="sec-foot">{btn(t("Add a passkey", "ضيف مفتاح مرور"), "data-add-key", "btn sm")}{msg("keys")}</div>')
        body += card(t('Second step', 'الخطوة التانية'), '', f'<div class="ax-row"><div class="ax-t"><b>{t("Ask for a passkey after the password", "اطلب مفتاح المرور بعد كلمة المرور")}</b><span data-two-note>{t("After your password, we also ask for your passkey.", "بعد كلمة المرور بنطلب مفتاح المرور كمان.")}</span></div><label class="sw"><input type="checkbox" data-two disabled aria-label="{t("Second step", "الخطوة التانية")}"><span></span></label></div>'
                    + f'<div class="ax-row" data-codes hidden><div class="ax-t"><b>{t("Recovery codes", "أكواد الاسترجاع")}</b><span data-codes-note></span></div>{btn(t("Make new codes", "اعمل أكواد جديدة"), "data-new-codes")}</div>' + msg('two'))
        body += card(t('Other ways to sign in', 'طرق الدخول التانية'), '', row(t('Password', 'كلمة المرور'), t('We email you a link to set a new one.', 'بنبعتلك لينك على إيميلك عشان تعمل واحدة جديدة.'), go(t('Change', 'تغيير'), p.account('forgot/')))
                    + row('Google', f'<span data-me="google">{t("Not connected", "غير مربوط")}</span>', go(t('Connect', 'اربط'), '/api/auth/google?link=1', extra='data-google="link"')))
        body += card(t('Where you are signed in', 'مسجّل دخولك فين'), t('If you do not know one of these, sign it out and change your password.', 'لو فيه جهاز مش بتاعك، اخرج منه وغيّر كلمة المرور.'), '<ul class="sec-list" data-sec="sessions"></ul>'
                     + f'<div class="sec-foot">{btn(t("Sign out of the others", "اخرج من الباقي"), "data-others hidden")}{btn(t("Sign out here", "اخرج من هنا"), 'data-acct="signout"')}{msg("sessions")}</div>')
        body += card(t('Recent activity', 'آخر نشاط'), t('Kept for 90 days.', 'بيتحفظ 90 يوم.'), '<ul class="sec-list acts" data-sec="activity"></ul>')
        body = f'<div class="sec-wrap" data-security>{body}</div>'
    elif cur == 'privacy':
        clear = lambda k, label, note: row(label, note, btn(t('Clear', 'امسح'), f'data-clear="{k}"'))
        body = card(t('Your data', 'بياناتك'), '', row(t('A copy of everything we keep about you', 'نسخة من كل اللي بنحتفظ بيه عنك'), t('Downloads as a file.', 'بتنزل في ملف.'), btn(t('Download my data', 'نزّل بياناتي'), 'data-acct="export"')))
        body += card(t('Kept in this browser', 'محفوظ في المتصفح ده'), t('Some work stays on your computer and never reaches us. Clear it here if you share this computer.', 'فيه شغل بيفضل على جهازك وما بيوصلناش. امسحه من هنا لو الجهاز مشترك.'),
                     clear('ed-pdf-sig', t('Your PDFDraft signature', 'توقيعك في PDFDraft'), t('Saved for Fill and sign.', 'محفوظ لأداة املأ ووقّع.'))
                     + clear('ed-ai-hist,ed-ai-cols', t('Draft AI history', 'سجل Draft AI'), t('Your questions, answers and collections.', 'أسئلتك والردود والمجموعات.'))
                     + clear('ed-recent-files', t('Recent PDFs', 'ملفات PDF الأخيرة'), t('The list, and the copies kept here so you can open them again. Your stored files are not deleted.', 'القايمة، والنسخ المحفوظة هنا عشان تفتحها تاني. ملفاتك المخزنة مش هتتمسح.')))
        body += card(t('Delete account', 'حذف الحساب'), t('Your account, files and settings are deleted for good within 30 days. This cannot be undone.', 'حسابك وملفاتك وإعداداتك بيتحذفوا نهائيًا خلال 30 يوم. مفيش رجوع بعد كده.'),
                     btn(t('Delete my account', 'احذف حسابي'), 'data-acct="delete"', 'btn danger sm') + f'<p class="ax-links"><a href="{p.href("privacy/")}">{t("Privacy policy", "سياسة الخصوصية")}</a><a href="{p.href("terms/")}">{t("Terms of use", "شروط الاستخدام")}</a></p>'
                     + f"""<dialog class="ac-dlg" id="delDlg"><form method="dialog"><h3>{t("Delete your account?", "تحذف حسابك؟")}</h3><p>{t("Type DELETE to confirm.", "اكتب DELETE للتأكيد.")}</p><div class="field"><div class="inp"><input name="confirm" dir="ltr" autocomplete="off" aria-label="DELETE"></div></div>
<div class="row"><button class="btn ghost sm" value="cancel">{roll(t("Keep it", "أبقِه"))}</button><button class="btn danger sm" value="ok" id="delOk" disabled>{roll(t("Delete for good", "احذف نهائيًا"))}</button></div></form></dialog>""", ' danger')
    elif cur == 'plan':
        inc = lambda icon, ti, li: f'<li>{icon}<div><b>{ti}</b><span>{li}</span></div></li>'
        body = card(t('Free with your account', 'مجاني بحسابك'), t('No card, no contract, nothing to cancel.', 'من غير كارت ولا عقد، ومفيش حاجة تلغيها.'), '<ul class="ax-inc">'
                    + inc(suite_icon('apps', 22), t('All 19 desktop apps', 'كل برامج الكمبيوتر الـ 19'), t('Each one opens to you when it is released, on Windows 11.', 'كل برنامج بيفتحلك أول ما ينزل، على Windows 11.'))
                    + inc(suite_icon('laptop', 22), t('The web apps', 'برامج الويب'), t('QuickDraft, FotoDraft, PDFDraft, Draft AI and Draft Fonts, with every tool.', 'QuickDraft وFotoDraft وPDFDraft وDraft AI والخطوط، بكل الأدوات.'))
                    + inc(suite_icon('cloud', 22), t('500 MB of storage', '500 ميجابايت تخزين'), t('For PDFs, images and projects.', 'لملفات PDF والصور والمشاريع.'))
                    + inc(suite_icon('sparkle', 22), t('20 Draft AI answers a day', '20 إجابة من Draft AI في اليوم'), t('An answer that fails is not counted.', 'الرد اللي يفشل ما بيتحسبش.')) + '</ul>'
                    + f'<div class="ax-acts">{go(t("Our promises", "وعودنا"), p.href("plans/"))}{go(t("Your apps", "تطبيقاتك"), p.home("apps/"), "btn sm")}</div>')
    else:
        pick = lambda name, opts: f'<div class="ax-pick" role="radiogroup" data-pref="{name}">' + ''.join(f'<button type="button" role="radio" aria-checked="false" data-val="{v}">{art}<span>{l}</span></button>' for v, l, art in opts) + '</div>'
        shot = lambda c: f'<i class="ax-shot {c}"><u></u><u></u><u></u></i>'
        apps = ''.join(f'<label class="ax-bapp">{draft_icon(k, 32)}<span>{E(n)}</span><span class="sw"><input type="checkbox" data-bar-app="{k}" checked><span></span></span></label>' for k, n, h in web_apps(p)[1:7])
        lang = f'<div class="ax-pick two"><a href="{p.account("preferences/") if L == "ar" else p.other()}" aria-current="{"true" if L == "ar" else "false"}"><em>ع</em><span>العربية</span></a><a href="{p.account("preferences/") if L == "en" else p.other()}" aria-current="{"true" if L == "en" else "false"}"><em>A</em><span>English</span></a></div>'
        body = card(t('Theme', 'الثيم'), t('For the website, your account and Draft Fonts. The web apps stay dark.', 'للموقع وحسابك والخطوط. برامج الويب بتفضل غامقة.'), pick('theme', (('dark', t('Dark', 'غامق'), shot('d')), ('light', t('Light', 'فاتح'), shot('l')))))
        body += card(t('Language', 'اللغة'), '', lang)
        body += card(t('Motion', 'الحركة'), t('Less motion stops the movement in menus, cards and pages.', 'حركة أقل بتوقّف حركة القوايم والكروت والصفحات.'), pick('motion', (('full', t('Full motion', 'حركة كاملة'), ''), ('less', t('Less motion', 'حركة أقل'), ''))))
        body += card(t('Sounds', 'الأصوات'), t('Short, quiet sounds in a few places: an answer arriving, a delete, the Create button. Films and music are not affected.', 'أصوات قصيرة وهادية في أماكن قليلة: وصول إجابة، والحذف، وزر الإنشاء. الأفلام والموسيقى مالهاش دعوة.'), pick('sound', (('on', t('On', 'شغّالة'), ''), ('off', t('Off', 'مقفولة'), ''))))
        body += card(t('Apps in your bar', 'البرامج في البار'), t('Choose what shows at the top of every web app. The nine dots hide the strip.', 'اختار إيه اللي يظهر فوق في كل برامج الويب. والتسع نقط بتفتح الكل برضه.'), f'<div class="ax-bapps">{apps}</div>')
        body += card(t('Emails', 'الإيميلات'), '', row(t('News and releases', 'الأخبار والإصدارات'), t('When an app opens or something big changes.', 'لما برنامج يفتح أو حاجة كبيرة تتغير.'), '<label class="sw"><input type="checkbox" data-acct="news" data-me-check="news"><span></span></label>'))
    head_html = '' if cur == 'overview' else f'<section class="phero ac-hero"><div class="wrap"><h1>{title}</h1><p>{lead}</p></div></section>'
    html = (head(p, f'{title} — EffectDraft', t('Your EffectDraft account.', 'حسابك في EffectDraft.'), 'The EffectDraft account site, in English and Arabic.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            + nav(p, '') + account_header(p, cur) + f"""<main id="main" class="acct acx{" has-side" if cur in ("profile", "security", "privacy") else ""}" data-signin="{p.account('signin/')}">
{head_html}<section class="sec ac-wrap"><div class="wrap ac-grid">{body}</div></section></main>
""" + foot(p, (['passkey.js'] if cur in ('security', 'privacy') else []) + ['account.js'] + (['security.js'] if cur == 'security' else [])))
    write(p, html)

def soon_downloads(p, cls=''):
    """The two installers, not open yet: Windows first and very soon, the Mac after it (owner, 23 Dec 2026)."""
    b = lambda icon, name, say, kind: f'<span class="btn is-soon{kind}{cls}" aria-disabled="true" data-get="{"win" if icon == "win" else "mac"}">{I(icon, 18)}<bdi>{name}</bdi><small>{say}</small></span>'
    return b('win', 'Windows', p.t('Coming very soon', 'قريبًا جدًا'), '') + b('apple', 'macOS', p.t('Soon', 'قريبًا'), ' ghost')

def downloads_card(p):
    """Downloads, arranged like a suite's account downloads page: the installer first (EffectDraft Suite, which installs,
    updates and opens every app), then the apps in the plan, grouped by kind, one aligned row each."""
    t = p.t; L = p.L
    groups = {}
    for a in APPS: groups.setdefault(a['cat'], []).append(a)
    rows = ''.join(f'''<section class="dl-grp"><h3>{t(c, CAT.get(c, c))}</h3>{''.join(
        f'<div class="dl-app">{tile(a, 40)}<div class="dl-t"><b>{a["n"]}</b><span>{(t(APP[a["k"]]["d"][0], APP[a["k"]]["d"][1]) if a["k"] in APP else a["desc"])}</span></div>'
        + (f'<a class="ac-pill open" href="{p.web_app(a["k"])}">{t("Open", "افتح")}</a>' if a['k'] in p.WEB_APPS else when_tag(p, a['k'], True)) + '</div>' for a in apps)}</section>''' for c, apps in groups.items())
    return f'''<article class="ac-card dl-space" style="grid-column:1/-1"><div class="dl-head">{suite_app_icon("effectdraft-suite", 56)}
<div class="dl-t"><h2>EffectDraft Suite</h2><p class="ac-note">{t("Installs, updates and opens every EffectDraft app on your computer.", "بيثبّت كل برامج EffectDraft على جهازك ويحدّثها ويفتحها.")}</p></div></div>
<div class="ac-dl">{soon_downloads(p, " sm")}</div>
<p class="ac-note">{t("EffectDraft Suite and FilmDraft Pro come first. We will email you the day they open.", "EffectDraft Suite وFilmDraft Pro أول اتنين. هنبعتلك إيميل يوم ما يفتحوا.")}</p>
<dialog class="ac-dlg" id="soonDlg" aria-labelledby="soonTitle"><h3 id="soonTitle">{t("Coming soon", "قريبًا")}</h3><p id="soonMsg">{t("Downloads open at launch. Your account is ready — the installers are on their way.", "التنزيل يفتح مع الإطلاق. حسابك جاهز، والمثبّتات في الطريق.")}</p><div class="row"><button type="button" class="btn sm" id="soonOk">{roll(t("Got it", "تمام"))}</button></div></dialog>
</article>
<article class="ac-card dl-apps" style="grid-column:1/-1"><h2>{t("Your apps", "برامجك")}</h2><p class="ac-note">{t("Free with your account. The web apps open now, the rest are on the way.", "كلهم مجانًا بحسابك. برامج الويب شغالة دلوقتي، والباقي في الطريق.")}</p>{rows}</article>'''

def downloads_page(L):
    p = Page(L, 'account/downloads/'); t = p.t
    body = (head(p, t('Downloads — EffectDraft', 'التنزيلات — EffectDraft'), t('Your EffectDraft downloads.', 'تنزيلاتك في EffectDraft.'), 'The EffectDraft downloads page, in English and Arabic.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            + nav(p, '') + account_header(p, 'downloads') + f'''<main id="main" class="acct acx" data-signin="{p.account('signin/')}">
<section class="phero ac-hero"><div class="wrap"><h1>{t("Downloads", "التنزيلات")}</h1></div></section>
<section class="sec ac-wrap"><div class="wrap ac-grid">
{downloads_card(p)}
</div></section>
</main>
''' + foot(p, ['account.js']))
    write(p, body)


SUITE_DESIGN = os.path.join(SRC, 'suite-design')
SUITE_CATS = [  # EffectDraft Suite design's own categories (Apps-All board), in its order
    ('Video and audio', 'الفيديو والصوت', ('filmdraft-pro', 'motiondraft-pro', 'audiodraft', 'draftencoder', 'characterdraft')),
    ('Photo', 'الصور', ('fotodraft',)),
    ('Graphic design', 'التصميم الجرافيكي', ('vectordraft', 'drawdraft', 'colordraft', 'quickdraft')),
    ('Documents and PDF', 'المستندات وPDF', ('layoutdraft', 'documentdraft', 'pdfdraft')),
    ('UI and UX', 'واجهات وتجربة المستخدم', ('interfacedraft',)),
    ('3D', 'ثلاثي الأبعاد', ('modeldraft', 'texturedraft', 'materialdraft', 'scenedraft')),
    ('Utilities', 'أدوات', ('assetdraft',)),
]

def suite_icon(glyph, size):
    if glyph == 'home': size = round(size * 1.16)  # it reads smaller than its neighbours at the same size
    svg = open(os.path.join(SUITE_DESIGN, 'icons', glyph + '.svg'), encoding='utf-8').read()
    return svg.replace('width="24" height="24"', f'width="{size}" height="{size}" aria-hidden="true"', 1)

def suite_app_icon(k, size):
    svg = open(os.path.join(SUITE_DESIGN, 'app-icons', k + '.svg'), encoding='utf-8').read()
    return re.sub(r'width="1024" height="1024"', f'width="{size}" height="{size}" aria-hidden="true" style="flex-shrink:0;display:block"', svg, count=1)

HUB_APPS = [  # the app switcher along the top, like the web home of the big suites: ours, in our order
    ('home', 'effectdraft-suite'), ('quickdraft', 'quickdraft'), ('filmdraft-pro', 'filmdraft-pro'), ('motiondraft-pro', 'motiondraft-pro'),
    ('fotodraft', 'fotodraft'), ('audiodraft', 'audiodraft'), ('vectordraft', 'vectordraft'), ('pdfdraft', 'pdfdraft')]

APP_COLORS = [a['c'] for a in APPS]  # the 19 app colours, in app order

def e_mark(size=34, cls='edh-emark'):
    """The EffectDraft E on the opening screen, as EffectDraft Suite design specifies it (HANDOFF.md, Splash): Sky blue only.
    The letter is filled with the Light Cuts vertical gradient (#74AAFF, #A8CBFF in the middle, #5A93F2) on the
    splash's dark ground #0A0C11, it breathes softly, and one thin white shine, cut to the letter, passes across it
    every 4.2 s. No other colours and no heavy glow. SMIL, no JS; reduced motion stops it (CSS)."""
    gid = 'edg' + str(size) + re.sub(r'[^A-Za-z0-9]', '', cls)
    return (f'<span class="{cls}" style="width:{size}px;height:{size}px" aria-hidden="true">'
            f'<svg viewBox="0 0 240 240" width="{size}" height="{size}"><defs>'
            f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#74AAFF"/><stop offset=".5" stop-color="#A8CBFF"/><stop offset="1" stop-color="#5A93F2"/></linearGradient>'
            f'<linearGradient id="{gid}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
            f'<clipPath id="{gid}c"><path d="{SUITE_E}" transform="translate(34 34) scale(0.7167)"/></clipPath></defs>'
            f'<rect width="240" height="240" rx="54" fill="#0A0C11"/>'
            f'<path d="{SUITE_E}" transform="translate(34 34) scale(0.7167)" fill="url(#{gid})">'
            f'<animate attributeName="opacity" values="1;.82;1" dur="3.2s" repeatCount="indefinite"/></path>'
            f'<g clip-path="url(#{gid}c)"><rect class="em-shine" x="-80" y="-20" width="60" height="280" fill="url(#{gid}s)" transform="skewX(-14)">'
            f'<animate attributeName="x" values="-90;-90;300" keyTimes="0;.45;1" dur="4.2s" repeatCount="indefinite"/></rect></g></svg></span>')

# PDFDraft tools: key, tabs, glyph, en, ar, desc en, desc ar, works in the browser now
PDF_TOOLS = [
    ('merge', ('discover', 'tools'), 'pdf', 'Merge PDFs', 'ادمج ملفات PDF', 'Put several PDFs into one file, in the order you pick.', 'اجمع كذا ملف PDF في ملف واحد، بالترتيب اللي تختاره.', True),
    ('split', ('tools',), 'grid', 'Split PDF', 'قسّم PDF', 'By ranges, or every page into its own file (ZIP).', 'بنطاقات، أو كل صفحة في ملف لوحدها (ZIP).', True),
    ('organize', ('discover', 'edit'), 'list', 'Organize pages', 'رتّب الصفحات', 'Move, rotate and delete pages, then save.', 'حرّك الصفحات ودوّرها واحذف منها، وبعدين احفظ.', True),
    ('rotate', ('tools', 'edit'), 'refresh', 'Rotate pages', 'دوّر الصفحات', 'Turn every page, or only the ones you name.', 'دوّر كل الصفحات، أو اللي تسميها بس.', True),
    ('delete-pages', ('tools', 'edit'), 'trash', 'Delete pages', 'احذف صفحات', 'Remove the pages you do not need.', 'شيل الصفحات اللي مش محتاجها.', True),
    ('extract-pages', ('tools',), 'files', 'Extract pages', 'استخرج صفحات', 'Save chosen pages as a new PDF.', 'احفظ صفحات مختارة كـ PDF جديد.', True),
    ('crop', ('edit',), 'grid', 'Crop pages', 'قص الصفحات', 'Trim the margins of every page.', 'قلّل هوامش كل الصفحات.', True),
    ('page-numbers', ('edit',), 'type', 'Page numbers', 'أرقام الصفحات', 'Stamp a number on every page.', 'حط رقم على كل صفحة.', True),
    ('watermark', ('edit',), 'sparkle', 'Watermark', 'علامة مائية', 'A word across every page, light or strong.', 'كلمة على كل صفحة، خفيفة أو واضحة.', True),
    ('sign', ('edit',), 'sparkle', 'Sign', 'وقّع', 'Draw your signature and place it on a page.', 'ارسم توقيعك وحطه على صفحة.', True),
    ('stamp', ('edit',), 'type', 'Add text', 'أضف نص', 'Put a line of text on a page, in Arabic or English.', 'حط سطر نص على صفحة، بالعربي أو الإنجليزي.', True),
    ('metadata', ('tools', 'edit'), 'note', 'Title and author', 'العنوان والمؤلف', 'Read and change the file information.', 'اقرأ وغيّر بيانات الملف.', True),
    ('compress', ('tools',), 'cloud', 'Make it smaller', 'صغّر الحجم', 'Brings the pictures down to the sharpness you need.', 'بينزّل الصور للوضوح اللي محتاجه.', True),
    ('extract-text', ('discover', 'tools', 'convert'), 'book', 'PDF to text', 'PDF لنص', 'Pull the words out of the file, page by page.', 'طلّع الكلام من الملف، صفحة صفحة.', True),
    ('extract-images', ('tools', 'convert'), 'image', 'Extract images', 'استخرج الصور', 'Save the pictures inside the PDF (ZIP).', 'احفظ الصور اللي جوه الـ PDF (ZIP).', True),
    ('images-to-pdf', ('discover', 'convert'), 'image', 'Images to PDF', 'صور إلى PDF', 'JPG, PNG and WebP into one PDF.', 'JPG وPNG وWebP في PDF واحد.', True),
    ('text-to-pdf', ('convert',), 'note', 'Text to PDF', 'نص إلى PDF', 'Turn plain text into a clean PDF, in Arabic or English.', 'حوّل نص عادي لـ PDF نضيف، بالعربي أو الإنجليزي.', True),
    ('pdf-to-images', ('convert',), 'image', 'PDF to images', 'PDF لصور', 'Every page saved as a picture (PNG).', 'كل صفحة تتحفظ كصورة PNG.', True),
    ('pdf-to-word', ('discover', 'convert'), 'note', 'PDF to Word', 'PDF لوورد', 'An editable document, with its tables and pictures.', 'مستند قابل للتعديل، بجداوله وصوره.', True),
    ('pdf-to-excel', ('convert',), 'grid', 'PDF to Excel', 'PDF لإكسل', 'Tables out of the PDF, into a sheet.', 'الجداول من الـ PDF لجدول بيانات.', True),
    ('ocr', ('tools', 'convert'), 'search', 'Read scans (OCR)', 'اقرأ الممسوح (OCR)', 'Make scanned pages searchable, in Arabic and English.', 'خلّي الصفحات الممسوحة يتدوّر فيها، بالعربي والإنجليزي.', True),
    ('edit-text', ('discover', 'edit'), 'type', 'Edit the text', 'عدّل النص', 'Change the words already on the page.', 'غيّر الكلام الموجود أصلًا في الصفحة.', True),
    ('redact', ('edit',), 'eye', 'Black out', 'سوّد معلومات', 'Remove private words for good, not just cover them.', 'شيل المعلومات الخاصة نهائي، مش مجرد تغطية.', True),
    ('compare', ('tools',), 'files', 'Compare two PDFs', 'قارن ملفين PDF', 'See every word that changed between two versions.', 'شوف كل كلمة اتغيّرت بين نسختين.', True),
    ('protect', ('tools',), 'lock', 'Lock with a password', 'اقفل بكلمة سر', 'Lock the file with AES-256.', 'اقفل الملف بـ AES-256.', True),
    ('unlock', ('tools',), 'lock', 'Remove the password', 'شيل كلمة السر', 'Save an open copy of a file whose password you know.', 'احفظ نسخة مفتوحة من ملف عارف كلمة سره.', True),
    ('forms', ('discover', 'edit'), 'pen', 'Fill and sign', 'املأ ووقّع', 'Type on any form, tick boxes, add the date and your signature.', 'اكتب على أي نموذج، وعلّم الخانات، وضيف التاريخ وتوقيعك.', True),
]
PDF_TOOL = {x[0]: x for x in PDF_TOOLS}

def pdf_tool_card(p, tool):
    t = p.t; k, tabs, glyph, en, ar, den, dar, ok = tool
    inner = (f'<span class="edh-thumb pdf">{suite_icon(glyph, 40)}'
             f'<span class="edh-badge{" ok" if ok else ""}">{t("Works in your browser", "بيشتغل في المتصفح") if ok else t("Coming soon", "قريبًا")}</span></span>'
             f'<span class="edh-ct">{t(en, ar)}</span><span class="edh-cd">{t(den, dar)}</span>')
    if not ok:
        return f'<span class="edh-card big" aria-disabled="true" data-pdf-card="{k}">{inner}</span>'
    return f'<a class="edh-card big" href="{p.web_app('pdfdraft')}#{k}" data-pdf-tool="{k}">{inner}</a>'

def search_index(p):
    """Everything the header search can find: apps, PDF tools, quick actions and pages."""
    t = p.t; rows = []
    for a in APPS:
        href = p.web_app(a['k']) if a['k'] in p.WEB_APPS else p.href('apps/' + a['k'] + '/')
        rows.append({'t': a['n'], 's': desc(p, a['k']) if a['k'] in APP else cat(p, a['cat']), 'h': href, 'k': 'app', 'c': a['c'], 'i': a['k'], 'w': t('Open', 'افتح') if a['k'] in p.WEB_APPS else when(p, a['k'])[1]})
    rows.append({'t': 'Draft AI', 's': t('Ask, write and plan', 'اسأل واكتب وخطّط'), 'h': p.web_app('draftai'), 'k': 'app', 'c': '#4F7BFF', 'i': 'draftai', 'w': t('Open', 'افتح')})
    rows.append({'t': t('Draft Fonts', 'الخطوط'), 's': t('Free Arabic and Latin fonts', 'خطوط عربي ولاتيني مجانية'), 'h': p.fonts(), 'k': 'app', 'c': '#7A5CFF', 'i': 'draftfonts', 'w': t('Open', 'افتح')})
    for tool in PDF_TOOLS:
        if tool[7]:
            rows.append({'t': t(tool[3], tool[4]), 's': 'PDFDraft · ' + t(tool[5], tool[6]),
                         'h': p.web_app('pdfdraft') + '#' + tool[0], 'k': 'pdf', 'c': '#FF5A4E', 'g': suite_icon(tool[2], 24)})
    for a in QD_ACTIONS:
        if a[4] and not a[0].startswith('pdf'):
            rows.append({'t': t(a[2], a[3]), 's': 'QuickDraft · ' + t(a[6], a[7]),
                         'h': p.href('create/') + '#' + a[0], 'k': 'quick', 'c': a[8], 'g': suite_icon(a[1], 24)})
    for label, href in [(t('EffectDraft website', 'موقع EffectDraft'), 'https://effectdraft.com/' + p.root), (t('Plans', 'الخطط'), p.href('plans/')),
                        (t('Community', 'المجتمع'), p.sub('community')), (t('Contact us', 'كلّمنا'), p.href('contact/')), (t('Preferences', 'التفضيلات'), p.account('preferences/')), (t('Sign-in and security', 'الدخول والأمان'), p.account('security/')),
                        (t('Your files', 'ملفاتك'), p.home('files/')), (t('Your apps', 'تطبيقاتك'), p.home('apps/')),
                        (t('Create', 'إنشاء'), p.href('create/')), (t('Benefits', 'المزايا'), p.home('benefits/')),
                        (t('Account settings', 'إعدادات الحساب'), p.account()), (t('Downloads', 'التنزيلات'), p.account('downloads/')),
                        (t('Help', 'المساعدة'), 'https://help.effectdraft.com/' + p.root),
                        (t('Learn', 'تعلّم'), p.href('learn/'))]:
        rows.append({'t': label, 's': 'EffectDraft', 'h': href, 'k': 'page', 'c': '#74AAFF'})
    return json.dumps(rows, ensure_ascii=False).replace('</', '<\\/')


def draft_icon(k, size):
    """App icon by key; EffectDraft Home is the EffectDraft Suite icon (owner: keep the original logo there).
    The animated E is only for the opening screen."""
    return suite_app_icon('effectdraft-suite' if k == 'home' else k, size)

def web_apps(p):
    """The apps in the top bar, in order: the web apps first, then the desktop apps people open most."""
    return [('home', 'EffectDraft Suite', p.home()), ('draftai', 'Draft AI', p.web_app('draftai')), ('quickdraft', 'QuickDraft', p.web_app('quickdraft')),
            ('fotodraft', 'FotoDraft', p.web_app('fotodraft')), ('pdfdraft', 'PDFDraft', p.web_app('pdfdraft')), ('draftfonts', p.t('Draft Fonts', 'الخطوط'), p.fonts()), ('assetdraft', 'AssetDraft', p.web_app('assetdraft')),
            ('filmdraft-pro', 'FilmDraft Pro', p.href('apps/filmdraft-pro/')),
            ('motiondraft-pro', 'MotionDraft Pro', p.href('apps/motiondraft-pro/')), ('vectordraft', 'VectorDraft', p.href('apps/vectordraft/'))]

def app_bar(p, active):
    """The top bar of every EffectDraft web app (Home, QuickDraft, PDFDraft, Draft Fonts). Only apps that run on the
    web sit in it (owner, 21 Dec 2026). The nine dots fold the strip away and bring it back (owner, 23 Dec 2026);
    ⋯ opens more web services, Customize (take apps off, put them back and drag them into order, in the strip itself) and all apps."""
    t = p.t
    web = web_apps(p)[:7]
    items = ''.join(f'<a class="ab-i{" on" if k == active else ""}" href="{h}" data-ab-app="{k}"{" aria-current=page" if k == active else ""}>{draft_icon(k, 24)}<span>{E(n)}</span></a>'
                    for k, n, h in web)
    exch = f'<span class="ab-xi">{suite_icon("market", 18)}</span>'
    dots = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="currentColor">' + ''.join(f'<circle cx="{x}" cy="{y}" r="2.3"/>' for y in (4, 11, 18) for x in (4, 11, 18)) + '</svg>'
    return f'''<nav class="ab ab-{active}" aria-label="{t("EffectDraft apps", "تطبيقات EffectDraft")}">
<button type="button" class="ab-grid" data-ab-fold aria-expanded="true" aria-label="{t("Hide the app strip", "اخفي شريط البرامج")}" title="{t("Hide the app strip", "اخفي شريط البرامج")}">{dots}</button>
<div class="ab-items">{items}<button type="button" class="ab-i more" data-ab-more aria-expanded="false" aria-label="{t("More", "المزيد")}"><span class="ab-dots">···</span></button>
</div>
<span class="ab-menu" data-ab-more-pop hidden role="menu"><a href="https://exchange.effectdraft.com/{p.root}">{exch}<span>Exchange</span></a><span class="ab-sep"></span>
<button type="button" data-ab-customize>{t("Customize the strip", "رتّب الشريط")}</button>
<a href="{p.home('apps/')}">{t("View all apps", "شوف كل التطبيقات")}</a></span><button type="button" class="ab-done" data-ab-done hidden>{t("Done", "تمام")}</button></nav>'''

def account_menu(p):
    t = p.t
    mi = lambda href, glyph, label, sub='': (f'<a class="edh-ami" href="{href}"><span class="edh-ami-ic">{suite_icon(glyph, 18)}</span>'
        f'<span class="edh-ami-t"><b>{label}</b>{f"<span>{sub}</span>" if sub else ""}</span></a>')
    return f'''<span class="edh-avwrap"><button type="button" class="edh-av" data-avbtn aria-haspopup="true" aria-expanded="false" aria-label="{t("Your account", "حسابك")}"><img data-esw="avatar" alt="" hidden><span data-esw="initial">E</span></button>
<span class="edh-avmenu" data-avmenu hidden role="menu">
<span class="edh-am-head"><span class="edh-av lg"><img data-esw="avatar" alt="" hidden><span data-esw="initial">E</span></span>
<span class="edh-am-id"><b data-me-name>{t("Your account", "حسابك")}</b><span data-me-email dir="ltr"></span><span class="edh-am-plan" data-me-plan>{t("Free with your account", "مجاني بحسابك")}</span></span></span>
<a class="edh-btn sm edh-am-manage" href="{p.account()}">{t("Manage your account", "إدارة حسابك")}</a>
<span class="edh-am-store" data-cloud-meter></span><span class="edh-am-sep"></span>
{mi(p.account('profile/'), 'user', t('Profile', 'الملف الشخصي'))}
{mi(p.account('preferences/'), 'palette', t('Preferences', 'التفضيلات'))}
{mi(p.home('apps/'), 'apps', t('Your apps', 'تطبيقاتك'), t('All 19, free', 'الـ 19 كلهم، مجانًا'))}
{mi(p.home('files/'), 'files', t('Files and storage', 'الملفات والتخزين'))}
{mi(p.home('benefits/'), 'star', t('Benefits', 'المزايا'))}
{mi(p.account('downloads/'), 'download', t('Downloads', 'التنزيلات'))}
<a class="edh-ami" href="https://effectdraft.com/{p.root}"><span class="edh-ami-ic">{SITE_MARK}</span><span class="edh-ami-t"><b>{t('EffectDraft website', 'موقع EffectDraft')}</b></span></a>
<span class="edh-am-sep"></span>
<a class="edh-ami" href="{p.other()}"><span class="edh-ami-ic">{suite_icon('type', 18)}</span><span class="edh-ami-t"><b>{t('العربية', 'English')}</b></span></a>
<button type="button" class="edh-ami danger" data-avout><span class="edh-ami-ic">{suite_icon('close', 18)}</span><span class="edh-ami-t"><b>{t('Sign out', 'تسجيل الخروج')}</b></span></button>
</span></span>'''

def help_and_bell(p):
    """Help menu and the notifications panel, the same in every web app."""
    t = p.t
    hi = lambda href, label: f'<a href="{href}">{label}</a>'
    return f'''<span class="hd-wrap"><button type="button" class="hd-ib" data-help aria-expanded="false" aria-label="{t("Help", "المساعدة")}" title="{t("Help", "المساعدة")}">{suite_icon("help", 20)}</button>
<span class="hd-menu" data-help-pop hidden role="menu">{hi("https://help.effectdraft.com/" + p.root, t("Get help", "اطلب مساعدة"))}{hi("https://community.effectdraft.com/" + p.root, t("Ask the community", "اسأل المجتمع"))}
<a href="#" data-whatsnew>{t("What\u2019s new", "الجديد")}</a>{hi(p.href("learn/"), t("Learn EffectDraft apps", "اتعلّم تطبيقات EffectDraft"))}{hi(p.href("contact/"), t("Contact us", "كلّمنا"))}
{hi(p.href("terms/"), t("Legal notices", "الإشعارات القانونية"))}{hi("https://status.effectdraft.com/" + p.root, t("EffectDraft status", "حالة EffectDraft"))}</span></span>
<span class="hd-wrap"><button type="button" class="hd-ib" data-notif aria-expanded="false" aria-label="{t("Notifications", "الإشعارات")}" title="{t("Notifications", "الإشعارات")}">{suite_icon("bell", 20)}</button>
<span class="hd-notif" data-notif-pop hidden><span class="hd-nh"><b>{t("Notifications", "الإشعارات")}</b><button type="button" class="hd-ib sm" data-notif-close aria-label="{t("Close", "اقفل")}">{suite_icon("close", 16)}</button></span>
<span class="hd-ne">{EMPTY_NOTIF}<span>{t("Activity and notifications will appear here.", "النشاط والإشعارات هتظهر هنا.")}</span></span></span></span>'''

EMPTY_NOTIF = ('<svg width="96" height="72" viewBox="0 0 96 72" fill="none" stroke="#8a8a8a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'
               '<path d="M6 6h52v34H30l-12 10V40H6z"/><path d="M18 18h28M18 28h18"/><path d="M70 36c-3-6-13-5-13 3 0 7 13 15 13 15s13-8 13-15c0-8-10-9-13-3z"/></svg>')
EMPTY_FILES = ('<svg width="150" height="120" viewBox="0 0 150 120" fill="none" stroke="#bdbdbd" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'
               '<rect x="6" y="36" width="44" height="34" rx="4"/><path d="M10 64l12-12 10 9 6-5 10 8"/><circle cx="38" cy="46" r="4"/>'
               '<circle cx="76" cy="66" r="24"/><path d="M76 54v24M64 66h24" stroke="#74AAFF"/><path d="M98 50h34l-8 8M115 50v34"/>'
               '<path d="M96 92l20 12 20-12-20-10z"/><path d="M96 100l20 12 20-12"/><path d="M8 90c0-8 14-12 24-8s16 14 6 18-30 0-30-10z"/>'
               '<circle cx="18" cy="96" r="2.5"/><circle cx="28" cy="98" r="2.5"/><path d="M112 4l20 20-30 30-14 4 4-14z"/></svg>')

WHATSNEW = {  # per web app: version, then (side label, title, text, picture, button, link) in both languages
    'pdfdraft': ('2', [(('New in PDFDraft', 'الجديد في PDFDraft'), ('Edit the words themselves', 'عدّل الكلام نفسه'),
                     ('Change any line on a page, turn a PDF into Word or Excel, read scans in Arabic, compare two versions, and lock a file with a password.', 'غيّر أي سطر في الصفحة، وحوّل الـ PDF لوورد أو إكسل، واقرأ الممسوح بالعربي، وقارن نسختين، واقفل الملف بكلمة سر.'), 'pdf-text', ('Edit the text', 'عدّل النص'), '#edit-text'),
                    (('Your PDFs, in your browser', 'ملفات PDF في متصفحك'), ('Every PDF tool, right here', 'كل أدوات PDF هنا'),
                     ('Merge, organize, sign and convert — your file stays on your computer while a tool works.', 'ادمج ورتّب ووقّع وحوّل — ملفك بيفضل على جهازك والأداة شغالة.'), 'pdf-merge', ('Merge PDFs', 'ادمج PDF'), '#merge'),
                    (('Pages in order', 'الصفحات بالترتيب'), ('Move, rotate and delete pages', 'حرّك ودوّر واحذف الصفحات'),
                     ('Put pages in the order you want and save a clean copy.', 'رتّب الصفحات زي ما تحب واحفظ نسخة نضيفة.'), 'pdf-organize', ('Organize pages', 'رتّب الصفحات'), '#organize'),
                    (('Text out of a PDF', 'الكلام من PDF'), ('Pull the words out', 'طلّع الكلام'),
                     ('Copy the text of any PDF, page by page.', 'انسخ كلام أي PDF، صفحة صفحة.'), 'pdf-text', ('PDF to text', 'PDF لنص'), '#extract-text')]),
    'quickdraft': ('1', [(('Design in the browser', 'صمّم في المتصفح'), ('Posts, flyers and thumbnails', 'بوستات وفلايرات وصور مصغّرة'),
                     ('Start from a template or a blank size, add text, photos and shapes, and download PNG, JPG or PDF.', 'ابدأ من قالب أو مقاس فاضي، أضف نص وصور وأشكال، ونزّل PNG أو JPG أو PDF.'), 'post', ('Start a design', 'ابدأ تصميم'), 'editor'),
                    (('Resize without stretching', 'غيّر المقاس من غير مط'), ('Change only the page', 'غيّر الصفحة بس'),
                     ('Resize can scale your design, or keep it exactly as it is.', 'تغيير المقاس ممكن يكبّر التصميم، أو يسيبه زي ما هو.'), 'resize', '', ''),
                    (('Quick actions', 'إجراءات سريعة'), ('Resize, crop and convert in one step', 'غيّر المقاس وقص وحوّل في خطوة'),
                     ('For a photo that just needs one change.', 'لصورة محتاجة تعديل واحد بس.'), 'crop', '', '')]),
    'draftai': ('3', [(('A real conversation', 'محادثة بجد'), ('Ask, then ask about the answer', 'اسأل، وبعدها اسأل عن الإجابة'),
                     ('Draft AI follows the whole conversation. The answer is written while you watch, and you can stop it, continue it or change your message.', 'Draft AI متابع المحادثة كلها. الإجابة بتتكتب قدامك، وتقدر توقّفها أو تكمّلها أو تعدّل رسالتك.'), 'ai', '', ''),
                    (('Pictures and files', 'صور وملفات'), ('Give it a picture, a PDF or a text file', 'اديله صورة أو PDF أو ملف نص'),
                     ('Add them from your device or your EffectDraft files, paste them, or drop them on the page.', 'ضيفهم من جهازك أو من ملفات EffectDraft، أو الصقهم، أو اسحبهم على الصفحة.'), 'pdf-text', '', ''),
                    (('Two models, side by side', 'نموذجين جنب بعض'), ('Compare, then continue from the better one', 'قارن، وكمّل من الأحسن'),
                     ('Turn on comparing in the settings, and pick the answer the conversation goes on from.', 'شغّل المقارنة من الإعدادات، واختار الإجابة اللي المحادثة تكمّل منها.'), 'post', '', '')]),
}

def whatsnew_json(p, app):
    if app not in WHATSNEW: return ''
    v, items = WHATSNEW[app]; t = p.t
    def href(h):
        if not h: return ''
        if h == 'editor': return p.web_app('quickdraft', 'editor')
        return h
    data = {'app': app, 'v': v, 'items': [{'t': t(*a), 'h': t(*b), 'p': t(*c), 'img': p.asset('img/actions/' + ('draft-ai-film' if img == 'ai' else img) + '.jpg'), 'film': p.asset('film/draft-ai-2.mp4') if img == 'ai' else '', 'cta': t(*cta) if cta else '', 'href': href(h)}
                                          for a, b, c, img, cta, h in items]}
    return '<script type="application/json" id="ed-whatsnew">' + json.dumps(data, ensure_ascii=False).replace('</', '<\\/') + '</script>'

APP_FAVICON = {'pdfdraft': 'pdfdraft', 'quickdraft': 'quickdraft', 'draftai': 'draftai', 'fotodraft': 'fotodraft'}

def page_frame(p, title, desc, shell, scripts, icon='', css=(), fx=False):
    """Every EffectDraft web app page. icon: the app whose icon is the tab's icon (PDFDraft shows PDFDraft's, …)."""
    h = head(p, title, desc, desc, css=('css/draftui.css', 'css/suite-web.css', 'css/appbar.css', 'css/hub.css', 'css/openings.css') + tuple(css))
    if icon: h = h.replace(f'<link rel="icon" href="{p.asset("brand/favicon.svg")}" type="image/svg+xml">', f'<link rel="icon" href="{p.asset("brand/app-" + icon + ".svg")}" type="image/svg+xml">', 1)
    body = (re.sub(r'<html ', '<html data-theme-lock="dark" ', h, count=1)
            .replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, nofollow">', 1)
            .replace('<body>', '<body class="edh-page">', 1)
            + shell + f'<script type="application/json" id="edh-index">{search_index(p)}</script>\n' + whatsnew_json(p, icon) + (fx_tag(p) if fx else '')
            + ''.join(f'<script src="{p.asset("js/" + sc)}"></script>\n' for sc in ('appbar.js', 'ui-kit.js') + tuple(scripts) + (('whatsnew.js',) if icon in WHATSNEW else ())) + '</body>\n</html>\n')
    write(p, body)

# what each page shows for the moment before it is ready: grey shapes in the places its parts will take
SKELETON = {'home': '<div class="sk-hero"><b></b><i></i></div><div class="sk-tabs">' + '<i></i>' * 5 + '</div><div class="sk-wide"></div><div class="sk-grid">' + '<i></i>' * 8 + '</div>',
            'apps': '<div class="sk-tabs">' + '<i></i>' * 5 + '</div><b class="sk-h"></b><div class="sk-grid">' + '<i></i>' * 8 + '</div>',
            'files': '<div class="sk-ring"></div>'}

def create_button(p):
    """The round Create button at the corner: it splits into four things to start, like drops of the same liquid."""
    t = p.t
    items = [(p.web_app('draftai'), t('Ask Draft AI', 'اسأل Draft AI'), 'M12 4l1.900 5.100L19 11l-5.100 1.900L12 18l-1.900-5.100L5 11l5.100-1.900zM18.500 16v4M16.500 18h4'),
             (p.web_app('pdfdraft'), t('Open a PDF', 'افتح PDF'), 'M7 3.500h7l4.500 4.500v12a.5.500 0 0 1-.5.500H7a.5.500 0 0 1-.5-.5V4a.5.500 0 0 1 .5-.5zM14 3.500V8h4.500M9.500 12.500h6M9.500 16h4'),
             (p.web_app('fotodraft'), t('Edit a photo', 'عدّل صورة'), 'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4.500 16.500l4.500-4.500 3.500 3.500 2.500-2.500 4.500 4.500M15.500 9.200v.01'),
             (p.web_app('quickdraft', 'editor'), t('Start a design', 'ابدأ تصميم'), 'M4 20l1-4L16.500 4.500a2.100 2.100 0 0 1 3 3L8 19zM14.500 6.500l3 3')]
    n = len(items)
    links = ''.join(f'<a class="goo-i" style="--k:{n - i}" href="{h}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="{d}"/></svg><span>{l}</span></a>' for i, (h, l, d) in enumerate(items))
    ink = '<i></i>' + ''.join(f'<i style="--k:{k}"></i>' for k in range(1, n + 1))
    return (f'<nav class="goo" data-goo aria-label="{t("Create", "إنشاء")}"><svg class="goo-defs" aria-hidden="true"><filter id="goo-melt"><feGaussianBlur in="SourceGraphic" stdDeviation="7" result="b"/><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9"/></filter></svg>'
            f'<div class="goo-ink" aria-hidden="true">{ink}</div>{links}<button type="button" class="goo-b" data-goo-btn aria-label="{t("Create", "إنشاء")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button></nav>')

def hub_shell(p, active, main, aside='', title=('', ''), desc='', scripts=('suite-web.js', 'cloud-files.js'), wide=False, bar='home'):
    """EffectDraft Home on the web, arranged like the web home of a creative suite (owner decision, 21 December 2026):
    the app bar; a header with the logo, a centred search, two pill buttons, help, notifications and the account;
    an icon rail (Home, Apps, Files, Benefits, Create); a rounded main panel and, on Home, a side column.
    The identity is EffectDraft's: the animated E, the white logo, Suite blue, our icons and fonts."""
    t = p.t
    desk = ''.join(f'<a class="edh-desk-i" href="{p.href("apps/" + a["k"] + "/")}">{suite_app_icon(a["k"], 30)}<span>{E(a["n"])}</span></a>' for a in APPS if a['k'] not in p.WEB_APPS)
    rail_item = lambda k, glyph, label, href, cls='': (f'<a class="eds-ri{" on" if active == k else ""}{cls}" href="{href}"{" aria-current=page" if active == k else ""}>'
                                               f'<span class="eds-rb">{suite_icon(glyph, 22)}</span><span class="eds-rl">{label}</span></a>')
    rail = (rail_item('home', 'home', t('Home', 'الرئيسية'), p.home()) + rail_item('apps', 'apps', t('Apps', 'التطبيقات'), p.home('apps/'))
            + rail_item('files', 'files', t('Files', 'الملفات'), p.home('files/')) + rail_item('benefits', 'star', t('Benefits', 'المزايا'), p.home('benefits/'), ' wide-only')
            + rail_item('create', 'sparkle', t('Create', 'إنشاء'), p.href('create/')))
    shell = f'''<div class="edh eds" id="main" data-signin="{p.account('signin/')}">
{opening(p, 'home' if bar == 'home' else bar, e_mark(112, 'edh-emark') if bar == 'home' else suite_app_icon(bar, 112), 'first' if bar == 'home' else '')}
{app_bar(p, bar)}
<header class="eds-top">{f'<a class="pd-brand" href="{p.web_app('quickdraft')}">{suite_app_icon("quickdraft", 28)}<span>QuickDraft</span></a>' if bar == 'quickdraft' else f'<a class="eds-logo" href="https://effectdraft.com/{p.root}" aria-label="{t("EffectDraft website", "موقع EffectDraft")}" title="{t("EffectDraft website", "موقع EffectDraft")}"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="132" height="18"></a>'}
<div class="edh-searchwrap eds-searchwrap"><label class="edh-search eds-search"><span class="edh-sic">{suite_icon("search", 18)}</span><input type="text" data-search autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="sp-list" placeholder="{t("Search EffectDraft", "دوّر في EffectDraft")}" aria-label="{t("Search EffectDraft", "دوّر في EffectDraft")}"></label>
<div class="edh-searchpop" id="sp-list" role="listbox" data-search-pop data-all="{p.href('create/')}" hidden></div><template>{"".join(f'<i data-spi="{k}">{suite_app_icon(k, 32)}</i>' for k in [a["k"] for a in APPS] + ["draftai", "draftfonts"])}</template></div>
<div class="eds-acts"><a class="eds-pill line" href="{p.home('benefits/')}">{t("Benefits", "المزايا")}</a>
<span class="edh-desk-wrap"><button type="button" class="eds-pill" data-desktop aria-expanded="false">{t("Desktop apps", "تطبيقات الكمبيوتر")}</button>
<span class="edh-desk" data-desk-pop hidden><span class="edh-desk-h">{suite_app_icon("effectdraft-suite", 36)}<span><b>EffectDraft Suite</b><span>{t("Installs and updates every app on Windows 11. Coming very soon.", "بيثبّت كل التطبيقات ويحدّثها على Windows 11. قريبًا جدًا.")}</span></span></span>
<span class="edh-desk-g">{desk}</span><a class="edh-popall" href="{p.home('apps/')}">{t("See all apps and what is coming", "شوف كل التطبيقات واللي جاي")}</a></span></span>
<span class="eds-div" aria-hidden="true"></span>{help_and_bell(p)}{account_menu(p)}</div></header>
<div class="eds-body"><nav class="eds-rail" aria-label="{t("Main", "الرئيسية")}">{rail}</nav>
<div class="eds-panels{" wide" if wide else ""}"><div class="sk sk-{active}" aria-hidden="true">{SKELETON.get(active, SKELETON["apps"])}</div><main class="edh-main eds-main">{main}</main>{aside}</div></div>{create_button(p) if active in ("home", "apps", "files", "create") else ""}</div>
'''
    page_frame(p, title[0] if p.L == 'en' else title[1], desc, shell, scripts, icon='quickdraft' if bar == 'quickdraft' else '')

def hub_tabs(items, attr='data-tab'):
    return '<div class="edh-tabs" role="tablist">' + ''.join(
        f'<button type="button" class="edh-tab{" on" if i == 0 else ""}" {attr}="{k}" aria-selected="{str(i == 0).lower()}" role="tab">{label}</button>' for i, (k, label) in enumerate(items)) + '</div>'

def hub_pills(items, attr):
    """Pill tabs with a coloured icon each (Benefits and Create)."""
    return '<div class="eds-pills" role="tablist">' + ''.join(
        f'<button type="button" class="eds-pt{" on" if i == 0 else ""}" {attr}="{k}" aria-selected="{str(i == 0).lower()}" role="tab">'
        + (f'<span class="eds-pti" style="color:{c}">{suite_icon(g, 18)}</span>' if g else '') + f'<span>{label}</span></button>'
        for i, (k, label, g, c) in enumerate(items)) + '</div>'

def hub_chip(k, glyph, label, on=False):
    return f'<button type="button" class="edh-chip{" on" if on else ""}" data-filter="{E(k)}" aria-pressed="{str(on).lower()}">{suite_icon(glyph, 18)}<span>{label}</span></button>'

QD_ACTIONS = [  # key, icon, en, ar, works now, tab, desc en, desc ar, colour
    ('resize', 'image', 'Resize image', 'غيّر مقاس الصورة', True, 'quick', 'Exact pixels, or a ready size for a post, story or thumbnail.', 'بكسلات بالظبط، أو مقاس جاهز لبوست أو ستوري أو صورة مصغّرة.', '#E4F25A'),
    ('crop', 'grid', 'Crop image', 'قص الصورة', True, 'quick', 'Square, portrait, story, wide or photo shape.', 'مربع، طولي، ستوري، عريض أو شكل صورة.', '#39C9D6'),
    ('convert', 'refresh', 'Convert image', 'حوّل الصورة', True, 'quick', 'PNG, JPG and WebP, with the quality you pick.', 'PNG وJPG وWebP، بالجودة اللي تختارها.', '#2FB983'),
    ('pdf-merge', 'pdf', 'Merge PDFs', 'ادمج ملفات PDF', True, 'pdf', 'Several PDFs into one file, in PDFDraft.', 'كذا ملف PDF في ملف واحد، في PDFDraft.', '#FF5A4E'),
    ('pdf-images', 'image', 'Images to PDF', 'صور إلى PDF', True, 'pdf', 'Turn pictures into one PDF, in PDFDraft.', 'حوّل الصور لـ PDF واحد، في PDFDraft.', '#F3743F'),
    ('pdf-organize', 'list', 'Organize PDF pages', 'رتّب صفحات PDF', True, 'pdf', 'Move, rotate and delete pages, in PDFDraft.', 'حرّك الصفحات ودوّرها واحذف منها، في PDFDraft.', '#D65BFF'),
    ('pdf-text', 'book', 'PDF to text', 'PDF لنص', True, 'pdf', 'Pull the words out of a PDF, in PDFDraft.', 'طلّع الكلام من PDF، في PDFDraft.', '#F0A34A'),
    ('removebg', 'sparkle', 'Remove background', 'شيل الخلفية', True, 'quick', 'Cut the subject out of the picture.', 'قص العنصر من الصورة.', '#9DB4FF'),
    ('gif', 'video', 'Convert to GIF', 'حوّل لـ GIF', False, 'quick', 'A short clip as a looping GIF.', 'مقطع قصير كـ GIF بيلف.', '#62E8C0'),
    ('trim', 'film', 'Trim video', 'قص الفيديو', False, 'quick', 'Keep the part you want, drop the rest.', 'خلّي الجزء اللي عايزه وشيل الباقي.', '#F0A34A'),
    ('post', 'palette', 'Social post', 'بوست سوشيال', True, 'templates', 'Start from a ready post layout.', 'ابدأ من تصميم بوست جاهز.', '#E86DB1'),
    ('flyer', 'type', 'Flyer', 'فلاير', True, 'templates', 'A one-page flyer, ready to print.', 'فلاير صفحة واحدة، جاهز للطباعة.', '#978DA7')]
PDF_ACT = {'pdf-merge': 'merge', 'pdf-images': 'images-to-pdf', 'pdf-organize': 'organize', 'pdf-text': 'extract-text'}

ART_APP = {'resize': 'quickdraft', 'crop': 'quickdraft', 'convert': 'quickdraft', 'removebg': 'fotodraft', 'gif': 'motiondraft-pro',
           'trim': 'filmdraft-pro', 'post': 'quickdraft', 'flyer': 'layoutdraft', 'ai': 'effectdraft-suite',
           'pdf-merge': 'pdfdraft', 'pdf-images': 'pdfdraft', 'pdf-organize': 'pdfdraft', 'pdf-text': 'pdfdraft'}

ACT_COPY = {  # Home "More ways to create": the words in the app's colour, then the rest
    'resize': (('Resize an image', ' to the exact size of a post or screen'), ('غيّر مقاس صورة', ' للمقاس المظبوط لأي بوست أو شاشة'), 'quickdraft', 'QuickDraft'),
    'crop': (('Crop an image', ' to a square, story or wide shape'), ('قص صورة', ' لمربع أو ستوري أو شكل عريض'), 'quickdraft', 'QuickDraft'),
    'convert': (('Convert images', ' between PNG, JPG and WebP'), ('حوّل الصور', ' بين PNG وJPG وWebP'), 'quickdraft', 'QuickDraft'),
    'pdf-merge': (('Merge PDFs', ' into one file, in the order you pick'), ('ادمج ملفات PDF', ' في ملف واحد بالترتيب اللي تختاره'), 'pdfdraft', 'PDFDraft'),
    'pdf-images': (('Turn photos into a PDF', ' in one step'), ('حوّل صورك لـ PDF', ' في خطوة واحدة'), 'pdfdraft', 'PDFDraft'),
    'pdf-organize': (('Organize PDF pages', ': move, rotate and delete'), ('رتّب صفحات PDF', ': حرّك ودوّر واحذف'), 'pdfdraft', 'PDFDraft'),
    'removebg': (('Remove the background', ' from a photo'), ('شيل الخلفية', ' من أي صورة'), 'fotodraft', 'FotoDraft'),
    'post': (('Design a social post', ' from a ready layout'), ('صمّم بوست سوشيال', ' من تصميم جاهز'), 'quickdraft', 'QuickDraft'),
}

def action_art(p, k):
    """The picture of a quick action: a real photo (CC0 / public domain, see assets/img/actions/CREDITS.txt)
    showing the result, the way the big suites show theirs."""
    if k == 'ai': return f'<video class="act-art" muted loop playsinline preload="none" poster="{p.asset("img/actions/draft-ai-film.jpg")}" data-film="{p.asset("film/draft-ai-2.mp4")}" width="960" height="600" aria-hidden="true" tabindex="-1"></video>'  # src3/film/ai.html
    return f'<img class="act-art" src="{p.asset("img/actions/" + k + ".jpg")}" alt="" loading="lazy" width="960" height="600">'

def qd_href(p, k):
    if k in ('post', 'flyer'): return f'{p.web_app('quickdraft', 'editor')}?template={k}'
    if k == 'removebg': return f'{p.web_app('fotodraft')}?do=removebg'
    return f'{p.web_app('pdfdraft')}#{PDF_ACT[k]}' if k in PDF_ACT else f'{p.href("create/")}#{k}'

def qd_card(p, k, glyph, en, ar, ok, tab='quick', den='', dar='', color='#74AAFF'):
    """A Create card: a big picture with the action's name under it."""
    t = p.t; later = t('Coming soon', 'قريبًا')
    inner = (f'<span class="cr-art">{action_art(p, k)}' + (f'<span class="cr-go"><span>{t("Open", "افتح")}</span></span>' if ok else '') + '</span>' +
             f'<span class="cr-cap"><span class="cr-t">{t(en, ar)}</span><span class="cr-note{" ok" if ok else ""}">{t("In your browser", "في المتصفح") if ok else later}</span></span>')
    if not ok:
        return f'<span class="cr-card" aria-disabled="true" title="{E(later)}">{inner}</span>'
    act = '' if k in PDF_ACT or k in ('post', 'flyer', 'removebg') else f' data-act="{k}"'
    return f'<a class="cr-card" href="{qd_href(p, k)}"{act}>{inner}</a>'

def mw_card(p, k, glyph, en, ar, ok, tab='quick', den='', dar='', color='#74AAFF'):
    """A 'More ways to create' card on Home, arranged like the reference: a small picture at the top corner,
    a sentence whose first words are in the app's colour, and the app's icon and name at the foot.
    The card carries a soft tint of the app's colour."""
    t = p.t; (hen, ren), (har, rar), app, app_name = ACT_COPY[k]
    tint = APP_TINT.get(app, '#74AAFF')
    inner = (f'<span class="mw-art">{action_art(p, k)}</span>'
             f'<span class="mw-t"><em style="color:{tint}">{t(hen, har)}</em>{t(ren, rar)}</span>'
             f'<span class="mw-app">{suite_app_icon(app, 22)}<span>{app_name}</span>'
             + ('' if ok else f'<i>{t("Coming soon", "قريبًا")}</i>') + '</span>')
    style = f' style="--mt:{tint}"'
    return f'<a class="mw-card" href="{qd_href(p, k)}"{style}>{inner}</a>' if ok else f'<span class="mw-card" aria-disabled="true"{style}>{inner}</span>'

APP_TINT = {'quickdraft': '#E4F25A', 'pdfdraft': '#FF7A6E', 'fotodraft': '#39C9D6'}

def eds_row(cards_html, title, view_all='', view_label=''):
    """A row of cards that scrolls sideways with an arrow at each end, and 'View all' on the right."""
    va = f'<a class="eds-va" href="{view_all}">{view_label}</a>' if view_all else ''
    return (f'<section class="edh-sec eds-rowsec"><div class="edh-sh"><h2>{title}</h2>{va}</div>'
            f'<div class="eds-rowwrap"><div class="eds-row" data-row>{cards_html}</div>'
            f'<button type="button" class="eds-arrow prev" data-row-prev aria-label="‹" hidden>{suite_icon("chevronDown", 20)}</button>'
            f'<button type="button" class="eds-arrow next" data-row-next aria-label="›">{suite_icon("chevronDown", 20)}</button></div></section>')

def ai_box(p):
    """Draft AI on Home, arranged like the prompt box of the big suites: a picture box at the start, the prompt,
    then a row of choices (what to make, model, length, more) and Generate. The models come from /api/ai/models."""
    t = p.t; later = t('Coming soon', 'قريبًا')
    dd = lambda key, label, pop, extra='': (f'<span class="ai-dd"><button type="button" class="ai-ch" data-dd="{key}" aria-expanded="false"{extra}>{label}{suite_icon("chevronDown", 14)}</button>'
                                            f'<span class="ai-pop" data-dd-pop="{key}" hidden>{pop}</span></span>')
    opt = lambda attr, val, label, on=False, sub='': (f'<button type="button" class="ai-opt{" on" if on else ""}" {attr}="{val}" role="menuitemradio" aria-checked="{str(on).lower()}">'
                                                     f'<span class="ai-ck">✓</span><span class="ai-ot">{label}{f"<small>{sub}</small>" if sub else ""}</span></button>')
    kinds = (opt('data-ai-kind', 'text', t('Text', 'نص'), True)
             + f'<span class="ai-opt off" aria-disabled="true"><span class="ai-ck"></span><span class="ai-ot">{t("Image", "صورة")}<small>{later}</small></span></span>'
             + f'<span class="ai-opt off" aria-disabled="true"><span class="ai-ck"></span><span class="ai-ot">{t("Video", "فيديو")}<small>{later}</small></span></span>')
    length = (opt('data-ai-len', 'auto', t('Auto', 'تلقائي'), True) + opt('data-ai-len', 'short', t('Short', 'قصير'))
              + opt('data-ai-len', 'detailed', t('Detailed', 'مفصّل')))
    starters = [(t("Write a 30-second FilmDraft Pro script about ", "اكتب سكريبت 30 ثانية لـ FilmDraft Pro عن "), t("FilmDraft script", "سكريبت FilmDraft")),
                (t("Summarise this text: ", "لخّص النص ده: "), t("Summarise a text", "لخّص نص")),
                (t("Write Arabic captions for a photo of ", "اكتب كابشن عربي لصورة عن "), t("Photo captions", "كابشن لصورة")),
                (t("Help me organise this PDF: ", "ساعدني أرتب الـ PDF ده: "), t("Organise a PDF", "رتّب PDF"))]
    more = (f'<span class="ai-ph">{t("Answer in", "لغة الرد")}</span>' + opt('data-ai-lang', 'auto', t('The language I write in', 'نفس لغة كلامي'), True)
            + opt('data-ai-lang', 'ar', 'العربية') + opt('data-ai-lang', 'en', 'English')
            + f'<span class="ai-ph">{t("Start from", "أمثلة جاهزة")}</span>'
            + ''.join(f'<button type="button" class="ai-opt" data-ai-starter="{E(s)}"><span class="ai-ck"></span><span class="ai-ot">{l}</span></button>' for s, l in starters))
    return f'''<div class="ai-box" id="draft-ai" data-ai data-app="{p.web_app('draftai')}">
<span class="ai-upwrap"><button type="button" class="ai-up" data-ai-up aria-haspopup="true" aria-expanded="false" title="{t("Add a picture for Draft AI to read", "أضف صورة يقراها Draft AI")}">
<span class="ai-upin" data-ai-upempty>{suite_icon("image", 26)}<span>{t("Upload image", "ارفع صورة")}</span></span>
<span class="ai-upimg" data-ai-upfull hidden><img alt="" data-ai-thumb><span class="ai-upx" data-ai-clear role="button" tabindex="0" aria-label="{t("Remove the picture", "شيل الصورة")}">{suite_icon("close", 14)}</span></span></button><span class="ai-upmenu" data-ai-upmenu hidden role="menu"><input type="file" accept="image/png,image/jpeg,image/webp" data-ai-image hidden>
<button type="button" data-ai-from="device"><span class="ai-ui">{suite_icon("upload", 20)}</span><span>{t("Your device", "جهازك")}</span></button>
<button type="button" data-ai-from="cloud"><span class="ai-ui">{suite_app_icon("effectdraft-suite", 28)}</span><span>{t("EffectDraft Files", "ملفات EffectDraft")}<small>{t("Includes your 500 MB of cloud files", "فيها ملفاتك السحابية الـ 500MB")}</small></span></button>
<span class="ai-pick" data-ai-pick hidden></span></span></span>
<div class="ai-main"><label class="ai-lbl" for="ai-prompt">{t("Prompt", "اكتب فكرتك")}</label>
<textarea id="ai-prompt" data-ai-prompt maxlength="60000" rows="2" placeholder="{t("Describe what you want to make", "مثلًا: سكريبت إعلان 30 ثانية عن القهوة")}"></textarea>
<div class="ai-bar">{dd("kind", f'<span data-ai-kindlabel>{t("Text", "نص")}</span>', kinds, ' class="ai-ch box"')}
{dd("model", '<span class="ai-mdot" data-ai-mdot></span><span data-ai-mlabel>Auto</span>', '<span data-ai-models></span>')}
{dd("len", f'{suite_icon("list", 16)}<span data-ai-lenlabel>{t("Length", "الطول")}</span>', length)}
{dd("more", f'{suite_icon("sort", 16)}<span>{t("More", "المزيد")}</span>', more)}
<button type="button" class="ai-gen" data-ai-send>{suite_icon("sparkle", 18)}<span>{t("Generate", "إنشاء")}</span></button></div></div></div>
<p class="ai-note" data-ai-meta>{t("Free models, 20 answers a day", "نماذج مجانية، 20 إجابة في اليوم")}</p>'''

def ai_result(p):
    return '<section class="ai-res" data-ai-result hidden aria-live="polite"></section>'

def suite_home(L):
    """Home (effectdraft.com/home/), in the arrangement the owner approved on 21 Dec and asked back on 23 Dec 2026: the prompt,
    the tabs, the apps card and More ways to create, with the promo and Recent files in a column of their own."""
    p = Page(L, 'home/'); t = p.t
    tabs = [('all', t('Featured', 'مميز')), ('ai', 'Draft AI'), ('Photo', t('Imaging', 'صور')), ('Video and audio', t('Video', 'فيديو')),
            ('Graphic design', t('Design', 'تصميم')), ('Documents and PDF', t('Document', 'مستندات')), ('3D', '3D')]
    cat_of = {k: en for en, ar, ks in SUITE_CATS for k in ks}
    tiles = ''.join(f'<a class="edh-mini" href="{p.href("apps/" + a["k"] + "/")}" data-cat="{E(cat_of[a["k"]])}">{suite_app_icon(a["k"], 36)}<span class="nw">{E(a["n"])}</span></a>' for a in APPS)
    more_ways = ''.join(mw_card(p, *a) for a in QD_ACTIONS if a[0] in ('resize', 'pdf-merge', 'crop', 'pdf-images', 'convert', 'pdf-organize', 'removebg', 'post'))
    main = f'''
<section class="eds-hero"><h1 class="eds-hh">{t("Make. Edit. Share.", "اعمل. عدّل. شارك.")}</h1>{ai_box(p)}</section>
{ai_result(p)}
{hub_tabs(tabs)}
<section class="eds-cc" data-cc><div class="eds-cch"><span class="eds-ccic">{suite_app_icon("effectdraft-suite", 40)}</span><div class="eds-cct"><b>{t("Your EffectDraft apps", "برامجك من EffectDraft")}</b><span>{t("EffectDraft Suite installs and updates them, or", "EffectDraft Suite بيثبّتها ويحدّثها، أو")} <a href="{p.home("apps/")}">{t("view all apps", "شوف كل التطبيقات")}</a>.</span></div>
<button type="button" class="eds-pill" disabled>{t("Coming very soon", "قريبًا جدًا")}</button>
<button type="button" class="hd-ib eds-chev" data-cc-toggle aria-expanded="false" aria-label="{t("Show the apps", "اعرض التطبيقات")}">{suite_icon("chevronDown", 20)}</button></div>
<div class="edh-minis" data-minis hidden>{tiles}</div></section>
<section class="edh-sec"><div class="edh-sh"><h2>{t("More ways to create", "ابدأ شغل جديد")}</h2><a class="eds-va" href="{p.href("create/")}">{t("View all", "شوف الكل")}</a></div><div class="mw-grid">{more_ways}</div></section>
'''
    aside = f'''<aside class="eds-aside">
<div class="eds-promo" data-promo><span class="eds-promo-h">{suite_app_icon("effectdraft-suite", 24)}<b>{t("Every app. Free.", "كل التطبيقات. مجانًا.")}</b>
<button type="button" class="eds-x" data-promo-close aria-label="{t("Close", "اقفل")}">{suite_icon("close", 14)}</button></span>
<span class="eds-promo-t">{t("Apps for video, motion, photo, design, documents and 3D, with one free account.", "فيديو وموشن وصور وتصميم ومستندات و3D، بحساب مجاني واحد.")}</span>
<a class="eds-pill sm" href="{p.home("apps/")}">{t("View all apps", "شوف كل التطبيقات")}</a></div>
<div class="eds-recent" data-cloud><div class="edh-sh"><h2>{t("Recent files", "الملفات الأخيرة")}</h2><label class="hd-ib" title="{t("Add a file", "أضف ملف")}">{suite_icon("plus", 22)}<input type="file" multiple data-cloud-upload hidden></label></div>
<div class="eds-rtools"><select class="fl-sel" data-cloud-type aria-label="{t("File type", "نوع الملف")}"><option value="all">{t("All", "الكل")}</option><option value="pdf">PDF</option><option value="image">{t("Images", "صور")}</option><option value="other">{t("Other", "غير كده")}</option></select>
<span class="eds-rt-r"><button type="button" class="hd-ib sm" data-cloud-viewbtn="list" aria-label="{t("List view", "عرض قائمة")}">{suite_icon("list", 18)}</button><a class="hd-ib sm" href="{p.home("files/")}" aria-label="{t("Your files", "ملفاتك")}">{suite_icon("files", 18)}</a></span></div>
<p class="edh-muted" data-cloud-status role="status"></p>
<div data-cloud-list="recent" data-view="grid" data-limit="12"></div></div></aside>'''
    hub_shell(p, 'home', main, aside, title=('Home — EffectDraft Suite', 'الرئيسية — EffectDraft Suite'), desc=t('Your EffectDraft home.', 'صفحتك الرئيسية في EffectDraft.'),
              scripts=('suite-web.js', 'cloud-files.js', 'ai-core.js', 'drafting.js', 'draft-ai.js'))

def suite_web(L):
    """Apps (effectdraft.com/home/apps/): chips with icons, then cards three across."""
    p = Page(L, 'home/apps/'); t = p.t
    later = t('Coming soon', 'قريبًا'); on_web = ('quickdraft', 'fotodraft', 'pdfdraft')
    cat_of = {k: en for en, ar, ks in SUITE_CATS for k in ks}
    chips = (hub_chip('all', 'apps', t('All apps', 'كل التطبيقات'), True) + hub_chip('yours', 'star', t('Your apps', 'تطبيقاتك'))
             + hub_chip('Photo', 'image', t('Imaging', 'صور')) + hub_chip('Video and audio', 'video', t('Video', 'فيديو'))
             + hub_chip('Graphic design', 'palette', t('Design', 'تصميم')) + hub_chip('Documents and PDF', 'pdf', t('Document', 'مستندات'))
             + hub_chip('3D', 'cube', '3D') + hub_chip('UI and UX', 'laptop', t('UI and UX', 'واجهات')) + hub_chip('Utilities', 'library', t('Utilities', 'أدوات')))
    def card(a):
        k = a['k']; first = k == 'filmdraft-pro'
        d = t(APP[k]['d'][0], APP[k]['d'][1]) if k in APP else a['desc']
        where = t('Web and desktop', 'ويب وكمبيوتر') if k in on_web else t('Desktop', 'كمبيوتر')
        if k in on_web:
            btns = (f'<a class="eds-pill line sm" href="{p.href("apps/" + k + "/")}">{t("Details", "التفاصيل")}</a>'
                    f'<a class="eds-pill blue sm" href="{p.web_app(k)}">{t("Open", "افتح")}</a>')
        else:
            why = t('Coming very soon, with EffectDraft Suite', 'قريبًا جدًا، مع EffectDraft Suite') if first else later
            btns = (f'<span class="eds-soon">{why}</span>'
                    f'<button type="button" class="eds-pill blue sm" disabled data-get="win" data-app="{k}" data-app-name="{E(a["n"])}" title="{E(why)}">{t("Install", "تثبيت")}</button>')
        menu = (f'<span class="hd-wrap"><button type="button" class="hd-ib sm" data-dd="app-{k}" aria-expanded="false" aria-label="{E(t("More for ", "أكتر لـ ") + a["n"])}">{suite_icon("more", 18)}</button>'
                f'<span class="ap-menu" data-dd-pop="app-{k}" hidden><a href="{p.href("apps/" + k + "/")}">{t("View product details", "تفاصيل التطبيق")}</a>'
                f'<a href="{p.href("learn/")}">{t("Learn", "اتعلّم")}</a><a href="https://help.effectdraft.com/{p.root}">{t("Help", "المساعدة")}</a></span></span>')
        return (f'<article class="ap-card" data-cat="{E(cat_of[k])}" data-name="{E(a["n"].lower())}"><div class="ap-h">{suite_app_icon(k, 40)}<div><b>{E(a["n"])}</b><span>{where}</span></div>{menu}</div>'
                f'<p>{E(d)}</p><a class="ap-ul" href="{p.href("apps/" + k + "/")}">{t("View product details", "تفاصيل التطبيق")}</a>'
                f'<div class="ap-f">{btns}</div></article>')
    order = sorted(APPS, key=lambda a: (a['k'] not in on_web, a['k'] != 'filmdraft-pro'))
    main = f'''
<div class="edh-chips ap-chips">{chips}</div>
<section class="edh-sec"><div class="edh-sh"><h2>{t("Featured apps to try", "تطبيقات مميزة تجرّبها")}</h2></div>
<div class="ap-grid" data-applist><article class="ap-card ap-all run-edge">{suite_app_icon("effectdraft-suite", 36)}<b>{t("Every app is in your account", "كل البرامج في حسابك")}</b><p>{t("All 19 apps are yours. No card, no contract, no trial that runs out.", "الـ 19 برنامج كلهم ليك. من غير كارت ولا عقد ولا تجربة بتخلص.")}</p><div class="ap-f"><a class="eds-pill blue sm" href="{p.account("plan/")}">{t("See what you get", "شوف المزايا")}</a></div></article>{"".join(card(a) for a in order)}</div>
<div class="edh-empty" data-empty hidden>{suite_icon("star", 40)}<b>{t("No apps here yet", "لسه مفيش تطبيقات هنا")}</b><span>{t("Apps you install with EffectDraft Suite show up here.", "التطبيقات اللي بتثبّتها بـ EffectDraft Suite هتظهر هنا.")}</span></div></section>
'''
    hub_shell(p, 'apps', main, title=('Apps — EffectDraft Suite', 'التطبيقات — EffectDraft Suite'), desc=t('Every EffectDraft app.', 'كل تطبيقات EffectDraft.'), wide=True)

def files_toolbar(p, placeholder):
    t = p.t
    return f'''<div class="fl-tools"><select class="fl-sel" data-cloud-type aria-label="{t("File type", "نوع الملف")}"><option value="all">{t("All types", "كل الأنواع")}</option><option value="pdf">PDF</option><option value="image">{t("Images", "صور")}</option><option value="other">{t("Other", "غير كده")}</option></select>
<span class="fl-r"><label class="fl-search">{suite_icon("search", 18)}<input type="search" data-cloud-q placeholder="{placeholder}" aria-label="{placeholder}"></label>
<button type="button" class="hd-ib" data-cloud-sort aria-label="{t("Sort: newest first", "الترتيب: الأحدث الأول")}" title="{t("Sort", "ترتيب")}">{suite_icon("sort", 20)}</button>
<button type="button" class="hd-ib" data-cloud-viewbtn="grid" aria-label="{t("Change view", "غيّر العرض")}" title="{t("Change view", "غيّر العرض")}">{suite_icon("list", 20)}</button></span></div>'''

def suite_files(L):
    """Files (account.effectdraft.com/files/): your 500 MB, through /api/cloud/files."""
    p = Page(L, 'home/files/'); t = p.t; later = t('Coming soon', 'قريبًا')
    sub = lambda k, glyph, label, on=False: (f'<button type="button" class="fl-si{" on" if on else ""}" data-files-tab="{k}" aria-pressed="{str(on).lower()}">{suite_icon(glyph, 20)}<span>{label}</span></button>')
    off = lambda glyph, label: f'<span class="fl-si" aria-disabled="true" title="{E(later)}">{suite_icon(glyph, 20)}<span>{label}</span></span>'
    pane = lambda k, title, hidden=False: (f'<div class="fl-pane" data-files-pane="{k}"{" hidden" if hidden else ""}><div class="fl-head"><h1 class="eds-h1">{title}</h1>'
        f'<label class="fl-add">{suite_icon("plus", 20)}<span>{t("Add", "أضف")}</span><input type="file" multiple data-cloud-upload hidden></label></div>'
        f'{files_toolbar(p, t("Search…", "دوّر…"))}<div data-cloud-list="{"all" if k == "all" else k}" data-view="list" data-empty-art="1"></div></div>')
    launch = ''.join(f'<a href="{h}">{draft_icon(k, 22)}<span>{n}</span></a>' for k, n, h in web_apps(p)[1:7])
    main = f'''
<div class="fl" data-cloud><nav class="fl-sub" aria-label="{t("Files", "الملفات")}">
{sub("all", "files", t("Your files", "ملفاتك"), True)}{sub("shared", "people", t("Shared with you", "متشارك معاك"))}{sub("starred", "star", t("Starred", "المميزة بنجمة"))}
{off("library", t("Libraries", "المكتبات"))}{off("history", t("Draft AI history", "سجل Draft AI"))}{off("link", t("Review links", "روابط المراجعة"))}{off("trash", t("Deleted", "المحذوف"))}
<span class="fl-foot"><span class="hd-wrap"><button type="button" class="fl-launch" data-dd="launch" aria-expanded="false">{t("Launch more", "افتح المزيد")}{suite_icon("chevronDown", 16)}</button>
<span class="fl-lpop" data-dd-pop="launch" hidden>{launch}</span></span><span class="fl-used" data-cloud-used>—</span></span></nav>
<div class="fl-main"><p class="edh-muted" data-cloud-status role="status"></p>
{pane("all", t("Your files", "ملفاتك"))}{pane("shared", t("Shared with you", "متشارك معاك"), True)}{pane("starred", t("Starred", "المميزة بنجمة"), True)}</div></div>
'''
    hub_shell(p, 'files', main, title=('Files — EffectDraft Suite', 'الملفات — EffectDraft Suite'), desc=t('Your EffectDraft files.', 'ملفاتك في EffectDraft.'), wide=True)

def suite_benefits(L, path='home/benefits/'):
    """Benefits: what a free EffectDraft account includes, with real links only."""
    p = Page(L, path); t = p.t
    pills = [('foryou', t('For you', 'ليك'), 'star', '#74AAFF'), ('essentials', t('Creative essentials', 'الأساسيات الإبداعية'), 'sparkle', '#E4F25A'),
             ('learn', t('Learn and grow', 'اتعلّم واتطوّر'), 'book', '#2FB983'), ('community', t('Community', 'المجتمع'), 'people', '#D65BFF')]
    feat = lambda pane, kick, ti, li, href, btn, art: (f'<article class="eds-feat" data-bpane="{pane}"><div class="eds-feat-t"><span class="eds-kick">{kick}</span><b>{ti}</b><p>{li}</p>'
                                                       f'<a class="eds-pill sm" href="{href}">{btn}</a></div><div class="eds-feat-a">{art}</div></article>')
    ess = lambda pane, icon, name, ti, href, pop=False: (f'<a class="eds-ess" data-bpane="{pane}" href="{href}"><span class="eds-ess-h">{icon}'
                                                         + (f'<span class="eds-popular">{t("Popular", "الأكثر استخدامًا")}</span>' if pop else '') + f'</span>'
                                                         f'<span class="eds-kick">{name}</span><b>{ti}</b></a>')
    tilebox = lambda keys: '<span class="eds-art">' + ''.join(suite_app_icon(k, 64) for k in keys) + '</span>'
    main = f'''
<div class="eds-bhead"><div><h1 class="eds-h1">{t("Your account benefits", "مزايا حسابك")}</h1>
<p class="eds-lead">{t("Apps, tools, storage, fonts and learning included with your free account.", "تطبيقات وأدوات وتخزين وخطوط وتعلّم، كلها جوه حسابك المجاني.")}</p></div>
<span class="eds-member">{suite_icon("star", 16)}<b>{t("Free account", "حساب مجاني")}</b> · <a href="{p.home("apps/")}">{t("View your apps", "شوف تطبيقاتك")}</a></span></div>
{hub_pills(pills, 'data-bpill')}
<section class="edh-sec"><div class="edh-sh"><h2>{t("Featured benefits", "مزايا مميزة")}</h2></div><div class="eds-feats">
{feat("foryou learn", "EffectDraft Learn", t("Build your skills, step by step", "طوّر مهاراتك خطوة بخطوة"), t("Short lessons for every app, in Arabic and English.", "دروس قصيرة لكل تطبيق، بالعربي والإنجليزي."), p.href("learn/"), t("Get started", "ابدأ"), tilebox(("filmdraft-pro", "fotodraft", "motiondraft-pro", "vectordraft")))}
{feat("foryou essentials", "PDFDraft", t("Every PDF tool in your browser", "كل أدوات PDF في متصفحك"), t("Merge, split, organize, sign and convert, with nothing uploaded to run a tool.", "ادمج وقسّم ورتّب ووقّع وحوّل، من غير ما ترفع حاجة عشان الأداة تشتغل."), p.web_app('pdfdraft'), t("Open PDFDraft", "افتح PDFDraft"), tilebox(("pdfdraft", "documentdraft", "layoutdraft", "draftfonts")))}</div></section>
<section class="edh-sec"><div class="edh-sh"><h2>{t("Creative essentials", "الأساسيات الإبداعية")}</h2><a class="eds-va" href="{p.home("apps/")}">{t("View all", "شوف الكل")}</a></div><div class="eds-esss">
{ess("foryou essentials", suite_app_icon("effectdraft-suite", 48), "Draft AI", t("20 free answers a day from free models", "20 إجابة مجانية في اليوم من نماذج مجانية"), p.home() + "#draft-ai", True)}
{ess("foryou essentials", suite_app_icon("assetdraft", 48), t("Cloud files", "ملفات السحابة"), t("500 MB for PDFs, images and projects", "500MB لملفات PDF والصور والمشاريع"), p.home("files/"))}
{ess("foryou essentials", suite_app_icon("draftfonts", 48), t("Draft Fonts", "الخطوط"), t("Font families and packs, Arabic included", "عائلات وباقات خطوط، والعربي منها"), p.fonts(), True)}
{ess("essentials", suite_app_icon("quickdraft", 48), "QuickDraft", t("Resize, crop and convert in one step", "غيّر المقاس وقص وحوّل في خطوة واحدة"), p.web_app('quickdraft'))}</div></section>
<section class="edh-sec"><div class="edh-sh"><h2>{t("Learn and community", "تعلّم ومجتمع")}</h2></div><div class="eds-esss">
{ess("learn", suite_app_icon("documentdraft", 48), t("Help", "المساعدة"), t("Answers for every app", "إجابات لكل تطبيق"), "https://help.effectdraft.com/" + p.root)}
{ess("learn community", suite_app_icon("interfacedraft", 48), t("Community", "المجتمع"), t("Ask and share with others", "اسأل وشارك مع غيرك"), "https://community.effectdraft.com/" + p.root)}
{ess("community", suite_app_icon("materialdraft", 48), "Exchange", t("Add-ons for the apps", "إضافات للتطبيقات"), "https://exchange.effectdraft.com/" + p.root)}
{ess("learn community", suite_app_icon("layoutdraft", 48), t("Blog", "المدونة"), t("What is new at EffectDraft", "الجديد في EffectDraft"), "https://blog.effectdraft.com/" + p.root)}</div></section>
'''
    hub_shell(p, 'benefits', main, title=('Benefits — EffectDraft Suite', 'المزايا — EffectDraft Suite'), desc=t('What your free EffectDraft account includes.', 'اللي حساب EffectDraft المجاني بتاعك فيه.'), wide=True)

def suite_discover(L):
    suite_benefits(L, 'home/discover/')

def quickdraft_web(L, path='create/'):
    """Create (effectdraft.com/create/, also /quickdraft/): 'Explore new ways to create', pill tabs with a coloured
    icon each, and rows of big pictures with the name under each. The QuickDraft actions run on a canvas in the
    browser; nothing is uploaded. Signed-in only, free."""
    p = Page(L, path); t = p.t
    pills = [('all', t('Featured', 'مميز'), '', ''), ('ai', 'Draft AI', 'sparkle', '#74AAFF'), ('quick', t('Quick actions', 'إجراءات سريعة'), 'refresh', '#2FB983'),
             ('templates', t('Templates', 'قوالب'), 'plus', '#9DB4FF'), ('pdf', 'PDF', 'pdf', '#FF5A4E')]
    va = t("View all", "شوف الكل")
    row = lambda tab, title, keys, href='': f'<div data-ctabk="{tab}">' + eds_row(''.join(qd_card(p, *a) for a in QD_ACTIONS if a[0] in keys), title, href, va) + '</div>'
    presets = [('', t('Custom', 'مخصص')), ('1080x1080', t('Square post · 1080 × 1080', 'بوست مربع · 1080 × 1080')), ('1080x1350', t('Portrait post · 1080 × 1350', 'بوست طولي · 1080 × 1350')),
               ('1080x1920', t('Story or reel · 1080 × 1920', 'ستوري أو ريل · 1080 × 1920')), ('1280x720', t('Video thumbnail · 1280 × 720', 'صورة فيديو مصغّرة · 1280 × 720')), ('1920x1080', 'Full HD · 1920 × 1080')]
    ratios = [('1:1', t('Square 1:1', 'مربع 1:1')), ('4:5', t('Portrait 4:5', 'طولي 4:5')), ('9:16', t('Story 9:16', 'ستوري 9:16')), ('16:9', t('Wide 16:9', 'عريض 16:9')), ('3:2', t('Photo 3:2', 'صورة 3:2'))]
    ai_card = (f'<a class="cr-card" href="{p.home()}#draft-ai"><span class="cr-art">{action_art(p, "ai")}'
               f'</span><span class="cr-cap"><span class="cr-t">{t("Ask Draft AI", "اسأل Draft AI")}</span><span class="cr-note ok">{t("Free models", "نماذج مجانية")}</span></span></a>')
    main = f'''
<div class="qd-head"><h1 class="eds-h1 big">{t("Explore new ways to create", "اكتشف طرق جديدة للإنشاء")}</h1>
<a class="eds-pill blue" href="{p.web_app('quickdraft', 'editor')}">{suite_icon("plus", 18)}{t("Start a design", "ابدأ تصميم")}</a></div>
{hub_pills(pills, 'data-ctab')}
{row("quick", t("Edit your images in one step", "عدّل صورك في خطوة واحدة"), ("resize", "crop", "convert", "removebg"))}
<div data-ctabk="ai">{eds_row(ai_card, t("Try Draft AI", "جرّب Draft AI"), p.home() + "#draft-ai", va)}</div>
{row("pdf", t("PDF in your browser", "PDF في متصفحك"), ("pdf-merge", "pdf-images", "pdf-organize", "pdf-text"), p.web_app('pdfdraft'))}
{row("quick", t("Video and motion", "فيديو وموشن"), ("gif", "trim"))}
{row("templates", t("Start from a template", "ابدأ من قالب"), ("post", "flyer"))}
<section class="qd-tool" data-tool hidden>
<div class="edh-sh"><h2 data-tool-title></h2><button type="button" class="hd-ib" data-close aria-label="{t("Close", "اقفل")}">{suite_icon("close", 18)}</button></div>
<label class="qd-drop" data-drop><input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp,image/avif" data-file hidden>
<span class="qd-ic">{suite_icon("upload", 22)}</span><b>{t("Drop an image here, or browse", "اسحب صورة هنا، أو اختار من جهازك")}</b><span class="edh-muted">PNG · JPG · WebP · GIF · AVIF</span></label>
<div class="qd-work" data-work hidden>
<div class="qd-prev"><canvas data-canvas></canvas></div>
<div class="qd-opts">
<div data-opt="resize"><label class="qd-l">{t("Size", "المقاس")}<select class="qd-in" data-preset>{"".join(f'<option value="{v}">{E(n)}</option>' for v, n in presets)}</select></label>
<div class="qd-two"><label class="qd-l">{t("Width", "العرض")}<input class="qd-in" type="number" min="1" max="12000" data-w></label><label class="qd-l">{t("Height", "الارتفاع")}<input class="qd-in" type="number" min="1" max="12000" data-h></label></div>
<label class="qd-chk"><input type="checkbox" data-lock checked> {t("Keep proportions", "حافظ على النسبة")}</label></div>
<div data-opt="crop"><span class="qd-l">{t("Shape", "الشكل")}</span><div class="qd-chips">{"".join(f'<button type="button" class="edh-chip sm{" on" if i == 0 else ""}" data-ratio="{v}" aria-pressed="{str(i == 0).lower()}"><span>{E(n)}</span></button>' for i, (v, n) in enumerate(ratios))}</div></div>
<div data-opt="all"><label class="qd-l">{t("Save as", "احفظ كـ")}<select class="qd-in" data-fmt><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label>
<label class="qd-l" data-qwrap><span>{t("Quality", "الجودة")} <span data-qval>90</span>%</span><input type="range" min="40" max="100" value="90" data-q></label></div>
<p class="edh-muted" data-info></p>
<div class="qd-btns"><button type="button" class="edh-btn pri" data-dl>{suite_icon("download", 16)}{t("Download", "نزّل")}</button>
<button type="button" class="edh-btn ghost" disabled title="{t("The QuickDraft editor is coming soon", "محرر QuickDraft قريبًا")}">{t("Open in editor", "افتح في المحرر")}</button>
<button type="button" class="edh-btn ghost" data-again>{t("Another image", "صورة تانية")}</button></div>
</div></div></section>
'''
    hub_shell(p, 'create', main, title=('Create — QuickDraft', 'إنشاء — QuickDraft'), desc=t('QuickDraft quick actions: resize, crop and convert images in your browser, free with an EffectDraft account.', 'إجراءات QuickDraft السريعة: غيّر مقاس الصور وقصها وحوّلها في المتصفح، مجانًا بحساب EffectDraft.'),
              scripts=('suite-web.js', 'cloud-files.js', 'quickdraft.js'), wide=True, bar='quickdraft' if path == 'quickdraft/' else 'home')

def ai_studio(L):
    """Draft AI (ai.effectdraft.com): the EffectDraft app bar, Draft AI's own header (Chat, History, Collections), the
    model and the style of the answer on the side, the conversation in the middle and the message box at the foot.
    Everything runs in ai-studio.js against /api/ai/*."""
    p = Page(L, 'account/ai/'); t = p.t
    starts = [(t("Write a 30-second video script about ", "اكتب سكريبت فيديو 30 ثانية عن "), t("A video script", "سكريبت فيديو"), "film", t("Thirty seconds, shot by shot", "30 ثانية، لقطة بلقطة")),
              (t("Give me 10 titles for a YouTube video about ", "اديني 10 عناوين لفيديو يوتيوب عن "), t("Video titles", "عناوين فيديو"), "type", t("Ten to choose from", "عشرة تختار منهم")),
              (t("Write Arabic captions for a post about ", "اكتب كابشن عربي لبوست عن "), t("Post captions", "كابشن بوست"), "note", t("In Arabic, ready to paste", "بالعربي وجاهز للنسخ")),
              (t("Plan a 3-slide presentation about ", "خطط عرض تقديمي 3 شرايح عن "), t("Slide plan", "خطة شرايح"), "grid", t("Three slides, in order", "3 شرايح بالترتيب"))]
    shell = f'''<div class="edh eds studio" id="main" data-signin="{p.account('signin/')}" data-studio data-editor="{p.web_app('quickdraft', 'editor')}">
<div class="st-sky" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
{opening(p, 'draftai', suite_app_icon('draftai', 112))}
{app_bar(p, 'draftai')}
<header class="pd-top"><a class="pd-brand" href="{p.web_app('draftai')}">{suite_app_icon("draftai", 28)}<span>Draft AI</span></a>
<nav class="pd-nav"><button type="button" class="pn-i on" data-nav="generate">{t("Chat", "المحادثة")}</button><button type="button" class="pn-i" data-nav="history">{t("History", "السجل")}</button><button type="button" class="pn-i" data-nav="collections">{t("Collections", "المجموعات")}</button></nav>
<div class="eds-acts" style="margin-inline-start:auto"><button type="button" class="eds-pill line st-new" data-new aria-label="{t("New chat", "محادثة جديدة")}">{suite_icon("plus", 18)}<span>{t("New chat", "محادثة جديدة")}</span></button>{help_and_bell(p)}{account_menu(p)}</div></header>
<div class="st-body-wrap"><div class="st-shade" data-shade hidden></div>
<aside class="st-side" data-side><div class="st-sidehead"><b>{t("Settings", "الإعدادات")}</b><button type="button" class="hd-ib" data-sideclose aria-label="{t("Close", "اقفل")}">{suite_icon("close", 18)}</button></div>
<h3>{t("Model", "النموذج")}</h3><div class="st-models" data-models></div>
<label class="st-tog st-sw"><span>{t("Compare with a second model", "قارن بنموذج تاني")}</span><span class="sw"><input type="checkbox" data-compare><span></span></span></label>
<label class="st-sel" data-model2wrap hidden><span>{t("Second model", "النموذج التاني")}</span><select data-model2></select></label>
<h3>{t("Answer", "الرد")}</h3>
<div class="qr-seg st-len"><button type="button" class="on" data-len="auto">{t("Auto", "تلقائي")}</button><button type="button" data-len="short">{t("Short", "قصير")}</button><button type="button" data-len="detailed">{t("Detailed", "مفصّل")}</button></div>
<label class="st-sel"><span>{t("Tone", "الأسلوب")}</span><select data-tone><option value="plain">{t("Plain", "عادي")}</option><option value="friendly">{t("Friendly", "ودود")}</option><option value="formal">{t("Formal", "رسمي")}</option><option value="creative">{t("Creative", "مبدع")}</option></select></label>
<label class="st-sel"><span>{t("Answer in", "الرد بـ")}</span><select data-lang><option value="auto">{t("The language I write in", "نفس لغة كلامي")}</option><option value="ar">العربية</option><option value="en">English</option></select></label>
<h3>{t("Look things up on the web", "البحث على الويب")}</h3>
<div class="qr-seg st-len"><button type="button" class="on" data-web="auto">{t("When needed", "لما يحتاج")}</button><button type="button" data-web="on">{t("Always", "دايمًا")}</button><button type="button" data-web="off">{t("Never", "أبدًا")}</button></div>
</aside>
<main class="st-main edh-main">
<div data-view="generate" class="st-gen"><div class="st-empty" data-empty><span class="st-emi">{suite_app_icon("draftai", 64)}</span><h1 class="eds-h1 big">{t("What should we draft today?", "نكتب إيه النهاردة؟")}</h1>
<p>{t("Scripts, titles, captions, plans and answers about your pictures and PDFs, from free models.", "سكريبتات وعناوين وكابشن وخطط وإجابات عن صورك وملفاتك، من نماذج مجانية.")}</p>
<div class="st-starts">{"".join(f'<button type="button" data-start="{E(s)}">{suite_icon(g, 20)}<b>{l}</b><small>{n}</small></button>' for s, l, g, n in starts)}</div></div>
<div class="st-feed" data-feed></div></div>
<div data-view="history" class="st-hist" hidden><div class="st-hh"><h1 class="eds-h1">{t("History", "السجل")}</h1><span class="edh-muted" data-hcount></span>
<span class="st-hact"><button type="button" class="eds-pill line sm" data-export>{t("Export", "صدّر")}</button><button type="button" class="eds-pill line sm" data-tofiles>{t("Save to Files", "احفظ في الملفات")}</button></span></div>
<div class="st-filters"><label class="fl-search">{suite_icon("search", 18)}<input type="search" data-hq placeholder="{t("Search prompts and answers", "دوّر في الأسئلة والإجابات")}"></label>
<select class="fl-sel" data-hm></select><button type="button" class="ui-date" data-hdate aria-haspopup="dialog" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/></svg><span></span></button><input type="hidden" data-hfrom><input type="hidden" data-hto>
<label class="st-starf"><input type="checkbox" data-hstar><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l2.400 5 5.600.700-4.100 3.800 1.100 5.500L12 16.300 7 19l1.100-5.500L4 9.700 9.600 9z"/></svg><span>{t("Starred", "بنجمة")}</span></label><select class="fl-sel" data-horder><option value="new">{t("Newest first", "الأحدث الأول")}</option><option value="old">{t("Oldest first", "الأقدم الأول")}</option></select></div>
<div class="st-list" data-hlist></div></div>
<div data-view="collections" class="st-colv" hidden><h1 class="eds-h1">{t("Collections", "المجموعات")}</h1><div data-cols></div></div>
<div class="st-bar" data-promptbar><button type="button" class="st-jump" data-jump hidden aria-label="{t("Go to the end", "روح لآخر المحادثة")}">{suite_icon("arrowDown", 18)}</button>
<div class="st-pb va-card">
<header class="va-top"><span class="va-bot" data-vabot aria-hidden="true"></span><div class="va-top-text"><span class="va-name">Draft AI</span><span class="va-meta" data-mname>Auto</span></div>
<button type="button" class="hd-ib st-setbtn" data-sideopen aria-label="{t("Model and answer settings", "إعدادات النموذج والرد")}">{suite_icon("sort", 20)}</button></header>
<div class="va-divider" aria-hidden="true"></div>
<div class="va-body"><div class="va-bubble-row"><p class="va-bubble"><span>{t("How can I help you today?", "أساعدك في إيه النهاردة؟")}</span></p></div><p class="va-transcript" data-heard aria-hidden="true" dir="auto" hidden></p></div>
<div class="st-att" data-att hidden></div>
<textarea data-prompt rows="1" maxlength="60000" placeholder="{t("Message Draft AI", "اكتب لـ Draft AI")}" aria-label="{t("Your message", "رسالتك")}"></textarea>
<div class="va-bottom st-pr"><span class="st-addwrap"><button type="button" class="hd-ib st-add" data-add aria-haspopup="true" aria-expanded="false" aria-label="{t("Add a picture or a file", "أضف صورة أو ملف")}">{suite_icon("clip", 20)}</button>
<span class="ai-upmenu" data-addmenu hidden><input type="file" multiple accept="image/*,.pdf,.txt,.md,.csv,.tsv,.srt,.vtt,.json,.xml,.html,.css,.js,.ts,.py,.log" data-file hidden>
<button type="button" data-ref="device"><span class="ai-ui">{suite_icon("upload", 20)}</span><span>{t("Your device", "جهازك")}<small>{t("Pictures, PDFs and text files", "صور وPDF وملفات نصوص")}</small></span></button>
<button type="button" data-ref="cloud"><span class="ai-ui">{suite_app_icon("effectdraft-suite", 28)}</span><span>{t("EffectDraft Files", "ملفات EffectDraft")}</span></button>
<span class="ai-pick" data-cloudpick hidden></span></span>
<button type="button" class="hd-ib st-webb" data-webb aria-pressed="false" aria-label="{t("Search the web for this answer", "دوّر على الويب للإجابة دي")}" title="{t("Search the web", "دوّر على الويب")}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.600 2.400 3.700 5.200 3.700 8.500s-1.100 6.100-3.700 8.500c-2.600-2.400-3.700-5.200-3.700-8.500s1.100-6.100 3.700-8.500z"/></svg></button></span>
<div class="va-voice"><span class="va-caption"><span class="t-text-swap" data-caption aria-live="polite">{t("Tap to speak", "دوس واتكلم")}</span></span>
<button type="button" class="va-mic st-mic" data-mic aria-pressed="false" aria-label="{t("Speak your message", "اتكلم بدل ما تكتب")}"><span class="va-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span></button></div>
<button type="button" class="ai-gen" data-gen disabled>{suite_icon("send", 18)}<span>{t("Send", "ابعت")}</span></button></div></div><p class="st-cost" data-cost></p><p class="st-say" data-say role="status"></p></div>
<div class="st-dropnote" aria-hidden="true"><b>{t("Drop it here", "سيبه هنا")}</b><span>{t("Pictures, PDFs and text files", "صور وPDF وملفات نصوص")}</span></div>
</main></div>
{"".join(f'<template data-icon="{k}">{suite_icon(k, 16)}</template>' for k in ("send", "stop", "copy", "pen", "refresh", "library", "note", "close", "trash", "arrowDown", "sparkle"))}
<div class="st-colmenu" data-colmenu hidden></div><div class="st-toast" data-toast hidden role="status"></div></div>
'''
    page_frame(p, 'Draft AI', t('Draft AI on the web: free models for scripts, titles, captions and answers about your pictures.', 'Draft AI على الويب: نماذج مجانية للسكريبتات والعناوين والكابشن والإجابات عن صورك.'), shell, ('suite-web.js', 'cloud-files.js', 'ai-core.js', 'drafting.js', 'ai-studio.js'), icon='draftai', css=('css/fx.css',), fx=True)

def quickdraft_editor(L):
    """QuickDraft editor on the web (effectdraft.com/quickdraft/editor/), arranged like a quick-design web app: the
    EffectDraft app bar on top, QuickDraft's own header (file name, Undo / Redo, Resize, zoom, Save to Files, Download),
    a rail of panels with their content, the canvas, and the selection's settings. All of it runs in qd-editor.js."""
    p = Page(L, 'quickdraft/editor/'); t = p.t
    rail = ''.join(f'<button type="button" class="qe-ri" data-panel="{k}">{suite_icon(g, 22)}<span>{label}</span></button>' for k, g, label in (
        ('templates', 'grid', t('Templates', 'قوالب')), ('text', 'type', t('Text', 'نص')), ('photos', 'image', t('Photos', 'صور')),
        ('elements', 'palette', t('Elements', 'عناصر')), ('uploads', 'upload', t('Uploads', 'الرفع')), ('layers', 'list', t('Layers', 'الطبقات'))))
    shell = f'''<div class="edh eds qde" id="main" data-signin="{p.account('signin/')}" data-qde data-photos="{p.asset('img/photos/')}">
{opening(p, 'quickdraft', suite_app_icon('quickdraft', 112))}
{app_bar(p, 'quickdraft')}
<header class="pd-top qe-top"><a class="pd-brand" href="{p.web_app('quickdraft')}">{suite_app_icon("quickdraft", 28)}<span>QuickDraft</span></a>
<input class="qe-name" data-name aria-label="{t("Design name", "اسم التصميم")}" maxlength="80">
<span class="qe-tools"><button type="button" class="hd-ib" data-undo aria-label="{t("Undo", "تراجع")}" title="{t("Undo", "تراجع")} (Ctrl Z)">↶</button><button type="button" class="hd-ib" data-redo aria-label="{t("Redo", "إعادة")}" title="{t("Redo", "إعادة")} (Ctrl Y)">↷</button>
<span class="hd-wrap"><button type="button" class="qe-tb" data-dd="qe-rs" aria-expanded="false">{t("Resize", "غيّر المقاس")} <small data-sizev></small>{suite_icon("chevronDown", 14)}</button><span class="qe-pop" data-dd-pop="qe-rs" data-rspop hidden></span></span>
<span class="qe-zoom"><button type="button" class="hd-ib sm" data-zout aria-label="{t("Zoom out", "تصغير")}">−</button><button type="button" class="qe-zv" data-zfit title="{t("Fit to screen", "على قد الشاشة")}"><span data-zoomv>100%</span></button><button type="button" class="hd-ib sm" data-zin aria-label="{t("Zoom in", "تكبير")}">+</button></span></span>
<span class="qe-st" data-status role="status"></span>
<div class="eds-acts"><span class="hd-wrap"><button type="button" class="eds-pill line sm" data-dd="qe-file" aria-expanded="false">{t("File", "ملف")}{suite_icon("chevronDown", 14)}</button>
<span class="qe-pop" data-dd-pop="qe-file" hidden><button type="button" data-new>{t("New blank design", "تصميم فاضي جديد")}</button><label>{t("Open a .qdraft file", "افتح ملف .qdraft")}<input type="file" accept=".qdraft,application/json" data-openfile hidden></label>
<button type="button" data-cloudsave>{t("Save to EffectDraft Files", "احفظ في ملفات EffectDraft")}</button></span></span>
<span class="hd-wrap"><button type="button" class="eds-pill blue sm" data-dd="qe-dl" aria-expanded="false">{suite_icon("download", 16)}{t("Download", "نزّل")}</button>
<span class="qe-pop" data-dd-pop="qe-dl" hidden><button type="button" data-dl="png"><b>PNG</b><small>{t("Best quality, keeps transparency", "أعلى جودة، وبيحافظ على الشفافية")}</small></button>
<button type="button" data-dl="jpg"><b>JPG</b><small>{t("Smaller file, for sharing", "ملف أصغر، للمشاركة")}</small></button><button type="button" data-dl="pdf"><b>PDF</b><small>{t("For print and documents", "للطباعة والمستندات")}</small></button></span></span>
{help_and_bell(p)}{account_menu(p)}</div></header>
<div class="qe-body"><nav class="qe-rail" aria-label="QuickDraft">{rail}</nav><aside class="qe-panel" data-pbody></aside>
<div class="qe-stage" data-stage><div class="qe-wrap" data-wrap><div class="qe-board" data-board></div><div class="qe-guides" data-guides></div>
<div class="qe-handles" data-handles hidden>{"".join(f'<i data-h="{h}" class="h-{h}"></i>' for h in ("nw", "n", "ne", "e", "se", "s", "sw", "w"))}<i data-h="rot" class="h-rot"></i></div></div></div>
<aside class="qe-props" data-props></aside></div></div>
'''
    desc = t('QuickDraft on the web: design posts, flyers, thumbnails and stories in your browser, free with an EffectDraft account.', 'QuickDraft على الويب: صمّم بوستات وفلايرات وصور مصغّرة وستوريز في متصفحك، مجانًا بحساب EffectDraft.')
    page_frame(p, t('QuickDraft editor', 'محرر QuickDraft'), desc, shell, ('suite-web.js', 'cloud-files.js', 'pdf-core.js', 'qd-brand.js', 'qd-editor.js'), icon='quickdraft')

def fotodraft_web(L):
    """FotoDraft on the web (effectdraft.com/fotodraft/). The page is in foto_page.py, the editor in assets/js/foto-*.js."""
    p = Page(L, 'fotodraft/'); t = p.t
    shell = foto_page.shell(p, lambda s: suite_app_icon('fotodraft', s), opening(p, 'fotodraft', suite_app_icon('fotodraft', 112)), app_bar(p, 'fotodraft'), account_menu(p), help_and_bell(p))
    desc = t('FotoDraft on the web: edit photos with layers, masks, adjustments, selections and text in your browser, free with an EffectDraft account.', 'FotoDraft على الويب: عدّل الصور بالطبقات والماسكات والتعديلات والتحديد والنص في متصفحك، مجانًا بحساب EffectDraft.')
    page_frame(p, 'FotoDraft', desc, shell, ('suite-web.js', 'cloud-files.js', 'foto-icons.js', 'foto-core.js', 'foto-type.js', 'foto-tools.js', 'foto-files.js', 'foto-ui.js'), icon='fotodraft', css=('css/foto.css',))

def assets_web(L):
    """AssetDraft on the web (effectdraft.com/assetdraft/): a library to search, listen to and take from, and a place to share
    your own work. Everything in the middle is drawn by assets.js; the first collection is made by src3/stock/make.py."""
    p = Page(L, 'assetdraft/'); t = p.t
    nav = ''.join(f'<button type="button" class="pn-i{" on" if k == "browse" else ""}" data-nav="{k}">{n}</button>' for k, n in (('browse', t('Browse', 'تصفّح')), ('mine', t('Your uploads', 'اللي رفعته')), ('share', t('Share your work', 'شارك شغلك'))))
    shell = f'''<div class="edh eds as" id="main" data-signin="{p.account('signin/')}" data-assets data-foto="{p.web_app('fotodraft')}">
{opening(p, 'assetdraft', suite_app_icon('assetdraft', 112))}
{app_bar(p, 'assetdraft')}
<header class="pd-top"><a class="pd-brand" href="{p.web_app('assetdraft')}">{suite_app_icon("assetdraft", 28)}<span>AssetDraft</span></a>
<nav class="pd-nav" aria-label="AssetDraft">{nav}</nav><div class="eds-acts" style="margin-inline-start:auto">{help_and_bell(p)}{account_menu(p)}</div></header>
<main class="edh-main" data-ad></main><dialog class="as-one" data-one></dialog>
{"".join(f'<template data-icon="{k}">{suite_icon(k, 20)}</template>' for k in ("search", "play", "stop", "close", "trash", "waveAudio"))}<div class="st-toast" data-toast hidden role="status"></div></div>
'''
    page_frame(p, 'AssetDraft', t('AssetDraft on the web: patterns, backgrounds, moving backgrounds and sounds, free with an EffectDraft account, and a place to share your own.', 'AssetDraft على الويب: باترن وخلفيات وخلفيات متحركة وأصوات، مجانًا بحساب EffectDraft، ومكان تشارك فيه شغلك.'), shell, ('suite-web.js', 'cloud-files.js', 'library.js', 'assets.js'), icon='assetdraft', css=('css/assets.css',))

def pdf_tool_tile(p, tool):
    """A compact tool card, like the tool grid of a PDF web app: icon and name on one line, one line under it."""
    t = p.t; k, tabs, glyph, en, ar, den, dar, ok = tool
    inner = f'<span class="pt-h">{suite_icon(glyph, 20)}<b>{t(en, ar)}</b></span><span class="pt-d">{t(den, dar)}</span>'
    if not ok:
        return f'<span class="pt" aria-disabled="true" data-pdf-card="{k}">{inner}<em>{t("Coming soon", "قريبًا")}</em></span>'
    return f'<a class="pt" href="{p.web_app('pdfdraft')}#{k}" data-pdf-tool="{k}">{inner}</a>'

def pdfdraft_page(L):
    """PDFDraft on the web (account.effectdraft.com/pdfdraft/), arranged like a PDF web app: the EffectDraft app bar stays
    on top, and under it PDFDraft's own header (Home, Documents, Edit ▾, Convert ▾, Sign ▾, All tools). Home has a
    greeting banner, the tool grid by tabs, and Recent / Starred / Shared as a table. A tool opens inside the same app.
    Every tool runs in the browser (pdf-core.js + pdfdraft.js); nothing is uploaded."""
    p = Page(L, 'account/pdfdraft/'); t = p.t
    tiles = lambda tab: ''.join(pdf_tool_tile(p, x) for x in PDF_TOOLS if tab in x[1])
    menu_of = lambda keys: ''.join(f'<a href="#{k}" data-pdf-tool="{k}">{suite_icon(PDF_TOOL[k][2], 18)}<span>{t(PDF_TOOL[k][3], PDF_TOOL[k][4])}</span></a>' if PDF_TOOL[k][7]
                                   else f'<span aria-disabled="true">{suite_icon(PDF_TOOL[k][2], 18)}<span>{t(PDF_TOOL[k][3], PDF_TOOL[k][4])}</span><em>{t("Soon", "قريبًا")}</em></span>' for k in keys)
    nav_dd = lambda key, label, keys: (f'<span class="hd-wrap"><button type="button" class="pn-i" data-dd="pn-{key}" aria-expanded="false">{label}{suite_icon("chevronDown", 14)}</button>'
                                       f'<span class="pn-pop" data-dd-pop="pn-{key}" hidden>{menu_of(keys)}</span></span>')
    nav = (f'<button type="button" class="pn-i on" data-pdfnav="home">{t("Home", "الرئيسية")}</button>'
           f'<button type="button" class="pn-i" data-pdfnav="docs">{t("Documents", "المستندات")}</button>'
           + nav_dd('edit', t('Edit', 'تعديل'), ('edit-text', 'organize', 'rotate', 'delete-pages', 'crop', 'page-numbers', 'watermark', 'redact'))
           + nav_dd('convert', t('Convert', 'تحويل'), ('images-to-pdf', 'text-to-pdf', 'extract-text', 'extract-images', 'pdf-to-images', 'pdf-to-word', 'pdf-to-excel', 'ocr'))
           + nav_dd('sign', t('Sign and lock', 'توقيع وقفل'), ('sign', 'stamp', 'forms', 'protect', 'unlock'))
           + f'<button type="button" class="pn-i" data-pdfnav="all">{t("All tools", "كل الأدوات")}</button>')
    table = lambda kind: (f'<div class="pd-table" role="table"><div class="pd-tr pd-th" role="row"><span role="columnheader">{t("Name", "الاسم")}</span><span role="columnheader">{t("Sharing", "المشاركة")}</span>'
                          f'<span role="columnheader">{t("Opened", "آخر فتح")}</span><span role="columnheader">{t("Size", "الحجم")}</span></div>'
                          f'<div data-cloud-list="{kind}" data-view="table" data-type="pdf" data-limit="20"></div></div>')
    work = f'''<section class="pd-work" data-pdf-work hidden>
<div class="pd-wh"><button type="button" class="pd-back" data-pdf-close>{suite_icon("chevronDown", 18)}<span>{t("Back", "رجوع")}</span></button>
<div><h1 data-pdf-title></h1><p class="edh-muted" data-pdf-desc></p></div></div>
<div class="pd-wb"><div data-pdf-body></div><p class="edh-muted" data-pdf-status role="status"></p><div data-pdf-result></div></div></section>'''
    home = f'''<div class="pd-pane" data-pdfpane="home">
<section class="pd-banner" data-pdf-banner><div class="pd-bart">{suite_app_icon("pdfdraft", 88)}</div>
<div class="pd-bt"><span class="pd-hi">{t("Hi", "أهلًا")}<span data-me-name-comma></span> <span data-me-name></span></span>
<h1>{t("Every PDF tool, right in your browser", "كل أدوات PDF، جوه متصفحك")}</h1><p>{t("Merge, organize, sign and convert. Your file stays on your computer while a tool works.", "ادمج ورتّب ووقّع وحوّل. ملفك بيفضل على جهازك والأداة شغالة.")}</p></div>
<div class="pd-bb"><button type="button" class="eds-pill line" data-pdfnav="all">{t("View all tools", "شوف كل الأدوات")}</button>
<button type="button" class="eds-pill blue" data-open-pdf>{t("Open a PDF", "افتح PDF")}</button></div>
<button type="button" class="hd-ib sm pd-bx" data-pdf-banner-close aria-label="{t("Hide", "اخفي")}">{suite_icon("chevronDown", 18)}</button></section>
<p class="edh-muted" data-pdf-hero-note role="status"></p>
<div class="pd-tabsrow">{hub_tabs([("discover", t("Discover", "اكتشف")), ("tools", t("Tools", "أدوات")), ("edit", t("Edit", "تعديل")), ("convert", t("Convert", "تحويل"))], "data-pdftab")}
<span class="pd-tabsr"><button type="button" class="ul-link" data-pdfnav="all">{t("View all tools", "شوف كل الأدوات")}</button>
<label class="eds-pill line sm">{suite_icon("upload", 16)}<span>{t("Upload files", "ارفع ملفات")}</span><input type="file" multiple data-cloud-upload hidden></label></span></div>
<div class="eds-rowwrap"><div class="pt-grid" data-row>{"".join(f'<div class="pt-set" data-pdf-pane="{k}"{"" if k == "discover" else " hidden"}>{tiles(k)}</div>' for k in ("discover", "tools", "edit", "convert"))}</div></div>
<div class="pd-files" data-cloud>{hub_tabs([("recent", t("Recent", "الأخيرة")), ("starred", t("Starred", "المميزة بنجمة")), ("shared", t("Shared", "المتشاركة"))], "data-files-tab")}
<p class="edh-muted" data-cloud-status role="status"></p>
<div data-files-pane="recent">{table("recent")}</div><div data-files-pane="starred" hidden>{table("starred")}</div><div data-files-pane="shared" hidden>{table("shared")}</div></div></div>'''
    docs = f'''<div class="pd-pane" data-pdfpane="docs" hidden data-cloud><div class="fl-head"><h1 class="eds-h1">{t("Documents", "المستندات")}</h1>
<label class="fl-add">{suite_icon("plus", 20)}<span>{t("Add", "أضف")}</span><input type="file" multiple accept="application/pdf,.pdf" data-cloud-upload hidden></label></div>
<p class="edh-muted" data-cloud-status role="status"></p>{table("all")}</div>'''
    groups = [('edit', t('Edit', 'تعديل')), ('convert', t('Convert', 'تحويل')), ('tools', t('Organize and more', 'ترتيب وأكتر'))]
    seen = set(); allp = ''
    for k, label in groups:
        items = [x for x in PDF_TOOLS if k in x[1] and x[0] not in seen]; seen.update(x[0] for x in items)
        allp += f'<section class="edh-sec"><div class="edh-sh"><h2>{label}</h2></div><div class="pt-all">{"".join(pdf_tool_tile(p, x) for x in items)}</div></section>'
    allpane = f'<div class="pd-pane" data-pdfpane="all" hidden><h1 class="eds-h1">{t("All tools", "كل الأدوات")}</h1>{allp}</div>'
    ic = lambda n, s=18: suite_icon(n, s)
    vtools = ''.join(f'<button type="button" data-vtool="{k}">{lab}</button>' for k, lab in (('edit-text', t('Edit the text', 'عدّل النص')), ('organize', t('Organize pages', 'رتّب الصفحات')), ('sign', t('Sign', 'وقّع')), ('stamp', t('Add text', 'أضف نص')),
        ('rotate', t('Rotate pages', 'دوّر الصفحات')), ('split', t('Split PDF', 'قسّم PDF')), ('compress', t('Make it smaller', 'صغّر الحجم')), ('page-numbers', t('Page numbers', 'أرقام الصفحات')),
        ('watermark', t('Watermark', 'علامة مائية')), ('redact', t('Black out', 'سوّد معلومات')), ('ocr', t('Read scans (OCR)', 'اقرأ الممسوح (OCR)')), ('pdf-to-word', t('PDF to Word', 'PDF لوورد')), ('pdf-to-excel', t('PDF to Excel', 'PDF لإكسل')), ('protect', t('Lock with a password', 'اقفل بكلمة سر')), ('extract-text', t('PDF to text', 'PDF لنص')), ('metadata', t('Title and author', 'العنوان والمؤلف'))))
    viewer = f'''<section class="pv" data-pdfview hidden aria-label="{t("PDF viewer", "عارض PDF")}">
<div class="pv-bar"><button type="button" class="hd-ib sm" data-vthumbtog aria-label="{t("Pages panel", "لوحة الصفحات")}" title="{t("Pages panel", "لوحة الصفحات")}">{ic("grid")}</button>
<b class="pv-name" data-vname></b>
<span class="pv-nav"><button type="button" class="hd-ib sm" data-vprev aria-label="{t("Previous page", "الصفحة اللي قبل")}">{ic("chevronDown")}</button>
<input type="number" min="1" value="1" data-vpage aria-label="{t("Page", "الصفحة")}"><span>/ <span data-vcount>1</span></span>
<button type="button" class="hd-ib sm" data-vnext aria-label="{t("Next page", "الصفحة اللي بعد")}">{ic("chevronDown")}</button></span>
<span class="pv-zoom"><button type="button" class="hd-ib sm" data-vzout aria-label="{t("Zoom out", "صغّر")}">−</button><button type="button" class="pv-z" data-vfit title="{t("Fit width", "على قد العرض")}" data-vzoom>100%</button><button type="button" class="hd-ib sm" data-vzin aria-label="{t("Zoom in", "كبّر")}">+</button></span>
<span class="pv-find"><label class="edh-search eds-search sm"><span class="edh-sic">{ic("search")}</span><input type="search" data-vfind placeholder="{t("Find in document", "دوّر في الملف")}" aria-label="{t("Find in document", "دوّر في الملف")}"></label><div class="pv-hits" data-vhits hidden></div></span>
<span class="pv-acts"><button type="button" class="eds-pill line sm pv-fs" data-vann aria-pressed="false">{ic("pen") if False else ""}{t("Fill and sign", "املأ ووقّع")}</button><button type="button" class="hd-ib sm" data-vrot aria-label="{t("Rotate view", "دوّر العرض")}" title="{t("Rotate view", "دوّر العرض")}">{ic("refresh")}</button>
<button type="button" class="hd-ib sm" data-vprint aria-label="{t("Print", "اطبع")}" title="{t("Print", "اطبع")}">{ic("printer")}</button>
<button type="button" class="hd-ib sm" data-vdl aria-label="{t("Download", "نزّل")}" title="{t("Download", "نزّل")}">{ic("download")}</button>
<span class="hd-wrap"><button type="button" class="eds-pill blue sm" data-dd="pv-tools" aria-expanded="false">{t("Use a tool", "استخدم أداة")}{ic("chevronDown", 14)}</button>
<span class="pn-pop pv-tools" data-dd-pop="pv-tools" hidden><button type="button" data-vimg>{t("Save pages as pictures", "احفظ الصفحات كصور")}</button><button type="button" data-vsave>{t("Save to your files", "احفظ في ملفاتك")}</button><hr>{vtools}</span></span>
<button type="button" class="hd-ib sm" data-vclose aria-label="{t("Close", "اقفل")}" title="{t("Close", "اقفل")}">{ic("close")}</button></span></div>
<div class="pv-ann" data-ann hidden><span class="pv-ann-l">{t("Fill and sign", "املأ ووقّع")}</span><button type="button" class="pv-at" data-at="select" aria-pressed="false" title="{t("Select and move", "حدد وحرّك")}" aria-label="{t("Select and move", "حدد وحرّك")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3l14 8-6 2-2 6z"/></svg></button><button type="button" class="pv-at" data-at="text" aria-pressed="false" title="{t("Text", "نص")}" aria-label="{t("Text", "نص")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6V4h14v2M12 4v16M9 20h6"/></svg></button><button type="button" class="pv-at" data-at="sign" aria-pressed="false" title="{t("Signature", "توقيع")}" aria-label="{t("Signature", "توقيع")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-6 5-9 7-9s0 8 2 8 3-5 5-5 2 3 4 3M3 21h18"/></svg></button><button type="button" class="pv-at" data-at="check" aria-pressed="false" title="{t("Check mark", "علامة صح")}" aria-label="{t("Check mark", "علامة صح")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><button type="button" class="pv-at" data-at="date" aria-pressed="false" title="{t("Date", "تاريخ")}" aria-label="{t("Date", "تاريخ")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg></button><button type="button" class="pv-at" data-at="highlight" aria-pressed="false" title="{t("Highlight", "تظليل")}" aria-label="{t("Highlight", "تظليل")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h16M7 16l3-9 7 3-3 9z" /></svg></button><button type="button" class="pv-at" data-at="note" aria-pressed="false" title="{t("Note", "ملاحظة")}" aria-label="{t("Note", "ملاحظة")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14v11l-5 5H5z"/><path d="M14 20v-5h5"/></svg></button><button type="button" class="pv-at" data-at="draw" aria-pressed="false" title="{t("Draw", "رسم حر")}" aria-label="{t("Draw", "رسم حر")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20c4-1 6-6 9-9s5-4 7-6"/></svg></button><button type="button" class="pv-at" data-at="cover" aria-pressed="false" title="{t("White-out", "تغطية بالأبيض")}" aria-label="{t("White-out", "تغطية بالأبيض")}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="7" width="16" height="10" rx="1"/></svg></button><input type="color" class="pv-acol" data-acol value="#111111" aria-label="{t("Colour", "اللون")}"><select class="pv-asize" data-asize aria-label="{t("Text size", "حجم النص")}"><option value="10">10</option><option value="12" selected>12</option><option value="14">14</option><option value="18">18</option><option value="24">24</option><option value="36">36</option></select><span class="pv-ann-r"><button type="button" class="eds-pill line sm" data-aclear>{t("Remove all", "شيل الكل")}</button><button type="button" class="eds-pill blue sm" data-asave>{t("Save PDF", "احفظ PDF")}</button></span></div>
<dialog class="ac-dlg pv-sigdlg" data-sigdlg><h3>{t("Your signature", "توقيعك")}</h3><div class="pv-sigtabs"><button type="button" class="on" data-sigtab="draw">{t("Draw", "ارسم")}</button><button type="button" data-sigtab="type">{t("Type", "اكتب")}</button></div>
<canvas class="pv-sigpad" data-sigpad width="900" height="300"></canvas><input class="pv-sigtype" data-sigtype hidden placeholder="{t("Type your name", "اكتب اسمك")}" dir="auto">
<label class="fd-ck"><input type="checkbox" data-sigkeep checked>{t("Keep it on this browser for next time", "احتفظ بيه في المتصفح ده للمرة الجاية")}</label>
<div class="row"><button type="button" class="eds-pill line sm" data-sigclear>{t("Clear", "امسح")}</button><button type="button" class="eds-pill line sm" data-sigcancel>{t("Cancel", "إلغاء")}</button><button type="button" class="eds-pill blue sm" data-sigok>{t("Use this signature", "استخدم التوقيع ده")}</button></div></dialog>
<p class="pv-status" data-vstatus role="status"></p>
<div class="pv-body"><nav class="pv-thumbs" data-vthumbs aria-label="{t("Pages", "الصفحات")}"></nav><div class="pv-scroll" data-vscroll><div class="pv-pages" data-vpages></div></div></div></section>'''
    shell = f'''<div class="edh eds pdfapp" id="main" data-signin="{p.account('signin/')}">
{opening(p, 'pdfdraft', suite_app_icon('pdfdraft', 112))}
{app_bar(p, 'pdfdraft')}
<header class="pd-top"><a class="pd-brand" href="{p.web_app('pdfdraft')}">{suite_app_icon("pdfdraft", 28)}<span>PDFDraft</span></a>
<button type="button" class="pd-burger" data-pdfmenu aria-expanded="false" aria-label="{t("Menu", "القائمة")}">{suite_icon("list", 22)}</button>
<nav class="pd-nav" data-pdfmenu-pop aria-label="PDFDraft">{nav}</nav>
<div class="edh-searchwrap eds-searchwrap pd-search"><label class="edh-search eds-search sm"><span class="edh-sic">{suite_icon("search", 18)}</span><input type="text" data-search autocomplete="off" spellcheck="false" role="combobox" aria-expanded="false" aria-controls="sp-list" placeholder="{t("Search tools", "دوّر في الأدوات")}" aria-label="{t("Search tools", "دوّر في الأدوات")}"></label><div class="edh-searchpop" id="sp-list" role="listbox" data-search-pop data-all="#tools" hidden></div><template>{"".join(f'<i data-spi="{k}">{suite_app_icon(k, 32)}</i>' for k in [a["k"] for a in APPS] + ["draftai", "draftfonts"])}</template></div>
<div class="eds-acts"><button type="button" class="eds-pill blue sm pd-openbtn" data-open-pdf>{suite_icon("files", 16)}<span>{t("Open", "افتح")}</span></button>{help_and_bell(p)}{account_menu(p)}</div></header>
<main class="edh-main pd-main">{work}{viewer}{home}{docs}{allpane}</main></div>
<dialog class="ac-dlg pd-opendlg" data-opendlg aria-labelledby="openT"><div class="pd-oh"><h3 id="openT">{t("Open a PDF", "افتح PDF")}</h3><button type="button" class="hd-ib" data-open-x aria-label="{t("Close", "اقفل")}">{suite_icon("close", 18)}</button></div>
<label class="pd-odev">{suite_icon("laptop", 24)}<span><b>{t("From this computer", "من جهازك")}</b><small>{t("Choose a file, or drop it anywhere on the page. It stays on your computer.", "اختار ملف، أو اسحبه على أي مكان في الصفحة. بيفضل على جهازك.")}</small></span><input type="file" accept="application/pdf,.pdf" multiple data-pdf-hero-upload hidden></label>
<p class="pd-onote" data-open-note role="status"></p>
<h4>{t("From your EffectDraft files", "من ملفاتك في EffectDraft")}</h4><div class="pd-olist"><div data-cloud-list="all" data-view="table" data-type="pdf"></div></div></dialog>
<script type="module" src="{p.asset("js/pdf-ink.js")}"></script>
<script type="module" src="{p.asset("js/pdf-more.js")}"></script>
<script type="module" src="{p.asset("js/pdf-viewer.js")}"></script>
'''
    desc = t('PDFDraft on the web: merge, split, organize, sign and convert PDFs in your browser.', 'PDFDraft على الويب: ادمج وقسّم ورتّب ووقّع وحوّل ملفات PDF في متصفحك.')
    page_frame(p, 'PDFDraft', desc, shell, ('suite-web.js', 'cloud-files.js', 'pdf-crypt.js', 'pdf-core.js', 'pdf-runs.js', 'pdf-office.js', 'pdfdraft.js'), icon='pdfdraft')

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
    body = head(p, t('Help — EffectDraft', 'المساعدة — EffectDraft'), t('EffectDraft help: getting started, install and update, account and sign-in, troubleshooting and FilmDraft Pro articles.', 'مساعدة EffectDraft: البداية، والتثبيت والتحديث، والحساب والفواتير، والأعطال، ومقالات FilmDraft Pro.'), 'The EffectDraft help center with search and articles in English and Arabic.') + nav(p, '') + f'''<main id="main">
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
    items = [(t(x[2], x[3]), AK[x[0]]['n'] if x[0] in AK else 'EffectDraft Suite', p.href(f'learn/{x[0]}/{x[1]}/')) for x in LESSONS]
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
<p data-exchange-signin data-guest><a class="btn" href="https://account.effectdraft.com/{p.root}signin/?next=exchange">{t("Sign in to submit", "سجّل الدخول لتقدّم")}</a></p>
</article>
</div></section>
</main>
''' + foot(p, ['exchange.js'])
    write(p, body)


def notfound():
    p = Page('en', ''); p.up = '/'
    body = head(p, 'Page not found — EffectDraft', 'This page does not exist.', 'The EffectDraft not found page, in English and Arabic, with links home.').replace('<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">', '<meta name="robots" content="noindex, follow">', 1).replace('<link rel="canonical" href="https://effectdraft.com/">', '', 1) + nav(p, '') + '''<main id="main">
<section class="phero" style="min-height:80vh;display:flex;align-items:center"><div class="wrap"><p class="kicker">404</p><h1>This page does not exist.</h1><p class="lead" lang="ar" dir="rtl" style="text-align:start">هذه الصفحة غير موجودة.</p><div class="row" style="margin-top:30px"><a class="btn" href="/index.html">Home</a><a class="btn ghost" href="/ar/index.html" lang="ar">الرئيسية</a></div></div></section>
</main>
''' + foot(p, [])
    open(os.path.join(OUT, '404.html'), 'w').write(body)

def find_index():
    """What the site's search opens: every page, by its own title, with the web apps and the PDF tools first. One file a language."""
    AREA = {'help': ('Help', 'مساعدة'), 'learn': ('Lesson', 'درس'), 'blog': ('Blog', 'مدونة'), 'developer': ('Developers', 'مطوّرون'), 'community': ('Community', 'مجتمع'), 'exchange': ('Exchange', 'المتجر'), 'apps': ('App', 'برنامج')}
    skip = ('account/', 'home/', 'fonts/', 'checkout/', 'quickdraft/', 'fotodraft/', 'create/', 'community/thread', 'exchange/listing', 'assets/')
    for L in ('en', 'ar'):
        p = Page(L, 'x/'); t = p.t; rows = []; seen = set()
        def add(name, sub, h, c=''):
            if (name, h) not in seen: seen.add((name, h)); rows.append([name, sub, h] + ([c] if c else []))
        for k, n, h, d in on_web(p): add(n, d, h, k)
        add('EffectDraft Suite', t('Your apps and files on the web', 'برامجك وملفاتك على الويب'), p.home(), 'effectdraft-suite')
        for n, h in ((t('Your files', 'ملفاتك'), p.home('files/')), (t('Your account', 'حسابك'), p.account()), (t('Profile', 'الملف الشخصي'), p.account('profile/')), (t('Sign-in and security', 'الدخول والأمان'), p.account('security/')),
                     (t('Preferences', 'التفضيلات'), p.account('preferences/')), (t('Downloads', 'التنزيلات'), p.account('downloads/'))): add(n, t('Your account', 'حسابك'), h)
        root = os.path.join(OUT, 'ar') if L == 'ar' else OUT
        for f in sorted(glob.glob(os.path.join(root, '**', 'index.html'), recursive=True), key=lambda x: (x.count('/'), x)):
            rel = os.path.relpath(f, root)[:-len('index.html')]
            if rel.startswith(skip) or (L == 'en' and rel.startswith('ar/')): continue
            doc = open(f, encoding='utf-8').read(6000); title = html.unescape(re.search('<title>(.*?)</title>', doc).group(1)); url = re.search('rel="canonical" href="([^"]+)"', doc).group(1)
            name = p.w('plans') if rel == 'plans/' else re.sub(r' — EffectDraft.*$', '', title); area = AREA.get(rel.split('/')[0]); k = rel.split('/')[1] if rel.startswith('apps/') and rel != 'apps/' else ''
            add(t('Home page', 'الصفحة الرئيسية') if not rel else (t('About ', 'عن ') + name if k in p.WEB_APPS or rel == 'draft-ai/' else name), t(*area) if area else 'EffectDraft', url, k)
        for x in PDF_TOOLS:
            if x[7]: add(t(x[3], x[4]), 'PDFDraft', p.web_app('pdfdraft') + '#' + x[0], 'pdfdraft')
        open(os.path.join(OUT, 'assets', f'find-{L}.json'), 'w', encoding='utf-8').write(json.dumps(rows, ensure_ascii=False, separators=(',', ':')))

if __name__ == '__main__':
    import draftui_css; draftui_css.main()  # DraftUI tokens -> assets/css/draftui.css, before assets are copied
    if os.path.isdir(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copytree(os.path.join(SRC, 'assets'), os.path.join(OUT, 'assets'))
    for L in ('en', 'ar'):
        home(L); apps_index(L); suite(L); draft_ai(L); plans(L); engine(L); overview(L); fonts(L)
        for k in APP: app_page(L, k)
        for k in ('signin', 'signup', 'forgot', 'verify', 'reset'): auth_page(L, k)
        agreement_page(L)
        legal(L, 'privacy'); legal(L, 'terms'); legal(L, 'refund'); [account_page(L, x) for x in ACCOUNT_PAGES]; downloads_page(L); suite_web(L); suite_home(L); suite_files(L); assets_web(L); pdfdraft_page(L); suite_discover(L); suite_benefits(L); quickdraft_web(L); quickdraft_web(L, 'quickdraft/'); quickdraft_editor(L); fotodraft_web(L); ai_studio(L); checkout_page(L)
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
        story_page(L, sys.modules[__name__])
    notfound()
    # robots.txt and sitemap.xml: every public page in both languages; the account pages stay out of search
    pages = sorted({os.path.relpath(r, OUT).replace(os.sep, '/') for r, _, f in os.walk(OUT) if 'index.html' in f})
    # pages behind the sign-in (src/gate.js) stay out of search: a search result must not lead to a locked door
    pub = [x for x in pages if not x.startswith(('ar', 'account', 'assets', 'home', 'fonts', 'quickdraft', 'fotodraft', 'create', 'assetdraft') + tuple(SUBS)) and '/account' not in x]
    loc = lambda x: 'https://fonts.effectdraft.com/' if x == 'fonts' else 'https://effectdraft.com/' + ('' if x == '.' else x + '/')
    aloc = lambda x: 'https://fonts.effectdraft.com/ar/' if x == 'fonts' else loc('ar' if x == '.' else 'ar/' + x)
    import datetime; today = datetime.date.today().isoformat()
    urls = ''.join(f'<url><loc>{loc(x)}</loc><lastmod>{today}</lastmod><xhtml:link rel="alternate" hreflang="en" href="{loc(x)}"/><xhtml:link rel="alternate" hreflang="ar" href="{aloc(x)}"/><xhtml:link rel="alternate" hreflang="x-default" href="{loc(x)}"/></url>'
                   + f'<url><loc>{aloc(x)}</loc><lastmod>{today}</lastmod><xhtml:link rel="alternate" hreflang="en" href="{loc(x)}"/><xhtml:link rel="alternate" hreflang="ar" href="{aloc(x)}"/><xhtml:link rel="alternate" hreflang="x-default" href="{loc(x)}"/></url>' for x in pub)
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' + urls + '</urlset>\n')
    open(os.path.join(OUT, '2ab7d6cb39b5110fcb22122fd1796bac.txt'), 'w').write('2ab7d6cb39b5110fcb22122fd1796bac')
    # PDFDraft installs as its own app and opens PDFs from the computer (file_handlers + launchQueue in pdf-viewer.js).
    # One manifest per host and language, picked by pdf-viewer.js, since start_url and scope are host paths.
    for host, base in (('account', '/pdfdraft/'), ('pdf', '/')):
        for lang, pre in (('en', ''), ('ar', 'ar/')):
            start = (base + pre) if host == 'pdf' else ('/' + pre + 'pdfdraft/')
            open(os.path.join(OUT, 'assets', 'pwa', f'pdfdraft-{host}-{lang}.webmanifest'), 'w').write(json.dumps({
                'id': start, 'name': 'PDFDraft', 'short_name': 'PDFDraft', 'lang': lang, 'dir': 'rtl' if lang == 'ar' else 'ltr',
                'description': 'Open, read and work on PDFs in your browser.' if lang == 'en' else 'افتح واقرا واشتغل على ملفات PDF في متصفحك.',
                'start_url': start, 'scope': start, 'display': 'standalone', 'background_color': '#ffffff', 'theme_color': '#1c1c1d',
                'icons': [{'src': f'/assets/pwa/pdfdraft-{n}.png', 'sizes': f'{n}x{n}', 'type': 'image/png'} for n in (192, 512)] + [{'src': '/assets/brand/app-pdfdraft.svg', 'sizes': 'any', 'type': 'image/svg+xml'}],
                'file_handlers': [{'action': start, 'accept': {'application/pdf': ['.pdf']}, 'launch_type': 'single-client'}]}, ensure_ascii=False))
    open(os.path.join(OUT, 'manifest.webmanifest'), 'w').write(json.dumps({'name':'EffectDraft','short_name':'EffectDraft','start_url':'/','display':'standalone','background_color':'#09090b','theme_color':'#09090b','icons':[{'src':'/assets/brand/og-image.png','sizes':'1200x630','type':'image/png'}]}))
    # AI search bots may fetch and cite pages; AI training crawlers may not take the content
    ai_allow = ''.join(f'User-agent: {b}\nAllow: /\nDisallow: /account/\nDisallow: /ar/account/\nDisallow: /checkout/\nDisallow: /ar/checkout/\nDisallow: /api/\n\n' for b in ('OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot'))
    ai_block = ''.join(f'User-agent: {b}\nDisallow: /\n\n' for b in ('GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot', 'Applebot-Extended'))
    # where to report a security problem (RFC 9116); Expires moves on with every build
    os.makedirs(os.path.join(OUT, '.well-known'), exist_ok=True)
    open(os.path.join(OUT, '.well-known', 'security.txt'), 'w').write(f'Contact: https://effectdraft.com/contact/\nExpires: {(datetime.date.today() + datetime.timedelta(days=330)).isoformat()}T00:00:00Z\nPreferred-Languages: ar, en\nCanonical: https://effectdraft.com/.well-known/security.txt\nPolicy: https://effectdraft.com/security/\n')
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
        '- [Plans](https://effectdraft.com/plans/): free with an account\n'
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
        if root: open(os.path.join(OUT, 'ar', 'blog', 'feed.xml'), 'w').write(feed)  # where blog.effectdraft.com/ar/ is served from
    find_index()
    print('built', sum(len(f) for _, _, f in os.walk(OUT)), 'files into', os.path.abspath(OUT))
