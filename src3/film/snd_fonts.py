# The Draft Fonts film's own soundtrack: every sound is computed here, nothing is sampled. 120 BPM, D minor.
# It borrows the instruments of snd.py and follows the times written in fonts.js.
import os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'snd.py')).read()
exec(src[:src.index('# the draft: a pen on paper')].replace('R*15','R*13'))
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
# 1. the pen: a scratch that follows the outline, a click for every point, then the ink floods in
for q,n in enumerate([38,50,57,65]):put(saw(m(n),2.05,650,a=.4,rel=.1),0,.05,(q-1.5)*.4)
t=T(.98);put(f(rng.standard_normal(len(t)),'bandpass',[1800,5200])*(.45+.55*np.abs(np.sin(2*np.pi*6.5*t)))*np.sin(np.pi*t/.98),.08,.10)
for i in range(16):put(tick(1300+90*i,.05),.12+i*.05,.16,.5*(-1)**i)
put(whoosh(.45),.98,.6);put(boom(.5),1.36,.5);put(marimba(m(74),.8),1.36,.3);put(whoosh(.4),1.62,.7)
# 2 - 10: the beat
for t0 in np.arange(2,10,.5):put(kick(),t0,.8 if t0<9 else .45)
for t0 in np.arange(2.5,9,1):put(clap(),t0,.4)
for i,t0 in enumerate(np.arange(2,9,.125)):put(hat(.08 if i%4==2 else .03),t0,.5 if i%4==2 else .26,.35*(-1)**i)
root=[38,38,46,46,41,41,48,38]
for k in range(8):
    for j,o in enumerate([0,None,12,0,None,7,12,10]):
        if o is not None:put(saw(m(root[k]-(12 if root[k]>40 else 0)+o),.13,540+60*j),2+k+j*.125,.4)
# 2. the weights: thin to black and back, so the notes get heavier and lighter
for b,ns in((2,[62,65,69,74,69,65,62,57]),(3,[65,69,72,77,72,69,65,60])):
    for i,n in enumerate(ns):put(marimba(m(n)),b+i*.125,.12+.05*(3.5-abs(i-3.5)),.5*np.sin(i*.8))
put(whoosh(.2),2.9,.5)
# 3. the grid: tiles turn over, four waves of them
for w in range(4):
    for i in range(10):put(pop(500+((i*5+w*3)%7)*130,.07),4+w*.5+i*.04,.15,(i-4.5)/5)
for i,n in enumerate([70,74,77,82,77,74,70,65,72,76,79,84,79,76,72,69]):put(marimba(m(n)),4+i*.125,.13,.5*np.sin(i*.8))
put(whoosh(.35),5.65,.65)
# 4. six words, each in its own voice
for i,ns in enumerate([[41,53,60,65,69],[43,55,62,65,70],[45,57,60,64,69],[46,58,62,65,69],[48,55,60,64,70],[45,57,61,64,67]]):
    t0=6+i*.5;stab(ns,t0,.36,.13);put(boom(.35),t0,.4);put(pop(700+90*i),t0+.05,.3,(-1)**i*.3);put(whoosh(.1),t0-.1,.35)
# 5. the rings
put(glide([200,760],.9)*np.linspace(0,1,int(.9*R))**2,9.05,.14)
for i in range(16):put(tick(900+120*i,.05),9+i*.058,.22,np.sin(i))
put(whoosh(.45),9.58,.75)
# 6. the mark comes together in three pieces, then the name, a note a letter
for t0,n,p in((10.12,50,0),(10.24,57,-.5),(10.34,62,.5)):put(boom(.4),t0,.45);put(pop(m(n)*4,.12),t0,.35,p)
put(whoosh(.45),10.6,.5);put(boom(2.0),10.95,.85);stab([26,38,45,50,57,62,65,69],10.95,1.9,.10)
for i,n in enumerate([62,65,69,72,74,77,81,84,86,89,93]):put(marimba(m(n),.9),10.84+i*.05,.32,(i-5)/6)
for i,n in enumerate([74,77,81,86,89]):put(bell(m(n),1.2),11.45+i*.06,.10,(-1)**i*.5)
exec(src[src.index('# sidechain, a small room'):].replace("'snd.wav'","'snd_fonts.wav'").replace('(15-np','(13-np'))
