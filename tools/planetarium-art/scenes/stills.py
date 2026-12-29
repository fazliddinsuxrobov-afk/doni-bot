# неподвижные картинки с настоящими моделями: сцена прежняя, меняются только персонажи. stills.py deadL|deadK|deadZ|lensL|lensK|behindL|behindK|menu номера ширина сэмплы
import sys, os; SC = os.path.dirname(os.path.abspath(__file__)); B2 = os.path.realpath(SC + '/../render'); BL_ = os.path.realpath(SC + '/../render'); sys.path[:0] = [SC, B2, BL_]
sys.path.append(SC + '/pylib')
if os.environ.get('DRY'):
    import bpy.ops; _o = bpy.ops.render.render; bpy.ops.render = type('R', (), {'render': staticmethod(lambda **k: print('кадр вхолостую', bpy.context.scene.frame_current, os.path.basename(bpy.context.scene.render.filepath)))})()
AV = sys.argv[sys.argv.index('--') + 1:]; W, FR, PX, SPP = AV[0], AV[1], AV[2], AV[3]; ID = W[-1]; kind = W[:-1] if W != 'menu' else 'menu'; OUT = f'{SC}/out/stills'; os.makedirs(OUT, exist_ok=True)
path = {'dead': f'{BL_}/dead.py', 'menu': f'{B2}/menu2.py'}.get(kind, f'{B2}/shorts.py'); s = open(path).read()
def cut(a, b, new):
    global s
    i = s.index(a); assert s.count(a) == 1, a; j = s.index(b, i) if b else len(s); s = s[:i] + new + s[j:]
SHOT = "\nimport fast, fig6; fast.lighten(4.); fast.quality(bpy.context.scene, SPP); [fig6.still(WHAT6, n, OUT6, SPP) for n in FR6]\n"
if kind == 'dead':
    cut('# персонаж', '# свет:', "P = {'L': V(.03, .98, .66), 'K': V(0, .8, .74), 'Z': V(0, 1.0, .68)}[ID]\n"); cut("E1 = {'L': 5", None, SHOT)
elif kind == 'menu': cut('fig, amb, ey, G = figure(', "light('AREA', (1.5, 2.5, 1.0)", ''); cut('for n in map(int, sys.argv[1]', None, SHOT)
elif kind == 'lens': cut("    o, amb, ey, _ = figure(f'{RIG}{ID}.png', f'{RIG}../depth/{ID}.npy', *FIG[ID]); amb.default_value = .03", "    light('SPOT', (.14, 2.02", ''); cut('    for n in FR:\n        d, x, y, ro, pi_, e', 'elif WHAT.startswith', '    pass\n'); s += SHOT
elif kind == 'behind': cut("    o, amb, ey, _ = figure(f'{RIG}{ID}.png', f'{RIG}../depth/{ID}.npy', *FIG[ID]); amb.default_value = .02", "    light('AREA', (-1.3, 2.6, -2.6)", ''); s = s.replace("2.5, 4.); out(0, .7)", "2.5, 4.)"); s += SHOT
sys.argv = [path] + ([ID, FR, PX, SPP] if kind == 'dead' else [FR, PX, SPP] if kind == 'menu' else [W, FR, PX, SPP]); exec(compile(s, path, 'exec'), {'__name__': '__main__', '__file__': path, 'WHAT6': W, 'OUT6': OUT, 'FR6': [int(x) for x in FR.split(',')]})
