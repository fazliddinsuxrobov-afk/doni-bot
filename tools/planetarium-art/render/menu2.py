# Фон меню: грязная стена в чёрной жиже, из темноты смотрит Луноход. python menu2.py 0,1,2 ширина сэмплы
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, blows, numpy as np
from kit import *
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); WHO = 'menu'; PX, SPP = int(sys.argv[2]), int(sys.argv[3])
src = open(HERE + '/clip.py').read().split('\n'); take = []; on = False
for l in src:
    if l.startswith(('def gaussian_filter', 'def figure')): on = True
    elif l and not l.startswith(' '): on = False
    if on: take.append(l)
exec('\n'.join(take))
kit.reset(); kit.MESS = 1.9; r = random.Random(12); layer('base')
W = 2.05; quad([(-2.6, 0, W), (2.6, 0, W), (2.6, 3.4, W), (-2.6, 3.4, W)], wall('#5b6058', '#3b423c', 1.12, .8, 1., 4., '#4b3a26', 3.0))
for x, k in ((-1.02, .05), (1.12, .07)): cyl((x, 0, W - .1), (x, 3.4, W - .1), k, metal('#3a3f3c', .9, .5, seed=x + 3))
box(-2.6, 2.44, W - .16, 2.6, 2.6, W, metal('#30353a', .9, .5, seed=2.), .01); bk = plain('#08090a', .5, 0, .2, .6)
for i in range(9): x = r.uniform(-1.2, 1.2); tube([(x, 2.7, W - .2), (x + r.uniform(-.1, .1), 2.2, W - .24), (x + r.uniform(-.3, .3), 1.9 - r.random() * .5, W - .2)], r.uniform(.007, .014), bk, 2)
# жижа: по стене, с балки и у самого объектива
for i in range(120): x = r.choice((-.85, -.55, -.15, .3, .62, .9)) + r.gauss(0, .09); strand(x, 2.46, W - .1 - r.random() * .1, r.choice((.15, .3, .6, 1., 1.5)) * r.uniform(.6, 1.2), r.uniform(.006, .02))
for x in (-.85, -.55, -.15, .3, .62, .9): blob((x, 2.47, W - .14), .1, 9, x, (1.3, .5, .5))
for i in range(46):
    x = (r.uniform(-.42, .42)) ; x = x + (.12 if x > 0 else -.1); strand(x, 2.02 + r.random() * .03, .62 + r.uniform(-.08, .1), (.1 + abs(x) * .55) * r.uniform(.4, 1.35), r.uniform(.004, .011))
for x in (-.44, -.3, -.12, .1, .26, .4, .5): blob((x, 2.05, .62), .05, 8, x + 9, (1.4, .45, .6))
fig, amb, ey, G = figure(HERE + '/../rig/L.png', HERE + '/../depth/L.npy', 1.42, .5, 334, 291, lambda R, G_, B: np.clip((np.minimum(R, G_) - .62) * 3.4, 0, 1)); k = G[0]
fig.shape_key_add(name='b'); K = fig.shape_key_add(name='tilt'); a = .3; NX, NY = 336, 392
for i, v in enumerate(fig.data.vertices):
    px, py = v.co.x / k + 334, 291 - v.co.z / k; w = 1 if (px - 334) ** 2 + (py - 291) ** 2 < 104 ** 2 else max(0, 1 - (((px - 334) ** 2 + (py - 291) ** 2) ** .5 - 104) / 40)
    if px > 455: w = 0
    dx, dy = px - NX, py - NY; qx, qy = dx * cos(a * w) - dy * sin(a * w), dx * sin(a * w) + dy * cos(a * w); K.data[i].co = v.co + Vector(((qx - dx) * k, -.03 * w, -(qy - dy) * k))
P = V(.115, 1.6, 1.2); fig.rotation_euler = (0, 0, 0); fig.rotation_mode = 'XYZ'
# жижа на самом персонаже
layer('goo'); H = lambda px, py, dz=0: (P.x + (px - 334) * k, P.z + (291 - py) * k, P.y - .13 + dz)
for i in range(20): px = r.uniform(262, 406); py = 291 + max(0, 96 ** 2 - (px - 334) ** 2) ** .5 - 6; blows.drip(H(px, py, .02), r.choice((.03, .06, .1, .17)) * r.uniform(.6, 1.3), r.uniform(.003, .008))
for i in range(24): px = r.uniform(262, 420); blows.drip(H(px, r.uniform(420, 480), .07), r.choice((.04, .1, .2, .3)) * r.uniform(.6, 1.3), r.uniform(.003, .008))
# свет
light('AREA', (1.5, 2.5, 1.0), '#9db4b0', 34, .5, to=(.1, 1.3, W), gloss=True); light('AREA', (-1.3, 2.3, .9), '#6f8f9a', 9, .5, to=(-.5, 1.4, W), gloss=True)
light('AREA', (.95, 1.95, .75), '#bcd0d8', 5.5, .25, to=(.2, 1.6, 1.16), gloss=True); light('AREA', (-.75, 1.5, 1.5), '#7f9fc0', 5, .25, to=(.1, 1.6, 1.16), gloss=True); warm = light('POINT', (.2, 1.6, .82), '#ff9a48', .5, .05); light('AREA', (0, 2.35, .1), '#a7bcc0', 1.6, .5, to=(0, 1.95, .62), gloss=True)
world('#1a2422', .02); S = bpy.context.scene; c = D.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = 29; o = D.objects.new('c', c); S.collection.objects.link(o); o.location = V(0, 1.42, 0); o.rotation_euler = (V(0, 1.44, 1) - V(0, 1.42, 0)).to_track_quat('-Z', 'Y').to_euler(); S.camera = o
c.dof.use_dof = True; c.dof.focus_distance = 1.1; c.dof.aperture_fstop = 3.4; S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S.cycles.transparent_max_bounces = 24
STATE = {0: (0, .32, 5, .45, (0, 0, 0)), 1: (1, .5, 9, .9, (-.015, -.01, -.07)), 2: (.35, .03, .0, 0, (0, 0, 0))}  # наклон, рисунок, нить, тёплый свет, сдвиг
for n in map(int, sys.argv[1].split(',')):
    t, a, e, w, d = STATE[n]; K.value = t; amb.default_value = a; ey.default_value = e; warm.data.energy = w; fig.location = P + V(*d)
    for g in Set.all['goo']: g.location = g.location
    render(f'{HERE}/clip/menu_{n}.png', SPP, None, None, .55, False); print('кадр', n, flush=True)
print('ГОТОВО', flush=True)
