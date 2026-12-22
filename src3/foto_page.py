"""FotoDraft on the web (effectdraft.com/fotodraft/): the page around the editor.

The start screen (open, new, samples, files from the cloud) sits under the app bar every web app has. Once a picture is
open the editor takes the whole window: a header with the menus, the options of the tool, the tool bar, the picture with
its task bar, the panels with their rail, and a status line. Everything inside is filled by assets/js/foto-*.js."""


def shell(p, icon, splash, app_bar, account_menu, help_and_bell):
    t = p.t
    svg = lambda d, s=20: (f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" '
                           f'stroke-linejoin="round" aria-hidden="true"><path d="{d}"/></svg>')
    CLOSE, DOWN, OPEN = 'M6 6l12 12M18 6 6 18', 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14', 'M12 15V4M7.5 8.5 12 4l4.5 4.5M4 15v5h16v-5'
    ib = lambda attr, label, d, cls='': f'<button type="button" class="ft-ib {cls}" {attr} aria-label="{label}" title="{label}">{svg(d)}</button>'
    sizes = (('1080x1080', t('Square post', 'بوست مربع')), ('1080x1350', t('Portrait post', 'بوست طولي')), ('1080x1920', t('Story', 'ستوري')),
             ('1920x1080', t('Full HD', 'فل HD')), ('1280x720', t('Video cover', 'غلاف فيديو')), ('2480x3508', t('A4, 300 ppi', 'A4 بدقة 300')))
    size = lambda s, l: (f'<button type="button" class="ft-size" data-size="{s}"><span class="pg"><i style="aspect-ratio:{s.replace("x", "/")};{"width" if int(s.split("x")[0]) >= int(s.split("x")[1]) else "height"}:100%"></i></span>'
                         f'<b>{l}</b><small dir="ltr">{s.replace("x", " × ")}</small></button>')
    samples = (('felucca', t('Felucca', 'فلوكة')), ('market', t('Market', 'سوق')), ('coffee', t('Coffee', 'قهوة')), ('cat', t('Cat', 'قطة')))
    start = f'''<main class="ft-start" data-start><div class="ft-home">
<header><div><h1>{t("Edit photos in your browser", "عدّل صورك في المتصفح")}</h1><p>{t("Layers, masks and adjustments that stay editable. Your files stay on this computer.", "طبقات وماسكات وتعديلات بتفضل تتعدّل. ملفاتك بتفضل على جهازك.")}</p></div>
<button type="button" class="ft-btn" data-back hidden>{t("Back to the picture", "ارجع للصورة")}</button></header>
<div class="ft-two-col"><button type="button" class="ft-openbig" data-open>{svg(OPEN, 28)}<b>{t("Open a file", "افتح ملف")}</b><span>{t("Pictures, PSD, PSB, AI, PDF and .fdraft, or drop one here.", "صور وPSD وPSB وAI وPDF و<bdi>.fdraft</bdi>، أو اسحب ملف هنا.")}</span></button>
<form class="ft-new" data-new><h2>{t("New picture", "صورة جديدة")}</h2><div class="ft-nrow"><label class="ft-f"><span>{t("Width", "العرض")}</span><span class="ft-in"><input type="number" data-nw value="1080" min="1" max="8000"><i>px</i></span></label>
<label class="ft-f"><span>{t("Height", "الارتفاع")}</span><span class="ft-in"><input type="number" data-nh value="1080" min="1" max="8000"><i>px</i></span></label>
<label class="ft-f"><span>{t("Background", "الخلفية")}</span><span class="ft-sel full"><span class="w"><select data-nb><option value="#ffffff">{t("White", "أبيض")}</option><option value="#000000">{t("Black", "أسود")}</option><option value="">{t("Transparent", "شفاف")}</option></select>{svg("M6 9l6 6 6-6", 14)}</span></span></label></div>
<button class="ft-btn pri">{t("Create", "اعمل")}</button></form></div>
<section data-kept hidden><h2>{t("Pick up where you stopped", "كمّل من مكان ما وقفت")}</h2><p class="ft-hint">{t("Kept on this computer by itself while you work.", "بيتحفظ لوحده على جهازك وإنت شغال.")}</p><div class="ft-keptg"></div></section>
<section data-recent hidden><h2>{t("Your files", "ملفاتك")}</h2><div class="ft-recent"></div></section>
<section><h2>{t("Ready sizes", "مقاسات جاهزة")}</h2><div class="ft-sizes">{"".join(size(*s) for s in sizes)}</div></section>
<section><h2>{t("Try it on a photo", "جرّبه على صورة")}</h2><div class="ft-samples">{"".join(f'<button type="button" data-sample="{k}"><img src="{p.asset("img/photos/" + k + ".jpg")}" alt="" loading="lazy" decoding="async"><span>{l}</span></button>' for k, l in samples)}</div></section>
</div></main>'''
    dlg = lambda k, title, body: f'<dialog class="ft-dlg" data-dlg="{k}"><header><h3>{title}</h3>{ib("data-close", t("Close", "اقفل"), CLOSE)}</header>{body}</dialog>'
    return f'''<div class="edh eds ft homing" id="main" data-signin="{p.account("signin/")}" data-foto data-photos="{p.asset("img/photos/")}">
{splash.format(icon(100))}
{app_bar}
{start}
<header class="ft-top"><button type="button" class="ft-ib ft-burger" data-burger aria-expanded="false" aria-label="{t("Menu", "القايمة")}">{svg("M4 7h16M4 12h16M4 17h16")}</button>
<a class="ft-logo" href="{p.web_app("fotodraft")}" data-home title="{t("FotoDraft home", "الرئيسية")}" aria-label="{t("FotoDraft home", "الرئيسية")}">{icon(28)}</a>
<nav class="ft-menubar" data-menubar aria-label="{t("Menus", "القوايم")}"></nav>
<input class="ft-name" data-name maxlength="80" aria-label="{t("Picture name", "اسم الصورة")}">
<span class="ft-end">{ib("data-undo", t("Undo", "تراجع"), "M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3")}{ib("data-redo", t("Redo", "إعادة"), "M15 5l5 5-5 5M20 10H10a5 5 0 0 0 0 10h3")}
{ib("data-find", t("Search commands", "دوّر على أمر"), "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20", "ft-find")}
<span class="ft-expw"><button type="button" class="ft-btn pri" data-export aria-expanded="false">{svg(DOWN, 17)}<span>{t("Download", "نزّل")}</span></button><div class="ft-pop ft-exp" data-exp hidden></div></span>
<span class="ft-acct">{help_and_bell}{account_menu}</span></span></header>
<div class="ft-opts" data-opts role="toolbar" aria-label="{t("Tool options", "إعدادات الأداة")}"></div>
<nav class="ft-tools" data-tools aria-label="{t("Tools", "الأدوات")}"></nav>
<div class="ft-stage" data-stage dir="ltr"><div class="ft-sheet" data-sheet><canvas data-view width="1" height="1"></canvas></div><canvas class="ft-over" data-over tabindex="-1"></canvas>
<div class="ft-task" data-task dir="{"rtl" if p.L == "ar" else "ltr"}" role="toolbar" aria-label="{t("Quick actions", "إجراءات سريعة")}" hidden></div><div class="ft-filter" data-filter dir="{"rtl" if p.L == "ar" else "ltr"}" hidden></div></div>
<button type="button" class="ft-dockb" data-dock data-geo-open data-geo-skip aria-label="{t("Layers and panels", "الطبقات واللوحات")}">{svg("M12 4 3 8.5l9 4.5 9-4.5zM3 12.5 12 17l9-4.5M3 16.5 12 21l9-4.5", 22)}</button>
<aside class="ft-dock"><div class="ft-panels"><section class="ft-card" data-upper></section>
<section class="ft-card ft-lay" data-layers><header><h3>{t("Layers", "الطبقات")}</h3></header><div class="ft-lhead" data-lhead></div><div class="ft-list" data-list role="tree" aria-label="{t("Layers", "الطبقات")}"></div><footer data-lfoot></footer></section></div>
<nav class="ft-rail" data-rail aria-label="{t("Panels", "اللوحات")}"></nav></aside>
<footer class="ft-status"><span class="ft-zoom" dir="ltr">{ib("data-zout", t("Zoom out", "صغّر"), "M5 12h14")}<input data-zoomv value="100%" aria-label="{t("Zoom", "التكبير")}">{ib("data-zin", t("Zoom in", "كبّر"), "M12 5v14M5 12h14")}</span>
{ib("data-zfit", t("Fit on screen", "على قد الشاشة"), "M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5")}<span data-dims dir="ltr"></span><span data-pos dir="ltr"></span></footer>
<div class="ft-pop ft-menu" data-menu hidden></div><div class="ft-toast" data-toast role="status" hidden></div>
<div class="ft-drop" data-drop hidden><div><b>{t("Drop to open", "سيبها عشان تتفتح")}</b><span>{t("Over an open picture, it comes in as a new layer.", "فوق صورة مفتوحة، بتدخل كطبقة جديدة.")}</span></div></div>
<dialog class="ft-dlg" data-dlg="ask"></dialog>
<dialog class="ft-dlg ft-pal" data-dlg="find"><label class="ft-in">{svg("M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20", 18)}<input type="text" placeholder="{t("Search tools and commands", "دوّر في الأدوات والأوامر")}" aria-label="{t("Search tools and commands", "دوّر في الأدوات والأوامر")}"></label><div data-found></div></dialog>
{dlg("keys", t("Keyboard shortcuts", "اختصارات الكيبورد"), '<div class="ft-keys"></div>')}
{dlg("lost", t("Not editable here yet", "لسه مش بيتعدّل هنا"), f'<p>{t("The file is open. These parts came in differently or are only named on their layer:", "الملف اتفتح. الأجزاء دي دخلت بشكل مختلف أو مكتوبة على طبقتها بس:")}</p><ul></ul><div class="ft-acts"><button type="button" class="ft-btn pri" data-close>{t("Continue", "كمّل")}</button></div>')}
</div>
'''
