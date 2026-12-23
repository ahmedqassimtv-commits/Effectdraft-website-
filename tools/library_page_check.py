"""Draft Fonts' sharing page, AssetDraft and the owner's review page in a browser, started by tools/library_check.mjs page
[folder for screenshots]. The person sends a real font and a real picture, the owner accepts them, and they are on the shelves."""
import asyncio, io, os, sys, wave
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from playwright.async_api import async_playwright
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
AT = 'http://localhost:8772'; HERE = os.path.dirname(os.path.abspath(__file__)); PIC = os.path.join(HERE, '../src3/assets/img/photos/cat.jpg')


def ok(c, what, s=''):
    assert c, f'{what}: {s}'
    print('ok ', what)


def font(style, weight):
    """A small real font made here: every letter is a bar as heavy as the weight."""
    names = ['.notdef', 'space', 'A', 'a', 'uni0628', 'uni064A']; pen = TTGlyphPen(None); pen.moveTo((80, 0)); pen.lineTo((80, 700)); pen.lineTo((80 + weight // 2, 700)); pen.lineTo((80 + weight // 2, 0)); pen.closePath(); bar = pen.glyph()
    fb = FontBuilder(1000, isTTF=True); fb.setupGlyphOrder(names); fb.setupCharacterMap({32: 'space', 65: 'A', 97: 'a', 0x628: 'uni0628', 0x64A: 'uni064A'}); fb.setupGlyf({n: bar for n in names}); fb.setupHorizontalMetrics({n: (600, 80) for n in names}); fb.setupHorizontalHeader(ascent=800, descent=-200)
    fb.setupNameTable({'familyName': 'Trial Sans', 'styleName': style, 'designer': 'Noor'}); fb.setupOS2(usWeightClass=weight, sTypoAscender=800); fb.setupPost(); o = io.BytesIO(); fb.save(o); return {'name': f'Trial-{style}.ttf', 'mimeType': 'font/ttf', 'buffer': o.getvalue()}


def tone():
    o = io.BytesIO(); w = wave.open(o, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b'\0\0' * 8000); w.close(); return {'name': 'my_quiet-tone.wav', 'mimeType': 'audio/wav', 'buffer': o.getvalue()}


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
        errs = []
        async def page(w, h, who='three'):
            c = await b.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce'); await c.add_cookies([{'name': 'who', 'value': who, 'url': AT}]); await c.add_init_script("try{localStorage.setItem('ed-reel-seen','1');sessionStorage.setItem('ed-in','1')}catch{}"); g = await c.new_page()
            g.on('response', lambda r: errs.append(f'{r.status} {r.url}') if r.status >= 400 else None); g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(f'{m.text} {m.location}') if m.type == 'error' and 'favicon' not in str(m.location) else None); return g
        async def shot(g, name, full=False):
            if SHOTS: await g.wait_for_timeout(500); await g.screenshot(path=f'{SHOTS}/{name}.png', full_page=full)
        fits = lambda g: g.evaluate('document.documentElement.scrollWidth <= innerWidth')
        gone = lambda g: g.evaluate("document.querySelectorAll('.edh-splash').forEach(e => e.remove())")

        g = await page(1366, 860); await g.goto(AT + '/ar/fonts/#share'); await g.wait_for_selector('.fs-drop'); await gone(g); await shot(g, 'font-start')
        await g.set_input_files('.fs-drop input', [font('Regular', 400), font('Bold', 700), {'name': 'not.ttf', 'mimeType': 'font/ttf', 'buffer': b'hello hello hello'}]); await g.wait_for_selector('.fs-row')
        ok(await g.locator('.fs-row').count() == 2 and 'not.ttf' in await g.inner_text('[data-say]'), 'two styles are read, and a file that is not a font is named')
        ok(await g.input_value('[data-k=family]') == 'Trial Sans' and await g.input_value('[data-k=by]') == 'Noor' and 'العربية' in await g.inner_text('.fs-lang'), 'the family, the designer and the languages come from the files')
        await g.click('[data-send]'); ok('التصنيف' in await g.inner_text('[data-say]'), 'it says what is missing')
        await g.select_option('[data-k=cls]', 'Sans serif', force=True); await g.fill('[data-k=tags]', 'تجربة، عناوين'); await g.set_input_files('[data-cover]', PIC); await g.wait_for_selector('.fs-cover img'); await g.check('[name=lic][value=ofl]', force=True); await g.check('[data-mine]', force=True); await shot(g, 'font-form', True)
        ok(await fits(g), 'the form is not wider than the screen'); await g.click('[data-send]'); await g.wait_for_selector('.fs-st.pending'); ok(True, 'the font waits for review'); await shot(g, 'font-sent', True)

        for w, h in ((1440, 900), (390, 844)):
            a = await page(w, h); await a.goto(AT + '/ar/assetdraft/'); await a.wait_for_selector('.as-card'); await gone(a)
            ok(await a.locator('.as-card').count() >= 20 and await a.locator('.as-snd').count() >= 10, f'{w}: our own collection is there'); ok(await fits(a), 'nothing is wider than the screen'); await shot(a, f'assets-{w}')
            await a.fill('[data-q]', 'إسلامى'); n = await a.locator('.as-card').count(); ok(2 <= n <= 4, 'search reads Arabic whatever way it is written', n)
            await a.locator('.as-card').first.click(); await a.wait_for_timeout(300); ok(not errs, 'no error on opening', errs); await a.wait_for_selector('.as-one[open] .as-info', timeout=5000); ok('CC0' in await a.inner_text('.as-lic') and 'asset=' in await a.get_attribute('.as-do .line', 'href'), 'an asset shows its licence and opens in FotoDraft'); await shot(a, f'asset-{w}'); await a.keyboard.press('Escape')
            await a.fill('[data-q]', ''); await a.click('[data-type=audio]'); await a.locator('.as-play').first.click(); await a.wait_for_selector('.as-snd.on'); ok(True, 'a sound plays'); await a.locator('.as-play').first.click(); await shot(a, f'sounds-{w}')
            await a.click('[data-type=photo]'); 
            if w > 1000: await a.wait_for_selector('.as-none'); await shot(a, 'photos-empty')
            await a.click('[data-nav=share]'); await a.set_input_files('.as-drop input', [{'name': 'cat.jpg', 'mimeType': 'image/jpeg', 'buffer': open(PIC, 'rb').read()}, tone(), {'name': 'x.exe', 'mimeType': 'application/x', 'buffer': b'MZ'}]); await a.wait_for_selector('.as-up'); ok(await a.locator('.as-up').count() == 2 and 'x.exe' in await a.inner_text('[data-badfiles]'), 'a picture and a sound are ready, and the other file is named')
            ok(await a.input_value('.as-up >> nth=1 >> [data-f=title]') == 'my quiet tone', 'a title is suggested from the name'); await shot(a, f'share-{w}', True); ok(await fits(a), 'the form is not wider than the screen')
            if w < 1000: continue
            await a.click('[data-send]'); ok(await a.locator('.as-say.bad[data-line]').count() == 2, 'each file says what it lacks')
            for i in (0, 1): await a.fill(f'.as-up >> nth={i} >> [data-f=tags]', 'قطة، حيوان، برتقالي، بيت، لطيف')
            await a.fill('.as-up >> nth=0 >> [data-f=title]', '<b>قطة</b> برتقالي'); await a.select_option('.as-up >> nth=0 >> select', 'photo', force=True); await a.fill('[data-s=by]', 'نور'); await a.check('[name=aslic][value=cc0]', force=True); await a.check('[data-s=mine]', force=True)
            await a.click('[data-send]'); await a.wait_for_selector('.as-st.pending'); ok(await a.locator('.as-st.pending').count() == 2, 'both wait for review'); await shot(a, 'mine')

        for w, h in ((1280, 900), (390, 844)):
            d = await page(w, h, 'owner'); await d.goto(AT + '/admin/library'); await d.wait_for_selector('article'); ok(await d.locator('h2 b').count() == 0, 'what people wrote stays text'); ok(await fits(d), 'the review page fits the screen'); await d.wait_for_timeout(400); await shot(d, f'desk-{w}', True)
        n = await d.locator('article').count(); ok(n == 3, 'the owner sees all three', n)
        for _ in range(3): c = await d.locator('article').count(); await d.locator('.yes').last.click(); await d.wait_for_function('n => document.querySelectorAll("article").length < n', arg=c)
        g = await page(1366, 860); await g.goto(AT + '/ar/fonts/'); await g.wait_for_selector('.fcard[data-f="Trial Sans"]'); await gone(g); ok(await g.locator('.fcard[data-f="Trial Sans"] .poster img').count() >= 1, 'the family is on the shelf, with its own cover'); await shot(g, 'shelf')
        await g.locator('.fcard[data-f="Trial Sans"]').first.click(); await g.wait_for_selector('.fs-files'); await g.wait_for_timeout(600); ok(await g.locator('.fs-files a').count() == 2 and await g.evaluate('[...document.fonts].some(f => f.family.includes("Trial Sans") && f.status === "loaded")'), 'its page shows the real letters and gives the files'); await shot(g, 'family', True)
        a = await page(1440, 900); await a.goto(AT + '/assetdraft/'); await a.wait_for_selector('.as-card'); await a.click('[data-type=photo]'); ok(await a.locator('.as-card').count() == 1, 'the picture is open to everybody'); await gone(a); await shot(a, 'assets-en')
        f = await page(1366, 860); await f.goto(AT + '/ar/fotodraft/?asset=khatam-night.svg'); await f.wait_for_function('!document.querySelector("[data-foto]").classList.contains("homing")'); ok(True, 'an asset opens in FotoDraft'); await gone(f); await shot(f, 'foto')
        ok(not errs, 'no errors in the pages', errs); await b.close()

asyncio.run(main())
