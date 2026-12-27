# Персонажи со спины: объём по силуэту, поверх него настоящие детали. Один слой — один предмет, чтобы двигать.
import os, numpy as np
from PIL import Image
from room import *
import kit
from kit import *
HERE = os.path.dirname(os.path.abspath(__file__)); RIG = HERE + '/../rig/'
sm = lambda a, b, t: (lambda u: u * u * (3 - 2 * u))(min(1, max(0, (t - a) / (b - a)))); lerp = lambda a, b, t: a + (b - a) * t
def blur(a, sg):
    r = int(sg * 3 + .5); k = np.exp(-.5 * (np.arange(-r, r + 1) / sg) ** 2); k /= k.sum()
    for ax in (0, 1): a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, r, 'edge'), k, 'valid'), ax, a)
    return a
def clump(name):
    dg = bpy.context.evaluated_depsgraph_get(); vs, loops, sizes, mats, mi, sh, uv, n = [], [], [], [], [], [], [], 0
    for o in Set.all[name]:
        e = o.evaluated_get(dg); me = e.to_mesh(); k = len(me.vertices)
        if not k: continue
        co = np.empty(k * 3, np.float32); me.vertices.foreach_get('co', co); M = np.array(o.matrix_world); co = co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; li = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', li); ls = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('loop_total', ls); pm = np.empty(len(me.polygons), np.int32); me.polygons.foreach_get('material_index', pm); s = np.empty(len(me.polygons), bool); me.polygons.foreach_get('use_smooth', s); w = np.zeros(len(me.loops) * 2, np.float32)
        if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', w)
        ms = [x.material for x in o.material_slots] or [None]; idx = []
        for m in ms:
            if m not in mats: mats.append(m)
            idx.append(mats.index(m))
        vs.append(co); loops.append(li + n); sizes.append(ls); mi.append(np.array(idx)[np.clip(pm, 0, len(idx) - 1)]); sh.append(s); uv.append(w); n += k; e.to_mesh_clear()
    vs, loops, sizes, mi, sh, uv = map(np.concatenate, (vs, loops, sizes, mi, sh, uv)); me = D.meshes.new(name); me.vertices.add(n); me.vertices.foreach_set('co', vs.ravel()); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops); me.polygons.add(len(sizes)); me.polygons.foreach_set('loop_start', np.concatenate([[0], np.cumsum(sizes)[:-1]])); me.polygons.foreach_set('loop_total', sizes); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index', mi); me.polygons.foreach_set('use_smooth', sh); me.uv_layers.new().data.foreach_set('uv', uv); me.update(calc_edges=True)
    for o in Set.all[name]: D.objects.remove(o)
    o = D.objects.new(name, me); bpy.context.scene.collection.objects.link(o); Set.all[name] = [o]; o.rotation_mode = 'QUATERNION'; print(name, n, 'вершин', flush=True); return o
PREV = {}
def key(o, f, M):
    l, q, s = M.decompose(); p = PREV.get(o.name); q = -q if p and p.dot(q) < 0 else q; PREV[o.name] = q.copy(); o.location, o.rotation_quaternion, o.scale = l, q, s; [o.keyframe_insert(c, frame=f) for c in ('location', 'rotation_quaternion', 'scale')]
def about(p, M): return Matrix.Translation(p) @ M @ Matrix.Translation(-p)
def linear():
    for A in D.actions:
        for cv in (A.fcurves if hasattr(A, 'fcurves') else [c for l in A.layers for st in l.strips for bag in st.channelbags for c in bag.fcurves]):
            for kp in cv.keyframe_points: kp.interpolation = 'CONSTANT' if cv.data_path == 'hide_render' else 'LINEAR'
# силуэт -> раздутая спина. at — где стоит (x, z), foot — строка картинки, где пол, cx — середина тела
SPEC = {'L': dict(w=1.46, cx=338, foot=962, bulge=.34, dark=.5, rough=.5), 'K': dict(w=2.95, cx=508, foot=590, bulge=.62, dark=.32, rough=.34), 'Z': dict(w=1.22, cx=238, foot=850, bulge=.3, dark=.5, rough=.2)}
def back(ID, at, name):
    S = SPEC[ID]; im = Image.open(f'{RIG}{ID}.png').convert('RGBA'); w, h = im.size; a = np.asarray(im, np.float32) / 255; k = S['w'] / w; nx = 330 if ID != 'K' else 420; ny = int(nx * h / w)
    al = np.asarray(im.getchannel('A').resize((nx + 1, ny + 1), 1), np.float32) / 255
    on_ = al > .1; keep = np.zeros_like(on_); keep[int(ny * .5), int(nx * S['cx'] / w)] = True  # только само тело, без летящих вокруг кусочков
    keep |= on_ & (np.abs(np.arange(ny + 1)[:, None] / ny - .5) < .04) & (np.abs(np.arange(nx + 1)[None] / nx - S['cx'] / w) < .06)
    while True:
        g_ = keep.copy(); g_[1:] |= keep[:-1]; g_[:-1] |= keep[1:]; g_[:, 1:] |= g_[:, :-1]; g_[:, :-1] |= g_[:, 1:]; g_ &= on_
        if (g_ == keep).all(): break
        keep = g_
    al = al * keep; print(ID, 'лишнего убрано', int(on_.sum() - keep.sum()), 'из', int(on_.sum()), flush=True)
    q = nx / 330; inf = sum(c * blur(al, s * q) for c, s in ((.12, 2), (.2, 5), (.3, 11), (.5, 22))); inf = np.sqrt(np.clip(inf - .1, 0, 1)) * (al > .1)
    rgb = a[..., :3] * a[..., 3:]; lum = rgb.mean(2); hot = np.clip((rgb.max(2) - .5) * 5, 0, 1); hot = np.clip(blur(hot, 9) * 3, 0, 1)[..., None]; base = np.stack([blur(rgb[..., i], 26) for i in range(3)], 2) * .5
    c = rgb * (1 - hot) + base * hot; c = c * S['dark'] + (np.array([.03, .02, .014]) if ID != 'Z' else np.array([.006, .006, .008])); hp = lum * (1 - hot[..., 0]); hp = np.clip(.5 + (hp - blur(hp, 7)) * 2.2, 0, 1)
    if ID == 'Z':  # на затылке лица нет
        yy, xx = np.mgrid[0:h, 0:w]; q_ = np.clip(1.5 - (((xx - 238) / 66) ** 2 + ((yy - 118) / 92) ** 2) ** .5, 0, 1); hp = hp * (1 - q_) + .5 * q_; c = c * (1 - q_[..., None]) + np.array([.005, .005, .007]) * q_[..., None]
    p1, p2 = f'{HERE}/tex/back_{ID}.png', f'{HERE}/tex/bump_{ID}.png'; Image.fromarray((np.clip(c, 0, 1) * 255).astype(np.uint8)).save(p1); Image.fromarray((hp * 255).astype(np.uint8)).save(p2)
    vs, uv, fs = [], [], []; X, Z = at; N = (nx + 1) * (ny + 1); r = np.random.default_rng(3); lump = blur(r.random((ny + 1, nx + 1)), 7); lump = (lump - lump.mean()) * 1.6
    for side in (0, 1):
        for j in range(ny + 1):
            for i in range(nx + 1): u, v = i / nx, j / ny; d = inf[j, i] * S['bulge'] * (1 + lump[j, i]); vs.append(V(X - (u * w - S['cx']) * k, max(.004, (S['foot'] - v * h) * k), Z + (-d if side == 0 else d * .7))); uv.append((u, 1 - v))
        o0 = side * N
        for j in range(ny):
            for i in range(nx):
                if al[j:j + 2, i:i + 2].max() > .12: q_ = (j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i); fs.append(tuple(o0 + t for t in (q_ if side else q_[::-1])))
    m = D.materials.new('back' + ID); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; Nn = t.nodes.new; ti, tb, bp = Nn('ShaderNodeTexImage'), Nn('ShaderNodeTexImage'), Nn('ShaderNodeBump'); ti.image = D.images.load(p1); tb.image = D.images.load(p2); tb.image.colorspace_settings.name = 'Non-Color'; bp.inputs['Strength'].default_value = .8; bp.inputs['Distance'].default_value = .02
    t.links.new(ti.outputs[0], b.inputs['Base Color']); t.links.new(tb.outputs[0], bp.inputs['Height']); t.links.new(bp.outputs[0], b.inputs['Normal']); b.inputs['Roughness'].default_value = S['rough']; b.inputs['Specular IOR Level'].default_value = .5; b.inputs['Coat Weight'].default_value = .5 if ID == 'Z' else .25; b.inputs['Coat Roughness'].default_value = .2
    me = D.meshes.new(name); me.from_pydata([tuple(v) for v in vs], [], fs); l = me.uv_layers.new(); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); l.data.foreach_set('uv', np.array(uv, np.float32)[vi].ravel()); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(m); o = D.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; Set.all[name] = [o]
    P = lambda px, py, dz=0: (X - (px - S['cx']) * k, (S['foot'] - py) * k, Z + dz)
    return o, P, k
def curl(P, R, m): return rope_along(P, R, m)
def rope_along(P, R, m, seg=9):  # провод переменной толщины через точки
    n = 16; Q = []
    for i in range(n + 1):
        t = i / n * (len(P) - 1); j = min(int(t), len(P) - 2); u = t - j; p0, p1, p2, p3 = (Vector(P[max(0, min(len(P) - 1, j + d))]) for d in (-1, 0, 1, 2)); Q.append(.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u ** 3))
    vs, fs = [], []
    for i, p in enumerate(Q):
        d = (Q[min(n, i + 1)] - Q[max(0, i - 1)]).normalized(); a = d.cross(Vector((.3, .1, 1))).normalized(); b = d.cross(a); q = lerp(R[0], R[1], i / n); vs += [V(*(p + (a * cos(2 * pi * j / seg) + b * sin(2 * pi * j / seg)) * q)) for j in range(seg)]
    for i in range(n): fs += [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for j in range(seg)]
    return mesh(vs, fs, m, smooth=True)
def wires(): return [plain(c, .24, 0, .25, .35, .6) for c in ('#060709', '#0c0b0a', '#090a0e', '#1a0c08')]
def lunokhod(at):
    b, P, k = back('L', at, 'Lb'); r = random.Random(5); W = wires(); layer('Lh'); C = P(338, 286, -.05); R = 104 * k; ru = metal('#4a4038', .85, .55, seed=6.); br = brass(.6, '#6a4c22', .45, .5)
    ball(C, R, ru); [torus((C[0], C[1], C[2] + z), R * q, .009, br if i == 1 else ru, (0, 0, 1)) for i, (z, q) in enumerate(((-.035, .97), (.03, 1.0), (.075, .9)))]
    for i in range(22): a = i / 22 * 6.283; ball((C[0] + cos(a) * R * .985, C[1] + sin(a) * R * .985, C[2] - .0), .0085, br, seg=12)
    box(C[0] - .05, C[1] - .06, C[2] - R - .012, C[0] + .05, C[1] + .05, C[2] - R * .86, metal('#2c2f30', .8, .5, seed=2.), .006); [cyl((C[0] - .032 + i * .021, C[1] - .04 + .0, -(C[2] - R - .016)) if False else (C[0] - .032 + i * .021, C[2] - R - .014, C[1] + .02), (C[0] - .032 + i * .021, C[2] - R - .03, C[1] + .02), .006, br) for i in range(4)]
    for i in range(9): x = (i - 4) * .012; rope_along([(C[0] + x, C[1] - .04, C[2] - R), (C[0] + x * 2.4 + r.uniform(-.03, .03), C[1] - R - .02, C[2] - R - .05 - r.uniform(0, .05)), (C[0] + x * 4 + r.uniform(-.05, .05), C[1] - R - .28, C[2] - .2), P(338 + r.uniform(-60, 60), 620, -.1)], (.008, .006), W[i % 4])
    [strand(C[0] + r.uniform(-.11, .11), C[1] - R * r.uniform(.5, .8), C[2] - r.uniform(.02, .1), r.choice((.05, .1, .2, .3)), r.uniform(.004, .009)) for _ in range(16)]; [ball((C[0] + r.uniform(-.08, .08), C[1] + R * r.uniform(.75, .95), C[2] - r.uniform(0, .05)), r.uniform(.012, .03), slime(), (1.2, .4, 1.1), 18) for _ in range(12)]
    layer('Lc')  # спина: позвоночник из железа, провода, лохмотья жижи
    for i in range(9): y = 1.12 - i * .075; x, _, z = P(338 + 6 * sin(i), 0, -.17 + .02 * abs(i - 3)); box(x - .032, y - .022, z - .03, x + .032, y + .022, z + .02, ru, .01); ball((x, y, z - .032), .012, br, seg=12)
    for s in (-1, 1):
        for i in range(5): y = 1.08 - i * .085; x, _, z = P(338, 0, -.15); rope_along([(x + s * .03, y, z), (x + s * .13, y - .015, z - .03), (x + s * .2, y - .06, z + .06), (x + s * .19, y - .1, z + .16)], (.011, .007), ru)
    for i in range(14): x, _, z = P(338 + r.uniform(-90, 90), 0, -.16); rope_along([(x, 1.1 + r.uniform(-.1, .08), z), (x + r.uniform(-.06, .06), .85, z - r.uniform(.02, .08)), (x + r.uniform(-.1, .1), .55, z - r.uniform(-.02, .06)), (x + r.uniform(-.16, .16), .3 - r.uniform(0, .2), z)], (.009, .005), W[i % 4])
    for i in range(26): x, _, z = P(338 + r.uniform(-120, 120), 0, -.18); strand(x, r.uniform(.7, 1.15), z + r.uniform(-.02, .06), r.choice((.06, .12, .25, .4)), r.uniform(.004, .01))
    return b, clump('Lh'), clump('Lc'), Vector(V(C[0], C[1] - R, C[2]))
def comet(at):
    b, P, k = back('K', at, 'Kb'); r = random.Random(9); W = wires(); layer('Kc'); X, Z = at; ru = metal('#3a2a20', .95, .55, seed=8.); top = P(508, 190)[1]
    _ = ball((X, top * .5, Z - .12), .5, ru, (1.0, .92, .86), 64)
    for i in range(13): a = -1.1 + i * .183; torus((X, top * .5, Z - .12), .505, .006, ru, (cos(a), 0, sin(a)), 64, 6)
    for s in (-1, 1):  # лапы: колено выше тела
        for q, (kx, ky, kz, ex, ez) in enumerate(((.74, 1.52, -.05, 1.0, -.5), (.95, 1.3, .35, 1.25, .1))):
            A, B, C_, E_ = (X + s * .34, .86, Z - .1 + kz * .5), (X + s * kx, ky, Z + kz), (X + s * (kx + .1), .62, Z + (kz + ez) / 2), (X + s * ex, .05, Z + ez)
            for u, v, w in ((A, B, .056), (B, C_, .05), (C_, E_, .036)): rope_along([u, tuple(lerp(u[i], v[i], .5) for i in range(3)), v], (w, w * .8), ru); rope_along([tuple(c + .035 for c in u), tuple(lerp(u[i], v[i], .5) - .03 * (i == 1) for i in range(3)), tuple(c + .03 for c in v)], (.009, .008), W[q])
            ball(B, .098, ru, seg=24); ball(C_, .074, ru, seg=24); [strand(B[0] + r.uniform(-.05, .05), B[1] - .04, B[2] + r.uniform(-.04, .04), r.choice((.08, .2, .4)), r.uniform(.004, .009)) for _ in range(5)]
            for j in range(5): a = -1.2 + j * .6; rope_along([E_, (E_[0] + sin(a) * .1, .09, E_[2] - cos(a) * .1), (E_[0] + sin(a) * .2, .006, E_[2] - cos(a) * .2)], (.014, .004), ru)
    for i in range(120):
        a = r.uniform(-1.35, 1.35); x0 = X + r.gauss(0, .1); e = r.uniform(.45, 1.15); q = sin(a); c = cos(a); f = r.uniform(.6, 1.35)
        rope_along([(x0, top + r.uniform(-.05, .05), Z - .1 + r.uniform(-.05, .05)), (X + q * .42, top * r.uniform(.84, .98), Z - .12 - c * .4), (X + q * .62 * e, top * r.uniform(.4, .55), Z - .16 - c * .62), (X + q * .95 * f + r.gauss(0, .06), .03 + r.random() * .05, Z - .2 - c * .7 * f), (X + q * 1.35 * f + r.gauss(0, .1), .015, Z - .24 - c * .95 * f)], (r.uniform(.009, .02), r.uniform(.005, .01)), W[i % 4])
    for i in range(30): a = r.uniform(-1.2, 1.2); strand(X + sin(a) * .5, r.uniform(.4, .95), Z - .16 - cos(a) * .48, r.choice((.05, .1, .2, .3)), r.uniform(.004, .01))
    return b, clump('Kc'), Vector(V(X, .1, Z))
def eclipse(at):
    b, P, k = back('Z', at, 'Zb'); r = random.Random(14); layer('Zh'); C = P(238, 118, -.03); sl = slime(); hair = plain('#040405', .22, 0, .3, .2, .7)
    ball(C, .098, hair, (1, 1.28, 1.05), 40)
    for i in range(190):
        a = r.uniform(-1.6, 1.6); L = r.choice((.35, .6, .9, 1.2, 1.45)) * r.uniform(.8, 1.15); x, z = C[0] + sin(a) * .085, C[2] - cos(a) * .09; g = r.uniform(.9, 1.9)
        rope_along([(C[0] + sin(a) * .03, C[1] + .12, C[2] - cos(a) * .02), (x, C[1] + .05, z), (C[0] + sin(a) * .1 * g, C[1] - .18, C[2] - .07 - cos(a) * .06), (C[0] + sin(a) * .14 * g + r.gauss(0, .015), C[1] - .2 - L * .5, C[2] - .15 - cos(a) * .03), (C[0] + sin(a) * .16 * g + r.gauss(0, .04), C[1] - .2 - L, C[2] - .15 - r.uniform(-.02, .05))], (r.uniform(.003, .0075), .0011), hair if i % 5 else sl)
    neck = Vector(V(C[0], C[1] - .16, C[2])); layer('Zc')
    for i in range(46): px = r.uniform(120, 360); q = P(px, r.uniform(240, 700), -.14); strand(q[0], q[1], q[2], r.choice((.08, .15, .3, .5)), r.uniform(.004, .011))
    for i in range(20): q = P(r.uniform(150, 330), 700, -.1); rope_along([(q[0], .62, q[2]), (q[0] + r.uniform(-.05, .05), .3, q[2] - .04), (q[0] + r.uniform(-.1, .1), .05, q[2] - r.uniform(.03, .16)), (q[0] + r.uniform(-.2, .2), .008, q[2] - r.uniform(.1, .34))], (.016, .004), sl)
    [ball((P(238, 0)[0] + r.gauss(0, .17), 0, at[1] - .12 + r.gauss(0, .12)), r.uniform(.06, .17), sl, (1.2, .06, .8), 28) for _ in range(9)]
    return b, clump('Zh'), clump('Zc'), neck

def bend(o, name, piv, M, y0, y1):  # часть предмета выше y1 поворачивается вся, ниже y0 стоит на месте
    if not o.data.shape_keys: o.shape_key_add(name='b')
    K = o.shape_key_add(name=name); n = len(o.data.vertices); co = np.empty(n * 3, np.float32); o.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3); w = np.clip((co[:, 2] - y0) / (y1 - y0), 0, 1); w = (w * w * (3 - 2 * w))[:, None]; R = np.array(M.to_3x3()); P = np.array(piv); t = (co - P) @ R.T + P; K.data.foreach_set('co', (co + (t - co) * w).astype(np.float32).ravel()); return K
