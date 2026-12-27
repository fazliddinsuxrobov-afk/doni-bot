# Плёнка: магнитофон крупно на столе. python tape3.py ширина сэмплы папка   (кадр 1:2, камера строго в лоб: катушки остаются кругами)
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import booth; from booth import *; from PIL import Image
PX, SPP, OUT = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; ME = os.path.dirname(os.path.abspath(__file__)); BL = os.path.realpath(ME + '/../bl'); os.makedirs(OUT, exist_ok=True)
booth.build(True); S = bpy.context.scene; X, Z = .5, 1.5; W, D_ = .72, 1.12  # ширина кадра в плоскости магнитофона, расстояние
[setattr(o, 'hide_render', True) for n in ('gap', 'slabL', 'slabR') for o in Set.all.get(n, [])]
for o in D.objects:
    if o.type == 'LIGHT': o.data.energy *= .16 if o.data.color[0] > o.data.color[2] else .3; o.visible_glossy = o.data.type != 'AREA'
for o in Set.all['desk']:  # лампа и часы не лезут в кадр спереди
    b = [o.matrix_world @ Vector(c) for c in o.bound_box]
    if min(v.y for v in b) < Z - .5 and max(v.z for v in b) > .8 and max(v.z for v in b) - min(v.z for v in b) > .12: o.visible_camera = False
light('AREA', (X - .52, 1.62, Z - .42), '#ffb669', 15, .16, to=(X - .04, .92, Z), gloss=True); light('AREA', (X + .75, 1.5, Z + .25), '#86a8f0', 9, .3, to=(X, 1.0, Z), gloss=True); light('POINT', (X - .3, .84, Z - .3), '#ff9a4a', .35, .05)
layer('hall'); hw, hh = Image.open(BL + '/out/M_hall.png').size; hy = 14 * hh / hw / 2; hp = quad([(-7, 2.0 - hy, 7.4), (7, 2.0 - hy, 7.4), (7, 2.0 + hy, 7.4), (-7, 2.0 + hy, 7.4)], picture(BL + '/out/M_hall.png', .9, .1, 1.1)); hp.visible_shadow = hp.visible_diffuse = False
c = D.cameras.new('c'); c.sensor_fit = 'HORIZONTAL'; c.sensor_width = 36; c.lens = 36 * D_ / W; c.clip_start = .02; o = D.objects.new('c', c); S.collection.objects.link(o); EY = 1.09; o.location = V(X, EY, Z - D_); o.rotation_euler = (pi / 2, 0, 0); S.camera = o
CY = .73; c.shift_y = (CY - EY) / W  # какая высота попадает в середину кадра
c.dof.use_dof = True; c.dof.focus_distance = D_ - .03; c.dof.aperture_fstop = 1.6
S.render.resolution_x, S.render.resolution_y, S.render.resolution_percentage = PX, PX * 2, 100
[setattr(o, 'hide_render', True) for o in Set.all['reel']]; render(f'{OUT}/tape.png', SPP, None, None, .95, False)
for o in Set.all['reel']: o.hide_render = False
c.dof.use_dof = False; k = PX / W; F = []
render(f'{OUT}/tape_reels.png', SPP, {'reel'}, None, .95, True)
yc = DESK + .247; q = (D_) / (D_ - .02)
print('катушки', [(round((.5 + s * .103 / W * q) * 900, 1), round((1 - (yc - EY) * q / W - (EY - CY) / W) * 900, 1), round(.094 / W * q * 900, 1)) for s in (-1, 1)], flush=True); print('ГОТОВО', flush=True)
