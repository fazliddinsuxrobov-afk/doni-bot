# Концовка 3. python end3.py a|b кадры ширина сэмплы   a — аппаратная, 0-460; b — вторая часть, 0-258 (24 к/с)
import sys, os, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import booth, figs, rooms; from booth import *; from figs import *; from rooms import seat_parts, put_seat
PART, FR, PX, SPP = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); t0 = time.time(); N = 461 if PART == 'a' else 259; ME = os.path.dirname(os.path.abspath(__file__)); BL = os.path.realpath(ME + '/../bl')
booth.build(PART == 'b'); S = bpy.context.scene; [setattr(o, 'hide_render', True) for n in ('slabL', 'slabR') for o in Set.all.get(n, [])]; LAMP = [o for o in D.objects if o.type == 'LIGHT']; E0 = {o.name: o.data.energy for o in LAMP}
for o in LAMP:
    if o.data.type == 'AREA': o.visible_glossy = False
def anim(owner, prop, fn, step=3):
    for f in range(0, N + step, step): setattr(owner, prop, fn(f)); owner.keyframe_insert(prop, frame=f)
RX, RY, RZ = (lambda a: Matrix.Rotation(a, 4, 'X')), (lambda a: Matrix.Rotation(a, 4, 'Y')), (lambda a: Matrix.Rotation(a, 4, 'Z'))
bpy.context.view_layer.update()
# ---------- магнитофон: катушки крутятся ----------
RL = {-1: [], 1: []}
for o in Set.all['reel']: b = [o.matrix_world @ Vector(c) for c in o.bound_box]; RL[-1 if sum(v.x for v in b) / 8 < .5 else 1].append(o)
CLK = {'a': 178, 'b': -99}[PART]; REEL = []
for s_, L in RL.items():
    n = f'reel{s_}'; Set.all[n] = L; o = clump(n); c = Vector(V(.5 + s_ * .103, DESK + .247, 1.48)); REEL.append((o, c))
FLIP = about(Vector(V(.42, 0, 1.45)), RZ(pi)) if PART == 'b' else Matrix.Identity(4)
for f in range(0, N + 4, 4): [key(o, f, FLIP @ about(c, RY(max(0, f - CLK) * .038))) for o, c in REEL]
def common(ex):
    linear(); S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, round(PX * 16 / 9), 100; S.render.film_transparent = False; c = S.cycles; c.samples = SPP; c.adaptive_threshold = .05; c.max_bounces = 4; c.diffuse_bounces = 2; c.glossy_bounces = 2; c.transmission_bounces = 2; c.transparent_max_bounces = 16; c.use_auto_tile = False; c.denoising_use_gpu = True; S.view_settings.exposure = ex; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGB'; print(f'сцена за {time.time() - t0:.0f} с', flush=True)
cd = D.cameras.new('c'); cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cd.lens = 23; cd.clip_start = .03; cd.clip_end = 3000; cam = D.objects.new('cm', cd); S.collection.objects.link(cam); cam.rotation_mode = 'QUATERNION'; S.camera = cam
look = lambda f, p, to: key(cam, f, Matrix.Translation(p) @ (to - p).to_track_quat('-Z', 'Y').to_matrix().to_4x4())
if PART == 'a':
    for o in LAMP:
        if o.location.x > 2.5: D.objects.remove(o)
    MATS.clear(); T.pos = T.obj; HERE = BL; src = open(BL + '/clip.py').read().split('\n'); take = []; on = False
    for l in src:
        if l.startswith(('def gaussian_filter', 'def figure')): on = True
        elif l and not l.startswith(' '): on = False
        if on: take.append(l)
    exec('\n'.join(take)); WHO = 'e3Z'
    IN, SIT, SAT = 82, 150, 178
    fig, amb, eye_, _ = figure(RIG + 'Z.png', RIG + '../depth/Z.npy', 1.2, .34, 238, 122, lambda R, G_, B: np.clip((np.minimum(R, B) - .72) * 5, 0, 1) + np.clip((R - .45) * 3, 0, 1) * np.clip((R - 1.7 * B) * 3, 0, 1)); fig.name = 'figZ'
    anim(amb, 'default_value', lambda f: .05 + .42 * sm(26, 78, f) * (1 - .6 * sm(110, 142, f))); anim(eye_, 'default_value', lambda f: 9 * sm(46, 80, f) * (1 - sm(128, 142, f)))
    way = [(-3.35, 2.5), (-1.84, 2.3), (-1.8, 1.75), (-1.55, .7), (-1.35, -.35)]; CP = V(.5, 1.25, -1.1)
    def walk(u): u = max(0, min(.9999, u)) * (len(way) - 1); i = int(u); k = u - i; return lerp(way[i][0], way[i + 1][0], k), lerp(way[i][1], way[i + 1][1], k)
    for f in range(0, 150, 2):
        u = .25 * sm(10, 74, f) + .75 * sm(IN, 146, f); x, z = walk(u); st = f / 12.5 * pi; yaw = math.atan2(CP.x - x, z - CP.y); key(fig, f, Matrix.Translation(V(x, 1.99 + .018 * abs(sin(st)) * (1 if 10 < f < 142 else 0), z)) @ RZ(yaw) @ RY(.03 * sin(st) + .16 * sm(60, 82, f) * (1 - sm(100, 124, f))))
    [(setattr(fig, 'hide_render', v), fig.keyframe_insert('hide_render', frame=f)) for f, v in ((0, False), (148, True))]
    BX, BZ = -.17, .34; Zb, Zh, Zc, Zn = eclipse((BX, BZ)); KU, KT = bend(Zh, 'up', Zn, RX(-.12), Zn.z - .3, Zn.z + .02), bend(Zh, 'turn', Zn, RY(.12) @ RZ(-.55), Zn.z - .45, Zn.z + .04)
    # огоньки
    r = random.Random(29); vs = np.empty(len(Zb.data.vertices) * 3, np.float32); Zb.data.vertices.foreach_get('co', vs); vs = vs.reshape(-1, 3); ok = vs[(vs[:, 1] < BZ - .06) & (vs[:, 2] > .72) & (vs[:, 2] < 1.86)]; layer('st'); gl = [glow(c, k) for c, k in (('#dce6ff', 44), ('#bcd0ff', 36), ('#fff0dc', 38))]; STAR = []
    for i in range(64): v = ok[r.randrange(len(ok))]; o = ball((0, 0, 0), r.choice((.0022, .003, .003, .0042, .006)), gl[i % 3], seg=10); o.location = Vector((float(v[0]), float(v[1]) - r.uniform(.05, .1), float(v[2]))); o.parent = Zb; at = 186 + i * 3.7 + r.uniform(-1, 1); [(setattr(o, 'scale', (q,) * 3), o.keyframe_insert('scale', frame=f)) for f, q in ((0, 0), (at, 0), (at + 7, 1.6), (at + 18, 1))]
    inner = light('POINT', (BX + .02, 1.3, BZ - .42), '#c6d6ff', 1, .18, gloss=False); inner.parent = Zb; anim(inner.data, 'energy', lambda f: 1.5 * sm(190, 430, f)); ahead = light('POINT', (BX + .1, 1.35, BZ + .34), '#c6d6ff', 1, .2, gloss=True); ahead.parent = Zb; anim(ahead.data, 'energy', lambda f: 5.5 * sm(200, 430, f))
    for f in range(0, N + 4, 4):
        a = sm(SIT - 6, SAT - 8, f); s_ = sm(SIT + 4, SAT, f); M = Matrix.Translation(V(-1.1 * (1 - a), -.52 * s_ + .006 * sin(f * .055), -.12 * (1 - a))) @ about(Vector(V(BX, 0, BZ)), RY(.05 * (1 - a) + .008 * sin(f * .03)) @ RX(-.05 * sin(pi * s_))); [key(o, f, M) for o in (Zb, Zh, Zc)]; KU.value, KT.value = sm(210, 330, f), sm(SAT + 4, 214, f) * (1 - sm(230, 300, f)); [k.keyframe_insert('value', frame=f) for k in (KU, KT)]
    [(setattr(o, 'hide_render', v), o.keyframe_insert('hide_render', frame=f)) for o in (Zb, Zh, Zc) for f, v in ((0, True), (142, False))]
    # свет: коридор за левой дверью, холодный кант, шкала магнитофона
    cor = light('AREA', (-3.7, 2.4, 3.4), '#b4ccf0', 1, .5, to=(-2.0, .9, 2.2), gloss=True); anim(cor.data, 'energy', lambda f: 120 * (1 - .82 * sm(92, 140, f))); rim = light('AREA', (-1.7, 2.7, 2.9), '#8fb0ea', 1, .6, to=(-1.6, 1.2, 1.2), gloss=True); anim(rim.data, 'energy', lambda f: 10 + 22 * sm(20, 80, f) * (1 - .6 * sm(130, 170, f)))
    win = light('AREA', (.1, 2.35, 3.0), '#7f9fe0', 1, 1.6, to=(BX, 1.2, BZ), gloss=True); anim(win.data, 'energy', lambda f: 12 + 26 * sm(140, 180, f)); bk = light('AREA', (1.2, 2.0, -.9), '#5f7cbc', 1, .9, to=(BX, .9, BZ), gloss=True); anim(bk.data, 'energy', lambda f: 1.5 + 3 * sm(140, 190, f))
    vu = light('POINT', (.62, DESK + .1, 1.36), '#ffb060', 1, .04, gloss=True); anim(vu.data, 'energy', lambda f: 1.7 * sm(CLK, CLK + 8, f)); vq = light('SPOT', (.5, 1.75, .9), '#ffc88c', 1, .1, to=(.5, DESK + .24, 1.5), spot=.5, blend=1., gloss=False); anim(vq.data, 'energy', lambda f: 14 * sm(CLK, CLK + 14, f))
    layer('hall'); hw, hh = Image.open(BL + '/out/M_hall.png').size; hy = 14 * hh / hw / 2; hp = quad([(-7, 2.4 - hy, 7.4), (7, 2.4 - hy, 7.4), (7, 2.4 + hy, 7.4), (-7, 2.4 + hy, 7.4)], picture(BL + '/out/M_hall.png', .9, .1, .3)); hp.visible_shadow = hp.visible_diffuse = False
    for f in range(0, N + 2, 2): a = sm(134, 182, f); e = sm(182, N, f); p = V(lerp(.5, .44, a) - .02 * e, 1.25 + .004 * sin(f * .07), lerp(-1.1, -1.04, a) + .2 * e); look(f, p, V(lerp(-1.62, -.06, a), lerp(1.28, 1.2, a) + .02 * e, 2.4))
    cd.dof.use_dof = True; cd.dof.aperture_fstop = 5; anim(cd.dof, 'focus_distance', lambda f: lerp(4.1, 1.42, sm(70, 180, f)) + .5 * sm(178, 200, f) * (1 - sm(215, 250, f))); world('#1a2947', .05); common(1.25)
else:
    MATS.clear()
    for o in list(Set.all['desk']):  # магнитофон лицом к стеклу
        b = [o.matrix_world @ Vector(c) for c in o.bound_box]; x0, x1, y0, y1, z0 = min(v.x for v in b), max(v.x for v in b), min(v.y for v in b), max(v.y for v in b), min(v.z for v in b)
        if x0 > .22 and x1 < .78 and y0 > 1.4 and y1 < 1.76 and z0 > DESK - .005: o.matrix_world = FLIP @ o.matrix_world
    layer('seat'); le = plain('#3a1712', .34, 0, .35, .6, .35); st_ = metal('#3a4044', .6, .45); X_, Z_ = .07, .02; rooms.cushion(X_ - .3, .56, Z_ - .3, X_ + .3, 1.42, Z_ - .16, le, 3, .014); rooms.cushion(X_ - .29, .44, Z_ - .24, X_ + .29, .58, Z_ + .3, le, 5, .014)  # пустое кресло
    for s_ in (-1, 1): rooms.cushion(X_ + s_ * .36 - .045, .74, Z_ - .2, X_ + s_ * .36 + .045, .81, Z_ + .22, le, 7, .006); cyl((X_ + s_ * .36, Z_ - .02, .5), (X_ + s_ * .36, Z_ - .02, .75), .016, st_)
    cyl((X_, Z_, .08), (X_, Z_, .46), .035, st_); [ball((X_ + i * .12 - .24, 1.36 - .05 * abs(i - 2), Z_ - .165), .009, brass(.4), seg=12) for i in range(5)]
    for o in list(LAMP):  # снаружи темно
        if o.location.y > 3.3: LAMP.remove(o); D.objects.remove(o)
    out_ = light('AREA', (1.6, 3.6, 5.2), '#5f7cc0', 5, 1.2, to=(0, 1.9, 3.3), gloss=False)
    OFF = 221; on = lambda f: 1 - sm(OFF, OFF + 3, f)
    for o in LAMP: w = o.data.color[0] > o.data.color[2] * 1.15; anim(o.data, 'energy', lambda f, e=E0[o.name], w=w: e * (on(f) if w else .5 + .1 * on(f)))
    for m in list(D.materials):  # раскалённая нить гаснет
        if m.use_nodes:
            b = m.node_tree.nodes.get('Principled BSDF')
            if b and not b.inputs['Emission Strength'].is_linked and b.inputs['Emission Strength'].default_value > .3: anim(b.inputs['Emission Strength'], 'default_value', lambda f, e=b.inputs['Emission Strength'].default_value: e * (.04 + .96 * on(f)))
    front = light('AREA', (-.2, 2.2, 2.6), '#ffb672', 1, .7, to=(-.1, .9, .6), gloss=False); anim(front.data, 'energy', lambda f: 46 * on(f)); dk = light('SPOT', (.2, 2.3, 2.95), '#ffc080', 1, .1, to=(.35, DESK + .2, 1.45), spot=.7, blend=1., gloss=False); anim(dk.data, 'energy', lambda f: 26 * on(f))
    Zw = 3.23; dist = lambda f: math.exp(lerp(math.log(900.), math.log(1.95), sm(29, 164, f) ** 1.0)) if f < 164 else lerp(1.95, 1.4, sm(150, 258, f))
    for f in range(0, N + 1): d = dist(f); look(f, V(.04 * min(1, d / 6), 1.72 + .05 * min(1, d / 6), Zw + d), V(0, 1.68, Zw - 1.))
    ch_ = light('SPOT', (.5, 2.2, 1.5), '#ffbe84', 1, .12, to=(.07, 1.1, -.1), spot=.7, blend=1., gloss=True); anim(ch_.data, 'energy', lambda f: 60 * on(f)); world('#05070c', .0); common(1.55); json_ = {f: dist(f) for f in range(N)}; import json; json.dump(json_, open(f'{BL}/clip/end3b_dist.json', 'w'))
fr = [i for q in FR.split(',') for i in (range(int(q.split('-')[0]), int(q.split('-')[1]) + 1, int(os.environ.get('EVERY', 4))) if '-' in q else [int(q)])]; tag = os.environ.get('TAG', 'end3' + PART); O = f'{BL}/clip/{tag}'; os.makedirs(O, exist_ok=True)
for f in fr:
    p = f'{O}/{f:04d}.png'
    if os.path.exists(p) and os.environ.get('SKIP') == '1': continue
    S.frame_set(f); S.render.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True); print(f'кадр {f}: {time.time() - t:.1f} с', flush=True)
print('ГОТОВО', flush=True)
