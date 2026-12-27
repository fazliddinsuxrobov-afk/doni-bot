# Гость в проёме. python door3.py L|K on|off позы масштаб сэмплы   поза = номер*2 + вдох(0/1); 4 — у окошка закрытой створки
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, blows, booth, rooms; from booth import *; from figs import *
ID, MODE, FR, SC, SPP = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3].split(',')], float(sys.argv[4]), int(sys.argv[5]); OUT = sys.argv[6] if len(sys.argv) > 6 else 'door'
BL = os.path.realpath(os.path.dirname(os.path.abspath(__file__)) + '/../bl'); HERE = BL; WHO = f'door{ID}{MODE}'; lamp = MODE == 'on'
src = open(BL + '/clip.py').read().split('\n'); take = []; on = False
for l in src:
    if l.startswith(('def gaussian_filter', 'def figure')): on = True
    elif l and not l.startswith(' '): on = False
    if on: take.append(l)
exec('\n'.join(take).replace('nx = 220', 'nx = 320'))
hotL = lambda R, G_, B: np.clip((np.minimum(R, G_) - .62) * 3.4, 0, 1); hotK = lambda R, G_, B: np.clip((R - .5) * 2.4, 0, 1) * np.clip((R - 1.5 * B) * 2, 0, 1)
FIG = {'L': (1.46 * 1.3, .62, 338, 291, hotL), 'K': (2.9, .66, 508, 290, hotK)}[ID]; RX, RY, RZ = (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y')), (lambda a: Matrix.Rotation(a, 4, 'Z'))
booth.build(lamp); S = bpy.context.scene; booth.cam(SC)
keep = {'gap'}; o, amb, ey, _ = figure(f'{RIG}{ID}.png', f'{RIG}../depth/{ID}.npy', *FIG)
col = D.collections.new('guest'); col.objects.link(o)
def only(l, free=False):  # free: косяк двери не отрезает свет
    l.light_linking.receiver_collection = col
    if free: l.light_linking.blocker_collection = col
    return l
# лампа из комнаты достаёт до лица снизу и сбоку, коридор светит в спину и даёт кант
if lamp: key_ = only(light('AREA', (-.5, 1.05, 1.35), '#ffb872', 1, .22, to=(-2.6, 1.5, 2.9), gloss=True), True)
else: key_ = only(light('AREA', (-.6, 2.3, 1.2), '#6f95e0', 1, .5, to=(-2.6, 1.5, 2.9), gloss=True), True)
rimA = only(light('AREA', (-3.85, 2.75, 3.2), '#a8cbe0', 26 if lamp else 15, .35, to=(-2.9, 1.5, 3.2), gloss=True)); rimB = only(light('AREA', (-2.6, 2.6, 4.3), '#8fb6d8', 20 if lamp else 12, .35, to=(-2.8, 1.4, 3.1), gloss=True))
# ровный свет вдоль взгляда: без него тело пропадает в черноте; и отблеск на мокром полу
fill = only(light('AREA', (-.35, 1.25, .25), '#ffc490' if lamp else '#7fa2e4', 1, .3, to=(-2.8, 1.1, 3.1), gloss=True), True); low = only(light('AREA', (-2.9, .25, 2.2), '#9cc0d4', 5 if lamp else 3, .4, to=(-3.0, 1.0, 3.3), gloss=False)); light('AREA', (-3.7, 1.7, 4.1), '#9dbcc6', 9 if lamp else 5, .4, to=(-2.9, 0, 3.0), gloss=True)
# где лицо (от двери вглубь d, вбок s вдоль проёма, высота), наклоны, свет в глаза, ключевой свет
POSE = {'L': [(1.25, .26, 1.66, .10, .02, 1.5, 5), (.82, .05, 1.72, -.05, .05, 1.8, 8), (.42, -.03, 1.76, .17, .10, 2.3, 11), (.06, .0, 1.70, -.24, .20, 3.0, 14), (.26, .0, 1.50, .05, .04, 2.2, 11)],
        'K': [(1.3, .2, .62, .12, .0, 1.4, 7), (.85, -.05, .92, -.10, .08, 1.7, 10), (.45, .04, 1.28, .14, .16, 2.1, 14), (.08, -.01, 1.56, -.2, .26, 2.8, 18), (.3, .0, 1.5, .06, .05, 2.1, 14)]}[ID]
if ID == 'K':  # под головой — столб из проводов до пола: поднимается вся, а не одна голова
    layer('body'); r = random.Random(21); Wr = wires(); sl = slime(); ru = metal('#2c211b', .95, .55, seed=8.); ball((.02, -.34, .34), .4, plain('#050506', .3, 0, .3, .3, .6), (1.15, 1.0, .8), 40)
    lathe([(.0, -.1), (.36, -.12), (.33, -.5), (.27, -.9), (.3, -1.3), (.42, -1.75)], plain('#060607', .35, 0, .25, .35, .6), (.02, 0, .36), (0, 1, 0), 40)
    for i in range(210):
        a = r.uniform(-1.5, 1.5); q = r.uniform(.8, 1.15); x, z = sin(a) * .42 * q, .3 - cos(a) * .36 * q; t = r.uniform(-.12, .12); e = r.uniform(.8, 1.9)
        rope_along([(x * 1.1, r.uniform(-.16, .1), z + .06), (x * 1.02 + t * .3, -.45, z), (x * .8 + t, -.95, z + .04), (x * .85 + t * 1.6, -1.35, z), (x * e + t * 2, -1.8, z - .1 * e)], (r.uniform(.009, .021), r.uniform(.006, .013)), Wr[i % 4])
    for i in range(44): a = r.uniform(-1.4, 1.4); strand(sin(a) * .42, r.uniform(-.5, -.12), .27 - cos(a) * .38, r.choice((.1, .2, .35, .55)), r.uniform(.004, .011))
    for s_ in (-1, 1):  # железные рёбра
        for i in range(6): y = -.5 - i * .15; rope_along([(s_ * .02, y + .05, .62), (s_ * .3, y, .3), (s_ * .24, y - .05, -.02), (s_ * .07, y - .07, -.1)], (.016, .009), ru)
    bd = clump('body'); bd.parent = o; col.objects.link(bd); keep.add('body')
os.makedirs(f'{BL}/clip/{OUT}', exist_ok=True); C = V(0, 1.42, 0); ax = Vector((-2.24, 0, 2.465)); u = ax.normalized(); w = Vector((u.z, 0, -u.x))  # w — вправо по экрану
F = lambda x0, y0, x1, y1: ((x0 + 140) / RW, 1 - y1 / H, (x1 + 140) / RW, 1 - y0 / H)
for f in FR:
    p = f'{BL}/clip/{OUT}/{ID}_{MODE}_{f}.png'
    if os.path.exists(p): continue
    d, s, y, ro, pi_, e, kw = POSE[f // 2]; b = f % 2; d -= .022 * b; y += .011 * b; ro += .012 * b
    q = ax + u * d + w * s; yaw = math.atan2(-q.x, q.z); o.matrix_world = Matrix.Translation(V(q.x, y, q.z)) @ RZ(yaw) @ RX(pi_) @ RY(ro); ey.default_value = e * (1 if lamp else .8); amb.default_value = .02 if lamp else .035; key_.data.energy = kw * (1 if lamp else .32); fill.data.energy = kw * (1.0 if lamp else .8); render(p, SPP, keep, F(46, 328, 228, 832), .72 if lamp else 1.2, False)
print('ГОТОВО', flush=True)
