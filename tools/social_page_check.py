"""The publishing desk in a browser, started by tools/social_check.mjs page [folder for screenshots]."""
import asyncio, os, sys
from playwright.async_api import async_playwright
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
PIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../src3/assets/brand/social/posts/1-hello.png')


def ok(c, what, s=''):
    assert c, f'{what}: {s}'
    print('ok ', what)


async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
        for w, h in ((1320, 900), (390, 844)):
            c = await b.new_context(viewport={'width': w, 'height': h}); g = await c.new_page(); errs = []
            g.on('pageerror', lambda e: errs.append(str(e))); g.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            await g.goto('http://localhost:8771/admin/social'); await g.wait_for_selector('.post')
            ok(await g.locator('.net').count() == 8 and await g.locator('.app').count() == 4, f'{w}: eight networks and four links')
            ok(await g.locator('.post .t img').count() == 0, 'what a post says stays text')
            ok(await g.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'nothing is wider than the screen')
            await g.fill('#text', 'س' * 300); ok(await g.locator('.net.over').count() == 1, 'too long for X shows on X alone')
            if SHOTS: await g.screenshot(path=f'{SHOTS}/desk-{w}.png', full_page=True)
            await g.fill('#text', 'منشور من الصفحة'); await g.locator('.net input[value=x]').check(); await g.set_input_files('#file', PIC); await g.wait_for_selector('#drop img')
            n = await g.locator('.post').count(); await g.click('#send'); await g.wait_for_function('n => document.querySelectorAll(".post").length > n', arg=n)
            ok('اتحفظ' in await g.inner_text('#say'), 'a post is saved, its PNG turned into a JPEG')
            await g.wait_for_timeout(900); await g.reload(); await g.wait_for_selector('.manual')
            ok('x.com/intent/post?text=' in await g.locator('a:has-text("افتح X")').first.get_attribute('href'), 'X opens with the words in it')
            await g.locator('.st:has(.manual) button:has-text("اتنشر")').first.click(); await g.wait_for_timeout(700); ok(not errs, 'no errors in the page', errs); await c.close()
        await b.close()

asyncio.run(main())
