"""Every page as somebody who is signed in sees it: nothing asks for an account or a sign-in, glass panels really blur what is
under them, shelves are not cut before the window's edge, and folding the app strip leaves no gap.
SITE=http://localhost:8765/ python3 tools/member_check.py"""
import asyncio, os, pathlib, sys
from playwright.async_api import async_playwright
SITE = os.environ.get('SITE', 'http://localhost:8765/'); CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome'); OUT = pathlib.Path(__file__).resolve().parent.parent / 'out'
SKIP = ('signin', 'signup', 'verify', 'forgot', 'reset', 'agreement', '404', 'checkout')
ASKS = r"""() => [...document.querySelectorAll('a,button')].filter(e => e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}) && /^(sign in|log in|sign up|create an account|create a free account|start free|join free|تسجيل الدخول|سجّل الدخول|اعمل حساب|اعمل حساب مجاني|أنشئ حسابًا|ابدأ مجانًا)/i.test((e.getAttribute('aria-label') || e.innerText || '').trim())).map(e => (e.innerText || '').trim().slice(0, 30))"""
GLASS = r"""() => [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); return s.backdropFilter && s.backdropFilter !== 'none' && /absolute|fixed/.test(s.position) && e.checkVisibility({checkOpacity:true}) && e.offsetHeight > 120 && e.offsetWidth > 160; }).flatMap(e => { for (let p = e.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (p !== document.documentElement && (s.viewTransitionName !== 'none' || (s.backdropFilter && s.backdropFilter !== 'none') || s.filter !== 'none' || s.opacity !== '1' || s.maskImage !== 'none')) return [e.className + ' inside ' + p.className]; } return []; })"""
FOLD = r"""async () => { const bar = document.querySelector('.ab'), head = [...document.querySelectorAll('.eds-top,.pd-top,.acx-top,.ft-top,.nav')].find(x => x.offsetHeight); if (!bar || !bar.offsetHeight || !head || !document.querySelector('.ab-back')) return []; const out = []; const run = async s => { document.querySelector(s).click(); const t = performance.now(); while (performance.now() - t < 560) { const y = bar.offsetHeight ? Math.max(0, bar.getBoundingClientRect().bottom) : 0, gap = Math.abs(head.getBoundingClientRect().top - y); if (gap > 2 && scrollY < 1e9) out.push(Math.round(gap)); await new Promise(requestAnimationFrame); } }; await run('[data-ab-fold]:not(.ab-back)'); await run('.ab-back'); return out; }"""
SHELF = r"""() => [...document.querySelectorAll('.rail')].filter(r => r.scrollWidth > r.clientWidth + 4 && r.checkVisibility()).filter(r => { const b = r.getBoundingClientRect(); return b.left > 2 || b.right < innerWidth - 2; }).map(r => Math.round(r.getBoundingClientRect().left) + '..' + Math.round(r.getBoundingClientRect().right))"""
async def main():
    pages = sys.argv[1:] or sorted(str(f.parent.relative_to(OUT)).replace('.', '', 1) if f.parent == OUT else str(f.parent.relative_to(OUT)) for f in OUT.rglob('index.html') if not any(x in f.parts for x in SKIP))
    bad, seen = [], 0
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME); q = asyncio.Queue(); [q.put_nowait(p) for p in pages]
        async def work():
            nonlocal seen
            c = await b.new_context(viewport={'width': 1280, 'height': 800}); await c.add_cookies([{'name': 'ed_in', 'value': '1', 'url': SITE}]); await c.add_init_script("try { sessionStorage.setItem('ed-open-home', '1') } catch {}")
            await c.route('**/api/**', lambda r: r.fulfill(json={'user': {'name': 'Ahmed M', 'email': 'a@example.com', 'plan': 'Free'}, 'files': [], 'models': [], 'configured': True}))
            while not q.empty():
                p = q.get_nowait(); g = await c.new_page(); g.on('pageerror', lambda e, p=p: bad.append((p, 'error', str(e)[:140])))
                try:
                    await g.goto(SITE + (p + '/' if p else '') + 'index.html'); await g.wait_for_timeout(1100); await g.evaluate("document.querySelectorAll('.wn,.op').forEach(e=>e.remove())"); seen += 1
                    for a in await g.evaluate(ASKS): bad.append((p, 'asks a signed-in person to', a))
                    for a in await g.evaluate(SHELF): bad.append((p, 'shelf cut', a))
                    n = await g.evaluate("(()=>{let i=0;document.querySelectorAll('[aria-expanded=false]').forEach(e=>{if(e.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&!e.matches('[data-ab-fold],.ab-back'))e.dataset.mc=i++});return Math.min(i,8)})()")
                    for i in range(n):
                        await g.evaluate("i=>document.querySelector(`[data-mc=\"${i}\"]`)?.click()", i); await g.wait_for_timeout(420)
                        for a in await g.evaluate(GLASS): bad.append((p, 'glass that cannot see the page', a))
                        await g.keyboard.press('Escape'); await g.mouse.click(3, 500)
                    f = await g.evaluate(FOLD)
                    if f: bad.append((p, 'gap over the header while the strip folds', max(f)))
                except Exception as e: bad.append((p, 'did not finish', str(e)[:120]))
                await g.close()
            await c.close()
        await asyncio.gather(*(work() for _ in range(4))); await b.close()
    by = {}
    for p, k, w in bad: by.setdefault((k, str(w)), []).append(p or 'home')
    for (k, w), at in sorted(by.items()): print(f'{k}: {w}  [{len(at)}] ' + ', '.join(at[:4]))
    print(f'{seen} pages, {len(by)} different problems'); return 1 if by else 0
sys.exit(asyncio.run(main()))
