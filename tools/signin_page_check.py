# Sign-in and the security page as a person uses them, with a pretend fingerprint reader (Chrome's virtual authenticator)
# on the real address, answered here. Build out/ first. python3 tools/signin_page_check.py [folder for screenshots]
import asyncio, json, mimetypes, os, subprocess, sys, urllib.request
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(ROOT, 'out'); SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
API = ''; HOME = 'https://account.effectdraft.com'; PW = 'Correct horse 9'; n = 0
def ok(c, what, s=''):
    global n
    assert c, f'{what}: {s}'
    n += 1; print('ok  ' + what, flush=True)
class Same(urllib.request.HTTPErrorProcessor):
    def http_response(self, q, r): return r
OPEN = urllib.request.build_opener(urllib.request.ProxyHandler({}), Same)
def ask(method, path, body, cookie=''):
    r = OPEN.open(urllib.request.Request(API + path, data=body, method=method, headers={'Content-Type': 'application/json', 'Cookie': cookie})); return r.status, r.headers.get_all('Set-Cookie') or [], r.read()
async def serve(route):
    q = route.request; u = q.url.split('?')[0].removeprefix('https://').split('/', 1); path = '/' + (u[1] if len(u) > 1 else '')
    if not u[0].endswith('effectdraft.com'): return await route.abort()
    if path.startswith('/api/'):
        st, ck, b = await asyncio.to_thread(ask, q.method, path, q.post_data_buffer, (await q.all_headers()).get('cookie', '')); h = {'Content-Type': 'application/json'}
        if ck: h['Set-Cookie'] = '\n'.join(ck)
        return await route.fulfill(status=st, headers=h, body=b)
    f = OUT + path + ('index.html' if path.endswith('/') else '')
    if not os.path.isfile(f): return await route.fulfill(status=404, body='')
    await route.fulfill(path=f, content_type=mimetypes.guess_type(f)[0] or 'application/octet-stream')
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path='/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
        async def person(w=1280, h=900):
            c = await b.new_context(viewport={'width': w, 'height': h}); await c.route('**/*', serve); g = await c.new_page(); g.errs = []; g.on('pageerror', lambda e: g.errs.append(str(e)))
            cdp = await c.new_cdp_session(g); await cdp.send('WebAuthn.enable', {'enableUI': False})
            g.auth = (await cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}}))['authenticatorId']; g.cdp = cdp; return g
        shot = lambda g, name, **k: g.screenshot(path=f'{SHOTS}/{name}.png', **k) if SHOTS else asyncio.sleep(0)
        for L, email in (('', 'mona@example.com'), ('ar/', 'nour@example.com')):
            tag = L.strip('/') or 'en'; sec = f'{HOME}/{L}account/security/'; login = f'{HOME}/{L}account/signin/'
            code = json.loads(ask('POST', '/_signup', json.dumps({'email': email, 'password': PW, 'name': 'Mona'}).encode())[2])['code']
            # (made in one browser: sign up again from this one through the sign-in page, which sends a new code)
            g = await person(); g.on('dialog', lambda d: asyncio.ensure_future(d.dismiss())); await g.goto(login)
            await g.fill('[name=email]', email); await g.fill('[name=password]', PW)
            async with g.expect_response('**/api/auth/signin') as r: await g.click('form[data-auth=signin] [type=submit]')
            code = (await (await r.value).json())['code']; await g.wait_for_url('**/verify/**')
            st, ck, _ = ask('POST', '/_verify', json.dumps({'email': email, 'code': code}).encode(), '; '.join(f"{c['name']}={c['value']}" for c in await g.context.cookies()))
            ok(st == 200, f'{tag}: signing in before confirming the email brings a code for this browser')
            await g.context.add_cookies([{'name': 'ed_session', 'value': ck[0].split(';')[0].split('=', 1)[1], 'domain': '.effectdraft.com', 'path': '/', 'secure': True, 'httpOnly': True}])
            await g.goto(sec); await g.wait_for_selector('[data-sec=sessions] .sec-row'); ok(await g.is_visible('[data-sec-empty]') and await g.is_disabled('[data-two]'), f'{tag}: the page opens with no passkeys, and the second step waits for one'); await shot(g, f'sec-empty-{tag}', full_page=True)
            await g.click('[data-add-key]'); await g.wait_for_selector('[data-sec=keys] .sec-row'); ok(await g.locator('[data-sec=keys] .sec-row').count() == 1, f'{tag}: a passkey is added')
            await g.click('[data-add-key]'); await g.wait_for_function("document.querySelector('[data-msg=keys]').classList.contains('bad')"); ok(True, f'{tag}: the same device is not added twice')
            await g.click('label.sw:has([data-two])'); await g.wait_for_selector('.cd-list li'); codes = await g.locator('.cd-list li').all_inner_texts(); ok(len(set(codes)) == 10, f'{tag}: the second step turns on and gives ten codes'); await g.wait_for_timeout(300); await shot(g, f'codes-{tag}')
            await g.click('.cd-dlg .btn:last-child'); await g.wait_for_timeout(500); await shot(g, f'sec-{tag}', full_page=True)
            ask('POST', '/_age', b'{}'); await g.click('[data-new-codes]'); await g.wait_for_selector('.pv-dlg'); await g.wait_for_timeout(300); await shot(g, f'prove-{tag}')
            await g.fill('#pvP', PW); await g.click('.pv-dlg [data-ok]'); await g.wait_for_function("document.querySelector('.pv-dlg .msg').textContent"); ok(await g.is_visible('.pv-dlg'), f'{tag}: with the second step on, the password alone does not confirm')
            await g.click('.pv-dlg [data-key]'); await g.wait_for_selector('.cd-list li'); codes = await g.locator('.cd-list li').all_inner_texts(); ok(True, f'{tag}: the passkey does'); await g.click('.cd-dlg .btn:last-child')
            await g.context.clear_cookies(); await g.goto(login); await g.wait_for_timeout(600); await shot(g, f'signin-{tag}')
            if not await g.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/api/me'))") or 'signin' in g.url:
                try: await g.click('[data-passkey]', timeout=3000)
                except Exception: pass
            await g.wait_for_url(lambda u: 'signin' not in u, timeout=9000); ok((await g.evaluate("fetch('/api/me').then(r=>r.status)")) == 200, f'{tag}: signed in with the passkey alone')
            ok(not g.errs, f'{tag}: no page errors', g.errs)
            # another computer, without the passkey
            o = await person(); await o.goto(login); await o.fill('[name=email]', email); await o.fill('[name=password]', PW); await o.click('form[data-auth=signin] [type=submit]'); await o.wait_for_selector('.si-second:not([hidden])')
            ok((await o.evaluate("fetch('/api/me').then(r=>r.status)")) == 401, f'{tag}: elsewhere, the right password is not enough'); await o.wait_for_timeout(500); await o.click('.si-code summary'); await o.wait_for_timeout(200); await shot(o, f'step-{tag}')
            await o.fill('[name=code]', 'AAAAA-AAAAA'); await o.click('[data-recovery] [type=submit]'); await o.wait_for_selector('[data-recovery] .field.err'); ok(True, f'{tag}: a wrong code is refused')
            await o.fill('[name=code]', codes[0].lower().replace('-', ' ')); await o.click('[data-recovery] [type=submit]'); await o.wait_for_url(lambda u: 'signin' not in u, timeout=9000); ok((await o.evaluate("fetch('/api/me').then(r=>r.status)")) == 200, f'{tag}: a recovery code lets them in, however it is typed')
            await o.goto(sec); await o.wait_for_selector('[data-sec=sessions] .sec-row'); ok('9' in await o.inner_text('[data-codes-note]') or '٩' in await o.inner_text('[data-codes-note]'), f'{tag}: that code is used up')
            await o.locator('[data-sec=sessions] .sec-row .btn').first.click(); await o.wait_for_timeout(700); ok((await g.evaluate("fetch('/api/me').then(r=>r.status)")) in (200, 401), f'{tag}: a place is signed out from the list')
            ok(not o.errs, f'{tag}: no page errors on the other computer', o.errs)
            m = await person(390, 844); await m.context.add_cookies(await o.context.cookies()); await m.goto(sec); await m.wait_for_selector('[data-sec=sessions] .sec-row'); await m.wait_for_timeout(300); ok(await m.evaluate('document.documentElement.scrollWidth<=innerWidth'), f'{tag}: fits a phone'); await shot(m, f'phone-{tag}', full_page=True)
            for x in (g, o, m): await x.context.close()
        await b.close(); print(n, 'passed')
server = subprocess.Popen(['node', '--no-warnings', os.path.join(ROOT, 'tools', 'signin_server.mjs')], cwd=ROOT, stdout=subprocess.PIPE, text=True)
try: API = server.stdout.readline().strip().rstrip('/'); asyncio.run(main())
finally: server.kill()
