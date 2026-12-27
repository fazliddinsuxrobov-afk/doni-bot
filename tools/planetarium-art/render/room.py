# общие детали комнат
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit, json
HERE = os.path.dirname(os.path.abspath(__file__)); TX = HERE + '/tex'; SF = '/System/Library/Fonts/Supplemental/'
VW, VH = 760, 460
def many(chunks, m, smooth=True):  # много мелочи одним предметом: быстро считается
    vs, fs = [], []
    for v, f in chunks: n = len(vs); vs += v; fs += [tuple(i + n for i in q) for q in f]
    return mesh(vs, fs, m, smooth=smooth) if vs else None
def rope(P, R, seg=8):  # капля или тяж: кольца вдоль точек
    vs, fs = [], []
    for p, q in zip(P, R):
        for j in range(seg): a = 2 * pi * j / seg; vs.append(V(p[0] + cos(a) * q, p[1], p[2] + sin(a) * q))
    for i in range(len(P) - 1): fs += [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for j in range(seg)]
    return vs, fs
def group(fn, at, ang=0, tip=(0, 0)):  # собрать предмет у нуля и поставить на место; tip — завалить набок
    n = len(Set.all[Set.cur]); fn(); bpy.context.view_layer.update(); M = Matrix.Translation(V(*at)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Rotation(tip[0], 4, 'X') @ Matrix.Rotation(tip[1], 4, 'Y')
    for o in Set.all[Set.cur][n:]: o.matrix_world = M @ o.matrix_world
class Room:
    def __init__(s, w, h, d, eye=2, back=.5, cx=.5, hy=.42, ox=0): s.w, s.h, s.d, s.eye, s.back, s.cx, s.hy, s.ox = w, h, d, eye, back, cx, hy, ox; s.F = back * VW * d / w; s.lamps = []; s.stars = []; s.rects = {}; kit.reset()
    def p(s, x, y, z): return [round(s.cx * VW + (x + s.ox) * s.F / z, 1), round(s.hy * VH - (y - s.eye) * s.F / z, 1)]
    def on(s, side, u, v, o=0): return {'back': (u - s.w / 2, v, s.d - o), 'left': (-s.w / 2 + o, v, s.d - u), 'right': (s.w / 2 - o, v, s.d - u)}[side]
    def face(s, side): return {'back': (0, 0, -1), 'left': (1, 0, 0), 'right': (-1, 0, 0)}[side]
    def b(s, side, u0, v0, o0, u1, v1, o1, m, bevel=.008):
        a, c = s.on(side, u0, v0, o0), s.on(side, u1, v1, o1); return box(*[min(p, q) for p, q in zip(a, c)], *[max(p, q) for p, q in zip(a, c)], m, bevel)
    def pic(s, side, u, v, w, h, path, o=.012, rough=.85, dirt=.6, thick=True):  # лист на стене
        if side == 'left': q = [(u + w, v), (u, v), (u, v + h), (u + w, v + h)]
        else: q = [(u, v), (u + w, v), (u + w, v + h), (u, v + h)]
        return quad([s.on(side, a, b, o) for a, b in q], picture(path, rough, dirt))
    def star(s, *L): s.stars += [s.p(*s.on(side, u, v)) for side, u, v in L]
    def shell(s, up='#6c7c80', low='#2f5450', line=1.35, kind='tile', fl=('#5a584e', '#34383a'), size=.4, wet=.4, peel=.5, seed=1., holes={}, ceil='#3f484a', stripe='#9a7d48', near=-.6, slit=None):
        W = wall(up, low, line, peel, .8, seed, stripe, s.h)
        for side, L in (('back', s.w), ('left', s.d - near), ('right', s.d - near)):
            H = sorted(holes.get(side, [])); u = 0.
            for (u0, v0, u1, v1) in H:
                if u0 > u: s.b(side, u, 0, -.25, u0, s.h, 0, W, 0)
                if v0 > 0: s.b(side, u0, 0, -.25, u1, v0, 0, W, 0)
                s.b(side, u0, v1, -.25, u1, s.h, 0, W, 0); u = u1
            s.b(side, u, 0, -.25, L, s.h, 0, W, 0)
        X = s.w / 2 + .25; C = ceiling(ceil, seed + 2); [box(a, s.h, b, c, s.h + .1, d, C, 0) for a, b, c, d in ([(-X, near, X, s.d + .25)] if not slit else [(-X, near, slit[0], s.d + .25), (slit[1], near, X, s.d + .25), (slit[0], near, slit[1], slit[2])])]; box(-X, -.1, near, X, 0, s.d + 2.5, floor(kind, *fl, size=size, wet=wet, seed=seed), 0); box(-X, 0, near - .1, X, s.h, near, W, 0)
        s.hl = holes
        if not slit or True: s.leaks(1., seed); s.flakes(up, low, line, 60, seed); s.crumbs(900 if s.w < 7 else 1400, seed); s.pipes(int(seed) + 1)
        light('AREA', (-s.w * .32, s.h - .25, s.d - 1.3), '#9fbce0', 5 if s.w < 5 else 9, .35, to=(s.w * .1, s.h * .55, s.d), gloss=True); light('AREA', (s.w * .3, s.h - .2, s.d * .5), '#86a4d8', 4 if s.w < 5 else 7, .3, to=(s.w * .5, s.h * .6, s.d * .8), gloss=True)
        base = plain('#1c1814', .5, 0, .2, .7); dz = [(v[0] + v[2]) / 2 for v in holes.get('back', [])]
        if not slit: ruin(-s.w / 2, s.w / 2, max(2.2, near), s.d, s.h, seed, spots=8 if s.w < 7 else 11, wires=6, slabs=5, keep=[(u - s.w / 2, s.d) for u in dz] + [(sg * s.w / 2, s.d - (v[0] + v[2]) / 2) for sg, sd in ((-1, 'left'), (1, 'right')) for v in holes.get(sd, [])])
        for side, L in (('back', s.w), ('left', s.d - 1), ('right', s.d - 1)):
            u = 0.
            for (u0, v0, u1, v1) in sorted(holes.get(side, [])) + [(L, 0, L, 0)]:
                if v0 > 0: continue
                if u0 > u: s.b(side, u, 0, 0, u0, .11, .018, base, .004)
                u = u1
    def door(s, side, u, w=.9, h=2.1, col='#4a3a2a', boss=False, mat='wood', dark=True, swing=1.35):  # проём, рама, створка в двух видах
        cur = Set.cur; m = wood(col, '#1a0f08', 1, .4, .85, seed=u) if mat == 'wood' else metal(col, .6, .5, seed=u); fr = metal('#5a5038' if boss else '#454a48', .5, .5, seed=u + 1); f = .09
        s.b(side, u - f, 0, -.25, u, h + f, .035, fr); s.b(side, u + w, 0, -.25, u + w + f, h + f, .035, fr); s.b(side, u - f, h, -.25, u + w + f, h + f, .04, fr); s.lamps.append(s.p(*s.on(side, u + w / 2, h + .24, .05)))
        bx = s.b(side, u + w / 2 - .07, h + .18, 0, u + w / 2 + .07, h + .3, .05, fr, .01); lathe([(0, .03), (.02, .026), (.028, 0)], realglass(.15, '#7a1c10'), s.on(side, u + w / 2, h + .24, .05), s.face(side), 24)
        if dark:  # темнота за дверью
            W = wall('#565f60', '#2b4038', 1.3, .5, .7, 5.); s.b(side, u - .6, 0, -2.4, u + w + .6, h + .5, -2.3, W, 0); s.b(side, u - .7, 0, -2.4, u - .5, h + .5, -.25, W, 0); s.b(side, u + w + .5, 0, -2.4, u + w + .7, h + .5, -.25, W, 0); s.b(side, u - .7, h + .4, -2.4, u + w + .7, h + .5, -.25, W, 0); s.b(side, u - .7, -.1, -2.4, u + w + .7, .0, -.2, floor('concrete', seed=2.), 0)
        def leaf(M):  # створка в своих координатах: x вдоль, y вверх, z толщина; M переводит в комнату
            L = []; q = lambda *a, **k: L.append(box(*a, **k)); q(0, .015, 0, w, h - .01, .045, m, .006)
            for y0, y1 in ((.18, .9), (1.02, 1.12)) if mat == 'wood' else ((.12, .2), (1., 1.08), (1.95, 2.03)): q(.12, y0, -.012, w - .12, y1, .057, m, .012)
            L.append(lathe([(.1, -.02), (.135, -.02), (.145, -.008), (.145, .053), (.135, .065), (.1, .065)], brass(.4) if boss else metal('#6a6a62', .5, .4, gloss=.6), (w / 2, h * .72, 0), (0, 0, 1), 48)); L.append(lathe([(0, .02), (.12, .02), (.12, .024), (0, .024)], plain('#04070c', .08, 0, .02, .5), (w / 2, h * .72, -.02), (0, 0, 1), 40)); L.append(lathe([(0, .02), (.12, .02), (.12, .024), (0, .024)], plain('#04070c', .08, 0, .02, .5), (w / 2, h * .72, .025), (0, 0, 1), 40))
            for z0, z1 in ((-.05, 0), (.045, .095)): L.append(tube([(w - .09, h * .46, .02), (w - .09, h * .46, z0 if z0 < 0 else z1), (w - .2, h * .46, z0 if z0 < 0 else z1)], .011, brass(.4), smooth=False)); q(w - .125, h * .42, min(z0, z1) * .15 - .004, w - .055, h * .52, .049, brass(.6), bevel=.004)
            for o in L: o.matrix_world = M @ o.matrix_world
        def place(ang, flip=False):  # петля у края u (или у u+w), ang — на сколько открыта в комнату
            o = Vector(s.on(side, u + w if flip else u, 0, -.04)); a0 = {'back': 0, 'left': -pi / 2, 'right': pi / 2}[side]
            ux = Vector(s.on(side, 1, 0)) - Vector(s.on(side, 0, 0)); ux = -ux if flip else ux; n = Vector(s.face(side)); d = ux * cos(ang) + n * sin(ang); t = -(n * cos(ang) - ux * sin(ang)); e = lambda v: Vector((v[0], v[2], v[1])); return Matrix.Translation(V(*o)) @ Matrix((e(d), e(t), e((0, 1, 0)))).transposed().to_4x4()
        if boss: layer('bossShut'); leaf(place(0)); layer(cur); return
        layer('open'); leaf(place(swing if side == 'back' else 2.9, side == 'right' and False)); layer('shut'); leaf(place(0)); layer(cur)
    def pane(s, side, u, v, w, h, power=14, snow=True, col='#7fa3ea'):  # окно в зимнюю ночь
        f = metal('#59605c', .4, .5, seed=u); 
        for a in ((u - .07, v - .07, u + w + .07, v), (u - .07, v + h, u + w + .07, v + h + .07), (u - .07, v, u, v + h), (u + w, v, u + w + .07, v + h), (u + w / 2 - .025, v, u + w / 2 + .025, v + h), (u, v + h * .62, u + w, v + h * .62 + .04)): s.b(side, a[0], a[1], -.12, a[2], a[3], .02, f)
        s.b(side, u - .1, v - .11, -.05, u + w + .1, v - .07, .14, f); q = [s.on(side, a, b, -.06) for a, b in ((u, v), (u + w, v), (u + w, v + h), (u, v + h))]; quad(q, glass('#a8bcc4', .75)); quad([s.on(side, a, b, -.5) for a, b in ((u - .6, v - .4), (u + w + .6, v - .4), (u + w + .6, v + h + .4), (u - .6, v + h + .4))], glow('#2a4680', 1.1))
        if snow: s.b(side, u, v - .02, -.2, u + w, v + .09, -.07, plain('#c8d4e6', .9, 0, .4, 0), .03)
        c = s.on(side, u + w / 2, v + h / 2, -.3); t = Vector(s.on(side, u + w / 2, 0, 2.2)); light('AREA', c, col, power, max(w, h), to=tuple(t), gloss=False)
    def holes(s, *L): return [(u, v, u + w, v + h) for u, v, w, h in L]
    def clock(s, u, v, r=.17):
        lathe([(0, .0), (r * 1.08, 0), (r * 1.14, .02), (r * 1.14, .05), (r * 1.03, .06), (r * 1.0, .035), (0, .03)], metal('#3a3d3c', .4, .4, seed=v), s.on('back', u, v), (0, 0, -1)); x, y, z = s.on('back', u, v, .034); quad([(x - r, y - r, z), (x + r, y - r, z), (x + r, y + r, z), (x - r, y + r, z)], picture(TX + '/clock.png', .4, .6))
    def hang(s, x, y, z, w=60, on=True, r=.24, col='#ffb568', shade='#2f4a3a', fill=.35):  # эмалированный плафон
        tube([(x, s.h, z), (x + .01, (s.h + y) / 2, z), (x, y + .1, z)], .008, plain('#08090a', .5)); e = metal(shade, .45, .3, seed=x + z); lathe([(.02, .13), (.045, .12), (.05, .06), (.09, .03), (r, -.09), (r + .008, -.1)], e, (x, y, z)); lathe([(r + .006, -.1), (r - .004, -.098), (.085, .012), (.04, .036), (0, .04)], plain('#b8b2a0', .45, 0, .05, .5), (x, y, z)); ball((x, y - .03, z), .038, glow('#ffd9a0', 90 if on else 0), seg=24)
        if on: light('POINT', (x, y - .05, z), col, w * .5, .05); light('SPOT', (x, y - .02, z), col, w * 3.2, .06, to=(x, 0, z), spot=2.2, blend=.6); light('POINT', (x, max(.4, y - 1.1), z - .5), col, w * fill, .5, gloss=False)
    def junk(s, n, seed=1, zone=None, near_walls=True, big=1.):  # отставшая краска, бумажки, крошки
        r = random.Random(seed); ms = (paper('#8f856a'), wall('#6c7c80', '#6c7c80', -9., .2, .4, seed + .5), plain('#2a2622', .9), paper('#6f6650'))
        for i in range(n):
            x = r.uniform(-s.w / 2, s.w / 2); z = r.uniform(1.4, s.d)
            if near_walls and r.random() < .75: x, z = r.choice([(-s.w / 2 + abs(r.gauss(0, .3)), z), (s.w / 2 - abs(r.gauss(0, .3)), z), (x, s.d - abs(r.gauss(0, .3)))])
            k = r.choice((.02, .03, .05, .09)) * big; a = r.random() * 6.3; m = r.choice(ms); P = []
            for j in range(5): t = a + j * 1.256; q = k * r.uniform(.5, 1.2); P.append((x + cos(t) * q, .004 + r.uniform(0, k * .28), z + sin(t) * q))
            mesh([V(*p) for p in P], [(0, 1, 2, 3, 4)], m)
    # ---------- запустение, объёмом ----------
    def walls(s, near=1.5): return [('back', s.w), ('left', s.d - near), ('right', s.d - near)]
    def open_at(s, side, u, v, pad=.12): return any(a - pad < u < c + pad and b - pad < v < d + pad for a, b, c, d in s.hl.get(side, []))
    def leaks(s, k=1., seed=1):  # жижа по верху стен: тонкие блестящие струйки группами, у каждой капля на конце
        r = random.Random(seed * 13 + 7); ch = []
        for side, L in s.walls():
            for _ in range(int(L * 1.5 * k)):
                c = r.uniform(.1, L - .1); wide = r.uniform(.05, .3)
                for _ in range(r.randint(5, 16)):
                    u = c + r.gauss(0, wide); q = r.choice((.1, .18, .3, .5, .8, 1.3)) * r.uniform(.5, 1.3) * max(.25, 1 - abs(u - c) / (wide * 2.6)); R = r.uniform(.0025, .0085)
                    if not .02 < u < L - .02: continue
                    n = 12; P, W = [], []; wob = r.uniform(0, 6)
                    for i in range(n + 1): t = i / n; y = s.h - .01 - q * t; x = u + .012 * sin(t * 7 + wob) * t; P.append(s.on(side, x, y, .002 + R * .5)); W.append(R * (1.9 * (1 - t) ** 4 + .55 + .15 * sin(i * 2.1 + wob)))
                    P += [s.on(side, x, y - R * a, .002 + R * .5) for a in (.8, 2., 3.2, 3.9)]; W += [R * .8, R * 1.35, R * .9, .0002]; ch.append(rope(P, W))
        many(ch, slime())
        ch = []  # комья в углу под потолком
        for side, L in s.walls():
            for _ in range(int(L * 5 * k)): u = r.uniform(.05, L - .05); q = r.uniform(.012, .05); x, y, z = s.on(side, u, s.h - r.random() ** 2 * .07, .0); P = [(x, y + q * a, z) for a in (-.9, -.6, 0, .6, .9)]; ch.append(rope(P, [q * b for b in (.1, .8, 1.25, .8, .1)], 10))
        many(ch, slime())
    def flakes(s, up, low, line, n=60, seed=1):  # краска отстала и завилась
        r = random.Random(seed * 17 + 3); A, B = [], []
        for side, L in s.walls():
            for _ in range(int(L * n / 3)):
                u, v = r.uniform(.1, L - .1), r.choice((r.uniform(.15, s.h - .1), r.uniform(.15, line), line + r.gauss(0, .25)))
                if s.open_at(side, u, v): continue
                w, h = r.uniform(.02, .085), r.uniform(.02, .1); a = r.uniform(0, 6.3); cr = r.uniform(.3, 1.) * max(w, h); vs = []; j = [r.uniform(.75, 1.15) for _ in range(20)]
                for i in range(5):
                    for q in range(4): x, y = (i / 4 - .5) * w * j[i * 4 + q], q / 3 * h * j[q * 4 + i % 4]; lift = .004 + (q / 3) ** 2 * cr * .55; vs.append(V(*s.on(side, u + x * cos(a) - y * sin(a), v + x * sin(a) + y * cos(a), lift)))
                (A if v > line else B).append((vs, [(i * 4 + q, i * 4 + q + 1, i * 4 + q + 5, i * 4 + q + 4) for i in range(4) for q in range(3)]))
        many(A, cloth(up, 5., .7)); many(B, cloth(low, 6., .7))
    def crumbs(s, n=700, seed=1):  # крошка, штукатурка и осколки: гуще у стен
        r = random.Random(seed * 19 + 1); A, B, C = [], [], []
        for _ in range(n):
            x, z = r.uniform(-s.w / 2, s.w / 2), r.uniform(1.6, s.d)
            if r.random() < .8: x, z = r.choice([(-s.w / 2 + abs(r.gauss(0, .22)) + .02, z), (s.w / 2 - abs(r.gauss(0, .22)) - .02, z), (x, s.d - abs(r.gauss(0, .22)) - .02)])
            k = .004 + r.random() ** 3 * .045; vs = [V(x + sx * k * r.uniform(.5, 1.2), max(.001, sy * k * r.uniform(.4, .9)), z + sz * k * r.uniform(.5, 1.2)) for sx in (-1, 1) for sy in (0, 1) for sz in (-1, 1)]; f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; r.choice((A, A, B)).append((vs, f))
        for _ in range(n // 6):
            x, z = r.uniform(-s.w / 2, s.w / 2), r.uniform(1.8, s.d); k = r.uniform(.01, .05); a = r.random() * 6; C.append(([V(x + cos(a + j * 2.1) * k * r.uniform(.4, 1.3), .003 + r.uniform(0, .012), z + sin(a + j * 2.1) * k * r.uniform(.4, 1.3)) for j in range(3)], [(0, 1, 2)]))
        many(A, wall('#6b6f68', '#6b6f68', -9., .55, .6, seed + .7, '#6b6f68', 99.), False); many(B, plain('#3a2a22', .95, 0, .4, .8), False); many(C, plain('#1a2a30', .04, 0, .05, .2, 1.), False)
    def pipes(s, seed=1):  # трубы и провода по стенам
        r = random.Random(seed); m = metal('#4a5250', .85, .5, seed=seed); bk = plain('#0a0b0c', .5, 0, .2, .6)
        for side, L in s.walls(1.):
            y = s.h - r.uniform(.12, .2); P = []
            for i in range(int(L / .7) + 2): u = min(L, i * .7); P.append(s.on(side, u, y - .3 - abs(sin(i * 1.7 + seed)) * .09, .02))
            tube(P, .008, bk, 2)
        c = s.w / 2 - .09
        for sg in ((-1, 1) if s.w > 4 else ()):
            z = s.d - .1; cyl((sg * c, z, 0), (sg * c, z, s.h), .035, m); [cyl((sg * c, z, y), (sg * c, z, y + .05), .05, m, bevel=.006) for y in (.4, 1.5, 2.6)]
    def chair(s, x, z, ang=0, tip=(0, 0), y=0.):
        wd = wood('#4a2f1a', '#1c0f07', 1, .3, .95, seed=x); w0 = wood('#4a2f1a', '#1c0f07', 0, .3, .95, seed=z)
        def f():
            [box(a - .018, 0, b - .018, a + .018, .43 if b < 0 else .86, b + .018, wd, .006) for a in (-.19, .19) for b in (-.19, .19)]; box(-.215, .43, -.215, .215, .455, .205, w0, .012); [box(-.18, y0, .178, .18, y0 + .075, .196, w0, .008) for y0 in (.56, .74)]; [box(-.18, .2, b, .18, .225, b + .016, w0, .004) for b in (-.19, .175)]
        group(f, (x, y, z), ang, tip)
    def bucket(s, x, z, tip=0.):
        m = metal('#59605c', 1., .45, gloss=.4, seed=x)
        def f(): lathe([(0, .004), (.1, .004), (.105, 0), (.145, .27), (.152, .275), (.145, .28), (.138, .27), (.098, .01), (0, .01)], m); tube([(-.145, .265, 0), (-.13, .1, .13), (0, .05, .16), (.13, .1, .13), (.145, .265, 0)], .004, m, 2)
        group(f, (x, .145 if tip else 0, z), x * 7, (tip, 0))
    def carton(s, x, z, ang=0, k=1., soaked=True, y=0.):
        q = plain('#6a5236', .92, 0, .5, .9, 0, 9.); ds = plain('#1a130c', .95, 0, .5, .4); r = random.Random(x * 9 + z); a, b, h = .24 * k, .18 * k, .24 * k
        def f():
            for p in ((-a, -b, -a + .006, b), (a - .006, -b, a, b), (-a, -b, a, -b + .006), (-a, b - .006, a, b)): box(p[0], 0, p[1], p[2], h, p[3], q, .002)
            box(-a, 0, -b, a, .01, b, q, 0); box(-a + .01, h * .55, -b + .01, a - .01, h * .56, b - .01, ds, 0)
            for sg in (-1, 1): t = r.uniform(.3, 1.4); mesh([V(-a, h, sg * b), V(a, h, sg * b), V(a, h + b * .9 * sin(t), sg * (b + b * .9 * cos(t))), V(-a, h + b * .8 * sin(t), sg * (b + b * .85 * cos(t)))], [(0, 1, 2, 3)], q)
            for _ in range(9): u, v, t = r.uniform(-a * .7, a * .7), r.uniform(-b * .7, b * .7), r.random() * 6; mesh([V(u + cos(t + g) * .1 * k, h * .57 + r.random() * h * .4, v + sin(t + g) * .1 * k) for g in (.6, 2.5, 3.7, 5.7)], [(0, 1, 2, 3)], paper(('#a99b78', '#8f856a')[_ % 2]))
        group(f, (x, y, z), ang)
    def planks(s, x, z, n=3, seed=1, L=1.3, lean=None):  # доски: кучей на полу или прислонены к стене
        r = random.Random(seed); 
        for i in range(n):
            q = L * r.uniform(.6, 1.1); w = r.uniform(.05, .075); m = wood('#54402c', '#1e140c', 0, .0, 1., seed=i + seed)
            if lean is None: group(lambda: box(-q / 2, 0, -w, q / 2, .022, w, m, .004), (x + r.gauss(0, .07), .004 + i * .026, z + r.gauss(0, .07)), r.uniform(-.7, .7) + seed, (0, r.uniform(-.03, .03)))
            else: group(lambda: box(0, 0, -w, q, .022, w, m, .004), (x + i * .13, .0, z), lean + r.uniform(-.1, .1), (0, -1.22 + r.uniform(-.08, .08)))
    def bottles(s, x, z, n=4, seed=1, y=0.):
        r = random.Random(seed)
        for i in range(n):
            g = plain(('#0d2418', '#23180c', '#1b2a30')[i % 3], .06, 0, .1, .7, 1.); fl = r.random() < .4; h = r.uniform(.2, .28)
            group(lambda: lathe([(0, 0), (.034, 0), (.036, .01), (.036, h * .6), (.014, h * .78), (.013, h * .96), (.016, h), (.011, h), (.01, h * .8)], g, seg=20), (x + r.gauss(0, .16), y + (.036 if fl else 0), z + r.gauss(0, .13)), r.random() * 6, (pi / 2 if fl else 0, 0))
    def books(s, x, z, n=6, seed=1, y=0.):
        r = random.Random(seed); h = y
        for i in range(n):
            t = r.uniform(.018, .045); a, b = r.uniform(.09, .12), r.uniform(.065, .085); m = cloth(('#3d2420', '#26322e', '#3a3324', '#23262e')[i % 4], i + 1., .7); X, Z, an = x + r.gauss(0, .012 if i < n * .7 else .16), z + r.gauss(0, .012 if i < n * .7 else .12), r.uniform(-.5, .5); hh = h if i < n * .7 else y
            def f(): box(-a, 0, -b, a, .003, b, m, .001); box(-a, t - .003, -b, a, t, b, m, .001); box(-a, 0, b - .003, a, t, b, m, .001); box(-a + .004, .003, -b + .004, a - .004, t - .003, b - .003, paper('#94886a'), 0)
            group(f, (X, hh, Z), an); h += t if i < n * .7 else 0
    def sheets(s, x, z, n=14, seed=1, R=.5):  # раскиданные мятые листы
        r = random.Random(seed); A = []
        for i in range(n):
            cx, cz, a = x + r.gauss(0, R), z + r.gauss(0, R * .7), r.random() * 6; k = r.uniform(.8, 1.1); f = [r.uniform(0, 6) for _ in range(3)]; vs = [V(cx + (u * cos(a) - v * sin(a)) * k, .004 + i * .0006 + .013 * (1 + sin(u * 26 + f[0]) * cos(v * 21 + f[1])) * (abs(u * 9) + abs(v * 6)) * .5, cz + (u * sin(a) + v * cos(a)) * k) for u in [(p / 6 - .5) * .2 for p in range(7)] for v in [(p / 8 - .5) * .29 for p in range(9)]]
            A.append((vs, [(i * 9 + j, i * 9 + j + 1, i * 9 + j + 10, i * 9 + j + 9) for i in range(6) for j in range(8)]))
        many(A[::2], paper('#a2967a')); many(A[1::2], paper('#847a60'))
    def cable(s, *P, r=.012): tube(P, r, plain('#08090b', .4, 0, .2, .5, .3), 3)
    def cam(s, scale=1.25): return cam_box(VW, VH, s.w, s.h, s.d, s.eye, s.back, s.cx, s.hy, s.ox, scale)
    def project(s, pts): q = [s.p(*p) for p in pts]; xs, ys = [a[0] for a in q], [a[1] for a in q]; return [min(xs), min(ys), max(xs), max(ys)]
def show(names, on): 
    for n in names:
        for o in Set.all.get(n, []): o.hide_render = not on
def hold(names, on):
    for n in names:
        for o in Set.all.get(n, []): o.is_holdout = on
