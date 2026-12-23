"""Every PDFDraft tool used the way a person uses it, in a real browser, and what it saves opened again by other programs:
qpdf (pikepdf), PDFium (pypdfium2), python-docx and openpyxl. A tool passes when they read what we meant to write.

Usage: python3 src3/build.py && python3 tools/pdf_check.py [part ...]     exit code 1 when anything fails
Needs: pip install playwright pikepdf pypdfium2 python-docx openpyxl reportlab pillow
"""
import asyncio, functools, http.server, io, os, re, sys, tempfile, threading, zipfile
import docx, openpyxl, pikepdf, pypdfium2
from PIL import Image
from playwright.async_api import async_playwright
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'out'); PORT = int(os.environ.get('PORT', '8797'))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome'); SHOTS = os.environ.get('SHOTS', ''); PARTS = set(sys.argv[1:])
CSP = re.search(r'CSP = \((.*?)\nH = ', open(os.path.join(HERE, '..', 'src3', 'protect.py')).read(), re.S).group(1)
CSP = eval('(' + CSP.replace("(' ' + WAITLIST if WAITLIST else '')", "''")).replace('; upgrade-insecure-requests', '')
fails, passed = [], 0
def ok(good, name, got=''):
    global passed
    if good: passed += 1
    else: fails.append(name); print('FAIL', name, repr(got)[:400])

class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript', '.wasm': 'application/wasm', '.gz': 'application/gzip'}
    def end_headers(self): self.send_header('Content-Security-Policy', CSP); super().end_headers()
    def log_message(self, *a): pass

def pdf(draw, size=(595, 842), **k):
    b = io.BytesIO(); c = canvas.Canvas(b, pagesize=size, **k); draw(c); c.save(); return b.getvalue()
def invoice(c, total='350.00'):
    c.setTitle('Invoice'); c.setFont('Helvetica-Bold', 18); c.drawString(60, 760, 'Invoice number 1042'); c.setFont('Helvetica', 12); c.drawString(60, 725, 'Client: Mona Adel, phone 0100 555 1234'); c.setFont('Helvetica', 11)
    for i, r in enumerate([('Item', 'Qty', 'Price'), ('Paper', '2', '1,040.50'), ('Ink', '1', '269.50'), ('Total', '3', total)]):
        for x, t in zip((60, 260, 400), r): c.drawString(x, 650 - i * 20, t)
    c.showPage(); c.setFont('Helvetica', 12); c.drawString(60, 760, 'Second page of the invoice'); c.showPage()
def photo(w=1800, h=1200): # a picture with detail, so its size means something
    im = Image.effect_noise((w, h), 60).convert('RGB'); im.paste((200, 40, 40), (200, 200, 900, 800)); return im
def upright(c): # drawn the way Chrome prints: a scale and a flip left on for the whole page
    c.transform(.75, 0, 0, -.75, 0, 842); c.setFont('Helvetica', 20); c.drawString(80, 100, 'x'); c.showPage()

def text(data, page=0, pw=None):
    d = pypdfium2.PdfDocument(data, password=pw); t = d[page].get_textpage().get_text_range(); d.close(); return t
def look(data, page=0, scale=1): return pypdfium2.PdfDocument(data)[page].render(scale=scale).to_pil().convert('RGB')
def flat(s): return re.sub(r'\s+', ' ', s).strip()
def info(data, pw=''):
    with pikepdf.open(io.BytesIO(data), password=pw) as p: return {k: str(v) for k, v in p.docinfo.items()}
def body(data):
    with pikepdf.open(io.BytesIO(data)) as p: c = p.pages[0].Contents; return b' '.join(x.read_bytes() for x in (c if isinstance(c, pikepdf.Array) else [c]))
def dark(im): return im.convert('L').getextrema()[0]
def sound(data, pw=''):
    with pikepdf.open(io.BytesIO(data), password=pw) as p: return p.check_pdf_syntax()

async def main():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=OUT)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME); errors = []
        async def person(ar=False, w=1300, h=900):
            c = await b.new_context(viewport={'width': w, 'height': h}, accept_downloads=True); await c.add_init_script("try{for(let v=1;v<9;v++)localStorage.setItem('ed-wn-pdfdraft-'+v,'1')}catch(e){}")
            await c.route('**/api/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"user":{"name":"Test"},"files":[]}'))
            g = await c.new_page(); g.on('pageerror', lambda e: errors.append(str(e))); g.on('console', lambda m: errors.append(m.text) if m.type == 'error' and 'ERR_NAME' not in m.text and 'ERR_TUNNEL' not in m.text else None)
            await g.goto(f'http://localhost:{PORT}/{"ar/" if ar else ""}account/pdfdraft/index.html'); await g.wait_for_function('() => window.EDPdfTest && document.querySelector("[data-pdf-tool=ocr]")'); await g.evaluate("() => document.querySelectorAll('.wn,[data-opening]').forEach(e => e.remove())"); return g
        async def tool(g, key, *files, password=None):
            await g.evaluate('k => window.EDPdfOpenWith(k)', key); await g.wait_for_selector('[data-pdf-file]', state='attached')
            for i, f in enumerate(files): await g.set_input_files('[data-pdf-file]', {'name': f[0], 'mimeType': f[2] if len(f) > 2 else 'application/pdf', 'buffer': f[1]}); await g.wait_for_timeout(500) if password else await g.wait_for_function('n => document.querySelectorAll(".edh-pdffile").length >= n', arg=i + 1 if key in ('merge', 'compare', 'images-to-pdf') else 1)
        async def go(g, wait=60000):
            await g.click('[data-pdf-run]'); await g.wait_for_function("() => document.querySelector('[data-result-dl]') || document.querySelector('[data-pdf-status]').classList.contains('bad')", timeout=wait)
            if not await g.locator('[data-result-dl]').count(): return None, await g.inner_text('[data-pdf-status]')
            async with g.expect_download() as d: await g.click('[data-result-dl]')
            d = await d.value; return open(await d.path(), 'rb').read(), d.suggested_filename
        async def shot(g, name):
            if SHOTS: await g.screenshot(path=f'{SHOTS}/{name}.png')
        want = lambda p: not PARTS or p in PARTS
        inv = pdf(invoice); g = await person(); made = {}

        if want('write'): # words written on pages, in both languages, on pages of every kind
            for name, size, draw in (('plain', (595, 842), invoice), ('flip', (595, 842), upright)):
                await tool(g, 'stamp', (name + '.pdf', pdf(draw, size))); await g.fill('[data-opt-text]', 'معتمد من الإدارة 2026'); data, n = await go(g); ok('معتمد من الإدارة 2026' in flat(text(data)) and sound(data) == [], f'{name}: Arabic text is written as text', text(data))
                im = look(data); band = im.crop((300, 760, 595, 830)); ok(dark(band) < 90, f'{name}: and seen at the foot of the page, on the right')
            turned = pikepdf.open(io.BytesIO(inv)); turned.pages[0].Rotate = 90; q = io.BytesIO(); turned.save(q); await tool(g, 'page-numbers', ('turned.pdf', q.getvalue())); data, n = await go(g); im = look(data); ok(im.size == (842, 595) and dark(im.crop((400, 550, 440, 575))) < 120, 'a page number stands upright on a turned page')
            await tool(g, 'watermark', ('a.pdf', inv)); await g.fill('[data-opt-text]', 'سري للغاية'); data, n = await go(g); ok('سري للغاية' in flat(text(data)), 'an Arabic watermark', text(data)); made['mark'] = data
            await tool(g, 'text-to-pdf'); await g.fill('[data-opt-title]', 'تقرير الشهر'); await g.fill('textarea[data-opt-text]', 'المبيعات زادت 12% عن الشهر اللي فات، والعميل Vodafone جدّد العقد.\nSales grew by 12% this month.\n\n' + 'سطر طويل يتكرر عشان الصفحة تتملي ويبدأ سطر جديد. ' * 90); data, n = await go(g); t = flat(text(data)); d = pypdfium2.PdfDocument(data)
            ok(('المبيعات زادت 12%' in t or 'المبيعات زادت %12' in t) and 'جدد العقد' in t and 'Sales grew by 12% this month.' in t and 'Vodafone' in t, 'Arabic and English paragraphs', t[:200]); ok(len(d) >= 2 and info(data).get('/Title') == 'تقرير الشهر', 'long text goes on to more pages, and the title is kept', len(d)); made['arabic'] = data

        if want('lock'):
            await tool(g, 'protect', ('a.pdf', inv)); await g.fill('[data-opt-pw]', 'كلمة 77'); await g.fill('[data-opt-pw2]', 'كلمة'); data, why = await go(g); ok(data is None and 'same' in why, 'two different passwords are refused', why)
            await g.fill('[data-opt-pw2]', 'كلمة 77'); await g.uncheck('[data-opt-copy]'); await g.uncheck('[data-opt-edit]'); data, why = await go(g); ok(data is None and 'own password' in why, 'limits need a password of their own', why); await g.fill('[data-opt-owner]', 'boss-77'); await shot(g, 'lock'); data, n = await go(g)
            try: pikepdf.open(io.BytesIO(data)); ok(False, 'the file is locked')
            except pikepdf.PasswordError: ok(True, 'the file is locked')
            with pikepdf.open(io.BytesIO(data), password='كلمة 77') as p: ok(p.encryption.R == 6 and p.encryption.bits == 256 and not p.allow.extract and not p.allow.modify_other and p.allow.print_highres and str(p.docinfo['/Title']) == 'Invoice', 'with AES-256 and the limits that were chosen', p.allow)
            ok('Invoice number 1042' in text(data, pw='boss-77'), "the owner's password opens it too")
            await tool(g, 'extract-text', ('l.pdf', data), password=True); await g.fill('[data-pw]', 'no'); await g.click('[data-pwdlg] [value=ok]'); await g.wait_for_timeout(500); ok('does not open' in await g.inner_text('[data-pw-why]'), 'a wrong password is said to be wrong'); await g.fill('[data-pw]', 'كلمة 77'); await g.click('[data-pwdlg] [value=ok]'); await g.wait_for_timeout(500); ok('owner' in await g.inner_text('[data-pw-why]'), "copying asks for the owner's password"); await g.fill('[data-pw]', 'boss-77'); await g.click('[data-pwdlg] [value=ok]'); await g.wait_for_selector('.edh-pdffile'); t, n = await go(g); ok('Mona Adel' in t.decode(), 'and then the words come out')
            await tool(g, 'unlock', ('l.pdf', data), password=True); await g.fill('[data-pw]', 'boss-77'); await g.click('[data-pwdlg] [value=ok]'); await g.wait_for_selector('.edh-pdffile'); data, n = await go(g); ok('Invoice number 1042' in text(data) and not pikepdf.open(io.BytesIO(data)).is_encrypted, 'the password comes off')
            for kind, enc in (('RC4 40', dict(R=2, aes=False, metadata=False)), ('RC4 128', dict(R=3, aes=False, metadata=False)), ('AES 128', dict(R=4)), ('AES 256', dict(R=6))):
                q = io.BytesIO(); pikepdf.open(io.BytesIO(inv)).save(q, encryption=pikepdf.Encryption(user='u1', owner='o1', **enc), object_stream_mode=pikepdf.ObjectStreamMode.generate if kind == 'AES 256' else pikepdf.ObjectStreamMode.disable); await tool(g, 'unlock', ('k.pdf', q.getvalue()), password=True); await g.fill('[data-pw]', 'o1' if kind == 'RC4 40' else 'u1'); await g.click('[data-pwdlg] [value=ok]'); await g.wait_for_selector('.edh-pdffile'); data, n = await go(g); ok(data and 'Mona Adel' in text(data), kind + ' made by another program is opened', n)

        if want('edit'):
            await tool(g, 'edit-text', ('a.pdf', inv)); await g.wait_for_selector('.pm-line'); line = g.locator('.pm-line', has_text='Client:').first; await line.click(); await g.keyboard.press('Control+a'); await g.keyboard.type('Client: Sara Adel, phone 0100 555 9999'); await g.locator('.pm-line', has_text='Ink').first.click(); await g.keyboard.press('Control+a'); await g.keyboard.type('حبر أسود'); await g.locator('.pm-line', has_text='Invoice number').click(); await g.click('[data-ed-gone]'); await g.evaluate("() => { const c = document.querySelector('[data-ed-color]'); }"); await shot(g, 'edit'); data, n = await go(g); t = flat(text(data))
            ok('Client: Sara Adel, phone 0100 555 9999' in t and 'Mona' not in t and '1234' not in t, 'a line is changed and the old words are gone', t); ok('حبر أسود' in t and 'Invoice number' not in t and '269.50' in t, 'Arabic goes in, a line comes out, and the rest stays', t); ok(b'Mona' not in body(data), 'they are not hidden in the file either')
            with pikepdf.open(io.BytesIO(data)) as p: ok(len(p.pages) == 2 and 'Second page' in text(data, 1), 'the other page is as it was')
            im0, im1 = look(inv), look(data); ok(im0.crop((390, 180, 480, 260)).tobytes() == im1.crop((390, 180, 480, 260)).tobytes(), 'nothing next to it moved')

        if want('redact'):
            await tool(g, 'redact', ('a.pdf', inv)); await g.wait_for_selector('.pm-stage .pm-c'); await g.fill('[data-red-word]', 'mona adel'); await g.click('[data-red-find]'); await g.wait_for_selector('.pm-black'); r = await g.locator('.pm-page').first.bounding_box(); k = r['width'] / 595; await g.mouse.move(r['x'] + 398 * k, r['y'] + 170 * k); await g.mouse.down(); await g.mouse.move(r['x'] + 470 * k, r['y'] + 200 * k, steps=4); await g.mouse.up(); ok(await g.locator('.pm-black').count() == 2, 'one found by its words and one drawn'); await shot(g, 'redact'); data, n = await go(g)
            t = text(data); im = look(data); ok(flat(t) == '' and 'Second page' in text(data, 1), 'the page has nothing left to copy, and the next page is untouched', t); ok(im.getpixel((420, 185)) == (0, 0, 0) and im.getpixel((125, 113)) == (0, 0, 0) and im.size == (595, 842), 'and it is black where it was marked', im.getpixel((125, 113))); ok('/Title' not in info(data), 'the file information is gone too')

        if want('compare'):
            two = pdf(functools.partial(invoice, total='1,310.00')); await tool(g, 'compare', ('old.pdf', inv), ('new.pdf', two)); data, n = await go(g); await g.wait_for_selector('.pm-hi.b'); ok(await g.locator('.pm-list li').count() == 1 and '350.00' in await g.inner_text('.pm-list del') and '1,310.00' in await g.inner_text('.pm-list ins'), 'the one change is found', await g.inner_text('.pm-list')); r = await g.locator('[data-side=b] .pm-hi').first.bounding_box(); p = await g.locator('[data-side=b] .pm-page').first.bounding_box(); ok(abs((r['x'] - p['x']) / p['width'] * 595 - 400) < 4, 'and marked where it stands'); await shot(g, 'compare'); im = look(data); ok(im.getpixel((399 + 20, 842 - 590 - 2))[1] > 120, 'the saved copy is marked')
            await tool(g, 'compare', ('old.pdf', inv), ('new.pdf', inv)); data, n = await go(g); ok('same' in await g.inner_text('[data-pdf-status]'), 'two equal files are said to be equal')
            ok(await g.evaluate("""() => { const f = window.EDPdfTest.diff; let s = 7; const r = n => (s = s * 16807 % 2147483647) % n; for (let t = 0; t < 400; t++) { const a = Array.from({ length: r(14) }, () => 'abc'[r(3)]), b = Array.from({ length: r(14) }, () => 'abc'[r(3)]), [ka, kb] = f(a, b), x = a.filter((_, i) => ka[i]).join(''), y = b.filter((_, i) => kb[i]).join(''); const m = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0)); for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) m[i][j] = a[i - 1] === b[j - 1] ? m[i - 1][j - 1] + 1 : Math.max(m[i - 1][j], m[i][j - 1]); if (x !== y || x.length !== m[a.length][b.length]) return [a.join(''), b.join(''), x, y]; } return true; }""") is True, 'the comparison is the shortest one, 400 random pairs')

        if want('office'):
            def rich(c):
                invoice(c); c.drawImage(ImageReader(photo(600, 400)), 60, 500, 200, 133); c.setFont('Times-Roman', 12)
                for i, l in enumerate(['This paragraph runs over three lines so that the converter has to', 'join them into one paragraph again, the way it was written, and not', 'leave a break at the end of every line.']): c.drawString(60, 440 - i * 15, l)
                c.showPage()
            rf = pdf(rich); await tool(g, 'pdf-to-word', ('r.pdf', rf)); data, n = await go(g); d = docx.Document(io.BytesIO(data)); paras = [x.text for x in d.paragraphs]; ok('Invoice number 1042' in paras and d.paragraphs[0].runs[0].bold and d.paragraphs[0].runs[0].font.size.pt == 18, 'Word: a heading with its size and weight', paras[:3]); ok(any(x.startswith('This paragraph') and x.endswith('every line.') for x in paras), 'Word: lines joined into a paragraph', paras); ok(len(d.tables) == 1 and [c.text for c in d.tables[0].rows[1].cells] == ['Paper', '2', '1,040.50'], 'Word: a table', [[c.text for c in r.cells] for t in d.tables for r in t.rows]); ok(len(d.inline_shapes) == 1 and n == 'r.docx', 'Word: a picture', n)
            await tool(g, 'pdf-to-excel', ('r.pdf', rf)); data, n = await go(g); ws = openpyxl.load_workbook(io.BytesIO(data)).worksheets[0]; rows = [[c.value for c in r] for r in ws.iter_rows()]; ok(['Paper', 2, 1040.5] in rows and ['Item', 'Qty', 'Price'] in rows, 'Excel: numbers are numbers', rows)
            if 'arabic' in made or not PARTS:
                await tool(g, 'pdf-to-word', ('ar.pdf', made['arabic'])); data, n = await go(g); xml = zipfile.ZipFile(io.BytesIO(data)).read('word/document.xml').decode(); d = docx.Document(io.BytesIO(data)); t = ' '.join(x.text for x in d.paragraphs); ok('المبيعات زادت 12% عن الشهر اللي فات، والعميل Vodafone جدد العقد.' in t and '<w:bidi/>' in xml and '<w:rtl/>' in xml, 'Word: Arabic reads right and runs right to left', t[:240])
                await tool(g, 'extract-text', ('ar.pdf', made['arabic'])); data, n = await go(g); ok('المبيعات زادت 12% عن الشهر اللي فات، والعميل Vodafone جدد العقد.' in flat(data.decode()), 'the text tool gives Arabic in reading order', data.decode()[:200])

        if want('small'):
            big = pdf(lambda c: (c.drawImage(ImageReader(photo()), 60, 400, 300, 200), c.drawString(60, 700, 'With a photo'), c.showPage())); await tool(g, 'compress', ('big.pdf', big)); data, n = await go(g); ok(len(data) < len(big) * .35 and sound(data) == [] and 'With a photo' in text(data), 'a file with a photo gets much smaller', (len(big), len(data))); a, b2 = look(big).getpixel((180, 330)), look(data).getpixel((180, 330)); ok(all(abs(x - y) < 40 for x, y in zip(a, b2)), 'and looks the same', (a, b2))
            await tool(g, 'extract-images', ('big.pdf', big)); data, n = await go(g); z = zipfile.ZipFile(io.BytesIO(data)); im = Image.open(io.BytesIO(z.read(z.namelist()[0]))); ok(im.size == (1800, 1200) and abs(im.convert('RGB').getpixel((500, 500))[0] - 200) < 6, 'a picture comes out as it went in', (im.size, z.namelist()))
            for key, fill in (('merge', None), ('rotate', None), ('crop', None), ('metadata', None)):
                await tool(g, key, ('a.pdf', inv), *([('b.pdf', big)] if key == 'merge' else [])); 
                if key == 'metadata': await g.fill('[data-opt-title]', 'عنوان جديد')
                data, n = await go(g); ok(data and sound(data) == [], key + ' still makes a sound file', n)
            ok(info(data).get('/Title') == 'عنوان جديد', 'an Arabic title is kept')

        if want('ocr'):
            src = made.get('arabic') or None
            if not src: await tool(g, 'text-to-pdf'); await g.fill('textarea[data-opt-text]', 'المبيعات زادت عن الشهر اللي فات والعميل جدد العقد\nSales grew by twelve percent this month'); src, n = await go(g)
            im = pypdfium2.PdfDocument(src)[0].render(scale=2.5).to_pil().convert('RGB'); scan = pdf(lambda c: (c.drawImage(ImageReader(im), 0, 0, 595, 842), c.showPage())); ok(flat(text(scan)) == '', 'the test page is a picture')
            await tool(g, 'pdf-to-word', ('scan.pdf', scan)); data, why = await go(g); ok(data and len(docx.Document(io.BytesIO(data)).inline_shapes) == 1 or 'scan' in str(why).lower(), 'a scan is not passed off as text', why)
            await tool(g, 'ocr', ('scan.pdf', scan)); data, n = await go(g, 180000); t = flat(text(data)); ok('Sales grew by' in t and 'this month' in t, 'OCR: English words are found', t[:300]); ok('المبيعات زادت' in t and 'العقد' in t, 'OCR: and Arabic, in reading order', t[:300]); ok(look(scan, scale=.5).tobytes() == look(data, scale=.5).tobytes(), 'OCR: and the page looks exactly the same'); await shot(g, 'ocr')

        # it stays in its place on a phone and in Arabic
        for w, ar in ((390, True), (1300, True)):
            p = await person(ar, w, 844); await tool(p, 'edit-text', ('a.pdf', inv)); await p.wait_for_selector('.pm-line'); ok(await p.evaluate('() => document.documentElement.scrollWidth <= innerWidth + 1'), f'nothing leaves the screen at {w}'); await shot(p, f'edit-ar-{w}'); await tool(p, 'protect', ('a.pdf', inv)); await p.uncheck('[data-opt-copy]'); await shot(p, f'lock-ar-{w}'); await p.context.close()
        ok(not errors, 'no errors on the page', errors[:4]); await b.close()
    print(f'{passed} passed, {len(fails)} failed'); srv.shutdown()
asyncio.run(main()); sys.exit(bool(fails))
