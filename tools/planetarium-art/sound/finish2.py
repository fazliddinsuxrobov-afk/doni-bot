# второй голос: рация у инженера, приёмник у диктора, комната у письма -> mp3
import json, sys, os; sys.argv = ['finish.py', '-']; src = open('finish.py').read().split("want = sys.argv[1]")[0]; exec(src)
B2 = json.load(open('best2.json'))
def crop(a): b0, b1 = bounds(a); return a[int(max(0, b0 - .05) * SR):int((b1 + .12) * SR)]
def radio(a):  # рация: узкая полоса, лёгкий хрип, щелчок в начале и хвост шума
    a = flt(norm(crop(a), -18), 330, 3300); a = np.tanh(a * 2.6) / 1.7; a = verb(a, .22, .06, .1); n = len(a); pad = int(.16 * SR); o = np.zeros(n + pad * 2); o[pad:pad + n] = a; h = flt(rg.normal(0, 1, len(o)), 700, 3800); h /= h.std(); e = np.ones(len(o)); e[:int(.012 * SR)] = np.linspace(0, 1, int(.012 * SR)); e[-int(.05 * SR):] *= np.linspace(1, 0, int(.05 * SR)); o = o + h * .011 * e
    for t in (0, len(o) - int(.07 * SR)): k = flt(rg.normal(0, 1, int(.02 * SR)), 900, 4000) * np.linspace(1, 0, int(.02 * SR)); o[t:t + len(k)] += k * .16
    return norm(o, -21)
B2 |= json.load(open('best3.json')) if os.path.exists('best3.json') else {}
def hall(a, wet=.16): return fade(norm(verb(flt(crop(a), 100, 8200), 1.1, wet, 1.0), -21), .01, .35)  # голос в пустом зале
for n, p in B2.items():
    if n.startswith(('night_', 'say_')): a = hall(load(p), .1 if n == 'say_back' else .2); print(f'{n}: {put(n, a):.1f} с'); continue
    a = load(p); a = fade(norm(verb(flt(crop(a), 90, 9000), .7, .12, .5), -21), .01, .2) if n == 'doc_5' else fade(norm(np.tanh(flt(crop(a), 260, 4200) * 4) / 2, -21) + hiss(len(crop(a)), -46), .02, .1) if n == 'doc_4' else radio(a)
    print(f'{n}: {put(n, a):.1f} с')
