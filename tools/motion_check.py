"""How the menus open and how the app strip folds, frame by frame, on a real page.
A menu opens with motion and is never see-through on the way (a glass panel that fades in reads as a flash); opening it does
not redraw the header; the nine dots travel between the strip and the header without a jump or a frame in which they are gone.
SITE=http://localhost:8765/ python3 tools/motion_check.py [folder for screenshots]"""
import asyncio, os, sys
from playwright.async_api import async_playwright
SITE = os.environ.get('SITE', 'http://localhost:8765/'); CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome'); SHOTS = sys.argv[1] if len(sys.argv) > 1 else ''
OPEN = r"""async ([b, m]) => { const btn = document.querySelector(b), head = btn.closest('.ab,.eds-top,.pd-top,.nav'), name = getComputedStyle(head).viewTransitionName; btn.click(); const f = []; const t = performance.now();
  while (performance.now() - t < 460) { await new Promise(requestAnimationFrame); const p = document.querySelector(m), s = getComputedStyle(p); f.push([p.checkVisibility(), +s.opacity, s.clipPath, getComputedStyle(head).viewTransitionName]); }
  return { name, seen: f.every(x => x[0]), solid: f.every(x => x[1] === 1), steps: new Set(f.map(x => x[2])).size, names: [...new Set(f.map(x => x[3]))], end: f.at(-1)[2] }; }"""
FOLD = r"""async s => { const at = () => { const e = document.querySelector('.ab-fly') || [...document.querySelectorAll('[data-ab-fold]')].find(x => x.checkVisibility({ checkVisibilityCSS: true })); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top]; };
  const f = [at()]; document.querySelector(s).click(); const t = performance.now(); while (performance.now() - t < 640) { await new Promise(requestAnimationFrame); f.push(at()); }
  const d = f.slice(1).map((p, i) => p && f[i] ? Math.hypot(p[0] - f[i][0], p[1] - f[i][1]) : 999); return { gone: f.filter(x => !x).length, places: new Set(f.map(String)).size, jump: Math.max(...d), last: d.at(-1), focus: document.activeElement.className }; }"""
async def main():
    bad = 0
    def ok(c, name, more=''):
        nonlocal bad; bad += not c; print('ok  ' if c else 'BAD ', name, '' if c else more)
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME); c = await b.new_context(viewport={'width': 1320, 'height': 820}); await c.add_cookies([{'name': 'ed_in', 'value': '1', 'url': SITE}]); await c.add_init_script("try { sessionStorage.setItem('ed-open-home', '1') } catch {}")
        await c.route('**/api/**', lambda r: r.fulfill(json={'user': {'name': 'Ahmed M', 'email': 'a@example.com', 'plan': 'Free'}, 'files': [], 'models': [], 'configured': True}))
        async def page(p):
            g = await c.new_page(); g.on('pageerror', lambda e: ok(False, p + ' script', str(e)[:160])); await g.goto(SITE + p); await g.wait_for_timeout(1600); await g.evaluate("document.querySelectorAll('.wn,.op').forEach(e=>e.remove())"); return g
        async def menu(g, p, btn, m):
            r = await g.evaluate(OPEN, [btn, m]); ok(r['seen'] and r['solid'] and r['steps'] > 3 and r['end'] == 'none', f'{p} {m} unrolls and is never see-through', r); ok(r['name'] == 'none' and r['names'] == ['none'], f'{p} {m} leaves the header as it is', r)
            if SHOTS: await g.screenshot(path=f'{SHOTS}/{p.replace("/", "_")}{m}.png')
        for p in ('plans/index.html', 'ar/plans/index.html'):
            g = await page(p); await menu(g, p, '[data-nv=apps]', '#nv-apps')
            r = await g.evaluate(OPEN, ['[data-nv=help]', '#nv-help']); ok(r['solid'] and r['steps'] > 3, p + ' from one menu to the next the panel changes its shape', r)
            await g.keyboard.press('Escape'); await menu(g, p, '.me-btn', '.me-menu'); await g.close()
        for p in ('home/index.html', 'ar/home/index.html'):
            g = await page(p); await menu(g, p, '.edh-av', '.edh-avmenu'); await g.keyboard.press('Escape'); await g.mouse.click(4, 500); await g.wait_for_timeout(300); await menu(g, p, '[data-ab-more]', '[data-ab-more-pop]'); await g.close()
        for p in ('home/index.html', 'ar/home/index.html', 'account/pdfdraft/index.html', 'account/index.html', 'fonts/index.html'):
            g = await page(p)
            for s, w in (('[data-ab-fold]:not(.ab-back)', 'folds'), ('.ab-back', 'comes back')):
                r = await g.evaluate(FOLD, s); ok(not r['gone'] and r['places'] > 5 and r['jump'] < 34 and r['last'] < 1 and 'ab-grid' in r['focus'], f'{p} the strip {w} and its sign travels with it', r)
            await g.evaluate("document.querySelector('[data-ab-fold]:not(.ab-back)').click()"); await g.wait_for_timeout(120); await g.evaluate("document.querySelector('.ab-back').click()"); await g.wait_for_timeout(700)
            ok(await g.evaluate("!document.documentElement.matches('.ab-off,.ab-fold,.ab-opening') && !document.querySelector('.ab-fly') && document.querySelector('.ab').offsetHeight > 0"), p + ' a second press half way leaves nothing behind'); await g.close()
        # the still parts carry their names while a page changes, and only then
        g = await page('home/index.html'); await g.add_init_script("addEventListener('pagereveal', e => { const v = e.viewTransition; if (v) v.ready.then(() => { window._vt = document.getAnimations().map(a => a.effect.pseudoElement || '').join(' '); }, () => {}); })")
        await g.evaluate("u => { location.href = u; }", SITE + 'account/pdfdraft/index.html'); await g.wait_for_timeout(2200); n = await g.evaluate("[window._vt || '', document.documentElement.classList.contains('vt')]"); ok('ed-bar' in n[0] and not n[1], 'the strip stands still while the page changes', n)
        await b.close()
    print('motion:', 'all right' if not bad else f'{bad} wrong'); return 1 if bad else 0
sys.exit(asyncio.run(main()))
