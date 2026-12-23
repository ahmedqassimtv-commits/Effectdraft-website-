"""Speaking to Draft AI, with a pretend microphone, a pretend browser speech service and a pretend server: nobody picks a
language, the recording decides. Run with the built site served: SITE=http://localhost:8765/ python3 tools/voice_check.py"""
import array, asyncio, json, math, os, tempfile, wave
from playwright.async_api import async_playwright
SITE = os.environ.get('SITE', 'http://localhost:8765/'); CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome'); n = 0
SAYS = {'en-US': 'hello there', 'ar-EG': 'اهلا يا صاحبي', 'fr-FR': 'bonjour'}
STUB = """(says) => { window.heardIn = []; if (!says) { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; return; }
 window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { heardIn.push(this.lang); this.t = setTimeout(() => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: says[this.lang] || '?' }], { isFinal: true })] }), 500); } stop() { clearTimeout(this.t); setTimeout(() => this.onend?.(), 20); } abort() { this.stop(); } }; }"""
def ok(c, what, got=''):
    global n
    assert c, f'{what}: {got}'
    n += 1; print('ok ', what)
def voice():  # a voice-like sound: a buzzing tone that rises and falls four times a second
    f = tempfile.NamedTemporaryFile(suffix='.wav', delete=False).name; w = wave.open(f, 'wb'); w.setparams((1, 2, 16000, 0, 'NONE', '')); a = array.array('h')
    ph = 0
    for i in range(16000 * 8):
        t = i / 16000; syl = int(t * 4.5); seed = (syl * 7919 + 13) % 101; ph += 6.283 * (110 + seed * 1.3 + 18 * math.sin(t * 9)) / 16000; env = max(0, math.sin(3.1416 * (t * 4.5 % 1))) ** .6 * (.4 + seed / 170)
        a.append(int(12000 * env * sum(math.sin(ph * k) * math.exp(-((k * 130 - (400 + seed * 9)) / 500) ** 2) for k in range(1, 14))  / 3))
    w.writeframes(a.tobytes()); w.close(); return f
async def main():
  async with async_playwright() as pw:
    b = await pw.chromium.launch(executable_path=CHROME, args=['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-file-for-fake-audio-capture=' + voice(), '--autoplay-policy=no-user-gesture-required'])
    async def talk(what, reply, says=SAYS, voice=True, secs=6, page='account/ai/', phone=False, locale='en-US'):
        c = await b.new_context(viewport={'width': 390 if phone else 1280, 'height': 800}, has_touch=phone, is_mobile=phone, locale=locale, permissions=['microphone']); asked = []; errs = []
        await c.add_init_script(f'({STUB})({json.dumps(says)})'); await c.add_init_script("for(let v=1;v<30;v++)localStorage.setItem('ed-wn-draftai-'+v,'1')")
        async def api(r):
            if r.request.url.endswith('/voice'):
                q = r.request.post_data_json; q['size'] = len(q.pop('audio')); asked.append(q); a = reply(q)
                return await r.fulfill(status=503, json={'error': 'voice_unavailable'}) if a is None else await r.fulfill(json=a)
            await r.fulfill(json={'user': {'name': 'Ahmed', 'email': 'a@example.com'}, 'files': [], 'models': [], 'configured': True, 'voice': voice})
        await c.route('**/api/**', api); g = await c.new_page(); g.on('pageerror', lambda e: errs.append(str(e)))
        await g.goto(SITE + page + 'index.html'); await g.wait_for_timeout(1500)
        if await g.locator('[data-reelskip]').is_visible(): await g.click('[data-reelskip]'); await g.wait_for_timeout(900)
        ok(await g.locator('[data-earlang]').count() == 0, what + ': no language to pick')
        await g.click('[data-mic]'); await g.wait_for_timeout(int(secs * 1000)); await g.click('[data-mic]'); await g.wait_for_selector('.st-pb:not([data-phase=thinking],[data-phase=listening])'); await g.wait_for_timeout(300)
        got = await g.input_value('[data-prompt]'); langs = await g.evaluate('heardIn'); ok(not errs, what + ': no errors', errs); await c.close(); return got, asked, langs
    server = lambda lang, text: lambda q: {'language': lang, 'text': ''} if q.get('probe') or q.get('wrote') == lang else {'language': lang, 'text': text}
    got, asked, langs = await talk('Arabic on an English page', server('ar', 'اهلا يا صاحبي عامل ايه'), says={**SAYS, 'ar-EG': 'اهلا'}, page='account/ai/')
    ok('عامل ايه' in got or got == 'اهلا', 'Arabic on an English page: written in Arabic', got); ok(langs[-1] == 'ar-EG', 'and the browser went over to Arabic by itself', langs); ok(asked[0]['size'] > 2000 and asked[0]['probe'], 'from the first seconds of the recording', asked)
    got, asked, langs = await talk('English', server('en', 'server words'))
    ok(got == 'hello there' and langs[0] == 'en-US', "English: the browser's own words are kept", (got, langs, asked))
    got, asked, langs = await talk('French on an Arabic page', server('fr', 'bonjour tout le monde'), page='ar/account/ai/')
    ok('bonjour' in got, 'French on an Arabic page: written in French', (got, langs)); ok(langs[0] == 'ar-EG', 'which first listened in Arabic', langs)
    got, asked, langs = await talk('a browser with no speech service', server('ar', 'اهلا من السيرفر'), says=None); ok(got == 'اهلا من السيرفر', 'no speech service in the browser: the server writes it', got)
    got, asked, langs = await talk('a phone', server('ar', 'اهلا من الموبايل'), phone=True); ok(got == 'اهلا من الموبايل' and not langs, 'a phone: the microphone is used once, for the recording', (got, langs))
    got, asked, langs = await talk('the server is out', lambda q: None); ok(got == 'hello there', "the server is out: the browser's words are enough", got)
    got, asked, langs = await talk('a short word', server('ar', 'نعم'), secs=1.6); ok(got == 'نعم', 'a word too short to know early is settled at the end', (got, asked))
    got, asked, langs = await talk('no recording on the server', lambda q: None, voice=False, secs=1.5); ok(got == 'hello there' and not asked, 'without the server part it works as the browser does', (got, asked))
    await b.close(); print(n, 'passed')
asyncio.run(main())
