# The three short pieces on the AudioDraft page. Every sound is computed here, nothing is sampled, so they are ours to use.
# python3 songs.py -> ../assets/film/song-*.m4a (served with byte ranges like the film) and ../assets/film/songs.json (the wave drawn under each)
import json, os, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
R = 48000; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'film')
rng = np.random.default_rng(27)
T = lambda d: np.arange(int(d * R)) / R
m = lambda n: 440 * 2 ** ((n - 69) / 12)
flt = lambda x, k, c, o=2: sosfilt(butter(o, c, k, fs=R, output='sos'), x)

class Song:
    def __init__(s, bars, bpm, beats=4): s.beat = 60 / bpm; s.len = bars * beats * s.beat; s.n = int(s.len * R); s.dry = np.zeros((2, s.n)); s.wet = np.zeros((2, s.n))
    def put(s, x, t, g=1., pan=0., send=0.):
        i = int((t % s.len) * R); idx = (i + np.arange(len(x))) % s.n  # what rings past the end comes back at the start: the loop has no seam
        for c, w in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))):
            np.add.at(s.dry[c], idx, x * g * w * 1.3); np.add.at(s.wet[c], idx, x * g * w * send)
    def done(s, name, room=1.6, bright=5200):
        t = T(room); ir = np.stack([flt(rng.standard_normal(len(t)), 'lowpass', bright) * np.exp(-t * 6.9 / room) for _ in range(2)]); ir[:, :int(.012 * R)] = 0; ir /= np.sqrt((ir ** 2).sum(1, keepdims=True))
        out = s.dry.copy()
        for c in range(2): w = fftconvolve(s.wet[c], ir[c]); w = np.concatenate([w, np.zeros(-len(w) % s.n)]).reshape(-1, s.n).sum(0); out[c] += w
        out = flt(out, 'highpass', 28); out = np.tanh(out / np.percentile(np.abs(out), 99.7) * .9) * .86
        p = f'/tmp/{name}.wav'; w = wave.open(p, 'wb'); w.setparams((2, 2, R, 0, 'NONE', '')); w.writeframes((out.T * 32767).astype('<i2').tobytes()); w.close()
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', p, '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '176k', '-movflags', '+faststart', os.path.join(OUT, f'song-{name}.m4a')], check=True)
        e = np.abs(out).max(0)[:s.n // 72 * 72].reshape(72, -1); e = np.sqrt((e ** 2).mean(1)); return {'t': round(s.len, 2), 'w': [int(round(100 * v)) for v in (e / e.max()) ** 1.2]}

def keys(n, d, vel=1.):  # an electric piano: two sines ringing one inside the other, and a soft hammer
    t = T(d + 1.2); f = m(n); env = np.exp(-t * (1.1 + n / 90)) * np.where(t < d, 1, np.exp(-(t - d) * 9))
    tine = np.sin(2 * np.pi * f * 14 * t) * np.exp(-t * 28) * .22 * vel
    return (np.sin(2 * np.pi * f * t + (1.5 * vel * np.exp(-t * 3.2) + .18) * np.sin(2 * np.pi * f * t)) + tine) * env * (1 + .12 * np.sin(2 * np.pi * 4.6 * t)) * np.minimum(1, t / .004)
def pluck(n, d=1.6, bright=.5, buzz=0.):  # a string: a burst of noise going round a loop as long as the note
    f = m(n); p = int(R / f); b = flt(rng.uniform(-1, 1, p), 'lowpass', 1200 + 6500 * bright); N = int(d * R); y = np.zeros(N); y[:p] = b; frac = R / f - p
    for a in range(p, N, p - 1):  # one period at a time
        k = np.arange(a, min(N, a + p - 1)); y[k] = .9965 * ((1 - frac) * .5 * (y[k - p] + y[k - p + 1]) + frac * .5 * (y[k - p] + y[np.maximum(0, k - p - 1)]))
    t = np.arange(N) / R; y = y + .35 * flt(y, 'bandpass', [180, 420]) + .2 * flt(y, 'bandpass', [900, 1500]); return np.tanh(y * (1.6 + buzz)) * np.minimum(1, (d - t) / .08)
def bass(n, d):
    t = T(d); f = m(n); return np.tanh(1.5 * (np.sin(2 * np.pi * f * t) + .28 * np.sin(4 * np.pi * f * t) * np.exp(-t * 5))) * np.minimum(1, t / .006) * np.minimum(1, (d - t) / .05) * np.exp(-t * .7)
def kick(lo=46, d=.4): t = T(d); return np.tanh(1.7 * np.sin(2 * np.pi * (lo * t + 3.4 * (1 - np.exp(-34 * t))))) * np.exp(-t * 8)
def snare(d=.26): t = T(d); return (flt(rng.standard_normal(len(t)), 'bandpass', [1200, 7200]) * np.exp(-t * 21) * .7 + np.sin(2 * np.pi * 186 * t) * np.exp(-t * 26) * .6)
def rim(): t = T(.07); return (np.sin(2 * np.pi * 1720 * t) + .6 * np.sin(2 * np.pi * 2310 * t)) * np.exp(-t * 90)
def hat(d=.04): t = T(d * 3); return flt(rng.standard_normal(len(t)), 'highpass', 7600) * np.exp(-t / d * 2.4)
def dum(): t = T(.5); return np.sin(2 * np.pi * (92 * t + 1.3 * (1 - np.exp(-40 * t)))) * np.exp(-t * 8.5) + flt(rng.standard_normal(len(t)), 'lowpass', 900) * np.exp(-t * 70) * .5
def tek(g=1.): t = T(.16); return g * (flt(rng.standard_normal(len(t)), 'bandpass', [2600, 7800]) * np.exp(-t * 58) + .55 * np.sin(2 * np.pi * 1240 * t) * np.exp(-t * 60) + .3 * np.sin(2 * np.pi * 2070 * t) * np.exp(-t * 75))
def riq(d=.05): t = T(d * 4); return (flt(rng.standard_normal(len(t)), 'highpass', 6200) + .5 * np.sin(2 * np.pi * 8120 * t) + .4 * np.sin(2 * np.pi * 9470 * t)) * np.exp(-t / d * 1.6)
def pad(n, d, c=1500):
    t = T(d); f = m(n); x = sum(2 * ((f * (1 + k * .0035) * t + rng.random()) % 1) - 1 for k in (-2, -1, 0, 1, 2)) / 5; x = flt(x, 'lowpass', c, 4); a = min(1.4, d / 2.5); return x * np.minimum(1, t / a) * np.minimum(1, (d - t) / a)
def bell(n, d=2.4): t = T(d); f = m(n); return (np.sin(2 * np.pi * f * t + 1.1 * np.exp(-t * 4) * np.sin(2 * np.pi * f * 3.5 * t)) + .3 * np.sin(2 * np.pi * f * 2.003 * t) * np.exp(-t * 3)) * np.exp(-t * 2.1) * np.minimum(1, t / .003)

def night():  # Night bus: slow, warm, a little behind the beat
    s = Song(12, 82); b = s.beat; sw = .17 * b / 2
    ch = [(53, [57, 60, 64, 67]), (52, [55, 59, 62, 66]), (50, [53, 57, 60, 64]), (55, [53, 57, 59, 64])]
    for bar in range(12):
        t0 = bar * 4 * b; root, c = ch[bar % 4]
        for q, n in enumerate(c): s.put(keys(n, 1.7 * b, .8), t0 + q * .012, .15, (q - 1.5) * .3, .28); s.put(keys(n, .9 * b, .55), t0 + 2.5 * b + sw + q * .009, .10, (q - 1.5) * .3, .28)
        s.put(bass(root - 12, 1.4 * b), t0, .42); s.put(bass(root - 12, .4 * b), t0 + 1.5 * b + sw, .3); s.put(bass(root - 5, .9 * b), t0 + 2.5 * b + sw, .36); s.put(bass(root - 12 + (2 if bar % 4 < 3 else -2), .4 * b), t0 + 3.5 * b + sw, .3)
        if bar >= 1:
            for h in range(8): s.put(hat(.03 if h % 2 else .045), t0 + h * b / 2 + (sw if h % 2 else 0), .10 if h % 2 else .15, .3, .05)
        s.put(kick(), t0, .62); s.put(kick(), t0 + 1.5 * b + sw, .4); s.put(kick(), t0 + 2.5 * b + sw, .5 if bar % 2 else 0); s.put(snare(), t0 + b + .012, .3, -.05, .14); s.put(snare(), t0 + 3 * b + .014, .33, .05, .16)
    tune = [(0, 76, 1.4), (1.5, 74, .5), (2, 72, 1.6), (4, 71, 1), (5, 74, .5), (5.5, 78, 1.8), (8, 77, 1.5), (9.5, 76, .5), (10, 72, 1.8), (12.5, 71, .5), (13, 74, .9), (14, 76, 1.8)]
    for rep in (1, 2):
        for at, n, d in tune: s.put(keys(n + (0 if rep == 1 or at < 8 else 0), d * b, .95), (rep * 16 + at) * b + (sw if at % 1 else 0), .20, .18, .5)
    s.put(flt(rng.standard_normal(s.n), 'bandpass', [900, 5200]) * .0045, 0); return s.done('night', 1.5)
def nile():  # Khan at noon: an oud in Hijaz on D, a darbuka in maqsum
    s = Song(16, 104); b = s.beat; H = [50, 51, 54, 55, 57, 58, 60, 62, 63, 66, 67, 69, 70, 72, 74]
    for bar in range(16):
        t0 = bar * 4 * b
        for at, k, g in ((0, 'd', .85), (.5, 't', .5), (1, 't', .22), (1.5, 't', .55), (2, 'd', .8), (2.5, 't', .2), (3, 't', .6), (3.5, 't', .25), (3.75, 't', .2 if bar % 2 else 0)):
            if g and (bar >= 2 or k == 'd'): s.put(dum() if k == 'd' else tek(), t0 + at * b + rng.normal(0, .003), g * (.7 if k == 'd' else .42), .12 if k == 'd' else -.12, .10)
        if bar >= 4:
            for h in range(8): s.put(riq(.045 if h % 4 == 2 else .025), t0 + h * b / 2, .12 if h % 4 == 2 else .06, .45, .08)
        for at in (0, 2): s.put(pluck(38 if (bar % 8) not in (4, 5) else 43, 2.2 * b, .25), t0 + at * b, .30, -.1, .10)
    phr = [[(0, 7, 1), (1, 8, .5), (1.5, 9, .5), (2, 8, .5), (2.5, 7, 1.5)], [(0, 9, .5), (.5, 10, .5), (1, 9, .5), (1.5, 8, .5), (2, 7, .5), (2.5, 8, .5), (3, 7, 1)], [(0, 11, 1), (1, 10, .5), (1.5, 9, .5), (2, 10, .5), (2.5, 9, .25), (2.75, 8, .25), (3, 7, 1)], [(0, 6, .5), (.5, 7, .5), (1, 8, .5), (1.5, 6, .5), (2, 7, 2)],
           [(0, 11, .5), (.5, 12, .5), (1, 13, 1), (2, 12, .5), (2.5, 11, .5), (3, 10, 1)], [(0, 10, .5), (.5, 11, .5), (1, 12, .5), (1.5, 11, .5), (2, 10, .5), (2.5, 9, .5), (3, 8, 1)], [(0, 9, .5), (.5, 8, .5), (1, 9, .5), (1.5, 10, .5), (2, 9, .5), (2.5, 8, .5), (3, 7, 1)], [(0, 4, .5), (.5, 5, .5), (1, 6, .5), (1.5, 8, .5), (2, 7, 2)]]
    for bar in range(16):
        for at, i, d in phr[bar % 8]:
            g = .34 * rng.uniform(.88, 1.06); t = (bar * 4 + at) * b + rng.normal(0, .004)
            if d >= 1 and bar >= 1:  # the long notes are trembled, as a player would
                for k in range(int(d * 4)): s.put(pluck(H[i], .5, .62 if k % 2 == 0 else .5), t + k * b / 4, g * (1 if k == 0 else .5), .1, .24)
            else: s.put(pluck(H[i], max(.5, d * b * 1.6), .62), t, g, .1, .24)
            if at == 0: s.put(pluck(H[i] - 12, 1.2, .4), t + .012, g * .6, -.15, .2)
    return s.done('khan', 1.1, 6500)
def dawn():  # First light: wide and slow, one bell line over it
    s = Song(10, 92); b = s.beat; ch = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 69], [43, 55, 59, 62, 69], [45, 52, 61, 64, 69], [43, 55, 59, 62, 66]]
    for k in range(5):
        t0 = k * 8 * b; c = ch[k]
        for q, n in enumerate(c): s.put(pad(n, 9.2 * b, 1100 + 260 * q), t0 - .6 * b, .15, (q - 2) * .42, .6)
        s.put(bass(c[0] - 12, 7.4 * b), t0, .34)
        for i in range(32): n = c[1 + [0, 2, 1, 3, 2, 3, 1, 2][i % 8]] + 12 * (1 + (i % 16 > 9)); s.put(bell(n, 1.3), t0 + i * b / 4, .055 * (.55 + .45 * np.sin(np.pi * i / 32)), .7 * np.sin(i * .7), .7)
        if k: 
            for h in range(8): s.put(kick(42, .5), t0 + h * b, .32 if h % 2 == 0 else .0); s.put(rim(), t0 + h * b + b / 2, .05, .3, .5); s.put(hat(.03), t0 + h * b + b * .75, .05, -.4, .3)
    for at, n in ((8, 81), (10, 78), (12, 76), (14.5, 74), (16, 78), (18, 81), (20, 83), (23, 81), (24, 76), (26, 73), (28, 76), (32, 74), (34.5, 78), (36, 81)): s.put(bell(n, 3.6), at * b, .17, .05, .9)
    return s.done('dawn', 3.4, 4200)
json.dump({'night': night(), 'khan': nile(), 'dawn': dawn()}, open(os.path.join(OUT, 'songs.json'), 'w'))
