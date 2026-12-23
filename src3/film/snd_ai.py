# The Draft AI film's own soundtrack: every sound is computed here, nothing is sampled. 120 BPM, C major.
# It borrows the instruments of snd.py and follows the times written in ai.html:
# 0 the prompt, 2 the field, 4 the words, 6 the shapes, 8.5 the graph, 10.75 the sparks, 12.6 the name.
import os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'snd.py')).read()
exec(src[:src.index('# the draft: a pen on paper')])
ioC=lambda p:4*p**3 if p<.5 else 1-(-2*p+2)**3/2
def pluck(fr,d=.5,b=5200):
    t=T(d);x=saw(fr,d,b,a=.002,rel=.05,det=.003)*.6+np.sin(2*np.pi*fr*t)*.6;return x*np.exp(-t*7)
def pad(ns,t0,d,g=.05,c=1500,a=.5,rel=.6):
    for i,n in enumerate(ns):put(saw(m(n),d,c,a=a,rel=rel,det=.007),t0,g,(i-(len(ns)-1)/2)*.4)
def key(i):
    t=T(.05);return f(rng.standard_normal(len(t)),'bandpass',[1700+rng.random()*900,6800])*np.exp(-t*120)+.35*np.sin(2*np.pi*(210+20*(i%3))*t)*np.exp(-t*90)
def glide(ps,d):
    t=T(d);fr=np.interp(t,np.linspace(0,d,len(ps)),ps);return np.sin(2*np.pi*np.cumsum(fr)/R)
F,G_,A_,C_=[53,60,64,67,69],[55,59,62,67,71],[57,60,64,67,72],[48,55,64,67,74]
# 0 - 2: a quiet room, the box opens, a sentence is typed key by key, and it is sent
pad([48,55,64,71],0,2.05,.055,900,a=.25,rel=.12)
for i,n in enumerate([76,79,83]):put(bell(m(n),1.0),.12+i*.07,.11,(i-1)*.5)
n=19
for i in range(n):
    if 'make something move'[i]!=' ':put(key(i),.5+i/n*.86,.55,.25*np.sin(i))
    put(bell(m([72,74,76,79,83,84][i%6]),.18),.5+i/n*.86,.028,.5*np.sin(i*1.7))
put(tick(520,.12),1.46,.5);put(bell(m(84),.7),1.5,.16);put(bell(m(91),.7),1.56,.12);put(whoosh(.42),1.58,.75)
# 2 - 10.5: the beat
def bar(t0,ch,k):
    for j,o in enumerate([0,None,0,12,None,0,7,12]):
        if o is not None:put(saw(m(ch[0]-24+(12 if ch[0]<52 else 0)+o),.17,520+80*j),t0+j*.125,.36 if j%4 else .22)
    for off in(0,.375,.625):
        for q,x in enumerate(ch[1:]):put(pluck(m(x),.42,3000+250*k),t0+off,.085,(q-1.5)*.45)
for k,ch in enumerate([F,F,G_,G_,A_,A_,C_,F]):bar(2+k,ch,k)
for t0 in np.arange(2,10.4,.5):
    if not 8.5<=t0<9.5:put(kick(),t0,.85)
for t0 in np.arange(2.5,10.4,1):
    if not 8.4<t0<9.4:put(clap(),t0,.5)
for i,t0 in enumerate(np.arange(2,10.4,.125)):put(hat(.09 if i%4==2 else .035),t0,(.7 if i%4==2 else .35)*(.45 if 8.5<=t0<9.5 else 1),.35*(-1)**i)
# the drop on the field: three rings go out, then the dots become squares
put(boom(1.2),2,.8);put(whoosh(.5,False),2,.45)
for t0,b in((2,72),(2.5,76),(3,79)):
    for i in range(7):put(bell(m(b+[0,7,12,16,19,24,28][i]),.35),t0+.02+i*.055,.075*(1-i*.09),(-1)**i*(.15+i*.12))
for i in range(6):put(tick(900+i*170,.05),2.95+i*.05,.16,(-1)**i*.6)
put(whoosh(.45),3.55,.65)
# the words: a hit each, and a voice of its own for each
for t0,ns,p in((4,[43,55,62,67,71],-.3),(4.5,[43,55,62,67,74],.3),(5,[43,55,62,67,79],0)):
    put(boom(.45),t0,.5);put(whoosh(.13),t0-.13,.5,p)
    for q,x in enumerate(ns):put(saw(m(x),.34,4200,a=.003,rel=.2),t0,.17,(q-2)*.35)
for i in range(8):put(pluck(m(67+[0,4,7,12,16,12,7,4][i]),.2),5.08+i*.094,.10,(-1)**i*.6)
put(whoosh(.2),5.82,.55)
# the shapes: a new one every .4 s, each a step higher
for i in range(5):
    t0=6+i*.4+.16;put(bell(m([72,76,79,84,88][i]),.6),t0,.17,(-1)**i*.35);put(glide([m(60+4*i),m(67+4*i)],.16)*np.linspace(1,0,int(.16*R)),t0-.08,.13,(-1)**i*.35)
put(whoosh(.42),8.08,.7)
# the graph: keyframes land, then the ball runs the curve and its pitch is its height
for i in range(5):put(tick(700+i*130,.09),8.6+i*.3,.32,(i-2)*.3);put(bell(m([72,74,79,76,84][i]),.5),8.6+i*.3,.11,(i-2)*.3)
ys=[];H_=[230,-250,170,-190,40]
for s in np.linspace(0,1,120):
    v=4*ioC(s);i=min(3,int(v));u=v-i;e=u*u*(3-2*u);y=H_[i]+(H_[i+1]-H_[i])*e;ys.append(m(74-y/250*10))
d=1.45;t=T(d);put(glide(ys,d)*np.sin(np.pi*np.minimum(1,t/d))**.6,8.65,.10);put(whoosh(.5),10.22,.7)
# the sparks: grains that come together while everything rises
put(boom(.9),10.75,.4);pad([53,60,64,69],10.7,1.0,.07,1800,a=.2,rel=.15);pad([55,62,67,71,74],11.65,1.0,.08,3400,a=.15,rel=.06)
for i in range(120):
    q=i/120;put(bell(m([72,74,76,79,81,84,86,88,91][int(rng.integers(0,9))]+(12 if q>.6 else 0)),.22),10.8+1.72*q**.72,.018+.030*q,(1-q)*rng.uniform(-1,1))
for i in range(22):t0=11.6+1.0*(1-(1-i/22)**1.0);put(clap(),t0,.05+.30*(i/22)**2)
put(whoosh(1.5),11.1,.75)
# the name: one bright chord, and the sign rings once more
put(boom(2.2),12.6,.95);put(clap(),12.6,.45);put(whoosh(.9,False),12.6,.35)
for q,x in enumerate([36,48,55,60,64,67,74,79]):
    d=2.35;put(saw(m(x),d,3400,a=.004,rel=.8,det=.004)*np.exp(-T(d)*1.25),12.6,.15,(q-3.5)*.22)
for i,x in enumerate([72,79,84,88,91,96]):put(bell(m(x),1.6),12.9+i*.07,.12,(-1)**i*.5)
exec(src[src.index('# sidechain, a small room'):].replace("'snd.wav'","'snd_ai.wav'"))
