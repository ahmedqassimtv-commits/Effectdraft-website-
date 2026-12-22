# What a visitor sees of the opening film; started by film_check.mjs. An argument is a folder for screenshots.
import asyncio, os, sys
from playwright.async_api import async_playwright
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
STATE = """()=>{const o=s=>+getComputedStyle(document.querySelector(s)).opacity,v=document.querySelector('#film video');return{open:!document.getElementById('film').hidden,playing:document.getElementById('film').classList.contains('playing'),film:o('#film'),copy:o('.hero-copy'),mark:o('#heroPhoto'),t:v.currentTime,muted:v.muted,src:v.currentSrc.split('/').pop()}}"""
n = 0
def ok(c, what, s=None):
    global n
    assert c, f'{what}: {s}'
    n += 1; print('ok  ' + what)
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None))
        async def page(w, h, path='', **k):
            c = await b.new_context(viewport={'width': w, 'height': h}, **k); g = await c.new_page(); g.errs = []
            g.on('pageerror', lambda e: g.errs.append(str(e))); await g.goto('http://localhost:8768/' + path); return g
        shot = lambda g, name: g.screenshot(path=f'{SHOTS}/{name}.png') if SHOTS else asyncio.sleep(0)
        for L in ('', 'ar/'):
            g = await page(1440, 900, L); await g.wait_for_selector('.film.playing', timeout=9000); await g.wait_for_timeout(2600); s = await g.evaluate(STATE)
            ok(s['muted'] and s['src'] == 'showreel-1.mp4' and s['film'] == 1 and s['mark'] == 0, f'{L or "en/"} plays by itself, silent, over the hero', s); await shot(g, 'film-' + (L.strip('/') or 'en'))
            await g.click('[data-sound]'); ok(not (await g.evaluate(STATE))['muted'], 'the sound button turns the sound on')
            await g.click('[data-skip]'); await g.wait_for_timeout(1300); s = await g.evaluate(STATE)
            ok(not s['open'] and s['copy'] == 1 and s['mark'] == 1, 'Skip shows the mark and the words', s); await shot(g, 'after-' + (L.strip('/') or 'en'))
            await g.reload(); await g.wait_for_timeout(1200); s = await g.evaluate(STATE); ok(not s['open'] and s['copy'] == 1, 'it does not play again in the same visit', s)
            await g.click('#watchFilm'); await g.wait_for_selector('.film.playing'); s = await g.evaluate(STATE); ok(not s['muted'] and s['t'] < 2, 'Watch the film plays it from the start with sound', s)
            await g.keyboard.press('Escape'); await g.wait_for_timeout(1200); s = await g.evaluate(STATE); ok(not s['open'] and await g.evaluate("document.activeElement.id") == 'watchFilm', 'Escape closes it and focus goes back', s)
            ok(not g.errs, 'no page errors', g.errs); await g.context.close()
        g = await page(390, 844); await g.wait_for_selector('.film.playing', timeout=9000); await g.wait_for_timeout(1500); s = await g.evaluate(STATE); ok(s['src'] == 'showreel-1-phone.mp4', 'a phone gets the tall film', s); await shot(g, 'film-phone')
        await g.mouse.wheel(0, 200); await g.wait_for_timeout(1300); ok(not (await g.evaluate(STATE))['open'], 'scrolling clears the film'); await g.evaluate('scrollTo(0,0)'); await g.wait_for_timeout(900); await shot(g, 'after-phone'); await g.context.close()
        g = await page(1440, 810, device_scale_factor=2); await g.wait_for_selector('.film.playing', timeout=9000); s = await g.evaluate(STATE); ok(s['src'] == 'showreel-1-4k.mp4', 'a sharp screen gets the 4K film', s); await g.context.close()
        g = await page(1440, 900); await g.wait_for_selector('.film.playing', timeout=9000); await g.evaluate("document.querySelector('#film video').currentTime=14.2"); await g.wait_for_timeout(2600); s = await g.evaluate(STATE); ok(not s['open'] and s['mark'] == 1, 'at its end it opens onto the mark', s); await g.context.close()
        g = await page(1440, 900, reduced_motion='reduce'); await g.wait_for_timeout(900); s = await g.evaluate(STATE); ok(not s['open'] and s['copy'] == 1 and not s['src'], 'less motion: no film, nothing downloaded', s); await g.context.close()
        c = await b.new_context(viewport={'width': 1440, 'height': 900}); g = await c.new_page(); await g.route('**/film/*', lambda r: r.abort()); await g.goto('http://localhost:8768/'); await g.wait_for_timeout(1800); s = await g.evaluate(STATE); ok(s['copy'] == 1 and s['mark'] == 1, 'film missing: the hero shows as before', s); await c.close()
        c = await b.new_context(viewport={'width': 1440, 'height': 900}); g = await c.new_page(); await g.route('**/js/film*', lambda r: r.abort()); await g.goto('http://localhost:8768/'); await g.wait_for_timeout(5600); s = await g.evaluate(STATE); ok(s['copy'] == 1 and s['mark'] == 1, 'script missing: the hero shows by itself', s)
        await b.close(); print(n, 'passed')
asyncio.run(main())
