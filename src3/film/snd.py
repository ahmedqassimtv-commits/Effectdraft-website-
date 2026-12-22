# The film's own soundtrack: every sound is computed here, nothing is sampled. 120 BPM, D minor.
import numpy as np,wave
from scipy.signal import butter,sosfilt
R=48000;N=R*15;L=np.zeros(N);Rr=np.zeros(N);rng=np.random.default_rng(4)
def put(x,t,g=1,p=0):
    i=int(t*R);x=x[:max(0,N-i)];L[i:i+len(x)]+=x*g*np.cos((p+1)*np.pi/4)*1.2;Rr[i:i+len(x)]+=x*g*np.sin((p+1)*np.pi/4)*1.2
T=lambda d:np.arange(int(d*R))/R
f=lambda x,k,c:sosfilt(butter(2,c,k,fs=R,output='sos'),x)
def kick():
    t=T(.34);return np.tanh(1.8*np.sin(2*np.pi*(46*t+ (150/38)*(1-np.exp(-38*t))))*np.exp(-t*9))
def clap():
    t=T(.22);n=f(rng.standard_normal(len(t)),'bandpass',[900,5200]);return n*(np.exp(-t*26)+.7*np.exp(-np.abs(t-.012)*300))*.6
def hat(d=.05):
    t=T(d*2.4);return f(rng.standard_normal(len(t)),'highpass',8200)*np.exp(-t/d*2.6)*.3
def saw(fr,d,c=1800,a=.005,rel=.08,det=.006):
    t=T(d);x=sum(2*((fr*(1+k*det)*t+rng.random())%1)-1 for k in(-1,0,1))/3;x=f(x,'lowpass',c);return x*np.minimum(1,t/a)*np.minimum(1,(d-t)/rel)
def whoosh(d,up=True):
    t=T(d);n=rng.standard_normal(len(t));o=np.zeros(len(t));B=24;
    for k in range(B):
        a,b=len(t)*k//B,len(t)*(k+1)//B;q=(k+.5)/B if up else 1-(k+.5)/B;lo=300*(18**q);seg=f(n,'bandpass',[lo,lo*1.9]);w=np.interp(np.arange(len(t)),[a-(b-a),a,b,b+(b-a)],[0,1,1,0]);o+=seg*w*.6
    e=(t/d)**2.4 if up else (1-t/d)**2;return o*e
def tick(fr,d=.06):
    t=T(d);return np.sin(2*np.pi*fr*t)*np.exp(-t*70)
def boom(d=1.6):
    t=T(d);return np.tanh(2*np.sin(2*np.pi*(34*t+(90/12)*(1-np.exp(-12*t))))*np.exp(-t*2.6))
def bell(fr,d=1.2):
    t=T(d);return (np.sin(2*np.pi*fr*t+1.6*np.exp(-t*7)*np.sin(2*np.pi*fr*3.01*t)))*np.exp(-t*4.2)
m=lambda n:440*2**((n-69)/12)
# the draft: a pen on paper, a tick at each corner, a rise into the drop
for i,t0 in enumerate([.12,.27,.34,.56,.66,.74,.94,1.05,1.12,1.2]):put(bell(m([62,69,72,74,77,81,84,86,89,93][i]),.5),t0,.12,(-1)**i*.5)
for a,d in((.12,.34),(.5,.32),(.86,.36)):
    t=T(d);put(f(rng.standard_normal(len(t)),'bandpass',[2400,6500])*np.sin(np.pi*t/d)*(.6+.4*np.sin(t*220)),a,.10,.2)
put(boom(1.0),1.25,.6);put(clap(),1.25,.4);put(whoosh(.55),1.45,.55)
for t0 in np.arange(2,13,.5):put(kick(),t0,.85)
for t0 in np.arange(2.5,13,1):put(clap(),t0,.5)
for i,t0 in enumerate(np.arange(2,12.75,.125)):put(hat(.09 if i%4==2 else .035),t0,(.8 if i%4==2 else .4),.35*(-1)**i)
roots=[38,38,34,34,41,41,36,36,38,38,34];  # a bar's half each second
for k,t0 in enumerate(range(2,13)):
    for j,o in enumerate([0,0,12,0,0,12,0,7]):
        x=saw(m(roots[k]+o),.115,420+90*j+60*k);put(x*(.35 if j%4==0 else 1),t0+j*.125,.42)
ch={38:[62,65,69,72],34:[58,62,65,69],41:[60,65,69,72],36:[60,64,67,70]}
for k,t0 in enumerate(range(2,13)):
    for off in(.0,.375,.75) if k%2==0 else(.25,.625):
        for q,n in enumerate(ch[roots[k]]):put(saw(m(n),.17,2600+140*k,rel=.12),t0+off,.10,(q-1.5)*.45)
seq=[0,2,1,3,2,3,1,2]
for i,t0 in enumerate(np.arange(4.5,13,.125)):
    c=ch[roots[int(t0-2)]];put(bell(m(c[seq[i%8]]+12+(12 if i%16>11 else 0)),.35),t0,.085,.6*np.sin(i*.9))
for t0 in(2,2.5,3,3.5,4,4.5,6,7.5,8.5,10.5,11.5):put(whoosh(.2),t0-.2,.4,rng.uniform(-.5,.5));put(whoosh(.25,False),t0,.25,rng.uniform(-.5,.5))
for i,t0 in enumerate(6.02+np.arange(1,14)*.045):put(tick(300+60*(i%5),.08),t0,.18,(-1)**i*.5)
put(whoosh(.1),6.66,.5);put(clap(),6.72,.6)
for i in range(18):put(tick(1200+rng.random()*1600,.05),12.2+i*.022+.05,.10,rng.uniform(-.8,.8))
put(whoosh(.8),12.2,.6);t=T(.5);
for i,t0 in enumerate(12.5+np.arange(8)*.0625):put(clap(),t0,.12+.04*i)
# the logo: everything stops, one chord
put(boom(2.0),13,.95);put(clap(),13,.5);put(whoosh(.9,False),13,.35)
for q,n in enumerate([38,50,57,62,65,69,76]):
    d=2.0;x=saw(m(n),d,3200,a=.004,rel=.6,det=.004)*np.exp(-T(d)*1.5);put(x,13,.17,(q-3)*.25)
for i,n in enumerate([74,77,81,84,88,86]):put(bell(m(n),1.4),13.36+i*.07,.13,(-1)**i*.5)
for i in range(19):put(tick(m(86+[0,3,7,10,12][i%5]),.07),13.72+abs(i-9)*.022,.045,(i-9)/10)
# sidechain, a small room, soft limit
M=np.stack([L,Rr]);d=np.ones(N)
imp=np.stack([f(rng.standard_normal(int(R*.9))*np.exp(-T(.9)*6.5),'bandpass',[300,7000]) for _ in range(2)])
from scipy.signal import fftconvolve
wet=np.stack([fftconvolve(M[i],imp[i])[:N] for i in range(2)]);wet*=.16*np.abs(M).max()/np.abs(wet).max()
M=M+wet;M=np.tanh(M/np.percentile(np.abs(M),99.8)*1.05)*.86;e=np.minimum(1,(15-np.arange(N)/R)/.35);M*=e
w=wave.open('snd.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(R);w.writeframes((M.T*32767).astype('<i2').tobytes());w.close()
