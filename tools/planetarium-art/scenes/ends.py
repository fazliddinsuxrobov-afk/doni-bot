# концовки с настоящими моделями: берём готовую сцену и меняем в ней только персонажей. ends.py end1|end2|end3a кадры ширина сэмплы
import sys, os, re; SC = os.path.dirname(os.path.abspath(__file__)); B2 = os.path.realpath(SC + '/../render'); sys.path[:0] = [SC, B2]
sys.path.append(SC + '/pylib')
if os.environ.get('DRY'):
    import bpy.ops; _o = bpy.ops.render.render; bpy.ops.render = type('R', (), {'render': staticmethod(lambda **k: print('кадр вхолостую', bpy.context.scene.frame_current, os.path.basename(bpy.context.scene.render.filepath)))})()
AV = sys.argv[sys.argv.index('--') + 1:]; W = AV[0]; path = f'{B2}/{W[:4]}.py'; s = open(path).read()
def cut(a, b, new):
    global s
    i = s.index(a); assert s.count(a) == 1, a; j = s.index(b, i); s = s[:i] + new + s[j:]
if W == 'end1': cut('# ---------- за стеклом ----------', 'rim = light(', 'import cast; cast.window(SET, N, eyes_)\n')
def sub(a, b, n=1):
    global s
    assert s.count(a) == n, (a, s.count(a)); s = s.replace(a, b)
if W == 'end1':  # к концу камера подъезжает к окну
    sub("e2 = sm(SET, N, f)", "e2 = sm(SET + 3, N - 2, f)"); sub("lerp(1.4, 1.06, e) + .004 * sin(f * .06)", "lerp(1.4, 1.06, e) + .004 * sin(f * .06) + .32 * e2"); sub("lerp(-.6, .7, e) + .05 * e2", "lerp(-.6, .7, e) + 1.05 * e2"); sub("lerp(1.3, 1.36, e) + .05 * e2", "lerp(1.3, 1.36, e) + .27 * e2"); sub("lerp(-.1, -.56, e)", "lerp(-.1, -.56, e) + .06 * e2")
    sub("5 * eyes_(f)", "17 * eyes_(f)"); sub("40 * eyes_(f)", "95 * eyes_(f)"); sub("sm(SET + 6, SET + 34, f)", "sm(SET + 4, SET + 26, f)")
if W == 'end2': sub("(1 - .4 * out(f))", "(1 - .1 * out(f))", 2); sub("(1 - .45 * out(f))", "(1 - .2 * out(f))"); sub("(1 - .5 * out(f))", "(1 - .1 * out(f))")
if W == 'end2': cut('Lb, Lh, Lc, Ln = lunokhod(', '# ---------- звёзды ----------', 'import cast; cast.hall(LX, KX, ZX, N, int(8.6 * 24))\n'); cut('fl = lambda x, z: Vector', "cd = D.cameras.new('c')", '')
if W == 'end3a':
    cut("fig, amb, eye_, _ = figure(", '# свет: коридор за левой дверью', "BX, BZ = -.17, .34; import cast; cast.sit(BX, BZ, SIT, SAT, N)\n    inner = light('POINT', (BX + .02, .82, BZ - .42), '#c6d6ff', 1, .18, gloss=False); anim(inner.data, 'energy', lambda f: 1.2 * sm(190, 430, f)); ahead = light('POINT', (BX + .1, .85, BZ + .34), '#c6d6ff', 1, .2, gloss=True); anim(ahead.data, 'energy', lambda f: 5.5 * sm(200, 430, f))\n    ")
a = 'fr = [i for q in FR'; assert s.count(a) == 1; s = s.replace(a, "import fast; fast.lighten(4.); fast.quality(S, SPP); S.render.engine = 'CYCLES'; S.cycles.transparent_max_bounces = 16\n" + a)
sys.argv = [path] + (['a'] if W == 'end3a' else []) + AV[1:]; os.environ.setdefault('TAG', 'n_' + W); exec(compile(s, path, 'exec'), {'__name__': '__main__', '__file__': path})
