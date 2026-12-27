# чем бьют по экрану и что видно с пола: кулак Лунохода, лапа Кометы, ладонь Затмения, вид с пола
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, booth, bmesh
from kit import *
from mathutils import Quaternion
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out') + '/M_'
def eye(at, to, lens, rx, ry, roll=0., focus=None, stop=1.6):
    s = bpy.context.scene; c = D.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lens; c.clip_start = .02; o = D.objects.new('c', c); s.collection.objects.link(o); o.location = V(*at); q = (V(*to) - V(*at)).to_track_quat('-Z', 'Y'); o.rotation_euler = (q @ Quaternion((0, 0, 1), roll * pi / 180)).to_euler(); s.camera = o; s.render.resolution_x, s.render.resolution_y = rx, ry; s.render.resolution_percentage = 100
    if focus: c.dof.use_dof = True; c.dof.focus_distance = focus; c.dof.aperture_fstop = stop
def at(a, b, k): return tuple(a[i] + (b[i] - a[i]) * k for i in range(3))
# ---------- материал: железо, которое тридцать лет стояло в сырости ----------
def rusty(seed=0., tone='#4a2412', bare=.5, wet=.6):
    t = T('rusty'); g = t.scale(t.pos(), 1, (seed * 1.7, seed * 2.9, seed)); big = t.noise(g, 2.6, 6, .62); mid = t.noise(g, 10, 9, .72); fine = t.noise(g, 60, 7, .68); pit = t.noise(g, 30, 3, .5); flake = t.voro(t.scale(g, 1), 17, 'DISTANCE_TO_EDGE'); e = t.edge(.035)
    c = t.mix(t.step(mid, .3, .68), '#120805', tone); c = t.mix(t.step(fine, .5, .7) * .75, c, '#73401d'); c = t.mix(t.step(big, .5, .64) * .75, c, '#25201d'); c = t.mix((1 - t.step(flake, .0, .05)) * t.step(big, .42, .6) * .8, c, '#070403')
    b = t.step(e * .75 + fine * .3 + mid * .25, .84 - bare * .3, .96 - bare * .3); c = t.mix(b, c, '#8f8578'); p = t.step(pit, .6, .68); c = t.mix(p * .85, c, '#080403')
    ao = t.node('ShaderNodeAmbientOcclusion', Distance=.16); shade = 1 - t.step(ao, .25, .85); c = t.mix(shade * .92, c, '#030202')
    run = t.step(t.noise(t.scale(g, (7, 7, .55), (3, 1, 0)), 1.5, 4, .55), .6 - wet * .06, .635 - wet * .06) * t.step(t.noise(g, 1.5, 3), .4, .56) * min(1., wet * 1.5); c = t.mix(run, c, SLIME)
    return t.set(col=c, metal=t.lerp(run, b * .9, 0.).clamp(), rough=t.lerp(run, t.lerp(b, .88, .34 + mid * .2), .07).clamp(), nor=t.bump(t.lerp(run, mid * .55 + fine * .4 - p * .7 + b * .12, 1.3), .85, .022), spec=.45)
# ---------- формы ----------
def curve(P, sub):  # плавная линия через точки
    P = [Vector(p) for p in P]; Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(sub): t = k / sub; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]
def loft(P, R, m, seg=22, sub=8, flat=1., cap=True):  # тело вдоль линии, толщина своя в каждой точке
    C = curve(P, sub); n = len(C); r = [R[min(len(R) - 1, int(i / sub))] * (1 - (i / sub) % 1) + R[min(len(R) - 1, int(i / sub) + 1)] * ((i / sub) % 1) for i in range(n)]; T0 = (C[1] - C[0]).normalized(); N = T0.cross(Vector((.13, .2, 1))).normalized(); vs, fs = [], []
    for i in range(n):
        T1 = (C[min(n - 1, i + 1)] - C[max(0, i - 1)]).normalized(); N = (N - T1 * N.dot(T1)).normalized(); B = T1.cross(N)
        for j in range(seg): a = 2 * pi * j / seg; p = C[i] + N * cos(a) * r[i] + B * sin(a) * r[i] * flat; vs.append(V(*p))
    for i in range(n - 1): fs += [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for j in range(seg)]
    if cap: fs += [tuple(range(seg))[::-1], tuple((n - 1) * seg + j for j in range(seg))]
    return mesh(vs, fs, m, smooth=True)
def drum(p, r, w, m, bolt, ax=(1, 0, 0)):  # шарнир: барабан с канавками, по торцам гайки
    lathe([(0, -w), (r * .62, -w), (r * .66, -w * .9), (r * .95, -w * .86), (r, -w * .76), (r, -w * .42), (r * .88, -w * .36), (r * .88, -w * .1), (r * .96, -w * .06), (r * .96, w * .06), (r * .88, w * .1), (r * .88, w * .36), (r, w * .42), (r, w * .76), (r * .95, w * .86), (r * .66, w * .9), (r * .62, w), (0, w)], m, p, ax, 40)
    for s in (-1, 1): c = tuple(Vector(p) + Vector(ax) * s * w * .98); lathe([(0, 0), (r * .42, 0), (r * .42, r * .2), (r * .34, r * .27), (0, r * .27)], bolt, c, tuple(Vector(ax) * s), 6, False); lathe([(0, 0), (r * .16, 0), (r * .16, r * .42), (0, r * .42)], bolt, c, tuple(Vector(ax) * s), 16)
def plate(a, b, w0, w1, th, m, out=0., waist=.86, bev=.016, side=(1, 0, 0)):  # кованая пластина от шарнира к шарниру, чуть уже посередине
    a, b, X = Vector(a), Vector(b), Vector(side); d = (b - a).normalized(); n = X.cross(d).normalized(); n = -n if n.z > 0 else n; vs = []
    for k, w in ((0, w0 * .8), (.1, w0), (.5, (w0 + w1) / 2 * waist), (.9, w1), (1, w1 * .8)): p = a + (b - a) * k; vs += [V(*(p + X * sx * w + n * (out + sn * th / 2))) for sx, sn in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    f = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(4) for j in range(4)] + [(3, 2, 1, 0), (16, 17, 18, 19)]; o = mesh(vs, f, m, bev); q = bmesh.new(); q.from_mesh(o.data); bmesh.ops.recalc_face_normals(q, faces=q.faces); q.to_mesh(o.data); q.free(); return n
def rivets(a, b, w, n, out, nrm, m, r=.013, side=(1, 0, 0)):
    a, b, X = Vector(a), Vector(b), Vector(side)
    for i in range(n): p = a + (b - a) * ((i + .5) / n); [lathe([(r, 0), (r * .85, r * .5), (0, r * .75)], m, tuple(p + X * s * w + nrm * out), tuple(nrm), 14) for s in (-1, 1)]
def drip(p, L, r):  # жижа тянется с железа: верх утоплен в него, внизу капля
    n = 14; P = [(0, -.04), (r * 1.5, -.035), (r * 1.9, 0)] + [(r * (1.25 * (1 - i / n) ** 2.4 + .3 + .08 * sin(i * 2.1 + L * 9)), .015 + i * L / n) for i in range(n)] + [(r * .62, L), (r * 1.08, L + r * 1.7), (r * .8, L + r * 3), (0, L + r * 3.7)]; lathe(P, slime(), p, (0, -1, 0), 14); ball((p[0], p[1] + r * .4, p[2]), r * 2, slime(), (1.3, .55, 1.01), 18)
def fuse(objs, vox, m, smooth=10, disp=.0, scale=.1):  # срастить куски в одно тело
    q = bmesh.new()
    for o in objs: me = o.data.copy(); me.transform(o.matrix_basis); q.from_mesh(me); Set.all[Set.cur].remove(o); D.objects.remove(o)
    me = D.meshes.new('f'); q.to_mesh(me); q.free(); o = reg(D.objects.new('f', me), m); a = o.modifiers.new('r', 'REMESH'); a.mode = 'VOXEL'; a.voxel_size = vox; a.use_smooth_shade = True; b = o.modifiers.new('s', 'SMOOTH'); b.factor = .55; b.iterations = smooth
    if disp: t = D.textures.new('c', 'CLOUDS'); t.noise_scale = scale; t.noise_depth = 4; d = o.modifiers.new('d', 'DISPLACE'); d.texture = t; d.strength = disp; d.mid_level = .5; d.texture_coords = 'LOCAL'
    return o
def arm(pts, m, m2, bolt, r=.1, wires=6, seed=1):  # предплечье: две трубы, поршень, провода; уходит в темноту
    q = random.Random(seed); a, b = Vector(pts[0]), Vector(pts[1]); L = b - a
    for s in (-1, 1): o = Vector((s * r * 1.55, 0, 0)); cyl2(a + o, b + o * 1.25, r * .62, m)
    c = Vector((0, r * .9, -r * .6)); cyl2(a + c, a + c + L * .42, r * .3, bolt); cyl2(a + c + L * .36, b + c, r * .5, m2)
    for k in (.16, .5, .84): p = a + L * k; box(p.x - r * 2.6, p.y - r * .5, p.z - r * .9, p.x + r * 2.6, p.y + r * .5, p.z + r * .9, m2, .02)
    for i in range(wires): x = q.uniform(-1.6, 1.6) * r; tube([tuple(a + Vector((x * .8, 0, -r))), tuple(a + L * .33 + Vector((x + q.uniform(-.14, .14), q.uniform(-.16, .02), -r * q.uniform(1, 2.4)))), tuple(a + L * .7 + Vector((x * .7, q.uniform(-.1, .1), -r)))], q.uniform(.012, .026), wire_m(i), 3)
def cyl2(a, b, r, m, r2=None): return cyl((a[0], a[2], a[1]), (b[0], b[2], b[1]), r, m, r2, 28)
def wire_m(i): return plain(('#08090a', '#0d0b0a', '#3a0f0a', '#0a0c12')[i % 4], .34, 0, .3, .5, .4)
def night(k=1., front=.5):  # холодный свет с боков, тёплый — остаток лампы снизу
    world('#1a2540', .035); light('AREA', (2.3, .7, .5), '#86a6e6', 150 * k, .5, to=(0, 0, 0)); light('AREA', (-2.4, .1, .7), '#5f82cc', 95 * k, .5, to=(0, 0, 0)); light('AREA', (-1.3, 1.9, -2.1), '#e8d3b4', 62 * k * front * 2, .7, to=(0, 0, 0)); light('AREA', (.4, -2.2, -1.6), '#c98a52', 26 * k, .6, to=(0, -.1, 0))
def fist(px, spp):
    kit.reset(); layer('u'); r = random.Random(3); m = rusty(1., '#4a2412', .5); m2 = rusty(4., '#33241c', .72, .5); m3 = rusty(7., '#5a2c14', .35, .8); bolt = metal('#6f6b62', .55, .34, gloss=.85, seed=7.); under = []
    for i in range(4):  # костяшки вперёд, пальцы согнуты вниз и спрятаны под ладонь
        x = (i - 1.5) * .272; k = (.93, 1.04, 1., .86)[i]; y0 = (.3, .37, .35, .25)[i]; z0 = (-.12, -.19, -.17, -.08)[i]; a = (x * .97, y0, z0); b = (x, y0 - .47 * k, z0 - .16); c = (x * .97, y0 - .6 * k, z0 + .2)
        drum(a, .13, .124, m2, bolt); drum(b, .112, .118, m2, bolt); drum(c, .09, .1, m2, bolt)
        n = plate(at(a, b, .1), at(a, b, .92), .106, .096, .07, m, .075); plate(at(a, b, .24), at(a, b, .76), .07, .062, .03, m3, .118, .8, .01); rivets(at(a, b, .2), at(a, b, .84), .086, 4, .109, n, bolt, .0125)
        for s in (-1, 1): cyl2(Vector(a) + Vector((s * .068, 0, .03)), Vector(b) + Vector((s * .064, 0, .03)), .026, m2)
        cyl2(Vector(a) + Vector((0, 0, .02)), Vector(b) + Vector((0, 0, .02)), .022, bolt); n = plate(at(b, c, .16), at(b, c, .9), .094, .08, .06, m, .045); rivets(at(b, c, .25), at(b, c, .8), .072, 2, .076, n, bolt, .011)
        n = plate((x * .9, y0 + .06, z0 + .06), (x * .74, y0 - .02, z0 + .5), .112, .1, .05, m3, .09); under += [(x + r.uniform(-.06, .06), b[1] - .1, b[2] - .03), (x + r.uniform(-.05, .05), b[1] - .09, b[2] + .02)]
        tube([(x + .07, y0 + .1, z0 + .1), (x + .085, y0 + .06, z0 - .13), (x + .08, y0 - .2, z0 - .2), (x + .06, y0 - .42 * k, z0 - .22)], .011, wire_m(i), 3)
    box(-.5, -.3, .1, .48, .26, .52, m2, .05); plate((-.3, .2, .02), (-.3, -.24, .02), .14, .14, .06, m, 0); plate((.28, .16, .04), (.28, -.26, .04), .15, .13, .06, m, 0)
    A, B, C, E = (-.6, .0, .12), (-.58, -.2, -.24), (-.26, -.33, -.46), (.04, -.36, -.44)  # большой палец поперёк
    drum(A, .13, .12, m2, bolt, (0, 0, 1)); drum(B, .115, .11, m2, bolt, (.2, 1, .1)); drum(C, .1, .1, m2, bolt, (.1, 1, .1)); loft([A, at(A, B, .5), B], [.085, .07, .085], m); n = plate(at(B, C, .14), at(B, C, .88), .1, .09, .08, m, .05, side=(0, 1, 0)); rivets(at(B, C, .25), at(B, C, .8), .07, 3, .09, n, bolt, .012, (0, 1, 0)); loft([C, at(C, E, .55), E], [.085, .072, .03], m3)
    under += [(-.5, -.3, -.3), (-.3, -.43, -.46), (-.12, -.42, -.46), (.05, -.38, -.44)]
    arm([(0, -.08, .5), (.12, -1.75, 2.3)], m, m2, bolt, .13, 9, 5); box(-.36, -.24, .5, .36, .14, .66, m3, .05)
    for i in range(6): x = r.uniform(-.4, .4); tube([(x, .1, .3), (x * 1.4, .26 + r.uniform(0, .1), .1 + r.uniform(-.1, .2)), (x + r.uniform(-.1, .1), r.uniform(.0, .2), .5)], r.uniform(.012, .022), wire_m(i), 3)
    for p in under: drip(p, r.choice((.08, .14, .22, .34, .5)) * r.uniform(.7, 1.2), r.uniform(.012, .021))
    for x, y, z in ((-.13, .37, -.28), (.15, .2, -.33), (.42, .1, -.2)): blob((x, y, z), .05, 7, x + 2.5, (1, .9, .5))
    night(1.); eye((.12, .3, -3.1), (0, -.16, 0), 46, px, px); render(OUT + 'fist.png', spp, None, None, 1.05, True)
def claw(px, spp):
    kit.reset(); layer('u'); r = random.Random(8); m = rusty(11., '#4a2412', .5); m2 = rusty(14., '#30251e', .7, .5); tip = metal('#8a857a', .35, .28, gloss=.9, seed=4.); bolt = metal('#6f6b62', .55, .34, gloss=.85, seed=7.); br = [plain(c, .6, 0, .3, .7) for c in ('#2b2016', '#4a3622', '#15100b', '#6a5030')]; under = []
    lathe([(0, -.1), (.1, -.1), (.11, -.07), (.2, -.07), (.21, -.02), (.33, 0), (.37, .05), (.37, .16), (.3, .22), (.2, .34), (.13, .5)], m2, (0, 0, 0), (0, 0, 1), 56); lathe([(0, -.16), (.05, -.16), (.06, -.14), (.06, -.1)], bolt, (0, 0, 0), (0, 0, 1), 6, False); [lathe([(.026, 0), (.026, .02), (0, .03)], bolt, (cos(i * pi / 4) * .16, sin(i * pi / 4) * .16, -.07), (0, 0, -1), 6, False) for i in range(8)]
    N = 7
    for i in range(N):  # когти растут из обода, расходятся и загибаются к нам
        a = i * 2 * pi / N + .3 + r.uniform(-.1, .1); K = r.uniform(.92, 1.1); q = lambda p, z, d=0.: (cos(a + d) * p, sin(a + d) * p, z); A, B, C = q(.34, .1), q(.7 * K, .12), q(1.0 * K, -.16); ax = (-sin(a), cos(a), 0)
        for s in (-1, 1): o = Vector(ax) * s * .05; cyl2(Vector(A) + o, Vector(B) + o, .032, m)
        cyl2(Vector(A) + Vector((0, 0, -.06)), at(A, B, .6), .02, bolt); drum(A, .085, .1, m2, bolt, ax); drum(B, .095, .095, m2, bolt, ax); loft([B, at(B, C, .6), C], [.07, .062, .075], m); drum(C, .08, .08, m2, bolt, ax)
        loft([C, q(1.09 * K, -.46, .03), q(1.02 * K, -.82, .07), q(.84 * K, -1.08, .1)], [.076, .066, .04, .004], m, 20, 10); loft([q(1.055 * K, -.7, .06), q(.99 * K, -.88, .08), q(.835 * K, -1.09, .1)], [.052, .034, .002], tip, 18, 8)
        if sin(a) < .5: under += [(B[0], B[1] - .08, B[2]), (C[0], C[1] - .07, C[2]), (q(1.08 * K, -.42)[0], q(1.08 * K, -.42)[1] - .06, -.42)]
    for i in range(2600): a = r.random() * 6.283; p = .2 + .15 * r.random() ** .8; L = r.uniform(.25, .52); sp = r.uniform(.12, .5); c = cos(a), sin(a); j = lambda: r.uniform(-.025, .025); tube([(c[0] * p, c[1] * p, .04), (c[0] * (p + L * sp * .45) + j(), c[1] * (p + L * sp * .45) + j() - .01, -L * .5), (c[0] * (p + L * sp) + j() * 2, c[1] * (p + L * sp) + j() * 2 - .04, -L)], r.uniform(.003, .0062), r.choice(br), 1)
    for i in range(16): a = r.uniform(3.4, 6.0); p = r.uniform(.34, .52); under.append((cos(a) * p, sin(a) * p, -r.uniform(.12, .3)))
    arm([(0, .06, .45), (-.2, 1.5, 2.4)], m, m2, bolt, .12, 8, 9)
    for p in under: drip(p, r.choice((.07, .14, .24, .4, .6)) * r.uniform(.7, 1.2), r.uniform(.01, .019))
    for i in range(5): a = r.random() * 6.3; blob((cos(a) * .36, sin(a) * .36, .0), .05, 6, i + .2, (1, .8, .6))
    night(1.15, .75); eye((.62, .62, -3.3), (.02, -.04, -.1), 41, px, px); render(OUT + 'claw.png', spp, None, None, .95, True)
def skin():  # сухая чёрная кожа в трещинах, в глубине тлеет
    t = T('skin'); g = t.pos(); a = t.noise(g, 7, 8, .66, .8); f = t.noise(t.scale(g, (30, 30, 4)), 2, 6, .62); cr = 1 - t.step(t.voro(t.scale(g, 1), 9, 'DISTANCE_TO_EDGE') + a * .06, .02, .075); hot = cr * t.step(t.noise(g, 3.1, 3), .6, .68)
    return t.set(col=t.mix(t.step(a, .4, .75) * .7, '#040508', '#171a22'), rough=(.24 + a * .4).clamp(), nor=t.bump(a * .5 + f * .6 - cr * .7, .9, .02), spec=.6, coat=.25, emit=(*lin('#ff4a12'), 1), power=hot * 1.1)
def hand(m, nail, vox):  # сухая рука с длинными пальцами; вернёт кончики пальцев
    body, tips = [], []
    L = lambda P, R, fl=1.: body.append(loft(P, R, m, 20, 6, fl))
    L([(.02, -2.5, 1.9), (0, -1.1, .55), (0, -.62, .12), (0, -.36, .02)], [.13, .12, .13, .19]); L([(0, -.42, .0), (0, -.1, -.02), (0, .24, 0)], [.2, .33, .3], .38); L([(-.16, -.4, -.03), (-.27, -.16, -.08), (-.33, .04, -.06)], [.1, .13, .08]); L([(.17, -.4, -.02), (.25, -.12, -.05), (.27, .16, -.02)], [.09, .11, .07])
    for x0, an, K, bend in ((-.27, .4, .98, .9), (-.09, .13, 1.2, 1.), (.1, -.1, 1.16, 1.1), (.27, -.38, .92, .95)):  # длинные пальцы: суставы толще костей, концы загнуты к нам
        p = Vector((x0, .24, 0)); u = Vector((-sin(an), cos(an), 0)); z = Vector((0, 0, -1)); P, R = [tuple(p - u * .12)], [.085]; P.append(tuple(p)); R.append(.088)
        for l, be, w in ((.4, .08, .068), (.33, .42, .058), (.24, .8, .048)): d = u * cos(be * bend) + z * sin(be * bend); mid = p + d * l * K * .5; p = p + d * l * K; P += [tuple(mid), tuple(p)]; R += [w * .66, w * 1.12]
        L(P, R); d = (u * cos(1.2 * bend) + z * sin(1.2 * bend)).normalized(); loft([tuple(p - d * .02), tuple(p + d * .17 * K), tuple(p + (d + z * .25).normalized() * .36 * K)], [.045, .032, .002], nail, 18, 8); tips.append(tuple(p)); L([(x0 * .3, -.5, -.03), (x0 * .72, -.1, -.115), (x0, .22, -.06)], [.024, .026, .03])
    P = [(-.24, -.26, -.05), (-.46, -.1, -.13), (-.62, .04, -.22), (-.72, .2, -.33), (-.77, .33, -.45)]; L(P, [.13, .085, .092, .055, .06]); loft([P[-1], (-.79, .44, -.58), (-.76, .52, -.74)], [.045, .03, .002], nail, 18, 8)
    fuse(body, vox, m, 9, .035, .07); return tips
def palm(px, spp):
    kit.reset(); layer('u'); r = random.Random(5); m = skin(); star = [glow('#dfeaff', k) for k in (3, 8, 24)]; tips = hand(m, plain('#0b0c10', .14, 0, .5, .3, .7, 14.), .009 if px > 500 else .014)
    for i in range(70):  # звёзды внутри: мелкие, разной силы
        a = r.random() * 6.3; q = r.random() ** .6; ball((cos(a) * q * .3, -.08 + sin(a) * q * .42, -.118 - .012 * (1 - q)), r.choice((.0022, .003, .003, .0045)), r.choice(star), seg=8)
    for p in [(-.2, -.5, -.08), (-.06, -.58, -.06), (.08, -.56, -.08), (.19, -.46, -.07), (-.4, -.18, -.16), (-.58, -.03, -.24), (.27, -.2, -.1), (.02, -.7, .1), (-.12, -.66, .06)] + [(p[0], p[1] - .05, p[2]) for p in tips]: drip(p, r.choice((.09, .16, .26, .42)) * r.uniform(.7, 1.2), r.uniform(.009, .016))
    world('#1a2540', .03); light('AREA', (-2., .7, .7), '#a8c4ff', 170, .5, to=(0, .3, 0)); light('AREA', (2.1, .9, .6), '#a8c4ff', 170, .5, to=(0, .3, 0)); light('AREA', (0, 2.5, .5), '#8fb0ff', 70, .6, to=(0, .3, 0)); light('AREA', (-1.4, .9, -2.4), '#9fb4dc', 34, .7, to=(0, .1, 0)); eye((0, .2, -3.55), (0, .28, 0), 43, px, px); render(OUT + 'palm.png', spp, None, None, .6, True)
def floor_view(px, spp, name='floor', who=None):  # камера лежит на боку: пол, угол пульта, справа открытая дверь, из неё свет; who — чьи ноги встали перед глазами
    booth.build(False); layer('junk'); r = random.Random(4); X, Z, yaw = 1.0, 1.22, 30 * pi / 180; F = lambda d, s: (X + sin(yaw) * d + cos(yaw) * s, Z + cos(yaw) * d - sin(yaw) * s)
    for n in ('slabL', 'slabR'): [setattr(o, 'hide_render', True) for o in Set.all.get(n, [])]
    for o in Set.all['desk']: o.location.x -= 1.12  # стол в сторону, чтобы с пола была видна дверь
    ruin(-2.1, 2.1, .9, 3.0, 3., 19, spots=3, wires=2, slabs=0); gl = plain('#1a2a30', .03, 0, .05, .2, 1.); cup = plain('#a89c7c', .3, 0, .2, .8, .5)
    for i in range(38): x, z = F(.5 + abs(r.gauss(0, .3)), r.gauss(.04, .22)); k = r.uniform(.006, .03); a = r.random() * 6; mesh([V(x + cos(a + j * 2.1) * k * r.uniform(.5, 1.3), .005 + r.uniform(0, .014), z + sin(a + j * 2.1) * k * r.uniform(.5, 1.3)) for j in range(3)], [(0, 1, 2)], gl)
    x, z = F(.72, -.2); lathe([(0, .004), (.036, .004), (.041, 0), (.043, .01), (.043, .092), (.039, .092), (.039, .012), (0, .012)], cup, (x, .044, z), (.9, .02, .25), 40); torus((x + .045, .05, z - .035), .026, .006, cup, (.3, 1, -.5), 28, 10)
    for d, s, a in ((1.0, .12, .5), (.62, .3, 1.9), (1.3, -.32, 2.6)): x, z = F(d, s); c, q = cos(a), sin(a); quad([(x + u * c - v * q, .006 + h, z + u * q + v * c) for u, v, h in ((-.1, -.15, .0), (.1, -.15, .012), (.1, .15, .002), (-.1, .15, .02))], paper())
    for d, s, a, b in ((.55, -.05, .1, .07), (.95, .42, .2, .13), (1.35, .1, .16, .12)): x, z = F(d, s); ball((x, 0, z), a, slime(), (1, .035, b / a), 40)
    light('AREA', (3.6, 1.9, 2.6), '#a9c4ee', 330, .5, to=(1.2, 0, 2.15), gloss=True); light('AREA', (3.7, 1.0, 3.2), '#8fb0e6', 24, .5, to=(2.3, .5, 2.4)); light('AREA', (.6, 2.7, .6), '#42649c', 30, .6, to=(1.4, 0, 2.)); light('POINT', (1.8, 1.3, 2.86), '#ff4326', 1.3, .03); x, z = F(2., 0); eye((X, .085, Z), (x, .085 + .27, z), 19, px, round(px * 16 / 9), 81, 1.0, 5.)
    if not who: render(OUT + name + '.png', spp, None, None, 1.0, False); return
    from bpy_extras.object_utils import world_to_camera_view as see; sc = bpy.context.scene; dx, dz = F(.75, .32); far = Vector((2.25, 2.5)) - Vector((dx, dz)); bpy.context.view_layer.update(); q = see(sc, sc.camera, V(X + far.x * 900, .085, Z + far.y * 900)); print('уходит в точку', round(q.x, 4), round(1 - q.y, 4), flush=True)
    M = Matrix.Translation((dx, dz, 0)) @ Matrix.Rotation(-yaw, 4, 'Z');
    x, z = F(-.25, .25); light('AREA', (x, .85, z), '#cfc4b4', 24, .5, to=(dx, .15, dz + .1), gloss=True); x, z = F(.1, -.75); light('AREA', (x, .5, z), '#e8a468', 9, .3, to=(dx, .15, dz), gloss=True); x, z = F(.35, 1.25); light('AREA', (x, .6, z), '#86a6e6', 16, .3, to=(dx, .15, dz), gloss=True); bpy.context.view_layer.update()
    for n in FEET[who]():  # слои по одному: каждая нога отдельно, чтобы в игре она шагала
        for o in Set.all[n]: o.matrix_basis = M @ o.matrix_basis
        render(OUT + f'{n}.png', spp, {n}, None, .75, True)
        for o in Set.all[n]: o.hide_render = True
# ---------- ноги: x вбок, z вглубь, перед ними лежит камера ----------
def wheels():
    m = rusty(21., '#4a2412', .45, .8); m2 = rusty(24., '#33241c', .65, .6); lug = rusty(27., '#5a2c14', .6, .7); bolt = metal('#6f6b62', .55, .34, gloss=.85, seed=7.); N = 18
    for ph in range(4):  # четыре положения колеса внутри одного зацепа: по кругу получается качение
        n = f'feet_lunokhod_{ph}'; layer(n); r = random.Random(12)
        for sx, zc in ((-.33, .29), (.33, .29), (-.33, 1.05), (.33, 1.05)):
            C = (sx, .285, zc); lathe([(.1, -.085), (.2, -.085), (.225, -.08), (.235, -.06), (.235, -.03), (.222, -.022), (.222, .022), (.235, .03), (.235, .06), (.225, .08), (.2, .085), (.1, .085)], m, C, (1, 0, 0), 96); lathe([(0, -.11), (.05, -.11), (.055, -.095), (.12, -.07), (.13, -.03), (.13, .03), (.12, .07), (.055, .095), (.05, .11), (0, .11)], m2, C, (1, 0, 0), 48)
            for i in range(N):
                a = (i + ph / 4) * 2 * pi / N + sx; o = box(-.098, -.018, -.026, .098, .018, .03, lug, .006); o.matrix_basis = Matrix.Translation(V(sx, .285, zc)) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Translation((0, -.0, .25)) @ Matrix.Rotation(pi / 2, 4, 'X'); s = 1 if sx < 0 else -1; lathe([(.0095, 0), (.008, .009), (0, .012)], bolt, (sx + s * .086, .285 + sin(a) * .17, zc + cos(a) * .17), (s, 0, 0), 12)
        box(-.24, .36, .3, .24, .5, .5, m2, .016); box(-.2, .29, .34, .2, .37, .48, m, .012); [lathe([(.02, 0), (.018, .014), (0, .02)], bolt, (x, y, .3), (0, 0, -1), 6, False) for x in (-.19, -.115, -.04, .04, .115, .19) for y in (.395, .465)]; cyl2((-.33, .285, .29), (.33, .285, .29), .026, bolt); [cyl2((s * .2, .37, .4), (s * .3, .285, .3), .03, m) for s in (-1, 1)]
        for s in (-1, 1): cyl2((s * .14, .5, .42), (s * .2, 1.2, .7), .05, m); torus((s * .21, .44, .33), .034, .008, bolt, (0, 0, 1), 32, 8)
        for i in range(17): x = r.uniform(-.2, .2); y = r.choice((.05, .12, .2, .26)) * r.uniform(.6, 1.2); tube([(x, .5, .34), (x + r.uniform(-.05, .05), .4, .27), (x + r.uniform(-.09, .09), y + .06, .25), (x + r.uniform(-.13, .13), y, .23)], r.uniform(.004, .009), wire_m(i), 2)
        for x, z in ((-.33, .1), (.33, .1)):
            for _ in range(8): drip((x + r.uniform(-.09, .09), .1 + r.uniform(.05, .3), z + r.uniform(-.03, .0) - .02), r.choice((.03, .06, .1)) * r.uniform(.7, 1.2), r.uniform(.004, .008))
        for i in range(9): drip((r.uniform(-.2, .2), .295, .34), r.choice((.05, .1, .16, .22)) * r.uniform(.7, 1.1), r.uniform(.004, .008))
        yield n
def paws():
    m = rusty(31., '#4a2412', .5, .7); m2 = rusty(34., '#30251e', .7, .5); tip = metal('#8a857a', .35, .28, gloss=.9, seed=4.); bolt = metal('#6f6b62', .55, .34, gloss=.85, seed=7.); br = [plain(c, .6, 0, .3, .7) for c in ('#2b2016', '#4a3622', '#15100b', '#6a5030')]
    for k, (cx, cz, lean) in enumerate(((.38, .52, .16), (-.12, .2, -.2))):  # сначала дальняя, потом та, что у самого лица
        n = f'feet_comet_{k}'; layer(n); r = random.Random(40 + k); P = lambda x, y, z: (cx + x, y, cz + z)
        lathe([(0, .11), (.09, .11), (.115, .125), (.12, .16), (.1, .175), (.075, .19), (.06, .24), (0, .24)], m2, P(0, 0, 0), (0, 1, 0), 48); [lathe([(.011, 0), (.01, .008), (0, .012)], bolt, P(cos(a) * .12, .145, sin(a) * .12), (cos(a), 0, sin(a)), 6, False) for a in [i * pi / 5 for i in range(10)]]
        for i in range(7):
            a = -pi / 2 + (i - 3) * .86 + r.uniform(-.08, .08); q = lambda p, y, d=0.: P(cos(a + d) * p, y, sin(a + d) * p); K = r.uniform(.92, 1.1); ax = (-sin(a), 0, cos(a)); A, B = q(.1, .16), q(.23 * K, .2)
            [cyl2(Vector(A) + Vector(ax) * s * .015, Vector(B) + Vector(ax) * s * .015, .0105, m) for s in (-1, 1)]; drum(A, .024, .026, m2, bolt, ax); drum(B, .026, .026, m2, bolt, ax); loft([B, q(.285 * K, .165, .02), q(.31 * K, .09, .03), q(.315 * K, .004, .04)], [.021, .02, .014, .002], m, 18, 9); loft([q(.312 * K, .075, .031), q(.317 * K, .035, .036), q(.316 * K, .002, .04)], [.0135, .009, .0012], tip, 16, 8)
            if r.random() < .8: drip((B[0], B[1] - .024, B[2]), r.choice((.03, .06, .1, .14)) * r.uniform(.7, 1.1), r.uniform(.003, .006))
        for i in range(2300): a = r.random() * 6.283; p = .03 + .075 * r.random() ** .6; e = r.uniform(.09, .25); j = lambda: r.uniform(-.008, .008); c = cos(a), sin(a); tube([P(c[0] * p, .125, c[1] * p), P(c[0] * (p + e * .35) + j(), .07, c[1] * (p + e * .35) + j()), P(c[0] * (p + e * .75) + j(), .012 + r.uniform(0, .02), c[1] * (p + e * .75) + j())], r.uniform(.0011, .0024), r.choice(br), 1)
        top = P(lean * .55, .66, .12); [cyl2(Vector(P(s * .032, .22, 0)), Vector(top) + Vector((s * .03, 0, 0)), .0165, m) for s in (-1, 1)]; cyl2(P(0, .22, .01), at(P(0, .22, .01), top, .5), .011, bolt); cyl2(at(P(0, .22, .01), top, .46), top, .018, m2); drum(top, .06, .06, m2, bolt); [cyl2(Vector(top) + Vector((s * .03, 0, 0)), P(lean * 1.6 + s * .03, 1.35, .5), .018, m) for s in (-1, 1)]
        for i in range(6): x = r.uniform(-.03, .03); tube([P(x, .23, -.02), P(x + r.uniform(-.05, .05), .4, -.05 - r.uniform(0, .04)), tuple(Vector(top) + Vector((x, 0, -.03)))], r.uniform(.004, .009), wire_m(i), 3)
        for i in range(15): x = r.uniform(-.34, .34); y = r.uniform(.05, .42); z = r.uniform(-.02, .3); tube([P(x, 1.3, z + .1), P(x + r.uniform(-.06, .06), .75, z), P(x + r.uniform(-.1, .1), y + .1, z - .03), P(x + r.uniform(-.16, .16), y, z - r.uniform(0, .08))], r.uniform(.004, .011), wire_m(i), 3)
        [drip(at(P(0, .24, -.02), top, r.random()), r.choice((.05, .1, .2)) * r.uniform(.7, 1.2), r.uniform(.003, .007)) for _ in range(7)]; [ball(P(r.gauss(0, .16), .002, r.gauss(-.05, .12)), r.uniform(.03, .09), slime(), (1.2, .05, .8), 28) for _ in range(6)]
        yield n
def bare():
    m = skin(); nail = plain('#0b0c10', .14, 0, .5, .3, .7, 14.); star = [glow('#dfeaff', k) for k in (2, 5, 14)]; t = T('rag'); g = t.pos(); w = t.noise(t.scale(g, (40, 40, 3)), 2, 6, .65); c = t.noise(g, 8, 7, .65); rag = t.set(col=t.mix(t.step(c, .4, .7), '#07080b', '#1a1a1d'), rough=.8, nor=t.bump(w * .7 + c * .4, .8, .008), sheen=.3)
    for k, (cx, cz, turn) in enumerate(((.3, .5, -.75), (-.06, .22, .8))):
        n = f'feet_eclipse_{k}'; layer(n); r = random.Random(50 + k); s = 1 if cx > 0 else -1; P = lambda x, y, z: (cx + x * cos(turn) + z * sin(turn), y, cz + z * cos(turn) - x * sin(turn)); body = []; L = lambda Q, R, fl=1.: body.append(loft(Q, R, m, 20, 6, fl))
        L([P(0, 1.3, .3), P(.01, .75, .2), P(0, .36, .16), P(0, .17, .17), P(0, .07, .19)], [.075, .066, .043, .046, .052]); L([P(0, .15, .16), P(-.005, .115, .06), P(-.01, .07, -.06), P(-.01, .04, -.13)], [.05, .056, .05, .034]); L([P(s * .05, .12, .17), P(s * .052, .13, .15)], [.02, .021])
        for i, (x, ln, th) in enumerate(((-.05, .19, .021), (-.022, .2, .0165), (.004, .19, .0155), (.028, .17, .0145), (.05, .14, .0135))):  # длинные пальцы, суставы торчат вверх, когти в пол
            x *= s; q = [P(x * .8, .05, -.08), P(x * 1.25, .045, -.12), P(x * 1.6, .06 + th, -.12 - ln * .42), P(x * 1.85, .034, -.12 - ln * .78), P(x * 1.95, .017, -.12 - ln)]; L(q, [th * 1.1, th * 1.15, th * 1.2, th * .95, th * .85]); e = Vector(q[-1]); loft([tuple(e + Vector((0, .004, .012))), tuple(e + Vector((0, .008, -.03))), tuple(e + Vector((0, -.013, -.062)))], [th * .8, th * .55, .001], nail, 16, 8); L([P(x * .3, .13, .06), P(x * .8, .075, -.06), P(x * 1.2, .052, -.12)], [.008, .0095, .009])
        fuse(body, .0042, m, 7, .012, .03)
        for i in range(11):  # рваный подол
            a = r.uniform(.9, 5.4); R = r.uniform(.1, .17); y = r.choice((.12, .2, .3, .42)) * r.uniform(.8, 1.2); b = r.uniform(-.06, .06); w0 = r.uniform(.03, .06); Q = [P(sin(a) * R * .8, 1.3, .24 - cos(a) * R * .7), P(sin(a) * R, .75, .18 - cos(a) * R), P(sin(a) * R * 1.2 + b, y + .2, .16 - cos(a) * R * 1.1), P(sin(a) * R * 1.3 + b * 2, y, .15 - cos(a) * R * 1.2)]; loft(Q, [w0, w0 * 1.05, w0 * .8, w0 * .12], rag, 14, 7, .1)
            if r.random() < .6: drip(Q[-1], r.choice((.02, .05, .09)), r.uniform(.003, .006))
        for i in range(16): y = r.uniform(.2, .8); a = r.uniform(-1.2, 1.2); ball(P(sin(a) * .058, y, .17 + (y - .2) * .1 - cos(a) * .06), r.choice((.0012, .0018, .0026)), r.choice(star), seg=8)
        [ball(P(r.gauss(0, .11), .002, r.gauss(-.05, .13)), r.uniform(.025, .08), slime(), (1.2, .05, .8), 28) for _ in range(7)]
        if k == 0:  # рука свисает рядом, почти до пола
            was = set(Set.all[n]); tips = hand(m, nail, .012); new = [o for o in Set.all[n] if o not in was]; H = Matrix.Translation(V(cx + .3, .56, cz - .08)) @ Matrix.Rotation(-.35, 4, 'Z') @ Matrix.Rotation(pi, 4, 'Y') @ Matrix.Scale(.27, 4)
            for o in new: o.matrix_basis = H @ o.matrix_basis
            for q in tips: e = H @ V(*q); drip((e.x, e.z - .02, e.y), r.choice((.03, .07, .12)), .004)
        yield n
FEET = {'lunokhod': wheels, 'comet': paws, 'eclipse': bare}
if __name__ == '__main__':
    k = float(sys.argv[2]) if len(sys.argv) > 2 else 1.; J = {'fist': lambda: fist(int(900 * k), max(20, int(72 * k))), 'claw': lambda: claw(int(900 * k), max(20, int(72 * k))), 'palm': lambda: palm(int(900 * k), max(20, int(72 * k))), 'floor': lambda: floor_view(int(900 * k), max(20, int(80 * k))), **{w: (lambda w=w: floor_view(int(810 * k), max(20, int(64 * k)), who=w)) for w in FEET}}
    for j in sys.argv[1].split(','): J[j]()
