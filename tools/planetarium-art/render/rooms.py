import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from room import *
from math import atan2
def vestibule():
    s = Room(9, 3.6, 6.4, back=.56, cx=.44); layer('base'); s.shell('#6f7f88', '#35585c', 1.35, 'check', ('#6a675c', '#26292c'), .45, .55, .5, 21., {'back': s.holes((1.82, 0, 1.56, 2.5)), 'right': s.holes((2.2, 0, 1.1, 2.1))}); s.door('right', 2.2, 1.1); s.clock(5.3, 2.75, .2); s.star(('back', .6, 2.9), ('back', 4.6, 3.1), ('back', 8.6, 3.2), ('right', 2.0, 2.9), ('left', 2.4, 2.8), ('left', 4, 2.4))
    f = metal('#5a5444', .55, .4, seed=4.); br = brass(.35)  # стеклянные двери на крыльцо
    for a in ((1.7, 0, 1.82, 2.62), (3.38, 0, 3.5, 2.62), (1.7, 2.5, 3.5, 2.62)): s.b('back', a[0], a[1], -.2, a[2], a[3], .05, f)
    for u in (1.82, 2.6):
        for a in ((0, 0, .08, 2.5), (.7, 0, .78, 2.5), (.08, 0, .7, .3), (.08, 2.38, .7, 2.5), (.08, 1.06, .7, 1.14)): s.b('back', u + a[0], a[1], -.12, u + a[2], a[3], -.06, f)
        s.b('back', u + (.64 if u < 2 else .08), .95, -.06, u + (.7 if u < 2 else .14), 1.45, -.0, br, .012)
    quad([s.on('back', a, b, -.09) for a, b in ((1.82, 0), (3.38, 0), (3.38, 2.5), (1.82, 2.5))], glass('#a8bcc4', .7)); quad([s.on('back', a, b, -3.2) for a, b in ((-1, -.5), (6.5, -.5), (6.5, 4), (-1, 4))], glow('#24407a', 1.0)); snow = plain('#c4d0e2', .95, 0, .6, 0); box(-6, -.12, 6.62, 2.5, .03, 9.7, snow, .02); r = random.Random(2)
    for i in range(9): ball((-3.2 + i * .3, .0, 7.3 + r.random() * 1.6), .3, snow, (1.6, .45 + r.random() * .4, 1))
    for x, h in ((-2.6, 1.7), (-2.0, 2.3), (-1.2, 1.9)): [lathe([(0, .0), (.5 - k * .13, 0), (0, .75)], plain('#0c1522', .95, 0, .8, 0), (x, h * .28 + k * h * .22, 9.2), (0, 1, 0), 9, False) for k in range(3)]
    light('AREA', s.on('back', 2.6, 1.7, -.6), '#8fb0f0', 60, 1.6, to=s.on('back', 2.7, 0, 3), gloss=False); s.pic('back', 3.95, 1.35, 1.05, .95, TX + '/plan.png', .03, .5, .5)
    for a in ((3.9, 1.3, 5.05, 1.35), (3.9, 2.3, 5.05, 2.35), (3.9, 1.3, 3.95, 2.35), (5.0, 1.3, 5.05, 2.35)): s.b('back', a[0], a[1], 0, a[2], a[3], .045, wood('#3a2414', axis=0), .006)
    # касса
    wd = wood('#553218', '#201007', 0, .5, .85, seed=3.); s.b('back', 6.2, 1.2, 0, 8.4, 2.5, .07, wd, .01); s.b('back', 6.35, 1.3, .06, 8.25, 2.35, .072, plain('#04070c', .06, 0, .02, .5), 0); [s.b('back', u, 1.3, .07, u + .06, 2.35, .11, wd, .006) for u in (6.3, 7.0, 7.65, 8.22)]; s.b('back', 6.6, 2.58, .0, 8.0, 2.9, .08, metal('#7a5f30', .5, .4, seed=6.), .012); text('КАССА', s.on('back', 7.3, 2.735, .085), .24, brass(.1), .012, SF + 'Arial Bold.ttf'); box(1.55, 0, 5.1, 4.1, 1.08, 5.9, wood('#4c2c14', '#1a0c05', 1, .5, .9, seed=7.), .01); box(1.5, 1.08, 5.05, 4.2, 1.15, 5.95, wd, .012); lathe([(0, .02), (.12, .02), (.14, .035), (.15, .03), (.14, 0)], br, (2.55, 1.15, 5.3)); s.hang(2.6, 2.75, 5.0, 85, r=.28); s.hang(-1.9, 2.95, 4.6, 0, False)
    box(-4.45, .2, 3.4, -4.3, .95, 4.9, metal('#59635e', .7, .5, seed=2.), .01); [box(-4.31, .22, 3.45 + i * .14, -4.24, .93, 3.53 + i * .14, metal('#6a7570', .7, .5, seed=3.), .02) for i in range(10)]; s.junk(150, 3); s.stars and None
    s.chair(-3.55, 5.5, 2.2, (pi / 2, 0), .2); s.books(-3.95, 5.95, 7, 3); s.bucket(-.6, 5.95); s.sheets(-.9, 4.3, 16, 5); s.sheets(2.6, 4.9, 9, 6, .3); s.planks(-4.3, 5.7, 4, 7, 1.7, pi); s.carton(-3.1, 6.05, .3); s.bottles(-.3, 6.1, 3, 2); s.cable((-4.4, .02, 5.2), (-2.9, .02, 4.6), (-1.7, .02, 5.2), (-.4, .02, 4.7), (.9, .02, 5.6))
    layer('front'); box(1.5, 0, 3.9, 2.2, 1.12, 5.1, wood('#4c2c14', '#1a0c05', 1, .5, .9, seed=8.), .01); [box(1.485, .12, z, 1.5, 1.0, z + .32, wood('#3e2310', '#160a04', 1, .5, .9, seed=9.), .01) for z in (3.96, 4.34, 4.72)]; box(1.42, 1.12, 3.85, 2.3, 1.2, 5.15, wd, .014)
    for x, z in ((-2.15, 3.8), (3.55, 4.4)): lathe([(.3, 0), (.3, .16), (.27, .2), (.24, .24), (.235, 3.3), (.27, 3.36), (.3, 3.42), (.3, 3.6)], wall('#76868c', '#35585c', 1.35, .55, .8, x, '#9a7d48', 3.6), (x, 0, z), seg=48)
    [box(-4.1, .4, 2.72 + i * .15, -2.1, .44, 2.84 + i * .15, wood('#5a3618', '#20100a', 0, .4, .95, seed=i + 1.), .008) for i in range(4)]; [box(-4.1, .55 + i * .16, 3.3, -2.1, .67 + i * .16, 3.33, wood('#5a3618', '#20100a', 0, .4, .95, seed=i + 5.), .008) for i in range(2)]; ir = metal('#23272a', .6, .5); [(tube([(x, 0, 2.75), (x, .4, 2.75), (x, .4, 3.3), (x, .85, 3.36)], .018, ir, smooth=False), tube([(x, .4, 3.28), (x, 0, 3.34)], .018, ir, smooth=False)) for x in (-3.9, -2.3)]
    world('#22345a', .10); light('AREA', (-1, 3.3, 1.2), '#7f9ad0', 14, 2.5, to=(-1, 0, 5), gloss=False); return s, 1.7
def workshop():
    s = Room(6, 3.2, 5.4, back=.62); layer('base'); s.shell('#66747a', '#3a5560', 1.35, 'concrete', ('#4e4f4a', '#33352f'), .5, .3, .62, 41., {'back': s.holes((2.75, 0, .9, 2.1))}); s.door('back', 2.75, .9, col='#46514a', mat='metal'); s.clock(4.75, 2.65, .16); s.star(('back', .3, 2.8), ('back', 2.45, 2.8), ('back', 5.6, 2.85), ('left', 1.5, 2.7), ('left', 3.2, 2.4), ('right', 1, 2.8)); s.pic('back', .85, 1.25, 1.5, 1.1, TX + '/blueprint.png', .012, .8, .45); [s.b('back', u, v, .0, u + .025, v + .025, .025, brass(.4), .004) for u, v in ((.9, 2.29), (2.1, 2.29), (.9, 1.3))]
    st = metal('#6a7074', .5, .35, gloss=.7, seed=2.); rs = metal('#5a4630', .9, .6, seed=3.); s.b('back', 3.95, 1.3, 0, 5.75, 2.3, .035, wood('#4a3520', '#20140a', 0, .1, .9, seed=2.), .006); r = random.Random(4)
    for i in range(8):
        u = 4.08 + i * .215; L = .3 + (i * 37 % 5) * .07; x, y, z = s.on('back', u, 2.17, .06); cyl((x, z, y), (x, z - .03, y), .008, st); k = i % 4
        if k == 0: box(x - .012, y - L, z - .012, x + .012, y - .05, z + .012, wood('#6a4420', axis=1, seed=i + 1.), .005); box(x - .065, y - .07, z - .02, x + .065, y - .01, z + .02, st, .006)
        elif k == 1: box(x - .014, y - L, z - .006, x + .014, y - .04, z + .006, st, .004); torus((x, y - .03, z), .03, .011, st, (0, 0, 1), 24); torus((x, y - L, z), .026, .01, st, (0, 0, 1), 24)
        elif k == 2: box(x - .006, y - L, z - .006, x + .006, y - .12, z + .006, st, .002); lathe([(0, 0), (.02, 0), (.022, .06), (.017, .13), (0, .13)], plain('#6a2414', .35), (x, y - .13, z), (0, 1, 0), 16)
        else: [box(x + q * .02 - .01, y - L, z - .006, x + q * .02 + .01, y - .02, z + .006, rs, .004, None) for q in (-1, 1)]; torus((x, y - .1, z - .01), .018, .008, st, (0, 0, 1), 20)
    for x, z, R in ((-2.35, 5.0, .42), (-1.62, 5.12, .3)):  # шестерни у стены
        g = lathe([(R * .14, -.03), (R * .3, -.04), (R * .3, -.02), (R * .78, -.018), (R * .8, -.045), (R, -.045), (R, .045), (R * .8, .045), (R * .78, .018), (R * .3, .02), (R * .3, .04), (R * .14, .03)], rs, (x, R * 1.06, z), (.05, .12, -1), 80)
        for i in range(22): a = i * 2 * pi / 22; c = Vector((x + cos(a) * R * 1.03, R * 1.06 + sin(a) * R * 1.03, z + .0)); o = box(-.028 * R * 2, -.03, -.04, .028 * R * 2, .04, .04, rs, .005); o.rotation_euler = (0, -a + pi / 2, 0); o.location = V(*c)
    s.hang(.7, 2.35, 4.2, 60, r=.27); s.junk(130, 5, big=.9)
    for i in range(16): a, x, z = r.random() * 6, r.uniform(-2.7, 2.4), r.uniform(2.4, 5.1); cyl((x, z, .012), (x + cos(a) * .12 * r.random(), z + sin(a) * .1, .012), .01, rs, seg=8)
    [tube([(x0, 3.05, 5.32), (x0 + 1, 2.98, 5.34), (x0 + 2, 3.03, 5.33)], .014, plain('#08090a', .5)) for x0 in (-3, -1, 1)]; cyl((-3, 5.3, 2.9), (3, 5.3, 2.9), .035, metal('#6b3a22', .9, .6))
    s.planks(-2.85, 4.4, 5, 6, 1.9, pi); s.bucket(-.95, 5.05); s.bottles(-1.05, 4.5, 4, 5); s.planks(-1.7, 3.6, 3, 9, 1.2); s.carton(-.35, 5.1, .1, .9) if False else None; s.sheets(-.9, 3.2, 8, 4, .4); s.cable((-2.9, .02, 3.1), (-1.6, .02, 4.3), (-.6, .02, 3.9), (.4, .02, 3.3), (1.5, .02, 3.6))
    layer('front'); wd = wood('#6a4322', '#2a160a', 0, .15, 1., seed=4.); box(.45, .86, 4.0, 2.55, .94, 4.6, wd, .012); [box(x, 0, z, x + .11, .86, z + .11, wood('#4e3018', '#1c0e06', 1, .1, .9, seed=x + z), .008) for x in (.5, 2.38) for z in (4.03, 4.45)]; box(.52, .2, 4.05, 2.48, .24, 4.55, wd, .006); box(.5, .74, 4.02, 2.5, .86, 4.05, wd, .006)
    box(.72, .94, 4.12, 1.02, 1.1, 4.36, metal('#46565e', .6, .5, seed=5.), .012); lathe([(0, 0), (.08, 0), (.085, .2), (.06, .22), (0, .22)], rs, (1.3, .94, 4.25)); box(1.6, .94, 4.1, 1.98, 1.04, 4.38, metal('#5a3a20', .8, .5, seed=6.), .01); torus((2.22, .99, 4.22), .1, .045, plain('#08090a', .5), (0, 1, 0), 40); [cyl((1.05 + i * .06, 4.08, .95), (1.1 + i * .05, 4.2, .95), .012, st, seg=12) for i in range(5)]; [box(.75 + i * .33, .24, 4.15, 1.0 + i * .33, .24 + .16 + .1 * (i % 3), 4.45, (rs, metal('#46565e', .6, .5, seed=5.), wd)[i % 3], .01) for i in range(5)]
    box(2.15, .82, 1.9, 3, .92, 4.0, wd, .012); box(2.2, 0, 1.95, 2.34, .82, 2.1, wd, .008); vi = metal('#39505a', .55, .45, seed=7.); box(2.2, .92, 2.5, 2.56, .97, 2.85, vi, .01); box(2.28, .97, 2.58, 2.5, 1.04, 2.78, vi, .02); box(2.22, 1.04, 2.53, 2.33, 1.2, 2.83, vi, .012); box(2.42, 1.04, 2.53, 2.52, 1.2, 2.83, vi, .012); box(2.33, 1.13, 2.54, 2.35, 1.2, 2.82, st, .002); box(2.4, 1.13, 2.54, 2.42, 1.2, 2.82, st, .002); cyl((2.08, 2.68, 1.09), (2.66, 2.68, 1.09), .018, st); cyl((2.1, 2.56, 1.0), (2.1, 2.8, 1.18), .008, st)
    world('#22345a', .08); light('AREA', (-2, 3.0, 1.5), '#7f9ad0', 9, 2., to=(-1.4, 0, 5), gloss=False); return s, 1.9
def carpet(x0, x1, z0, z1, m, seed):  # дорожка: волны, складки поперёк, загнутые и рваные края
    r = random.Random(seed); nx, nz = 26, int((z1 - z0) * 26); F = [(r.uniform(z0, z1), r.uniform(.05, .12), r.uniform(.012, .05), r.uniform(-.5, .5)) for _ in range(9)]; f = [r.uniform(0, 6) for _ in range(5)]; vs = []
    for i in range(nz + 1):
        z = z0 + (z1 - z0) * i / nz; sh = .045 * sin(z * .9 + f[0]) + .02 * sin(z * 2.3 + f[1])
        for j in range(nx + 1):
            u = j / nx * 2 - 1; x = (x0 + x1) / 2 + u * (x1 - x0) / 2 + sh + (abs(u) > .97) * r.uniform(-.018, .012); y = .008 + .004 * sin(z * 5 + u * 3 + f[2]) + .003 * sin(z * 13 + u * 7 + f[3]); y += sum(h * math.exp(-((z - zz - u * sl * .3) / w) ** 2) for zz, w, h, sl in F); e = max(0, abs(u) - .8) / .2; y += e ** 2 * .035 * max(0, sin(z * 1.7 + f[4] + (u > 0) * 2)) ** 3; vs.append(V(x, y, z))
    return mesh(vs, [(i * (nx + 1) + j, i * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j + 1, (i + 1) * (nx + 1) + j) for i in range(nz) for j in range(nx)], m, 0, True)
def corridor(right):
    s = Room(3.4, 3.1, 9, back=.27); layer('base'); H = {'back': s.holes((.25, 0, .95, 2.1), (2.0, 0, .95, 2.1)), 'right': s.holes((3.9, 0, 1, 2.1)), 'left': s.holes((3.6, 0, 1.2, 2.1))} if right else {'back': s.holes((.35, 0, .95, 2.1), (2.1, 0, .95, 2.1)), 'left': s.holes((3.35, 0, 1, 2.1)), 'right': s.holes((3.6, 0, 1.2, 2.1))}
    s.shell('#75837f', '#4b4a3c' if right else '#2c5650', 1.5, 'concrete', ('#4c4d4a', '#33342f'), .5, .55, .52, 67. if right else 61., H)
    if right: s.door('back', .25, .95, col='#4a4a4c', mat='metal'); s.door('back', 2.0, .95); s.door('right', 3.9, 1); s.door('left', 3.6, 1.2, col='#4c5c63', boss=True, mat='metal')
    else: s.door('back', .35, .95); s.door('back', 2.1, .95, col='#4a4a4c', mat='metal'); s.door('left', 3.35, 1); s.door('right', 3.6, 1.2, col='#4c5c63', boss=True, mat='metal')
    s.clock(1.65 if right else 1.68, 2.32, .16); s.star(*((('left', 1.6, 2.5), ('left', 3, 2.6), ('right', 5.3, 2.75), ('right', 6.6, 2.85), ('left', 5.2, 2.7), ('back', 1.7, 2.75)) if right else (('left', 1.6, 2.5), ('left', 3, 2.6), ('right', 1.6, 2.5), ('right', 3, 2.6), ('left', 5.2, 2.7), ('right', 6.2, 2.6))))
    carpet(-.5, .5, .3, 8.7, rag('#26304a' if right else '#4a1719', '#7a7256', .5, 2. if right else 5., .7), 7 if right else 6); n = 60
    if right:
        for y, x, R, m in ((2.75, 1.6, .07, metal('#5a666c', .6, .5, seed=1.)), (2.5, 1.62, .045, metal('#6b3a22', .9, .6, seed=2.)), (2.3, 1.64, .03, metal('#4a565c', .6, .5, seed=3.))): cyl((x, 0, y), (x, 9, y), R, m); [(cyl((x, z, y), (x, z + .06, y), R * 1.25, metal('#4a5050', .8, .5), bevel=.006), box(x, y - .01, z + .02, 1.7, y + .01, z + .04, metal('#4a5050', .8, .5), 0)) for z in (1.2, 2.6, 4, 5.4, 6.8, 8.2)]
        s.b('left', 5.0, .5, 0, 7.95, 2.6, .002, picture(TX + '/notches.png', .9, .2), 0) if False else s.pic('left', 5.0, .45, 2.95, 2.1, TX + '/notches.png', .004, .95, .1)
    else:
        wd = wood('#4a2c14', '#1a0d06', 1, .5, .8, seed=2.)
        for a in ((4.65, .65, 6.45, .77), (4.65, 2.33, 6.45, 2.45), (4.65, .77, 4.77, 2.33), (6.33, .77, 6.45, 2.33)): s.b('left', a[0], a[1], 0, a[2], a[3], .06, wd, .015)
        s.b('left', 4.75, .75, 0, 6.35, 2.35, .02, mirrorm(), 0); q = [s.on('left', a, b, .024) for a, b in ((6.1, 1.2), (5.0, 1.2), (5.0, 1.95), (6.1, 1.95))]; quad(q, picture(TX + '/win_in.png', .3, .15, 1.6)); [s.b('left', a, b, .02, c, d, .032, brass(.5), .004) for a, b, c, d in ((4.96, 1.16, 6.14, 1.2), (4.96, 1.95, 6.14, 1.99), (4.96, 1.2, 5.0, 1.95), (6.1, 1.2, 6.14, 1.95))]; light('POINT', s.on('left', 5.5, 1.5, .5), '#ffb365', 3, .2, gloss=False)
    s.hang(0, 2.75, 5.4, 42, r=.22, fill=.2); s.hang(0, 2.75, 2.2, 0, False, r=.22); light('POINT', (0, 1.6, 8.5), '#7f9ee2', 7, .4, gloss=False); s.junk(110, 7 if right else 8, big=.8); world('#22345a', .06)
    k = -1 if right else 1; s.chair(k * 1.25, 6.75, k * 1.9, (pi / 2, 0), .2) if False else None; s.carton(k * 1.35, 6.9, .2, .95); s.books(k * 1.4, 6.35, 7, 4); s.sheets(k * 1.0, 6.2, 12, 6, .28); s.planks(k * 1.6, 7.6, 4, 5, 1.7, 0 if k > 0 else pi); s.bucket(k * 1.35, 3.15); s.bottles(-k * 1.4, 8.6, 3, 7); s.sheets(-k * .95, 2.6, 8, 8, .25); s.cable((k * 1.6, .02, 2.4), (k * .9, .02, 3.6), (k * 1.3, .02, 5.6), (k * .8, .02, 7.4), (k * 1.5, .02, 8.8))
    layer('front')
    if right: cyl((1.45, 2.6, 0), (1.45, 2.6, 3.1), .09, metal('#5c4636', .85, .55, seed=4.)); [cyl((1.45, 2.6, y), (1.45, 2.6, y + .08), .115, metal('#4a5050', .8, .5), bevel=.008) for y in (.5, 1.7, 2.8)]
    else:
        m = metal('#5b665f', .75, .5, seed=5.); [box(1.5, .1, 1.75 + i * .1, 1.66, .72, 1.82 + i * .1, m, .025) for i in range(11)]; cyl((1.58, 1.7, .16), (1.58, 2.9, .16), .025, m); cyl((1.58, 1.7, .66), (1.58, 2.9, .66), .025, m); cyl((1.58, 2.9, .66), (1.58, 2.9, 3.1), .025, m)
    return s, 2.0
def patches(s, L):  # L: имя, что спрятать, что показать, слой, прямоугольник на картинке
    def go(O, spp, ex):
        for name, off, on, lay, q in L:
            q = [max(0, q[0]), max(0, q[1]), min(VW, q[2]), min(VH, q[3])]; q = [int(q[0] / 4) * 4, int(q[1] / 4) * 4, -int(-q[2] / 4) * 4, -int(-q[3] / 4) * 4]; show(off, False); show(on, True); R = (q[0] / VW, 1 - q[3] / VH, q[2] / VW, 1 - q[1] / VH)
            if lay == 'sprite': hold(['base'], True); render(f'{O}_{name}.png', spp, {'base'} | set(on), R, ex, True); hold(['base'], False)
            elif lay == 'front': render(f'{O}_{name}.png', spp, {'front'} | set(on), R, ex, True)
            else: render(f'{O}_{name}.png', spp, {'base', 'open'} | set(on), R, ex, False)
            show(on, False); show(off, True); s.rects[name] = [lay, *q]
    s.extra = go
def planet(c, r, a, b, bands=0, seed=0., m=None, hole=0):
    if m is None:
        t = T('planet'); g = t.scale(t.obj(), 1, (seed, seed * 2, 0)); n = t.noise(g, 1.2 / r, 9, .68, .5); x, y, z = t.xyz(t.obj()); f = t.step(n, .35, .65); ch = t.noise(g, 4.5 / r, 8, .72); fine = t.noise(g, 26 / r, 5, .65); w = warp(t, g, 5, .05 * r)
        if bands: f = t.step(t.math('SINE', (z * (bands * 3.1 / r)) + n * 1.6) * .5 + .5, .2, .8)
        k = t.step(ch * .75 + n * .25, .55, .565); k2 = t.step(ch * .75 + n * .25, .61, .625); cr = (1 - t.step(t.voro(warp(t, w, 9, .02 * r), .95 / r, 'DISTANCE_TO_EDGE'), .0, .016)) * t.step(n, .4, .55); col = t.mix(f, a, b); col = t.mix(t.step(fine, .4, .75) * .45, col, t.mix(.7, col, '#0d0a07')); pap = t.mix(t.step(fine, .35, .7), '#8f8468', '#55492f'); col = t.mix(k, col, pap); col = t.mix(k2, col, '#241c12'); col = t.mix(cr * .9, col, '#070504')
        st = t.step(t.noise(t.scale(g, (5 / r * .3, 5 / r * .3, .5 / r * .3)), 1.5, 5), .53, .72); col = t.mix(st * .7, col, '#120d08'); go = t.step(z + (t.noise(t.scale(g, (1, 1, .1)), 9 / r * .4, 3) - .5) * r * 1.5, r * .5, r * .68); col = t.mix(go, col, SLIME); sm = t.step(n, .5, .8) * .5; col = t.mix(sm, col, '#1a130c')
        m = t.set(col=col, rough=t.lerp(go, t.lerp(k, .5 + fine * .2, .92), .1), nor=t.bump(t.lerp(go, ch * .3 + fine * .2 - k * .5 - k2 * .5 - cr * .8, .9), .8, .012 * r / .3), coat=.05)
    o = lathe([(max(1e-4, r * sin(pi * i / 72)), -r * cos(pi * i / 72)) for i in range(73)], m, (0, 0, 0), seg=128); q = random.Random(int(seed * 10) + 3); D_ = [(Vector((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(), q.uniform(.12, .4), q.uniform(.03, .12)) for _ in range(9)]
    for v in o.data.vertices:  # мятый шар, а не ровный мячик
        n = v.co.normalized(); d = sum(k * max(0, 1 - (n - p).length / w) ** 1.5 for p, w, k in D_); v.co *= 1 - d + .012 * sin(n.x * 9 + seed) * sin(n.z * 7)
    if hole:  # дыра: видно пустоту внутри
        import bmesh; b = bmesh.new(); b.from_mesh(o.data); h = Vector((-.35, -.75, .5)).normalized(); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[f for f in b.faces if (f.calc_center_median().normalized() - h).length < hole * (1 + .25 * sin(atan2(f.calc_center_median().x, f.calc_center_median().z) * 9))], context='FACES'); b.to_mesh(o.data); b.free()
    [strand(c[0] + q.uniform(-.5, .5) * r, c[1] - r * .86, c[2] - r * q.uniform(0, .4), q.uniform(.05, .3), q.uniform(.003, .007)) for _ in range(5)]; return _sc2(o, c)
def gap(o, seed):  # кольцо погнуто, кусок выломан
    import bmesh; r = random.Random(int(seed * 100)); A0, W = r.uniform(-2.4, -1.2), r.uniform(.1, .3); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.delete(b, geom=[f for f in b.faces if abs(atan2(f.calc_center_median().y, f.calc_center_median().x) - A0) < W + r.uniform(-.03, .03)], context='FACES')
    for v in b.verts: t = atan2(v.co.y, v.co.x); v.co.z += .02 * sin(t * 3 + seed * 5) + .05 * math.exp(-((t - A0 - W) / .3) ** 2) * (1 if seed < 1 else -1); v.co.xy *= 1 + .006 * sin(t * 11)
    b.to_mesh(o.data); b.free()
def _sc2(o, c): o.location = V(*c); return o
def rod(s, x, y, z, m): cyl((x, z, y), (x, z, s.h), .013, m); lathe([(0, 0), (.06, 0), (.07, .03), (0, .03)], m, (x, s.h - .03, z))
def blob(x, z, R, seed, y=.003):  # лужа
    r = random.Random(seed); k = [r.uniform(0, 6.3) for _ in range(4)]; n = 60; P = [(x + cos(a) * R * q, y, z + sin(a) * R * q * .8) for i in range(n) for a in [i * 2 * pi / n] for q in [1 + .22 * sin(2 * a + k[0]) + .13 * sin(3 * a + k[1]) + .08 * sin(5 * a + k[2]) + .04 * sin(9 * a + k[3])]]; return mesh([V(*p) for p in P], [tuple(range(n))], plain('#06090c', .02, 0, .01, 0, 1.))
def observatory():
    s = Room(9, 4.2, 6.4, back=.54, cx=.55); layer('base'); W4 = (.9, 2.9, 5.1, 7.2); s.shell('#647484', '#34505e', 1.35, 'wood', ('#4a3624', '#2c1d11'), .4, .35, .5, 5., {'back': s.holes(*[(u, 1.4, 1, 1.35) for u in W4]), 'left': s.holes((2.2, 0, 1.1, 2.1))}, slit=(-.55, .75, 1.2)); [s.pane('back', u, 1.4, 1, 1.35, 9) for u in W4]; s.door('left', 2.2, 1.1); s.clock(4.45, 2.2, .2); s.star(('back', .4, 3.4), ('back', 3.9, 3.5), ('back', 8.6, 3.2), ('right', 2, 2.8), ('right', 4, 2.4), ('left', 1.7, 3), ('left', .8, 2.2))
    rl = metal('#5a666c', .6, .4, gloss=.3, seed=2.); [(box(x - .05, 4.05, 1.0, x + .05, 4.22, 6.6, rl, .008), [box(x - .08, 4.0, z, x + .08, 4.06, z + .1, rl, .006) for z in (1.6, 2.8, 4.0, 5.2)]) for x in (-.6, .8)]; quad([(-4, 9, -2), (4, 9, -2), (4, 9, 14), (-4, 9, 14)], glow('#0c1a3c', 1.4)); r = random.Random(9); [ball((r.uniform(-2, 2), 8.6, r.uniform(1, 13)), r.choice((.004, .006, .01)), glow('#dfe8ff', 40), seg=8) for _ in range(260)]
    for x0 in (-2.6, 2.6): cyl((x0, .8, 4.1), (x0, 6.4, 4.1), .05, rl)
    br = brass(.3, '#b48a38', .28, .8); en = metal('#6d7a78', .4, .35, seed=5.); dk = metal('#262c30', .5, .4, seed=6.); wt = wood('#5a3c1e', '#23140a', 1, .4, .8, seed=3.)
    def small(x, z, turn):
        [cyl((x, z, 1.14), (x + a, z + b, 0), .017, wt, .012) for a, b in ((-.36, .14), (.36, .14), (.02, -.42))]; lathe([(0, 0), (.05, 0), (.05, .05), (.03, .08), (0, .08)], br, (x, 1.12, z)); a, c = ((x + .02, 1.24, z - .34), (x - .02, 1.34, z + .34)) if turn else ((x + .3, .9, z - .42), (x - .14, 1.5, z + .22)); A, C = Vector(a), Vector(c); d = (C - A).normalized(); L = (C - A).length
        lathe([(.105, 0), (.115, .0), (.118, .1), (.1, .11), (.096, L * .8), (.07, L * .82), (.066, L), (0, L)], en, a, tuple(d)); lathe([(.1, .03), (.1, .02), (0, .035)], realglass(.02, '#8fb0d8'), a, tuple(d)); torus(tuple(A + d * .015), .112, .01, br, tuple(d)); torus(tuple(A + d * L * .5), .1, .008, br, tuple(d)); lathe([(.03, 0), (.03, .12), (0, .12)], br, tuple(C), tuple(d), 24)
        if turn: ball(tuple(A + d * .05), .03, glow('#a9c4f2', .7))
    for i, (x, z) in enumerate(((-3.35, 4.5), (-2.2, 4.8), (-1.05, 4.5))): layer(f'tele{i}a'); small(x, z, False); layer(f'tele{i}b'); small(x, z, True)
    layer('base'); s.junk(120, 11)
    s.bucket(.35, 4.35); s.chair(.7, 5.7, .5); s.sheets(1.2, 4.9, 14, 9); s.books(-.1, 6.05, 8, 4); s.carton(-4.0, 5.95, -.2, 1.2); s.planks(3.9, 6.05, 4, 5, 1.9, .3); s.planks(2.2, 5.8, 3, 8); s.bottles(-1.7, 6.1, 4, 3); s.cable((-4.4, .02, 3.6), (-2.8, .02, 5.4), (-.8, .02, 5.5), (1.5, .02, 5.9), (4.3, .02, 5.3))
    layer('front'); box(1.4, 0, 3.35, 2.4, .1, 4.3, dk, .02); lathe([(.36, .1), (.34, .16), (.2, .3), (.17, .9), (.2, 1.0), (.2, 1.1), (0, 1.1)], dk, (1.9, 0, 3.85)); A, C = Vector((.95, 1.0, 2.9)), Vector((2.75, 2.4, 4.65)); d = (C - A).normalized(); L = (C - A).length; [box(1.9 + q * .42 - .05, 1.05, 3.6, 1.9 + q * .42 + .05, 1.85, 4.0, dk, .03) for q in (-1, 1)]; box(1.43, 1.0, 3.6, 2.37, 1.12, 4.0, dk, .03)
    lathe([(.3, .06), (.34, .0), (.375, 0), (.38, .03), (.38, .3), (.365, .32), (.36, L * .62), (.345, L * .64), (.31, L), (.18, L + .04), (.165, L + .22), (.12, L + .24), (.11, L + .5), (.13, L + .5), (.13, L + .56), (0, L + .56)], en, tuple(A), tuple(d), 72); lathe([(.31, .1), (0, .14)], realglass(.02, '#7fa0c8'), tuple(A), tuple(d)); [torus(tuple(A + d * q), R, .014, br, tuple(d), 72) for q, R in ((.02, .378), (.3, .38), (L * .63, .362), (L * .98, .32))]; [lathe([(0, 0), (.02, 0), (.02, .02), (0, .024)], br, tuple(A + d * (L * .63) + Vector((0, 0, 0))), tuple(d)) for _ in (0,)]
    up = Vector((-.35, .85, -.2)).normalized(); f0, f1 = A + d * .5 + up * .47, A + d * 1.7 + up * .45; cyl((f0.x, f0.z, f0.y), (f1.x, f1.z, f1.y), .055, br); [cyl((q.x, q.z, q.y), ((q - up * .12).x, (q - up * .12).z, (q - up * .12).y), .02, br) for q in (f0.lerp(f1, .2), f0.lerp(f1, .8))]; lathe([(.05, -.03), (.2, -.03), (.21, 0), (.2, .03), (.05, .03)], br, (1.4, 1.5, 3.8), (-1, 0, 0)); [cyl((1.38, 3.8, 1.5), (1.38, 3.8 + .19 * cos(a), 1.5 + .19 * sin(a)), .01, br) for a in (0, 1.57, 3.14, 4.71)]
    light('SPOT', (.1, 8.5, 3.0), '#a8c0f0', 5200, .5, to=(.1, 0, 4.4), spot=.42, blend=.5, gloss=False); s.hang(-2.4, 2.9, 3.0, 0, False); light('POINT', (3.4, 2.4, 3.2), '#ffb568', 40, .3, gloss=False); light('POINT', (-1.2, 2.2, 2.4), '#ffb568', 34, .4, gloss=False); light('AREA', (-2.4, 3.4, 2.2), '#8fa8e0', 40, 1.6, to=(-2.2, .8, 5), gloss=False); world('#22345a', .16)
    patches(s, [(f'p{i}', [f'tele{i}a'], [f'tele{i}b'], 'base', s.project([(x - .5, 0, z - .45), (x + .5, 1.75, z - .45), (x, 1.75, z + .3)])) for i, (x, z) in enumerate(((-3.35, 4.5), (-2.2, 4.8), (-1.05, 4.5)))]); return s, 1.5
def planets():
    s = Room(6, 4, 7, back=.52); layer('base'); W3 = (.9, 2.9, 4.9); s.shell('#66788a', '#35566a', 1.35, 'check', ('#5a5d5a', '#282d32'), .5, .75, .58, 13., {'back': s.holes((3.7, 0, .95, 2.1)), 'right': s.holes((3.1, 0, 1, 2.1)), 'left': s.holes(*[(u, 1.5, .95, 1.4) for u in W3])}); [s.pane('left', u, 1.5, .95, 1.4, 16) for u in W3]; s.door('back', 3.7, .95); s.door('right', 3.1, 1); s.clock(1.75, 3.3, .17); s.star(('back', .5, 3.4), ('back', 2.9, 3.4), ('back', 5.5, 2.9), ('left', 2.4, 3.2), ('left', 4.4, 3.2), ('right', 2, 3), ('right', 4.6, 2.6)); s.pic('back', 1.1, 1.05, 1.35, 1.75, TX + '/poster.png', .012, .8, .45); [s.b('back', u, v, 0, u + .03, v + .03, .02, brass(.4), .004) for u, v in ((1.12, 2.75), (2.4, 2.75), (1.12, 1.07), (2.4, 1.07))]
    ir = metal('#2c3236', .5, .4, seed=1.); P = lambda x, y, z, R, a, b, bn=0, sd=0.: (planet((x, y, z), R, a, b, bn, sd), rod(s, x, y + R * .98, z, ir)); P(-2.1, 3.15, 5.2, .34, '#8a4a28', '#4a2414', 0, 3.); P(2.45, 3.05, 5.4, .24, '#7d92a8', '#3f5468', 3, 5.); P(1.75, 1.35, 4.5, .34, '#2f5f86', '#6a7a4a', 0, 9.); P(-1.75, 1.75, 4.3, .24, '#a8946a', '#6a5638', 4, 12.); blob(1.35, 4.55, .95, 3); blob(.2, 5.6, .4, 5); s.junk(120, 13); [tube([(x0, 3.9, 6.9), (x0 + 1.3, 3.78, 6.93), (x0 + 2.8, 3.88, 6.92)], .014, plain('#08090a', .5)) for x0 in (-2.8, 0)]
    planet((-.35, .3, 6.05), .36, '#6a4a3a', '#3a2620', 0, 21., None, .62); s.chair(-2.55, 6.5, -.6); s.carton(2.6, 6.6, .4, 1.1); s.sheets(-.2, 6.2, 9, 3, .3); s.planks(-2.9, 5.6, 3, 4, 1.6, pi); s.bucket(2.65, 5.7, pi / 2); s.cable((-2.9, .02, 4.0), (-1.9, .02, 6.2), (-.4, .02, 6.6), (.5, .02, 6.1), (2.7, .02, 6.2))
    layer('front'); S = (1.02, 2.62, 3.9); planet(S, .6, '#b08c4e', '#7a5a30', 5, 2.); rod(s, S[0], S[1] + .58, S[2], ir); q = Vector((.3, .82, .5)).normalized(); t = T('ring'); g = t.obj(); x, y, z = t.xyz(g); rr = t.math('SQRT', x * x + y * y); bn = t.noise(t.vec(rr * 14, 0., 0.), 3, 4); gr = t.noise(g, 7, 8, .7); pt = t.step(gr, .52, .6); oz = t.step(t.noise(t.scale(g, 1, (4, 2, 0)), 2.2, 5, .6), .55, .6); mr = t.set(col=t.mix(oz, t.mix(pt * .85, t.mix(t.step(bn, .35, .65), '#6d5530', '#a88c56'), t.mix(t.step(t.noise(g, 30, 5), .4, .6), '#2a170c', '#4d3a22')), SLIME), rough=t.lerp(oz, t.lerp(pt, .5, .92), .1), metal=.15, nor=t.bump(t.lerp(oz, gr * .6 - pt * .5 + t.noise(g, 40, 5) * .2, 1.), .6, .006))
    for a, b in ((.8, 1.06), (1.1, 1.3), (1.33, 1.4)): o = lathe([(a, -.006), (b, -.006), (b, .006), (a, .006), (a, -.006)], mr, (0, 0, 0), (0, 1, 0), 160, False); gap(o, a); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(V(*q)); o.location = V(*S)
    planet((-2.05, 1.05, 3.1), .34, '#9a5c30', '#c09868', 6, 7.); rod(s, -2.05, 1.38, 3.1, ir)
    light('POINT', (.6, 3.4, 3.0), '#ffb568', 60, .12, gloss=True); light('SPOT', (-.6, 3.7, 3.2), '#ffc07a', 130, .1, to=(-1.0, 1.6, 7), spot=.8, blend=.8, gloss=False); light('POINT', (0, 1.6, 3.4), '#ffb568', 26, .5, gloss=False); light('AREA', (0, 3.6, 2.0), '#8fa8e0', 34, 2.2, to=(.2, 0, 5), gloss=False); world('#22345a', .16); return s, 1.7
def cushion(x0, y0, z0, x1, y1, z1, m, seed=0, sag=.012, p=5.):  # подушка: скруглённая, мятая, продавленная
    import bmesh; b = bmesh.new(); bmesh.ops.create_cube(b, size=2.); bmesh.ops.subdivide_edges(b, edges=b.edges[:], cuts=9, use_grid_fill=True); r = random.Random(seed); f = [r.uniform(0, 6) for _ in range(6)]; me = D.meshes.new('cu'); c = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); h = ((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2)
    for v in b.verts:
        q = v.co; k = (abs(q.x) ** p + abs(q.y) ** p + abs(q.z) ** p) ** (1 / p); q = q / k; X, Y, Z = q.x, q.z, q.y; w = sag * (sin(X * 5 + f[0]) * sin(Y * 4 + f[1]) + .6 * sin(X * 9 + Y * 7 + f[2]) + .4 * sin(Y * 13 + f[3])); d = -sag * 1.6 * math.exp(-(X * X + Y * Y) * 2.2); v.co = V(c[0] + X * h[0] + (w if abs(X) > .9 else 0) * .4, c[1] + Y * h[1] + (w + d if abs(Y) > .9 else 0) * .7, c[2] + Z * h[2] + (w + d if abs(Z) > .8 else 0) * (1 if Z < 0 else -1) * -1)
    b.to_mesh(me); b.free(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); return reg(D.objects.new('cu', me), m)
def seat_parts():
    c = rag('#6e2a28', None, .5, 3., .55); dk = metal('#1c2024', .7, .45, seed=9.); wd = wood('#3a2414', '#140a05', 2, .4, .9, seed=2.); ply = wood('#4a2f1a', '#1c0f07', 1, .3, .95, seed=4.); cur = Set.cur; Set.cur = None; q = {}
    base = [cushion(-.225, .5, .14, .225, .985, .225, c, 3), box(-.235, .42, .222, .235, 1.0, .236, ply, .008)] + [box(x, .0, -.06, x + .035, .6, .17, dk, .014) for x in (-.272, .237)] + [box(x - .03, .0, -.12, x + .065, .025, .22, dk, .008) for x in (-.272, .237)] + [box(x - .012, .585, -.2, x + .047, .615, .2, wd, .012) for x in (-.272, .237)] + [cyl((-.25, .13, .43), (.25, .13, .43), .012, dk, seg=12)]
    q['up'] = base + [cushion(-.215, .41, .03, .215, .85, .115, c, 5), box(-.2, .43, .018, .2, .82, .034, ply, .006)]; q['down'] = base + [cushion(-.215, .38, -.26, .215, .475, .15, c, 6, .016), box(-.2, .365, -.24, .2, .382, .13, ply, .006)]
    q['torn'] = [base[1], *base[2:]] + [box(-.2, .43, .018, .2, .82, .034, ply, .006)]
    for o in {o for L in q.values() for o in L}: o.hide_render = True
    Set.cur = cur; return q
def put_seat(parts, x, z, a, name, jit=None):
    J = Matrix.Identity(4)
    if jit: J = Matrix.Rotation(jit[0], 4, 'Z') @ Matrix.Rotation(jit[1], 4, 'X') @ Matrix.Rotation(jit[2], 4, 'Y')
    bpy.context.view_layer.update()
    for o in parts: n = o.copy(); n.hide_render = False; bpy.context.scene.collection.objects.link(n); n.matrix_world = Matrix.Translation(V(x, 0, z)) @ Matrix.Rotation(a, 4, 'Z') @ J @ o.matrix_world; Set.all.setdefault(name, []).append(n)
def projector(x, z, K=1.):
    m = metal('#2b333a', .35, .32, gloss=.5, seed=3.); d = metal('#14181c', .3, .4, seed=4.); br = brass(.3, '#a07c38', .3, .8); r = random.Random(6); Y0, Y1, R = 1.32, 2.5, .42
    for y in (Y0, Y1):
        ball((x, y, z), R, m); torus((x, y, z), R * 1.005, .012, br, (0, 1, 0))
        for i in range(34): a = r.uniform(0, 6.283); b = math.asin(r.uniform(-.85, .85)); n = Vector((cos(a) * cos(b), sin(b), sin(a) * cos(b))); c = Vector((x, y, z)) + n * R * .97; q = r.uniform(.03, .055); lathe([(q, 0), (q, .06), (q * .8, .075), (q * .75, .05), (0, .05)], d if i % 3 else br, tuple(c), tuple(n), 20); lathe([(q * .75, .055), (0, .062)], realglass(.02, '#8fb0d8'), tuple(c), tuple(n), 16)
    lathe([(.24, Y0 + .3), (.2, Y0 + .4), (.2, Y1 - .4), (.24, Y1 - .3)], d, (x, 0, z)); [cyl((x + cos(a) * .27, z + sin(a) * .27, Y0 + .25), (x + cos(a) * .27, z + sin(a) * .27, Y1 - .25), .018, m) for a in [i * pi / 5 for i in range(10)]]; [torus((x, y, z), .275, .016, br, (0, 1, 0)) for y in (Y0 + .4, (Y0 + Y1) / 2, Y1 - .4)]
    for q in (-1, 1): [cyl((x + q * .5, z + b, 1.9), (x + q * .95, z + b * 6, .05), .035, d) for b in (-.08, .08)]; cyl((x + q * .3, z, 1.9), (x + q * .56, z, 1.9), .06, m); lathe([(.06, 0), (.14, .0), (.14, .06), (0, .06)], m, (x + q * .5, 1.9, z), (q, 0, 0))
    lathe([(0, 0), (1.15, 0), (1.15, .08), (1.1, .1), (0, .1)], d, (x, 0, z), seg=64)
RW_ = 6.6; CZ = 5.6
def hall(lit=1., win=2.2, stars=260, sky=True):  # общий зал: и для камеры, и для меню, и за окном аппаратной
    W = wall('#5a6a80', '#2c4250', 1.35, .5, .7, 31., '#8a7040', 2.9); lathe([(RW_ + .3, -.05), (RW_ + .3, 0), (RW_, 0), (RW_, 2.9), (RW_ + .3, 2.9)], W, (0, 0, CZ), seg=160); box(-8, -.1, -3, 8, 0, 14, floor('concrete', '#46423f', '#2b2a2b', wet=.25, seed=4.), 0); lathe([(RW_ + .02, 2.82), (RW_ - .12, 2.84), (RW_ - .14, 2.98), (RW_ + .02, 3.0)], metal('#3a4248', .5, .4), (0, 0, CZ), seg=160)
    t = T('dome'); g = t.scale(t.pos(), 1, (0, 0, 0)); m = t.noise(g, 1.2, 7, .65); d = t.step(m, .45, .75); mid = t.noise(g, 5, 8, .7); ru = t.step(t.noise(g, .9, 7, .7, .5), .54, .66); go = t.step(t.noise(g, .55, 5, .6, .4), .58, .63); cr = (1 - t.step(t.voro(warp(t, warp(t, g, 1.2, .4), 7, .04), .55, 'DISTANCE_TO_EDGE'), 0., .02)) * d; pl = t.step(mid * .6 + m * .4, .57, .585); c = t.mix(d, '#5a6474', '#2e333c'); c = t.mix(t.step(mid, .35, .7) * .5, c, '#1c2026'); c = t.mix(pl, c, '#241f1a'); c = t.mix(ru * .65, c, '#2a1810'); c = t.mix(cr, c, '#050505'); c = t.mix(go * .95, c, SLIME); dome = t.set(col=c, rough=t.lerp(go, .78, .14), nor=t.bump(t.lerp(go, mid * .6 - pl * .6 - cr, 1.), .5, .02)); H = 3.9; lathe([(RW_ * cos(i * pi / 80), 2.95 + H * sin(i * pi / 80)) for i in range(41)], dome, (0, 0, CZ), seg=160)
    rb = metal('#39434e', .3, .5); [tube([(RW_ * .994 * cos(e) * cos(a), 2.95 + H * .994 * sin(e), CZ + RW_ * .994 * cos(e) * sin(a)) for e in [j * pi / 24 for j in range(12)]], .012, rb, 1) for a in [i * 2 * pi / 28 for i in range(28)]]; [torus((0, 2.95 + H * .994 * sin(e), CZ), RW_ * .994 * cos(e), .01, rb, (0, 1, 0), 160, 6) for e in (.22, .45, .7, .95, 1.2)]
    r = random.Random(31)
    if sky:
        for i in range(stars): a, e = r.uniform(0, 6.283), math.asin(r.uniform(.06, 1)); ball((RW_ * .985 * cos(e) * cos(a), 2.95 + H * .985 * sin(e), CZ + RW_ * .985 * cos(e) * sin(a)), r.choice((.005, .006, .008, .012)), glow('#dce6ff', 30), seg=8)
    fr = brass(.35, '#8f7036', .4, .4); zb = CZ + math.sqrt(RW_ ** 2 - 1.6 ** 2) - .02
    for a in ((-1.62, .78, 1.62, .92), (-1.62, 2.33, 1.62, 2.47), (-1.62, .92, -1.48, 2.33), (1.48, .92, 1.62, 2.33), (-.52, .92, -.47, 2.33), (.47, .92, .52, 2.33)): box(a[0], a[1], zb - .1, a[2], a[3], zb + .4, fr, .012)
    quad([(-1.5, .9, zb + .05), (1.5, .9, zb + .05), (1.5, 2.35, zb + .05), (-1.5, 2.35, zb + .05)], picture(TX + '/win_in.png', .3, .1, win)); quad([(-1.5, .9, zb), (1.5, .9, zb), (1.5, 2.35, zb), (-1.5, 2.35, zb)], glass('#a8bcc4', .35))
    if win: light('AREA', (0, 1.6, zb - .25), '#ffb365', 26 * lit, 2.4, to=(0, .4, 6), gloss=False)
def star_hall():
    s = Room(12, 6, 12, eye=3.5, back=.6, hy=.34, ox=2.3, cx=.38); layer('base'); hall(); pr = seat_parts(); s.star(); s.stars = [s.p(*p) for p in ((-3.0, 2.55, 11.4), (3.3, 2.55, 11.2), (0, 2.75, 12.0), (-5.6, 2.5, 8.9), (5.4, 2.5, 9.2), (-6.2, 2.4, 7.4), (6.2, 2.4, 7.4))]
    fr = metal('#454a48', .5, .5, seed=1.); wd = metal('#4a4a4c', .6, .5, seed=2.)
    for th in (-.63, .63, -1.42, 1.42):  # двери по кругу
        M = Matrix.Translation(V(sin(th) * (RW_ - .03), 0, CZ + cos(th) * (RW_ - .03))) @ Matrix.Rotation(-th, 4, 'Z'); G = []; q = lambda *a, **k: G.append(box(*a, **k)); layer('base'); q(-.69, 0, -.05, -.6, 2.29, .1, fr); q(.6, 0, -.05, .69, 2.29, .1, fr); q(-.69, 2.2, -.05, .69, 2.29, .1, fr); q(-.6, 0, -.01, .6, 2.2, .02, plain('#020304', .9, 0, 0, 0), 0); q(-.06, 2.36, -.04, .06, 2.46, .0, fr); s.lamps.append(s.p(*(lambda v: (v.x, v.z, v.y))(M @ V(0, 2.41, -.05))))
        layer('shut'); [q(x0, .02, -.03, x1, 2.18, .0, wd, .006) for x0, x1 in ((-.59, -.01), (.01, .59))]; [q(x0, .3, -.045, x1, 2.0, -.03, wd, .006) for x0, x1 in ((-.5, -.1), (.1, .5))]; [G.append(lathe([(0, -.04), (.1, -.04), (.115, -.05), (.115, -.02)], plain('#04070c', .08), (x, 1.6, 0), (0, 0, 1), 32)) for x in (-.3, .3)]
        layer('open'); [G.append(o) for o in (box(-1.2, .02, -.1, -.62, 2.18, -.06, wd, .006), box(.62, .02, -.1, 1.2, 2.18, -.06, wd, .006))]
        for o in G: o.matrix_world = M @ o.matrix_world
    layer('base'); L = []
    for i in range(1, 8):
        R = 5.7 - i * .56; N = round(R * 4.2)
        for j in range(N):
            a = pi * (.1 + (.8 * (j + .5)) / N)
            if abs(a - pi / 2) < .16 + .12 / R: continue
            L.append((cos(a) * R, 6.1 + sin(a) * R * .86, i, a))
    want = {}
    for n, row in ((1, 7), (2, 5), (3, 4), (4, 2), (5, 1)): want[n] = sorted((q for q in L if q[2] == row), key=lambda q: abs(q[0] - 1.35) if q[2] != 7 else abs(q[0] - 1.2))[0]
    for q in L:
        x, z, i, a = q; lay = 'base' if z > 8.3 else 'front'; n = next((k for k, v in want.items() if v == q), None); ang = a - pi / 2
        if n: put_seat(pr['up'], x, z, ang, f'seat{n}u'); put_seat(pr['down'], x, z, ang, f'seat{n}d'); want[n] = (*q, lay)
        else:
            q_ = random.Random(int(x * 97 + z * 131)); u_ = q_.random()
            if u_ < .05: continue  # место пустое: вырвали с болтами
            put_seat(pr['torn' if u_ < .14 else 'down' if u_ < .24 else 'up'], x, z, ang, lay, (q_.gauss(0, .05), q_.gauss(0, .035) - (.22 if u_ > .95 else 0), q_.gauss(0, .025)))
    layer('front'); projector(0, 5.4); layer('base'); s.junk(60, 17, near_walls=False); q = random.Random(77); ch = []
    for _ in range(330):  # тяжи с карниза и рёбер купола
        c = q.uniform(.02, pi - .02) ; c = round(c * 9) / 9 + q.gauss(0, .025); R_ = RW_ - .16; L_ = q.choice((.1, .2, .35, .6, .9)) * q.uniform(.5, 1.3); w = q.uniform(.004, .013); P = [(cos(c) * R_, 2.84 - L_ * i / 9, CZ + sin(c) * R_) for i in range(10)]; W_ = [w * (1.9 * (1 - i / 9) ** 4 + .6) for i in range(10)]; P += [(P[-1][0], P[-1][1] - w * a, P[-1][2]) for a in (1.5, 3, 3.8)]; W_ += [w * 1.35, w * .9, .0002]; ch.append(rope(P, W_))
    many(ch, slime()); s.hl = {}; s.crumbs(900, 5); s.sheets(-1.2, 9.6, 14, 3, .8); s.sheets(2.0, 8.6, 12, 4, .8); s.planks(-3.4, 9.9, 4, 3, 1.8); s.carton(3.2, 10.6, .4, 1.3)
    light('AREA', (0, 5.8, 6), '#8fa8e0', 190, 4, to=(0, 0, 6.5), gloss=False); light('AREA', (3.4, 3.4, 3.2), '#b4c4ea', 60, .5, to=(-1.0, .6, 8.2), gloss=True); light('AREA', (-2.3, 4.6, .6), '#a9bce8', 80, 1.5, to=(0, 1.5, 7), gloss=False); world('#22345a', .06)
    patches(s, [(f'n{n}', [f'seat{n}u'], [f'seat{n}d'], q[4], s.project([(q[0] - .5, 0, q[1] - .4), (q[0] + .5, 1.1, q[1] - .4), (q[0] + .5, 0, q[1] + .3)])) for n, q in want.items()]); s.keep = [(f'seat{n}u', q[4]) for n, q in want.items()]; return s, 1.6
def lecturer():
    s = Room(6, 3.2, 5.4, back=.54, cx=.52); layer('base'); s.shell('#7a7684', '#4a4a4e', 1.35, 'wood', ('#543820', '#301e10'), .4, .15, .42, 33., {'back': s.holes((2.8, 0, .9, 2.1)), 'left': s.holes((1.95, 0, 1, 2.1))}); s.door('back', 2.8, .9); s.door('left', 1.95, 1); s.clock(2.2, 2.55, .16); s.star(('back', .4, 2.8), ('back', 2.5, 2.8), ('back', 5.6, 2.6), ('left', 1.4, 2.6), ('left', 3.4, 2.7), ('right', .5, 2.75)); wd = wood('#4a2c14', '#1a0d06', 1, .5, .8, seed=2.)
    for a in ((.4, .95, 2.4, 1.05), (.4, 2.45, 2.4, 2.55), (.4, 1.05, .5, 2.45), (2.3, 1.05, 2.4, 2.45)): s.b('right', a[0], a[1], 0, a[2], a[3], .05, wd, .015)
    s.b('right', .5, 1.05, 0, 2.3, 2.45, .02, mirrorm(), 0); s.pic('back', 4.35, 1.45, .5, .68, TX + '/calendar.png', .03, .8, .35); s.b('back', 4.35, 1.45, 0, 4.85, 2.13, .028, paper('#b0a484'), .004); le = leather('#4a2018', 2.)
    box(-2.5, .1, 4.5, -.75, .3, 5.25, wood('#3a2212', '#160b05', 0, .4, .9), .02); [box(x, .28, 4.42, x + .84, .5, 5.05, le, .07) for x in (-2.46, -1.61)]; [box(x, .42, 4.98, x + .84, 1.05, 5.24, le, .08) for x in (-2.46, -1.61)]; [box(x, .1, 4.4, x + .2, .72, 5.24, le, .07) for x in (-2.66, -.77)]; [lathe([(0, .012), (.012, .01), (.016, 0)], brass(.4), (x, y, 4.985), (0, 0, -1), 12) for x in (-2.3, -2.04, -1.78, -1.44, -1.18, -.94) for y in (.66, .86)]
    q = random.Random(8); vs = []; NA, NR = 150, 34; f = [q.uniform(0, 6) for _ in range(6)]  # круглый ковёр: мятый, край рваный
    for i in range(NA):
        a = i * 2 * pi / NA; R = 1.1 + .02 * sin(a * 11 + f[0]) + q.uniform(-.018, .012)
        for j in range(NR + 1): d = j / NR; x, z = -.5 + cos(a) * R * d, 3.7 + sin(a) * R * d * .8; y = .009 + .006 * sin(x * 7 + f[1]) * sin(z * 6 + f[2]) + .035 * math.exp(-((x * .8 + z * .6 - 1.9 + .05 * sin(z * 5)) / .06) ** 2) + .026 * math.exp(-((x * .3 - z * .95 + 3.9) / .05) ** 2) + max(0, d - .86) ** 2 * 3.2 * max(0, sin(a * 2 + f[3])) ** 2; vs.append(V(x, y, z))
    mesh(vs, [(i * (NR + 1) + j, i * (NR + 1) + j + 1, ((i + 1) % NA) * (NR + 1) + j + 1, ((i + 1) % NA) * (NR + 1) + j) for i in range(NA) for j in range(NR)], rag('#47191a', '#6e5a38', .5, 4., .8, (-.5, 3.7)), 0, True)
    s.hang(.5, 2.5, 3.6, 62, r=.26, shade='#5a3a24'); light('POINT', (2.0, 1.9, 3.6), '#ffb568', 16, .3, gloss=False); s.junk(70, 21)
    s.books(-2.75, 4.0, 9, 5); s.bottles(-2.3, 3.95, 4, 6); s.chair(2.45, 4.95, 2.6, (0, pi / 2), .2); s.sheets(.75, 4.75, 12, 7, .35); s.carton(1.55, 5.1, .2, .95); s.sheets(-1.9, 3.3, 7, 8, .3)
    layer('front'); w2 = wood('#5a3820', '#22130a', 1, .4, .9, seed=5.)
    x, z = -.55, 3.3; [cyl((x + a, z + b, 0), (x + a * .9, z + b * .9, .45), .018, w2, .022) for a in (-.2, .2) for b in (-.2, .2)]; box(x - .24, .44, z - .24, x + .24, .49, z + .24, w2, .02); [cyl((x + a, z + .2, .45), (x + a, z + .27, 1.05), .017, w2) for a in (-.2, .2)]; [box(x - .21, y, z + .235, x + .21, y + .09, z + .255, w2, .01) for y in (.92, .74, .6)]
    dw = wood('#5e3a1e', '#24140a', 2, .55, .85, seed=6.); box(.95, .73, 2.5, 2.98, .8, 4.1, dw, .012); box(1.05, 0, 2.6, 1.6, .73, 4.0, wood('#4a2c16', '#1b0e07', 1, .4, .9, seed=7.), .008); [(box(1.09, y, 2.585, 1.56, y + .19, 2.605, dw, .008), lathe([(0, .02), (.014, .018), (.018, 0)], brass(.4), (1.325, y + .1, 2.585), (0, 0, -1), 16)) for y in (.06, .28, .5)]
    for i in range(6): box(1.7 + (i % 2) * .03, .8 + i * .035, 3.0, 2.15 + (i % 2) * .03, .832 + i * .035, 3.5, (paper('#a89c78'), cloth('#3f4a44', 2., .5), cloth('#5a3426', 3., .5))[i % 3], .004, ((i * 37 % 7 - 3) * .03, 1.92, 3.25))
    X, Z = 1.25, 2.9; nk = metal('#8a8a84', .15, .25, gloss=.95, seed=2.); lathe([(.036, .0), (.04, .19), (.042, .19), (.038, -.002), (0, -.002)], realglass(.01), (X, .808, Z)); lathe([(0, .004), (.0355, .004), (.038, .135), (0, .135)], realglass(.02, '#a04a14'), (X, .808, Z)); lathe([(0, 0), (.046, 0), (.05, .01), (.044, .02), (.045, .1), (.043, .1)], nk, (X, .8, Z)); tube([(X + .045, .89, Z), (X + .09, .885, Z), (X + .09, .835, Z), (X + .046, .82, Z)], .006, nk); lathe([(0, 0), (.06, .0), (.075, .012), (.074, .014), (0, .004)], nk, (X, .8, Z)); light('POINT', (X + .2, 1.25, Z - .3), '#ffb568', 3, .1); world('#22345a', .10); s.tea = s.p(X, 1.0, Z); return s, 1.4
def archive():
    s = Room(4.6, 3.3, 7, back=.44); layer('base'); s.shell('#70727e', '#48484c', 1.35, 'wood', ('#46341f', '#291a0e'), .4, .2, .5, 71., {'back': s.holes((1.98, 0, .95, 2.1)), 'left': s.holes((3.3, 0, 1, 2.1))}); s.door('back', 1.98, .95); s.door('left', 3.3, 1); s.clock(2.45, 2.75, .17); s.star(('back', .4, 2.8), ('back', 3, 2.95), ('left', 1.4, 2.7), ('left', 5, 2.7), ('right', .8, 3), ('back', 4.2, 3)); wd = wood('#5a3c20', '#22140a', 0, .3, .9, seed=1.); s.b('back', .06, 1.38, 0, 1.46, 1.43, .3, wd, .006); s.b('back', .06, 1.95, 0, 1.46, 2.0, .3, wd, .006); s.b('back', .06, 1.38, 0, .09, 2.0, .3, wd, .004); s.b('back', 1.43, 1.38, 0, 1.46, 2.0, .3, wd, .004); al = metal('#8d8b80', .3, .35, gloss=.8, seed=1.)
    for i in range(5): x, y, z = s.on('back', .21 + i * .22, 1.545, .12); tp = plain('#241309', .3, 0, .05, .3); lathe([(.0, 0), (.1, 0), (.1, .008), (0, .008)], al, (x, y, z), (0, .12, -1), 48); lathe([(0, .008), (.082, .008), (.082, .02), (0, .02)], tp, (x, y, z), (0, .12, -1), 48); [torus((x, y + .003, z - .022), R, .004, al, (0, .12, -1), 48, 8) for R in (.099, .03)]; [cyl((x + cos(a) * .03, z - .022, y + sin(a) * .03), (x + cos(a) * .097, z - .024, y + sin(a) * .097), .007, al, seg=8) for a in (.5, 2.6, 4.7)]; s.pic('back', .165 + i * .22, 1.7, .09, .09, f'{TX}/tape{i + 1}.png', .16, .8, .4)
    st = metal('#4c565a', .65, .45, seed=2.); bx = [paper('#8a7146'), paper('#6d5a3c'), cloth('#5c3524', 1., .6), cloth('#3c4a50', 2., .6)]; lb = paper('#b8ac88')
    def shelf(x0, x1, z, sd):
        r = random.Random(sd); [box(x, 0, zz, x + .04, 2.95, zz + .04, st, .004) for x in (x0, x1 - .04) for zz in (z, z + .46)]
        for i in range(6):
            y = .2 + i * .52; box(x0, y, z, x1, y + .03, z + .5, st, .004); x = x0 + .07
            while x < x1 - .22:
                w = .12 + r.random() * .22
                if r.random() < .86 and x + w < x1 - .05:
                    h = .2 + r.random() * .22; m = r.choice(bx); a = r.gauss(0, .05); zz = z + .03 + r.random() * .05; box(x, y + .03, zz, x + w, y + .03 + h, zz + .36, m, .006, (a, x + w / 2, zz + .18)); box(x - .003, y + .03 + h - .05, zz - .004, x + w + .003, y + .03 + h, zz + .365, m, .005, (a, x + w / 2, zz + .18)); box(x + w * .22, y + .03 + h * .35, zz - .006, x + w * .78, y + .03 + h * .62, zz, lb, 0, (a, x + w / 2, zz + .18))
                    if r.random() < .3: lathe([(0, 0), (.1, 0), (.1, .025), (0, .025)], al, (x + w / 2, y + .03 + h, zz + .18), seg=32)
                x += w + .015
    shelf(.75, 2.25, 6, 5); s.hang(-.3, 2.75, 4.2, 58, r=.24); s.junk(150, 23)
    s.carton(-1.95, 6.5, .1, 1.25); s.carton(-1.9, 6.45, .5, 1., True, .3); s.carton(-2.0, 5.75, -.3, 1.05); s.books(-1.45, 6.6, 9, 6); s.sheets(-1.5, 6.0, 12, 9, .25); s.books(.45, 6.75, 6, 8); s.bucket(-2.0, 4.9)
    layer('front'); shelf(.85, 2.3, 4.2, 6); shelf(1.25, 2.3, 2.5, 7); w2 = wood('#6a4a28', '#2c1a0c', 1, .1, 1., seed=4.)
    for a, b in ((-1.65, -1.45), (-1.05, -1.2)): cyl((a, 3.5, 0), (b, 3.8, 1.78), .024, w2); cyl((a, 4.25, 0), (b, 3.84, 1.78), .02, w2)
    [box(-1.63 + i * .035, i * .3 - .015, 3.47 + i * .05, -1.07 - i * .026, i * .3 + .015, 3.57 + i * .05, w2, .006) for i in range(1, 6)]; box(-1.5, 1.77, 3.7, -1.15, 1.81, 3.95, w2, .008); light('POINT', (-1.2, 2.3, 2.2), '#ffb568', 7, .3, gloss=False); world('#22345a', .10); return s, 1.5
def coat(x, y, z, ang, name):
    m = rag('#40181d', None, .5, 3., .45); dk = rag('#260f13', None, .5, 4., .3); r = random.Random(5); ph = [r.uniform(0, 6.3) for _ in range(6)]; n, K = 90, 34; vs = []; L = 1.26; G = []
    prof = [(0, .07, .06), (.05, .15, .08), (.1, .205, .1), (.2, .225, .125), (.38, .215, .125), (.55, .2, .115), (.62, .2, .115), (.75, .235, .14), (1., .28, .165), (1.26, .325, .19)]
    def P(t):
        for (a, w0, d0), (b, w1, d1) in zip(prof, prof[1:]):
            if t <= b: q = (t - a) / (b - a); q = q * q * (3 - 2 * q); return w0 + (w1 - w0) * q, d0 + (d1 - d0) * q
        return prof[-1][1:]
    for k in range(K + 1):
        t = L * k / K; w, d = P(t); f = max(0, (t - .55) / .7)
        for i in range(n): a = 2 * pi * i / n; q = 1 + f * (.10 * sin(7 * a + ph[0]) + .05 * sin(13 * a + ph[1])) + .018 * sin(5 * a + t * 9 + ph[2]) + .012 * sin(11 * a - t * 17); vs.append((cos(a) * w * q, -t + .012 * sin(a * 3 + ph[3]) * f, sin(a) * d * q))
    M = Matrix.Translation(V(x, y, z)) @ Matrix.Rotation(ang, 4, 'Z'); layer(name); G.append(mesh([V(*v) for v in vs], [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for k in range(K) for i in range(n)], m, 0, True))
    for q in (-1, 1):  # рукава
        S = []; 
        for k in range(25):
            t = k / 24; cx, cy, cz = q * (.2 + .075 * sin(t * 1.5) + .02 * t), -.09 - t * .66, -.02 - .05 * t * t; R = .078 - .018 * t
            for i in range(28): a = 2 * pi * i / 28; e = 1 + .06 * sin(3 * a + t * 14) + .05 * sin(t * 30 + a); S.append((cx + cos(a) * R * e, cy, cz + sin(a) * R * 1.05 * e))
        G.append(mesh([V(*v) for v in S], [(k * 28 + i, k * 28 + (i + 1) % 28, (k + 1) * 28 + (i + 1) % 28, (k + 1) * 28 + i) for k in range(24) for i in range(28)], m, 0, True)); G.append(lathe([(.063, 0), (.07, .0), (.07, .07), (.063, .07)], dk, (q * .295, -.79, -.07), (0, 1, 0), 24))
        lap = [(q * .02, -.02, -.085), (q * .13, -.03, -.075), (q * .15, -.14, -.122), (q * .1, -.2, -.137), (q * .015, -.36, -.142)]; G.append(mesh([V(*v) for v in lap], [(0, 1, 2, 3, 4)], dk))
    G.append(torus((0, -.02, -.01), .085, .034, dk, (0, 1, -.25), 40, 12)); G.append(box(-.21, -.63, -.128, .21, -.57, -.105, dk, .008)); G.append(torus((0, -.6, 0), .19, .016, dk, (0, 1, 0), 60, 8)); G[-1].scale = (1.06, .62, 1.9); G.append(box(-.035, -.64, -.138, .035, -.56, -.128, brass(.4), .006)); [G.append(lathe([(0, .01), (.014, .008), (.018, 0)], brass(.35), (.055, -.42 - i * .19 + (.0 if i < 1 else -.04), -.136 - .012 * i), (0, .1, -1), 20)) for i in range(4)]; [G.append(cyl((.003, -.143 - .02 * i, -.36 - i * .3), (.003, -.15 - .022 * i, -.62 - i * .3), .003, dk)) for i in range(2)]
    G.append(tube([(-.2, -.03, 0), (0, .05, 0), (.2, -.03, 0)], .012, wood('#5a3c20', '#22140a', 0))); G.append(tube([(0, .05, 0), (0, .1, 0), (.02, .13, 0), (0, .15, 0), (-.02, .13, 0)], .004, metal('#7a7a74', .3, .3, gloss=.8)))
    for o in G: o.matrix_world = M @ o.matrix_world
def cloakroom():
    s = Room(4.6, 3.2, 7, back=.44); layer('base'); s.shell('#707684', '#42544c', 1.35, 'wood', ('#4a3823', '#2b1c10'), .4, .25, .5, 52., {'right': s.holes((3.3, 0, 1, 2.1))}); s.door('right', 3.3, 1); s.clock(2.3, 2.6, .16); s.star(('back', .6, 2.8), ('back', 4, 2.8), ('left', 1.4, 2.7), ('left', 3.8, 2.6), ('right', 1.4, 2.7), ('right', 5, 2.5)); pi_ = metal('#6d7678', .45, .35, gloss=.4, seed=1.); hk = brass(.4, '#8a6a30', .35); wh = wood('#5e4226', '#2a180c', 0, .3, .8, seed=2.)
    def rack(z, sd, x0=-2.1, x1=.95):
        r = random.Random(sd); cyl((x0, z, 1.95), (x1, z, 1.95), .02, pi_); cyl((x0, z, .1), (x1, z, .1), .016, pi_); cyl((x0, z, 2.12), (x1, z, 2.12), .014, pi_)
        for x in (x0, x1): cyl((x, z, 0), (x, z, 2.14), .022, pi_); cyl((x, z - .25, .02), (x, z + .25, .02), .018, pi_)
        i = 0; x = x0 + .18
        while x < x1 - .1:
            tube([(x, 1.95 - .02, z), (x, 1.9, z), (x + .015, 1.865, z), (x, 1.85, z)], .005, hk)
            if r.random() < .72: a = r.uniform(-.7, .7); tube([(x - .19 * cos(a), 1.74, z - .19 * sin(a)), (x, 1.83, z), (x + .19 * cos(a), 1.74, z + .19 * sin(a))], .011, wh)
            if r.random() < .8: lathe([(0, 0), (.042, 0), (.044, .004), (0, .004)], hk, (x, 2.03, z - .022), (0, 0, -1), 28); q = .04; quad([(x - q, 2.03 - q, z - .027), (x + q, 2.03 - q, z - .027), (x + q, 2.03 + q, z - .027), (x - q, 2.03 + q, z - .027)], picture(f'{TX}/tag{(i + sd) % 12}.png', .4, .4))
            i += 1; x += .24
    rack(6.2, 3); rack(5.1, 4); s.hang(.2, 2.7, 4.0, 52, r=.23); s.junk(90, 25)
    s.chair(1.35, 6.45, -.5); s.carton(1.95, 6.7, .2, 1.1); s.carton(-1.95, 6.6, .3); s.bucket(1.45, 5.3); s.sheets(1.3, 4.7, 9, 5, .3); s.planks(2.2, 6.2, 3, 5, 1.7, 0); s.bottles(1.0, 6.7, 3, 4)
    layer('front'); rack(3.4, 5, -2.1, .5); w = wood('#553a20', '#20120a', 0, .4, .9, seed=5.); box(1.0, 0, 1.9, 2.3, 1.06, 2.4, wood('#48301a', '#1b1008', 1, .3, .9, seed=6.), .01); box(.92, 1.06, 1.85, 2.3, 1.12, 2.45, w, .014); [box(1.06 + i * .42, .14, 1.885, 1.42 + i * .42, .94, 1.9, w, .01) for i in range(3)]
    coat(.05, 1.8, 3.4, 1.25, 'coatA'); coat(.05, 1.8, 3.4, .12, 'coatB'); layer('puddle'); blob(.05, 3.35, .42, 8); layer('base')
    light('POINT', (-.3, 1.7, 2.3), '#ffb568', 6, .25, gloss=False); light('AREA', (-1.8, 2.6, 2.0), '#8fa8e0', 14, 1., to=(.1, 1.2, 3.5), gloss=False); world('#22345a', .10); q = s.project([(-.45, .3, 3.1), (.55, 2.02, 3.1)]); s.coat = [*s.p(.05, .5, 3.4), s.p(.05, 0, 3.4)[1]]
    patches(s, [('coatA', [], ['coatA'], 'sprite', q), ('coatB', [], ['coatB'], 'sprite', q), ('puddle', [], ['puddle'], 'sprite', s.project([(-.7, 0, 2.8), (.8, .02, 2.8), (.8, .02, 3.9)]))]); return s, 1.6
ROOMS = {'vestibule': vestibule, 'observatory': observatory, 'planets': planets, 'star_hall': star_hall, 'lecturer': lecturer, 'workshop': workshop, 'cloakroom': cloakroom, 'corridor_left': lambda: corridor(False), 'corridor_right': lambda: corridor(True), 'archive': archive}
