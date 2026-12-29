# персонажи со скелетом для концовок: кто где стоит и как живёт. f — кадр при 24 к/с
import bpy, math, props; from mathutils import Vector, Matrix; from rig import Rig, fan, sm, tr
sin, cos, pi = math.sin, math.cos, math.pi; G = lambda x, y, z: Vector((x, z, y)); nz = lambda t, k, s=0: sin(t * k + s) * .6 + sin(t * k * 1.73 + s * 2.1) * .4
def bring(name): R, _ = props.bring(name); return Rig(R)
def show(name, f0, f1=None):  # до f0 (и после f1) не видно
    for o in [o for c in bpy.data.collections if c.name.startswith(name) for o in c.objects] + [o for o in bpy.data.objects if o.name.startswith(name) and o.type == 'LIGHT']:
        for f, v in ((0, True), (f0, False)) + (((f1, True),) if f1 else ()): o.hide_render = v; o.keyframe_insert('hide_render', frame=f)
def put(g, x, y, z, yaw, k=1.): g.place(Matrix.Translation(G(x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(k, 4))
def hair(g, t, a=5):
    for i in range(1, 6): [g.local(f'hair_{i:02d}_{j}', a * nz(t, 1.6, i - j * .7)) for j in range(1, 5)]
def skirt(g, t, a=3, step=0.):
    for i in range(1, 11): [g.local(f'skirt_{i:02d}_{j}', a * nz(t, 1.3, i * .9 - j * .5) + step * sin(t * 6.03 + i * .63 - j * .6)) for j in range(1, 5)]
def cables(g, t, a=5, lift=0):
    for i in range(1, 14): [g.local(f'cable_{i:02d}_{j}', a * nz(t, 1.5, i * 1.7 - j * .6)) for j in range(1, 6)]
    for i in range(1, 7): [g.local(f'cable_long_{i}_{j}', a * nz(t, 1.2, i * 1.3 - j * .7) + lift) for j in range(1, 9)]
def grab3(g, q, e, tgt, up=.3, pole=0.):  # рука Кометы из трёх звеньев: локоть вверх и наружу, дальше к цели
    A = g.head('upper_arm.' + q); mid = A.lerp(tgt, .42) + Vector((e * .3, pole, up)); g.aim('upper_arm.' + q, mid - A); g.aim('forearm.' + q, tgt - g.head('forearm.' + q)); g.aim('lower_arm.' + q, tgt - g.head('lower_arm.' + q))

def window(SET, N, day):  # концовка 1: у окна
    L, K, Z = bring('Lunokhod'), bring('Comet'), bring('Eclipse'); EY = G(-.6, 1.12, .75); GL = 3.36; FO = bpy.data.objects['Eclipse_head'].data.shape_keys.key_blocks['face_open']
    for f in range(SET - 2, N + 4, 2):
        t = f / 24; u = day(f); h = lambda a: sm(SET + a, SET + a + 9, f)
        put(L, -.17, .44, 4.02 - .14 * u, .02, 1.12); L.reset(); L.turn('waist', (1, 0, 0), 8 + 8 * u); L.turn('chest', (1, 0, 0), 6); L.turn('chest', (0, 1, 0), 3 * nz(t, 1.4)); L.face('helmet', (0, -1, 0), L.inv(EY), -8 + 26 * u + 2 * nz(t, 2))
        for q, x, y, a in (('L', .16, 1.84, 9), ('R', -.45, 1.62, 15)): e = 1 if q == 'L' else -1; k = h(a); T = G(-.17 + e * .5, 1.3, 3.75).lerp(G(x, y, GL), k); L.ik('upper_arm.' + q, 'forearm.' + q, L.inv(T), Vector((e * .7, .3, -.6))); d = Vector((e * .1, -.25, .95)); L.aim('hand.' + q, d); fan(L, q, d, .5 - .3 * k, 1.1)
        L.key(f, lamp=1.5 * u * (1 if f % 14 > 3 or u > .97 else .55))
        put(K, .24, .52, 3.94 - .12 * u, -.16, .92); K.reset(); K.turn('body', (0, 1, 0), -7 + 5 * nz(t, 1.3)); K.turn('body', (1, 0, 0), -5 + 2 * nz(t, 1.7)); K.local('jaw_lower', 6 + 16 * u + 3 * nz(t, 3)); K.local('brush', -90 * t % 360, (0, 1, 0)); cables(K, t)
        for q, x, y, a in (('L', .56, 1.62, 12), ('R', -.3, 1.26, 20)): e = 1 if q == 'L' else -1; k = h(a); grab3(K, q, e, K.inv(G(.22 + e * .6, .5, 3.8).lerp(G(x, y, GL + .06), k)), .25); K.aim('hand.' + q, Vector((-e * .3, -.75, .4)))
        K.key(f, eyes_main=1.2 * sm(.3, 1, u), eyes_small1=1.2 * sm(0, .4, u), eyes_small2=1.2 * sm(.2, .6, u))
        put(Z, -.96, .0, 3.84 - .12 * u, .12, 1.06); Z.reset(); Z.turn('spine_2', (1, 0, 0), 5); Z.turn('spine_4', (1, 0, 0), 7); Z.face('head', (0, -1, 0), Z.inv(EY), 16 * u + 2 * nz(t, 1)); hair(Z, t); skirt(Z, t)
        for q, x, y, a in (('L', -.72, 1.9, 6), ('R', -1.24, 1.5, 22)): e = 1 if q == 'L' else -1; k = h(a); Z.ik('upper_arm.' + q, 'forearm.' + q, Z.inv(G(-.96 + e * .38, .8, 3.75).lerp(G(x, y, GL), k)), Vector((e, .3, -.5))); d = Vector((e * .05, -.2, 1)); Z.aim('hand.' + q, d); fan(Z, q, d, .35, 1.)
        Z.key(f, stars=1.6 * u, eyes=2.6 * u, embers=1. * u); FO.value = .15 + .75 * sm(SET + 20, N, f); FO.keyframe_insert('value', frame=f)
    [(g.bake(), show(n, SET - 2)) for g, n in ((L, 'Lunokhod'), (K, 'Comet'), (Z, 'Eclipse'))]

def hall(LX, KX, ZX, N, LO):  # концовка 2: в зале
    L, K, Z = bring('Lunokhod'), bring('Comet'), bring('Eclipse'); SKY = G(0, 5.2, 7.); ahead = lambda x, z, y: G(x, y, z + 3); side = {'L': G(3.2, 1.4, 2.0), 'Z': G(1.6, 1.7, .6)}
    for f in range(0, N + 4, 4):
        t = f / 24; g = sm(1, 6, t); w = sm(10.4, 13.2, t); on = 1 - sm(LO, LO + 26, f); up = sm(20, 200, f)
        put(L, LX, 0, 3.1, pi + .02 * nz(t, .8), 1.12); L.reset(); L.turn('chest', (0, 1, 0), 2 * nz(t, .9)); L.turn('chest', (1, 0, 0), 5 - 9 * g); L.face('helmet', (0, -1, 0), L.inv(ahead(LX, 3.1, 1.1).lerp(SKY, g).lerp(side['L'], .32 * w)), 6 * nz(t, .5) + 9 * w)
        for q in 'LR': e = 1 if q == 'L' else -1; L.ik('upper_arm.' + q, 'forearm.' + q, Vector((e * .56, -.12 - .05 * g, .66 + .02 * nz(t, 1.1, e))), Vector((e, .5, -.3))); d = Vector((e * .1, -.2, -.95)); L.aim('hand.' + q, d); fan(L, q, d, .45 + .12 * nz(t, 1.6, e), .8)
        L.key(f, lamp=(1.1 + .1 * nz(t, 9)) * on)
        put(K, KX, .02 + .012 * sin(t * 1.5), 3.95, pi + .12, 1.); K.reset(); K.turn('body', (1, 0, 0), 4 - 24 * g + 1.5 * nz(t, 1.4)); K.turn('body', (0, 1, 0), 5 * nz(t, .7) + 8 * w); K.local('jaw_lower', 5 + 6 * g + 2 * nz(t, 1.2)); K.local('brush', -28 * t % 360, (0, 1, 0)); cables(K, t, 4)
        for q in 'LR': e = 1 if q == 'L' else -1; grab3(K, q, e, Vector((e * .98, -.3 - .1 * e, .08)), .3)
        K.key(f, eyes_main=1.1 * (.45 + .55 * on), eyes_small1=1.1 * (.5 + .5 * on), eyes_small2=1.1 * (.5 + .5 * on))
        put(Z, ZX, 0, 2.55, pi - .1 + .02 * nz(t, .55), 1.); Z.reset(); Z.turn('spine_3', (0, 1, 0), 2 * nz(t, .55, 1)); Z.turn('spine_4', (1, 0, 0), 4 - 8 * g); Z.face('head', (0, -1, 0), Z.inv(ahead(ZX, 2.55, 1.6).lerp(SKY, g).lerp(side['Z'], .55 * w)), 7 * nz(t, .4)); hair(Z, t, 4); skirt(Z, t, 2)
        for q in 'LR': e = 1 if q == 'L' else -1; Z.turn('upper_arm.' + q, (1, 0, 0), 2 * nz(t, .8, e)); fan(Z, q, Z.tail('hand.' + q) - Z.head('hand.' + q), .3 + .12 * nz(t, 1.3, e), .5)
        Z.key(f, stars=.35 + 1.5 * up, eyes=1.6, embers=.8 * on)
    [g.bake() for g in (L, K, Z)]

def sit(BX, BZ, SIT, SAT, N):  # концовка 3: в аппаратной
    Z = bring('Eclipse'); FO = bpy.data.objects['Eclipse_head'].data.shape_keys.key_blocks['face_open']; way = [(-3.35, 2.5), (-1.84, 2.32), (-1.62, 1.55), (-1.1, .82), (BX, BZ)]; CAM = G(.5, 1.25, -1.1); SKY = G(.3, 3.4, 6.)
    seg = [math.dist(a, b) for a, b in zip(way, way[1:])]; tot = sum(seg)
    def at(u):
        s = max(0, min(.9999, u)) * tot
        for i, l in enumerate(seg):
            if s <= l: k = s / l; return tuple(a + (b - a) * k for a, b in zip(way[i], way[i + 1]))
            s -= l
        return way[-1]
    u_ = lambda f: .36 * sm(8, 74, f) + .64 * sm(82, SIT + 6, f)
    for f in range(0, N + 4, 2):
        t = f / 24; u = u_(f); x, z = at(u); v = (u_(f + 2) - u_(f - 2)) * 24; go = min(1, v * 14); a, b = at(u - .06), at(u + .06); yaw = math.atan2(b[0] - a[0], -(b[1] - a[1])); face = sm(48, 74, f) * (1 - sm(88, 108, f)); turn = sm(SIT - 10, SAT - 6, f); s_ = sm(SIT + 4, SAT + 4, f); yc = math.atan2(CAM.x - x, z - CAM.y); yaw = yaw + (yc - yaw) * .6 * face; yaw = yaw + (pi - .06 - yaw) * turn
        bob = .02 * abs(sin(t * 6.03)) * go; put(Z, x, bob - .52 * s_, z, yaw + .008 * sin(f * .03), 1.); Z.reset(); br = nz(t, 1.3); Z.turn('hips', (0, 1, 0), 3 * sin(t * 6.03) * go); Z.turn('spine_2', (1, 0, 0), 4 + 10 * sin(pi * min(1, s_)) + 1.2 * br); Z.turn('spine_4', (1, 0, 0), 7 - 6 * sm(230, 330, f)); Z.turn('spine_3', (0, 1, 0), -3 * sin(t * 6.03) * go)
        look = sm(SAT + 4, 214, f) * (1 - sm(236, 300, f)); up = sm(236, 330, f); fw = G(x + sin(yaw) * 3, 1.5, z - cos(yaw) * 3); tg = fw.lerp(CAM, max(face, .0)).lerp(G(BX + 2.6, 1.25, BZ + 1.1), look).lerp(SKY, up); Z.face('head', (0, -1, 0), Z.inv(tg), 15 * face + 8 * look + 3 * nz(t, .5)); hair(Z, t, 4 + 4 * go); skirt(Z, t, 2, 6 * go)
        for q in 'LR':
            e = 1 if q == 'L' else -1; Z.turn('upper_arm.' + q, (1, 0, 0), 9 * sin(t * 6.03 + (0 if e > 0 else pi)) * go)
            if s_ > 0: rest = Vector((e * .27, -.36, .98)); w = Z.tail('forearm.' + q).lerp(rest, s_); Z.ik('upper_arm.' + q, 'forearm.' + q, w, Vector((e, .4, -.3))); d = Vector((-e * .1, -.85, -.5 + .3 * s_)); Z.aim('hand.' + q, d, s_)
            fan(Z, q, Z.tail('hand.' + q) - Z.head('hand.' + q), .35 + .1 * nz(t, 1.4, e), .6)
        Z.key(f, stars=.5 + .3 * sm(40, 80, f) + 2.2 * sm(190, 420, f), eyes=2.6 * sm(40, 74, f) * (1 - .5 * sm(110, 142, f)), embers=1.1 * (1 - .6 * sm(200, 330, f))); FO.value = .2 + .3 * sm(200, 330, f); FO.keyframe_insert('value', frame=f)
    Z.bake()
