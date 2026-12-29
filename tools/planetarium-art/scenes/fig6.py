# позы персонажей для неподвижных картинок
import bpy, math, time; from mathutils import Vector, Matrix; from rig import Rig, fan; from cast import G, put, hair, skirt, cables, grab3; import props
sin, cos, pi = math.sin, math.cos, math.pi; R = {}; NAME = {'L': 'Lunokhod', 'K': 'Comet', 'Z': 'Eclipse'}
def get(i):
    if i not in R: R[i] = Rig(props.bring(NAME[i])[0])
    g = R[i]; g.reset(); g.keys = {n: [] for n in g.bones}; g.obj = []; g.props = {}; return g
def lun(g, x, y, z, yaw, k, waist, chest, eye, tilt, wl, wr, dl, dr, claw=.5, tw=0):
    put(g, x, y, z, yaw, k); g.turn('waist', (0, 0, 1), tw); g.turn('waist', (1, 0, 0), waist); g.turn('chest', (1, 0, 0), chest); g.turn('neck', (1, 0, 0), -.4 * (waist + chest)); g.face('helmet', (0, -1, 0), g.inv(eye), tilt)
    for q, w, d, e in (('L', wl, dl, 1), ('R', wr, dr, -1)): g.ik('upper_arm.' + q, 'forearm.' + q, g.inv(w), Vector((e * .8, .3, -.6))); d = Vector(d).normalized(); g.aim('hand.' + q, d); fan(g, q, d, claw, 1.1 - .4 * claw)
def pose(what, n):
    kind, i = (what[:-1], what[-1]) if what != 'menu' else ('menu', 'L'); g = get(i); hot = 1.
    if kind == 'dead':  # лежим на полу, он нагнулся над нами. 0 — стоит, 1 — ближе и ярче, 2 — погас
        d = .1 if n == 1 else 0; EY = G(.02, .1, 0); hot = (1., 1.5, 0.)[n]; t = (0, 1, .35)[n]
        if i == 'L': lun(g, 0, 0, 1.24 - d, .05, 1.05, 44 + 8 * t, 42 + 6 * t, EY, 6 + 26 * t, G(.62, .2 + .1 * t, .62), G(-.5, .22, .52 - .12 * t), (-.2, -.9, -.3), (.2, -.95, -.1), .45 + .2 * t)
        elif i == 'K':
            put(g, 0, .34 - .06 * d, 1.02 - d, 0, .95); g.turn('body', (0, 1, 0), 5 - 14 * t); g.turn('body', (1, 0, 0), 22 + 6 * t); g.local('jaw_upper', -5 - 5 * t); g.local('jaw_lower', 14 + 18 * t); g.local('brush', 40 * n, (0, 1, 0)); cables(g, 1.7 + t, 8)
            for q, e in (('L', 1), ('R', -1)): grab3(g, q, e, g.inv(G(e * .52, .05, .42 + .12 * e)), .3); [g.local(f'claw_{j}_1.{q}', 12) for j in range(1, 6) if f'claw_{j}_1.{q}' in g.par]
        else:
            put(g, 0, -.42, 1.26 - d, .04, 1.); [g.turn(b, (1, 0, 0), a) for b, a in (('spine_1', 10), ('spine_2', 12), ('spine_3', 13), ('spine_4', 13), ('spine_5', 12), ('neck', 8))]; g.face('head', (0, -1, 0), g.inv(EY), 5 + 24 * t); hair(g, 1 + t, 9); skirt(g, 1, 3)
            for q, e in (('L', 1), ('R', -1)): g.ik('upper_arm.' + q, 'forearm.' + q, g.inv(G(e * (.46 - .06 * t), .32 - .1 * t, .56 - .08 * t)), Vector((e, .3, .2))); dd = Vector((-e * .2, -.85, -.35)); g.aim('hand.' + q, dd); fan(g, q, dd, .4, 1.1)
    elif kind == 'lens':  # лезет лицом в объектив коридорной камеры
        EY = G(0, 1.92, 0)
        if i == 'L': z, x, ti = ((.62, .05, 6), (.46, -.02, -14), (.45, .13, 24))[n]; lun(g, x, (.44, .53, .545)[n], z + .28, .05, 1.1, (14, 20, 22)[n], (8, 12, 14)[n], EY, ti, G(.42 - .06 * n, 1.72, .42 - .06 * n), G(-.46, 1.45, .55), (-.1, -.55, .8), (.1, -.6, .7), .35)
        else:
            z, x, ti = ((.98, .05, 5), (.76, -.03, -8), (.6, 0, -12))[n]; put(g, x, .98, z, 0, .95); g.turn('body', (0, 1, 0), ti); g.turn('body', (1, 0, 0), -6 - 3 * n); g.local('jaw_upper', -4 * n); g.local('jaw_lower', 8 + 12 * n); g.local('brush', 50 * n, (0, 1, 0)); cables(g, 1 + n, 7)
            for q, e in (('L', 1), ('R', -1)): grab3(g, q, e, g.inv(G(e * .62, 1.5 + .2 * e, .3)), .3)
        hot = (.9, 1.1, 1.3)[n]
    elif kind == 'behind':  # за креслом, руки на спинке
        EY = G(0, 1.4, 1.35)
        if i == 'L': hot = float(__import__('os').environ.get('HOT', .8)); lun(g, .2, 0, -1.02, pi, 1.16, 13, 8, EY, 17, G(-.24, 1.3, -.32), G(.62, 1.62, -.5), (0, -.6, -.75), (.05, -.45, .9), .55)
        else:
            put(g, .06, .72, -1.18, pi, 1.); g.turn('body', (0, 1, 0), -9); g.turn('body', (1, 0, 0), 7); g.local('jaw_upper', -5); g.local('jaw_lower', 20); cables(g, 2.2, 8)
            for q, e in (('L', 1), ('R', -1)): grab3(g, q, e, g.inv(G(-e * .33, 1.24, -.3)), .28); [g.local(f'claw_{j}_1.{q}', 18) for j in range(1, 6) if f'claw_{j}_1.{q}' in g.par]
    else:  # меню: стоит вплотную и смотрит, голова клонится
        ti = (8, 11, 30)[n]; lun(g, .165 - .02 * (n == 1), .19, 1.36 - .08 * (n == 1), -.08, 1.12, 5 + 3 * (n == 1), 4, G(0, 1.42, 0), ti, G(.6, 1.03, 1.0), G(-.39, 1.12, .95), (0, -.35, -.93), (.1, -.5, -.6), .45, 4); hot = (1., 1.5, 0.)[n]
    g.key(n, **({'lamp': 1.15 * hot} if i == 'L' else {'eyes_main': 1.1 * hot, 'eyes_small1': 1.1 * hot, 'eyes_small2': 1.1 * hot} if i == 'K' else {'stars': .5 + 1.3 * hot, 'eyes': 2.4 * hot, 'embers': 1.2 * hot})); g.bake()
    if i == 'Z': bpy.data.objects['Eclipse_head'].data.shape_keys.key_blocks['face_open'].value = (.25, .95, .1)[n]
EXPO = {'dead': .7, 'lens': .55, 'behind': .7, 'menu': .55}
def still(what, n, out, spp):
    S = bpy.context.scene; [setattr(o, 'visible_transmission', False) for o in bpy.data.objects if o.type == 'LIGHT']; pose(what, n); S.frame_set(n); r = S.render; r.engine = 'CYCLES'; r.film_transparent = False; r.use_border = False; S.view_settings.exposure = EXPO[what.rstrip('LKZ')]; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'; r.filepath = f'{out}/{what}_{n}.png'; t = time.time(); bpy.ops.render.render(write_still=True); print(time.strftime('%X'), f'{what} {n}: {time.time() - t:.1f} с', flush=True)
