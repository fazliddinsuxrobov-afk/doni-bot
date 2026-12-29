# Скример Кометы «Под стол». Blender -b -P comet.py -- кадры ширина сэмплы
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../render')
import booth; from props import *; from rig import *; from mathutils import Quaternion
AV = sys.argv[sys.argv.index('--') + 1:]; FR, PX, SPP = AV[0], int(AV[1]), int(AV[2]); t0 = time.time(); N = 88; T30 = 1.25; K_ = .62; ROOM = HERE + '/room_c.blend'
if not os.path.exists(ROOM):
    booth.build(False); S0 = bpy.context.scene; [D.objects.remove(o) for o in list(S0.objects) if o.type in ('LIGHT', 'CAMERA')]; [setattr(o, 'hide_render', True) for n in ('slabL', 'slabR') for o in Set.all.get(n, [])]; bpy.context.view_layer.update()
    for o in list(Set.all['desk']):  # под столешницей посередине пусто: место для ног
        c = [o.matrix_world @ Vector(v) for v in o.bound_box]; lo, hi = [min(p[i] for p in c) for i in range(3)], [max(p[i] for p in c) for i in range(3)]
        if hi[2] < .755 and (abs((lo[0] + hi[0]) / 2) < .99 or hi[0] - lo[0] > 2.5) and not (lo[2] > .70): Set.all['desk'].remove(o); D.objects.remove(o)
    layer('hole'); wd = wood('#49301a', '#22160d', 1, .1, .9); T.pos = T.obj; q = random.Random(8); rb = plain('#0a0a0b', .35, 0, .1, .5)
    for s in (-1, 1): box(min(s * .97, s * 1.75), 0, .86, max(s * .97, s * 1.75), .70, 1.73, wd, .004); [box(min(s * .955, s * .972), .06 + i * .16, .88, max(s * .955, s * .972), .2 + i * .16, 1.7, wd, .003) for i in range(4)]
    for z in (.95, 1.3, 1.66): box(-.97, .66, z, .97, .712, z + .05, wd, .004)
    for i in range(26): x, z = q.uniform(-.85, .85), q.uniform(.95, 1.7); L = q.uniform(.08, .42); tube([(x, .70, z), (x + q.uniform(-.03, .03), .70 - L * .6, z + q.uniform(-.03, .03)), (x + q.uniform(-.06, .06), .70 - L, z)], q.uniform(.003, .008), rb)
    for i in range(30): strand(q.uniform(-.9, .9), .708, q.uniform(.86, 1.72), q.choice((.05, .1, .2, .3)), q.uniform(.004, .01))
    boards(-1.5, 1.5, -.9, 3.15); chips(260, lambda q: (q.gauss(0, .55), q.uniform(.6, 2.4))); sheets([(-.35, 1.0, .5), (.42, 1.3, 1.9), (-.2, 1.75, 2.6)])
    for x, z, a, b in ((-.3, 1.2, .2, .13), (.3, 1.62, .3, .16), (.05, .95, .1, .07), (-.12, 2.0, .3, .2)): ball((x, .012, z), a, slime(), (1, .03, b / a), 40)
    layer(None); bpy.ops.wm.save_as_mainfile(filepath=ROOM)
kit.reset(); bpy.ops.wm.open_mainfile(filepath=ROOM, load_ui=False); S0 = bpy.context.scene; R, own = bring('Comet'); R.scale = (K_,) * 3; g = Rig(R); G = lambda x, y, z: Vector((x, z, y))
# ---------- движение: моменты в тридцатых секунды ----------
POS = [(0, (0, 1.42, .0)), (9, (0, 1.40, .02)), (14, (0, 1.36, .07)), (19, (.01, 1.02, .36), 2), (25, (.03, .5, .54)), (31, (.03, .15, .74)), (36, (.02, .2, .82)), (52, (0, .18, .98)), (66, (-.03, .2, 1.22)), (78, (.02, .19, 1.45)), (94, (0, .25, 1.72)), (104, (0, .262, 1.88), 2), (141, (0, .262, 1.88))]
PIT = [(0, -22), (9, -30), (14, -46), (19, -66), (26, -30), (31, 9), (36, -4), (42, 4), (78, 5), (104, 1)]; ROL = [(0, 0), (14, 4), (19, -16), (26, -26), (31, 13), (36, 6), (54, -8), (68, 7), (80, -6), (94, 10), (104, -3)]
ROOT = [(0, 2.8), (50, 2.74), (78, 2.62), (94, 2.5), (103, 2.36, 2)]; JL = [(0, 5), (50, 7), (60, 18), (78, 22), (92, 35), (100, 35), (105, -1, 1.7)]; JU = [(0, 0), (78, -5), (92, -12), (100, -12), (105, 0, 1.7)]
E1 = [(0, 0), (35, 0), (37, .8), (39, .3), (42, .9), (100, 1.4)]; E2 = [(0, 0), (44, 0), (47, .9), (100, 1.4)]; EM = [(0, 0), (51, 0), (54, 1.1), (62, .6), (92, .8), (104, 1.)]
PULL = lambda f: sum(sm(a, a + 5, f) for a in (54, 66, 78, 90)) / 4  # тянут рывками
cam = camera(19, .006); pq = None; CM = []
for F_ in range(N):
    f = F_ * T30; p = list(tr(POS, f)); jit = .006 * sm(50, 90, f); p[0] += jit * sin(f * 2.9); p[1] += jit * sin(f * 3.7 + 1) + (.018 * abs(sin(f * .52)) if f > 52 else 0)
    cam.location = G(*p); q = Quaternion((1, 0, 0), pi / 2) @ Quaternion((1, 0, 0), math.radians(tr(PIT, f) + 2.2 * sm(52, 90, f) * sin(f * 1.7))) @ Quaternion((0, 0, 1), math.radians(tr(ROL, f)))
    if pq and pq.dot(q) < 0: q.negate()
    pq = q.copy(); cam.rotation_quaternion = q; key(cam, F_, 'location', 'rotation_quaternion'); CM.append(Matrix.Translation(cam.location) @ q.to_matrix().to_4x4())
    # она
    z = tr(ROOT, f); br = sin(f * .33); g.reset(); g.place(Matrix.Translation(G(.03 * sin(f * .09), 0, z)) @ Matrix.Rotation(math.radians(5 * sin(f * .11)), 4, 'Z') @ Matrix.Scale(K_, 4))
    g.turn('body', (0, 1, 0), 5 * sin(f * .16) + 5 * sm(60, 92, f) * sin(f * .8)); g.turn('body', (1, 0, 0), 2 * br - 6 * sm(80, 96, f)); g.local('jaw_upper', tr(JU, f) - (1.5 * sin(f * 2.3) if 60 < f < 98 else 0) * .5); g.local('jaw_lower', min(35, tr(JL, f) + (2.5 * sin(f * 2.1) if 60 < f < 98 else 0))); g.local('brush', -1500 * max(0, (f - 44) / 60) ** 2 % 360, (0, 1, 0))
    for i in range(1, 14): [g.local(f'cable_{i:02d}_{j}', 3.5 * sin(f * .2 + i * 1.7 - j * .6) + 4 * sm(60, 100, f)) for j in range(1, 6)]
    for i in range(1, 7): [g.local(f'cable_long_{i}_{j}', (20, 14, 6, -2, -6, -8, -9, -10)[j - 1] * sm(30, 70, f) + 5 * sin(f * .27 + i * 1.3 - j * .7)) for j in range(1, 9)]
    for s, a in (('L', 0), ('R', 2)): g.turn('upper_arm.' + s, (0, 1, 0), 5 * sin(f * .3 + a)); [g.local(f'claw_{i}_1.{s}', 14 * sin(f * .5 + i + a)) for i in range(1, 6) if f'claw_{i}_1.{s}' in g.par]
    g.key(F_, eyes_small1=tr(E1, f), eyes_small2=tr(E2, f), eyes_main=tr(EM, f) * (1 - sm(105, 106, f)))
g.bake()
for o in [o for c in bpy.data.collections if c.name.startswith('Comet') for o in c.objects if o.type == 'MESH']: [(setattr(o, 'hide_render', v), o.keyframe_insert('hide_render', frame=F_)) for F_, v in ((0, True), (17, False))]  # пока не под столом, её не видно
# ---------- кабели, которые хватают ----------
wet = plain('#060709', .16, 0, .25, .25, .8); cu = metal('#8a4a22', .3, .4, '#b8703c'); NP = 34; q = random.Random(6)
ENDS = [(-.15, .12), (.16, .1), (-.12, -.15), (.17, -.09), (.03, -.17), (-.03, .19), (.10, .17)]
def spl(P, n):  # гладко через точки
    o = []; P = [Vector(p) for p in P]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; m = len(P) - 3
    for i in range(n): u = i / (n - 1) * m; k = min(m - 1, int(u)); t = u - k; a, b, c, d = P[k:k + 4]; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o
for i, (ex, ey) in enumerate(ENDS):
    cu_ = D.curves.new('grab', 'CURVE'); cu_.dimensions = '3D'; cu_.bevel_depth = q.uniform(.0038, .0078); cu_.bevel_resolution = 5; sp = cu_.splines.new('POLY'); sp.points.add(NP - 1); o = D.objects.new('grab', cu_); S0.collection.objects.link(o); cu_.materials.append(wet)
    tip = []; [tip.append(tube([(0, 0, 0), (q.uniform(-.006, .006), .012, q.uniform(-.006, .006)), (q.uniform(-.02, .02), .035, q.uniform(-.02, .02))], .0014, cu, 1)) for _ in range(9)]; em = D.objects.new('tip', None); S0.collection.objects.link(em); em.rotation_mode = 'QUATERNION'
    for x in tip: x.parent = em
    x0 = (i - 3) * .13 + q.uniform(-.03, .03); a0 = 1.5 + i * .85; ax, ay = ((i - 3) or .8) * .15 + (.12 if i > 3 else -.12), .2 + .13 * (i % 3); ph = q.uniform(0, 6); path = []
    for F_ in range(N):
        f = F_ * T30; M = CM[F_]; e = sm(a0, a0 + 7.5, f) ** .8; wd_ = 1 + .9 * sm(62, 92, f); end = M @ Vector((ex * wd_, ey * wd_, .04)); near = M @ Vector((ex * 1.05 * wd_, ey * 1.05 * wd_, -.16)); an = G(ax, ay, tr(ROOT, f) - .3); w = 1 - sm(17, 27, f); wig = .035 * (1 - sm(12, 20, f)) + .006
        A = [an, G(x0, .3, 1.15).lerp(an.lerp(near, .35), 1 - w), G(x0, .60, .72).lerp(an.lerp(near, .6), 1 - w), G(x0 * 1.1, .93, .60).lerp(an.lerp(near, .8), 1 - w), near, end]; P = spl(A, NP * 2); L = [0]
        for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
        for j in range(NP):  # растёт из-под стола: видно только часть пути
            u = j / (NP - 1) * (.42 + .58 * e if f < 16 else 1) * L[-1]; k = max(1, next((n for n, l in enumerate(L) if l >= u), len(L) - 1)); t = (u - L[k - 1]) / max(1e-6, L[k] - L[k - 1]); v = P[k - 1].lerp(P[k], t); b = sin(pi * j / (NP - 1)); v += Vector((sin(f * .7 + j * .35 + ph), cos(f * .6 + j * .3 + ph), sin(f * .8 + j * .4 + ph))) * wig * b; sp.points[j].co = (*v, 1); sp.points[j].keyframe_insert('co', frame=F_)
        a, b = Vector(sp.points[NP - 2].co[:3]), Vector(sp.points[NP - 1].co[:3]); em.location = b; o.hide_render = False; em.rotation_quaternion = (b - a).to_track_quat('Z', 'Y'); key(em, F_, 'location', 'rotation_quaternion')
# ---------- свет ----------
door = Lt('AREA', G(3.7, 2.0, 2.7), '#a9c8ff', 300, .7, G(.6, .9, 1.3)); top = Lt('AREA', G(-.9, 2.7, .1), '#8fb0ea', 40, .6, G(0, .76, 1.2)); front = Lt('AREA', G(.5, 1.75, -.2), '#ffcf9a', 7, .3, G(0, .8, .8))
rl, rr = Lt('AREA', G(1.05, .95, 3.0), '#86a8ee', 0, .5, G(0, .45, 2.3)), Lt('AREA', G(-1.05, .9, 3.0), '#9db8f0', 0, .5, G(0, .4, 2.3)); red = Lt('POINT', G(0, .5, 2.1), '#ff2a12', 0, .05); maw = Lt('AREA', G(.1, .1, 1.4), '#ffb98a', 0, .25, G(0, .3, 2.2)); side = Lt('AREA', G(-.8, .5, 1.3), '#8aa6dc', 0, .3, G(0, .3, 2.2))
for F_ in range(N):
    f = F_ * T30; out = 1 - sm(105, 106.2, f); u = sm(26, 34, f); z = tr(ROOT, f); em = tr(EM, f)
    for o, e in ((door, 300 * (1 - .75 * u)), (top, 40 * (1 - u)), (front, 7 * (1 - sm(18, 26, f))), (rl, 34 * sm(27, 42, f)), (rr, 26 * sm(27, 42, f)), (red, 2.6 * em + .5 * tr(E1, f)), (maw, 7 * sm(56, 90, f)), (side, 4.5 * sm(50, 74, f))): o.data.energy = e * out; key(o.data, F_, 'energy')
    red.location = G(0, .56, z - .62); key(red, F_, 'location'); c = CM[F_].to_translation(); maw.location = (c.x + .12, c.y - .02, max(.05, c.z - .13)); key(maw, F_, 'location')
kit.world('#141c30', .01); shoot(FR, PX, SPP, os.environ.get('TAG', 'comet_d'), exposure=.95, small=lambda f: 14 < f * T30 < 33, t0=t0)
