# Эффекты из записей CC0 (наборы rubberduck с opengameart.org): слоями, с другой высотой, в эхе здания
import glob, os, subprocess, sys, numpy as np, lameenc, soundfile as sf
from scipy.signal import butter, sosfiltfilt, fftconvolve
SR = 32000; OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); os.makedirs('wav', exist_ok=True); P = {}
for p in glob.glob('dl/*/x/*.ogg'):
    d, n = p.split('/')[1], os.path.basename(p)[:-4].replace('sfx100v2', 'v2'); P[n if n not in P else d + ':' + n] = p; P[d + ':' + n] = p
_c = {}
def S(n, k=1., lo=None, hi=None, a=1.):  # запись: k — скорость и высота
    if n not in _c:
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', P[n], '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float); w = np.where(np.abs(x) > .01 * np.abs(x).max())[0]; x = x[max(0, w[0] - 40):w[-1] + 200]; _c[n] = x / np.abs(x).max()
    x = _c[n]
    if k != 1.: x = np.interp(np.arange(0, len(x) - 1, k), np.arange(len(x)), x)
    if (lo or hi): x = F(x, lo, hi)
    return x * a
def F(x, lo=None, hi=None, n=2):
    x = np.pad(x, 400)
    if lo: x = sosfiltfilt(butter(n, lo, 'highpass', fs=SR, output='sos'), x)
    if hi: x = sosfiltfilt(butter(n, min(hi, SR * .49), 'lowpass', fs=SR, output='sos'), x)
    return x[400:-400]
def mix(sec, *L): 
    o = np.zeros(int(sec * SR))
    for t, x in L: i = int(t * SR); m = min(len(x), len(o) - i); o[i:i + m] += x[:m] if m > 0 else 0
    return o
def room(x, rt, wet, tail, hi=3500, seed=1): r = np.random.default_rng(seed); n = int(rt * SR); ir = r.normal(0, 1, n) * np.exp(-6.9 * np.arange(n) / n); ir = F(ir, 120, hi); ir /= np.sqrt((ir ** 2).sum()); w = fftconvolve(x, ir); o = np.zeros(len(x) + int(tail * SR)); o[:len(x)] = x; m = min(len(o), len(w)); o[:m] += w[:m] * wet; return o
def env(x, a=.01, b=.05, p=1.): n = len(x); i, j = max(1, int(a * SR)), max(1, int(b * SR)); e = np.ones(n); e[:i] = np.linspace(0, 1, i) ** p; e[-j:] *= np.linspace(1, 0, j) ** p; return x * e
def grains(sec, names, rate, r, k=(.8, 1.2), size=.02, amp=lambda u: 1., lo=None, hi=None):  # частые короткие кусочки
    o = np.zeros(int(sec * SR) + SR); t = 0.
    while t < sec: x = S(names[r.integers(len(names))], r.uniform(*k)); n = int(size * r.uniform(.6, 1.6) * SR); s = r.integers(0, max(1, len(x) // 2)); g = x[s:s + n] * np.hanning(len(x[s:s + n])); i = int(t * SR); o[i:i + len(g)] += g * amp(t / sec) * r.uniform(.4, 1); t += r.exponential(1 / rate) * .5 + .5 / rate
    return F(o[:int(sec * SR)], lo, hi)
def drive(x, d): x = x / np.abs(x).max(); return np.tanh(x * d)
R = np.random.default_rng(12); N = {}
def add(n, x, peak=.9, b=.03): x = env(x, .001, b); N.setdefault(n, []).append(x / np.abs(x).max() * peak)
for i in range(6): 
    a, b = ['wood_hit_05', 'wood_hit_07', 'wooden_01'][i % 3], ['v2_wood_04', 'wood_hit_06', 'v2_hit_02'][(i + i // 3) % 3]; k = 1.05 + .05 * R.uniform(-1, 1) + .03 * i
    add('heel_step', room(mix(.24, (0, S(a, k * 1.15, 180, None, .8)), (0, S(b, k * 1.1, 900, None, .75)), (R.uniform(.055, .08), S(b, k * 1.45, 1300, None, .3))), .5, .1, .1))
for i in range(5):
    d = [1.2, 1.05, 1.4, 1.15, 1.3][i]; k = [.2, .24, .17, .27, .21][i]; q = S('door_open', k); q = np.concatenate([q, q[::-1]])[:int(d * .8 * SR)]; t = np.arange(len(q)) / SR; q = q * (.45 + .55 * np.abs(np.sin(t * (17 + 3 * i) + 2 * np.sin(t * 5)))); add('wheel_creak', room(mix(d, (.05, env(q, .08, .25) * .9), *[(R.uniform(0, d * .7), S(['wood_squeak_01', 'wood_squeak_02', 'wood_cracking_04'][j % 3], R.uniform(.3, .5), 200, 5000, .55)) for j in range(4)], *[(j * d / 6 + R.uniform(0, .04), S('metal_10', R.uniform(.7, .9), 100, 1500, .2)) for j in range(6)]), .7, .14, .25), .85, .15)
for i in range(5):
    d = [1.6, 1.25, 1.9, 1.4, 1.7][i]; sl = [f'slime_{j:02d}' for j in (3, 5, 8, 9, 10, 13)]; add('cable_drag', room(mix(d, *[(R.uniform(0, d * .75), env(S(sl[R.integers(6)], R.uniform(.38, .62), 90, 3200, R.uniform(.4, .9)), .03, .1)) for _ in range(8)], (0, env(grains(d, ['paper_02', 'v2_stones_01', 'tools_10'], 70, R, (.4, .7), .035, lambda u: .5 + .5 * abs(np.sin(u * 9 + i)), 120, 2600), .2, .3) * .8), *[(R.uniform(.1, d * .7), S(['keys_02', 'metal_01', 'metal_03'][j], R.uniform(.35, .5), 100, 2400, .22)) for j in range(3)]), .8, .16, .3), .85, .2)
o = grains(3, ['paper_01', 'paper_04', 'v2_stones_03'], 130, R, (.7, 1.1), .022, lambda u: .35 + .65 * abs(np.sin(np.pi * 6 * u)), 900, 7000); N['brush_loop'] = [o / np.abs(o).max() * .8]
for i in range(5):
    d = R.uniform(1.05, 1.45); m = R.integers(5, 8); add('door_feel', room(mix(d, *[(j * (d - .25) / m + R.uniform(0, .05), S(['wood_misc_05', 'v2_wood_03', 'wood_misc_08', 'wood_hit_09', 'v2_door_05', 'wood_misc_04'][R.integers(6)], R.uniform(.62, .95), 70, 3600, R.uniform(.35, .85))) for j in range(m)], *[(R.uniform(0, d * .6), S(f'slime_{R.integers(1, 9):02d}', .6, 200, 3000, .25)) for _ in range(3)]), .35, .1, .15))
for i in range(3): add('handle_jerk', room(mix(.5, *[(j * R.uniform(.075, .1), S(['metal_open_01', 'lock_open_01', 'v2_door_05', 'metal_close_01'][(i + j) % 4], R.uniform(.72, .95), 120, 7000, .95 - j * .13)) for j in range(4)], (0, S('wood_slam_04', .8, None, 900, .8)), (.2, S('wood_slam_04', .9, None, 900, .5))), .35, .1, .12))
for i in range(6): add('vent_knock', room(mix(.32, (0, S(f'metal_sheet_0{i + 1}', R.uniform(.55, .72), 90, 5200)), (0, S(['metal_07', 'metal_10', 'pot_01'][i % 3], .7, 80, 1600, .7))), .9, .28, .35, 2600), .9, .2)
for i in range(6):
    d = [2.4, 2.1, 2.5, .8, .9, .85][i]; f = [38, 44, 34, 60, 66, 57][i]; g = lambda u, i=i: (min(1, u / .06) * (1 - u) ** .45) * (.45 + .55 * abs(np.sin(u * (11 + i) + np.sin(u * 23)))); a = grains(d, ['wood_cracking_02', 'wood_cracking_04', 'v2_stones_01', 'v2_wood_03', 'paper_01'], f * 3, R, (.75, 1.15), .012, g, 700, 9000); t = np.arange(len(a)) / SR; a *= .55 + .45 * np.sin(6.283 * f * t + 2 * np.sin(t * 7)); add('wall_scratch', room(a, .4, .09, .15, 5000), .85, .1)
def breath(sec, k, f, seed):  # воздух, пропущенный через «рот»
    x = S('v2_air_01', k); x = np.tile(np.concatenate([x[4000:-4000], x[4000:-4000][::-1]]), 6)[:int(sec * SR)]; o = np.zeros(len(x))
    for c, w, a in ((f, .45, 1.), (f * 2.1, .35, .5), (f * 3.9, .4, .28)): o += F(x, c * (1 - w), c * (1 + w)) * a / max(1e-9, F(x, c * (1 - w), c * (1 + w)).std())
    return o
for i in range(3): x = breath(1.5, .42 + .05 * i, 640 + 60 * i, i); t = np.arange(len(x)) / SR; add('breath_out', x * np.minimum(1, t / .14) * np.exp(-t * 2.1), .8, .2)
x = breath(4, .4, 600, 5); y = breath(4, .5, 820, 6); t = np.arange(len(x)) / SR; e1 = np.where(t < 1.7, np.sin(np.pi * np.clip(t / 1.7, 0, 1)) ** 1.4 * .55, 0); e2 = np.where(t > 1.95, np.sin(np.pi * np.clip((t - 1.95) / 2.0, 0, 1)) ** 1.2, 0); o = y * e1 + x * e2; N['breath_loop'] = [o / np.abs(o).max() * .75]
for i in range(4): add('bare_step', room(mix(.3, (0, S(f'v2_footstep_wet_0{i % 3 + 1}', R.uniform(.7, .88), 120, 3200, .7)), (0, S(['v2_footstep_wood_01', 'v2_footstep_wood_02'][i % 2], R.uniform(.7, .85), None, 500, .9))), .4, .1, .1))
for i in range(3):
    d = 1.0; L = [(0, S('door_open', k, 300, None, a)) for k, a in (([.42, .9], [.55, .8], [.31, .8], [.7, .45]), ([.36, .9], [.5, .8], [.62, .6], [.27, .7]), ([.47, .9], [.33, .9], [.6, .7], [.75, .4]))[i]] + [(R.uniform(0, .1), S(n, R.uniform(.35, .55), 300, None, .8)) for n in ('wood_squeak_01', 'wood_squeak_02', 'metal_falling_01', 'v2_metal_02')]; x = mix(d, *L); t = np.arange(len(x)) / SR; x = x + .4 * np.roll(x, 380); x *= .75 + .25 * np.sin(6.283 * 43 * t); add('metal_scream', room(drive(x * np.exp(-t * .9), 4.5), .9, .2, .3, 6000), .95, .3)
for i in range(3): add('lock_click', room(mix(.32, (0, S('metal_close_01', .72 + .06 * i, 90, None)), (0, S('wood_hit_09', .75, None, 600, .9)), (.07, S('key_open_02', .62 + .05 * i, None, 6000, .5))), .4, .1, .1))
for i in range(5): d = R.uniform(.6, .95); a = ['slam_02', 'slam_03', 'metal_09', 'metal_08', 'wood_slam_04'][i]; add('door_push', room(mix(d, (0, S(a, .55, None, 1500)), (0, S('v2_wood_hit_01', .6, None, 500, .8)), (.03, S(['metal_open_01', 'v2_door_05', 'lock_open_01'][i % 3], .7, 200, 5000, .3)), *([(R.uniform(.32, .42), S(a, .62, None, 1200, .6))] if d > .72 else [])), .6, .14, .2), .9, .15)
for i in range(3): add('door_slam', room(mix(.7, (0, S('metal_slam_01', .55 + .04 * i, None, 4500)), (0, S(['slam_06', 'slam_04', 'slam_07'][i], .7, None, 6500, .8)), (.01, S('gong_02', .5 + .05 * i, None, 1500, .4)), (.05, S('metal_close_01', .8, 200, 6000, .4))), 1.3, .22, .6, 2600), .95, .35)
for i in (1, 2): add('lamp_click', mix(.1, (0, S(f'switch_0{i}', .92, 200)), (.03, S('v2_wood_04', 1.2, 900, None, .35)))); add('relay_click', mix(.12, (0, S(f'v2_switch_0{i}', .8, 120)), (0, S('wood_hit_09', 1.1, None, 900, .5)))); add('shutter', mix(.13, (0, S('v2_door_04', 1.15, 500)), (.055, S('key_open_02', .85 + .1 * i, 500, None, .8))))
for i, n in enumerate(('wood_hammer_01', 'wood_hit_08', 'wood_misc_06')): add('knock', room(mix(.22, (0, S(n, .82, 70, 3200)), (0, S('v2_wood_hit_02', .8, None, 700, .6))), .5, .12, .12))
B = [S('bell_01', .62), S('bell_01', .5)]; add('phone_ring', room(mix(2, *[(j / 23, B[j % 2] * (.8 + .2 * R.random()) * (1 if j < 34 else 0)) for j in range(34)], *[(j / 23, S('key_open_02', 1.1, 800, None, .2)) for j in range(34)]), .5, .12, .3), .85, .4)
for i, n in enumerate(('plop_02', 'plop_01')): add('amb_drip', room(mix(.2, (0, S(n, .72 + .2 * i))), 2.4, .7, 1.6, 5000), .8, .8)
for i, n in enumerate(('metal_09', 'metal_12')): add('amb_pipe', room(mix(1.6, (0, S(n, .22, None, 700)), (.5, S('metal_10', .25, None, 500, .5)), (.9, S('gong_02', .3, None, 500, .5))), 2.6, .9, 1.8, 900), .85, 1.)
for i in range(2): add('amb_window', room(mix(1., (0, S('v2_glass_02' if i else 'v2_glass_04', .55, 200, 3000, .5)), (0, S('wood_close_01', .7, None, 1500)), (R.uniform(.35, .5), S('wood_close_02', .7, None, 1500, .6))), 1.4, .35, .8, 2500), .85, .5)
for i, n in enumerate(('gong_01', 'metal_falling_02')): add('amb_metal', room(mix(1.5, (0, S(n, .38, 150, 4000)), (.42, S(n, .44, 150, 4000, .4))), 2.8, .8, 1.6, 2600), .8, 1.)
L = []; tot = 0
for n, V in N.items():
    for i, x in enumerate(V):
        f = f'{n}_{i + 1}'; sf.write(f'wav/{f}.wav', x, SR); e = lameenc.Encoder(); e.set_bit_rate(64); e.set_in_sample_rate(SR); e.set_channels(1); e.set_quality(2); d = e.encode((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes()) + e.flush(); open(f'{OUT}/{f}.mp3', 'wb').write(d); tot += len(d)
    print(n, len(V), ' '.join(f'{len(x) / SR:.2f}' for x in V))
print('всего', sum(map(len, N.values())), 'файлов', tot // 1024, 'КБ')
