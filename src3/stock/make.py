"""The first collection of AssetDraft: patterns, backgrounds, shapes, moving backgrounds and sounds, all drawn and
computed here by EffectDraft. Nothing is taken from anywhere, so everything is given under CC0.

Usage: python3 src3/stock/make.py          writes src3/assets/stock/ (needs ffmpeg, OpenCV, numpy and scipy)
"""
import json, math, os, random, subprocess, wave
import cv2, numpy as np
from scipy.signal import butter, sosfilt

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'stock'); os.makedirs(OUT, exist_ok=True)
ITEMS = []
def item(k, kind, en, ar, tags, name, w=0, h=0, secs=0):
    ITEMS.append({'id': k, 'type': kind, 'en': en, 'ar': ar, 'tags': tags.split(','), 'file': name, 'w': w, 'h': h, 'secs': secs, 'size': os.path.getsize(os.path.join(OUT, name))})

# ---------- vectors ----------
def svg(k, kind, en, ar, tags, w, h, body, bg=None):
    s = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">' + (f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else '') + body + '</svg>\n'
    open(os.path.join(OUT, k + '.svg'), 'w', encoding='utf-8').write(s); item(k, kind, en, ar, tags, k + '.svg', w, h)
P = lambda pts, close=True: 'M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in pts) + ('Z' if close else '')
star = lambda cx, cy, n, r, q, a0=0: [(cx + (r if i % 2 == 0 else q) * math.cos(a0 + math.pi * i / n), cy + (r if i % 2 == 0 else q) * math.sin(a0 + math.pi * i / n)) for i in range(2 * n)]
def tile(k, en, ar, tags, step, cell, bg, n=8, defs=''):  # a motif repeated: the file itself repeats with no seam
    s = step * n; svg(k, 'pattern', en, ar, tags, s, s, f'<defs>{defs}<pattern id="p" width="{step}" height="{step}" patternUnits="userSpaceOnUse">{cell}</pattern></defs><rect width="{s}" height="{s}" fill="url(#p)"/>', bg)

# the eight-pointed star and the cross between four of them
s = 200; R = s / 2; q = R * math.cos(math.pi / 4) / math.cos(math.pi / 8) * math.cos(math.pi / 8) * 1.0824
khatam = star(s / 2, s / 2, 8, R, R * .7654)
tile('khatam-night', 'Khatam stars, night blue', 'نجمة خاتم، أزرق ليلي', 'islamic,arabic,star,geometric,ramadan,eid,نجمة,إسلامي,زخرفة,رمضان', s,
     f'<path d="{P(khatam)}" fill="#16365f"/><path d="{P(star(s/2, s/2, 8, R*.72, R*.72*.7654))}" fill="none" stroke="#e2b65b" stroke-width="3"/><path d="{P(star(s/2, s/2, 8, R*.34, R*.34*.7654, math.pi/8))}" fill="#e2b65b"/><path d="{P(khatam)}" fill="none" stroke="#e2b65b" stroke-width="5"/>', '#0c2340', 6)
r_ = 100; ch = 346.5; hexagram = lambda x, y, r: f'<path d="{P(star(x, y, 6, r, r / math.sqrt(3)))}"/>'; six = [(0, 0), (200, 0), (100, ch / 2), (0, ch), (200, ch)]
svg('girih-sand', 'pattern', 'Girih lines, warm sand', 'خطوط جيرية، رملي', 'islamic,arabic,geometric,lines,gold,إسلامي,خطوط,هندسي,زخرفة,دهبي', 1200, 1386, f'<defs><pattern id="p" width="200" height="{ch}" patternUnits="userSpaceOnUse"><g fill="#ecd3ae" stroke="#b4713a" stroke-width="6" stroke-linejoin="round">' + ''.join(hexagram(x, y, 100) for x, y in six) + '</g><g fill="#b4713a">' + ''.join(hexagram(x, y, 34) for x, y in six) + '</g></pattern></defs><rect width="1200" height="1386" fill="url(#p)"/>', '#f7ead6')
tile('zellige-green', 'Zellige tiles, green and white', 'زليج أخضر وأبيض', 'tiles,moroccan,arabic,mosaic,green,زليج,مغربي,بلاط,أخضر,إسلامي', 160,
     f'<path d="{P(star(80, 80, 4, 80, 40))}" fill="#0f6b52"/><path d="{P(star(80, 80, 4, 46, 23))}" fill="#f4efe2"/><circle cx="80" cy="80" r="10" fill="#d98a3a"/>' + ''.join(f'<path d="{P(star(x, y, 4, 60, 30, math.pi/4))}" fill="#123f3a"/><circle cx="{x}" cy="{y}" r="9" fill="#d98a3a"/>' for x in (0, 160) for y in (0, 160)), '#f4efe2', 8)
tile('scallops-coral', 'Scallops, coral', 'قشور مرجاني', 'waves,scales,sea,coral,summer,أمواج,بحر,مرجاني,صيف,قشور', 160,
     ''.join(f'<g transform="translate({x} {y})">' + ''.join(f'<circle r="{r}" fill="{c}"/>' for r, c in ((80, '#ff7a5c'), (62, '#ffe7d6'), (44, '#ff9d7e'), (26, '#ffe7d6'), (10, '#ff7a5c'))) + '</g>' for y, xs in ((0, (0, 160)), (40, (80,)), (80, (0, 160)), (120, (80,)), (160, (0, 160)), (200, (80,)), (240, (0, 160))) for x in xs), '#ff7a5c', 8)
bar = lambda x, w, y0, c: f'<path d="M{x + (240 - y0) / 2:.0f} {y0}h{w}l-60 120h-{w}z" fill="{c}"/>'
tile('cut-bars-sky', 'Cut bars, sky blue', 'شرايط مقطوعة، سماوي', 'stripes,diagonal,bold,blue,modern,شرايط,مايل,أزرق,حديث,تصميم', 240, ''.join(bar(x + (60 if y0 else 0), w, y0, c) for x in (-240, -120, 0, 120) for y0 in (0, 120) for dx, w, c in ((0, 56, '#74aaff'), (76, 22, '#10203f')) for x in (x + dx,)), '#dfeaff', 6)
tile('dots-halftone', 'Halftone dots', 'نقط هافتون', 'dots,halftone,comic,print,black,نقط,كوميكس,طباعة,أبيض وأسود,خلفية', 60,
     '<circle cx="15" cy="15" r="11" fill="#141416"/><circle cx="45" cy="45" r="11" fill="#141416"/><circle cx="45" cy="15" r="5" fill="#141416"/><circle cx="15" cy="45" r="5" fill="#141416"/>', '#f5f3ee', 20)
tile('weave-olive', 'Basket weave, olive', 'نسيج خوص، زيتي', 'weave,basket,craft,green,texture,نسيج,خوص,زيتي,يدوي,خامة', 160,
     ''.join(f'<g transform="translate({x} {y}) rotate({r} 40 40)">' + ''.join(f'<rect x="{4+i*20}" y="3" width="14" height="74" rx="5" fill="{c}"/>' for i, c in enumerate(('#8a9a4b', '#a5b363', '#8a9a4b', '#74843a'))) + '</g>' for x, y, r in ((0, 0, 0), (80, 0, 90), (0, 80, 90), (80, 80, 0))), '#3a4220', 8)
rnd = random.Random(7); terr = ''; put = []; wrap = lambda d: min(d % 800, -d % 800)
for i in range(9000):
    x, y, r, a = rnd.uniform(0, 800), rnd.uniform(0, 800), 46 * .16 ** (i / 9000) , rnd.uniform(0, 6.28)
    if any(math.hypot(wrap(x - u), wrap(y - v)) < r + q + 5 for u, v, q in put): continue
    put.append((x, y, r)); n = rnd.randint(5, 7); c = rnd.choice(('#f0a34a', '#2f6f73', '#e86d5a', '#23262e', '#c9b79a', '#8fb7a5'))
    pts = [(r * rnd.uniform(.65, 1) * math.cos(a + 6.283 * i / n), r * rnd.uniform(.65, 1) * math.sin(a + 6.283 * i / n)) for i in range(n)]
    for dx in (-800, 0, 800):
        for dy in (-800, 0, 800):
            if -50 < x + dx < 850 and -50 < y + dy < 850: terr += f'<path d="{P([(px + x + dx, py + y + dy) for px, py in pts])}" fill="{c}"/>'
svg('terrazzo-warm', 'pattern', 'Terrazzo, warm', 'تيرازو دافي', 'terrazzo,stone,floor,interior,warm,تيرازو,رخام,أرضية,ديكور,دافي', 800, 800, terr, '#f6efe4')

def shapes(k, en, ar, tags, body, w=1600, h=1200): svg(k, 'illustration', en, ar, tags, w, h, body)
rnd = random.Random(3)
arrow = lambda x, y, d, a, c: f'<g transform="translate({x} {y}) rotate({a})" fill="none" stroke="{c}" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"><path d="{d}"/></g>'
shapes('arrows-hand', 'Hand-drawn arrows', 'أسهم مرسومة باليد', 'arrows,hand drawn,pointer,sketch,youtube,أسهم,رسم يدوي,إشارة,شرح,يوتيوب', ''.join((
    arrow(120, 330, 'M0 0C90 -190 300 -200 380 -30M300 -60L384 -22L404 -112', 0, '#17171a'), arrow(700, 200, 'M0 0C40 120 -60 180 60 260C140 310 220 210 130 180C40 160 60 330 300 300M225 250L306 299L244 372', 0, '#e8502f'),
    arrow(1180, 330, 'M0 0H330M250 -72L334 0L250 72', -8, '#2b62d9'), arrow(150, 640, 'M0 0C120 120 260 -110 390 40M300 60L394 44L366 -46', 0, '#1a8f63'),
    arrow(720, 800, 'M0 0V-260M-72 -182L0 -266L72 -182', 6, '#17171a'), arrow(960, 640, 'M0 0L90 90L180 0L270 90L390 -20M300 -40L394 -24L372 66', 0, '#b04be0'),
    arrow(160, 1010, 'M0 0C140 -90 330 -80 460 20M372 38L466 24L452 -70', 0, '#d9901c'), arrow(820, 1080, 'M0 0C-30 -190 260 -230 250 -90C240 10 90 -20 170 -120C250 -210 420 -170 480 -40M396 -66L484 -34L508 -124', 0, '#17171a'))))
def bubble(x, y, w, h, r, tail, fill, ink): return f'<path d="M{x+r} {y}H{x+w-r}Q{x+w} {y} {x+w} {y+r}V{y+h-r}Q{x+w} {y+h} {x+w-r} {y+h}H{x+tail+70}L{x+tail} {y+h+70}L{x+tail+8} {y+h}H{x+r}Q{x} {y+h} {x} {y+h-r}V{y+r}Q{x} {y} {x+r} {y}Z" fill="{fill}" stroke="{ink}" stroke-width="10" stroke-linejoin="round"/>'
shapes('speech-bubbles', 'Speech bubbles', 'بالونات كلام', 'speech,bubble,chat,comic,talk,بالونة,كلام,محادثة,كوميكس,شات', bubble(90, 110, 620, 300, 60, 90, '#fff', '#17171a') + bubble(860, 90, 640, 340, 170, 400, '#ffd84d', '#17171a') + bubble(110, 650, 520, 330, 30, 330, '#74aaff', '#17171a')
    + f'<path d="{P(star(1170, 830, 13, 330, 235, .1))}" fill="#ff6b52" stroke="#17171a" stroke-width="10" stroke-linejoin="round"/>')
badge = lambda cx, cy, n, r, q, c, inner: f'<path d="{P(star(cx, cy, n, r, r*q))}" fill="{c}"/><circle cx="{cx}" cy="{cy}" r="{r*.66:.0f}" fill="none" stroke="{inner}" stroke-width="7"/><circle cx="{cx}" cy="{cy}" r="{r*.58:.0f}" fill="none" stroke="{inner}" stroke-width="3" stroke-dasharray="4 12" stroke-linecap="round"/>'
shapes('badges-seals', 'Badges and seals', 'أختام وشارات', 'badge,seal,sale,label,sticker,ختم,شارة,تخفيضات,ستيكر,عرض', badge(300, 310, 24, 240, .9, '#17171a', '#f0d58a') + badge(800, 310, 12, 250, .8, '#e8502f', '#fff') + badge(1300, 310, 40, 240, .93, '#1a8f63', '#fff')
    + badge(300, 880, 8, 250, .82, '#2b62d9', '#fff') + badge(800, 880, 16, 250, .74, '#f2b82e', '#17171a') + badge(1300, 880, 30, 240, .86, '#b04be0', '#fff'))
def brush(x, y, w, h, c, seed):
    r = random.Random(seed); out = ''
    for i in range(26):
        yy = y + h * i / 25; a, b = x + r.uniform(0, w * .07), x + w - r.uniform(0, w * .13); out += f'<path d="M{a:.0f} {yy:.0f}C{x+w*.3:.0f} {yy-r.uniform(6,16):.0f} {x+w*.7:.0f} {yy+r.uniform(4,14):.0f} {b:.0f} {yy-r.uniform(0,14):.0f}" stroke="{c}" stroke-width="{r.uniform(1.1,2.6)*h/22:.1f}" stroke-linecap="round" fill="none"/>'
    return out
shapes('brush-strokes', 'Brush strokes for titles', 'ضربات فرشة للعناوين', 'brush,paint,stroke,title,highlight,فرشة,دهان,عنوان,ضربة,تحديد', brush(120, 90, 1300, 150, '#17171a', 1) + brush(160, 360, 1240, 120, '#e8502f', 2) + brush(110, 610, 1330, 170, '#2b62d9', 3) + brush(180, 910, 1200, 110, '#f2b82e', 4))
blob = lambda cx, cy, r, seed: (lambda q: 'M' + ''.join((f'{(q[i][0]+q[i-1][0])/2:.0f} {(q[i][1]+q[i-1][1])/2:.0f}' + 'Q' + f'{q[i][0]:.0f} {q[i][1]:.0f} ') for i in range(len(q))) + f'{(q[0][0]+q[-1][0])/2:.0f} {(q[0][1]+q[-1][1])/2:.0f}Z')([(cx + r * v * math.cos(6.283 * i / 8), cy + r * v * math.sin(6.283 * i / 8)) for i, v in enumerate(random.Random(seed).choices((.8, .95, 1.1, 1.25), k=8))])
shapes('blobs-soft', 'Soft blobs', 'أشكال سايلة ناعمة', 'blob,organic,shape,abstract,soft,أشكال,سايل,تجريدي,ناعم,خلفية', ''.join(f'<path d="{blob(x, y, r, i+11)}" fill="{c}"/>' for i, (x, y, r, c) in enumerate(((330, 330, 230, '#ff9d7e'), (830, 300, 210, '#74aaff'), (1300, 340, 230, '#2fb983'), (320, 880, 220, '#f2cf24'), (820, 880, 240, '#b48cff'), (1300, 880, 210, '#17171a')))))

# ---------- pictures ----------
W, H = 3840, 2160
def noise(w, h, cells, seed, oct=5, gain=.5):  # smooth value noise, summed over octaves
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1; t = 0
    for i in range(oct):
        cy, cx = max(2, int(cells * h / w * 2 ** i) + 2), max(2, int(cells * 2 ** i) + 2); o += a * cv2.resize(r.random((cy, cx), np.float32), (w, h), interpolation=cv2.INTER_CUBIC); t += a; a *= gain
    return o / t
hexc = lambda c: np.array([int(c[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
def ramp(v, stops):  # 0..1 to colours
    xs = [s for s, _ in stops]; cs = np.stack([hexc(c) for _, c in stops]); lut = np.stack([np.interp(np.linspace(0, 1, 1024), xs, cs[:, i]) for i in range(3)], 1).astype(np.float32); return lut[(np.clip(v, 0, 1) * 1023).astype(np.int32)]
def save(k, kind, en, ar, tags, img, grain=2.0, q=90):
    h, w = img.shape[:2]; g = np.random.default_rng(5).normal(0, grain, (h, w, 1)).astype(np.float32); cv2.imwrite(os.path.join(OUT, k + '.jpg'), np.clip(img + g, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, q]); cv2.imwrite(os.path.join(OUT, 't-' + k + '.jpg'), cv2.resize(np.clip(img, 0, 255).astype(np.uint8), (640, 360), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 86]); item(k, kind, en, ar, tags, k + '.jpg', w, h)
yy, xx = np.mgrid[0:H // 2, 0:W // 2].astype(np.float32); xx /= W // 2; yy /= H // 2; big = lambda a: cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC)
def mesh(cols, seed, bg):
    r = np.random.default_rng(seed); img = np.ones((H // 2, W // 2, 3), np.float32) * hexc(bg); wx, wy = xx + .16 * (noise(W // 2, H // 2, 2, seed + 1, 2) - .5), yy + .22 * (noise(W // 2, H // 2, 2, seed + 2, 2) - .5)
    for c, (px, py, s) in cols: m = np.exp(-(((wx - px) * 1.6) ** 2 + (wy - py) ** 2) / s ** 2)[..., None]; img = img * (1 - m) + hexc(c) * m
    return big(img)
save('mesh-aurora', 'background', 'Colour blend, aurora', 'تدرج ألوان الشفق', 'gradient,aurora,blue,green,wallpaper,تدرج,أزرق,أخضر,خلفية,شاشة', mesh((('#1fd6a4', (.2, .25, .45)), ('#3b6bff', (.7, .15, .5)), ('#8a4bff', (.95, .8, .5)), ('#0a1330', (.35, .95, .5))), 1, '#0a1330'))
save('mesh-sunset', 'background', 'Colour blend, sunset', 'تدرج ألوان الغروب', 'gradient,sunset,orange,pink,warm,تدرج,غروب,برتقالي,وردي,دافي', mesh((('#ffb35c', (.2, .8, .5)), ('#ff5a5f', (.55, .45, .45)), ('#8b2fc9', (.9, .1, .55)), ('#ffd9a0', (.05, .35, .3))), 5, '#ff8a5b'))
save('mesh-pearl', 'background', 'Colour blend, pearl', 'تدرج لؤلؤي فاتح', 'gradient,light,pastel,clean,presentation,تدرج,فاتح,باستيل,عرض تقديمي,هادي', mesh((('#ffd6e8', (.15, .2, .4)), ('#d5e4ff', (.8, .25, .5)), ('#e4ffe9', (.6, .95, .45)), ('#fff3d6', (.1, .9, .4))), 9, '#f7f5ff'), 1.2)
def dunes():
    sky = ramp(yy * 1.35, ((0, '#2a1a4a'), (.35, '#b5476b'), (.62, '#ff9a5a'), (1, '#ffd79a'))); sun = np.exp(-(((xx - .68) * 1.78) ** 2 + (yy - .46) ** 2) / .012); d = np.sqrt(((xx - .68) * 1.78) ** 2 + (yy - .46) ** 2)
    img = sky + sun[..., None] * np.array([60, 90, 90], np.float32); img = np.where((d < .062)[..., None], hexc('#fff0c8'), img)
    for i, (base, amp, light, dark) in enumerate(((.6, .05, '#d9743f', '#8b3a3f'), (.7, .07, '#c25f35', '#6b2b3a'), (.82, .09, '#93422f', '#421a2c'))):
        x = np.linspace(0, 1, W // 2); r = np.random.default_rng(40 + i); ridge = base + sum(amp / (j + 1) * np.sin(2 * math.pi * (j + .7) * x * (1.1 + .3 * i) + r.uniform(0, 6.28)) * (.55 if j else 1) for j in range(3)); m = np.clip((yy - ridge[None]) * (H // 2), 0, 1); slope = np.gradient(cv2.GaussianBlur(ridge.astype(np.float32)[None], (0, 0), 60)[0]) * W / 2
        ripple = .5 + .5 * np.sin((yy - ridge[None]) * 420 + 14 * noise(W // 2, H // 2, 7, 60 + i, 2)); v = np.clip(.62 - np.tanh(slope[None] * 1.2) * .38 - (yy - ridge[None]) * 1.6 + ripple * .05, 0, 1)
        img = img * (1 - m[..., None]) + ramp(v, ((0, dark), (1, light))) * m[..., None]
    return big(img)
save('dunes-dusk', 'illustration', 'Dunes at dusk', 'كثبان وقت المغرب', 'desert,dunes,sunset,landscape,egypt,صحرا,كثبان,غروب,مصر,طبيعة', dunes())
def night():
    r = np.random.default_rng(12); n = noise(W, H, 3, 8, 6); img = ramp(.12 + n * .55, ((0, '#04060f'), (.45, '#0d1836'), (.75, '#3a2a63'), (1, '#8a5a90')))
    s = np.zeros((H, W), np.float32)
    for x, y, b in zip(r.integers(0, W, 5200), r.integers(0, H, 5200), r.power(.35, 5200)): s[y, x] = 90 + 700 * b
    s = cv2.GaussianBlur(s, (0, 0), 1.1) * 5 + cv2.GaussianBlur(np.where(s > 700, s, 0), (0, 0), 9) * 34; return img + s[..., None] * np.array([1, .95, .9], np.float32)
save('night-sky', 'background', 'Night sky', 'سما بالليل', 'stars,night,space,sky,dark,نجوم,ليل,فضاء,سما,غامق', night(), 1.5)
def relief(n, light, dark, k): g = cv2.Sobel(n, cv2.CV_32F, 1, 1, ksize=3); return ramp(np.clip(.5 + g * k, 0, 1), ((0, dark), (.5, light), (1, '#ffffff')))
def paper(): n = .35 * noise(W, H, 260, 3, 3, .7) + .65 * noise(W, H, 40, 4, 5, .6); return ramp(.5 + (n - .5) * .55, ((0, '#d9cdb6'), (.5, '#efe6d4'), (1, '#fbf6ea'))) + (cv2.Sobel(n, cv2.CV_32F, 1, 0, ksize=3) + cv2.Sobel(n, cv2.CV_32F, 0, 1, ksize=3))[..., None] * 90
save('paper-warm', 'background', 'Warm paper', 'ورق قديم دافي', 'paper,texture,old,book,vintage,ورق,خامة,قديم,كتاب,فينتدج', paper())
def marble(): a = noise(W, H, 3, 21, 6, .55); v = np.abs(np.sin((np.mgrid[0:H, 0:W][1].astype(np.float32) / W * 2.2 + np.mgrid[0:H, 0:W][0].astype(np.float32) / H * 1.5 + a * 2.6) * math.pi)); b = np.abs(np.sin((np.mgrid[0:H, 0:W][1].astype(np.float32) / W * 3.1 - np.mgrid[0:H, 0:W][0].astype(np.float32) / H * 1.9 + noise(W, H, 3, 77, 7, .6) * 3.4) * math.pi)); vein = np.exp(-v * 9) * .5 + np.exp(-v * 60) * .5 + np.exp(-b * 40) * .3; return ramp(1 - np.clip(vein * (.3 + 1.2 * noise(W, H, 5, 22, 3)), 0, 1), ((0, '#5a5f6b'), (.45, '#aeb3bd'), (.8, '#e6e8ec'), (1, '#f7f7f8'))) + (a - .5)[..., None] * 18
save('marble-white', 'background', 'White marble', 'رخام أبيض', 'marble,stone,white,luxury,texture,رخام,حجر,أبيض,فخم,خامة', marble(), 1.2)
def concrete(): n = noise(W, H, 6, 31, 7, .62); r = np.random.default_rng(3); p = np.zeros((H, W), np.uint8); [cv2.circle(p, (int(x), int(y)), int(s), 255, -1, cv2.LINE_AA) for x, y, s in zip(r.integers(0, W, 900), r.integers(0, H, 900), r.exponential(2.2, 900) + 1)]; return ramp(n, ((0, '#6f7174'), (.5, '#9a9c9e'), (1, '#c9cacb'))) - cv2.GaussianBlur(p, (0, 0), 1.2)[..., None].astype(np.float32) * .28
save('concrete-grey', 'background', 'Raw concrete', 'خرسانة رمادي', 'concrete,wall,grey,industrial,texture,خرسانة,حيطة,رمادي,صناعي,خامة', concrete(), 3)
def leaks():
    img = np.zeros((H // 2, W // 2, 3), np.float32)
    for c, x, w, a in (('#ff5a1f', .02, .16, 1.), ('#ffb347', .1, .1, .75), ('#ff2f6d', .96, .14, .9), ('#ffcf6b', 1.02, .08, .9), ('#6a3cff', .8, .12, .35)): img += hexc(c) * (np.exp(-((xx - x + .06 * np.sin(yy * 3)) / w) ** 2) * a * (.75 + .5 * noise(W // 2, H // 2, 2, int(x * 90) + 3, 3)))[..., None]
    return big(img)
save('light-leak', 'background', 'Light leak on black (Screen blend)', 'تسريب ضوء على أسود (Screen)', 'light leak,film,overlay,vintage,orange,تسريب ضوء,فيلم,أوفرلاي,فينتدج,برتقالي', leaks())

# ---------- moving backgrounds, 8 seconds, the end meets the start ----------
VW, VH, FPS, SECS = 1920, 1080, 30, 8; N = FPS * SECS
def film(k, en, ar, tags, frame, crf=20):
    f = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{VW}x{VH}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', str(crf), '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', os.path.join(OUT, k + '.mp4')], stdin=subprocess.PIPE)
    for i in range(N): f.stdin.write(frame(i / N * 2 * math.pi).tobytes())
    f.stdin.close(); f.wait(); item(k, 'video', en, ar, tags, k + '.mp4', VW, VH, SECS)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', '2', '-i', os.path.join(OUT, k + '.mp4'), '-frames:v', '1', '-vf', 'scale=640:-2', '-q:v', '2', os.path.join(OUT, 't-' + k + '.jpg')], check=True)
sy, sx = np.mgrid[0:270, 0:480].astype(np.float32); sx /= 480; sy /= 270; dith = np.random.default_rng(1).normal(0, 1.1, (VH, VW, 3)).astype(np.float32)
def flow(cols, bg):
    def f(t):
        img = np.ones((270, 480, 3), np.float32) * hexc(bg)
        for i, (c, px, py, s) in enumerate(cols): ox, oy = px + .16 * math.cos(t + i * 1.7), py + .2 * math.sin(t + i * 2.3); m = np.exp(-(((sx - ox) * 1.6) ** 2 + (sy - oy) ** 2) / s ** 2)[..., None]; img = img * (1 - m) + hexc(c) * m
        return np.clip(cv2.resize(img, (VW, VH), interpolation=cv2.INTER_CUBIC) + dith, 0, 255).astype(np.uint8)
    return f
film('flow-sky', 'Flowing colour, blue', 'ألوان بتتحرك، أزرق', 'loop,background,blue,calm,presentation,لوب,خلفية متحركة,أزرق,هادي,عرض', flow((('#74aaff', .25, .3, .42), ('#2447c9', .8, .3, .5), ('#39c9d6', .6, .9, .4), ('#0a1330', .1, .95, .4)), '#122a6b'))
film('flow-ember', 'Flowing colour, ember', 'ألوان بتتحرك، جمر', 'loop,background,orange,warm,fire,لوب,خلفية متحركة,برتقالي,دافي,نار', flow((('#ff9d4d', .25, .75, .4), ('#d9264f', .75, .7, .45), ('#5a1748', .8, .15, .5), ('#1c0b1f', .15, .15, .45)), '#3a0f2c'))
r = np.random.default_rng(6); DUST = [(r.random(), r.random(), r.uniform(1.2, 5), r.integers(1, 3), r.uniform(0, 6.28), r.uniform(.25, 1)) for _ in range(260)]
def dust(t):
    a = np.zeros((VH, VW), np.uint8); b = np.zeros((VH // 2, VW // 2), np.uint8)
    for x, y, s, sp, ph, v in DUST:
        px, py = (x + .03 * math.sin(t + ph)) * VW, ((y - sp * t / (2 * math.pi)) % 1.08 - .04) * VH; br = int(255 * v * (.6 + .4 * math.sin(2 * t + ph)))
        if s > 3.4: cv2.circle(b, (int(px / 2 * 16), int(py / 2 * 16)), int(s * 2.4 * 16), br * 3 // 4, -1, cv2.LINE_AA, 4)
        else: cv2.circle(a, (int(px * 16), int(py * 16)), int(s * 16), br, -1, cv2.LINE_AA, 4)
    m = cv2.add(cv2.GaussianBlur(a, (0, 0), 1), cv2.resize(cv2.GaussianBlur(b, (0, 0), 3), (VW, VH))); return cv2.merge([cv2.multiply(m, .62), cv2.multiply(m, .84), m])
film('dust-gold', 'Golden dust on black (Screen blend)', 'غبار دهبي على أسود (Screen)', 'particles,dust,gold,overlay,cinematic,غبار,دهبي,أوفرلاي,سينمائي,جزيئات', dust)
def waves(t):
    img = np.zeros((VH, VW, 3), np.uint8); img[:] = (24, 13, 10); x = np.arange(0, VW + 24, 24)
    for i in range(34):
        k = i / 33; y = VH * (.18 + .66 * k) + 70 * np.sin(x / VW * 6.283 * 1.2 + t + k * 5) + 38 * np.sin(x / VW * 6.283 * 2.6 - t + k * 9); c = hexc('#74aaff') * (1 - k) + hexc('#d65bff') * k
        cv2.polylines(img, [np.stack([x * 16, y * 16], 1).astype(np.int32)], False, tuple(float(v) * (.35 + .65 * math.sin(math.pi * k)) for v in c), 2, cv2.LINE_AA, 4)
    return img
film('line-waves', 'Waves of lines', 'أمواج خطوط', 'loop,lines,abstract,technology,purple,لوب,خطوط,تجريدي,تكنولوجيا,بنفسجي', waves, 21)

# ---------- sounds, 48 kHz ----------
SR = 48000; T = lambda s: np.arange(int(SR * s)) / SR; rng = np.random.default_rng(2)
band = lambda x, lo, hi: sosfilt(butter(2, [lo / (SR / 2), min(hi, SR * .49) / (SR / 2)], 'band', output='sos'), x)
def sweep(x, f0, f1, width=.6):  # noise through a moving band: overlapping blocks
    n, b = len(x), 2048; o = np.zeros(n + b); w = np.hanning(b)
    for s in range(0, n - b, b // 2): f = f0 * (f1 / f0) ** (s / n); sp = np.fft.rfft(x[s:s + b] * w); fr = np.fft.rfftfreq(b, 1 / SR) + 1; o[s:s + b] += np.fft.irfft(sp * np.exp(-(np.log2(fr / f) / width) ** 2), b)
    return o[:n]
def sound(k, en, ar, tags, L, R=None, mp3=False, peak=.84):
    a = np.stack([L, L if R is None else R], 1); f = min(240, len(a) // 8); a[:f] *= np.linspace(0, 1, f)[:, None]; a[-f:] *= np.linspace(1, 0, f)[:, None]; a = a / np.abs(a).max() * peak; path = os.path.join(OUT, k + '.wav')
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype('<i2').tobytes())
    if mp3: subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', path, '-b:a', '256k', path[:-3] + 'mp3'], check=True); os.remove(path)
    item(k, 'audio', en, ar, tags, k + ('.mp3' if mp3 else '.wav'), secs=round(len(a) / SR, 1))
t = T(1.1); e = np.sin(np.pi * np.clip(t / 1.1, 0, 1)) ** 2.2; n1, n2 = rng.normal(size=len(t)), rng.normal(size=len(t)); pan = np.linspace(0, 1, len(t))
sound('whoosh-soft', 'Soft whoosh', 'هوشة ناعمة', 'whoosh,transition,air,swipe,video,هوشة,انتقال,هوا,فيديو,مونتاج', sweep(n1, 300, 2600) * e * (1 - .6 * pan), sweep(n2, 300, 2600) * e * (.4 + .6 * pan))
t = T(.5); e = np.sin(np.pi * t / .5) ** 1.5; n1 = rng.normal(size=len(t)); sound('whoosh-fast', 'Fast whoosh', 'هوشة سريعة', 'whoosh,fast,transition,cut,reel,هوشة,سريع,انتقال,ريلز,مونتاج', sweep(n1, 700, 6000, .7) * e, sweep(rng.normal(size=len(t)), 600, 5000, .7) * e)
t = T(.09); sound('click-soft', 'Soft click', 'كليك ناعم', 'click,button,interface,tap,ui,كليك,زرار,واجهة,ضغطة,تطبيق', np.sin(2 * np.pi * 1700 * t) * np.exp(-t * 130) + .5 * np.sin(2 * np.pi * 620 * t) * np.exp(-t * 80))
t = T(.18); sound('pop-round', 'Round pop', 'بوب', 'pop,bubble,cartoon,appear,ui,بوب,فقاعة,كرتون,ظهور,واجهة', np.sin(2 * np.pi * (320 * t + 900 * t ** 2 * 2)) * np.exp(-t * 26))
t = T(1.9); bell = lambda f, at: np.where(t >= at, sum(a * np.sin(2 * np.pi * f * m * (t - at)) * np.exp(-(t - at) * d) for m, a, d in ((1, 1, 3), (2.0, .35, 5), (3.01, .16, 8), (4.2, .07, 12))), 0)
sound('chime-done', 'Done chime', 'نغمة خلصت', 'chime,done,success,notification,bell,نغمة,تم,إشعار,جرس,نجاح', bell(659.26, 0) + bell(987.77, .13), bell(659.26, 0) * .7 + bell(987.77, .13) * 1.2)
sound('chime-alert', 'Gentle alert', 'تنبيه هادي', 'alert,notification,bell,message,gentle,تنبيه,إشعار,جرس,رسالة,هادي', bell(783.99, 0) + bell(587.33, .17))
t = T(3.2); sub = np.sin(2 * np.pi * (38 * t + 46 / 5 * (1 - np.exp(-5 * t)))) * np.exp(-t * 1.5); hit = band(rng.normal(size=len(t)), 60, 900) * np.exp(-t * 14)
tail = lambda: band(rng.normal(size=len(t)), 80, 700) * np.exp(-t * 1.9) * .16
sound('impact-deep', 'Deep impact', 'خبطة عميقة', 'impact,boom,trailer,hit,cinematic,خبطة,بوم,تريلر,سينمائي,درامي', sub + hit * .5 + tail(), sub + hit * .45 + tail(), peak=.92)
t = T(4); up = (t / 4) ** 2.4; sound('riser-tension', 'Rising tension', 'تصاعد وتوتر', 'riser,build,tension,trailer,suspense,تصاعد,توتر,تريلر,تشويق,سينمائي', (sweep(rng.normal(size=len(t)), 250, 7000, .8) * 1.1 + .22 * np.sin(2 * np.pi * (110 * t + 40 * t ** 2 / 2 * 1.6))) * up, (sweep(rng.normal(size=len(t)), 250, 7000, .8) * 1.1 + .22 * np.sin(2 * np.pi * (110.8 * t + 40 * t ** 2 / 2 * 1.6))) * up)
t = T(.7); g = np.zeros(len(t)); p = 0
while p < len(t) - 3000: d = int(rng.integers(500, 3000)); q = rng.integers(0, 3); s = np.arange(d) / SR; g[p:p + d] = (np.sign(np.sin(2 * np.pi * rng.choice((180, 420, 940, 1900)) * s)) * .5, rng.normal(size=d) * .5, np.zeros(d))[q]; p += d
sound('glitch-short', 'Short glitch', 'جليتش قصير', 'glitch,digital,error,tech,transition,جليتش,رقمي,خطأ,تكنولوجيا,انتقال', band(g, 120, 9000))
t = T(16); chord = lambda fs, side: sum(np.sin(2 * np.pi * f * (1 + side * c) * t + ph) * (.6 + .4 * np.sin(2 * np.pi * t / 16 * m + ph)) / (1 + i * .35) for i, f in enumerate(fs) for c, ph, m in ((.0016, 1, 1), (-.0021, 2.4, 2), (.0004, 4, 3)))
fs = [round(f * 16) / 16 for f in (110, 164.81, 220, 277.18, 329.63, 493.88)]; ff = np.clip(np.minimum(t / 1.6, (16 - t) / 2.4), 0, 1); air = band(rng.normal(size=len(t)), 900, 4200) * .05
sound('pad-calm', 'Calm pad', 'باد هادي', 'ambient,pad,calm,music,background,موسيقى هادية,خلفية,تأمل,أمبينت,هادي', (chord(fs, 1) + air) * ff, (chord(fs, -1) + air) * ff, mp3=True, peak=.7)
t = T(8); bpm = 90; beat = 60 / bpm; loop = np.zeros(int(SR * beat * 12)); add = lambda x, at: loop.__setitem__(slice(int(at * SR), int(at * SR) + min(len(x), len(loop) - int(at * SR))), loop[int(at * SR):int(at * SR) + len(x)] + x[:len(loop) - int(at * SR)])
k_ = T(.35); dum = np.sin(2 * np.pi * (62 * k_ + 3.2 * (1 - np.exp(-28 * k_)))) * np.exp(-k_ * 9); tk = T(.09); tek = band(rng.normal(size=len(tk)), 1800, 7000) * np.exp(-tk * 55) * .8 + np.sin(2 * np.pi * 520 * tk) * np.exp(-tk * 60) * .5
for bar in range(3):  # maqsum: dum tek . tek dum . tek .
    o = bar * 4 * beat
    for st, x, v in ((0, dum, 1), (1, tek, .8), (3, tek, .75), (4, dum, .9), (6, tek, .85), (2, tek, .18), (5, tek, .18), (7, tek, .25)): add(x * v, o + st * beat / 2)
sound('maqsum-loop', 'Maqsum rhythm loop, 90 BPM', 'إيقاع مقسوم، لوب 90', 'rhythm,arabic,percussion,loop,darbuka,إيقاع,مقسوم,طبلة,لوب,شرقي', loop, peak=.88)

json.dump(ITEMS, open(os.path.join(OUT, 'stock.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); print(len(ITEMS), 'items', sum(i['size'] for i in ITEMS) // 1024, 'KB')
