#!/usr/bin/env python3
"""The emails EffectDraft sends, in English and Arabic, in the site's look.
   python3 emails.py  ->  ../emails/<lang>/<name>.html and .txt, and the two pictures they use under assets/brand/.
   The HTML is built from tables with inline styles so it shows the same in Gmail, Outlook, Apple Mail and phones.
   Fill the {{placeholders}} on the server before sending."""
import json, os, html
try:
    import cairosvg
except ImportError:
    cairosvg = None

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'emails')
BRAND = os.path.join(HERE, 'assets', 'brand')
SITE = 'https://effectdraft.com'
E = html.escape

# ---------- the two pictures: the white wordmark, and the EffectDraft mark full of app icons (the site's opening) ----------
def pictures():
    if cairosvg is None:
        return
    logo = open(os.path.join(BRAND, 'effectdraft-logo-white.svg')).read()
    cairosvg.svg2png(bytestring=logo.encode(), write_to=os.path.join(BRAND, 'email-logo.png'), output_width=450)  # 3x of 150 px
    apps = json.loads(open(os.path.join(HERE, 'assets/js/apps.js')).read().split('= ', 1)[1].rstrip().rstrip(';'))
    W, H, M = 1200, 520, 340           # picture size and the mark's size, at 2x
    mx, my = (W - M) / 2, (H - M) / 2
    P = M / 2.6; gap = P * .16; T = P - gap; rowp = P * .64
    tiles = []
    half = int(W / 2 / P) + 2
    for c in range(-half, half):
        for r in range(-8, 9):
            a = apps[((r * 87 + c * 7) % len(apps) + len(apps)) % len(apps)]
            x = W / 2 + c * P + gap / 2; y = H / 2 + r * rowp - T / 2
            s = T / 1024
            tiles.append(f'<g transform="translate({x:.1f} {y:.1f}) scale({s:.5f})"><rect width="1024" height="1024" rx="228" fill="{a["c"]}"/>'
                         f'<rect width="1024" height="1024" rx="228" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="8"/>'
                         f'<path d="{a["d"]}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></g>')
    mark = f'M{mx} {my}h{M}v{M}h{-M}Z M{mx + M} {my + M * 56 / 240}L{mx + M * 96 / 240} {my + M * 92 / 240}H{mx + M}Z M{mx + M} {my + M * 148 / 240}L{mx + M * 96 / 240} {my + M * 184 / 240}H{mx + M}Z'
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
           f'<defs><clipPath id="m"><path clip-rule="evenodd" d="{mark}"/></clipPath><radialGradient id="g" cx="50%" cy="50%" r="60%"><stop offset="0" stop-color="#17171c"/><stop offset="1" stop-color="#0b0b0d"/></radialGradient></defs>'
           f'<rect width="{W}" height="{H}" fill="url(#g)"/><g clip-path="url(#m)"><rect x="{mx}" y="{my}" width="{M}" height="{M}" fill="#0b0b0d"/>'
           f'<g transform="rotate(-4 {W / 2} {H / 2})">{"".join(tiles)}</g></g></svg>')
    cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(BRAND, 'email-hero.png'))
    # all 19 apps, organized in a named grid (the waitlist email picture), 2x of the 600px email width
    W, H, cols, pad, top = 1200, 800, 5, 56, 44
    cell_w = (W - pad * 2) / cols; cell_h = (H - top - 36) / 4; icon = 118
    cells = []
    for i, a in enumerate(apps):
        cx = pad + (i % cols) * cell_w + cell_w / 2; cy = top + (i // cols) * cell_h
        x, y = cx - icon / 2, cy
        s = icon / 1024
        cells.append(f'<g transform="translate({x:.1f} {y:.1f}) scale({s:.5f})"><rect width="1024" height="1024" rx="228" fill="{a["c"]}"/>'
                     f'<rect width="1024" height="1024" rx="228" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="8"/>'
                     f'<path d="{a["d"]}" transform="translate(256 256) scale(2.1333)" fill="#101114" fill-rule="evenodd"/></g>'
                     f'<text x="{cx:.1f}" y="{y + icon + 34:.1f}" text-anchor="middle" font-family="Geist,Helvetica,Arial,sans-serif" font-size="25" font-weight="600" fill="#f4f4f5">{E(a["n"])}</text>')
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">'
           f'<defs><radialGradient id="g" cx="50%" cy="0%" r="90%"><stop offset="0" stop-color="#17171c"/><stop offset="1" stop-color="#0b0b0d"/></radialGradient></defs>'
           f'<rect width="{W}" height="{H}" fill="url(#g)"/>{"".join(cells)}</svg>')
    cairosvg.svg2png(bytestring=svg.encode(), write_to=os.path.join(BRAND, 'email-apps.png'))

# ---------- the frame every email shares ----------
FONT = {'en': "'Geist','IBM Plex Sans',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif",
        'ar': "'IBM Plex Sans Arabic',Tahoma,'Segoe UI',Arial,sans-serif"}
def frame(L, title, preheader, body, hero=False, unsubscribe=False):
    rtl = L == 'ar'; al = 'right' if rtl else 'left'; f = FONT[L]
    t = lambda en, ar: ar if rtl else en
    hero_img = 'email-apps.png' if hero == 'apps' else 'email-hero.png'
    hero_alt = t('All 19 EffectDraft apps', 'كل تطبيقات EffectDraft الـ19') if hero == 'apps' else ''
    hero_html = f'''<tr><td style="padding:0 0 8px"><img src="{SITE}/assets/brand/{hero_img}" width="600" alt="{hero_alt}" style="display:block;width:100%;max-width:600px;height:auto;border:0;border-radius:18px"></td></tr>''' if hero else ''
    unsub = f'<br><a href="{{{{unsubscribe_link}}}}" style="color:#71717a;text-decoration:underline">{t("Unsubscribe", "إلغاء الاشتراك")}</a>' if unsubscribe else ''
    return f'''<!DOCTYPE html>
<html lang="{L}" dir="{"rtl" if rtl else "ltr"}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>{E(title)}</title>
<style>
@media (max-width:620px){{.card{{padding:28px 22px!important}}.h1{{font-size:26px!important}}.code td{{font-size:24px!important;width:40px!important;height:52px!important}}}}
a{{color:#f4f4f5}}
</style>
</head>
<body style="margin:0;padding:0;background:#09090b;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#09090b">{E(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#09090b">
<tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td style="padding:0 6px 22px" align="{al}"><a href="{SITE}/{"ar/" if rtl else ""}" style="text-decoration:none"><img src="{SITE}/assets/brand/email-logo.png" width="150" height="20" alt="EffectDraft" style="display:block;border:0;width:150px;height:auto"></a></td></tr>
{hero_html}
<tr><td class="card" dir="{"rtl" if rtl else "ltr"}" style="background:#151518;border-radius:22px;padding:40px 40px 36px;border:1px solid #232328;font-family:{f};color:#f4f4f5;text-align:{al}">
{body}
</td></tr>
<tr><td dir="{"rtl" if rtl else "ltr"}" style="padding:26px 8px 0;font-family:{f};font-size:12.5px;line-height:1.7;color:#71717a;text-align:{al}">
{t("Every effect starts as a draft.", "كل أثرٍ يبدأ بمسودة.")}<br>
{t("Questions? Write to", "عندك سؤال؟ راسلنا على")} <a href="mailto:support@effectdraft.com" style="color:#a1a1aa;text-decoration:none" dir="ltr">support@effectdraft.com</a><br>
© {{{{year}}}} EffectDraft · <a href="{SITE}/{"ar/" if rtl else ""}privacy/" style="color:#71717a;text-decoration:underline">{t("Privacy", "الخصوصية")}</a> · <a href="{SITE}/{"ar/" if rtl else ""}terms/" style="color:#71717a;text-decoration:underline">{t("Terms", "الشروط")}</a>{unsub}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
'''

def h1(text, f): return f'<h1 class="h1" style="margin:0 0 14px;font-family:{f};font-size:30px;line-height:1.2;font-weight:600;letter-spacing:-.02em;color:#ffffff">{text}</h1>'
def p(text, f, color='#a1a1aa', size=16, mt=0): return f'<p style="margin:{mt}px 0 0;font-family:{f};font-size:{size}px;line-height:1.65;color:{color}">{text}</p>'
def button(text, link, f): return f'''<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 6px"><tr><td style="border-radius:999px;background:#f4f4f5"><a href="{link}" style="display:inline-block;padding:15px 30px;font-family:{f};font-size:16px;font-weight:600;color:#0b0b0d;text-decoration:none;border-radius:999px">{text}</a></td></tr></table>'''
def code(f):
    cells = ''.join(f'<td align="center" style="width:48px;height:60px;background:#0b0b0d;border:1px solid #2a2a30;border-radius:12px;font-family:\'SF Mono\',Menlo,Consolas,monospace;font-size:30px;font-weight:600;color:#ffffff">{{{{code_{i}}}}}</td><td style="width:8px"></td>' for i in range(1, 7))
    return f'<table role="presentation" class="code" cellpadding="0" cellspacing="0" border="0" dir="ltr" style="margin:26px 0 8px"><tr>{cells}</tr></table>'
def facts(rows, f):
    tr = ''.join(f'<tr><td style="padding:9px 0;font-family:{f};font-size:14px;color:#71717a;width:110px;vertical-align:top">{k}</td><td style="padding:9px 0;font-family:{f};font-size:15px;color:#f4f4f5" dir="ltr">{v}</td></tr>' for k, v in rows)
    return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px;border-top:1px solid #2a2a30;border-bottom:1px solid #2a2a30">{tr}</table>'

MAILS = {}
def mail(name):
    def deco(fn): MAILS[name] = fn; return fn
    return deco

@mail('verify-code')
def _(L, t, f):
    subject = t('Your EffectDraft code: {{code}}', 'رمز EffectDraft الخاص بك: {{code}}')
    body = (h1(t('Confirm your email', 'أكّد بريدك الإلكتروني'), f)
            + p(t('Hi {{name}}, enter this code on the page that asked for it to finish creating your account.', 'أهلًا {{name}}، اكتب هذا الرمز في الصفحة التي طلبته لتكمل إنشاء حسابك.'), f)
            + code(f) + p(t('The code works for 15 minutes. If you did not try to create an account, you can ignore this email.', 'الرمز صالح لمدة 15 دقيقة. إذا لم تحاول إنشاء حساب، يمكنك تجاهل هذه الرسالة.'), f, '#71717a', 14, 18))
    text = t('Confirm your email\n\nHi {{name}}, your EffectDraft code is: {{code}}\nIt works for 15 minutes. If you did not try to create an account, ignore this email.',
             'أكّد بريدك الإلكتروني\n\nأهلًا {{name}}، رمز EffectDraft الخاص بك: {{code}}\nالرمز صالح لمدة 15 دقيقة. إذا لم تحاول إنشاء حساب، تجاهل هذه الرسالة.')
    return subject, t('Your code is {{code}}', 'رمزك هو {{code}}'), body, text, False, False

@mail('welcome')
def _(L, t, f):
    subject = t('Welcome to EffectDraft', 'أهلًا بك في EffectDraft')
    body = (h1(t('Welcome, {{name}}.', 'أهلًا بك يا {{name}}.'), f)
            + p(t('Your EffectDraft account is ready. One account for FilmDraft Pro, MotionDraft Pro, FotoDraft, Draft Fonts and every app in EffectDraft Suite.', 'حسابك في EffectDraft جاهز. حساب واحد لـ FilmDraft Pro وMotionDraft Pro وFotoDraft وDraft Fonts وكل تطبيقات EffectDraft Suite.'), f)
            + button(t('Open your account', 'افتح حسابك'), f'{SITE}/{"ar/" if L == "ar" else ""}account/', f)
            + p(t('Nineteen apps. One engine. We will write when the first downloads open.', 'تسعة عشر تطبيقًا. محرك واحد. سنراسلك عندما تفتح أول التنزيلات.'), f, '#71717a', 14, 14))
    text = t('Welcome, {{name}}.\n\nYour EffectDraft account is ready.\nOpen your account: https://effectdraft.com/account/',
             'أهلًا بك يا {{name}}.\n\nحسابك في EffectDraft جاهز.\nافتح حسابك: https://effectdraft.com/ar/account/')
    return subject, t('Your account is ready.', 'حسابك جاهز.'), body, text, True, False

@mail('signin-alert')
def _(L, t, f):
    subject = t('New sign-in to your EffectDraft account', 'تسجيل دخول جديد إلى حسابك في EffectDraft')
    body = (h1(t('New sign-in', 'تسجيل دخول جديد'), f)
            + p(t('Hi {{name}}, your EffectDraft account was just used to sign in.', 'أهلًا {{name}}، تم تسجيل الدخول إلى حسابك في EffectDraft الآن.'), f)
            + facts([(t('When', 'الوقت'), '{{time}}'), (t('Device', 'الجهاز'), '{{device}} · {{browser}}'), (t('Where', 'المكان'), '{{location}}'), ('IP', '{{ip}}')], f)
            + p(t('If this was you, there is nothing to do.', 'إذا كنت أنت، فلا شيء عليك.'), f, '#f4f4f5', 16, 18)
            + p(t('If it was not you, change your password now and sign out of every device.', 'إذا لم تكن أنت، غيّر كلمة المرور الآن واخرج من كل الأجهزة.'), f)
            + button(t('Secure my account', 'أمّن حسابي'), '{{secure_link}}', f))
    text = t('New sign-in\n\nHi {{name}}, your EffectDraft account was just used to sign in.\nWhen: {{time}}\nDevice: {{device}} · {{browser}}\nWhere: {{location}}\nIP: {{ip}}\n\nIf this was not you, secure your account: {{secure_link}}',
             'تسجيل دخول جديد\n\nأهلًا {{name}}، تم تسجيل الدخول إلى حسابك في EffectDraft الآن.\nالوقت: {{time}}\nالجهاز: {{device}} · {{browser}}\nالمكان: {{location}}\nIP: {{ip}}\n\nإذا لم تكن أنت، أمّن حسابك: {{secure_link}}')
    return subject, t('{{device}} · {{location}}', '{{device}} · {{location}}'), body, text, False, False

@mail('reset-password')
def _(L, t, f):
    subject = t('Reset your EffectDraft password', 'استعادة كلمة مرور EffectDraft')
    body = (h1(t('Choose a new password', 'اختر كلمة مرور جديدة'), f)
            + p(t('Hi {{name}}, someone asked to reset the password for this account. If it was you, choose a new one here.', 'أهلًا {{name}}، طلب أحدهم استعادة كلمة مرور هذا الحساب. إذا كنت أنت، اختر كلمة مرور جديدة من هنا.'), f)
            + button(t('Choose a new password', 'اختر كلمة مرور جديدة'), '{{link}}', f)
            + p(t('The link works for one hour and only once. If you did not ask for it, ignore this email; your password stays the same.', 'الرابط صالح لساعة واحدة ولمرة واحدة. إذا لم تطلبه، تجاهل هذه الرسالة وستبقى كلمة مرورك كما هي.'), f, '#71717a', 14, 14))
    text = t('Choose a new password\n\nHi {{name}}, use this link to choose a new password (one hour, one use):\n{{link}}\n\nIf you did not ask for it, ignore this email.',
             'اختر كلمة مرور جديدة\n\nأهلًا {{name}}، استخدم هذا الرابط لاختيار كلمة مرور جديدة (ساعة واحدة، مرة واحدة):\n{{link}}\n\nإذا لم تطلبه، تجاهل هذه الرسالة.')
    return subject, t('The link works for one hour.', 'الرابط صالح لساعة واحدة.'), body, text, False, False

@mail('password-changed')
def _(L, t, f):
    subject = t('Your EffectDraft password was changed', 'تم تغيير كلمة مرور EffectDraft')
    body = (h1(t('Password changed', 'تم تغيير كلمة المرور'), f)
            + p(t('Hi {{name}}, the password for your EffectDraft account was changed on {{time}}, and every other device was signed out.', 'أهلًا {{name}}، تم تغيير كلمة مرور حسابك في EffectDraft في {{time}}، وتم الخروج من كل الأجهزة الأخرى.'), f)
            + p(t('If you did not do this, write to us straight away.', 'إذا لم تفعل ذلك، راسلنا فورًا.'), f, '#f4f4f5', 16, 16)
            + button(t('Contact support', 'تواصل مع الدعم'), 'mailto:support@effectdraft.com', f))
    text = t('Password changed\n\nHi {{name}}, the password for your EffectDraft account was changed on {{time}}.\nIf you did not do this, write to support@effectdraft.com straight away.',
             'تم تغيير كلمة المرور\n\nأهلًا {{name}}، تم تغيير كلمة مرور حسابك في EffectDraft في {{time}}.\nإذا لم تفعل ذلك، راسلنا فورًا على support@effectdraft.com.')
    return subject, t('If this was not you, tell us.', 'إذا لم تكن أنت، أخبرنا.'), body, text, False, False

@mail('waitlist')
def _(L, t, f):
    subject = t('You are on the EffectDraft waitlist', 'أنت في قائمة انتظار EffectDraft')
    body = (h1(t('You are on the list.', 'أنت في القائمة.'), f)
            + p(t('Thank you for joining. You will be among the first to try EffectDraft Suite and the flagship apps: FilmDraft Pro, MotionDraft Pro and FotoDraft.', 'شكرًا لانضمامك. ستكون من أوائل من يجرّبون EffectDraft Suite والتطبيقات الرئيسية: FilmDraft Pro وMotionDraft Pro وFotoDraft.'), f)
            + p(t('All 19 apps, one account: FilmDraft Pro · MotionDraft Pro · FotoDraft · AudioDraft · DraftEncoder · VectorDraft · DrawDraft · LayoutDraft · InterfaceDraft · ColorDraft · AssetDraft · ModelDraft · TextureDraft · MaterialDraft · SceneDraft · CharacterDraft · DocumentDraft · PDFDraft · QuickDraft.', 'كل التطبيقات الـ19 بحساب واحد: FilmDraft Pro · MotionDraft Pro · FotoDraft · AudioDraft · DraftEncoder · VectorDraft · DrawDraft · LayoutDraft · InterfaceDraft · ColorDraft · AssetDraft · ModelDraft · TextureDraft · MaterialDraft · SceneDraft · CharacterDraft · DocumentDraft · PDFDraft · QuickDraft.'), f, '#f4f4f5', 15, 16)
            + p(t('Wait for the first release — we will email you as soon as the first downloads open.', 'استنى أول إصدار — هنبعت لك أول ما أول التنزيلات تفتح.'), f, '#f4f4f5', 16, 16)
            + button(t('Explore the apps', 'اكتشف التطبيقات'), f'{SITE}/{"ar/" if L == "ar" else ""}apps/', f)
            + p(t('We will only write when there is something worth opening.', 'لن نراسلك إلا عندما يكون هناك ما يستحق.'), f, '#71717a', 14, 14))
    text = t('You are on the list.\n\nThank you for joining the EffectDraft waitlist. Wait for the first release — we will email you as soon as the first downloads open.\nExplore the apps: https://effectdraft.com/apps/\n\nUnsubscribe: {{unsubscribe_link}}',
             'أنت في القائمة.\n\nشكرًا لانضمامك لقائمة انتظار EffectDraft. استنى أول إصدار — هنبعت لك أول ما أول التنزيلات تفتح.\nاكتشف التطبيقات: https://effectdraft.com/ar/apps/\n\nإلغاء الاشتراك: {{unsubscribe_link}}')
    return subject, t('Thank you for joining.', 'شكرًا لانضمامك.'), body, text, 'apps', True

if __name__ == '__main__':
    pictures()
    index = []
    for L in ('en', 'ar'):
        os.makedirs(os.path.join(OUT, L), exist_ok=True)
        t = (lambda en, ar: ar) if L == 'ar' else (lambda en, ar: en)
        for name, fn in MAILS.items():
            subject, pre, body, text, hero, unsub = fn(L, t, FONT[L])
            open(os.path.join(OUT, L, name + '.html'), 'w').write(frame(L, subject, pre, body, hero, unsub))
            open(os.path.join(OUT, L, name + '.txt'), 'w').write(text + '\n\n— EffectDraft · support@effectdraft.com\n')
            index.append({'name': name, 'lang': L, 'subject': subject, 'html': f'{L}/{name}.html', 'text': f'{L}/{name}.txt'})
    json.dump({'from': 'EffectDraft <no-reply@effectdraft.com>', 'reply_to': 'support@effectdraft.com',
               'note': 'Replace every {{placeholder}} before sending. The verify code goes in {{code}} and, one digit each, in {{code_1}} to {{code_6}}. {{year}} is the current year.',
               'emails': index}, open(os.path.join(OUT, 'emails.json'), 'w'), indent=2, ensure_ascii=False)
    print('emails:', len(index))
