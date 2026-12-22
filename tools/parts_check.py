# The small parts, used the way a person would: the AudioDraft player, the code boxes, the galleries, the film's controls, placing a
# picture, the colour picker, the lists and the Create button. Run against a server that answers byte ranges: node tools/film_check.mjs parts [folder for screenshots]
import asyncio, json, os, struct, sys, zlib
from playwright.async_api import async_playwright
BASE = os.environ.get('SITE', 'http://localhost:8768/'); SHOTS = sys.argv[1] if len(sys.argv) > 1 else None; n = 0
def ok(c, what, s=None):
    global n
    assert c, f'{what}: {s}'
    n += 1; print('ok  ' + what)
def png(w, h):
    raw = b''.join(b'\0' + bytes(v for x in range(w) for v in (220 if x < w // 2 else 40, 90, 60 if y < h // 2 else 200)) for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None), args=['--autoplay-policy=no-user-gesture-required'])
        errs, sent = [], []
        async def page(path, w=1280, h=860, still=False, **k):
            c = await b.new_context(viewport={'width': w, 'height': h}, **({'reduced_motion': 'reduce'} if still else {}), **k); g = await c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)))
            async def api(r):
                if r.request.method == 'POST': sent.append((r.request.url.split('/api/')[1], r.request.post_data))
                await r.fulfill(status=400 if 'verify' in r.request.url else 200, json={'ok': 'verify' not in r.request.url, 'error': 'token', 'user': {'name': 'Ahmed Mahdy', 'email': 'ahmed@example.com'}, 'files': []})
            await g.route('**/api/**', api); await g.goto(BASE + path); await g.wait_for_timeout(900); return g
        async def shot(g, name):
            if SHOTS: await g.screenshot(path=f'{SHOTS}/{name}.png')
        for L in ('', 'ar/'):
            t = L or 'en/'
            g = await page(L + 'apps/audiodraft/index.html'); await g.locator('.pl').scroll_into_view_if_needed(); await g.wait_for_timeout(500); ok(await g.locator('.pl').bounding_box() and (await g.locator('.pl').bounding_box())['height'] == 92, t + ' the player starts as a bar')
            await g.click('.pl [data-play]'); await g.wait_for_function('() => EDPlayer.audio.currentTime > .4', timeout=9000); ok(await g.evaluate('() => !EDPlayer.audio.paused && EDPlayer.audio.duration > 30'), t + ' the first piece plays')
            await g.click('.pl-tap', position={'x': 90, 'y': 20}); await g.wait_for_timeout(800); ok((await g.locator('.pl').bounding_box())['height'] == 268, t + ' it opens into a card'); await shot(g, 'player-' + t[:2])
            r = await g.locator('.pl-wave').bounding_box(); await g.mouse.click(r['x'] + r['width'] * .5, r['y'] + 10); await g.wait_for_timeout(400); p = await g.evaluate('() => EDPlayer.audio.currentTime / EDPlayer.audio.duration'); ok(.45 < p < .6, t + ' a press on the wave goes there', p)
            await g.click('.pl [data-go="1"]'); await g.wait_for_function('() => EDPlayer.audio.src.includes("khan") && EDPlayer.audio.currentTime > .1', timeout=9000); ok(True, t + ' Next plays the second piece'); await g.context.close()
        g = await page('account/verify/index.html', 900, 760); await g.locator('#otp').focus(); await g.keyboard.type('12'); ok(await g.locator('.otp-s').all_text_contents() == ['1', '2', '', '', '', ''] and await g.locator('.otp-s.caret').count() == 1, 'the code shows as it is typed'); await shot(g, 'code')
        await g.keyboard.press('Backspace'); await g.keyboard.type('٢3456'); await g.wait_for_timeout(500); ok(any(u == 'auth/verify' and json.loads(d)['code'] == '123456' for u, d in sent), 'the sixth digit sends the code, Arabic digits too', sent); ok('bad' in await g.locator('.code').get_attribute('class'), 'a wrong code is shown on the boxes'); await g.context.close()
        for L in ('', 'ar/'):
            g = await page(L + 'suite/index.html'); await g.locator('.gallery').scroll_into_view_if_needed(); await g.wait_for_timeout(600); k = await g.locator('.gdots button').count(); ok(k > 3 and await g.locator('[data-g="-1"]').is_disabled() and await g.locator('.gdots [aria-current=true]').count() == 1, (L or 'en/') + ' a gallery starts at its first picture')
            await g.locator('.gdots button').nth(2).click(); await g.wait_for_timeout(1100); ok(await g.locator('.gdots button').nth(2).get_attribute('aria-current') == 'true' and await g.locator('.gallery figure:not(.back)').count() == 1, (L or 'en/') + ' a dot goes to its picture'); await shot(g, 'gallery-' + (L or 'en/')[:2])
            await g.locator('.gdots button').nth(k - 1).click(); await g.wait_for_timeout(1500); ok(await g.locator('[data-g="1"]').is_disabled(), (L or 'en/') + ' the arrow stops at the last'); await g.context.close()
        g = await page('index.html', 1280, 760, True); await g.click('#watchFilm'); await g.wait_for_function('() => document.querySelector("#film video").currentTime > .3', timeout=9000); ok(await g.locator('.film-ctl').is_visible(), 'the film played on purpose has controls'); await shot(g, 'film')
        await g.click('[data-fplay]'); a = await g.evaluate('() => document.querySelector("#film video").paused'); await g.locator('[data-fseek]').fill('600'); await g.wait_for_timeout(500); v = await g.evaluate('() => document.querySelector("#film video").currentTime'); ok(a and 8.5 < v < 9.5, 'it pauses and goes to a moment', v)
        q = await g.inner_text('[data-fq]'); await g.click('[data-fq]'); await g.wait_for_timeout(900); ok(await g.inner_text('[data-fq]') != q and abs(await g.evaluate('() => document.querySelector("#film video").currentTime') - v) < 1, 'the quality changes at the same moment'); await g.keyboard.press('Escape'); await g.context.close()
        g = await page('account/profile/index.html', 1000, 860); await g.wait_for_timeout(900); await g.locator('[data-acct=avatar]').set_input_files({'name': 'me.png', 'mimeType': 'image/png', 'buffer': png(300, 200)}); await g.wait_for_selector('#avCrop[open]'); await g.locator('[data-avc-zoom]').fill('30'); r = await g.locator('.avc-stage').bounding_box(); await g.mouse.move(r['x'] + 150, r['y'] + 150); await g.mouse.down(); await g.mouse.move(r['x'] + 400, r['y'] + 150, steps=5); await g.mouse.up(); await shot(g, 'crop')
        await g.click('[data-avc-ok]'); await g.wait_for_timeout(600); pic = json.loads(next(d for u, d in sent if u == 'account/avatar'))['image']; px = await g.evaluate("""async s => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const q = c.getContext('2d'); q.drawImage(i, 0, 0); return [i.width, i.height, ...q.getImageData(200, 60, 1, 1).data]; }""", pic); ok(px[:2] == [256, 256] and px[2] > 180, 'the picture is saved as it was placed', px); await g.context.close()
        g = await page('quickdraft/editor/index.html'); await g.wait_for_timeout(1500); await g.evaluate("() => document.querySelectorAll('.wn').forEach(e => e.remove())"); await g.click('[data-props] input[type=color]'); await g.fill('.cp-in', 'oklch(0.7 0.15 250)'); await g.press('.cp-in', 'Enter'); v = await g.input_value('[data-props] input[type=color]'); ok(v.startswith('#') and v != '#f8d5cf', 'the picker takes an oklch colour', v); await g.click('.cp-add'); await g.keyboard.press('Escape'); await g.wait_for_timeout(300); ok(await g.locator('.cp').count() == 0 and await g.evaluate("() => JSON.parse(localStorage.getItem('ed-swatches'))[0]") == v.upper(), 'a colour is kept and Escape closes it'); await g.context.close()
        g = await page('home/index.html'); await g.wait_for_timeout(1500); await g.evaluate("() => document.querySelectorAll('.wn').forEach(e => e.remove())"); await g.click('[data-goo-btn]'); await g.wait_for_timeout(900); ok(await g.locator('.goo-i:visible').count() == 4 and await g.get_attribute('.goo-i >> nth=3', 'href') == 'https://quick.effectdraft.com/editor', 'Create opens its four'); await g.keyboard.press('Escape'); await g.wait_for_timeout(700); ok(await g.locator('.goo-i:visible').count() == 0, 'Escape puts them back')
        await g.wait_for_timeout(1500); ok(await g.evaluate("() => [...document.querySelectorAll('svg:has(animate)')].every(v => v.animationsPaused())"), 'nothing out of sight keeps moving on Home')
        ok(await g.get_attribute('.eds-ri.last', 'href') == await g.get_attribute('.eds-logo', 'href') == 'https://effectdraft.com/' and await g.locator('.edh-avmenu a[href="https://account.effectdraft.com/"]').count() == 1, 'Home has the way to the website and to the account'); await g.context.close()
        for L in ('', 'ar/'):
            t = L or 'en/'; g = await page(L + 'plans/index.html'); await g.click('[data-nv=apps]'); ok(await g.locator('#nv-apps').is_visible() and await g.locator('#nv-apps .nv-i').count() == 10, t + ' Apps opens its menu'); await shot(g, 'menu-' + t[:2])
            await g.click('[data-nv=help]'); ok(await g.locator('#nv-help').is_visible() and not await g.locator('#nv-apps').is_visible(), t + ' one menu at a time'); await g.keyboard.press('Escape'); ok(not await g.locator('#nv-help').is_visible(), t + ' Escape closes it')
            await g.keyboard.press('Control+k'); await g.wait_for_function("() => document.querySelectorAll('.fi-i').length", timeout=5000); await g.keyboard.type('الامان' if L else 'secur'); await g.wait_for_timeout(200); hit = await g.locator('.fi-i').evaluate_all('a => a.map(x => x.href)')
            ok(any('account.effectdraft.com' in h and h.endswith('security/') for h in hit), t + ' the search finds a page, however its letters are written', hit); await g.context.close()
        ok(not errs, 'no errors on any of these pages', errs); print(f'{n} passed'); await b.close()
asyncio.run(main())
