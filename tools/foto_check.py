#!/usr/bin/env python3
"""Drives the FotoDraft web editor with a real mouse and keyboard and checks the pixels, the history and the files.

    python3 src3/build.py && (cd out && python3 -m http.server 8765 &) && python3 tools/foto_check.py
"""
import os
import sys
from playwright.sync_api import sync_playwright
F=[]
def ok(n,c,x=''):
    print(('ok   ' if c else 'FAIL ')+n,x); F.append(n) if not c else 0
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'),args=['--no-sandbox']); c=b.new_context(viewport={'width':1440,'height':900}); pg=c.new_page(); errs=[]
    pg.on('pageerror',lambda e: errs.append(str(e)[:400])); pg.on('dialog',lambda d:d.accept())
    pg.route('**/api/**',lambda r: r.fulfill(status=200,content_type='application/json',body='{"user":{"name":"A"},"files":[]}'))
    pg.goto(os.environ.get('SITE', 'http://localhost:8765/') + 'fotodraft/index.html'); pg.wait_for_timeout(1300)
    ev=pg.evaluate; key=pg.keyboard.press; M=pg.mouse
    pg.fill('[data-nw]','800'); pg.fill('[data-nh]','600'); pg.click('[data-new] button.pri'); pg.wait_for_timeout(400)
    S=lambda x,y: ev(f"(()=>{{const r=document.querySelector('[data-stage]').getBoundingClientRect();return [r.left+{x}*FD.V.z+FD.V.x,r.top+{y}*FD.V.z+FD.V.y]}})()")
    def drag(a,b_,n=8,mods=None):
        A,B=S(*a),S(*b_); M.move(*A); 
        if mods: pg.keyboard.down(mods)
        M.down(); M.move(*B,steps=n); M.up()
        if mods: pg.keyboard.up(mods)
        pg.wait_for_timeout(120)
    px=lambda x,y: ev(f"(()=>{{FD.paint();return [...FD.flat().getContext('2d').getImageData({x},{y},1,1).data]}})()")
    n=lambda: ev('FD.count()'); H=lambda: ev('FD.history.list.map(h=>h.label)')
    ok('new', n()==1 and px(5,5)==[255]*4)
    ev("FD.setColor('#ff0000')"); key('b'); drag((100,100),(300,100)); ok('brush paints', px(200,100)[:3]==[255,0,0], px(200,100)); ok('brush outside', px(200,300)[:3]==[255]*3)
    key('Control+z'); pg.wait_for_timeout(100); ok('undo', px(200,100)[:3]==[255]*3); key('Control+Shift+z'); pg.wait_for_timeout(100); ok('redo', px(200,100)[:3]==[255,0,0])
    key('5'); drag((100,200),(300,200)); q=px(200,200); ok('brush opacity 50 whole stroke', abs(q[1]-128)<4, q); key('0')
    key('m'); drag((400,100),(500,200)); ok('marquee', ev('FD.sel&&FD.sel.box')==[400,100,500,200], ev('FD.sel&&FD.sel.box'))
    drag((480,180),(600,300),mods='Shift'); ok('marquee add', ev('FD.sel&&FD.sel.box')==[400,100,600,300], ev('FD.sel&&FD.sel.box'))
    key('Alt+Backspace'); pg.wait_for_timeout(100); ok('fill in selection', px(450,150)[:3]==[255,0,0] and px(590,110)[:3]==[255]*3)
    key('Control+j'); pg.wait_for_timeout(150); ok('layer via copy', n()==2 and ev('!FD.sel')); 
    key('v'); drag((450,150),(450,350)); ok('move', px(450,350)[:3]==[255,0,0], ev('FD.inked(FD.active)'))
    bx=ev('FD.inked(FD.active)'); drag((bx[2],bx[3]),(bx[2]-100,bx[3]-100)); ok('handle starts transform', ev('!!FD.xf()')); key('Enter'); pg.wait_for_timeout(150); b2=ev('FD.inked(FD.active)'); ok('transform applied', abs((b2[2]-b2[0])-100)<=2, [bx,b2]); ok('history names', 'Free Transform' in H(), H()[-3:])
    key('Control+Shift+n'); key('l'); A=[S(100,400),S(200,400),S(200,500),S(100,500),S(102,402)]; M.move(*A[0]); M.down(); [M.move(*a,steps=5) for a in A[1:]]; M.up(); pg.wait_for_timeout(100); ok('lasso', ev('FD.sel&&FD.sel.box[2]')>195)
    key('g'); drag((100,400),(200,400)); g=px(150,450); ok('gradient', 100<g[1]<160, g); key('Control+d'); pg.wait_for_timeout(80)
    key('u'); drag((600,400),(700,500)); pg.wait_for_timeout(150); ok('shape', ev("FD.active.kind")=='shape' and ev('FD.tool')=='move')
    key('t'); M.click(*S(100,560)); pg.wait_for_timeout(200); pg.keyboard.type('Hello نيل'); key('Escape'); pg.wait_for_timeout(300); ok('text', ev('FD.active.text&&FD.active.text.value')=='Hello نيل', ev('FD.active.name'))
    key('Control+Alt+Shift+b') ; pg.wait_for_timeout(200); ok('adjustment', ev('FD.active.kind')=='adjust'); w=px(200,100); ok('bw is grey', w[0]==w[1]==w[2], w)
    key('Control+z'); pg.wait_for_timeout(100)
    key('Control+g'); pg.wait_for_timeout(100); ok('group', ev('FD.active.kind')=='group'); key('Control+Shift+g'); pg.wait_for_timeout(100); ok('ungroup', ev('FD.active.kind')=='text')
    ev("FD.active=FD.doc.root[0];FD.LAY.mask()"); pg.wait_for_timeout(150); ev("FD.setColor('#000000')"); key('b'); drag((100,100),(300,100)); ok('paint on mask hides', px(200,100)[3]==0, px(200,100)); 
    key('Control+z');key('Control+z'); pg.wait_for_timeout(100)
    for m in ['color burn','linear light','hard mix','hue','divide','soft light']:
        ev(f"FD.active=FD.doc.root[1];FD.active.blend='{m}';FD.commit('x')")
    ok('engine modes draw', px(10,10)[3]==255)
    key('c'); pg.wait_for_timeout(100); ok('crop starts', ev('!!FD.cropping()')); drag((800,600),(400,300)); key('Enter'); pg.wait_for_timeout(200); ok('crop', ev('[FD.doc.w,FD.doc.h]')==[400,300], ev('[FD.doc.w,FD.doc.h]'))
    key('Control+z'); pg.wait_for_timeout(150); ok('crop undo', ev('[FD.doc.w,FD.doc.h]')==[800,600])
    r=ev("""(async()=>{const j=JSON.parse(JSON.stringify(FD.save()));const a=FD.flat().toDataURL();await FD.load(j);const b=FD.flat().toDataURL();return a===b})()"""); pg.wait_for_timeout(200); ok('fdraft round trip', r)
    r=ev("""(async()=>{const {writePsd}=await import(FD.vendor+'ag-psd/psd.min.mjs');const [psd]=FD.toPsd();const a=FD.flat(),n=FD.count();const buf=writePsd(psd,{trimImageData:true});const was=FD.doc;const o=await FD.readPsd(buf,'x');FD.open(o.w,o.h,'x',o.nodes);const c=FD.flat();const p=a.getContext('2d').getImageData(0,0,a.width,a.height).data,q=c.getContext('2d').getImageData(0,0,a.width,a.height).data;let m=0;for(let i=0;i<p.length;i++)m=Math.max(m,Math.abs(p[i]-q[i]));return [m,n,FD.count()]})()"""); ok('psd round trip', r[0]<=2 and r[1]==r[2], r)
    ok('fonts are drawn as themselves', ev("(async()=>{const t={value:'نيل',font:'Thmanyah Serif Display',weight:700,size:80,color:'#000000',align:'right',m:[1,0,0,1,300,200]};await FD.fontReady(t);return document.fonts.check('700 80px \"Thmanyah Serif Display\"','نيل')})()"))
    # type: the numbers are the glyphs Photoshop itself wrote for this text with Stylistic Alternates on
    r=ev("""(async()=>{const t=o=>({value:'لورد دي. قاسم',font:'Thmanyah Serif Display',weight:700,size:100,color:'#000000',align:'right',m:[1,0,0,1,700,200],feat:[],...o});const a=t({feat:[{tag:'salt',v:1,s:0,e:-1}]});await FD.fontReady(a);
      const plain=FD.glyphRun(t()).join(),one=t({value:'دي في'});FD.setFeature(one,'salt',true,3,5);const two=FD.glyphRun(one).join(),all=FD.glyphRun(t({value:'دي في',feat:[{tag:'salt',v:1,s:0,e:-1}]})).join(),none=FD.glyphRun(t({value:'دي في'})).join();
      const moved=t({value:'دي في',feat:[{tag:'salt',v:1,s:3,e:5}]});FD.retype(moved,'يا دي في');
      const jt=k=>FD.layout(t({value:'بسم الله الرحمن الرحيم والحمد لله رب العالمين والصلاة والسلام على رسول الله',size:40,align:'justify',box:[420,300],kashida:k}));const j0=jt(''),j=jt('medium');
      const w=j.lines.filter(l=>!l.last).map(l=>Math.round(l.w*40)),n0=j0.lines.reduce((a,l)=>a+l.g.length,0),n1=j.lines.reduce((a,l)=>a+l.g.length,0),changed=j.lines.some((l,i)=>l.g.map(g=>g.g).join()!==j0.lines[i].g.map(g=>g.g).join());
      const d=FD.glyphRun(t({value:'2027',digits:'hindi'})).join()===FD.glyphRun(t({value:'٢٠٢٧'})).join();
      const god=x=>FD.layout(t({value:'الحمد لله والله أكبر دائمًا نعم',size:40,align:'justify',box:[430,300],kashida:x})).lines[0];const word=g=>g.g.map(q=>q.g);const g0=FD.glyphRun(t({value:'لله'})),gl=word(god('long')).join();
      return {god:gl.includes(g0.join()),glyphs:FD.glyphRun(a),plain,two,all,none,moved:moved.feat[0],w,changed,d}})()""")
    ok('same glyphs as Photoshop', r['glyphs']==[395,360,335,387,3,17,1268,230,3,230,232,404,393], r['glyphs'])
    ok('a feature on some letters only', len({r['two'],r['all'],r['none']})==3); ok('it follows its letters', [r['moved']['s'],r['moved']['e']]==[6,8], r['moved'])
    ok('justified lines are full', all(abs(x-420)<=1 for x in r['w']) and len(r['w'])>1, r['w']); ok('kashida stretches words', r['changed']); ok('digits', r['d']); ok('the name of God is not stretched', r['god'])
    r=ev("""(async()=>{const b=await (await fetch(FD.vendor+'type/fonts/thmanyahsans-Bold.ttf')).arrayBuffer();const f=await FD.addFont(b,false);return [f.family,f.weight,f.ps]})()"""); ok('font file read', r[1]==700, r)
    # filter
    ev("FD.active=FD.doc.root[0];FD.emit('tree')"); pg.click('text=Filter'); pg.click('.ft-mi:has-text("Gaussian")'); pg.wait_for_timeout(400); ok('filter window', pg.is_visible('[data-filter]')); pg.click('[data-f="1"]'); pg.wait_for_timeout(200); ok('filter kept', H()[-1]=='Gaussian Blur', H()[-1])
    key('Control+f'); pg.fill('[data-dlg=find] input','flat'); key('Enter'); pg.wait_for_timeout(300); ok('command search', n()==1, H()[-1])
    pg.click('[data-home]'); pg.wait_for_timeout(200); pg.click('[data-sample=felucca]'); pg.wait_for_timeout(1200); key('j'); drag((800,130),(812,136)); pg.wait_for_timeout(800); q=px(806,133); ok('heal', q[3]==255 , q)
    key('w'); drag((500,60),(560,80)); pg.wait_for_timeout(600); ok('quick select', ev('!!FD.sel'), ev('FD.sel&&FD.sel.box'))
    r=ev("(async()=>{FD.dirty=true;await FD.keepNow();const l=await FD.shelf.all('drafts');const a=FD.flat().toDataURL(),n=FD.count();await FD.recover(FD.doc.id);return [l.length>0,a===FD.flat().toDataURL(),n===FD.count()]})()"); ok('kept and brought back', r==[True,True,True], r)
    print('errors',errs); print('failed',F); b.close()
sys.exit(1 if F or errs else 0)
