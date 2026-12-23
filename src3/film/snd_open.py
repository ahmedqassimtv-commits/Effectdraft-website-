# The opening film's own soundtrack: every sound is computed here, nothing is sampled. 120 BPM, G major.
# It borrows the instruments of snd.py and follows the times written in open.js.
import os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'snd.py')).read()
exec(src[:src.index('# the draft: a pen on paper')])
def glide(ps,d,sh=0):
    t=T(d);fr=np.interp(t,np.linspace(0,d,len(ps)),ps);ph=2*np.pi*np.cumsum(fr)/R;return np.sin(ph)+sh*np.sin(2*ph)*.5+sh*np.sin(3*ph)*.3
def pop(fr,d=.11):
    t=T(d);return glide([fr*.55,fr*1.35,fr*1.5],d)*np.exp(-t*24)
def marimba(fr,d=.5):
    t=T(d);return np.sin(2*np.pi*fr*t)*np.exp(-t*8)+.35*np.sin(2*np.pi*fr*3.93*t)*np.exp(-t*26)+.12*np.sin(2*np.pi*fr*9.2*t)*np.exp(-t*60)
def crunch():
    t=T(.16);n=rng.standard_normal(len(t));e=np.zeros(len(t))
    for q in(0,.018,.033,.052):e+=np.where(t>=q,np.exp(-(t-q)*90),0)
    return f(n,'bandpass',[500,4200])*e*.7+np.sin(2*np.pi*(150*t-240*t*t))*np.exp(-t*22)
def bounce(fr):
    t=T(.22);return glide([fr*1.5,fr*.8,fr*.7],.22)*np.exp(-t*16)
def meow():
    d=.62;t=T(d);x=glide([330,560,620,520,380],d,1.0);v=np.sin(np.pi*np.minimum(1,t/d))**.7
    a=f(x,'bandpass',[500,1100])*(1-t/d)+f(x,'bandpass',[900,2300])*np.sin(np.pi*t/d);return a*v
def chirp(fr):
    t=T(.12);return glide([fr,fr*1.6,fr*1.15],.12)*np.sin(np.pi*t/.12)
def stab(ns,t0,d=.4,g_=.12):
    for q,n in enumerate(ns):put(saw(m(n),d,3800,a=.003,rel=d*.6),t0,g_,(q-(len(ns)-1)/2)*.4)
# 1. the eye: a drone, bubbles for the spots, a ball that bounces past
for q,n in enumerate([43,50,59,62]):put(saw(m(n),2.05,700,a=.4,rel=.1),0,.05,(q-1.5)*.4)
for i in range(14):put(pop(500+rng.random()*900),.06+i*.03,.10,rng.uniform(-.8,.8))
put(glide([220,520,470],.3)*np.sin(np.pi*T(.3)/.3),.42,.18)
for t0,x in((.55,-.8),(1.10,0),(1.65,.6)):put(bounce(330),t0,.5,x)
put(pop(900,.09),1.03,.2);put(whoosh(.45),1.55,.75)
# 2 - 10: the beat
for t0 in np.arange(2,10,.5):put(kick(),t0,.8 if t0<8 else .0)
for t0 in np.arange(2.5,8,1):put(clap(),t0,.42)
for i,t0 in enumerate(np.arange(2,8,.125)):put(hat(.08 if i%4==2 else .03),t0,.55 if i%4==2 else .28,.35*(-1)**i)
root=[43,43,48,48,40,50]
for k in range(6):
    for j,o in enumerate([0,None,12,0,None,7,12,10]):
        if o is not None:put(saw(m(root[k]-12+o),.13,560+70*j),2+k+j*.125,.42)
tune=[67,71,74,71,79,76,74,71, 67,71,74,79,83,79,74,71, 72,76,79,76,84,79,76,72, 72,76,79,83,84,83,79,76, 71,76,79,76,83,79,76,71, 74,78,81,84,86,84,81,78]
for i,n in enumerate(tune):put(marimba(m(n)),2+i*.125,.16,.5*np.sin(i*.8))
# 2. every bite
for i,t0 in enumerate((2.0,2.5,3.0,3.5)):put(pop(700+140*i,.13),t0+.03,.32);put(crunch(),t0+.47,.95);put(whoosh(.13),t0+.35,.3)
# 3. the cat comes up, says so, and blinks
put(glide([110,330],.25)*np.linspace(0,1,int(.25*R)),4.0,.22);put(meow(),4.3,.55)
for t0 in(4.68,5.18):put(tick(1500,.06),t0,.28);put(tick(1100,.06),t0+.09,.22)
put(whoosh(.5),5.5,.7)
# 4. the birds answer each other
for i in range(16):put(chirp(1500+(i*7%5)*260),6+i*.125,.13 if i%2 else .2,.75*(-1)**i)
put(whoosh(.4),7.6,.65)
# 5. three words
for t0,ns,p in((8,[43,55,62,67,71],-.3),(8.66,[48,55,64,67,72],.3),(9.33,[50,57,62,66,74],0)):
    put(boom(.5),t0,.65);put(clap(),t0,.4);stab(ns,t0,.42,.15);put(whoosh(.13),t0-.13,.45,p);put(pop(850),t0+.17,.35,p)
    for i in range(6):put(pop(600+rng.random()*900),t0+.06+i*.03,.10,rng.uniform(-.8,.8))
put(whoosh(.2),9.8,.55)
# 6. piece by piece
put(whoosh(.3,False),10,.5);put(crunch(),10.36,.8)
for i,(t0,n) in enumerate(((10.34,67),(10.5,71),(10.58,74),(10.95,76),(11.1,79))):put(pop(m(n)*1.6,.14),t0,.42,(-1)**i*.4);put(marimba(m(n),.7),t0,.3,(-1)**i*.4)
for t0 in(10.75,11.0,11.25):put(chirp(1900),t0,.16,-.4)
put(glide([900,260],.18)*.5,11.5,.3);put(kick(),11.68,1.0);put(boom(.5),11.68,.55);put(glide([420,640,520],.22,1)*np.sin(np.pi*T(.22)/.22),11.72,.10)
put(marimba(m(83),.9),11.95,.32);put(crunch(),12.28,.7);t=T(1.0)
for i in range(16):put(hat(.03),11.5+i*.0625,.12+.02*i)
# 7. the name: a letter, a note
put(whoosh(.35),12.3,.6);put(boom(2.0),12.55,.9);stab([31,43,50,55,59,62,67,71],12.55,2.3,.10)
for i,n in enumerate([67,69,71,74,76,79,81,83,86,91]):put(marimba(m(n),.9),12.74+i*.055,.34,(i-4.5)/6);put(pop(m(n)*1.5,.08),12.74+i*.055,.10,(i-4.5)/6)
for i,n in enumerate([74,79,83,86,91]):put(bell(m(n),1.3),13.55+i*.06,.10,(-1)**i*.5)
put(crunch(),13.62,.6);put(crunch(),14.47,.5);put(tick(1500,.06),13.36,.2)
exec(src[src.index('# sidechain, a small room'):].replace("'snd.wav'","'snd_open.wav'"))
