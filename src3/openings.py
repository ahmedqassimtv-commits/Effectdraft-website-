"""The opening of each EffectDraft web app: the app's icon in the exact middle, over a short film of what the app does.
The film is drawn by the page itself (openings.css), so it starts with the first paint, is sharp on any screen and
downloads nothing but a photo the app already uses. suite-web.js keeps it up for one play at the first opening of a visit."""


def _reel(p, film, last=12.5, secs=15):
    """A film that fills the screen. The first time on a browser it plays whole, with Skip and a sound switch; after that, once a
    visit, only its last seconds, where the name comes together. suite-web.js and opening.js decide which."""
    return (f'<video muted playsinline preload="none" data-reel="{p.asset(f"film/{film}.mp4")}" data-tall="{p.asset(f"film/{film}-tall.mp4")}" data-last="{last}" data-secs="{secs}"></video>'
            f'<div class="op-bar" data-reelbar hidden><button type="button" class="op-skip" data-reelskip>{p.t("Skip", "تخطّي")}</button>'
            f'<button type="button" class="op-skip op-sound" data-reelsound aria-pressed="false" data-on="{p.t("Turn sound on", "شغّل الصوت")}" data-off="{p.t("Turn sound off", "أوقف الصوت")}" aria-label="{p.t("Turn sound on", "شغّل الصوت")}">'
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="on" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/><path class="off" d="M16 9.5l5 5M21 9.5l-5 5"/></svg></button></div>')


def _home(p):
    """EffectDraft Suite: the animals become the letters of the name (src3/film/open.js)."""
    return _reel(p, 'every-effect-1')


def _draftai(p):
    """The Draft AI showreel (src3/film/ai.html)."""
    return _reel(p, 'draft-ai-2')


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


def _assetdraft(p):
    """The library deals itself out: patterns, skies and stone fall into a wall around the icon."""
    art = ('khatam-night.svg', 't-dunes-dusk.jpg', 'scallops-coral.svg', 't-mesh-aurora.jpg', 'terrazzo-warm.svg', 'zellige-green.svg', 't-marble-white.jpg', 'weave-olive.svg', 't-night-sky.jpg', 'cut-bars-sky.svg', 't-mesh-sunset.jpg', 'girih-sand.svg')
    return '<div class="op-wall">' + ''.join(f'<img src="{p.asset("stock/" + a)}" alt="" style="--i:{i}">' for i, a in enumerate(art)) + '</div>'


def _draftfonts(p):
    """One letter is drawn, gets its weights and tries on ten typefaces (src3/film/fonts.js)."""
    return _reel(p, 'draft-fonts-1', 10.9, 13)


def _story(p):
    """What EffectDraft is and how it began, in the language of the page (src3/film/story.js)."""
    return _reel(p, f'our-story-1-{p.L}', 26.4, 29.4)


FILMS = {'story': _story, 'draftfonts': _draftfonts, 'home': _home, 'draftai': _draftai, 'quickdraft': _quickdraft, 'fotodraft': _fotodraft, 'pdfdraft': _pdfdraft, 'assetdraft': _assetdraft}


def opening(p, app, icon, cls=''):
    return (f'<div class="edh-splash op op-{app}{" " + cls if cls else ""}" data-opening="{app}" aria-hidden="true">'
            f'<div class="op-film">{FILMS[app](p)}</div><div class="op-icon">{icon}</div></div>')
