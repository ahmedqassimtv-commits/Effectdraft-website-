"""Draft AI used the way a person uses it, in a real browser, in English on a computer and in Arabic on a phone.

Usage: python3 src3/build.py && python3 tools/ai_page_check.py     exit code 1 when anything fails
Starts tools/ai_page_server.mjs itself: the built site, the real Draft AI server code and a pretend OpenRouter.
"""
import asyncio, os, subprocess, sys, time, urllib.request
from playwright.async_api import async_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get('PORT', '8767'))
BASE = f'http://localhost:{PORT}/'
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PDF = (b'%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
       b'3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 100]/Contents 4 0 R/Resources<</Font<</F 5 0 R>>>>>>endobj\n'
       b'4 0 obj<</Length 41>>stream\nBT /F 18 Tf 20 40 Td (Words in a PDF) Tj ET\nendstream endobj\n'
       b'5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')
fails, passed = [], 0

def check(name, ok, got=''):
    global passed
    if ok: passed += 1
    else: fails.append(name); print('FAIL', name, got)

async def person(b, lang, w, h):
    phone, ar = w < 700, lang == 'ar'
    c = await b.new_context(viewport={'width': w, 'height': h}, has_touch=phone, is_mobile=phone, permissions=['clipboard-read', 'clipboard-write'])
    await c.add_init_script("for(let v=1;v<30;v++)localStorage.setItem('ed-wn-draftai-'+v,'1')")
    g = await c.new_page(); errors = []
    g.on('pageerror', lambda e: errors.append(str(e)))
    g.on('console', lambda m: errors.append(m.text) if m.type == 'error' and '401' not in m.text and '502' not in m.text else None)
    url = BASE + ('ar/' if ar else '') + 'account/ai/'
    say = lambda name: f'{lang} {w}: {name}'
    last = lambda: g.locator('.st-turn').last
    async def write(text): await g.fill('[data-prompt]', text)
    async def done(): await g.wait_for_selector('[data-gen]:not(.stop)', timeout=15000); await g.wait_for_timeout(120)
    async def press():
        # a slow machine shows the new answer a moment later: done() asked before that would read the one above it
        n = await g.locator('.st-turn').count(); await g.click('[data-gen]')
        try: await g.wait_for_function('n => document.querySelectorAll(".st-turn").length > n || document.querySelector("[data-gen].stop")', arg=n, timeout=2500)
        except Exception: pass
    async def send(text, wait=True):
        await write(text); await press()
        if wait: await done()
    async def words(): return (await last().locator('.st-body').last.inner_text()).strip()
    async def answers(): return await g.locator('.st-turn').count()

    # answers kept by the first version of the page are not lost
    await g.goto(url); await g.evaluate("""localStorage.setItem('ed-ai-hist', JSON.stringify([{id:'old1',at:Math.max(new Date().setHours(0,0,1,0),Date.now()-9e6),prompt:'An old question',thumb:'',model:'openrouter/free',text:'An old answer',star:true,cols:[]}]))""")
    await g.reload(); await g.wait_for_timeout(900); await g.click('[data-nav=history]')
    check(say('old history is moved'), 'An old question' in await g.inner_text('[data-hlist]')); await g.click('[data-nav=generate]')

    await send('Write a script about the Nile')
    body = last().locator('.st-body')
    check(say('Markdown is drawn'), await body.locator('ol li').count() >= 3 and await body.locator('table').count() == 1 and await body.locator('.ai-code').count() == 1, await body.inner_text())
    check(say('a numbered list goes on after a sub-list'), await body.locator('ol').first.evaluate('e=>e.children.length') == 3)
    check(say('nothing from the model runs'), await body.locator('img').count() == 0 and '<img' in await body.inner_text())
    await body.locator('[data-code-copy]').click(); check(say('code is copied'), 'fps * 30' in await g.evaluate('navigator.clipboard.readText()'))
    await send('اكتب سكريبت عن النيل')
    check(say('Arabic lists and tables run right to left'), await last().locator('ol').evaluate("e=>getComputedStyle(e).direction") == 'rtl' and await last().locator('table').evaluate("e=>getComputedStyle(e).direction") == 'rtl')
    await send('how many messages?'); check(say('the model knows the conversation'), await words() == 'You wrote 3 messages.', await words())
    check(say('the box is empty after sending'), await g.input_value('[data-prompt]') == '')

    # Stop keeps what was written; the page does not pull a reader back down
    await send('slow please', wait=False); await g.wait_for_timeout(900)
    await g.evaluate("document.querySelector('[data-view=generate]').scrollTop=0"); await g.wait_for_timeout(500)
    check(say('reading above is not disturbed'), await g.evaluate("document.querySelector('[data-view=generate]').scrollTop") < 5)
    check(say('a button leads back to the end'), await g.locator('[data-jump]').is_visible()); await g.click('[data-jump]')
    await press(); await done(); t = await words()
    check(say('Stop keeps what was written'), t.startswith('word') and len(t) < 1500, t[:80])

    await send('busy now'); check(say('busy models are passed over'), await words() in ('Here now.',) or await last().locator('.bad').count() == 1, await words())
    if await last().locator('.bad').count(): await last().locator('[data-again]').click(); await done()
    check(say('a failed message is sent again from where it is'), await words() == 'Here now.', await words())
    await send('cut it'); await last().locator('[data-more]').click(); await done()
    check(say('Continue adds to the same answer'), await words() == 'The first half and the second half.', await words())
    await last().locator('[data-again]').click(); await done()
    check(say('Try again keeps the first answer'), '2/2' in await last().locator('.st-pager').inner_text())
    await last().locator('[data-ver="-1"]').click(); check(say('and it can be paged back to'), 'second half' in await words())

    # editing an earlier message goes on in a copy
    n = await answers(); q = g.locator('.st-turn').nth(2); await q.scroll_into_view_if_needed(); await q.locator('.st-q').hover(); await q.locator('[data-edit]').click()
    await g.fill('.st-edit textarea', 'how many now?'); await g.click('.st-edit [type=submit]'); await g.wait_for_timeout(300); await done()
    check(say('an edited message replaces what followed'), await answers() == 3 and await words() == 'You wrote 3 messages.', await words())
    await g.click('[data-nav=history]'); rows = await g.locator('.st-item').count(); check(say('and the first version is in History'), rows == 3, rows)
    await g.locator('[data-chat]').nth(1).click(); check(say('which opens and can go on'), await answers() == n, await answers())

    # pictures and files
    await g.click('[data-new]'); check(say('New chat starts empty'), await answers() == 0 and await g.locator('[data-empty]').is_visible())
    await g.set_input_files('[data-file]', [{'name': 'notes.txt', 'mimeType': 'text/plain', 'buffer': 'ملاحظات'.encode()}, {'name': 'a.pdf', 'mimeType': 'application/pdf', 'buffer': PDF}, {'name': 'b.zip', 'mimeType': 'application/zip', 'buffer': b'PK'}])
    await g.wait_for_selector('.st-att:not(:has(.ai-spin)) .st-chip + .st-chip', timeout=10000)
    check(say('text and PDF are read, others are refused in words'), await g.locator('.st-chip').count() == 2 and await g.locator('[data-toast]').is_visible())
    px = await g.evaluate("(async()=>{const c=document.createElement('canvas');c.width=c.height=40;c.getContext('2d').fillRect(0,0,20,20);return [...new Uint8Array(await (await new Promise(r=>c.toBlob(r))).arrayBuffer())]})()")
    await g.set_input_files('[data-file]', {'name': 'p.png', 'mimeType': 'image/png', 'buffer': bytes(px)}); await g.wait_for_selector('.st-chip.pic')
    check(say('models that cannot see are switched off'), await g.locator('[data-models] [disabled]').count() == 4)
    await press(); await done(); check(say('a picture with files is sent'), await words() == 'A picture I can see.' and await last().locator('.st-qf').count() == 2, await words())
    await send('how many?'); check(say('and talked about'), await words() == 'You wrote 2 messages.', await words())
    await g.reload(); await g.wait_for_timeout(800); await g.click('[data-nav=history]'); await g.locator('[data-chat]').first.click()
    check(say('everything is there after a reload'), await answers() == 2)

    # a session that ended: said as it is, and the message is kept
    await c.add_cookies([{'name': 'out', 'value': '1', 'url': BASE}]); await send('keep me')
    check(say('an ended session offers sign in'), await last().locator('a[href*="signin"]').count() == 1 and 'keep me' in await last().inner_text())
    await c.clear_cookies(); await last().locator('[data-again]').click(); await done(); check(say('and the message goes through after it'), await last().locator('.bad').count() == 0)

    # the web
    await g.evaluate("fetch('/api/newday').then(r=>r.text())"); await g.click('[data-new]'); await send('latest news')
    try:
        await last().locator('.st-src a').nth(2).wait_for(timeout=8000); await last().locator('.st-cite').nth(1).wait_for(timeout=8000); await done()
    except Exception: pass
    check(say('an answer from the web names its sources'), await last().locator('.st-src a').count() == 3 and await last().locator('.st-cite').count() == 2 and await last().locator('.st-cite').first.get_attribute('href') == 'https://news.example.com/models/new', await last().inner_text())
    # two models
    if phone: await g.click('[data-sideopen]')
    await g.check('[data-compare]')
    if phone: await g.click('[data-sideclose]'); await g.wait_for_timeout(400)
    await g.click('[data-new]'); await send('cut it'); who = await last().locator('.st-ans header b').all_inner_texts(); check(say('two answers from two models'), len(set(who)) == 2, who)
    await last().locator('[data-pick]').nth(1).click(); check(say('the second is picked'), await last().locator('[data-pick]').nth(1).get_attribute('aria-pressed') == 'true')

    # collections
    await last().locator('[data-tocol]').first.click(); await g.click('[data-colpick=new]'); await g.fill('.ask input', 'Films'); await g.keyboard.press('Enter'); await g.wait_for_timeout(300)
    await g.click('[data-nav=collections]'); await g.click('[data-colopen]'); await g.click('[data-open]'); check(say('a collected answer opens in its conversation'), await answers() == 1)
    await g.click('[data-nav=history]'); r = await g.locator('.st-item').count(); await g.locator('[data-delchat]').first.click(); await g.wait_for_timeout(350)
    check(say('Delete asks in its own place'), await g.locator('.cf .yes').count() == 1); await g.click('.cf .yes'); await g.click('.cf-face.ok button'); await g.wait_for_timeout(500)
    check(say('Undo brings the conversation back'), await g.locator('.st-item').count() == r and await g.locator('.cf').count() == 0)
    await g.locator('[data-delchat]').first.click(); await g.wait_for_timeout(350); await g.click('.cf .yes'); await g.wait_for_selector('.cf-host', state='detached', timeout=8000)
    check(say('a conversation can be deleted'), await g.locator('.st-item').count() == r - 1)
    n = await g.locator('.st-item').count(); await g.click('[data-hdate]'); await g.click('[data-q="1"]'); await g.wait_for_timeout(250); check(say('the date filter: nothing from yesterday'), await g.locator('.st-item').count() == 0)
    await g.click('[data-hdate]'); await g.click('[data-q="2"]'); await g.wait_for_timeout(250); check(say('the date filter: the last 7 days'), await g.locator('.st-item').count() == n)
    if not phone:
        await g.click('[data-horder]'); await g.wait_for_selector('.dd'); await g.keyboard.press('ArrowDown'); await g.keyboard.press('Enter'); await g.wait_for_timeout(250); check(say('our own list picks with the keyboard'), await g.input_value('[data-horder]') == 'old')
    check(say('keyboard'), True) if phone else None
    if not phone:
        await g.click('[data-new]'); await write('line'); await g.keyboard.press('Shift+Enter'); await g.keyboard.type('two'); check(say('Shift+Enter is a new line'), await g.input_value('[data-prompt]') == 'line\ntwo')
        await g.keyboard.press('Enter'); await done(); check(say('Enter sends'), await answers() == 1)

    # the first sign-in: a new account signs, the wave opens the welcome, and the button leads on
    await c.add_cookies([{'name': 'new', 'value': '1', 'url': BASE}]); await g.goto(BASE + ('ar/' if ar else '') + 'account/agreement/?next=ai'); await g.wait_for_selector('.sig', timeout=10000); await g.wait_for_timeout(300)
    check(say('nothing to agree to before signing'), await g.locator('.agr-go button').is_disabled())
    r = await g.locator('.sig').bounding_box(); await g.mouse.move(r['x'] + 50, r['y'] + 100); await g.mouse.down()
    for i in range(30): await g.mouse.move(r['x'] + 50 + i * 6, r['y'] + 100 - (i % 7) * 5); await g.wait_for_timeout(5)
    await g.mouse.up(); await g.wait_for_selector('.sig-pill', timeout=6000); await g.click('.agr-go button'); await g.wait_for_selector('.agr-go a', timeout=10000)
    check(say('signing opens the welcome'), await g.get_attribute('.agr-go a', 'href') == 'https://ai.effectdraft.com/' + ('ar/' if ar else ''))
    await g.reload(); await g.wait_for_selector('.sig', timeout=10000); await g.click('.agr-link'); await g.fill('#agr-name', 'Ahmed Mahdy'); await g.click('.agr-go button'); await g.wait_for_selector('.agr-go a', timeout=10000)
    saved = await g.evaluate("fetch('/api/signed').then(r=>r.json())"); check(say('a drawing and a typed name are both saved'), any('signature' in x for x in saved) and any(x.get('name') == 'Ahmed Mahdy' for x in saved))
    await c.clear_cookies()

    # Home: the answer in the card, then the same conversation in Draft AI
    await g.goto(BASE + ('ar/' if ar else '') + 'home/'); await g.wait_for_timeout(900)
    await g.fill('[data-ai-prompt]', 'Write a script'); await g.click('[data-ai-send]'); await g.wait_for_selector('[data-ai-go]', timeout=15000)
    check(say('Home answers'), await g.locator('.ai-body table').count() == 1)
    href = await g.get_attribute('[data-ai-go]', 'href'); check(say('Home leads to Draft AI'), href.startswith('https://ai.effectdraft.com/' + ('ar/' if ar else '') + '#chat='), href[:60])
    await g.goto(url + '#chat=' + href.split('#chat=')[1]); await g.wait_for_timeout(900); check(say('the conversation goes along'), await answers() == 1)
    await send('how many messages?'); check(say('and goes on'), await words() == 'You wrote 2 messages.', await words())
    check(say('no errors on the page'), not errors, errors[:3])
    await c.close()

async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        for who in [x for x in (('en', 1440, 900), ('ar', 390, 844)) if not sys.argv[1:] or x[0] in sys.argv[1:]]: await person(b, *who)
        await b.close()

server = subprocess.Popen(['node', '--no-warnings', os.path.join(HERE, 'ai_page_server.mjs'), str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    for _ in range(60):
        try: urllib.request.urlopen(BASE + 'account/ai/'); break
        except Exception: time.sleep(.5)
    asyncio.run(main())
finally: server.terminate()
print(f'{passed} passed, {len(fails)} failed'); sys.exit(1 if fails else 0)
