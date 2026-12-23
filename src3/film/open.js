// The opening film of effectdraft.com, 15 seconds: a crocodile, a cat and a bird come together, piece by piece, into the E,
// and the rest of the name arrives drawn the same way. Uses the helpers of ai.html (build_open.py puts the two together).
const K='#101114',CR='#FFF6EC',N='#12265E',B='#1F49E0',A='#3FD6D8',R_='#F0432F',O='#FFAE1F',O2='#FF8A1F',MA='#5B1636',PK='#FF9FC4',CY='#12B4E6',LI='#C8F04A',VI='#5B3DF5';
const P2=new Map(),pa=d=>{let p=P2.get(d);if(!p)P2.set(d,p=new Path2D(d));return p},f=(d,c)=>{g.fillStyle=c;g.fill(pa(d))},st=(d,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.lineCap=g.lineJoin='round';g.stroke(pa(d))},ci=(x,y,r,c)=>{if(r<=0)return;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
const at=(x,y,s,fn,r=0)=>on(()=>{g.translate(x,y);if(r)g.rotate(r);g.scale(s,s);fn()}),about=(x,y,fn,sx,sy=sx,r=0)=>on(()=>{g.translate(x,y);g.rotate(r);g.scale(sx,sy);g.translate(-x,-y);fn()});
const beat=(t,b,k=9)=>M.exp(-(t%b)*k),lid=(t,x,d=.15)=>1-.97*M.max(0,M.sin(PI*seg(t,x,d)));
const slit=(x,y,r,o=1,dx=0,w=.42)=>on(()=>{g.beginPath();g.ellipse(x,y,r,r*M.max(.02,o),0,0,TAU);g.clip();ci(x,y,r,LI);g.fillStyle=K;g.beginPath();g.moveTo(x+dx,y-r);g.quadraticCurveTo(x+dx+r*w*2,y,x+dx,y+r);g.quadraticCurveTo(x+dx-r*w*2,y,x+dx,y-r);g.fill()});
const ball=(x,y,r,ir,lx=0,ly=0)=>{ci(x,y,r,CR);ci(x+lx*r*.36,y+ly*r*.36,r*.58,ir);ci(x+lx*r*.44,y+ly*r*.44,r*.31,K);ci(x+lx*r*.44+r*.16,y+ly*r*.44-r*.22,r*.12,CR)};
// ---- the cast, on the letter's own 240 grid
const teethUp=()=>{for(let i=0;i<7;i++){const x=131+i*15.5,y=184-(x-96)*.25;f(`M${x} ${y}L${x+14} ${y-3.5}L${x+8.5} ${y+M.min(11,2+i*2)}Z`,CR)}},teethLow=()=>{for(let i=0;i<6;i++){const x=140+i*17;f(`M${x} 184.5H${x+15}L${x+7.5} ${184-M.min(13,3+i*2.3)}Z`,CR)}};
const crocBody=()=>f('M0 84H240V148L96 184V240H24Q0 240 0 216Z',O),nose=()=>{f('M206 93Q208 78 222 78Q238 78 240 94Z',O);ci(223,89,3.4,MA)};
const crocLow=c=>on(()=>{g.translate(96,184);g.rotate(-.245*c);g.translate(-96,-184);teethLow();f('M96 184H240V240H96Q60 240 52 212Q76 206 96 184Z',O2);for(let i=0;i<6;i++)f(`M${112+i*21} 240a9 9 0 0 1 18 0Z`,MA)});
const crocDots=()=>[[160,112,6],[182,124,4.5],[150,134,4],[204,112,4],[172,143,3.5]].forEach(q=>ci(...q,R_));
const crocEye=(lx,ly,op=1)=>{ci(112,116,25,MA);on(()=>{g.beginPath();g.ellipse(112,116,18,18*M.max(.03,op),0,0,TAU);g.clip();ball(112,116,18,B,lx,ly)});f('M87 112A25 25 0 0 1 137 112Q112 98 87 112Z',O2)};
const bird=(beak=0)=>{f('M10 184Q-6 130 34 108Q74 100 82 136Q86 170 54 184Z',A);f('M22 184Q14 146 44 134Q58 160 54 184Z',CR);f('M10 150Q-14 156 -26 142Q-14 138 2 126Z',B);f('M14 166Q-10 176 -26 164Q-12 158 6 146Z',R_);ball(56,126,11,K,.3,.1);about(72,138,()=>f('M72 138Q88 146 95 143Q88 154 74 148Z',MA),1,1,beak*.5);about(72,134,()=>f('M70 118Q100 122 98 142Q88 146 72 138Z',R_),1,1,-beak*.35);st('M26 152Q34 148 38 142M28 164Q38 158 44 150',B,2.4)};
const wheel=r=>{ci(26,212,24,MA);ci(26,212,18,CR);for(let i=0;i<5;i++){const a=TAU*i/5-.3+r;ci(26+10.5*M.cos(a),212+10.5*M.sin(a),4.4,MA)}ci(26,212,3,R_)},leaf=()=>{f('M54 240Q50 206 74 194Q90 214 80 240Z',R_);st('M68 238L73 206M69 226L78 218M69 228L60 220',MA,2.2)};
const cloud=(x,y,q,c='#fff')=>at(x,y,q,()=>f('M0 0q-12 0 -12 -11t13 -11q4 -14 20 -13q14 0 18 12q16 -1 16 12t-13 11Z',c));
const back=()=>f('M0 100V240H-10Q-34 220 -30 190Q-28 170 -8 160Q-26 146 -20 126Q-16 112 0 108Z',B);
const catBody=(sp=1,tail=0)=>{on(()=>{g.translate(8,60);g.rotate(tail);g.translate(-8,-60);st('M14 70C-26 60 -30 20 -4 4C14 -8 26 8 14 18',K,13)});f('M0 92V40Q0 0 40 0H196Q240 0 240 34V56L96 92Z',K);f('M0 92V56Q18 66 40 60Q72 50 86 66Q96 78 96 92Z',B);f('M96 92L240 56V48Q190 52 150 62Q116 70 96 92Z',N);[[38,28,15,R_],[38,28,7,O],[82,28,14,A],[122,26,14,O],[148,30,9,PK],[106,48,8,R_],[66,48,5,O],[139,54,7,A]].forEach(([x,y,r,c],i)=>ci(x,y,r*cl(sp*8-i),c))};
const catHead=(op=1,dx=0,ear=0)=>{about(184,0,()=>{f('M176 8L172 -22L198 -4Z',K);f('M180 0L178 -13L190 -5Z',PK)},1,1,ear);about(234,0,()=>{f('M240 14L246 -18L218 -5Z',K);f('M237 3L240 -10L227 -4Z',PK)},1,1,-ear);f('M170 24Q170 -8 208 -8Q246 -8 246 24Q246 52 208 52Q170 52 170 24Z',K);slit(194,18,9.5,op,dx);slit(224,18,9.5,op,dx);f('M204 30H214L209 35Z',PK);st('M209 35V39M209 39Q204 44 199 40M209 39Q214 44 219 40',CR,2);st('M182 34L164 31M182 38L165 40M236 34L254 31M236 38L253 40',CR,1.8)};
// the whole letter; p says how far each piece has come in, 0 to 1
const drop=(p,x,y,fn,r=0)=>{if(p<=0)return;on(()=>{g.translate((1-p)*x,(1-p)*y);g.rotate((1-p)*r);fn()})};
function whole(p,o={}){const {bite=0,lx=.35,ly=.1,blink=1,cblink=1,cdx=0,tail=0,roll=0,beak=0,ear=0,squash=0,spots=1,cloudc='#fff'}=o;
 if(p.sky>0){drop(p.sky,0,60,()=>ci(64,2,30*cl(p.sky,0,1.1),R_));cloud(196+(1-p.sky)*60,-2,cl(p.sky,0,1.1),cloudc);cloud(-34-(1-p.sky)*60,150,.8*cl(p.sky,0,1.1),cloudc)}
 drop(p.back,-200,0,back);drop(p.croc,-900,0,()=>{crocLow(bite);crocBody();teethUp();nose();crocDots()});
 if(p.nest>0)on(()=>{g.beginPath();g.rect(-60,92,400,92);g.clip();about(0,184,()=>f('M0 92H60Q92 104 88 140Q84 176 48 184H0Z',N),cl(p.nest,0,1.06));drop(p.nest,0,110,()=>bird(beak))});
 if(p.croc>0)about(112,116,()=>crocEye(lx,ly,blink),cl(p.eye,0,1.2));
 drop(p.wheel,-400,0,()=>wheel(roll-(1-p.wheel)*14));about(66,240,leaf,cl(p.leaf,0,1.2));
 if(p.cat>0)on(()=>{g.translate(0,(1-p.cat)*-460+92);g.scale(1+squash*.07,1-squash*.2);g.translate(0,-92);catBody(spots,tail);catHead(cblink,cdx,ear)})}
// ---- 1. an eye opens, 0 - 2
function eye(t){bg(O);const op=cl(spr(t-.42,2.2,.5),0,1.08)*lid(t,1.02,.13),bx=mix(-760,250,cl((t-.55)/1.1)),by=-M.abs(M.sin((t-.55)*PI*1.82))*330+210,z=(1+.05*t+iC(seg(t,1.55,.45))*16)*(tall?1.15:1);g.scale(z,z);
 for(let i=0;i<26;i++){const a=i*2.4,d=440+rnd(i+50)*620;ci(M.cos(a)*d*(tall?.62:1),M.sin(a)*d*(tall?1.2:.8),(14+34*rnd(i+9))*spr(t-.05-i*.012,2.4,.5),R_)}
 const w=spr(t-.02,2.2,.6),look=t>1.5?1-seg(t,1.5,.2):1,lx=cl(bx/420,-1,1)*.9*look,ly=cl(by/420,-1,1)*.7*look;ci(0,0,330*w,MA);on(()=>{g.beginPath();g.ellipse(0,0,238*w,238*w*M.max(.015,op),0,0,TAU);g.clip();if(op>.05)ball(0,0,238*w,B,lx,ly)});if(op<=.05&&w>.5){g.strokeStyle=CR;g.lineWidth=9;g.lineCap='round';g.beginPath();g.moveTo(-205*w,0);g.quadraticCurveTo(0,40,205*w,0);g.stroke()}
 on(()=>{g.scale(330*w/25,330*w/25);g.translate(-112,-116+(1-cl(op))*5);f('M87 112A25 25 0 0 1 137 112Q112 98 87 112Z',O2)});
 if(t>.5&&t<1.62){const q=seg(t,1.45,.17);ci(bx,by,46*(1-q),VI);if(q<.5)ci(bx-13,by-15,10,CR)}}
// ---- 2. it bites, 2 - 4: every bite brings another app
const BITES=[['fotodraft',VI,-.1],['quickdraft',PK,.12],['motiondraft-pro',LI,-.08],['filmdraft-pro',CY,.1]];
function bites(t){const i=M.min(3,M.floor(t/.5)),u=t-i*.5,[k,c,r]=BITES[i];bg(c);const n=APPS.findIndex(a=>a.k===k),p=spr(u-.02,2.8,.45),s=(tall?600:430)*p;if(s>0)on(()=>{g.rotate(r+(1-p)*.8+u*.1);g.drawImage(icons[n],-s/2,-s/2,s,s)});
 const shut=i===0&&u<.36?0:u<.12?1-oC(u/.12):u>.36?iC(seg(u,.36,.14)):0,first=i===0?1-oE(cl(t/.3)):0,nT=tall?6:9,w=VW/nT,h=w*.9,gap=(VH*.31)*(1-shut)+first*VH*.4;
 for(const d of[-1,1]){const y=d*gap;g.fillStyle=MA;g.fillRect(-VW/2-5,d<0?y-VH*1.5-h*.42:y+h*.42,VW+10,VH*1.5);g.fillStyle='#fff';for(let j=-1;j<=nT;j++){const x=-VW/2+(j+(d>0?.5:0))*w;g.beginPath();g.moveTo(x,y+d*h*.44);g.lineTo(x+w,y+d*h*.44);g.lineTo(x+w/2,y-d*h*.5);g.fill()}}}
// ---- 3. the cat, 4 - 6
function cat(t){bg(R_);const q=ioC(seg(t,1.42,.34)),z=(tall?1.15:1)*(1+iE(seg(t,1.5,.5))*24);g.scale(z,z);g.translate(190*q,20*q);
 for(let i=0;i<9;i++){const a=i/9*TAU+t*.5,p=spr(t-.35-i*.03,2.2,.5);ci(M.cos(a)*780*(tall?.62:1),M.sin(a)*(tall?860:470),(40+30*rnd(i))*p,[O,PK,A,VI][i%4])}
 const up=spr(t-.02,1.9,.5),y=(1-up)*900+40,w=430,ears=.1*M.sin(t*13)*beat(t,1,3),dx=46*M.sin(cl((t-.3)/.9)*TAU)*(1-seg(t,1.3,.15)),bl=lid(t,.62,.16)*lid(t,1.12,.16),wd=mix(.42,1.05,seg(t,1.3,.3));g.translate(0,y);
 for(const d of[-1,1])on(()=>{g.translate(d*300,-250);g.rotate(d*ears);g.fillStyle=K;g.beginPath();g.moveTo(d*110,60);g.lineTo(d*150,-280);g.lineTo(-d*110,-30);g.fill();g.fillStyle=PK;g.beginPath();g.moveTo(d*74,-10);g.lineTo(d*108,-196);g.lineTo(-d*36,-34);g.fill()});
 g.fillStyle=K;rr(-w,-330,w*2,VH+800,230);g.fill();slit(-190,-60,118,bl,dx,wd);slit(190,-60,118,bl,dx,wd);
 g.fillStyle=PK;g.beginPath();g.moveTo(-44,84);g.lineTo(44,84);g.lineTo(0,132);g.fill();g.strokeStyle=CR;g.lineWidth=13;g.lineCap='round';g.beginPath();g.moveTo(0,132);g.lineTo(0,164);g.quadraticCurveTo(-46,212,-92,170);g.moveTo(0,164);g.quadraticCurveTo(46,212,92,170);for(const d of[-1,1])for(const k of[0,1]){g.moveTo(d*230,110+k*44);g.lineTo(d*(520+40*beat(t,.5,6)),84+k*82)}g.stroke()}
// ---- 4. the birds, 6 - 8
function birds(t){bg(K);const s=2.3,w=124*s,h=96*s,nx=M.ceil(VW/w/2)+2,ny=M.ceil(VH/h/2)+2,z=1.25-.2*oC(cl(t/1.6))+iC(seg(t,1.6,.4))*2.4;g.scale(z,z);g.rotate(-.245*oC(seg(t,.9,.8)));const cs=[CY,O,PK,LI,VI,R_];
 for(let j=-ny;j<=ny;j++)for(let i=-nx;i<=nx;i++){const d=M.hypot(i,j),p=spr(t-d*.035,2.5,.5),k=((i+j*2)%6+6)%6,odd=((i+j)%2+2)%2;if(p<=0)continue;on(()=>{g.translate(i*w,j*h);const e=cl(p);g.fillStyle=cs[(k+(t>1?1:0))%6];g.fillRect(-w/2*e,-h/2*e,w*e+.8,h*e+.8);g.beginPath();g.rect(-w/2,-h/2,w,h);g.clip();const nod=beat(t+odd*.25,.5,7);g.scale(odd?-s:s,s);g.translate(-36,-136+(1-cl(p,0,1.15))*100+nod*6);bird(nod)})}}
// ---- 5. the sentence, 8 - 10
function say(t){const L=[['كل أثر',LI,K],['بيبدأ',VI,CR],['بمسودة.',O,K]],T0=[0,.66,1.33],i=t<.66?0:t<1.33?1:2,[s,b,c]=L[i],u=t-T0[i];bg(b);
 for(let q=0;q<14;q++){const a=q/14*TAU+i,dx=M.cos(a)*VW*.47,dy=M.sin(a)*VH*.45;ci(dx,dy,(16+26*rnd(q+i*20))*spr(u-.04-q*.01,2.6,.5),[R_,A,PK,O,CR,B][(q+i)%6])}
 font(900,100);const k=M.min(VW*.72/g.measureText(s).width*100,430),p=spr(u-.01,2.3,.45),z=1+.1*u;g.scale(z,z);g.rotate((i-1)*.03);g.direction='rtl';font(900,k);g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=c;on(()=>{g.translate(0,k*.3+(1-p)*700);g.transform(1,0,.3*(1-p),1,0,0);g.fillText(s,0,0)});g.direction='ltr';
 const e=cl(spr(u-.16,2.6,.45),0,1.2),r=k*.2*e,Y=-k*1.0;if(e>0){if(i===0)ball(0,Y,r,B,M.sin(u*9)*.8,.6);else if(i===1){const bl=lid(u,.36,.13);slit(-r*1.05,Y,r*.9,bl,r*.12);slit(r*1.05,Y,r*.9,bl,r*.12)}else ball(0,Y,r,R_,M.cos(u*8)*.8,.7)}
 const n=ioE(seg(t,1.82,.18));if(n>0){g.setTransform(U,0,0,U,W/2,H/2);wipe(n,1,()=>{g.fillStyle=CY;g.fillRect(-VW,-VH,VW*2,VH*2)})}}
// ---- 6. they come together, 10 - 12.5, and 7. the name, 12.5 - 15
const LT=/*LETTERS*/[];
const dots=q=>()=>q.forEach(x=>ci(...x)),DEC=[
 [K,dots([[205,-150,13,R_],[186,-108,10,O],[190,-60,14,A],[178,-18,9,PK]])],
 [B,()=>{for(let i=0;i<8;i++){g.fillStyle=O;g.beginPath();g.moveTo(240,10-i*30);g.lineTo(340,-15-i*30);g.lineTo(340,-2-i*30);g.lineTo(240,23-i*30);g.fill()}}],
 [O,dots([[356,-36,7,R_],[384,-10,6,R_],[352,-82,8,R_],[440,-20,6,R_]])],
 [R_,dots([[494,-60,10,CR],[512,-26,8,O],[514,-104,9,PK],[552,-10,7,CR]])],
 [MA,()=>{g.fillStyle=PK;g.fillRect(600,-127.97,110,24.2)}],
 [A,()=>{g.fillStyle=B;g.beginPath();g.moveTo(700,0);g.lineTo(790,0);g.lineTo(700,-70);g.fill()}],
 [VI,dots([[892,-22,10,LI],[892,-60,6,PK]])],
 [K,dots([[980,-26,9,O],[1062,-90,9,R_],[1062,-40,8,A],[1010,-118,7,PK]])],
 [O2,()=>{for(let i=0;i<6;i++)f(`M1150 ${2-i*24}l-20 -9l20 -9Z`,MA)}],
 [R_,()=>{g.fillStyle=N;g.fillRect(1190,-127.97,100,24.2)}]];
const Z=tall?2.75:2.35;
function name(t){const L=2.5,m=ioE(seg(t,L,.55)),k=tall?.8:1.02,GP=34,full=(1323.72+GP)*k,c=mixC(CY,CR,ioC(seg(t,L-.05,.45)));bg(c);const z=1+.03*M.max(0,t-L);g.scale(z,z);
 const hit=x=>spr(t-x,2.3,.52),land=t-1.5,sq=land>.18?M.exp(-(land-.18)*9)*M.cos((land-.18)*26):0,chomp=x=>M.sin(PI*seg(t,x,.2));
 const p={croc:oE(cl(t/.5)),eye:hit(.34),back:hit(.5),nest:hit(.56),wheel:hit(.95),leaf:hit(1.1),cat:land<0?0:cl(iC(cl(land/.18)),0.001,1),sky:hit(1.95)};
 const s=mix(Z,171.43*k/240,m),X=mix(0,-full/2+171.43*k/2,m),Y=mix(20,tall?-70:-50,m);
 at(X,Y,s,()=>{g.translate(-120,-120);whole(p,{bite:M.max(t<.42?1-seg(t,.25,.17):0,chomp(2.2),chomp(3.55),chomp(4.4)),squash:sq,lx:t<2.3?M.sin(t*3)*.8:mix(.4,.9,seg(t,2.6,.4)),ly:t>1.3&&t<1.9?-.8:.1,blink:lid(t,2.05)*lid(t,3.9),cblink:lid(t,1.98)*lid(t,3.3),cdx:m*2.4,tail:.16*M.sin(t*5.5)*seg(t,1.7,.3),roll:t*2.4,beak:M.max(0,M.sin(t*TAU*2))*seg(t,.7,.2)*(1-seg(t,2.3,.3)),ear:.12*M.sin(t*16)*beat(t+.3,1.2,4),spots:seg(t,1.6,.4),cloudc:mixC('#FFFFFF',CR,m)})});
 LT.forEach((l,i)=>{const q=spr(t-L-.24-i*.055,2.5,.5);if(q<=0)return;on(()=>{g.translate(-full/2+GP*k,Y+171.43*k/2);g.scale(k,k);const cx=(l[1]+l[2])/2;g.translate(cx,(1-q)*-300);g.scale(1,cl(q,.2,1.12));g.rotate((1-q)*(i%2?.5:-.5));g.translate(-cx,0);const [c0,deco]=DEC[i],P=pa(l[0]);g.fillStyle=c0;g.fill(P);on(()=>{g.clip(P);deco()});
  if(i===2)ball(405,-88,15*cl(q),B,M.sin(t*4)*.7,.2);if(i===5)slit(785,-86,25*cl(q),lid(t,3.3)*lid(t,4.2),3)})});
 const a=oE(seg(t,L+1.05,.5));if(a>0){const fz=tall?44:50,y=Y+171.43*k/2+(tall?104:120);on(()=>{g.beginPath();g.rect(-VW/2,y-fz*1.1,VW,fz*1.55);g.clip();font(700,fz);g.textAlign='center';g.textBaseline='alphabetic';g.fillStyle=K;g.fillText('Every effect starts as a draft.',0,y+(1-a)*fz*1.6)})}}
const SC=[[0,eye],[2,bites],[4,cat],[6,birds],[8,say],[10,name]];
const DUR=15,ready=Promise.all([document.fonts.load('900 40px T','Aع'),document.fonts.load('700 40px T','A'),...icons.map(i=>i.decode())]);
function frame(t){t=(t%DUR+DUR)%DUR;let i=SC.length-1;while(SC[i][0]>t)i--;g.setTransform(U,0,0,U,W/2,H/2);g.globalAlpha=1;g.save();SC[i][1](t-SC[i][0]);g.restore()}
if(!q.has('w'))ready.then(()=>{const a=performance.now();(function r(){frame((performance.now()-a)/1000);requestAnimationFrame(r)})()});
