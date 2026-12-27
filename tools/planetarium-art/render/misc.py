import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import kit, booth
from rooms import *
OUT = HERE + '/out/M_'
GF = HERE + '/tex/golos.ttf'
def look(at, to, lens=28, rx=1080, ry=1920, shift=(0, 0)):
    s = bpy.context.scene; c = D.cameras.new('c'); c.sensor_fit = 'VERTICAL'; c.sensor_height = 36; c.lens = lens; c.clip_start = .03; c.shift_x, c.shift_y = shift; o = D.objects.new('c', c); s.collection.objects.link(o); o.location = V(*at); d = V(*to) - V(*at); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); s.camera = o; s.render.resolution_x = rx; s.render.resolution_y = ry; return o
def ortho(w, h, px, at=(0, 0, 0)):  # фронтальный вид детали: плоскость xy, метр = единица
    s = bpy.context.scene; c = D.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = max(w, h); o = D.objects.new('c', c); s.collection.objects.link(o); o.location = V(at[0], at[1], at[2] - 3); o.rotation_euler = (pi / 2, 0, 0); s.camera = o; s.render.resolution_x = round(px); s.render.resolution_y = round(px * h / w)
def seats(want=lambda *a: True):
    pr = seat_parts(); 
    for i in range(1, 8):
        R = 5.7 - i * .56; N = round(R * 4.2)
        for j in range(N):
            a = pi * (.1 + (.8 * (j + .5)) / N)
            if abs(a - pi / 2) < .16 + .12 / R or not want(i, j): continue
            put_seat(pr['up'], cos(a) * R, 6.1 + sin(a) * R * .86, a - pi / 2, 'base')
def wreck(seed=5):  # купол брошен: жижа с карниза, выбитые панели, обрывки кабелей, лужи и обломки
    r = random.Random(seed); H = 3.9; S3 = lambda a, e, k=.985: (RW_ * k * cos(e) * cos(a), 2.95 + H * k * sin(e), CZ + RW_ * k * cos(e) * sin(a)); dk = plain('#020304', .9, 0, .1, 0); bk = plain('#08090a', .5, 0, .2, .6); pl = metal('#4a5462', .5, .5, seed=3.); chunk = wall('#6b6f68', '#6b6f68', -9., .55, .6, 2.7, '#6b6f68', 99.)
    for i in range(150):  # тяжи с карниза гроздьями
        a = r.choice((.35, .62, .95, 1.22, 1.75, 2.05, 2.4, 2.75)) + r.gauss(0, .07); R = RW_ - .15; strand(cos(a) * R, 2.83, CZ + sin(a) * R, r.choice((.12, .25, .45, .8, 1.25)) * r.uniform(.7, 1.2), r.uniform(.007, .022))
    for a in (.35, .62, .95, 1.22, 1.75, 2.05, 2.4, 2.75): R = RW_ - .14; blob((cos(a) * R, 2.9, CZ + sin(a) * R), .13, 10, a, (1.2, .5, .6))
    for a, e, k in ((1.9, .5, .16), (1.28, .86, .2), (2.3, .98, .15), (1.62, .3, .1), (.8, .55, .14)):  # выбитые панели: в дыре темнота, рваный край, лист висит на одном крепеже
        n = 13; P = [S3(a + cos(j * 2 * pi / n) * k * r.uniform(.6, 1.2) / max(.3, cos(e)), e + sin(j * 2 * pi / n) * k * r.uniform(.6, 1.2)) for j in range(n)]; mesh([V(*S3(a, e, .98))] + [V(*q) for q in P], [(0, j + 1, (j + 1) % n + 1) for j in range(n)], dk)
        c = S3(a, e - k * .8, .95); o = box(-.34, -.62, -.008, .34, 0, .008, pl, .004); o.location = V(*c); o.rotation_euler = (r.uniform(-.5, .2), r.uniform(-.4, .4), r.uniform(-.7, .7)); [strand(c[0] + r.gauss(0, .16), c[1] + .1, c[2] + r.gauss(0, .1), r.choice((.3, .7, 1.3)) * r.uniform(.7, 1.2), r.uniform(.007, .018)) for _ in range(7)]
        q = S3(a + .05, e, .97); L = r.uniform(.9, 2.); tube([q, (q[0] + r.uniform(-.3, .3), q[1] - L * .5, q[2] - .2), (q[0] + r.uniform(-.5, .5), q[1] - L, q[2] - .3)], .016, bk, 2)
    for x, z, R, k in ((.35, 1.55, .62, .5), (1.75, 2.5, .8, .4), (-.75, 2.7, .7, .45), (.7, 3.6, .9, .3), (-1.7, 4.2, .9, .4)):  # лужи: клякса из нескольких пятен
        for _ in range(6): ball((x + r.gauss(0, R * .35), .001, z + r.gauss(0, R * k * .5)), R * r.uniform(.25, .6), slime(), (1, .012, r.uniform(.4, .8)), 40)
    for _ in range(26):
        x, z = r.uniform(-2.4, 2.8), r.uniform(1.3, 4.6); k = r.choice((.03, .05, .08, .2, .3)); o = box(-k, -.012 - k * .1, -k * .7, k, .012 + k * .1, k * .7, r.choice((chunk, chunk, pl)), .004); o.location = V(x, k * .16 + .02, z); o.rotation_euler = (r.uniform(-.35, .35), r.uniform(-.35, .35), r.uniform(0, 3.1))
def dome(win, name, spp, ex=1.5):  # меню и концовка: купол, проектор, тёплое окно
    kit.reset(); kit.MESS = 1.5; layer('base'); hall(win=win, sky=False); seats(lambda *a: random.random() > .13); projector(0, 5.4); wreck()
    light('AREA', (0, 5.6, 6), '#8fa8e0', 210, 4, to=(0, 0, 6.5), gloss=False); light('AREA', (-3.4, 3.2, 1.6), '#9fb6ee', 120, 1.2, to=(0, 2.2, 6), gloss=True); light('AREA', (0, 2.0, 7), '#7f9ce0', 90, 3, to=(0, 6.5, 6.5), gloss=False); light('POINT', (0, 1.4, 10.6), '#ffb365', 40 if win else 0, .4, gloss=False); world('#22345a', .10)
    look((1.15, 1.35, -.1) if win else (1.15, 1.5, .1), (.42, 1.78, 8.0) if win else (.35, 3.35, 8.0), 20); render(OUT + name + '.png', spp, None, None, ex, False)
def hall_win(spp):  # что видно из аппаратной
    kit.reset(); layer('base'); hall(win=0, stars=420); seats(); projector(0, 5.4); light('AREA', (0, 5.8, 6), '#8fa8e0', 120, 4, to=(0, 0, 6.5), gloss=False); light('AREA', (0, 2.2, 11.6), '#ffb878', 26, 2, to=(0, 0, 8), gloss=False); light('AREA', (0, 2.0, 7), '#7f9ce0', 60, 3, to=(0, 6.5, 4), gloss=False); world('#22345a', .08)
    o = cam_box(1120, 231, w=4.4, h=3, d=3.2, eye=2.15, back=.56, hy=.74, scale=1.5); o.location = V(0, 2.15, 12.05); o.rotation_euler = (pi / 2, 0, pi); 
    for q in list(bpy.data.objects):
        if q.type == 'MESH' and q.location.length < 1e-6 and q.data.vertices and all(v.co.y > 11.6 for v in q.data.vertices): q.hide_render = True
    render(OUT + 'hall.png', spp, None, None, 1.7, False)
def chair(x, z, w=None):
    w = w or wood('#4a2f1a', '#1c0f07', 1, .4, .85); [cyl((x + a, z + b, 0), (x + a * .92, z + b * .92, .46), .02, w, .024) for a in (-.22, .22) for b in (-.22, .22)]; box(x - .27, .45, z - .26, x + .27, .5, z + .26, w, .02); [cyl((x + a, z - .22, .46), (x + a * 1.04, z - .3, 1.08), .019, w) for a in (-.22, .22)]; [box(x - .24, y, z - .27 - (y - .5) * .08, x + .24, y + .1, z - .245 - (y - .5) * .08, w, .012) for y in (.94, .77, .62)]
def views(spp, which):
    booth.build(True); layer('desk'); chair(.0, .15)
    if 'top' in which:  # сверху
        for n in ('wall',):
            for o in kit.Set.all[n]:
                b = [o.matrix_world @ Vector(c) for c in o.bound_box]; 
                if min(v.z for v in b) > 2.6: o.hide_render = True
        light('AREA', (0, 5, 1.2), '#7f9ad0', 30, 3, to=(0, 0, 1.2), gloss=False); light('POINT', (-.49, 1.6, 1.42), '#ffb365', 9, .1, gloss=False); o = look((0, 6.4, 1.2), (0, 0, 1.2001), 60, 950, 575); o.rotation_euler = (0, 0, 0); render(OUT + 'top.png', spp, None, None, 1.4, False)
        for o in kit.Set.all['wall']: o.hide_render = False
    if 'photo' in which: look((.15, 1.72, -1.1), (0, 1.05, 2.4), 27, 960, 694); light('AREA', (0, 2.6, -.9), '#ffe0b8', 70, .5, to=(0, .8, 1.2), gloss=False); render(OUT + 'photo.png', spp, None, None, .6, False)
def outside(on, spp):  # окно аппаратной снаружи, на ночи пятой концовки
    booth.build(on); layer('desk'); chair(.0, .15); o = cam_box(900, 558, w=3.5, h=1.4, d=1.35, eye=1.8, back=1., hy=.5, scale=1.2); o.location = V(0, 1.8, 4.6); o.rotation_euler = (pi / 2, 0, pi)
    for ob in bpy.data.objects:
        if ob.type == 'LIGHT' and ob.location.y > 4: ob.hide_render = True
    render(OUT + ('win_on' if on else 'win_off') + '.png', spp, None, None, .9 if on else .4, False)
def deck(spp):  # магнитофон крупно, для плёнок
    booth.build(True); X, Z = .5, 1.5; light('AREA', (X - .5, 1.6, Z - .9), '#ffc890', 9, .5, to=(X, .95, Z)); light('AREA', (X + .6, 1.3, Z - .5), '#7f9ff0', 4, .3, to=(X, .95, Z)); [setattr(o, 'hide_render', True) for n in ('gap', 'handset') for o in kit.Set.all[n]]
    ortho(.56, .42, 960, (X, .955, Z)); bpy.context.scene.camera.location = V(X, .955, Z - .9); 
    for o in kit.Set.all['desk']:
        b = [o.matrix_world @ Vector(c) for c in o.bound_box]
        if max(v.y for v in b) < Z - .06 and min(v.x for v in b) > X - .7 and max(v.y for v in b) > .7: o.hide_render = True
    render(OUT + 'deck.png', spp, None, None, 1.0, False) if False else render(OUT + 'deck.png', spp, {'wall', 'desk'}, None, 1.0, False); render(OUT + 'deck_reel.png', spp, {'reel'}, None, 1.0, True)
def ui(spp):  # детали пульта
    def scene(): 
        kit.reset(); layer('u'); world('#2a3a5c', .35); light('AREA', (-.8, 1.4, -1.6), '#ffcf98', 26, .9, to=(0, 0, 0)); light('AREA', (1.4, .7, -1.2), '#7fa0f0', 9, .6, to=(0, 0, 0)); light('AREA', (0, -1.6, -1.0), '#ffb878', 4, 1.2, to=(0, 0, 0))
    # табличка: обычная и латунная
    for n, m, sc in (('plate', lambda: metal('#36434c', .55, .4, seed=2.), lambda: metal('#7d7a70', .4, .3, gloss=.7)), ('plate_main', lambda: brass(.3, '#b08a42', .3, .75), lambda: brass(.15, '#c9a45a', .25, .9)), ('plate_warn', lambda: metal('#5c2a22', .55, .4, seed=5.), lambda: metal('#7d7a70', .4, .3, gloss=.7))):
        scene(); M = m(); box(-.5, -.085, 0, .5, .085, .03, M, .012); box(-.475, -.062, -.004, .475, .062, .01, M, .008)
        for x in (-.452, .452): lathe([(0, .006), (.012, .006), (.016, .002), (.017, 0)], sc(), (x, 0, -.004), (0, 0, -1), 32); box(x - .011, -.0018, -.0125, x + .011, .0018, -.008, plain('#050505', .8), 0, )
        ortho(1.02, .19, 1020); render(OUT + n + '.png', spp, None, None, .9, True)
    # клавиша: корпус, колпачок с подсветкой и без
    for on in (0, 1):
        scene(); st = metal('#2b343a', .45, .42, seed=8.); box(-.5, -.5, 0, .5, .5, .06, st, .03); box(-.44, -.44, -.012, .44, .44, .03, metal('#15191c', .3, .5, seed=9.), .03)
        t = T('cap'); g = t.pos(); x, y, z = t.xyz(g); r2 = t.math('SQRT', x * x + z * z); n1 = t.noise(g, 9, 7, .65); gl = t.step(r2 + n1 * .12, .62, .02); cap = t.set(col=t.mix(t.step(n1, .45, .75) * .5, '#8a6a38' if on else '#3a4046', '#3a2c18' if on else '#1b1f23'), rough=.32, nor=t.bump(t.noise(g, 60, 5), .1, .002), coat=.4, emit=t.mix(gl, '#a85a14', '#ffc76a') if on else None, power=(gl * .95 + .3) if on else None); box(-.4, -.4, -.075, .4, .4, .02, cap, .05, None).modifiers[0].segments = 5
        [lathe([(0, .012), (.022, .011), (.032, .003), (.033, 0)], metal('#7d7a70', .4, .3, gloss=.7), (a * .468, b * .468, 0), (0, 0, -1), 24) for a in (-1, 1) for b in (-1, 1)]
        ortho(1.02, 1.02, 420); render(OUT + f'key_{on}.png', spp, None, None, .9 if not on else .5, True)
    # панель пульта и корпус монитора
    scene(); M = metal('#333e45', .62, .46, seed=12.); box(-1.1, -.35, 0, 1.1, .3, .05, M, .01); box(-1.1, .27, -.03, 1.1, .32, .05, metal('#59646a', .6, .4, seed=3.), .012); [lathe([(0, .012), (.014, .011), (.02, .003), (.021, 0)], metal('#7d7a70', .4, .3, gloss=.7), (x, .295, -.03), (0, 0, -1), 24) for x in [-.95 + i * .38 for i in range(6)]]; ortho(2., .6, 1200); render(OUT + 'console.png', spp, None, None, .5, False)
    scene(); M = plain('#22282c', .5, 0, .3, .7, 0, 14.); fr = [(-.5, -.35, .5, -.29), (-.5, .29, .5, .35), (-.5, -.29, -.44, .29), (.44, -.29, .5, .29)]; [box(a, b, 0, c, d, .06, M, .014) for a, b, c, d in fr]; [box(a, b, -.012, c, d, .02, metal('#4c555a', .55, .4, seed=6.), .006) for a, b, c, d in ((-.455, -.305, .455, -.285), (-.455, .285, .455, .305), (-.455, -.285, -.435, .285), (.435, -.285, .455, .285))]; [lathe([(0, .01), (.009, .009), (.013, .002), (.014, 0)], metal('#7d7a70', .4, .3, gloss=.7), (a * .478, b * .328, 0), (0, 0, -1), 24) for a in (-1, 1) for b in (-1, 1)]; ortho(1.0, .7, 800); render(OUT + 'bezel.png', spp, None, None, 1.0, True)
    # название: буквы на стене
    kit.reset(); layer('u'); world('#2a3a5c', .3); m = brass(.55, '#a8843c', .32, .85); text('ПЛАНЕТАРИЙ', (0, 0, 0), .2, m, .022, GF, bevel=.004); [setattr(o.data, 'space_character', 1.12) for o in kit.Set.all['u'] if o.type == 'FONT']; light('AREA', (0, -.9, -.7), '#ffb45e', 16, .9, to=(0, 0, 0)); light('AREA', (-1.2, 1.1, -.9), '#8fb0ff', 14, .7, to=(0, 0, 0)); light('AREA', (1.4, .5, -.8), '#8fb0ff', 7, .4, to=(0, 0, 0)); ortho(1.6, .24, 1240, (0, 0, 0)); render(OUT + 'title.png', spp, None, None, 1.0, True)
    # бумага
    kit.reset(); layer('u'); t = T('pp'); g = t.pos(); a = t.noise(g, 2.2, 8, .6); b = t.noise(g, 9, 8, .65); f = t.noise(g, 160, 4); e = t.step(t.noise(g, 1.4, 5), .55, .75); X, Y, Z = t.xyz(g); w1 = t.noise(g, 5, 5) - .5; cr = (1 - t.step(t.math('ABSOLUTE', X * 1. + w1 * .012 + .02, 0), 0., .007)) + (1 - t.step(t.math('ABSOLUTE', Z * 1. + w1 * .012 - .06, 0), 0., .007)); ed = t.step(t.math('SQRT', X * X * 1.9 + Z * Z) + w1 * .22, .45, .74); pm = t.set(col=t.mix(ed * .75, t.mix(e * .4 + cr * .28, t.mix(t.step(a * .5 + b * .5, .35, .7), '#d6c9a2', '#bdab7d'), '#96794a'), '#7a5c32'), rough=.9, nor=t.bump(b * .35 + f * .2 - cr * .5, .35, .008)); mesh([V(x, y, .03 * sin(x * 3 + y * 2)) for y in [-.7 + i * .07 for i in range(21)] for x in [-.5 + i * .05 for i in range(21)]], [(r_ * 21 + i, r_ * 21 + i + 1, (r_ + 1) * 21 + i + 1, (r_ + 1) * 21 + i) for r_ in range(20) for i in range(20)], pm, 0, True); world('#8a8470', .35); light('AREA', (-1, 1.2, -1.2), '#ffe2b0', 30, .5, to=(0, 0, 0)); ortho(.96, 1.34, 640); render(OUT + 'paper.png', spp, None, None, -.1, False)
def fore(spp):  # кабели у самого объектива
    kit.reset(); layer('u'); rb = plain('#0b0d10', .3, 0, .2, .4, .4); W, H = 1240, 1240; u = lambda x, y, z=0: ((x - W / 2) / 1000, (H / 2 - y) / 1000, z)
    for x, w, b in ((34, 13, 26), (78, 6, -34), (104, 4, 20), (W - 40, 15, -30), (W - 92, 6, 30), (W - 120, 4, -16)): tube([u(x, -20), u(x + b, H * .3, .03), u(x - b, H * .62), u(x + b * .5, H + 20)], w / 1000, rb, 6)
    world('#2a3a5c', .1); light('AREA', (0, .1, -.2), '#ffb365', 1.6, .3, to=(-.5, .1, 0)); light('AREA', (0, .1, -.2), '#ffb365', 1.6, .3, to=(.5, .1, 0)); light('AREA', (0, .5, -.6), '#7fa0f0', 1.5, .4, to=(0, 0, 0)); ortho(1.24, 1.24, 620); render(OUT + 'fore.png', spp, None, None, 0, True)
def cables(spp):  # мокрые кабели Кометы: три куска, каждый вползает в кадр вдоль себя, конец с медью вверху
    import random
    for i, (rad, sway, seed) in enumerate(((.021, .045, 3), (.015, .075, 8), (.027, .03, 14))):
        kit.reset(); layer('u'); r = random.Random(seed); H = 1.25; rb = plain('#07090c', .16, 0, .5, .3, 1., 22.); pts = [(sway * sin(j * 1.05 + seed) * (1 - .25 * (j == 0)), H / 2 - .075 - j * (H + .1) / 9, .012 * sin(j * 1.7 + seed)) for j in range(10)]
        tube(pts, rad, rb, 6); x, y, z = pts[0]
        for q in range(1, 9, 2): a = pts[q]; torus((a[0], a[1], a[2]), rad * 1.02, rad * .13, plain('#0c0f13', .3, 0, .4, .5, .5), (0, 1, 0), 32, 8)  # изолента
        thin = plain('#0a0c10', .2, 0, .3, .3, .8); tube([(p_[0] + rad * 1.2 * sin(k * 1.3 + 1), p_[1] - .02, p_[2] - rad * 1.1 * cos(k * 1.3)) for k, p_ in enumerate(pts)], rad * .28, thin, 4)
        lathe([(0, .0), (rad * .9, .0), (rad * 1.02, -.012), (rad * .98, -.03)], plain('#14110e', .7), (x, y + .004, z), (0, 1, 0), 32)
        cu = brass(.35, '#b8622a', .3, 1.)
        for k in range(17): a = k * 2.4; q = rad * .72 * (k / 17) ** .5; L = r.uniform(.03, .062); sp = r.uniform(.4, 1.5); tube([(x + cos(a) * q, y, z + sin(a) * q), (x + cos(a) * q * (1 + sp * .5), y + L * .6, z + sin(a) * q * (1 + sp * .5)), (x + cos(a) * q * (1 + sp * 1.6) + r.uniform(-.006, .006), y + L, z + sin(a) * q * (1 + sp * 1.4))], .0017, cu, 2)
        for k in range(26):  # капли
            j = r.randrange(1, 9); a = pts[j]; b = pts[j - 1]; u = r.random(); s_ = r.uniform(.0025, .006); ball((a[0] + (b[0] - a[0]) * u + r.uniform(-.8, .8) * rad, a[1] + (b[1] - a[1]) * u, -rad * .95), s_, plain('#1a222c', .02, 0, 0, 0, 1.), (1, r.uniform(1., 1.9), .6))
        world('#1a2a4a', .12); light('AREA', (-.55, .3, -.5), '#cfe0ff', 5, .16, to=(0, 0, 0)); light('AREA', (.6, -.2, -.35), '#ffb365', 2.6, .2, to=(0, -.1, 0)); light('AREA', (.1, .9, -.3), '#8fb0ff', 2.2, .3, to=(0, .4, 0)); ortho(.3, 1.25, 260); render(OUT + f'cable_{i}.png', spp, None, None, .6, True)
def knobs(spp):  # кнопка под экраном камер: стальное кольцо, рифлёная линза, горит или нет
    for on in (0, 1):
        kit.reset(); layer('u'); world('#2a3a5c', .3); light('AREA', (-.5, .7, -.8), '#ffe2bc', 9, .4, to=(0, 0, 0)); light('AREA', (.7, .3, -.6), '#7fa0f0', 3, .3, to=(0, 0, 0)); st = metal('#8a8f8e', .35, .3, seed=4., gloss=.8)
        lathe([(.0, .0), (.118, .0), (.118, .012), (.112, .02), (.098, .024), (.094, .018), (.092, .004)], st, (0, 0, 0), (0, 0, -1), 96); [box(-.007, .1, -.026, .007, .107, -.018, plain('#0a0a0a', .7), 0)]
        t = T('lens'); g = t.pos(); x, y, z = t.xyz(g); q = t.math('SQRT', x * x + z * z); n = t.noise(g, 26, 5); hot = 1 - t.step(q, .0, .085); lens = t.set(col=t.mix(n * .3, '#c4691c' if on else '#4a2a12', '#7a3b0c' if on else '#23140a'), rough=.16, coat=.8, nor=t.bump(n, .12, .002), emit=t.mix(hot, '#c4500a', '#ffd27a') if on else None, power=(hot * 3.2 + .5) if on else None)
        lathe([(0, .044), (.02, .0435), (.045, .04), (.066, .033), (.08, .022), (.087, .006), (.087, 0)], lens, (0, 0, 0), (0, 0, -1), 96); [torus((0, 0, -.0445 + (a / .087) ** 2.4 * .03), a, .0016, lens, (0, 0, 1), 96, 8) for a in (.018, .032, .046, .06, .073)]
        ortho(.25, .25, 200); render(OUT + f'knob_{on}.png', spp, None, None, .5 if on else .9, True)
if __name__ == '__main__':
    k = float(sys.argv[2]) if len(sys.argv) > 2 else 1.; n = lambda v: max(8, int(v * k)); J = {'menu': lambda: dome(2.4, 'menu', n(64)), 'end': lambda: dome(0, 'end', n(48), 1.2), 'hall': lambda: hall_win(n(80)), 'top': lambda: views(n(56), 'top'), 'photo': lambda: views(n(56), 'photo'), 'won': lambda: outside(True, n(64)), 'woff': lambda: outside(False, n(48)), 'deck': lambda: deck(n(64)), 'ui': lambda: ui(n(96)), 'fore': lambda: fore(n(48)), 'cables': lambda: cables(n(64)), 'knobs': lambda: knobs(n(96))}
    if k < 1: bpy.app.handlers  # проба
    for j in sys.argv[1].split(','): J[j]()
