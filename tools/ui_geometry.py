"""Measures the built site the way a careful designer would look at it.

Opens every page at phone, tablet, laptop and wide sizes and reports:
  overlap   two controls or capsules cover each other
  touch     two of them sit closer than 8px
  edge      text sits too close to the end of its own capsule
  clip      text is cut without an ellipsis
  text      words run over other words or over a control
  uneven    controls in one row differ in height by a few pixels
  corner    a rounded box inside another has a corner that does not follow it
  off       a control reaches past the edge of the screen
  sideways  the page scrolls sideways

Usage: python3 src3/build.py && (cd out && python3 -m http.server 8765 &)
       python3 tools/ui_geometry.py [page ...]      exit code 1 when anything is found
"""
import asyncio, collections, os, sys
from playwright.async_api import async_playwright

BASE = os.environ.get('SITE', 'http://localhost:8765/')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
PAGES = ['', 'apps/', 'plans/', 'suite/', 'learn/', 'about/', 'contact/', 'help/', 'blog/', 'community/', 'exchange/',
         'create/', 'quickdraft/', 'quickdraft/editor/', 'fotodraft/', 'fonts/', 'fonts/#browse', 'fonts/#family-cairo', 'fonts/#packs', 'fonts/#designers', 'fonts/#projects',
         'account/', 'account/profile/', 'account/security/', 'account/privacy/', 'account/plan/', 'account/preferences/',
         'account/downloads/', 'account/home/', 'account/apps/', 'account/files/', 'account/benefits/',
         'account/pdfdraft/', 'account/ai/', 'account/signin/', 'account/signup/']
# pages where every menu, panel and dialog is also opened and measured
OPEN = ['', 'fonts/', 'fonts/#browse', 'fonts/#family-cairo', 'fonts/#projects', 'quickdraft/', 'quickdraft/editor/', 'fotodraft/', 'create/', 'account/', 'account/profile/', 'account/privacy/', 'account/downloads/', 'account/home/', 'account/files/', 'account/pdfdraft/', 'account/ai/']
OPEN_SIZES = {('en', 390), ('ar', 390), ('ar', 768), ('ar', 1280), ('en', 1440)}
SIZES = [('en', 320), ('en', 390), ('ar', 390), ('en', 600), ('ar', 768), ('en', 920), ('en', 1024), ('en', 1040), ('ar', 1280), ('en', 1440), ('en', 1920)]
JS = r"""(MIN)=>{
 const out=[],name=e=>{const c=typeof e.className=='string'?e.className.trim().split(/\s+/).slice(0,2).join('.'):'';return e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(c?'.'+c:'')};
 const root=[...document.querySelectorAll('dialog[open]')].pop()||document.body;
 const layer=e=>{for(let n=e;n&&n!==document.body;n=n.parentElement){const p=getComputedStyle(n).position;if(p=='fixed'||p=='sticky'||p=='absolute')return n}return document.body};
 const clipR=(e,r)=>{let b={left:r.left,right:r.right,top:r.top,bottom:r.bottom};for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){const s=getComputedStyle(n);if(s.overflowX!='visible'||s.overflowY!='visible'){const q=n.getBoundingClientRect();b={left:Math.max(b.left,q.left),right:Math.min(b.right,q.right),top:Math.max(b.top,q.top),bottom:Math.min(b.bottom,q.bottom)}}}return b};
 const seen=e=>e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const box=[],txt=[];
 for(const e of root.querySelectorAll('*')){
  if(e.closest('svg,option,[data-geo-skip],.edh-splash,.sk,.qe-board,canvas')||!seen(e))continue;
  const s=getComputedStyle(e),r=e.getBoundingClientRect(); if(r.width<14||r.height<14)continue;
  const rad=parseFloat(s.borderTopLeftRadius)||0,painted=s.backgroundColor!='rgba(0, 0, 0, 0)'||s.backgroundImage!='none'||s.boxShadow!='none'||parseFloat(s.borderTopWidth)>0;
  const ctl=e.matches('button,input:not([type=hidden]),select,textarea,[role=button],[role=switch]');
  const v=clipR(e,r); if(v.right-v.left<6||v.bottom-v.top<6)continue;
  if(ctl&&(v.right>innerWidth+1.5||v.left<-1.5)&&v.left<innerWidth&&v.right>0)out.push(['off',name(e),v.left.toFixed(0)+'..'+v.right.toFixed(0)]);
  if((painted&&rad>=4)||ctl)box.push({e,r:v,full:r,rad,l:layer(e),painted,ctl,s});
  const own=[...e.childNodes].some(n=>n.nodeType==3&&n.data.trim());
  if(own&&!e.closest('.poster,.spec')){const g=document.createRange();for(const n of e.childNodes)if(n.nodeType==3&&n.data.trim()){g.selectNodeContents(n);for(const q of g.getClientRects()){const cut=s.overflowX!='visible';if(cut&&s.textOverflow!='ellipsis'&&s.webkitLineClamp=='none'&&(q.left<r.left-1||q.right>r.right+1))out.push(['clip',name(e),e.textContent.trim().slice(0,30)]);
   const c=clipR(e,cut?{left:Math.max(q.left,r.left),right:Math.min(q.right,r.right),top:Math.max(q.top,r.top),bottom:Math.min(q.bottom,r.bottom)}:q),part=!cut&&(c.left>q.left+1||c.right<q.right-1||c.top>q.top+1||c.bottom<q.bottom-1);if(c.right-c.left>3&&c.bottom-c.top>6){const h=parseFloat(s.fontSize)*.7,m=(c.top+c.bottom)/2;txt.push({e,part,l:layer(e),r:{left:c.left,right:c.right,top:Math.max(c.top,m-h/2),bottom:Math.min(c.bottom,m+h/2)}})}}}}
  if(own&&painted&&rad>=r.height/2-1&&rad>6&&r.width>r.height*1.25){const g=document.createRange();let L=1e9,R=-1e9;for(const n of e.childNodes)if(n.nodeType==3&&n.data.trim()){g.selectNodeContents(n);const q=g.getBoundingClientRect();L=Math.min(L,q.left);R=Math.max(R,q.right)}
   const m=Math.min(L-r.left,r.right-R);if(m<Math.min(6,r.height/4))out.push(['edge',name(e),m.toFixed(1)])}
 }
 for(let i=0;i<box.length;i++)for(let j=i+1;j<box.length;j++){const a=box[i],b=box[j];
  if(a.e.contains(b.e)){ // inner corner
   if(a.painted&&b.painted&&a.rad>=8&&b.rad>=2&&a.rad<a.full.height/2-1){const d=[b.full.left-a.full.left,b.full.top-a.full.top];if(d[0]>=1&&d[1]>=1&&Math.abs(d[0]-d[1])<2&&d[0]<=10&&b.full.height>30){const want=Math.max(2,a.rad-d[0]),got=Math.min(b.rad,b.full.height/2);if(got<b.full.height/2-1&&Math.abs(got-want)>4)out.push(['corner',name(a.e)+' > '+name(b.e),`outer ${a.rad} inset ${d[0].toFixed(0)} inner ${got}, want ${want.toFixed(0)}`])}}
   continue}
  if(a.l!==b.l)continue; // a floating layer may cover the page
  const tr=a.e.parentElement;if(tr===b.e.parentElement&&box.some(q=>q.e===tr&&q.painted&&q.full.height<=Math.max(a.full.height,b.full.height)+14))continue; // one tray, one control
  if(a.e.closest('[data-geo-joined]')&&a.e.closest('[data-geo-joined]')===b.e.closest('[data-geo-joined]'))continue;
  const A=a.r,B=b.r,gx=Math.max(A.left,B.left)-Math.min(A.right,B.right),gy=Math.max(A.top,B.top)-Math.min(A.bottom,B.bottom);
  if(gx<-1.5&&gy<-1.5)out.push(['overlap',name(a.e)+' x '+name(b.e),`${(-gx).toFixed(0)}x${(-gy).toFixed(0)}`]);
  else if(a.painted&&b.painted&&((gy<-6&&gx<MIN-.6)||(gx<-6&&gy<MIN-.6)))out.push(['touch',name(a.e)+' x '+name(b.e),Math.max(gx,gy).toFixed(1)])}
 for(const t of txt){let c=t.part?null:t.e;while(c&&c!==document.body){const h=box.find(b=>b.e===c&&b.painted);if(h){if(!/auto|scroll/.test(h.s.overflowY)&&h.full.width>60&&h.full.height>=36){const m=Math.min(t.r.left-h.full.left,h.full.right-t.r.right,...(h.full.height>60?[t.r.top-h.full.top,h.full.bottom-t.r.bottom]:[]));if(m<8)out.push(['edge',name(h.e)+' > '+name(t.e),m.toFixed(1)])}break}c=c.parentElement}
  for(const b of box){if(b.l!==t.l||b.e.contains(t.e)||t.e.contains(b.e)||!b.painted)continue;const x=Math.min(b.r.right,t.r.right)-Math.max(b.r.left,t.r.left),y=Math.min(b.r.bottom,t.r.bottom)-Math.max(b.r.top,t.r.top);if(x>1&&y>1)out.push(['text',name(t.e)+' under/over '+name(b.e),t.e.textContent.trim().slice(0,24)])}}
 for(let i=0;i<txt.length;i++)for(let j=i+1;j<txt.length;j++){const a=txt[i],b=txt[j];if(a.e===b.e||a.l!==b.l)continue;const x=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),y=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(x>1&&y>1)out.push(['text',name(a.e)+' x '+name(b.e),a.e.textContent.trim().slice(0,20)+' | '+b.e.textContent.trim().slice(0,20)])}
 for(const p of new Set(box.filter(b=>b.ctl||b.e.matches('a')).map(b=>b.e.parentElement))){const k=box.filter(b=>b.e.parentElement===p&&b.painted&&(b.ctl||b.e.matches('a,label,div'))&&b.full.height<70);for(let i=1;i<k.length;i++){const a=k[i-1].full,b=k[i].full,d=Math.abs(a.height-b.height);if(Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>10&&d>1&&d<=8)out.push(['uneven',name(k[i-1].e)+' x '+name(k[i].e),a.height.toFixed(0)+' / '+b.height.toFixed(0)])}}
 const sw=document.documentElement.scrollWidth-innerWidth; if(sw>2)out.push(['sideways','page',sw]);
 return out}"""

async def main(pages):
    found, opened = collections.OrderedDict(), [0]
    async with async_playwright() as pw:
        b = await pw.chromium.launch(executable_path=CHROME)
        async def size(lang, w):
            c = await b.new_context(viewport={'width': w, 'height': 900 if w > 800 else 800}, reduced_motion='reduce')
            api = lambda r: r.fulfill(json={'user': {'name': 'Ahmed Mahdy', 'email': 'ahmed@example.com', 'plan': 'Free'}, 'files': [], 'models': []})
            await c.route('**/api/**', api)
            for p in pages:
                g = await c.new_page()
                path, _, frag = p.partition('#')
                await g.goto(BASE + ('ar/' if lang == 'ar' else '') + path + 'index.html' + ('#' + frag if frag else ''))
                await g.wait_for_timeout(900)
                await g.evaluate("document.querySelectorAll('.wn').forEach(e=>e.remove())")
                def keep(rows, note=''):
                    for kind, who, how in rows:
                        if note and (kind, who) in base: continue
                        found.setdefault((kind, who), []).append(((p or 'home') + note, lang, w, how))
                base = set()
                rows = await g.evaluate(JS, 8); keep(rows); base = {(r[0], r[1]) for r in rows}
                if p in OPEN and (lang, w) in OPEN_SIZES:
                    n = await g.evaluate("(()=>{let i=0;document.querySelectorAll('[aria-expanded=false],[data-geo-open]').forEach(e=>{if(e.checkVisibility({checkVisibilityCSS:true,checkOpacity:true}))e.dataset.geo=i++});return i})()")
                    for i in range(n):
                        who = await g.evaluate("i=>{const e=document.querySelector(`[data-geo=\"${i}\"]`);if(!e||!e.checkVisibility())return '';e.click();return e.getAttribute('aria-label')||e.textContent.trim().slice(0,20)}", i)
                        if not who: continue
                        await g.wait_for_timeout(320); opened[0] += 1
                        keep(await g.evaluate(JS, 8), f' [{who}]')
                        await g.keyboard.press('Escape'); await g.mouse.click(2, 500); await g.wait_for_timeout(60)
                        await g.evaluate("i=>{const e=document.querySelector(`[data-geo=\"${i}\"]`);if(e&&e.getAttribute('aria-expanded')=='true')e.click();document.querySelectorAll('dialog[open]').forEach(d=>d.close())}", i)
                    for i in range(await g.evaluate("document.querySelectorAll('dialog').length")):
                        who = await g.evaluate("i=>{const d=document.querySelectorAll('dialog')[i];if(!d||d.open)return '';d.showModal();return 'dialog '+(d.id||d.className)}", i)
                        if not who: continue
                        await g.wait_for_timeout(320); opened[0] += 1
                        keep(await g.evaluate(JS, 8), f' [{who}]')
                        await g.evaluate("document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
                await g.close()
            await c.close()
        await asyncio.gather(*(size(*s) for s in SIZES))
        await b.close()
    for (kind, who), at in sorted(found.items()):
        print(f"{kind:8} {who}  [{len(at)}]  " + '; '.join(f"{p} {l}{w}: {h}" for p, l, w, h in at[:3]))
    print(f"{len(found)} different problems on {len(pages) * len(SIZES)} page views and {opened[0]} opened menus and dialogs")
    return 1 if found else 0

if __name__ == '__main__':
    sys.exit(asyncio.run(main(sys.argv[1:] or PAGES)))
