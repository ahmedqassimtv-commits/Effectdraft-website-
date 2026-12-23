"""The opening of each EffectDraft web app: the app's icon in the exact middle, over a short film of what the app does.
The film is drawn by the page itself (openings.css), so it starts with the first paint, is sharp on any screen and
downloads nothing but a photo the app already uses. suite-web.js keeps it up for one play at the first opening of a visit."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
APPS = [a for a in json.loads(open(os.path.join(HERE, 'assets/js/apps.js')).read().split('= ', 1)[1].rstrip().rstrip(';'))]


def _tile(a):
    return (f'<svg viewBox="0 0 1024 1024"><rect width="1024" height="1024" rx="228" fill="{a["c"]}"/>'
            f'<path d="{a["d"]}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></svg>')


def _home(p):
    """Every app goes past: rows of icons, one to the right and the next to the left."""
    row = lambda r: '<div class="op-row">' + ''.join(_tile(APPS[(i * 5 + r * 7) % len(APPS)]) for i in range(12)) + '</div>'
    return '<div class="op-wall">' + ''.join(row(r) for r in range(9)) + '</div>'


def _draftai(p):
    """The Draft AI showreel (src3/film/ai.html). The first time on a browser it plays whole, with Skip; after that, once a
    visit, only its last seconds, where the name comes together. suite-web.js decides which."""
    return (f'<video muted playsinline preload="none" data-reel="{p.asset("film/draft-ai-2.mp4")}" data-tall="{p.asset("film/draft-ai-2-tall.mp4")}"></video>'
            f'<div class="op-bar" data-reelbar hidden><button type="button" class="op-skip" data-reelskip>{p.t("Skip", "تخطّي")}</button>'
            f'<button type="button" class="op-skip op-sound" data-reelsound aria-pressed="false" data-on="{p.t("Turn sound on", "شغّل الصوت")}" data-off="{p.t("Turn sound off", "أوقف الصوت")}" aria-label="{p.t("Turn sound on", "شغّل الصوت")}">'
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button></div>')


def _quickdraft(p):
    """A poster puts itself together, then the same design becomes a story and a wide post."""
    t = p.t
    return (f'<div class="op-page"><b class="op-disc"></b><img src="{p.asset("img/photos/coffee.jpg")}" alt="">'
            f'<div class="op-type" dir="{"rtl" if p.L == "ar" else "ltr"}"><p>{t("Espresso", "اسبريسو")}</p><p>{t("Monday", "الاتنين")}</p><p class="sm">{t("Every cup starts as a draft", "كل فنجان بيبدأ مسودة")}</p><u></u></div></div><s class="op-gx"></s><s class="op-gy"></s>')


def _fotodraft(p):
    """A photo goes from its flat original to its finished colours behind a moving edge."""
    pic = p.asset("img/photos/felucca.jpg")
    return (f'<img class="op-flat" src="{pic}" alt=""><img class="op-graded" src="{pic}" alt=""><s class="op-edge"></s>'
            '<svg class="op-curve" viewBox="0 0 100 100"><path class="g" d="M0 33.300H100M0 66.600H100M33.300 0V100M66.600 0V100"/><path class="c" pathLength="1" d="M0 100C30 92 34 60 50 48S78 6 100 0"/></svg>')


def _pdfdraft(p):
    """Pages fly in, stack into one file, and it is highlighted and signed."""
    text = ''.join(f'<i style="--w:{w}%"></i>' for w in (100, 94, 97, 88, 100, 72))
    sheet = lambda n, extra='': f'<div class="op-sheet n{n}"><p dir="auto">{p.t("Every effect starts as a draft", "كل تأثير بيبدأ مسودة")}</p>{text}{extra}</div>'
    sign = '<svg viewBox="0 0 200 60"><path pathLength="1" d="M6 42C22 4 38 2 34 30S22 58 44 34 62 20 60 38s18-2 26-14 10 22 20 14 14-26 20-12 10 16 22 4 24-6 42-10"/></svg>'
    return sheet(1) + sheet(2) + sheet(3) + sheet(4, sign)


def _draftfonts(p):
    """Letters of both scripts go by on their guides, then one word is set and measured in the middle."""
    rows = ('ع A ك R ه g', 'Q ش S ي & م', 'a غ R ق ؟ B', 'ج e لا G ص k', 'M ح y ئ T و')
    ink = ('#1b1038', '#fff', '#E4F25A', '#FFB3D9', '#1b1038', '#fff')
    row = lambda r, i: f'<div class="op-gl r{i}">' + ''.join(f'<b style="color:{ink[(k + i * 2) % 6]};font-weight:{(400, 700, 900)[(k + i) % 3]}">{c}</b>' for k, c in enumerate((r + ' ' + r).split())) + '</div>'
    return ''.join(row(r, i) for i, r in enumerate(rows)) + '<s class="g1"></s><s class="g2"></s><s class="g3"></s>'


FILMS = {'draftfonts': _draftfonts, 'home': _home, 'draftai': _draftai, 'quickdraft': _quickdraft, 'fotodraft': _fotodraft, 'pdfdraft': _pdfdraft}


def opening(p, app, icon, cls=''):
    return (f'<div class="edh-splash op op-{app}{" " + cls if cls else ""}" data-opening="{app}" aria-hidden="true">'
            f'<div class="op-film">{FILMS[app](p)}</div><div class="op-icon">{icon}</div></div>')
