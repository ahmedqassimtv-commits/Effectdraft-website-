# The company film's own soundtrack: every sound is computed here, nothing is sampled. 120 BPM, C major.
# It borrows the instruments of snd.py and follows the times written in story.js.
import os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'snd.py')).read()
exec(src[:src.index('# the draft: a pen on paper')].replace('R*15','R*30'))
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
def paper(d=.16,g_=1):
    t=T(d);n=rng.standard_normal(len(t));return f(n,'bandpass',[1400,7500])*np.sin(np.pi*t/d)**.6*(.6+.4*np.sin(2*np.pi*(31*t+40*t*t)))*g_
def fan_(t0,g_=.3):
    for i in range(5):put(paper(.09),t0+i*.045,g_,(i-2)*.25);put(tick(1000+140*i,.04),t0+i*.045,g_*.5,(i-2)*.25)
def slide(t0):
    for i in range(5):put(paper(.24),t0+i*.035,.26,(i-2)*.35)
    put(whoosh(.45),t0-.06,.45)
CH=[[48,55,64,67,72],[45,57,60,64,69],[41,53,60,65,69],[43,55,62,65,71]]
# 0. the pencil, then the cut letter lands and its sheets open
for q,n in enumerate([36,48,55,64]):put(saw(m(n),3.0,600,a=.5,rel=.3),0,.045,(q-1.5)*.4)
t=T(.95);put(f(rng.standard_normal(len(t)),'bandpass',[1700,5000])*(.4+.6*np.abs(np.sin(2*np.pi*5.5*t)))*np.sin(np.pi*t/.95),.1,.11)
put(boom(.7),1.2,.7);put(kick(),1.2,.7);fan_(1.38,.34)
for i,n in enumerate([60,64,67,72]):put(marimba(m(n),.8),1.35+i*.125,.26,.3*(-1)**i)
for t0 in(2.0,2.25,2.5,2.625,2.75,2.875):put(hat(.03),t0,.4)
# the beat, under everything from 3 to 25.5
for t0 in np.arange(3,25.4,.5):put(kick(),t0,.72 if not 13<=t0<19 else .5)
for t0 in np.arange(3.5,25.4,1):put(clap(),t0,.36 if not 13<=t0<19 else .22)
for i,t0 in enumerate(np.arange(3,25.4,.125)):put(hat(.08 if i%4==2 else .03),t0,.44 if i%4==2 else .22,.35*(-1)**i)
root=[36,33,41,43]
for k in range(22):
    for j,o in enumerate([0,None,12,0,None,7,12,10 if k%4==3 else 12]):
        if o is not None:put(saw(m(root[k//2%4]+o),.14,520+55*j),3+k+j*.125,.36)
mel=[72,None,76,79,None,76,74,72, 69,None,72,76,None,79,76,74, 69,72,77,None,81,79,77,72, 71,74,79,None,83,79,77,74]
for k in range(22):
    for j in range(8):
        n=mel[(k*8+j)%32]
        if n and not(13<=3+k<19 and j%2):put(marimba(m(n)),3+k+j*.125,.13,.5*np.sin((k*8+j)*.8))
for t0 in(3,6,9,13,19,22,25.5):slide(t0)
# 1. eleven letters
for i in range(11):put(pop(420+70*i,.09),3.15+i*.045,.24,(i-5)/6)
fan_(3.7,.2)
# 2. nineteen squares, the count runs up with them
for i in range(19):put(tick(700+60*i,.05),6.12+i*.035,.22,np.sin(i));put(paper(.07),6.3+i*.035,.2,np.sin(i*1.7))
put(bell(m(84),1.2),6.98,.16)
# 3. eight cards
for i in range(8):
    t0=9+i*.5;stab(CH[i//2],t0,.34,.10);put(boom(.3),t0,.35);fan_(t0+.08,.17)
# 4. three sheets laid down
for i,ns in enumerate((CH[0],CH[2],CH[3])):
    t0=13+i*2;put(paper(.4),t0,.34);put(boom(.5),t0+.3,.55);stab(ns,t0+.42,.9,.10);fan_(t0+.55,.2)
# 5. five tiles
for i,n in enumerate([72,74,76,79,84]):put(pop(m(n)*1.4,.12),19.48+i*.1,.32,(i-2)*.3);put(marimba(m(n),.8),19.48+i*.1,.24,(i-2)*.3)
# 6. three pages torn away, and March stays
for i in range(3):put(paper(.34),22.36+i*.28,.5,-.3+.3*i);put(glide([700-90*i,240],.22)*.4,22.42+i*.28,.16)
put(boom(1.0),23.35,.8);put(clap(),23.35,.4);stab([43,55,59,62,67,71],23.35,1.0,.11);fan_(23.45,.28);put(pop(900),23.55,.35);fan_(23.75,.2)
# 7. the mark and the name
put(boom(2.6),25.7,.9);put(kick(),25.7,.8);stab([36,48,52,55,60,64,67,72],25.7,3.4,.09);fan_(25.9,.34)
for i,n in enumerate([60,64,67,72,74,76,79,84,86,88,91]):put(marimba(m(n),.9),26.52+i*.045,.30,(i-5)/6)
for i,n in enumerate([72,76,79,84,88]):put(bell(m(n),1.5),27.05+i*.07,.10,(-1)**i*.5)
exec(src[src.index('# sidechain, a small room'):].replace("'snd.wav'","'snd_story.wav'").replace('(15-np','(29.4-np'))
