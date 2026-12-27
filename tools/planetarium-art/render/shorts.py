# Короткие испуги. python shorts.py lensL|lensK|behindL|behindK|snap варианты ширина сэмплы
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, blows, booth, rooms; from booth import *; from figs import *
WHAT, FR, PX, SPP = sys.argv[1], [int(x) for x in sys.argv[2].split(',')], int(sys.argv[3]), int(sys.argv[4]); BL = os.path.realpath(os.path.dirname(os.path.abspath(__file__)) + '/../bl'); HERE = BL; WHO = WHAT
src = open(BL + '/clip.py').read().split('\n'); take = []; on = False
for l in src:
    if l.startswith(('def gaussian_filter', 'def figure')): on = True
    elif l and not l.startswith(' '): on = False
    if on: take.append(l)
exec('\n'.join(take).replace('nx = 220', 'nx = 340')); ID = WHAT[-1]
hotL = lambda R, G_, B: np.clip((np.minimum(R, G_) - .62) * 3.4, 0, 1); hotK = lambda R, G_, B: np.clip((R - .5) * 2.4, 0, 1) * np.clip((R - 1.5 * B) * 2, 0, 1)
FIG = {'L': (1.46, .5, 338, 291, hotL), 'K': (2.9, .62, 508, 290, hotK)}; RX, RY, RZ = (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y')), (lambda a: Matrix.Rotation(a, 4, 'Z'))
def camera(p, to, lens, w, h, roll=0., f=None, stop=4.):
    S = bpy.context.scene; c = D.cameras.new('c'); c.sensor_width = 36; c.sensor_fit = 'HORIZONTAL' if w > h else 'VERTICAL'; c.sensor_height = 36; c.lens = lens; c.clip_start = .01; o = D.objects.new('c', c); S.collection.objects.link(o); o.location = V(*p); q = (V(*to) - V(*p)).to_track_quat('-Z', 'Y'); o.rotation_mode = 'QUATERNION'; from mathutils import Quaternion; o.rotation_quaternion = q @ Quaternion((0, 0, 1), roll); S.camera = o
    if f: c.dof.use_dof = True; c.dof.focus_distance = f; c.dof.aperture_fstop = stop
    S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = w, h, 100; S.cycles.transparent_max_bounces = 24; S.cycles.max_bounces = 5; return o
DIR = os.environ.get('OUT', 'shorts')
def out(n, ex): os.makedirs(f'{BL}/clip/{DIR}', exist_ok=True); render(f'{BL}/clip/{DIR}/{WHAT}_{n}.png', SPP, None, None, ex, False)
if WHAT.startswith('lens'):  # коридорная камера, в неё смотрят в упор
    kit.reset(); kit.MESS = 1.9; r = random.Random(9 if ID == 'K' else 5); layer('base'); XW, ZW, YC = 1.5, 6.5, 2.8; wl = lambda s: wall('#5f665c', '#3b4640', 1.15, .8, 1., s, '#4b3a26', YC)
    quad([(-XW, 0, ZW), (XW, 0, ZW), (XW, YC, ZW), (-XW, YC, ZW)], wl(4.)); quad([(-XW, 0, -.6), (-XW, 0, ZW), (-XW, YC, ZW), (-XW, YC, -.6)], wl(7.)); quad([(XW, 0, ZW), (XW, 0, -.6), (XW, YC, -.6), (XW, YC, ZW)], wl(11.)); quad([(-XW, YC, ZW), (XW, YC, ZW), (XW, YC, -.6), (-XW, YC, -.6)], ceiling('#565c58', 5.)); quad([(-XW, 0, -.6), (XW, 0, -.6), (XW, 0, ZW), (-XW, 0, ZW)], floor('tile', '#45443d', '#282b2a', .5, .9, 2.))
    blows.ruin(-1.4, 1.4, .9, 6.2, YC, 3, spots=9, wires=7, slabs=5); mt = metal('#3a3f3c', .9, .5, seed=3.); [cyl((x, YC - .12, -.5), (x, YC - .12, ZW), k, mt) for x, k in ((-1.28, .06), (-1.1, .035), (1.3, .05))]
    o, amb, ey, _ = figure(f'{RIG}{ID}.png', f'{RIG}../depth/{ID}.npy', *FIG[ID]); amb.default_value = .03; [setattr(m.node_tree.nodes['Principled BSDF'].inputs['Roughness'], 'default_value', .4) for m in D.materials if m.name.startswith('fig')]
    light('SPOT', (.14, 2.02, -.12), '#dfe8e2', 13 if ID == 'L' else 20, .03, to=(0, 1.86, 1.), spot=1.5, blend=.9, gloss=True); light('AREA', (0, 2.6, 4.6), '#8fb0c8', 60, .6, to=(0, .4, 4.2), gloss=True); light('AREA', (.7, 2.3, 1.7), '#9fc0d8', 16, .4, to=(0, 1.8, .7), gloss=True); world('#18222a', .03); c = camera((0, 1.92, 0), (0, 1.86, 1), 19, PX, round(PX * .75), .05, .5, 7.)
    for n in FR:
        d, x, y, ro, pi_, e = {'L': [(.5, .03, 1.87, .10, .06, 1.6), (.36, -.015, 1.89, -.16, .1, 2.2), (.26, .01, 1.905, -.3, .12, 2.8)], 'K': [(.8, .05, 1.82, .08, .1, 1.3), (.6, -.03, 1.85, -.1, .16, 1.8), (.45, .0, 1.87, -.2, .2, 2.4)]}[ID][n]; ey.default_value = e; o.location = V(x, y, d + .24); o.rotation_mode = 'XYZ'; o.rotation_euler = (pi_, ro, 0); out(n, .55)
elif WHAT.startswith('behind'):  # тёмное стекло: за креслом кто-то стоит
    booth.build(True); S = bpy.context.scene; [setattr(o, 'hide_render', True) for n in ('slabL', 'slabR') for o in Set.all.get(n, [])]
    layer('back'); W = wall('#66747a', '#2f5450', 1.3, .6, .8, 9., '#9a7d48', 3.)
    for o in list(D.objects):  # задняя стена отодвигается: за спиной есть место
        if o.type == 'MESH' and o.name in {q.name for q in Set.all['wall']} and len(o.data.vertices) and max((o.matrix_world @ v.co).y for v in o.data.vertices) < -1.1: o.hide_render = True
    box(-2.5, 0, -3.2, 2.5, 3, -3.1, W, 0); box(-2.5, 3, -3.2, 2.5, 3.1, -1.2, ceiling('#3f484a', 3.), 0); box(-2.5, -.1, -3.2, 2.5, 0, -1.2, floor('wood', '#4a2f1a', '#2f1c0e', wet=.4), 0); [box(s * 2.45 - .06, 0, -3.2, s * 2.45 + .06, 3, -1.1, W, 0) for s in (-1, 1)]; blows.ruin(-2.2, 2.2, -3.1, -1.4, 3., 7, spots=8, wires=5, slabs=2)
    le = plain('#2e120e', .36, 0, .35, .6, .3); st = metal('#3a4044', .6, .5); rooms.cushion(-.29, .56, -.36, .29, 1.27, -.22, le, 3, .014); rooms.cushion(-.28, .42, -.3, .28, .56, .26, le, 5, .014); cyl((0, 0, .05), (0, 0, .44), .035, st)
    for s in (-1, 1): rooms.cushion(s * .35 - .045, .72, -.26, s * .35 + .045, .79, .16, le, 7, .006); cyl((s * .35, -.06, .48), (s * .35, -.06, .73), .016, st)
    o, amb, ey, _ = figure(f'{RIG}{ID}.png', f'{RIG}../depth/{ID}.npy', *FIG[ID]); amb.default_value = .02; ey.default_value = 6 if ID == 'L' else 4.5; o.rotation_mode = 'XYZ'; o.rotation_euler = (.1, -.14, pi * 0); y = 1.68 if ID == 'L' else 1.42; o.location = V(.16 if ID == 'L' else .1, y, -.62 if ID == 'L' else -.8); o.rotation_euler = (-.16, .16, pi)
    light('AREA', (-1.3, 2.6, -2.6), '#86a4e0', 34, .6, to=(.2, 1.3, -1.1), gloss=True); light('AREA', (1.7, 2.2, -2.4), '#6f8fd0', 26, .5, to=(.3, 1.2, -1.1), gloss=True); light('POINT', (-.35, 1.1, .5), '#ffb365', 5, .06); world('#1a2947', .04); camera((0, 1.4, 1.35), (.06, 1.36, -1.2), 27, PX, round(PX * 16 / 9), 0, 2.5, 4.); out(0, .7)
else:  # линза Спутника в упор: кольца, стёкла, лепестки затвора
    kit.reset(); kit.MESS = 1.2; layer('base'); bm = metal('#23282c', .5, .42, seed=4.); br = brass(.35, '#a8823c', .35, .8); bk = plain('#050607', .55, 0, .08, .3); hs = metal('#5a6064', .75, .4, seed=8., gloss=.4); A = (0, 0, -1)
    lathe([(1.35 * sin(t_), 1.35 * cos(t_) - 1.25) for t_ in [.55 + i * .06 for i in range(20)]], hs, (0, 0, .3), A, 128); lathe([(.52, -.02), (.52, -.7)], bk, (0, 0, .3), A, 96); [lathe([(r0, h), (r0, h + t_), (r1, h + t_), (r1, h)], m, (0, 0, .3), A, 160) for r0, r1, h, t_, m in ((.74, .86, -.06, .1, hs), (.66, .75, -.05, .16, bm), (.6, .665, -.05, .2, br), (.535, .605, -.1, .2, bk))]
    [lathe([(.53 - i * .011, -.02 - i * .035), (.52 - i * .011, -.02 - i * .035), (.51 - i * .011, -.055 - i * .035), (.53 - i * .011, -.055 - i * .035)], bk, (0, 0, .3), A, 128) for i in range(9)]
    r = random.Random(3); [lathe([(0, .02), (.012, .018), (.02, 0)], br, (cos(a) * .705, sin(a) * .705, .19), A, 16) for a in [i * pi / 8 + .1 for i in range(16)]]; [box(cos(a) * .635 - .004, sin(a) * .635 - .004, .092, cos(a) * .635 + .004, sin(a) * .635 + .004, .1, bk, .001) for a in [i * pi / 45 for i in range(90)]]
    [text(s, (cos(a) * .565, sin(a) * .565, .195), .05, plain('#c8b890', .5), .002) for s, a in (('2', 2.2), ('2,8', 1.9), ('4', 1.6), ('5,6', 1.3), ('8', 1.0), ('11', .7))]
    for R_, z, b, col in ((.52, .24, .13, '#c4b0ff'), (.4, .5, .1, '#a8d0ff')): n_ = 20; lathe([(R_ * i / n_, b * (1 - (i / n_) ** 2)) for i in range(n_ + 1)] + [(R_ * i / n_, -.02 - b * .3 * (1 - (i / n_) ** 2)) for i in range(n_, -1, -1)], realglass(.01, col), (0, 0, z), A, 128).visible_shadow = False
    BLD = []
    for i in range(9):
        a = i * 2 * pi / 9; P = []; m_ = metal(('#59626a', '#4c545b', '#666f76')[i % 3], .55, .5, seed=i * 1.7, gloss=.3); m_.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = .15; [m_.node_tree.links.remove(l_) for l_ in list(m_.node_tree.links) if l_.to_socket == m_.node_tree.nodes['Principled BSDF'].inputs['Metallic']]
        N = 25; P = [(.676 * cos(-.35 + 2.02 * j / (N - 1)), .676 * sin(-.35 + 2.02 * j / (N - 1))) for j in range(N)] + [(.4 * cos(1.67 - 2.02 * j / (N - 1)), .4 * sin(1.67 - 2.02 * j / (N - 1))) for j in range(N)]; Q = 2 * N
        z_ = .68; TL = .07; quads_ = [(j, j + 1, Q - 2 - j, Q - 1 - j) for j in range(N - 1)]
        o = mesh([V(x, y, z_ + TL * y) for x, y in P] + [V(x, y, z_ + TL * y + .0012) for x, y in P], quads_ + [tuple(q + Q for q in f_)[::-1] for f_ in quads_] + [(j, (j + 1) % Q, (j + 1) % Q + Q, j + Q) for j in range(Q)], m_); BLD.append((o, a))
        ed_ = [(R__ * cos(-.35 + 2.02 * j / (N - 1)), R__ * sin(-.35 + 2.02 * j / (N - 1))) for R__ in (.4, .409) for j in range(N)]; BLD.append((mesh([V(x, y, z_ + TL * y - .0008) for x, y in ed_], [(j, j + 1, N + j + 1, N + j) for j in range(N - 1)], plain('#8f999e', .4)), a))
    lathe([(0, 0), (.5, 0)], plain('#020203', .9, 0, 0, 0), (0, 0, .9), A, 64); red = ball((0, 0, .86), .065, glow('#ff5a22', 9), seg=24)
    [strand(r.uniform(-.7, .7), r.uniform(.2, .75), .16 + r.uniform(-.04, .02), r.choice((.1, .2, .35, .5)), r.uniform(.006, .015)) for _ in range(26)]; [blob((r.uniform(-.7, .7), r.uniform(.68, .9), .2), .07, 7, i, (1.3, .5, .4)) for i in range(7)]
    [light('POINT', (cos(a_) * .37, sin(a_) * .37, .5), c_, w_, .04, gloss=False) for a_, c_, w_ in ((2.2, '#c8d8ff', 3), (-.7, '#ffa060', 2.6), (.5, '#9fb8ff', 1), (-2.3, '#ff8a50', 1.2))]; [setattr(o_, 'visible_transmission', False) for o_ in D.objects if o_.type == 'LIGHT']; light('POINT', (0, 0, .84), '#ff4a1c', .8, .04); LS = [light('AREA', (-.9, 1.1, -1.0), '#cfdcf0', 26, .5, to=(0, 0, .3), gloss=True), light('AREA', (1.2, -.3, -.7), '#ffb878', 9, .35, to=(0, 0, .3), gloss=True), light('AREA', (.2, .5, -1.5), '#9db8e8', 1.4, .5, to=(0, 0, .4), gloss=True)]; [setattr(l_.data, 'shape', 'DISK') for l_ in LS]; world('#101820', .05); camera((0, .03, -.98), (0, 0, .4), 26, PX, round(PX * 16 / 9), .06, 1.32, 5.)
    for n in FR:
        k = (0., .6, 1.)[n]
        for o, a in BLD: o.matrix_world = RY(-a) @ Matrix.Translation(V(.65, 0, 0)) @ RY(-(.02 + .645 * k)) @ Matrix.Translation(V(-.65, 0, 0))
        red.hide_render = k > .9; out(n, .9)
print('ГОТОВО', flush=True)
