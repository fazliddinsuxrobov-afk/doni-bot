# «Ложное утро»: слои аппаратной при настоящем рассвете. python morn3.py wall|desk|hall|all масштаб сэмплы папка
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import booth, figs; from booth import *; from figs import *
WHAT, SC, SPP, OUT = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; ME = os.path.dirname(os.path.abspath(__file__)); BL = os.path.realpath(ME + '/../bl')
booth.build(False, True); S = bpy.context.scene; LAMP = [o for o in D.objects if o.type == 'LIGHT']
for o in LAMP: o.data.energy *= .8
light('SPOT', (1.7, 4.6, 8.2), '#ffc48c', 5200, .12, to=(-.55, 1.0, 1.7), spot=.62, blend=.3, gloss=True); light('AREA', (0, 2.6, 5.4), '#dfe2ea', 1000, 3.2, to=(0, 1.1, 1.0), gloss=True); light('AREA', (0, 2.5, .2), '#e2c8a8', 130, 2.2, to=(-.3, .8, 1.8), gloss=False); light('AREA', (0, 1.75, 3.05), '#ffc890', 150, 2.4, to=(0, .3, .9), gloss=False); light('AREA', (0, .5, 1.2), '#e8c49a', 40, 2., to=(0, 3, 2.2), gloss=False)
layer('hall'); hw, hh = Image.open(BL + '/out/M_hall.png').size; hy = 14 * hh / hw / 2; hp = quad([(-7, 2.4 - hy, 7.4), (7, 2.4 - hy, 7.4), (7, 2.4 + hy, 7.4), (-7, 2.4 + hy, 7.4)], picture(BL + '/out/M_hall.png', .9, .1, .52)); hp.visible_shadow = False; hp.visible_diffuse = False
fm = D.materials.new('fog'); fm.use_nodes = True; nt = fm.node_tree; nt.nodes.clear(); ou, ad, tr, em, ti = (nt.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeAddShader', 'ShaderNodeBsdfTransparent', 'ShaderNodeEmission', 'ShaderNodeTexImage')); ti.image = D.images.load(ME + '/tex/dawn.png'); em.inputs[1].default_value = float(os.environ.get('FOG', '1.'))
[nt.links.new(a, b) for a, b in ((ti.outputs[0], em.inputs[0]), (tr.outputs[0], ad.inputs[0]), (em.outputs[0], ad.inputs[1]), (ad.outputs[0], ou.inputs[0]))]
fg = quad([(-6, -2, 6.6), (6, -2, 6.6), (6, 6, 6.6), (-6, 6, 6.6)], plain('#000000')); fg.data.materials.clear(); fg.data.materials.append(fm); fg.visible_shadow = fg.visible_diffuse = False
for o in D.objects:
    if o.type == 'LIGHT' and o.data.type == 'AREA': o.visible_glossy = False
booth.cam(SC); os.makedirs(OUT, exist_ok=True); F = lambda x0, y0, x1, y1: ((x0 + 140) / RW, 1 - y1 / H, (x1 + 140) / RW, 1 - y0 / H); REG['hall'] = (300, 300, 820, 560)
for n in (('hall', 'wall', 'desk', 'reel') if WHAT == 'all' else WHAT.split(',')):
    p = f'{OUT}/L_morn_{n}.png'
    if os.path.exists(p): continue
    render(p, SPP, {n}, F(*REG[n]) if n in REG else None, 1.15, n != 'hall')
print('ГОТОВО', flush=True)
