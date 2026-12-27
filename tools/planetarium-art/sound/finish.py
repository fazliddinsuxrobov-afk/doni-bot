# Обработка записей: плёнка, зал, громкоговоритель, шёпот, эхо. Из raw -> mp3 в игру и времена слов.
import json, sys, os, re, numpy as np, soundfile as sf, lameenc, pyworld as pw
from scipy.signal import butter, sosfiltfilt, sosfilt, fftconvolve, resample_poly
from scipy.linalg import solve_toeplitz
SR = 24000; OUT = os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/snd/'; os.makedirs(OUT, exist_ok=True); os.makedirs('done', exist_ok=True)
B, TM = json.load(open('best.json')), json.load(open('times.json')); rg = np.random.default_rng(4)
def load(p): a, r = sf.read(p); a = a.mean(1) if a.ndim > 1 else a; return a.astype(np.float64) if r == SR else resample_poly(a, SR, r)
def flt(a, lo=None, hi=None, n=2): 
    if lo: a = sosfiltfilt(butter(n, lo, 'highpass', fs=SR, output='sos'), a)
    if hi: a = sosfiltfilt(butter(n, hi, 'lowpass', fs=SR, output='sos'), a)
    return a
def fade(a, i=.01, o=.02): a = a.copy(); n, m = min(int(i * SR), int(len(a) * .85)), min(int(o * SR), len(a) // 2); a[:n] *= np.linspace(0, 1, n); a[-m:] *= np.linspace(1, 0, m); return a
def bounds(a, th=.012): e = np.sqrt(np.convolve(a ** 2, np.ones(480) / 480, 'same')); k = np.where(e > th * max(1e-6, e.max()) * 3)[0]; return (k[0] / SR, k[-1] / SR) if len(k) else (0, len(a) / SR)
def norm(a, rms=-20., peak=.9): 
    v = np.abs(a) > .02 * np.abs(a).max(); r = np.sqrt((a[v] ** 2).mean()); a = a * 10 ** (rms / 20) / r; return np.tanh(a / peak * 1.0) * peak
def verb(a, rt, wet, tail=None, hi=4200, pre=.012, seed=1):
    r = np.random.default_rng(seed); n = int(rt * SR); ir = r.normal(0, 1, n) * np.exp(-6.9 * np.arange(n) / n); ir = flt(ir, 180, hi); ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(a, np.concatenate([np.zeros(int(pre * SR)), ir])); o = np.zeros(len(w)); o[:len(a)] = a; o += w * wet; return o[:len(a) + int((tail if tail is not None else rt) * SR)]
def world(a, f0fn=None, slow=1., formant=1.):
    f, t = pw.harvest(a, SR, f0_floor=80, f0_ceil=420, frame_period=5.); f = pw.stonemask(a, f, t, SR); sp, ap = pw.cheaptrick(a, f, t, SR), pw.d4c(a, f, t, SR)
    if f0fn: f = f0fn(f)
    if formant != 1.: n = sp.shape[1]; x = np.clip(np.arange(n) / formant, 0, n - 1); sp = np.array([np.interp(x, np.arange(n), s) for s in sp]).copy(order='C')
    return pw.synthesize(f, sp, ap, SR, 5. * slow)
def wow(a, d=.0012, f=.55, fl=.00009): t = np.arange(len(a)); s = t / SR; q = t + SR * (d * np.sin(6.283 * f * s) + d * .5 * np.sin(6.283 * f * 2.3 * s + 1) + fl * np.sin(6.283 * 7.3 * s)); return np.interp(q, t, a)
def hiss(n, db): h = flt(rg.normal(0, 1, n), 1200, 8500); h /= h.std(); c = np.zeros(n); k = rg.integers(0, n, max(1, n // 30000)); c[k] = rg.uniform(-1, 1, len(k)); return (h * (1 + .15 * np.sin(np.arange(n) / SR * 5.2)) + flt(c, 700, 6000) * 60) * 10 ** (db / 20)
def whisper(a, order=26):  # убираем голос, оставляем дыхание с той же артикуляцией
    n, h = 720, 180; w = np.hanning(n); o = np.zeros(len(a) + n); a = np.append(a, np.zeros(n)); pre = np.append(a[0], a[1:] - .9 * a[:-1])
    for i in range(0, len(a) - n, h):
        x = pre[i:i + n] * w; r = np.correlate(x, x, 'full')[n - 1:n + order]; 
        if r[0] < 1e-7: continue
        c = solve_toeplitz(r[:-1] * np.append(1.0005, np.ones(order - 1)), r[1:]); e = np.sqrt(max(1e-12, r[0] - c @ r[1:])) / np.sqrt(n / 2.67); y = np.zeros(n + order); z = rg.normal(0, e, n)
        for k in range(n): y[k + order] = z[k] + c @ y[k:k + order][::-1]
        o[i:i + n] += y[order:] * w * .5
    return flt(o[:len(a) - n], 260, 9500)
def tape(n):
    a, (W, T) = load(B[n]), TM[n]; T = [list(t) if t else None for t in T]; src = SRC[n].split(); src = [w for w in src if re.search('[а-яё]', w.lower())]; k = next(i for i, w in enumerate(src) if '[' in w); s, e = T[k]; s = max(0, s - .03); e = e + .03; i, j = int(s * SR), int(e * SR); w = fade(a[i:j], .012, .012)
    d = world(w, lambda f: f * np.linspace(.97, .84, len(f)), 1.7, .94); rev = fade(world(w[::-1].copy(), lambda f: f * .9, 1.15, .94)[-int(.34 * SR):], .3, .03); d = np.concatenate([rev * .55, d]); d[int(.2 * SR):] += .22 * np.interp(np.arange(len(d) - int(.2 * SR)), np.arange(len(w)) * 1.9, w[::-1], 0, 0); d = fade(verb(d, .5, .16, .12), .02, .08); sh = len(d) / SR - (j - i) / SR
    a = np.concatenate([fade(a[:i], .01, .012), d, fade(a[j:], .012, .02)]); T[k] = [s + .3, e + sh]; 
    for t in T[k + 1:]:
        if t: t[0] += sh; t[1] += sh
    b0, b1 = bounds(a); b0 = max(0, b0 - .35); a = a[int(b0 * SR):int((b1 + .35) * SR)]; T = [t and [t[0] - b0, t[1] - b0] for t in T]; a = norm(flt(a, 110, 7200), -20); a = np.tanh(wow(a) * 1.5) / 1.5; a = verb(a, .38, .07, .2); a = norm(a, -20.5) + hiss(len(a), -52); a += .0016 * np.sin(np.arange(len(a)) / SR * 6.283 * 100); return fade(a, .25, .3), T
def plainv(n, f):
    a = load(B[n]); T = [t and list(t) for t in TM[n][1]]; b0, b1 = bounds(a); b0 = max(0, b0 - .04); a = a[int(b0 * SR):int((b1 + .12) * SR)]; T = [t and [t[0] - b0, t[1] - b0] for t in T]; return f(a), T
def hall(a): return norm(verb(flt(a, 85, 9000), 1.7, .16, 1.2, 3800), -20)
def speaker(a): a = flt(a, 340, 3600); a = np.tanh(a / np.abs(a).max() * 3.2); return fade(norm(verb(a, 1.1, .2, .7, 3200), -19), .01, .3)
def wrong(a, sl=1.12):  # интонация вверх тормашками
    def f(x): v = x[x > 0]; m = np.median(v); y = np.where(x > 0, m * (np.maximum(x, 1) / m) ** -1.25, 0); up = np.linspace(.9, 1.22, len(x)); return y * up
    return fade(norm(verb(flt(world(a, f, sl, .97), 150, 5600), 1.3, .2, .8, 3000), -20), .01, .3)
SRC = {}; 
for m in re.finditer(r"^  (\d): '(.*)',$", open(os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/story.js').read().split('export const READS')[0], re.M): SRC[f'tape_{m[1]}'] = m[2]
def put(n, a): 
    sf.write(f'done/{n}.wav', a, SR); e = lameenc.Encoder(); e.set_bit_rate(64 if n[:4] in ('tape', 'read', 'fina') else 56); e.set_in_sample_rate(SR); e.set_channels(1); e.set_quality(2); d = e.encode((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()) + e.flush(); open(f'{OUT}{n}.mp3', 'wb').write(d); return len(a) / SR
want = sys.argv[1].split(',') if len(sys.argv) > 1 else list(B); TI = json.load(open('ti.json')) if os.path.exists('ti.json') else {}
for n in want:
    if n.startswith('tape'): a, T = tape(n)
    elif n.startswith('read'):
        a, T = plainv(n, lambda a: a); L = len(a) / SR; k = min(1., max(.86, 6.2 / L)); a = world(a, None, k) if k < .99 else a; a = hall(a); T = [t and [t[0] * k, t[1] * k] for t in T]
    elif n == 'final': a, T = plainv(n, lambda a: fade(norm(verb(np.tanh(wow(norm(flt(a, 95, 8200), -20)) * 1.3) / 1.3, .5, .09, .4), -20.5) , .02, .3)); a = a + hiss(len(a), -54); a = fade(a, .02, .3)
    elif n == 'follow': a, T = plainv(n, lambda a: fade(norm(verb(flt(a, 90, 9000), .7, .13, .5), -20), .01, .3))
    elif n == 'here_please': a, T = plainv(n, speaker)
    elif n == 'morning': a, T = plainv(n, lambda a: fade(norm(verb(flt(a, 80, 10000), .4, .05, .2), -20), .01, .15))
    elif n == 'move_over': a, T = plainv(n, lambda a: fade(norm(whisper(world(a, None, 1.25)) + .0, -18), .02, .08))
    elif n.startswith('echo'): a, T = plainv(n, wrong)
    elif n.startswith('count'):  # по пять чисел в записи
        g = int(n[-1]) - 1; a = load(B[n]); T = TM[n][1]
        for i, t in enumerate(T):
            if not t: print(n, i, 'нет времени'); continue
            nx = T[i + 1][0] if i + 1 < len(T) and T[i + 1] else len(a) / SR; s = max(0, t[0] - .12); e = min(nx - .06, t[1] + .22); c = a[int(s * SR):int(e * SR)]; b0, b1 = bounds(c, .015); c = c[int(max(0, b0 - .02) * SR):int((b1 + .05) * SR)]; k = min(1, .93 / (len(c) / SR)); c = world(c, None, k) if k < .97 else c; c = fade(norm(verb(flt(c, 90, 8000), .8, .1, .25), -20), .008, .2); print(f'  count_{g * 5 + i + 1}: {put(f"count_{g * 5 + i + 1}", c):.2f} с, ускорено до {k:.2f}')
        continue
    L = put(n, a); TI[n] = [round(t[0], 2) if t else None for t in T]; print(f'{n}: {L:.1f} с')
json.dump(TI, open('ti.json', 'w'))
