"""effectdraft.com/story/: who owns the name and what others may do with it, how the idea became the apps, and what is next.
The dates are those of the two repositories. The name is claimed with ™ and nothing here says it is registered: when a
registration number exists it goes in NAME_NUMBER, and the page shows ® and the number by itself."""
NAME_NUMBER = ''  # e.g. 'Egypt 000000'

def story_page(L, b):
    """b is build.py itself: its Page, tile, head and the rest."""
    E = b.E; p = b.Page(L, 'story/'); t = p.t
    mark = '®' if NAME_NUMBER else '™'
    steps = [
      (t('The idea', 'الفكرة'), '', t('One place for everything a creator makes: video, motion, photos, sound, design, documents and 3D. One account opens all of it, free, and Arabic is a first language in it, not a translation.', 'مكان واحد لكل حاجة المبدع بيعملها: فيديو وموشن وصور وصوت وتصميم ومستندات و3D. حساب واحد بيفتح كله، مجانًا، والعربي فيه لغة أولى مش ترجمة.'), '#74AAFF'),
      (t('The engine first', 'المحرك الأول'), t('13 December 2026', '13 ديسمبر 2026'), t('Instead of nineteen separate programs, one engine under all of them: Draft Core, written in C++. What one app learns, every app has.', 'بدل 19 برنامج كل واحد لوحده، محرك واحد تحتهم كلهم: Draft Core، مكتوب بـ C++. اللي برنامج يتعلمه، كل البرامج تعرفه.'), '#7C6CFF'),
      (t('The name', 'الاسم'), t('20 December 2026', '20 ديسمبر 2026'), t('EffectDraft: every effect starts as a draft. The nineteen apps carry the same word, and the cut E is the sign of all of them.', 'EffectDraft: كل أثر بيبدأ بمسودة. البرامج الـ 19 شايلة نفس الكلمة، وحرف الـ E المقصوص علامتهم كلهم.'), '#D65BFF'),
      (t('Free for everybody', 'مجاني للكل'), t('21 December 2026', '21 ديسمبر 2026'), t('The plans and prices were dropped. Every app is free with an account, and Draft AI, QuickDraft, FotoDraft, PDFDraft and the fonts opened in the browser.', 'الخطط والأسعار اتشالت. كل البرامج مجانية بحساب، وDraft AI وQuickDraft وFotoDraft وPDFDraft والخطوط اشتغلوا في المتصفح.'), '#FF5A4E'),
      (t('The same engine on the web', 'نفس المحرك على الويب'), t('December 2026', 'ديسمبر 2026'), t('FotoDraft in the browser joins its layers with Draft Core itself, the same code as on the desktop, so a picture looks the same in both.', 'FotoDraft في المتصفح بيركّب الطبقات بـ Draft Core نفسه، نفس كود الكمبيوتر، فالصورة بتطلع واحدة في الاتنين.'), '#F0A34A')]
    nxt = [(t('Very soon', 'قريبًا جدًا'), t('EffectDraft Suite and FilmDraft Pro on Windows', 'EffectDraft Suite وFilmDraft Pro على Windows'), t('Suite installs the app you asked for by itself and keeps it up to date.', 'Suite بيثبّت البرنامج اللي طلبته لوحده وبيحدّثه.')),
           (t('After it', 'بعدها'), t('The other desktop apps, one after another', 'باقي برامج الكمبيوتر، واحد ورا التاني'), t('Each one opens when it is ready to work in, not before.', 'كل برنامج يفتح لما يبقى جاهز للشغل فعلًا، مش قبل كده.')),
           (t('Then', 'وبعدين'), 'macOS', t('The same apps and the same projects on the Mac.', 'نفس البرامج ونفس المشاريع على الماك.'))]
    own = [('effectdraft-suite', 'EffectDraft Suite'), ('draftai', 'Draft AI'), ('draftfonts', 'Draft Fonts'), ('effectdraft-suite', 'Draft Core')]
    names = (''.join(f'<li>{b.tile(a, 34)}<bdi>{a["n"]}</bdi></li>' for a in b.APPS) + ''.join(f'<li>{b.suite_app_icon(k, 34)}<bdi>{n}</bdi></li>' for k, n in own))
    ok = [t('Say the name when you talk or write about EffectDraft, teach it or review it.', 'تقول الاسم وانت بتتكلم أو بتكتب عن EffectDraft أو بتشرحه أو بتقيّمه.'), t('Say “made with FilmDraft Pro” about something you made with it.', 'تكتب «معمول بـ FilmDraft Pro» على حاجة عملتها بيه.'), t('Link to the website.', 'تحط رابط للموقع.')]
    no = [t('Name a company, a program, a website, a channel or an account EffectDraft, or a name that people could take for it.', 'تسمّي شركة أو برنامج أو موقع أو قناة أو حساب EffectDraft، أو اسم الناس ممكن تفتكره هو.'), t('Use the logo, the cut E or the app icons as your own, or change them.', 'تستخدم اللوجو أو حرف الـ E المقصوص أو أيقونات البرامج كأنها بتاعتك، أو تعدّل فيها.'), t('Say or hint that EffectDraft made, backs or approves something it did not.', 'تقول أو تلمّح إن EffectDraft عمل أو بيدعم أو موافق على حاجة هو ما عملهاش.')]
    li = lambda xs: ''.join(f'<li>{E(x)}</li>' for x in xs)
    road = ''.join(f'<li style="--c:{c}"><i aria-hidden="true"></i><h3>{E(a)}</h3>{f"<time>{d}</time>" if d else ""}<p>{E(x)}</p></li>' for a, d, x, c in steps)
    after = ''.join(f'<div><small class="nx">{E(a)}</small><b>{E(x)}</b><p>{E(c)}</p></div>' for a, x, c in nxt)
    state = (t('Registered: ', 'مسجّل: ') + NAME_NUMBER) if NAME_NUMBER else t('The ™ sign says the name is claimed and in use. Its official registration has not been completed yet; when it is, the number will be written here.', 'علامة ™ معناها إن الاسم له صاحب ومستخدم. التسجيل الرسمي لسه ما خلصش، ولما يخلص رقمه هيتكتب هنا.')
    lead = t('EffectDraft, its logo, and the names and icons of its apps belong to Ahmed Qassim, the owner of EffectDraft. No one else may use them for a product, a company or a service.', 'EffectDraft واللوجو وأسماء البرامج وأيقوناتها ملك أحمد قاسم، صاحب EffectDraft. ممنوع حد تاني يستخدمها لمنتج أو شركة أو خدمة.')
    body = (b.head(p, t('Our story and our name — EffectDraft', 'قصتنا واسمنا — EffectDraft'), t('Who owns the EffectDraft name, how the idea became nineteen apps, and what comes next.', 'مين صاحب اسم EffectDraft، والفكرة بقت 19 برنامج إزاي، وإيه اللي جاي.'), 'The EffectDraft story: the idea, the steps so far, what is next, and the rules for using the name.', css=('css/openings.css',))
      + b.opening(p, 'story', '') + f'<script src="{p.asset("js/opening.js")}"></script>\n'
      + b.nav(p, '') + '<main id="main">\n'
      + b.phero(p, 'EffectDraft', t('How it began, and whose name it is.', 'بدأنا إزاي، والاسم ده لمين.'), t('The idea, the steps so far, what comes next, and the rules for the name.', 'الفكرة، والخطوات لحد دلوقتي، واللي جاي، وقواعد استخدام الاسم.'))
      + f'<section class="sec"><div class="wrap"><h2 class="reveal">{t("From an idea to nineteen apps", "من فكرة لـ 19 برنامج")}</h2><ol class="road">{road}</ol></div></section>\n'
      + f'<section class="sec"><div class="wrap"><h2 class="reveal">{t("What comes next", "هنكمّل إزاي")}</h2><div class="cards3">{after}</div></div></section>\n'
      + f'<section class="sec" id="name"><div class="wrap nm"><div class="nm-top"><h2 class="reveal">{t("The name and who owns it", "الاسم وصاحبه")}</h2>'
      + f'<p class="nm-word" dir="ltr"><img src="{p.asset("brand/effectdraft-logo-white.svg")}" alt="EffectDraft" width="300" height="40"><sup>{mark}</sup></p><p class="lead">{lead}</p><p class="nm-state">{state}</p></div>'
      + f'<div class="nm-two"><article class="nm-ok"><h3>{t("You may", "مسموح")}</h3><ul>{li(ok)}</ul></article><article class="nm-no"><h3>{t("You may not", "ممنوع")}</h3><ul>{li(no)}</ul></article></div>'
      + f'<h3 class="nm-h">{t("The names this covers", "الأسماء اللي داخلة في الكلام ده")}</h3><ul class="nm-names">{names}</ul>'
      + f'<p class="nm-state">{t("Saw the name used wrongly, or want permission?", "شفت الاسم مستخدم غلط، أو عايز إذن؟")} <a href="{p.href("contact/")}">{t("Write to us", "كلّمنا")}</a></p></div></section>\n</main>\n'
      + b.foot(p, []))
    b.write(p, body)
