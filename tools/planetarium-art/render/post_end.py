# Сборка ролика концовки: python post_end.py end1|end2|end3a|end3b папка выход.mp4
# редкие кадры -> 24 к/с (движение достраивает ffmpeg), потом свечение, пыль, зерно, затемнения
import sys, os, subprocess, glob, json, math, tempfile, numpy as np; from PIL import Image, ImageFilter
who, src, out = sys.argv[1:4]; W, H, FPS = 720, 1280, 24; N = {'end1': 216, 'end2': 432, 'end3a': 461, 'end3b': 259}[who]; rng = np.random.default_rng(7); sm = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a))))
have = sorted(int(os.path.basename(p)[:-4]) for p in glob.glob(f'{src}/*.png')); rd = lambda f: np.asarray(Image.open(f'{src}/{f:04d}.png').convert('RGB').resize((W, H), 1), np.float32) / 255
def flow_between(a, b, n):  # n-1 промежуточных кадров
    if n <= 1: return []
    with tempfile.TemporaryDirectory() as t:
        for i, f in enumerate((a, a, b, b)): Image.fromarray((rd(f) * 255).astype(np.uint8)).save(f'{t}/{i}.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-threads', '2', '-framerate', '1', '-i', f'{t}/%d.png', '-vf', f'minterpolate=fps={n}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none', f'{t}/o%03d.png'], check=True); L = sorted(glob.glob(f'{t}/o*.png')); return [np.asarray(Image.open(L[min(len(L) - 1, n + i)]).convert('RGB'), np.float32) / 255 for i in range(1, n)]
def frames():
    for i, a in enumerate(have):
        A = rd(a); yield a, A
        if i + 1 < len(have): yield from ((a + j + 1, m) for j, m in enumerate(flow_between(a, have[i + 1], have[i + 1] - a)))
def blur(a, r): return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r)), np.float32) / 255
yy, xx = np.mgrid[0:H, 0:W]; vig = 1 - .42 * np.clip(((xx / W - .5) / .8) ** 2 + ((yy / H - .5) / .76) ** 2, 0, 1)[..., None]
G = [np.asarray(Image.fromarray((rng.random((H // 2, W // 2)) * 255).astype(np.uint8)).resize((W, H), 2), np.float32)[..., None] / 255 - .5 for _ in range(6)]
P = [(rng.random() * W, rng.random() * H, rng.uniform(.5, 2.2), rng.uniform(-9, 9), rng.uniform(-7, 5), rng.random() * 6.3) for _ in range(110)]
def dust(a, f, k, warm):  # пылинки в воздухе: видны там, где светло
    d = np.zeros((H, W), np.float32); t = f / FPS
    for x, y, r, vx, vy, ph in P:
        X, Y = (x + vx * t + 9 * math.sin(t * .5 + ph)) % W, (y + vy * t + 6 * math.sin(t * .4 + ph * 2)) % H; x0, y0 = int(X) - 5, int(Y) - 5
        if x0 < 0 or y0 < 0 or x0 + 11 > W or y0 + 11 > H: continue
        q = np.exp(-((xx[y0:y0 + 11, x0:x0 + 11] - X) ** 2 + (yy[y0:y0 + 11, x0:x0 + 11] - Y) ** 2) / (r * r * 1.6)); d[y0:y0 + 11, x0:x0 + 11] += q * (.55 + .45 * math.sin(t * .9 + ph))
    L = blur(a, 40).mean(2); return a + (d * (L * 1.5 + .02) * k)[..., None] * np.array(warm, np.float32)
FADE = {'end1': lambda f: 1., 'end2': lambda f: 1 - sm(424, 431, f), 'end3a': lambda f: 1., 'end3b': lambda f: 1 - sm(250, 258, f)}[who]
KD = {'end1': (.55, (1., .86, .66)), 'end2': (.5, (.8, .88, 1.)), 'end3a': (.4, (.8, .88, 1.)), 'end3b': (0, (1, 1, 1))}[who]
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-an', '-c:v', 'libx264', '-profile:v', 'high', '-level', '3.1', '-pix_fmt', 'yuv420p', '-preset', 'slow', '-crf', '26', '-g', '24', '-threads', '2', '-movflags', '+faststart', out], stdin=subprocess.PIPE); shots = os.environ.get('SHOT', '').split(','); n = 0
TONE = {'end1': (1.05, .92), 'end2': (1.3, .8), 'end3a': (1.1, .88), 'end3b': (1.1, .9)}[who]  # тёмные сцены чуть светлее: на телефоне иначе не разглядеть
def emit(f, a):
    global n
    a = np.clip(a, 0, 1) ** TONE[1] * TONE[0]
    hi = np.clip(a - .62, 0, 1); bk = .5 if who == 'end1' else 1.; a = a + blur(hi, 5) * .55 * bk + blur(hi, 22) * .7 * bk
    if KD[0]: a = dust(a, f, *KD)
    m_ = a.max(2, keepdims=True); a = a * np.where(m_ > .7, (.7 + .29 * (1 - np.exp(-(m_ - .7) / .34))) / np.maximum(m_, .01), 1)  # светлое не выгорает добела
    a = a * vig * FADE(f); a = a + G[f % 6] * (.028 + .045 * a.mean(2, keepdims=True)) * min(1, FADE(f) * 3); b = (np.clip(a, 0, 1) * 255).astype(np.uint8); p.stdin.write(b.tobytes()); n += 1
    if str(f) in shots: Image.fromarray(b).save(f'{os.path.dirname(src.rstrip("/"))}/post_{who}_{f:04d}.png')
if who != 'end3b':
    last = None
    for f, a in frames():
        if f >= N: break
        emit(f, a); last = a
    while n < N: emit(n, last)
else:  # полёт: ближние кадры уменьшаем, звёзды рисуем по настоящей проекции
    D = {int(k): v for k, v in json.load(open(os.path.dirname(src.rstrip('/')) + '/end3b_dist.json')).items()}; FL = H * 23 / 36; r = np.random.default_rng(12); col = np.array([[.86, .9, 1], [.75, .84, 1], [1, .94, .84]], np.float32); ST = [(r.uniform(-1, 1) * 420, r.uniform(-1, 1) * 620, r.uniform(-650, 860), r.uniform(.6, 1.9), r.integers(3), r.random() * 6) for _ in range(900)]; ST = [s for s in ST if abs(s[0]) > 5 or abs(s[1]) > 6]
    near = [f for f in have if D[f] < 60]; near.sort(key=lambda f: f); cx, cy = W / 2, H / 2
    from functools import lru_cache
    img = lru_cache(6)(rd)
    def shrink(f, k):  # кадр f, уменьшенный в k раз вокруг центра
        q = Image.fromarray((img(f) * 255).astype(np.uint8)); w, h = max(1, round(W * k)), max(1, round(H * k)); o = Image.new('RGB', (W, H)); o.paste(q.resize((w, h), 1), (round(cx - w / 2), round(cy - h / 2))); return np.asarray(o, np.float32) / 255
    def room(f):
        d = D[f]
        if d > 60: return None
        L = [g for g in near if g <= f]; R = [g for g in near if g >= f]
        if not L: return shrink(R[0], D[R[0]] / d)
        if not R or L[-1] == f: return img(L[-1])
        a, b = L[-1], R[0]; u = (f - a) / (b - a); B = shrink(b, D[b] / d); q = Image.fromarray((img(a) * 255).astype(np.uint8)); k = D[a] / d; w, h = round(W / k), round(H / k); A = np.asarray(q.crop((int(cx - w / 2), int(cy - h / 2), int(cx + w / 2), int(cy + h / 2))).resize((W, H), 1), np.float32) / 255; return A * (1 - u) + B * u
    mid = {}
    for i, a in enumerate(near[:-1]):
        b = near[i + 1]
        if a >= 164 and b - a > 1: mid.update({a + j + 1: m for j, m in enumerate(flow_between(a, b, b - a))})
    for f in range(N):
        d = D[f]; a = np.zeros((H, W, 3), np.float32); glowk = 1 - sm(14, 3.2, -d) if False else min(1, max(0, (d - 5) / 25)); m = mid.get(f); m = room(f) if m is None else m
        if m is not None: a += m
        for x, y, z, s, c, ph in ST:  # z — к камере
            q = d - z
            if q < 2: continue
            X, Y = cx + x / q * FL, cy - y / q * FL
            if not (6 < X < W - 7 and 6 < Y < H - 7): continue
            b = min(1.2, s * (.5 + 60 / (q + 60))) * (.88 + .12 * math.sin(f * .1 + ph)); R_ = .75 + .5 * s * min(1.6, 90 / (q + 40)); x0, y0 = int(X) - 6, int(Y) - 6; g = np.exp(-((xx[y0:y0 + 13, x0:x0 + 13] - X) ** 2 + (yy[y0:y0 + 13, x0:x0 + 13] - Y) ** 2) / (2 * R_ * R_)); a[y0:y0 + 13, x0:x0 + 13] += g[..., None] * col[c] * b
        if glowk > 0:  # издалека — точка света
            w = 3 * FL / d; s1 = max(1.5, w * .4); g = np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * s1 * s1)) * min(1, 6 / max(1, w)) + .22 * np.exp(-((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * (s1 * 7 + 8) ** 2)); a += (g * glowk)[..., None] * np.array([1, .74, .42], np.float32)
        emit(f, a)
p.stdin.close(); p.wait(); print(out, n, 'кадров', os.path.getsize(out) // 1024, 'КБ')
