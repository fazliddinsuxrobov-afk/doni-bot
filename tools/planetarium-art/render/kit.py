# Набор для рендера «Планетария»: материалы, геометрия, свет, камера. Координаты как в игре: x вправо, y вверх, z вглубь.
import bpy, math, random, os, sys
from mathutils import Vector, Matrix
pi, sin, cos = math.pi, math.sin, math.cos
D = bpy.data

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear(); Set.all.clear(); Set.cur = None; FONTS.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.render.threads_mode = 'FIXED'; s.render.threads = 2; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    c = s.cycles; c.device = 'GPU'; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.02; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 7; c.diffuse_bounces = 3; c.glossy_bounces = 4; c.transmission_bounces = 6; c.transparent_max_bounces = 12; c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.sample_clamp_direct = 0; c.blur_glossy = 0.5
    c.use_auto_tile = True; c.tile_size = 640  # большой кадр по кускам: видеопамяти мало
    try: c.denoising_use_gpu = False
    except Exception: pass
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.film_transparent = True; s.render.use_persistent_data = True
    w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.02, .035, .08, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.0
    return s
def world(col, k): b = bpy.context.scene.world.node_tree.nodes['Background']; b.inputs[0].default_value = (*lin(col), 1); b.inputs[1].default_value = k
def lin(h):
    if not isinstance(h, str): return tuple(h)[:3]
    h = h.lstrip('#'); f = lambda v: v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
V = lambda x, y, z: Vector((x, z, y))  # игра -> Blender

# ---------- узлы материалов выражениями ----------
class T:
    def __init__(s, name): s.m = D.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.n = s.t.nodes; s.b = s.n['Principled BSDF']; s.out = s.n['Material Output']
    def put(s, sock, v):
        if isinstance(v, S): s.t.links.new(v.s, sock)
        elif isinstance(v, str): sock.default_value = (*lin(v), 1)
        elif isinstance(v, (tuple, list)): sock.default_value = v if len(v) == len(sock.default_value) else (*v, 1)
        else:
            try: sock.default_value = v
            except TypeError: sock.default_value = (v,) * len(sock.default_value)
    def node(s, kind, out=0, props=None, **inp):
        n = s.n.new(kind)
        for k, v in (props or {}).items(): setattr(n, k, v)
        for k, v in inp.items():
            if v is None: continue
            k = k.replace('_', ' '); s.put(n.inputs[int(k[1:])] if k[0] == '#' or (k[0] == 'i' and k[1:].isdigit()) else n.inputs[k], v)
        return S(s, n.outputs[out])
    def math(s, op, a, b=0, c=0, clamp=False): return s.node('ShaderNodeMath', props={'operation': op, 'use_clamp': clamp}, i0=a, i1=b, i2=c)
    def pos(s): return s.node('ShaderNodeNewGeometry', out='Position')
    def obj(s): return s.node('ShaderNodeTexCoord', out='Object')
    def xyz(s, v): n = s.n.new('ShaderNodeSeparateXYZ'); s.put(n.inputs[0], v); return [S(s, o) for o in n.outputs]
    def vec(s, x, y, z): return s.node('ShaderNodeCombineXYZ', i0=x, i1=y, i2=z)
    def scale(s, v, k, off=(0, 0, 0)): return s.node('ShaderNodeMapping', i0=v, i1=off, i3=k if isinstance(k, tuple) else (k, k, k))
    def noise(s, v, scale=5, detail=8, rough=.6, dist=0, out=0): return s.node('ShaderNodeTexNoise', out=out, Vector=v, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
    def voro(s, v, scale=5, feature='F1', out='Distance', rnd=1): return s.node('ShaderNodeTexVoronoi', out=out, props={'feature': feature}, Vector=v, Scale=scale, Randomness=rnd)
    def step(s, v, a, b): return s.node('ShaderNodeMapRange', props={'interpolation_type': 'SMOOTHSTEP'}, i0=v, i1=a, i2=b, i3=0., i4=1.)
    def mix(s, f, a, b, mode='MIX'):
        n = s.n.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; n.clamp_result = False; s.put(n.inputs[0], f); s.put(n.inputs[6], a); s.put(n.inputs[7], b); return S(s, n.outputs[2])
    def lerp(s, f, a, b): n = s.n.new('ShaderNodeMix'); n.data_type = 'FLOAT'; s.put(n.inputs[0], f); s.put(n.inputs[2], a); s.put(n.inputs[3], b); return S(s, n.outputs[0])
    def bump(s, h, k=.4, dist=.01, nor=None): return s.node('ShaderNodeBump', Strength=k, Distance=dist, Height=h, Normal=nor)
    def edge(s, r=.01, lo=.02, hi=.25):  # стёртые рёбра
        be = s.node('ShaderNodeBevel', props={'samples': 4}, Radius=r); g = s.node('ShaderNodeNewGeometry', out='Normal'); d = s.node('ShaderNodeVectorMath', out='Value', props={'operation': 'DOT_PRODUCT'}, i0=be, i1=g); return s.step(1 - d, lo, hi)
    def ao(s, d=.3): return s.node('ShaderNodeAmbientOcclusion', out='AO', props={'samples': 4}, Distance=d)
    def set(s, col=None, rough=None, metal=None, nor=None, emit=None, power=None, coat=None, spec=None, sub=None, trans=None, alpha=None, ior=None, sheen=None):
        for k, v in {'Base Color': col, 'Roughness': rough, 'Metallic': metal, 'Normal': nor, 'Emission Color': emit, 'Emission Strength': power, 'Coat Weight': coat, 'Specular IOR Level': spec, 'Subsurface Weight': sub, 'Transmission Weight': trans, 'Alpha': alpha, 'IOR': ior, 'Sheen Weight': sheen}.items():
            if v is not None: s.put(s.b.inputs[k], v)
        return s.m
class S:
    def __init__(s, t, sock): s.t, s.s = t, sock
    def __add__(a, b): return a.t.math('ADD', a, b)
    __radd__ = __add__
    def __mul__(a, b): return a.t.math('MULTIPLY', a, b)
    __rmul__ = __mul__
    def __sub__(a, b): return a.t.math('SUBTRACT', a, b)
    def __rsub__(a, b): return a.t.math('SUBTRACT', b, a)
    def __pow__(a, b): return a.t.math('POWER', a, b)
    def clamp(a): return a.t.math('ADD', a, 0, clamp=True)
    def max(a, b): return a.t.math('MAXIMUM', a, b)
    def min(a, b): return a.t.math('MINIMUM', a, b)
MATS = {}
def memo(f):
    def g(*a, **k):
        key = (f.__name__, a, tuple(sorted(k.items())))
        if key not in MATS: MATS[key] = f(*a, **k)
        return MATS[key]
    return g
def dark(c, k): return tuple(v * k for v in lin(c))

# ---------- материалы ----------
MESS = 1.15  # насколько всё запущено
def warp(t, v, sc=2., k=.2): n = t.noise(v, sc, 4, .6, 0, 1); return t.node('ShaderNodeVectorMath', props={'operation': 'ADD'}, i0=v, i1=t.node('ShaderNodeVectorMath', props={'operation': 'MULTIPLY'}, i0=t.node('ShaderNodeVectorMath', props={'operation': 'SUBTRACT'}, i0=n, i1=(.5, .5, .5)), i1=(k * 2, k * 2, k * 2)))
def ooze(t, q, z, top, seed=0., k=1.):  # мокрые чёрные потёки: у потолка сплошные, ниже расходятся на струйки и сходят на нет; вернёт маску и толщину
    f = t.scale(q, (1, 1, .05), (seed, seed * 1.7, 0)); thin = t.noise(f, 34, 4, .62); mid = t.noise(f, 8.5, 4, .6); big = t.noise(t.scale(q, (1, 1, .12), (seed * 2, 3, 0)), .95, 3, .55); d = top - z; area = t.step(big, .43 - .05 * k, .66 - .05 * k)
    L = area * (.12 + mid * mid * mid * 9. * (.35 + thin)) + .03; tail = 1 - t.step(d, L * .15, L * 1.15); run = tail * t.step(mid * .55 + thin * .45, .4, .6); band = (1 - t.step(d + (mid - .5) * .5 + (thin - .5) * .2, .0, .2)) * area
    m = (run * .9).max(band); return m.clamp(), (run * thin + band * .5).clamp()
SLIME = '#050505'
@memo
def wall(up='#5d6b72', low='#2f4a4a', line=1.25, peel=.5, wet=.5, seed=0., stripe='#7a6a48', top=3.0):
    t = T('wall'); p = t.pos(); q = t.scale(p, 1, (seed * 7.3, seed * 3.1, seed * 1.7)); x, y, z = t.xyz(p)
    big = t.noise(q, 1.1, 6, .62); mid = t.noise(q, 5, 8, .65); fine = t.noise(q, 38, 6, .6)
    wob = z + (t.noise(q, 3, 3) - .5) * .03; m = t.step(wob, line - .004, line + .004); s1 = t.step(wob, line - .02, line - .016) * (1 - t.step(wob, line + .016, line + .02))
    col = t.mix(m, low, up); col = t.mix(s1 * .85, col, stripe); col = t.mix(t.step(mid, .3, .75) * .45, col, t.mix(.55, col, '#0c0f0e'), 'MIX'); col = t.mix(t.step(big, .4, .7) * .35, col, t.mix(.5, col, '#8a7a58'))
    # облупилось: сначала шпаклёвка, глубже кирпично-серый бетон
    f = big * .62 + mid * .38; hi = .66 - peel * .17; k1 = t.step(f, hi, hi + .012); k2 = t.step(f, hi + .055, hi + .075)
    plaster = t.mix(t.step(fine, .3, .7), '#8d8675', '#5f594c'); deep = t.mix(t.step(mid, .3, .7), '#4a3a30', '#2c2723'); br = t.n.new('ShaderNodeTexBrick'); t.put(br.inputs['Vector'], warp(t, t.vec(x + y, z, 0), 7, .012)); br.offset = .5; [t.put(br.inputs[kk], v) for kk, v in {'Scale': 1., 'Mortar Size': .008, 'Mortar Smooth': .35, 'Brick Width': .25, 'Row Height': .078, 'Color1': '#5a2c1c', 'Color2': '#3a1d14', 'Mortar': '#6a6353'}.items()]; bc, mortar = S(t, br.outputs[0]), S(t, br.outputs[1]); deep = t.mix(t.step(fine, .35, .75) * .6, bc, t.mix(.6, bc, '#120c08')); col = t.mix(k1, col, plaster); col = t.mix(k2, col, deep)
    # потёки сверху вниз и грязь у пола и потолка
    st = t.noise(t.scale(q, (7, 7, .55)), 1.6, 6, .6); drip = t.step(st, .5, .78) * t.step(t.noise(q, .8, 2), .4, .62); col = t.mix(drip * wet, col, t.mix(.72, col, '#1a120a'))
    low_d = (1 - t.step(z + mid * .35, .05, .62)); hi_d = t.step(z + mid * .5, top - .35, top + .2); col = t.mix((low_d * .85).max(hi_d * .7), col, '#090a09'); cq = warp(t, warp(t, q, 1.6, .28), 9, .035); crack = (1 - t.step(t.voro(cq, .8, 'DISTANCE_TO_EDGE'), .0, .006 + mid * .012)) * t.step(big, .42, .56); crack = crack.max((1 - t.step(t.voro(cq, 3.1, 'DISTANCE_TO_EDGE'), .0, .012)) * t.step(t.noise(q, .8, 3), .54, .66) * .8); col = t.mix(crack * .8, col, '#070706')
    lip = k1 * (1 - t.step(f, hi + .012, hi + .03)); h = (1 - k1) * .7 + (1 - k2) * .6 + fine * .2 + mid * .25 - crack * .8 - mortar * k2 * .35 - lip * .25; col = t.mix(lip * .7, col, '#17130e'); pit = t.step(t.noise(q, 90, 3, .6), .66, .72); col = t.mix(pit * .45 * (1 - k1), col, '#a59c86'); h = h - pit * .3; ro = t.lerp(m, .34, .56) + mid * .2; ro = t.lerp(k1, ro, .92); ro = t.lerp(drip * wet, ro, .3)
    # плесень пятнами, рыжие разводы, поверх — чёрная жижа
    mo = t.step(t.noise(q, 2.1, 7, .72, .4), .52, .68) * t.step(t.noise(t.scale(q, 1, (3, 7, 1)), .7, 3), .42, .6); sp = t.step(t.noise(q, 26, 5, .7), .42, .62); col = t.mix(mo * (.45 + sp * .5) * MESS, col, t.mix(sp, '#1d2418', '#070a07')); ru = t.step(t.noise(t.scale(q, (5, 5, .4), (2, 5, 0)), 1.5, 5, .6), .56, .8); col = t.mix(ru * .55 * MESS, col, '#2c1407'); ro = t.lerp(mo, ro, .9)
    dust = t.step(t.noise(t.scale(q, (22, 22, .9)), 1.2, 5, .7), .5, .8) * t.step(z, top - 2.4, top) if top < 50 else 0.; col = t.mix(dust * .5, col, '#0c0a08')
    if top < 50: a, b = ooze(t, q, z, top, seed, MESS)
    else: a = t.step(t.noise(q, .8, 4, .55, .6), .56, .6); b = t.step(t.noise(q, .8, 4, .55, .6), .54, .75)
    col = t.mix(a * .96, col, t.mix(t.step(mid, .4, .8) * .6, SLIME, '#120d09')); ro = t.lerp(a, ro, .13 + fine * .18)
    return t.set(col=col, rough=ro.clamp(), nor=t.bump(t.lerp(a, h, h * .35 + .9 + b * 1.1), .7, .013), spec=.5)
@memo
def ceiling(col='#4c5358', seed=3.): return wall(col, col, -9, .62, .8, seed, col, 99.)
@memo
def floor(kind='tile', a='#4b4a42', b='#2c2f2e', size=.33, wet=.35, seed=0.):
    t = T('floor'); p = t.scale(t.pos(), 1, (seed * 3.7, seed * 5.1, 0)); big = t.noise(p, .9, 5, .6); mid = t.noise(p, 6, 8, .65); fine = t.noise(p, 45, 5)
    if kind == 'wood':
        br = t.n.new('ShaderNodeTexBrick'); t.put(br.inputs['Vector'], t.scale(p, 1)); br.offset = .37; [t.put(br.inputs[k], v) for k, v in {'Scale': 1., 'Mortar Size': .004, 'Mortar Smooth': .1, 'Brick Width': 1.1, 'Row Height': .11, 'Color1': a, 'Color2': b, 'Mortar': '#050403'}.items()]; base, gap = S(t, br.outputs[0]), S(t, br.outputs[1]); gr = t.noise(t.scale(p, (1.6, 26, 1)), 3, 8, .7, .6); base = t.mix(t.step(gr, .35, .75) * .6, base, t.mix(.65, base, '#0a0603'))
    elif kind == 'concrete': base = t.mix(t.step(big, .3, .7), a, b); gap = 1 - t.step(t.voro(p, .7, 'DISTANCE_TO_EDGE'), 0., .01)
    else:
        br = t.n.new('ShaderNodeTexBrick'); t.put(br.inputs['Vector'], t.scale(p, 1 / size)); br.offset = 0; [t.put(br.inputs[k], v) for k, v in {'Scale': 1., 'Mortar Size': .012, 'Mortar Smooth': .2, 'Brick Width': 1., 'Row Height': 1., 'Color1': a, 'Color2': b, 'Mortar': '#0a0a09'}.items()]; base, gap = S(t, br.outputs[0]), S(t, br.outputs[1])
        ch = t.node('ShaderNodeTexChecker', Vector=t.scale(p, 1 / size), Scale=1., Color1=a, Color2=b); base = t.mix(.6, base, ch) if kind == 'check' else base
    base = t.mix(t.step(mid, .4, .75) * .75, base, t.mix(.75, base, '#0a0906')); base = t.mix(t.step(fine, .62, .7) * .5, base, '#8b826c'); dust = t.step(big, .45, .7); base = t.mix(dust * .3, base, '#5a5342')
    cq = warp(t, warp(t, p, 1.4, .3), 8, .03); ck = (1 - t.step(t.voro(cq, 1.1, 'DISTANCE_TO_EDGE'), 0., .006 + mid * .01)) * t.step(big, .36, .5); chip = t.step(mid * .6 + fine * .25 + gap * .25, .56, .6) * (kind != 'wood'); base = t.mix(chip * .85, base, t.mix(t.step(fine, .3, .7), '#57503f', '#23201a')); base = t.mix(ck * .9, base, '#040403'); grit = t.step(t.noise(p, 120, 3, .7), .62, .7) * t.step(t.noise(p, 2.3, 4), .4, .6); base = t.mix(grit * .6, base, '#8f8670')
    pud = t.step(t.noise(p, .7, 3, .5), .62 - wet * .2, .68 - wet * .2); base = t.mix(pud * .6, base, t.mix(.7, base, '#020303')); ro = t.lerp(pud, (.38 + mid * .4), .045)
    mo = t.step(t.noise(p, 1.7, 7, .7), .5, .7); base = t.mix(mo * .6 * MESS, base, '#0b0d08'); goo = t.noise(t.scale(p, 1, (5.3, 2.9, 0)), .62, 4, .5, .5); a = t.step(goo, .585 - .03 * MESS, .6 - .03 * MESS); base = t.mix(a, base, SLIME); ro = t.lerp(a, ro, .035 + fine * .05)
    return t.set(col=base, rough=ro.clamp(), nor=t.bump(t.lerp(a, (1 - gap) * .8 + (mid * .3 + fine * .22 + grit * .5 - chip * .7 - ck * .9) * (1 - pud), 1.5 + t.step(goo, .57, .72) * 1.2), .45, .007), spec=.5)
@memo
def metal(col='#39434c', rust=.5, rough=.42, bare='#8b8b86', seed=0., gloss=0.):  # крашеная сталь: сколы до металла и ржавчина
    rust = min(1.05, rust + .22 * MESS)
    t = T('metal'); q = t.scale(t.obj(), 1, (seed * 2.3, seed * 4.1, seed)); g = t.scale(t.pos(), 1, (seed, seed * 2, 0)); mid = t.noise(g, 9, 9, .68); big = t.noise(g, 2.3, 5, .6); fine = t.noise(g, 60, 6, .6); e = t.edge(.008)
    r = t.step(big * .4 + mid * .45 + fine * .15 + e * .2, .70 - rust * .2, .78 - rust * .16); chip = t.step(mid * .7 + e * .5, .72 - rust * .1, .76 - rust * .1)
    ru = t.mix(t.step(fine * .6 + mid * .4, .3, .72), '#1c0d08', '#5c2e14'); ru = t.mix(t.step(t.noise(g, 24, 4), .55, .75), ru, '#80451c'); base = t.mix(t.step(mid, .35, .75) * .5, col, dark(col, .35) if True else col)
    st = t.step(t.noise(t.scale(g, (16, 16, 1.1)), 1.4, 5), .55, .8); base = t.mix(st * .55 * rust, base, '#3a1a0b'); c = t.mix(chip, base, bare); c = t.mix(r, c, ru)
    a = t.step(t.noise(t.scale(g, (9, 9, .7), (seed, 3, 0)), 1.5, 4, .55), .64, .67) * t.step(t.noise(g, 1.3, 2), .46, .6) * MESS; c = t.mix(a, c, SLIME)
    return t.set(col=c, metal=t.lerp(a, t.lerp(r, chip * .95 + gloss, 0.), 0.).clamp(), rough=t.lerp(a, t.lerp(r, t.lerp(chip, rough + mid * .2, .32), .9), .09).clamp(), nor=t.bump(t.lerp(a, mid * .35 * r + fine * .3 * r - chip * .3 + fine * .05, 1.4), .5, .004), spec=.5)
@memo
def brass(age=.5, col='#a9812f', rough=.27, met=1.):
    t = T('brass'); g = t.pos(); mid = t.noise(g, 14, 8, .65); fine = t.noise(g, 90, 5); e = t.edge(.006); d = t.step(mid - e * .25, .62 - age * .3, .8 - age * .22); c = t.mix(d, t.mix(e * .7, col, '#e6c06a'), '#2e2412'); c = t.mix(t.step(fine, .66, .72) * d, c, '#2f5a48')
    return t.set(col=c, metal=t.lerp(d, met, met * .55), rough=t.lerp(d, rough + fine * .12, .7).clamp(), nor=t.bump(mid * .3 + fine * .2, .25, .002))
@memo
def wood(a='#5a3318', b='#25140a', axis=0, varnish=.6, wear=.5, seed=0.):
    t = T('wood'); p = t.scale(t.pos(), 1, (seed * 3, seed * 1.3, seed * 2)); k = [(1.1, 17, 17), (17, 17, 1.1), (17, 1.1, 17)][axis]; gr = t.noise(t.scale(p, k), 1.6, 9, .7, .3); ln = t.noise(t.scale(p, tuple(v * 4 for v in k)), 2.2, 4, .6); big = t.noise(p, 2, 5); fine = t.noise(p, 70, 4); e = t.edge(.01)
    c = t.mix(t.step(gr, .32, .7), a, b); c = t.mix(t.step(ln, .55, .72) * .6, c, '#0d0603'); c = t.mix(t.step(big, .5, .75) * .5, c, t.mix(.6, c, '#0a0705')); w = t.step(e * .8 + fine * .35 + big * .2, .62 - wear * .15, .82 - wear * .1); c = t.mix(w * .75, c, '#9a7548'); sc = t.step(t.noise(warp(t, t.scale(p, (5, 5, 26), (2, 4, 1)), 1, .5), 2.2, 3, .5), .69, .72); wet = t.step(t.noise(p, 1.1, 5, .6), .5, .68); c = t.mix(wet * .65, c, '#070504'); mold = t.step(t.noise(p, 5, 6, .7), .58, .7); c = t.mix(mold * .4, c, '#20241a'); c = t.mix(sc * .35, c, '#8a6a44')
    return t.set(col=c, rough=t.lerp(w, .24 + gr * .25 + big * .15, .75).clamp(), nor=t.bump(gr * .4 + ln * .3 - w * .3, .25, .003), coat=varnish * .5, spec=.5)
@memo
def plain(col='#101215', rough=.4, metal=0., bump=.15, dirt=.5, coat=0., scale=30.):  # бакелит, резина, пластик
    t = T('plain'); g = t.pos(); mid = t.noise(g, 12, 7, .65); fine = t.noise(g, scale * 2, 5); d = t.step(mid, .42, .75) * dirt; c = t.mix(d * .8, col, t.mix(.6, col, '#6a5c44')); e = t.edge(.005); c = t.mix(e * .35, c, '#8d8778')
    return t.set(col=c, rough=t.lerp(d, rough, min(1, rough + .35)), metal=metal, nor=t.bump(mid * .4 + fine * .3, bump, .002), coat=coat)
@memo
def cloth(col='#4a1c20', seed=0., dust=.5):
    t = T('cloth'); g = t.scale(t.pos(), 1, (seed, seed, seed)); mid = t.noise(g, 8, 7, .65); fine = t.noise(g, 130, 3); d = t.step(mid, .45, .75) * dust; c = t.mix(t.step(mid, .3, .7) * .6, col, dark(col, .3)); c = t.mix(d * .55, c, '#6b6252'); return t.set(col=c, rough=.92, nor=t.bump(mid * .5 + fine * .5, .5, .006), sheen=.25, spec=.2)
@memo
def paper(col='#b9ab86'): t = T('paper'); g = t.pos(); m = t.noise(g, 9, 8, .65); return t.set(col=t.mix(t.step(m, .4, .75), col, t.mix(.6, col, '#5a4424')), rough=.85, nor=t.bump(m, .15, .003))
@memo
def picture(path, rough=.8, dirt=.55, emit=0.):  # готовая картинка на плоскости (UV)
    t = T('pic'); n = t.n.new('ShaderNodeTexImage'); n.image = D.images.load(path); n.extension = 'CLIP'; g = t.pos(); m = t.noise(g, 7, 8, .65); c = t.mix(t.step(m, .4, .78) * dirt, S(t, n.outputs[0]), t.mix(.7, S(t, n.outputs[0]), '#2a1f10')); return t.set(col=c, rough=rough, nor=t.bump(m, .2, .003), alpha=S(t, n.outputs[1]), emit=c if emit else None, power=emit or None)
@memo
def glow(col, k): t = T('glow'); return t.set(col='#000000', emit=(*lin(col), 1), power=k, rough=.4)
@memo
def glass(col='#9fb6b8', dirt=.4, rough=.05):  # грязное стекло: в основном прозрачное
    t = T('glass'); g = t.pos(); m = t.noise(g, 3.5, 8, .7); sm = t.step(t.noise(t.scale(g, (3, 3, 9)), 2.5, 6), .45, .8); d = (t.step(m, .42, .8) * dirt + sm * dirt * .4).clamp(); tr = t.node('ShaderNodeBsdfTransparent', Color=(*[.75 + .25 * v for v in lin(col)], 1)); gl = t.node('ShaderNodeBsdfGlossy', Roughness=rough, Color=(1, 1, 1, 1)); di = t.node('ShaderNodeBsdfDiffuse', Color='#4b4f4a'); fr = t.node('ShaderNodeFresnel', IOR=1.45); a = t.node('ShaderNodeMixShader', i0=fr, i1=tr, i2=gl); b = t.node('ShaderNodeMixShader', i0=d * .5, i1=a, i2=di); t.t.links.new(b.s, t.out.inputs[0]); return t.m
@memo
def realglass(rough=.02, col='#ffffff'): t = T('rg'); return t.set(col=col, rough=rough, trans=1., ior=1.5)
@memo
def mirrorm(): t = T('mir'); g = t.pos(); m = t.noise(g, 6, 8, .7); d = t.step(m, .5, .78); return t.set(col=t.mix(d, '#aab4b4', '#1c1a15'), metal=1., rough=t.lerp(d, .04, .6), nor=t.bump(m, .02, .002))

@memo
def slime(): t = T('slime'); g = t.pos(); m = t.noise(g, 11, 6, .6); return t.set(col=t.mix(t.step(m, .5, .8) * .5, SLIME, '#0d0a08'), rough=.06 + m * .1, nor=t.bump(m, .3, .006), spec=.6, coat=.6)

@memo
def rag(col, stripe=None, half=.5, seed=0., wear=.5, round=None):  # ковёр и дорожка: ворс, вытертые места, пятна; stripe — кайма
    t = T('rag'); p = t.pos(); g = t.scale(p, 1, (seed * 3, seed, 0)); x, y, z = t.xyz(p); mid = t.noise(g, 7, 8, .7); big = t.noise(g, 1.3, 5, .6); wv = t.noise(t.scale(g, (1, 3, 1)), 170, 2, .5); knot = t.voro(g, 210)
    c = t.mix(t.step(mid, .3, .75) * .7, col, dark(col, .28)); w = t.step(big * .6 + mid * .4, .56 - wear * .08, .68 - wear * .06)
    if stripe:
        if round: X, Y = x - round[0], y - round[1]; r = t.math('SQRT', X * X + Y * Y * 1.5625); r = r + (mid - .5) * .02; m = (t.step(r, .9, .912) * (1 - t.step(r, .985, .997))).max(t.step(r, .5, .508) * (1 - t.step(r, .54, .55)))
        else: r = t.math('ABSOLUTE', x) + (mid - .5) * .012; m = t.step(r, half - .1, half - .092) * (1 - t.step(r, half - .055, half - .047))
        c = t.mix(m * .8, c, t.mix(t.step(mid, .4, .7) * .7, stripe, '#1c160c'))
    c = t.mix(w * .75, c, '#3a3226'); st = t.step(t.noise(g, 1.9, 6, .65, .5), .53, .6); c = t.mix(st * .9, c, '#060504'); c = t.mix(t.step(wv, .35, .7) * .35, c, '#080605'); a = 1 - t.step(t.noise(g, 3.3, 7, .7), .7, .715) * w
    return t.set(col=c, rough=t.lerp(st, .95, .35), nor=t.bump(knot * -.5 + wv * .5 + mid * .8 - w * .4, .9, .006), sheen=.12, spec=.2, alpha=a)
@memo
def leather(col='#4a2620', seed=0.):  # кожа: складки, трещины, протёртые места
    t = T('leather'); g = t.scale(t.pos(), 1, (seed, seed, 0)); mid = t.noise(g, 9, 8, .7); big = t.noise(g, 2.2, 5); w = warp(t, g, 5, .06); fold = t.noise(t.scale(w, (3, 3, 9)), 2.2, 4, .55); cr = 1 - t.step(t.voro(warp(t, g, 18, .02), 34, 'DISTANCE_TO_EDGE'), .0, .06); e = t.edge(.03, .01, .16)
    we = t.step(mid * .5 + big * .3 + e * .35, .56, .7); c = t.mix(t.step(big, .35, .7) * .6, col, dark(col, .3)); c = t.mix(cr * (.25 + we * .6), c, '#0d0705'); c = t.mix(we * .7, c, '#6b5a45'); tear = t.step(t.noise(g, 3.1, 7, .72), .66, .675); c = t.mix(tear, c, t.mix(t.step(mid, .4, .7), '#7c6d4e', '#2a2114')); go = t.step(t.noise(t.scale(g, (6, 6, .9)), 1.4, 5), .6, .66); c = t.mix(go * .9, c, SLIME)
    return t.set(col=c, rough=t.lerp(go, t.lerp(tear.max(we), .3 + mid * .15, .85), .12), nor=t.bump(fold * 1.4 - cr * .35 + mid * .2 - tear * .9, .8, .014), spec=.45, coat=.05)

# ---------- геометрия ----------
class Set:  # куда складываем предметы: слой
    cur = None; all = {}
def layer(name): Set.cur = name; Set.all.setdefault(name, []); return name
def reg(o, m=None):
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    if m is not None: o.data.materials.append(m)
    if Set.cur is not None: Set.all[Set.cur].append(o)
    return o
def mesh(verts, faces, m, bevel=0, smooth=False, seg=2, uv=None):
    me = D.meshes.new('m'); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    if uv: l = me.uv_layers.new(); [setattr(l.data[i], 'uv', uv[i]) for i in range(len(l.data))]
    o = D.objects.new('o', me)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    return reg(o, m)
def box(x0, y0, z0, x1, y1, z1, m, bevel=.006, rot=None):  # rot: (угол вокруг y, центр x, z)
    c = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    if rot: a, cx, cz = rot; c = [(cx + (x - cx) * cos(a) + (z - cz) * sin(a), y, cz - (x - cx) * sin(a) + (z - cz) * cos(a)) for x, y, z in c]
    o = mesh([V(*p) for p in c], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, min(bevel, abs(x1 - x0) * .45, abs(y1 - y0) * .45, abs(z1 - z0) * .45)); bm = o.data; bm.validate(); import bmesh; b = bmesh.new(); b.from_mesh(bm); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(bm); b.free(); return o
def quad(pts, m, uv=((0, 0), (1, 0), (1, 1), (0, 1)), n=1): return mesh([V(*p) for p in pts], [(0, 1, 2, 3)], m, uv=uv)
def lathe(pts, m, at=(0, 0, 0), axis=(0, 1, 0), seg=64, smooth=True, bevel=0):  # pts: (радиус, высота)
    vs, fs = [], []; n = len(pts)
    for r, h in pts:
        for j in range(seg): a = 2 * pi * j / seg; vs.append(Vector((r * cos(a), r * sin(a), h)))
    for i in range(n - 1):
        for j in range(seg): k = (j + 1) % seg; fs.append((i * seg + j, i * seg + k, (i + 1) * seg + k, (i + 1) * seg + j))
    q = Vector((0, 0, 1)).rotation_difference(V(*axis).normalized()); at = V(*at); o = mesh([at + q @ v for v in vs], fs, m, bevel, smooth)
    if smooth:
        try: o.data.set_sharp_from_angle(angle=.7)
        except Exception: pass
    return o
def cyl(a, b, r, m, r2=None, seg=32, bevel=0, cap=True):
    a, b = Vector((a[0], a[2], a[1])), Vector((b[0], b[2], b[1])); d = b - a; L = d.length; r2 = r if r2 is None else r2; e = min(bevel, r * .4); p = [(0, 0)] if cap else []; p += ([(r - e, 0), (r, e)] if e else [(r, 0)]) + ([(r2, L - e), (r2 - e, L)] if e else [(r2, L)]) + ([(0, L)] if cap else []); return lathe(p, m, tuple(a), tuple(d), seg)
def ball(c, r, m, s=(1, 1, 1), seg=48): return lathe([(r * sin(pi * i / 24) , -r * cos(pi * i / 24)) for i in range(25)], m, c, seg=seg) if s == (1, 1, 1) else _sc(lathe([(r * sin(pi * i / 24), -r * cos(pi * i / 24)) for i in range(25)], m, (0, 0, 0), seg=seg), c, s)
def _sc(o, c, s): o.scale = (s[0], s[2], s[1]); o.location = V(*c); return o
def tube(pts, r, m, res=3, smooth=True):  # трубка или кабель через точки
    cu = D.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = res; cu.resolution_u = 10; sp = cu.splines.new('BEZIER' if smooth else 'POLY'); P = sp.bezier_points if smooth else sp.points; P.add(len(pts) - 1)
    for q, p in zip(P, pts):
        if smooth: q.co = V(*p); q.handle_left_type = q.handle_right_type = 'AUTO'
        else: q.co = (*V(*p), 1)
    o = D.objects.new('t', cu); o.data.materials.append(m); bpy.context.scene.collection.objects.link(o)
    if Set.cur is not None: Set.all[Set.cur].append(o)
    return o
def torus(c, R, r, m, axis=(0, 0, 1), seg=64, k=12): return lathe([(R + r * cos(2 * pi * i / k), r * sin(2 * pi * i / k)) for i in range(k + 1)], m, c, axis, seg)
FONTS = {}
def text(s, at, size, m, depth=.004, font=None, face=(0, 0, -1), align='CENTER', bevel=0.):  # смотрит по умолчанию на камеру
    cu = D.curves.new('x', 'FONT'); cu.body = s; cu.size = size; cu.extrude = depth; cu.bevel_depth = bevel; cu.align_x = align; cu.align_y = 'CENTER'
    if font: cu.font = FONTS.setdefault(font, None) or FONTS.__setitem__(font, D.fonts.load(font)) or FONTS[font]
    o = D.objects.new('x', cu); o.data.materials.append(m); bpy.context.scene.collection.objects.link(o); o.location = V(*at); f = V(*face).normalized(); up = Vector((0, 0, 1)); r = up.cross(f).normalized(); u = f.cross(r); o.rotation_euler = Matrix((r, u, f)).transposed().to_euler()
    if Set.cur is not None: Set.all[Set.cur].append(o)
    return o
def screws(pts, r, m, face=(0, 0, -1)): return [lathe([(0, r * .5), (r * .6, r * .45), (r, 0)], m, p, face, 16) for p in pts]

# ---------- запустение ----------
def strand(x, y, z, L, r):  # тяж жижи: сверху толще, внизу капля
    n = 14; P = [(r * (1.5 * (1 - i / n) ** 3 + .32 + .1 * sin(i * 1.9)), i * L / n) for i in range(n)]; P[0] = (r * 3.2, 0); P += [(r * .75, L), (r * 1.15, L + r * 1.6), (r * .8, L + r * 3), (0, L + r * 3.7)]; return lathe(P, slime(), (x, y, z), (0, -1, 0), 14)
def blob(c, R, n, seed, flat=(1, .3, 1)):  # натёкший ком из слипшихся капель
    r = random.Random(seed); return [ball((c[0] + r.gauss(0, R) * flat[0], c[1] + r.gauss(0, R * .3) * flat[1], c[2] + r.gauss(0, R) * flat[2]), R * r.uniform(.3, .8), slime(), tuple(f if f != 1 else 1.02 for f in flat), 20) for _ in range(n)]
def ruin(x0, x1, z0, z1, h, seed, spots=7, wires=5, slabs=4, keep=()):  # тяжи с потолка у стен, оборванные провода, куски потолка на полу
    r = random.Random(seed * 31 + 5); bk = plain('#08090a', .5, 0, .2, .6); side = lambda: r.choice([(x0 + abs(r.gauss(0, .28)) + .05, r.uniform(z0 + .6, z1)), (x1 - abs(r.gauss(0, .28)) - .05, r.uniform(z0 + .6, z1)), (r.uniform(x0, x1), z1 - abs(r.gauss(0, .3)) - .05)])
    for _ in range(spots):
        x, z = side(); blob((x, h - .01, z), r.uniform(.09, .2), 9, r.random(), (1, .22, 1))
        for _ in range(r.randint(4, 9)): strand(x + r.gauss(0, .14), h - .015, z + r.gauss(0, .14), r.choice((.08, .15, .25, .4, .7)) * r.uniform(.6, 1.3), r.uniform(.005, .015))
    for _ in range(wires):
        x, z = side(); L = r.uniform(.3, 1.1); a, b = r.uniform(-.3, .3), r.uniform(-.2, .2)
        if r.random() < .5: tube([(x, h, z), (x + a * .3, h - L * .6, z + b * .3), (x + a, h - L, z + b)], r.uniform(.006, .013), bk, 2); [tube([(x + a, h - L, z + b), (x + a + r.uniform(-.04, .04), h - L - .07, z + b + r.uniform(-.03, .03))], .002, brass(.3), 1) for _ in range(4)]
        else: x2 = max(x0 + .1, min(x1 - .1, x + r.uniform(-1.4, 1.4))); tube([(x, h - .01, z), ((x + x2) / 2, h - L * .6, z + b), (x2, h - .01, z + b)], r.uniform(.007, .014), bk, 2)
    pl = wall('#6b6f68', '#6b6f68', -9., .55, .6, seed + .7, '#6b6f68', 99.)
    for _ in range(slabs):
        x, z = side()
        if any(abs(x - kx) < .5 and abs(z - kz) < .6 for kx, kz in keep): continue
        k = r.uniform(.16, .42); o = box(-k, -.012, -k * r.uniform(.5, .9), k, .012, k * r.uniform(.5, .9), pl, .004); o.location = V(x, .05 + k * .16, z); o.rotation_euler = (r.uniform(-.35, .35), r.uniform(-.35, .35), r.uniform(0, 3.1))
        for _ in range(7): a = r.uniform(.015, .06); q = box(-a, -a * .4, -a * .7, a, a * .4, a * .7, pl, .004); q.location = V(x + r.gauss(0, .3), a * .4, z + r.gauss(0, .3)); q.rotation_euler = (r.uniform(-.4, .4), r.uniform(-.4, .4), r.uniform(0, 3.1))

# ---------- свет и камера ----------
def light(kind, at, col, w, size=.1, to=None, spot=None, blend=.5, vis=False, gloss=True):
    l = D.lights.new('l', kind); l.color = lin(col); l.energy = w
    if kind == 'AREA': l.size = size
    else: l.shadow_soft_size = size
    if kind == 'SPOT': l.spot_size = spot; l.spot_blend = blend
    o = D.objects.new('l', l); bpy.context.scene.collection.objects.link(o); o.location = V(*at); o.visible_camera = vis; o.visible_glossy = gloss
    if to: o.rotation_euler = (V(*to) - V(*at)).to_track_quat('-Z', 'Y').to_euler()
    return o
def cam_box(W, H, w=6, h=3.3, d=7, eye=2, back=.5, cx=.5, hy=.42, ox=0, scale=1.5):  # та же камера, что Box в игре
    s = bpy.context.scene; F = back * W * d / w; c = D.cameras.new('c'); c.sensor_width = 36; c.lens = 36 * F / W; c.shift_x = (W / 2 - W * cx) / W; c.shift_y = (H * hy - H / 2) / W; c.clip_start = .05; o = D.objects.new('c', c); s.collection.objects.link(o); o.location = V(-ox, eye, 0); o.rotation_euler = (pi / 2, 0, 0); s.camera = o; s.render.resolution_x = int(W * scale); s.render.resolution_y = int(H * scale); return o
def cam_cyl(units_w, units_h, deg, eye, hy, px):  # панорама-цилиндр: поворот головы
    s = bpy.context.scene; c = D.cameras.new('c'); c.type = 'PANO'; c.panorama_type = 'CENTRAL_CYLINDRICAL'; a = math.radians(deg) / 2; f = units_w / (2 * a); c.central_cylindrical_range_u_min = -a; c.central_cylindrical_range_u_max = a; c.central_cylindrical_range_v_max = hy * units_h / f; c.central_cylindrical_range_v_min = -(1 - hy) * units_h / f; c.central_cylindrical_radius = 1.; c.clip_start = .02; o = D.objects.new('c', c); s.collection.objects.link(o); o.location = V(0, eye, 0); o.rotation_euler = (pi / 2, 0, 0); s.camera = o; s.render.resolution_x = px; s.render.resolution_y = round(px * units_h / units_w); return o
def render(path, spp=64, only=None, region=None, exposure=0., transparent=True):  # only: какие слои видит камера; свет и тени от всех
    s = bpy.context.scene
    for n, L in Set.all.items():
        for o in L: o.visible_camera = only is None or n in only
    s.render.film_transparent = transparent; s.cycles.samples = spp; s.view_settings.exposure = exposure; s.render.use_border = s.render.use_crop_to_border = bool(region)
    if region: s.render.border_min_x, s.render.border_min_y, s.render.border_max_x, s.render.border_max_y = region
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.filepath = path; import time; t = time.time(); bpy.ops.render.render(write_still=True); print(f'{os.path.basename(path)}: {time.time() - t:.0f} с', flush=True)
