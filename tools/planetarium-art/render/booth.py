import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
TX = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tex')
RW, H, HY = 1400, 1300, 496 / 1300  # запас по бокам: комната 1120, слева и справа ещё по 140
DZ0, DZ1, DH, DESK, WX, ZF = 2.95, 1.98, 2.12, .76, 1.5, .8
def side_boxes(st, stl, dk, br, black, rubber):  # коробки с кнопками дверей: на стене между дверью и окном
    for s in (-1, 1):
        x, y, z = s * 1.845, 1.66, 3.2; m = metal('#5d6a6c', .55, .42, seed=21. + s); box(x - .175, y - .27, z - .1, x + .175, y + .27, z, m, .016); box(x - .155, y - .25, z - .112, x + .155, y + .25, z - .095, metal('#4b585c', .6, .4, seed=22. + s), .01)
        screws([(x + a * .135, y + b * .228, z - .112) for a in (-1, 1) for b in (-1, 1)], .011, stl); q = lambda x0, y0, x1, y1, d, t, **k: quad([(x0, y0, z - d), (x1, y0, z - d), (x1, y1, z - d), (x0, y1, z - d)], picture(f'{TX}/{t}.png', .55, .35, **k)); q(x - .115, y + .135, x + .115, y + .192, .1135, 'l_door')
        lathe([(.118, 0), (.118, .012), (.108, .02), (.092, .02), (.09, .006), (.09, 0)], metal('#7d7a6e', .35, .32, gloss=.8), (x, y - .005, z - .112), (0, 0, -1)); lathe([(0, .062), (.045, .06), (.07, .052), (.08, .04), (.082, .0), (0, 0)], plain('#8a1d12', .3, 0, .06, .55, .5), (x, y - .005, z - .115), (0, 0, -1))
        for a in (-1, 1): lathe([(.02, 0), (.02, .008), (.014, .01), (0, .012)], plain('#20262a', .25), (x + a * .06, y - .19, z - .112), (0, 0, -1), 32)
        # труба с проводом от коробки к приводу двери, жёлоб вниз
        tube([(x - s * .06, y + .27, z - .04), (x - s * .06, 2.5, z - .04), (x + s * .1, 2.68, z - .05), (s * 2.12, 2.72, z - .1), (s * 2.14, 2.72, 2.95)], .019, metal('#6d7472', .5, .4, gloss=.4)); tube([(x + s * .08, y + .27, z - .03), (x + s * .1, 2.3, z - .03), (x + s * .17, 2.6, z - .04), (s * 2.13, 2.62, 2.98)], .011, rubber); [box(x - s * .06 - .032, yy, z - .062, x - s * .06 + .032, yy + .03, z, stl, .004) for yy in (2.05, 2.35)]
        for i, dx in enumerate((-.09, -.05, .0, .05, .09)): tube([(x + dx, y - .27, z - .04), (x + dx * 1.1, y - .5, z - .035 + .01 * (i % 2)), (x + dx * .9 + .015 * sin(i * 2.1), .95, z - .04), (x + dx, .3, z - .03)], (.013, .009, .015, .008, .011)[i], rubber if i % 2 else plain('#241210', .5, 0, .2, .6))
def clutter_wall(stl, dk, rubber):  # провода под потолком, листки у окна
    r = random.Random(15)
    for i in range(11): x0 = -2.1 + i * .4 + r.uniform(-.1, .1); x1 = x0 + r.uniform(.5, 1.5); y = r.uniform(2.9, 2.97); g = r.uniform(.05, .24); z = r.uniform(2.55, 3.05); tube([(x0, y, z), ((x0 * 2 + x1) / 3, y - g, z), ((x0 + 2 * x1) / 3, y - g * .9, z + .05), (min(2.15, x1), y, z + .08)], r.choice((.006, .008, .012)), rubber if i % 3 else plain('#2a1512', .5, 0, .2, .6))
    for x, L in ((-.62, .34), (-.55, .22), (.58, .4), (.66, .27)): tube([(x, 2.95, 2.3), (x + .02, 2.95 - L * .5, 2.31), (x - .01, 2.95 - L, 2.3)], .007, rubber); lathe([(.003, 0), (.0025, .03)], brass(.3), (x - .01, 2.95 - L, 2.3), (0, -1, 0), 8)
    for i, (x, y, a) in enumerate(((-1.24, 1.2, .1), (-1.02, 1.17, -.07), (1.13, 1.19, .05), (1.33, 1.24, -.12))): w, h = .1, .075; c, q = cos(a), sin(a); P = lambda u, v: (x + u * c - v * q, y + v * c + u * q, 3.136 - .004 * i - .012 * (v < 0)); quad([P(-w, -h), P(w, -h), P(w, h), P(-w, h)], picture(f'{TX}/note{i}.png', .85, .45))
def door_frames(stl, dk, rubber, black):  # рама, рельсы, короб привода: створка выезжает из него сверху
    for s in (-1, 1):
        X = lambda d: s * (2.2 - d)
        def bx(d0, y0, z0, d1, y1, z1, m, b=.01): a, c = sorted((X(d0), X(d1))); return box(a, y0, z0, c, y1, z1, m, b)
        fr = metal('#56636a', .72, .42, seed=31. + s); bl = metal('#7a7d78', .35, .28, gloss=.85, seed=4.)
        for z0, z1 in ((DZ0 - .005, DZ0 + .13), (DZ1 - .13, DZ1 + .005)):  # не вровень со стеной: иначе торец чёрный
            bx(-.2, 0, z0, .07, DH + .1, z1, fr, .014); zc = (z0 + z1) / 2; cyl((X(.105), zc, .12), (X(.105), zc, DH), .017, bl); [bx(.05, y, zc - .034, .13, y + .05, zc + .034, stl, .006) for y in (.1, .75, 1.4, DH - .06)]
            screws([(X(.07), .22 + i * .27, z0 + .03) for i in range(8)] + [(X(.07), .22 + i * .27, z1 - .03) for i in range(8)], .013, stl, (-s, 0, 0))
        bx(-.2, -.01, DZ1, .05, .03, DZ0, stl, .004); quad([(X(-.05), .031, DZ1), (X(.05), .031, DZ1), (X(.05), .031, DZ0), (X(-.05), .031, DZ0)], picture(f'{TX}/hazard.png', .6, .6))
        # короб привода
        hb = metal('#4b5a60', .62, .42, seed=33. + s); bx(-.02, DH, DZ1 - .16, .2, DH + .62, DZ0 + .16, hb, .02); bx(.19, DH + .06, DZ1 - .08, .215, DH + .3, DZ0 + .08, metal('#414e54', .7, .42, seed=35. + s), .008); [bx(.2, DH + .1 + i * .03, DZ1 + .05, .224, DH + .113 + i * .03, DZ1 + .5, dk, .002) for i in range(5)]
        h = DH + .012; quad([(X(.2015), h, DZ1 - .15), (X(.2015), h, DZ0 + .15), (X(.2015), h + .052, DZ0 + .15), (X(.2015), h + .052, DZ1 - .15)][::s], picture(f'{TX}/hazard.png', .6, .5)); screws([(X(.2), DH + .57, DZ1 - .1 + i * .194) for i in range(7)] + [(X(.215), DH + .09 + j * .18, z) for j in (0, 1) for z in (DZ1 - .04, DZ0 + .04)], .015, stl, (-s, 0, 0))
        zc = (DZ0 + DZ1) / 2; y = DH + .45; bx(.19, y - .09, zc - .12, .225, y + .09, zc + .12, dk, .02); lathe([(0, .09), (.03, .085), (.05, .06), (.056, .03), (.056, 0)], realglass(.12, '#d98a4a'), (X(.225), y, zc), (-s, 0, 0)); [torus((X(.245 + i * .028), y, zc), .062 - i * .011, .0045, stl, (-s, 0, 0), 32, 8) for i in range(3)]
        cyl((X(.12), DZ0 + .02, DH + .66), (X(.12), DZ1 - .02, DH + .66), .045, metal('#3f4a4e', .6, .4, seed=6.)); tube([(X(.1), 2.98, zc), (X(.12), 2.88, zc + .04), (X(.12), DH + .7, zc + .02)], .018, rubber)
def corridors(W, lamp):
    layer('gap'); pm = metal('#56605f', .7, .45, seed=17.)
    for s in (-1, 1):
        for a in ((2.42, 0, 4.4, 4.2, 3, 4.5), (3.9, 0, .6, 4.0, 3, 4.5), (2.42, 0, .4, 4.2, 3, .5)): x0, x1 = sorted((s * a[0], s * a[3])); box(x0, a[1], a[2], x1, a[4], a[5], W, 0)
        x0, x1 = sorted((s * 2.3, s * 4.2)); box(x0, -.1, .4, x1, 0, 4.5, floor('tile', wet=.9), 0); box(x0, 3, .4, x1, 3.1, 4.5, W, 0)
        for y, q in ((2.62, .05), (2.45, .03), (.34, .04)): cyl((s * 3.82, .6, y), (s * 3.82, 4.4, y), q, pm); [box(*sorted((s * 3.76, s * 3.9))[:1], y - .07, z, sorted((s * 3.76, s * 3.9))[1], y + .07, z + .05, pm, .01) for z in (3.1, 3.9)]
        lathe([(0, .11), (.05, .1), (.075, .06), (.08, 0)], glow('#a9c4c8', 5.), (s * 3.88, 2.12, 3.95), (-s, 0, 0), 32); [torus((s * (3.86 - i * .035), 2.12, 3.95), .088 - i * .012, .005, pm, (-s, 0, 0), 32, 8) for i in range(3)]; light('POINT', (s * 3.68, 2.12, 3.9), '#9dbcc6', 26, .1)
def slabs(stl, br):
    for s, n in ((-1, 'slabL'), (1, 'slabR')):
        layer(n); X = lambda d: s * (2.2 - d); m = metal('#5b6a70', .8, .42, seed=11. + s, gloss=.05); m2 = metal('#4a585e', .85, .4, seed=13. + s)
        def bx(d0, y0, z0, d1, y1, z1, m, b=.01): a, c = sorted((X(d0), X(d1))); return box(a, y0, z0, c, y1, z1, m, b)
        zc = (DZ0 + DZ1) / 2; o = bx(-.15, 0, DZ1 - .16, -.07, DH + .1, DZ0 + .2, m, .012); hole = lathe([(0, -.3), (.18, -.3), (.18, .3), (0, .3)], m, (X(-.1), 1.5, zc), (1, 0, 0)); kit.Set.all[n].remove(hole); hole.hide_render = True; md = o.modifiers.new('h', 'BOOLEAN'); md.object = hole; md.operation = 'DIFFERENCE'
        for y, h in ((.3, .12), (.56, .12), (.82, .12), (1.86, .12)): bx(-.075, y, DZ1 - .1, -.035, y + h, DZ0 + .15, m2, .016); screws([(X(-.035), y + h / 2, DZ1 + .06 + i * .17) for i in range(6)], .015, stl, (-s, 0, 0))
        for z in (DZ1 + .01, DZ0 - .09): bx(-.075, .24, z, -.03, 2.1, z + .08, m2, .012)
        bx(-.08, 0, DZ1 - .1, -.03, .24, DZ0 + .15, metal('#5a6468', .5, .4, seed=15.), .01); quad([(X(-.0285), .012, DZ1 - .05), (X(-.0285), .012, DZ0 + .05), (X(-.0285), .228, DZ0 + .05), (X(-.0285), .228, DZ1 - .05)][::s], picture(f'{TX}/hazard.png', .5, .55)); bx(-.12, -.012, DZ1 - .1, -.05, .012, DZ0 + .15, plain('#0b0c0d', .7), .004)
        lathe([(.175, 0), (.175, .045), (.19, .06), (.24, .055), (.255, .025), (.255, 0)], metal('#6a6d68', .55, .35, gloss=.6, seed=3.), (X(-.07), 1.5, zc), (-s, 0, 0)); screws([(X(-.015), 1.5 + .218 * sin(i * pi / 4 + .2), zc + .218 * cos(i * pi / 4 + .2)) for i in range(8)], .014, stl, (-s, 0, 0))
        lathe([(0, 0), (.18, 0)], glass('#8fa9b4', .55), (X(-.09), 1.5, zc), (-s, 0, 0)); [cyl((X(-.05), zc + dz, 1.32), (X(-.05), zc + dz, 1.68), .009, stl) for dz in (-.06, .06)]
        quad([(X(-.0665), .95, DZ1 + .08), (X(-.0665), .95, DZ0 - .3), (X(-.0665), 1.26, DZ0 - .3), (X(-.0665), 1.26, DZ1 + .08)][::s], picture(f'{TX}/claw.png', .35, .1))
def desk(wd, wd2, st, stl, dk, br, black, rubber, lamp):
    layer('desk'); zb = 1.78; al = metal('#7a7a72', .3, .34, gloss=.75, seed=6.); r = random.Random(21); Q = lambda x0, y0, x1, y1, z, t, **k: quad([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], picture(f'{TX}/{t}.png', **{'rough': .5, 'dirt': .35, **k}))
    box(-1.75, DESK - .05, ZF, 1.75, DESK, zb, wd, .012); cyl((-1.75, ZF - .004, DESK - .026), (1.75, ZF - .004, DESK - .026), .028, metal('#6b7270', .4, .3, gloss=.6, seed=2.)); box(-1.75, 0, ZF + .06, 1.75, DESK - .06, zb - .05, wd2, .004)
    # лицо пульта: стальные секции на винтах
    X = (-1.75, -.98, -.29, .29, .98, 1.75); top = DESK - .06
    for i in range(5):
        a, b = X[i] + .006, X[i + 1] - .006; box(a, .33, ZF - .004 + .012 * (i % 2), b, top, ZF + .08, metal(('#45535a', '#3e4c4c', '#39444a', '#46524f', '#424f57')[i], .58, .42, seed=41. + i), .008); box(a, .0, ZF + .02, b, .32, ZF + .08, metal('#333d42', .75, .5, seed=51. + i), .008); screws([(x, y, ZF - .004 + .012 * (i % 2)) for x in (a + .025, b - .025) for y in (.36, top - .03)], .01, stl)
        n = int((b - a - .1) / .06); [box(a + .05 + k * .06, .1, ZF + .012, a + .085 + k * .06, .24, ZF + .026, black, .006) for k in range(n)]
    # монитор камер по центру
    f = metal('#2f383c', .5, .4, seed=61.); x0, x1, y0, y1 = -.2, .2, .4, .7
    for a in ((x0 - .055, y0 - .062, x1 + .055, y0), (x0 - .055, y1, x1 + .055, y1 + .03), (x0 - .055, y0, x0, y1), (x1, y0, x1 + .055, y1)): box(a[0], a[1], ZF - .06, a[2], a[3], ZF + .04, f, .018)
    for a in ((x0, y0 - .001, x1, y0 + .014), (x0, y1 - .014, x1, y1 + .001), (x0 - .001, y0, x0 + .014, y1), (x1 - .014, y0, x1 + .001, y1)): box(a[0], a[1], ZF - .048, a[2], a[3], ZF + .03, plain('#08090a', .7, 0, .2, .4), .006)
    vs, fs = [], []; n = 16; [vs.append(V(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * j / n, ZF - .022 + .03 * (abs(i / n * 2 - 1) ** 2.4 + abs(j / n * 2 - 1) ** 2.4) * .5)) for j in range(n + 1) for i in range(n + 1)]; [fs.append((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i)) for j in range(n) for i in range(n)]; mesh(vs, fs, plain('#0c1412', .1, 0, .01, .25, .8), 0, True)
    screws([(a, b, ZF - .06) for a in (x0 - .035, x1 + .035) for b in (y0 - .035, y1 + .012)], .011, stl); Q(-.075, y0 - .05, .075, y0 - .016, ZF - .0615, 'l_cams'); [lathe([(0, .024), (.013, .022), (.016, .003), (.02, 0)], black, (a, y0 - .032, ZF - .06), (0, 0, -1), 24) for a in (-.17, -.125, .125, .17)]
    def lampdot(x, y, c, k, z=ZF - .004): lathe([(.017, 0), (.017, .008), (.012, .012), (.012, .006)], al, (x, y, z), (0, 0, -1), 24); lathe([(0, .015), (.008, .013), (.012, .005)], glow(c, k) if k else plain('#1a1210', .2), (x, y, z), (0, 0, -1), 20)
    def toggle(x, y, up=True, z=ZF - .004): lathe([(.017, 0), (.017, .006), (.009, .012), (.0, .012)], al, (x, y, z), (0, 0, -1), 24); s = 1 if up else -1; cyl((x, z - .008, y), (x, z - .036, y + s * .018), .0045, al, .007)
    def meter(x, y, R, t): lathe([(0, 0), (R, 0), (R, .018), (R * 1.14, .024), (R * 1.18, .012), (R * 1.18, 0)], br if R > .06 else al, (x, y, ZF - .004), (0, 0, -1)); q = R * .98; Q(x - q, y - q, x + q, y + q, ZF - .0085, t, emit=.1 if lamp else .03)
    # слева: динамик, тумблеры, приборы; справа: шкалы, лампочки, коммутатор со шнурами
    lathe([(0, 0), (.112, 0), (.112, .01), (.122, .014), (.128, .004), (.128, 0)], metal('#4a5458', .5, .4, seed=9.), (-.46, .56, ZF - .004), (0, 0, -1)); Q(-.565, .455, -.355, .665, ZF - .0085 - .001, 'dots')
    for i in range(5): toggle(-.9 + i * .068, .43, i not in (1, 3)); lampdot(-.9 + i * .068, .49, '#ffb24a', (6, 0, 5, 0, 6)[i] if lamp else (1.2, 0, 1., 0, 1.2)[i])
    meter(-.83, .61, .062, 'g0'); meter(-.67, .61, .062, 'g1'); Q(-.905, .525, -.785, .55, ZF - .0055, 'd0'); Q(-.73, .525, -.61, .55, ZF - .0055, 'd1'); Q(-.53, .375, -.39, .405, ZF - .0055, 'd4')
    meter(.44, .575, .082, 'g3'); Q(.37, .45, .51, .48, ZF - .0055, 'd7'); [lampdot(.36 + i * .055, .41, c, k if lamp else k * .25) for i, (c, k) in enumerate((('#ff5a2a', 7), ('#ffb24a', 5), ('#7fd08a', 0), ('#ff5a2a', 0)))]; toggle(.6, .42); toggle(.655, .42, False)
    for j in range(3):
        for i in range(8): lathe([(.014, 0), (.014, .005), (.008, .006), (.007, -.01), (0, -.01)], al, (.6 + i * .043, .64 - j * .055, ZF - .004), (0, 0, -1), 20)
    Q(.62, .672, .74, .695, ZF - .0055, 'd2'); Q(.78, .672, .9, .695, ZF - .0055, 'd3'); jack = [(.6 + i * .043, .64 - j * .055) for j in range(3) for i in range(8)]
    for a, b, g, c in ((0, 13, .2, '#4a1712'), (3, 22, .26, '#0c0d0f'), (5, 17, .17, '#2b2a1c'), (9, 15, .3, '#0c0d0f'), (7, 20, .23, '#4a1712'), (1, 19, .33, '#131a26')):
        p, q = jack[a], jack[b]; z = ZF - .03; [cyl((x, ZF - .004, y), (x, z - .025, y), .0075, black) for x, y in (p, q)]; m = plain(c, .45, 0, .1, .5); tube([(p[0], p[1], z - .025), (p[0], p[1] - .035, z - .05), ((p[0] + q[0]) / 2 + .02, min(p[1], q[1]) - g, z - .055), (q[0], q[1] - .035, z - .05), (q[0], q[1], z - .025)], .0052, m)
    for i, x in enumerate((-1.12, -1.3, -1.48)): meter(x, .6, .055, f'g{i}'); toggle(x, .45)
    for i, x in enumerate((1.12, 1.27, 1.42, 1.57)): lathe([(.042, 0), (.042, .006), (.026, .01), (.022, .032), (0, .034)], black, (x, .58, ZF + .008), (0, 0, -1), 10, False); Q(x - .05, .48, x + .05, .503, ZF + .0065, f'd{(i + 5) % 8}')
    [tube([(x, .33, ZF - .02), (x + dx, .2, ZF - .05), (x + dx * 2, .06, ZF - .02), (x + dx * 3, .0, ZF + .1)], q, rubber) for x, dx, q in ((-.62, .03, .013), (-.57, .02, .009), (-.52, -.02, .016), (.33, -.02, .012), (.38, .02, .009))]
    # на столе
    quad([(-.5, DESK + .002, 1.0), (-.06, DESK + .002, .93), (-.01, DESK + .003, 1.2), (-.44, DESK + .003, 1.27)], picture(f'{TX}/sheet.png', .8, .5)); quad([(-.56, DESK + .001, 1.03), (-.14, DESK + .001, 1.0), (-.12, DESK + .001, 1.27), (-.54, DESK + .001, 1.3)], paper('#a5946a')); quad([(-1.02, DESK + .001, .9), (-.7, DESK + .001, .96), (-.76, DESK + .001, 1.2), (-1.08, DESK + .001, 1.14)], picture(f'{TX}/stars.png', .75, .6))
    for i in range(6): a = r.uniform(-.16, .16); c = ('#5a4630', '#3b4a44', '#6a5a38', '#4a2a22', '#39424c', '#7a6a44')[i]; box(-1.42, DESK + i * .017, 1.2, -1.08, DESK + .014 + i * .017, 1.46, plain(c, .75, 0, .3, .7), .003, rot=(a, -1.25, 1.33)); box(-1.41, DESK + .003 + i * .017, 1.196, -1.09, DESK + .011 + i * .017, 1.44, paper('#b3a47c'), 0, rot=(a, -1.25, 1.33))
    for i, (x, z, y) in enumerate(((-1.12, 1.62, 0), (-1.1, 1.61, .022), (-1.13, 1.63, .044))): lathe([(.02, 0), (.115, 0), (.115, .003), (.05, .003), (.05, .016), (.115, .016), (.115, .019), (.02, .019)], (al, metal('#5b5a50', .4, .4, gloss=.6, seed=1.), al)[i], (x, DESK + y, z)); lathe([(.05, .004), (.088, .004), (.088, .015), (.05, .015)], plain('#1c0f08', .25), (x, DESK + y, z))
    lathe([(0, .003), (.034, .003), (.036, 0), (.038, .11), (.035, .11), (.034, .006)], metal('#6b3a22', .8, .5, seed=19.), (-.9, DESK, 1.46)); [cyl((-.9 + .012 * cos(i * 1.3), 1.46 + .012 * sin(i * 1.3), DESK + .01), (-.9 + .04 * cos(i * 1.3), 1.46 + .034 * sin(i * 1.3), DESK + .16 + .015 * (i % 3)), .0038, plain(('#7a5a1c', '#5a1c16', '#1a2a3a')[i % 3], .4), seg=6) for i in range(6)]
    X, Z = .36, .95; lathe([(0, .008), (.052, .008), (.058, .03), (.068, .032), (.07, .026), (.06, 0), (0, 0)], realglass(.05, '#6a5a40'), (X, DESK, Z)); [cyl((X + .03 * cos(i * 1.9), Z + .03 * sin(i * 1.9), DESK + .012), (X + .056 * cos(i * 1.9 + .6), Z + .056 * sin(i * 1.9 + .6), DESK + .034), .004, paper('#c8bfa4'), seg=10) for i in range(5)]; lathe([(0, .012), (.045, .01)], plain('#4a4844', .95, 0, 1., .8), (X, DESK, Z))
    a = Vector((1, 0, .16)).normalized(); o = Vector((.46, DESK + .03, .87)); P = lambda k: tuple(o + a * k); fl = metal('#5f6a62', .4, .35, gloss=.7, seed=2.); lathe([(0, 0), (.021, 0), (.022, .13), (.03, .15), (.032, .18), (.029, .18), (.0, .17)], fl, P(0), tuple(a)); lathe([(0, .172), (.028, .178)], realglass(.02), P(0), tuple(a))
    X, Z = 1.28, 1.12; [box(X - .15, DESK, Z - .11, X + .15, DESK + .012, Z + .11, plain('#24180f', .5, 0, .4, .7, .2), .004, rot=(-.22, X, Z)), box(X - .145, DESK + .01, Z - .105, X - .003, DESK + .02, Z + .105, paper('#b8aa82'), .003, rot=(-.22, X, Z)), box(X + .003, DESK + .01, Z - .105, X + .145, DESK + .019, Z + .105, paper('#b2a37c'), .003, rot=(-.22, X, Z))]
    for i in range(14): x, z = r.uniform(-.75, 1.2), r.uniform(.84, 1.0); lathe([(0, .004), (.0045, .004), (.0045, .0), (.002, -.0), (.002, -.014)], al, (x, DESK + .004, z), (r.uniform(-1, 1), .25, r.uniform(-1, 1)), 10)
    [torus((.98 + .004 * i, DESK + .006 + .008 * (i // 3), .95 - .003 * i), .062 - .007 * (i % 3), .0042, plain(('#5a1712', '#14161a')[i // 3 % 2], .4, 0, .05, .4), (0, 1, 0), 48, 8) for i in range(9)]; cyl((.8, .86, DESK + .008), (.93, .845, DESK + .008), .0032, al, seg=10); cyl((.72, .872, DESK + .011), (.8, .86, DESK + .011), .0105, plain('#7a1f14', .25, 0, .05, .4), .008, seg=12)
    for x, z, R in ((.62, 1.13, .056), (.71, 1.03, .057), (-.3, .87, .05), (.05, 1.33, .055)): quad([(x - R, DESK + .0012, z - R), (x + R, DESK + .0012, z - R), (x + R, DESK + .0012, z + R), (x - R, DESK + .0012, z + R)], picture(f'{TX}/ring.png', .3, 0))
    X, Z = -.72, 1.26; torus((X, DESK + .02, Z), .07, .006, black, (0, 1, 0), 48, 10); [lathe([(0, 0), (.036, 0), (.04, .008), (.04, .022), (.03, .03), (0, .03)], black, (X + s * .072, DESK + .004, Z - .02), (0, 1, 0), 32) for s in (-1, 1)]; tube([(X, DESK + .008, Z - .07), (X + .1, DESK + .006, Z - .13), (X + .05, DESK + .006, Z - .22), (X + .2, DESK + .006, Z - .28)], .003, rubber, 2)
def build(lamp=True, morning=False):
    kit.reset(); kit.MESS = 1.45; r = random.Random(7); kit.MESS = 2.6
    W = wall('#6c7c80', '#2f5450', 1.25, .5, .75, 1., '#9a7d48', 3.); kit.MESS = 1.45; st = metal('#4a565c', .5, .45); stl = metal('#59646a', .62, .5, seed=3.); dk = metal('#1d2226', .5, .5, seed=5.); br = brass(.22, '#b48a38', .3); fb = brass(.3, '#a07c38', .4, .45); wd = wood('#583c24', '#22160d', 0, .7, .8); wd2 = wood('#49301b', '#1b1009', 0, .5, .85, seed=2.); black = plain('#0b0c0e', .22, 0, .08, .35, .5); rubber = plain('#08090a', .55, 0, .25, .4)
    # ---- стены
    layer('wall')
    box(-2.3, 0, 3.2, -WX, 3, 3.4, W, 0); box(WX, 0, 3.2, 2.3, 3, 3.4, W, 0); box(-WX, 0, 3.2, WX, 1.12, 3.4, W, 0); box(-WX, 2.45, 3.2, WX, 3, 3.4, W, 0)
    for s in (-1, 1):
        a, b = (2.2, 2.42) if s > 0 else (-2.42, -2.2); box(a, 0, DZ0, b, 3, 3.4, W, 0); box(a, 0, -1.2, b, 3, DZ1, W, 0); box(a, DH, DZ1, b, 3, DZ0, W, 0)
    box(-2.5, 3, -1.2, 2.5, 3.1, 3.4, ceiling('#3f484a', 3.), 0); box(-2.5, -.1, -1.2, 2.5, 0, 3.4, floor('wood', '#4a2f1a', '#2f1c0e', wet=.1), 0); box(-2.5, 0, -1.3, 2.5, 3, -1.2, W, 0)
    # трубы, кабели, вентиляция
    for y, z, R, m in ((2.84, 3.1, .055, metal('#4a5458', .7, .5, seed=8.)), (2.68, 3.13, .034, metal('#6b3a22', .9, .6, seed=9.))):
        cyl((-2.2, z, y), (2.2, z, y), R, m)
        for x in (-1.85, -.95, .35, 1.25, 1.95): cyl((x - .03, z, y), (x + .03, z, y), R * 1.28, stl, bevel=.006); box(x - .012, y, z, x + .012, 3, z + .03, stl)
    for x0, x1, y, sag in ((-2.15, -.2, 2.93, .11), (.1, 2.1, 2.95, .16), (-1.4, 1.5, 2.96, .2)): tube([(x0, y, 3.02), ((x0 * 2 + x1) / 3, y - sag, 3.0), ((x0 + 2 * x1) / 3, y - sag * .8, 3.03), (x1, y, 3.04)], .011, rubber)
    side_boxes(st, stl, dk, br, black, rubber)
    clutter_wall(stl, dk, rubber)
    box(-.46, 2.96, 1.7, .46, 3, 2.4, dk, .008); [box(-.42, 2.935, 1.77 + i * .075, .42, 2.965, 1.79 + i * .075, stl, .003) for i in range(8)]; box(-.49, 2.93, 1.67, .49, 2.965, 1.73, stl, .006); box(-.49, 2.93, 2.37, .49, 2.965, 2.43, stl, .006); box(-.49, 2.93, 1.67, -.43, 2.965, 2.43, stl, .006); box(.43, 2.93, 1.67, .49, 2.965, 2.43, stl, .006)
    # окно в зал
    for a in ((-WX - .1, 1.02, WX + .1, 1.13), (-WX - .1, 2.44, WX + .1, 2.55), (-WX - .1, 1.13, .01 - WX, 2.44), (WX - .01, 1.13, WX + .1, 2.44)): box(a[0], a[1], 3.14, a[2], a[3], 3.3, fb, .014)
    for x in (-.5, .5): box(x - .022, 1.12, 3.17, x + .022, 2.45, 3.27, fb, .008)
    screws([(-1.55 + i * .2067, y, 3.14) for i in range(16) for y in (1.075, 2.495)] + [(x, 1.25 + i * .22, 3.14) for i in range(6) for x in (-WX - .045, WX + .045)], .014, brass(.2), (0, 0, -1)); box(-1.66, .97, 3.0, 1.66, 1.02, 3.2, wd2, .008)
    quad([(-WX, 1.12, 3.23), (WX, 1.12, 3.23), (WX, 2.45, 3.23), (-WX, 2.45, 3.23)], glass('#a8bcc4', .5))
    for i, x in enumerate((-1.58, -.95, .95, 1.58)): lathe([(0, .0), (.1, 0), (.1, .03), (.115, .035), (.12, .02), (.12, -.06)], br, (x, .82, 3.14), (0, 0, -1)); q = .098; quad([(x - q, .82 - q, 3.108), (x + q, .82 - q, 3.108), (x + q, .82 + q, 3.108), (x - q, .82 + q, 3.108)], picture(f'{TX}/g{i}.png', .3, .7))
    door_frames(stl, dk, rubber, black)
    corridors(W, lamp)
    # запустение: тяжи и комья на трубах и под потолком, оборванные провода, лужа на столе
    layer('wall'); ruin(-2.15, 2.15, 1.7, 3.12, 3., 4, spots=10, wires=8, slabs=0)
    for i, (x, y, z, n) in enumerate(((-1.25, 2.8, 3.04, 7), (-.62, 2.66, 3.09, 5), (.72, 2.8, 3.05, 8), (1.42, 2.64, 3.08, 5), (-1.9, 2.62, 3.1, 4), (1.95, 2.8, 3.04, 6))):
        blob((x, y, z), .085, 8, i + 3.3, (1, .45, .6)); q = random.Random(i + 40); [strand(x + q.gauss(0, .11), y - .03, z - .02, q.choice((.1, .2, .35, .6, .85)) * q.uniform(.6, 1.2), q.uniform(.005, .013)) for _ in range(n)]
    q = random.Random(77)
    for s in (-1, 1):  # из коробов дверей и с рамы окна
        for z in (2.02, 2.1, 2.3, 2.52, 2.6, 2.86, 2.93): strand(s * (2.2 - .2 - q.uniform(0, .02)), DH + .02, z + q.uniform(-.03, .03), q.choice((.08, .16, .28, .5)) * q.uniform(.7, 1.2), q.uniform(.006, .013))
        for y, z in ((DH + .6, 2.2), (DH + .6, 2.7)): blob((s * 2.0, y, z), .07, 7, y + z + s, (.5, .6, 1)); [strand(s * 1.985, y - .02, z + q.gauss(0, .1), q.choice((.12, .25, .5)) * q.uniform(.7, 1.2), q.uniform(.006, .014)) for _ in range(5)]
        for i in range(5): strand(s * q.uniform(1.56, 1.95), 2.98, 3.17, q.choice((.3, .7, 1.1)) * q.uniform(.7, 1.2), q.uniform(.008, .017))
    for i in range(13): strand(q.uniform(-1.5, 1.5), 2.46, 3.13, q.choice((.08, .15, .3, .55)) * q.uniform(.7, 1.2), q.uniform(.005, .012))
    slabs(stl, br)
    layer('desk')
    for x, n in ((-1.66, 5), (-.985, 4), (-.31, 3), (.96, 4), (1.62, 6)):  # со стола через край на пульт
        [strand(x + q.gauss(0, .035), DESK - .012, ZF - .03 - q.uniform(0, .008), q.choice((.07, .16, .3, .46)) * q.uniform(.7, 1.2), q.uniform(.005, .0115)) for _ in range(n)]; [ball((x + q.gauss(0, .035), DESK - .001, ZF + .012 + abs(q.gauss(0, .035))), q.uniform(.012, .03), slime(), (1.25, .13, 1.02), 24) for _ in range(9)]; [ball((x + q.gauss(0, .03), DESK - .014 - q.uniform(0, .02), ZF - .03), q.uniform(.012, .02), slime(), (1.2, .9, .5), 20) for _ in range(4)]
    desk(wd, wd2, st, stl, dk, br, black, rubber, lamp)
    # лампа
    lx, lz = -.2, 1.42; lathe([(0, 0), (.1, 0), (.104, .008), (.1, .018), (.07, .026), (.035, .034), (.022, .05), (.016, .07), (0, .07)], br, (lx, DESK, lz)); tube([(lx, DESK + .05, lz), (lx - .035, DESK + .16, lz), (lx - .035, DESK + .3, lz), (lx + .01, DESK + .39, lz), (lx + .03, DESK + .4, lz)], .0095, br, 5); lathe([(.012, .15), (.034, .148), (.042, .122), (.058, .115), (.092, .09), (.142, .042), (.182, 0), (.19, -.005), (.183, -.008), (.138, .035), (.085, .08), (.034, .105)], brass(.12, '#c89a40', .24, .8), (lx + .03, DESK + .31, lz)); lathe([(0, .02), (.012, .018), (.018, .0), (0, 0)], br, (lx + .03, DESK + .46, lz)); ball((lx + .03, DESK + .355, lz), .026, glow('#ffcf8a', 160 if lamp else 0) if lamp else realglass(.1)); tube([(lx - .09, DESK + .01, lz + .03), (lx - .25, DESK + .008, lz + .12), (lx - .3, DESK + .008, lz + .3), (lx - .4, DESK - .05, lz + .4)], .006, rubber); [cyl((lx + .055 + 0, lz - .04, DESK + .02), (lx + .055, lz - .04, DESK + .035), .009, black)]
    layer('desk')
    for i, (x, z, R) in enumerate(((-1.32, 1.3, .2), (1.45, 1.36, .15), (-.42, 1.02, .07))): q = random.Random(i + 9); [ball((x + q.gauss(0, R * .55), DESK + .001, z + q.gauss(0, R * .4)), R * q.uniform(.25, .6), slime(), (1, .09, .8), 28) for _ in range(9)]
    for x in (-1.36, -1.25, -1.18, 1.4, 1.52): q = random.Random(int(x * 100)); strand(x, DESK - .004, ZF - .035, q.uniform(.12, .42), q.uniform(.006, .012))
    # магнитофон
    X, Z = .5, 1.5; yb = DESK + .012; box(X - .25, yb, Z, X + .25, yb + .37, Z + .19, wood('#3d2110', '#180b05', 1, .6, .7, seed=5.), .01); box(X - .232, yb + .015, Z - .012, X + .232, yb + .355, Z, metal('#7a7a72', .18, .34, '#a9a698', seed=6., gloss=.75), .006); box(X - .222, yb + .135, Z - .016, X + .222, yb + .345, Z - .011, metal('#22262a', .2, .4, seed=7.), .004); [box(X + a, DESK, Z + b, X + a + .03, yb, Z + b + .03, rubber) for a in (-.23, .2) for b in (.01, .14)]
    for s in (-1, 1): cx = X + s * .103; lathe([(0, .03), (.007, .028), (.009, 0)], stl, (cx, DESK + .235 + .012, Z - .016), (0, 0, -1), 24); lathe([(.03, .0), (.03, .006), (0, .006)], stl, (cx, DESK + .247, Z - .014), (0, 0, -1), 32)
    box(X - .06, yb + .1, Z - .035, X + .06, yb + .14, Z - .012, metal('#8a8a80', .15, .3, gloss=.8), .006)
    for i in range(6): box(X - .205 + i * .043, yb + .04, Z - .04, X - .168 + i * .043, yb + .075, Z - .01, plain('#b9ad8c' if i != 2 else '#7a2a1c', .35, 0, .06, .6), .005)
    q = picture(f'{TX}/g1.png', .3, .5); box(X + .075, yb + .025, Z - .02, X + .205, yb + .1, Z - .01, black, .005); quad([(X + .083, yb + .03, Z - .0215), (X + .197, yb + .03, Z - .0215), (X + .197, yb + .096, Z - .0215), (X + .083, yb + .096, Z - .0215)], picture(f'{TX}/vu.png', .25, .35, .55 if lamp else .04))
    # микрофон
    X, Z = .14, 1.14; lathe([(0, 0), (.072, 0), (.075, .006), (.07, .018), (.045, .026), (.014, .03), (.012, .045), (0, .045)], dk, (X, DESK, Z)); cv = [(X, DESK + .03, Z), (X - .025, DESK + .11, Z + .01), (X - .02, DESK + .19, Z + .005), (X + .012, DESK + .245, Z - .012)]; tube(cv, .0075, metal('#6d7070', .3, .3, gloss=.8), 4)
    ax = Vector((.35, .75, -.35)).normalized(); c0 = Vector((X + .012, DESK + .245, Z - .012)); P = lambda k: tuple(c0 + ax * k); lathe([(0, 0), (.014, 0), (.022, .012), (.024, .03), (.024, .035)], dk, P(0), tuple(ax)); lathe([(.024, .0), (.027, .01), (.0285, .035), (.026, .055), (.015, .068), (0, .072)], metal('#5a5d5c', .25, .35, gloss=.7), P(.034), tuple(ax)); [torus(P(.036 + i * .0085), (.0262, .0285, .0293, .0297, .0292, .028, .0255)[i], .0016, dk, tuple(ax), 40, 8) for i in range(7)]
    lathe([(0, .006), (.005, .005), (.008, 0)], plain('#3a0c08', .2), (X + .035, DESK + .016, Z - .05), (0, 1, -.5), 20); tube([(X + .06, DESK + .01, Z + .03), (X + .15, DESK + .006, Z + .12), (X + .1, DESK + .006, Z + .3), (X + .25, DESK + .006, 1.76)], .005, rubber)
    # телефон
    X, Z = .98, 1.3; vs = []; 
    for (w, d, y, o) in ((.13, .11, 0, 0), (.135, .115, .02, 0), (.105, .085, .085, .01), (.085, .055, .125, .025)): vs.append([(X - w, DESK + y, Z - d + o), (X + w, DESK + y, Z - d + o), (X + w, DESK + y, Z + d * .8), (X - w, DESK + y, Z + d * .8)])
    F = []; n = 4
    for i in range(3): F += [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for j in range(4)]
    F += [(3, 2, 1, 0), (12, 13, 14, 15)]; mesh([V(*p) for ring in vs for p in ring], F, black, .012, True, 4)
    up = Vector((0, .55, -.83)).normalized(); c = Vector((X, DESK + .066, Z - .098)); P = lambda k: tuple(c + up * k); lathe([(0, 0), (.062, 0), (.066, .006), (.062, .012), (0, .012)], metal('#5a5a54', .2, .3, gloss=.8), P(0), tuple(up)); u = Vector((1, 0, 0)); w = up.cross(u) * -1; w = Vector((0, .83, .55)); R = .056; pt = lambda a, b: tuple(c + up * .0135 + u * a + w * b); quad([pt(-R, -R), pt(R, -R), pt(R, R), pt(-R, R)], picture(f'{TX}/dial.png', .4, .5))
    ring = [(R * .98, .004)] ; hd = lathe([(.02, .016), (.058, .016), (.0595, .019), (.058, .022), (.02, .022)], black, P(0), tuple(up), 96)
    for i in range(10):
        a = math.radians(-62 - i * 29.5); q = c + u * (cos(a) * .043) + w * (-sin(a) * .043); cut = cyl((0, 0, 0), (0, 0, .05), .0085, black, seg=24); cut.data.transform(Matrix.Translation((0, 0, -.025))); cut.rotation_mode = 'QUATERNION'; cut.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(V(*up)); cut.location = V(*(q + up * .019)); kit.Set.all['desk'].remove(cut); cut.hide_render = True; md = hd.modifiers.new('c', 'BOOLEAN'); md.object = cut; md.operation = 'DIFFERENCE'
    lathe([(0, .026), (.018, .026), (.02, .022), (.02, .012)], brass(.4), P(0), tuple(up), 40); [box(X + s * .062 - .012, DESK + .12, Z - .02, X + s * .062 + .012, DESK + .148, Z + .035, black, .006) for s in (-1, 1)]
    cord = []; 
    for i in range(170): t = i / 169; a = i * .9; x = X - .14 - .1 * sin(t * pi) ; cord.append((x + .009 * cos(a), DESK + .011 + .009 * sin(a), Z + .08 - t * .22 + 0))
    tube(cord, .0028, rubber, 2)
    layer('handset'); hy = DESK + .163; tube([(X - .1, hy + .006, Z + .005), (X - .05, hy + .022, Z + .005), (X + .05, hy + .022, Z + .005), (X + .1, hy + .006, Z + .005)], .0165, black, 6); [lathe([(0, -.012), (.03, -.012), (.034, -.004), (.034, .012), (.026, .03), (0, .034)], black, (X + s * .108, hy - .004, Z + .005), (s * .25, 1, 0)) for s in (-1, 1)]
    # часы
    layer('desk'); X, Z = -.68, 1.58; bk = plain('#3a2a1a', .32, 0, .1, .6, .4); box(X - .165, DESK + .008, Z, X + .165, DESK + .168, Z + .11, wood('#4a2a14', '#1a0c05', 0, .7, .6, seed=8.), .012); box(X - .15, DESK + .02, Z - .008, X + .15, DESK + .156, Z + .002, br, .005); box(X - .14, DESK + .03, Z - .0085, X + .14, DESK + .146, Z - .0065, plain('#060708', .5), .001); [box(X + i * .054 - .0255, DESK + .042, Z - .011, X + i * .054 + .0255, DESK + .134, Z - .0095, plain('#14171b', .4, 0, .03, .5), .003) for i in (-2, -1, 1, 2)]; [cyl((X + s * .13, Z + .02, DESK), (X + s * .13, Z + .02, DESK + .01), .012, rubber) for s in (-1, 1)]
    # кружка
    X, Z = .7, 1.02; en = plain('#a8a393', .22, 0, .05, .75, .6); lathe([(0, .004), (.038, .004), (.041, 0), (.044, .006), (.046, .1), (.0475, .104), (.045, .104), (.043, .1), (.041, .01), (0, .008)], en, (X, DESK, Z)); lathe([(.0476, .1005), (.0482, .104), (.045, .1055), (.0445, .102)], plain('#0c1a34', .2), (X, DESK, Z)); lathe([(0, .078), (.0425, .078)], plain('#120a05', .04, 0, .01, 0), (X, DESK, Z)); tube([(X + .044, DESK + .085, Z), (X + .075, DESK + .083, Z), (X + .08, DESK + .045, Z), (X + .046, DESK + .024, Z)], .005, en)
    # катушка для вращения: отдельно
    layer('reel'); X, Z = .5, 1.5
    for s in (-1, 1):
        cx, cy = X + s * .103, DESK + .247; tp = plain('#2a1509', .3, 0, .05, .2); al = plain('#8d897a', .38, .25, .08, .5); rr = .07 if s < 0 else .055; lathe([(0, 0), (rr, 0), (rr, .008), (0, .008)], tp, (cx, cy, Z - .02), (0, 0, -1), 96); lathe([(0, .008), (.026, .008), (.026, .012), (0, .012)], al, (cx, cy, Z - .02), (0, 0, -1)); torus((cx, cy, Z - .031), .088, .0032, al, (0, 0, 1), 96); torus((cx, cy, Z - .031), .027, .003, al)
        for i in range(3): a = i * 2 * pi / 3 + .4; p0, p1 = (cx + cos(a) * .024, cy + sin(a) * .024), (cx + cos(a) * .088, cy + sin(a) * .088); nx, ny = -sin(a) * .0115, cos(a) * .0115; quad([(p0[0] - nx * .8, p0[1] - ny * .8, Z - .032), (p1[0] - nx * 1.5, p1[1] - ny * 1.5, Z - .032), (p1[0] + nx * 1.5, p1[1] + ny * 1.5, Z - .032), (p0[0] + nx * .8, p0[1] + ny * .8, Z - .032)], al)
    layer(None)
    # ---- свет: тёплая лампа, холодный зал за стеклом, тусклые дежурные лампочки у дверей
    light('AREA', (0, 2.0, 4.4), '#7397e0', 95 if not morning else 420, 2.8, to=(0, 1.0, 0), gloss=False); world('#1a2947', .22 if lamp else .20)
    if lamp:
        light('POINT', (lx + .03, DESK + .345, lz), '#ffb365', 17, .03)
        light('AREA', (lx + .1, DESK + .8, lz - .1), '#ffbd80', 13, .9, to=(0, 1.9, 3.2), gloss=False); light('AREA', (0, DESK + .3, .5), '#ffae6a', 7, 1.6, to=(0, 2.0, 3.2), gloss=False)
        light('SPOT', (lx - .3, 2.2, .4), '#ffc78a', 46, .08, to=(lx, 1.1, lz), spot=.28, blend=1., gloss=True)
        for s in (-1, 1): light('SPOT', (s * 1.0, 2.75, .9), '#ffc490', 210, .2, to=(s * 2.2, 1.3, 2.4), spot=1.05, blend=1., gloss=False)
        light('AREA', (0, 2.2, .3), '#ffb272', 11, 1.4, to=(0, 3.0, 2.4), gloss=False); light('AREA', (0, .9, -.9), '#ffb272', 9, 1.6, to=(0, .4, .64), gloss=False)
        light('AREA', (0, .75, -.5), '#ffc48c', 7, 1.4, to=(0, .45, .8), gloss=False); light('AREA', (-.9, .9, -.2), '#ffb878', 4, .6, to=(-.7, .5, .8)); light('AREA', (.9, .9, -.2), '#ffb878', 4, .6, to=(.7, .5, .8)); light('AREA', (0, .58, .55), '#6fb8a0', .8, .3, to=(0, .55, .8), gloss=False)
    else:
        light('AREA', (0, .75, -.5), '#6a8cc8', 3.5, 1.4, to=(0, .45, .8), gloss=False)
        for s in (-1, 1): light('AREA', (s * 1.0, 2.6, .5), '#5a80d0', 16, 1., to=(s * 2.2, 1, 2.5), gloss=False)
        light('AREA', (0, 1.4, -.8), '#5a80d0', 7, 1.6, to=(0, .5, .8), gloss=False)
    for s in (-1, 1): light('SPOT', (s * 3.2, 2.9, 3.6), '#5f82c8', 7, .15, to=(s * 3.0, 0, 3.3), spot=1.2, blend=.9, gloss=False)
    light('AREA', (2.0, 1.9, 1.0), '#9db6ea' if not lamp else '#d8b48c', 5 if lamp else 3, .7, to=(.98, .8, 1.3)); light('AREA', (1.5, 1.7, 2.2), '#7f9fe6', 5, .5, to=(.95, .8, 1.3))
    light('AREA', (0, 2.75, 2.9), '#6f94e0', 5 if lamp else 12, 1.8, to=(0, .7, 1.2), gloss=False)
    if morning: light('AREA', (0, 2.6, .5), '#c9d6e6', 40, 3, to=(0, .6, 2))
REG = {'gapL': (0, 130, 290, 930), 'gapR': (830, 130, 1120, 930), 'slabL': (0, 130, 290, 930), 'slabR': (830, 130, 1120, 930), 'desk': (-140, 480, 1260, 1300), 'handset': (840, 600, 980, 740), 'reel': (625, 565, 805, 685)}
def cam(scale): return cam_box(RW, H, w=4.4, h=3, d=3.2, eye=1.42, back=.448, hy=HY, scale=scale)
if __name__ == '__main__':
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'); mode = sys.argv[1]; lamp = 'off' not in mode; ex = .72 if lamp else 1.2
    if sys.argv[2] != 'layers': build(lamp, 'morn' in mode); cam(float(sys.argv[2])); render(f'{out}/booth_{mode}.png', int(sys.argv[3]), transparent=False, exposure=ex); sys.exit()
    build(lamp, 'morn' in mode); cam(1.5 if 'morn' not in mode else 1.); m = mode; F = lambda x0, y0, x1, y1: ((x0 + 140) / RW, 1 - y1 / H, (x1 + 140) / RW, 1 - y0 / H); PARTS = [(n, {l}, F(*REG[n]) if n in REG else None) for n, l in (('wall', 'wall'), ('gapL', 'gap'), ('gapR', 'gap'), ('slabL', 'slabL'), ('slabR', 'slabR'), ('desk', 'desk'), ('handset', 'handset'), ('reel', 'reel'))]
    for n, only, reg in PARTS:
        if 'morn' in mode and n not in ('wall', 'desk', 'handset', 'reel'): continue
        if os.path.exists(f'{out}/L_{m}_{n}.png'): continue
        render(f'{out}/L_{m}_{n}.png', 72 if n in ('wall', 'desk') else 48, only, reg, ex)
