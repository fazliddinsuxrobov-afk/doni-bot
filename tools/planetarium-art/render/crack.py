# трещины на объективе отдельной картинкой
import os, random, numpy as np; from PIL import Image, ImageDraw, ImageFilter
W, H = 720, 1280
def crack(seed, x, y, n, far, k=1.):  # трещины на объективе: тёмная кромка, светлый скол, матовые осколки
    q = random.Random(seed); im = Image.new('RGBA', (W * 2, H * 2), (0, 0, 0, 0)); d = ImageDraw.Draw(im); x, y = x * 2, y * 2; rays = []
    for i in range(n):
        a = i / n * 6.283 + q.uniform(-.2, .2); px, py = x, y; P = [(px, py)]; L = far * 2 * (.3 + q.random() ** 1.4 * .9); s = 0
        while s < L: st = q.uniform(18, 74); a += q.gauss(0, .06) + (q.random() < .18) * q.uniform(-.4, .4); px += np.cos(a) * st; py += np.sin(a) * st; s += st; P.append((px, py))
        rays.append(P)
        if q.random() < .7 and len(P) > 4:
            j = q.randrange(2, len(P) - 1); b = a + q.choice((-1, 1)) * q.uniform(.5, 1.1); px, py = P[j]; Q = [(px, py)]
            for _ in range(q.randint(2, 6)): st = q.uniform(16, 50); b += q.gauss(0, .07); px += np.cos(b) * st; py += np.sin(b) * st; Q.append((px, py))
            rays.append(Q)
    for i in range(n * 2):
        A, C = rays[q.randrange(len(rays))], rays[q.randrange(len(rays))]; j = q.randrange(1, 4)
        if len(A) > j + 1 and len(C) > j + 1 and (A[j][0] - C[j][0]) ** 2 + (A[j][1] - C[j][1]) ** 2 < 190 ** 2: d.polygon([A[j], A[j + 1], C[j + 1], C[j]], fill=(200, 218, 230, q.randint(8, 30))); rays.append([A[j], C[j]])
    for P in rays:
        for j in range(len(P) - 1): t = 1 - j / len(P); w = max(1, round(5 * t * k)); d.line([(P[j][0] + 3, P[j][1] + 3), (P[j + 1][0] + 3, P[j + 1][1] + 3)], fill=(0, 0, 0, int(200 * t + 30)), width=w + 2); d.line([P[j], P[j + 1]], fill=(205, 224, 238, int(190 * t + 40)), width=w)
    for _ in range(26): a = q.random() * 6.3; R = q.random() ** 2 * 60; s = q.uniform(4, 15); px, py = x + np.cos(a) * R, y + np.sin(a) * R; d.polygon([(px + q.uniform(-s, s), py + q.uniform(-s, s)) for _ in range(3)], fill=(225, 238, 246, q.randint(60, 170)))
    return im.resize((W, H), 1)
im = Image.alpha_composite(crack(33, W * .8, H * .13, 13, 560, .8), crack(21, W * .12, H * .8, 9, 420, .7))
im.save(os.path.dirname(os.path.abspath(__file__)) + '/../../../webapp/games/planetarium/img/set/crack.webp', quality=72, alpha_quality=70, method=6)
