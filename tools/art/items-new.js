// Третья партия моделек для пазлов: новые звери, техника, музыка и отдых. Добавляются к остальным в W.
import * as THREE from '../../webapp/vendor/three.module.min.js';
import { M, std, glossy, glow, tex, add, put, G, rbox, extr, lathe, sph, cyl, tor, sweep, bumpy, starShape } from './items.js';
import { W } from './items-winter.js';
const { PI, sin, cos } = Math, both = f => [-1, 1].forEach(f), cone = (r, h, s = 32) => new THREE.ConeGeometry(r, h, s), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 10, 20);
const eyes = (g, x, y, z, r = .06) => both(k => { add(g, sph(r, 20), M.coal, [k * x, y, z]); add(g, sph(r * .35, 10), M.snow, [k * x + r * .35, y + r * .4, z + r * .8]).castShadow = false; });
const scarfOn = (g, y, R, color, z = 0) => { const m = std(color, { roughness: .95 }); add(g, tor(R, .11), m, [0, y, z], [PI / 2, 0, 0]); add(g, rbox(.22, .5, .1, .05), m, [R * .55, y - .28, z + R * .95], [-.15, .3, .12]); };
const pane = (c = 0xffd98a, k = .9) => glow(c, k), dark = c => std(new THREE.Color(c).multiplyScalar(.7), { roughness: .9 });

Object.assign(W, {
  // ---------- звери ----------
  walrus({ hide = 0x8a6656, scarf = 0xb8271f } = {}) {
    const g = new THREE.Group(), b = std(hide, { roughness: .7 }), l = std(0xc9a48e, { roughness: .8 });
    add(g, bumpy(sph(.86, 64), .02, 7), b, [0, .78, -.1], [0, 0, 0], [1, 1, 1.05]); add(g, sph(.6, 48), l, [0, .66, .36], [0, 0, 0], [.95, 1, .7]); add(g, sph(.58, 64), b, [0, 1.6, .12], [0, 0, 0], [1.02, .92, .95]);
    both(k => { add(g, sph(.27, 40), l, [k * .2, 1.42, .58], [0, 0, 0], [1.1, .85, .8]); add(g, cone(.085, .8, 24), M.cream, [k * .2, .98, .84], [PI - .1, 0, k * .06]); for (let i = 0; i < 5; i++) add(g, sph(.022, 10), M.coal, [k * (.12 + (i % 3) * .1), 1.42 - ((i / 3) | 0) * .1, .8]); add(g, cap(.17, .5), b, [k * .86, .5, .28], [.7, 0, k * 1.1], [1, 1, .55]); add(g, sph(.34, 32), b, [k * .42, .1, -.85], [0, k * .5, 0], [.8, .3, 1.3]); });
    add(g, sph(.1, 24), M.coal, [0, 1.6, .7], [0, 0, 0], [1.4, .8, .8]); eyes(g, .26, 1.78, .54, .065); if (scarf) scarfOn(g, 1.22, .56, scarf, .08); return g;
  },
  hedgehog({ scarf = 0xb8271f } = {}) {
    const g = new THREE.Group(), f = std(0xe0bb90, { roughness: .9 }), q = std(0x5a4030, { roughness: .8 }), tip = std(0xcbb394, { roughness: .8 });
    add(g, sph(.74, 48), q, [0, .82, -.14], [0, 0, 0], [1, 1.05, .9]); add(g, sph(.58, 48), f, [0, .72, .2], [0, 0, 0], [.92, 1.08, .75]); add(g, sph(.44, 48), f, [0, 1.36, .28], [0, 0, 0], [1.05, .95, .9]); add(g, cone(.2, .46), f, [0, 1.3, .76], [PI / 2 + .08, 0, 0]); add(g, sph(.1, 24), M.coal, [0, 1.33, .99]);
    // иголки: по шапке и спине, лицо и живот открыты
    for (let i = 0; i < 330; i++) { const y = 1 - (i + .5) / 165, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, x = cos(a) * r, z = sin(a) * r; if (Math.abs(y) > 1 || z > .3 + Math.max(0, y) * .25) continue; const p = new THREE.Vector3(x * .82, 1.02 + y * .92, z * .74 - .1), n = new THREE.Vector3(x, y * .8 + .25, z - .3).normalize(), m = add(g, cone(.055, .36, 8), i % 3 ? q : tip); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); }
    both(k => { add(g, sph(.15, 28), f, [k * .4, 1.68, .16], [0, 0, 0], [1, 1, .5]); add(g, sph(.17, 24), f, [k * .3, .1, .42], [0, 0, 0], [1, .55, 1.4]); add(g, cap(.09, .24), f, [k * .5, .86, .5], [1, 0, k * .5]); }); eyes(g, .19, 1.48, .64, .06); if (scarf) scarfOn(g, 1.0, .46, scarf, .16); return g;
  },
  squirrel({ coat = 0xc4622a, nut = true } = {}) {
    const g = new THREE.Group(), o = std(coat, { roughness: .9 }), w = M.cream;
    add(g, sph(.5, 56), o, [0, .62, 0], [0, 0, 0], [.92, 1.15, .9]); add(g, sph(.35, 40), w, [0, .62, .24], [0, 0, 0], [.85, 1.2, .7]); add(g, sph(.42, 56), o, [0, 1.42, .08], [0, 0, 0], [1.05, .95, .95]);
    add(g, sweep([[0, .2, -.4], [0, .5, -.95], [0, 1.3, -1.0], [0, 1.95, -.7], [0, 2.0, -.3], [0, 1.75, -.25]], t => .12 + .27 * sin(Math.min(1, t * 1.12) * PI * .82), 60, 28), o); add(g, sweep([[0, .7, -.62], [0, 1.3, -.7], [0, 1.72, -.52]], t => .05 + .12 * sin(t * PI), 30, 16), w);
    both(k => { add(g, cone(.11, .34), o, [k * .25, 1.88, .02], [0, 0, -k * .15], [1, 1, .6]); add(g, cone(.05, .2), std(0x6a2f14), [k * .25, 2.1, .02], [0, 0, -k * .15]); add(g, sph(.17, 28), w, [k * .13, 1.3, .38], [0, 0, 0], [1, .8, .7]); add(g, cap(.08, .26), o, [k * .3, .86, .36], [1.1, k * -.4, k * .2]); add(g, sph(.2, 24), o, [k * .27, .12, .24], [0, 0, 0], [.9, .6, 1.5]); });
    add(g, sph(.055, 20), M.coal, [0, 1.42, .5]); eyes(g, .18, 1.52, .41, .06); if (nut) { add(g, sph(.15, 28), std(0xa8692e, { roughness: .5 }), [0, .86, .58], [0, 0, 0], [1, 1.2, 1]); add(g, sph(.155, 28), M.woodDark, [0, .97, .58], [0, 0, 0], [1.05, .55, 1.05]); } return g;
  },
  whale({ hide = 0x2f6fa8, spout = true } = {}) {
    const g = new THREE.Group(), b = std(hide, { roughness: .35, clearcoat: .5 }), l = std(0xdfe9f2, { roughness: .5 });
    add(g, sph(1, 72), b, [0, .7, 0], [0, 0, 0], [1.05, .85, 1.45]); add(g, sph(.92, 64), l, [0, .5, .22], [0, 0, 0], [1, .72, 1.4]);
    add(g, sweep([[0, .75, -1.1], [0, .9, -1.8], [0, 1.45, -2.2]], t => .55 * (1 - t) + .14, 40, 28), b); both(k => { add(g, sph(.4, 32), b, [k * .42, 1.62, -2.3], [.5, k * .5, k * .25], [1.25, .2, .7]); add(g, sph(.36, 32), b, [k * 1.05, .34, .3], [0, k * -.4, k * -.5], [1.4, .22, .7]); add(g, sph(.085, 24), M.coal, [k * .93, .78, .72]); add(g, sph(.03, 10), M.snow, [k * .97, .82, .77]); });
    for (let i = -3; i <= 3; i++) add(g, sweep([[i * .2, .28, 1.42 - Math.abs(i) * .07], [i * .22, .0, 1.05], [i * .2, -.12, .5]], .014, 20, 6), std(0x9fb4c6));
    if (spout) for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, R = .35 + (i % 3) * .1; add(g, sweep([[0, 1.5, .2], [cos(a) * R * .5, 2.35, .2 + sin(a) * R * .5], [cos(a) * R * 1.4, 2.25 - (i % 2) * .25, .2 + sin(a) * R * 1.4]], t => .035 * (1 - t * .6), 20, 8), glossy(0xe4f4ff, { roughness: .05, emissive: 0x3f7fae, emissiveIntensity: .35 })); } return g;
  },
  // ---------- техника ----------
  plane({ paint = 0xb8271f, wing = 0xf3e6cf } = {}) {
    const g = new THREE.Group(), b = glossy(paint), w = glossy(wing, { roughness: .35 });
    add(g, sph(.5, 56), b, [0, 1, 0], [0, 0, 0], [2.5, .95, .95]); add(g, cyl(.46, .4, .3, 40), M.steel, [1.12, 1, 0], [0, 0, -PI / 2]); add(g, sph(.13, 24), M.gold, [1.38, 1, 0]); for (let i = 0; i < 3; i++) add(g, rbox(.07, .78, .17, .03), M.woodDark, [1.36, 1 + cos(i * 2.1) * .42, sin(i * 2.1) * .42], [i * 2.1, 0, 0]);
    add(g, rbox(.85, .08, 3.6, .04), w, [.25, .72, 0]); add(g, rbox(.85, .08, 3.6, .04), w, [.25, 1.72, 0]); both(k => { for (const x of [0, .5]) add(g, cyl(.03, .03, 1, 10), M.wood, [x, 1.22, k * 1.4]); add(g, tor(.2, .08), M.coal, [.5, .2, k * .42]); add(g, cyl(.04, .04, .5, 8), M.steel, [.5, .45, k * .36], [k * .25, 0, 0]); add(g, extr(starShape(.24, .1), .04, .01), M.gold, [.25, 1.78, k * 1.2], [-PI / 2, 0, 0]); });
    add(g, rbox(.5, .07, 1.3, .03), w, [-1.12, 1.12, 0]); add(g, rbox(.5, .62, .07, .03), b, [-1.15, 1.42, 0]); add(g, sph(.27, 32), glossy(0x9ecbe8, { roughness: .05 }), [-.1, 1.42, 0], [0, 0, 0], [1.2, .9, .9]); return g;
  },
  tractor({ paint = 0xe39a1c } = {}) {
    const g = new THREE.Group(), b = glossy(paint), win = glossy(0xa8d4ee, { emissive: 0xffd98a, emissiveIntensity: .25 });
    add(g, rbox(1.3, .62, 1, .12), b, [.45, .86, 0]); add(g, rbox(.95, 1.1, 1.06, .1), b, [-.55, 1.3, 0]); add(g, rbox(.7, .62, 1.1, .05), win, [-.55, 1.5, 0]); add(g, rbox(1.0, .52, .8, .04), win, [-.55, 1.5, 0]); add(g, rbox(1.12, .12, 1.24, .05), M.red, [-.55, 1.92, 0]); add(g, bumpy(rbox(1.05, .12, 1.15, .05), .02, 5), M.snow, [-.55, 2.02, 0]);
    both(k => { for (const [x, r] of [[-.62, .5], [.68, .36]]) { add(g, tor(r - .1, .13), M.coal, [x, r, k * .62]); add(g, cyl(r - .16, r - .16, .16, 28), M.gold, [x, r, k * .62], [PI / 2, 0, 0]); } add(g, sph(.11, 20), glow(0xffe2a0, 1.6), [1.12, 1.0, k * .3]); }); add(g, cyl(.06, .06, .6, 14), M.steel, [.55, 1.45, .25]);
    const s = new THREE.Shape(); s.absarc(0, 0, .75, -1.1, 1.1); s.absarc(-.12, 0, .75, 1.05, -1.05, true); add(g, extr(s, 1.9, .03), M.steel, [.95, .55, 0], [0, 0, 0], [1, .72, 1]); return g;
  },
  submarine({ paint = 0xe9a52b } = {}) {
    const g = new THREE.Group(), b = glossy(paint); add(g, sph(.75, 64), b, [0, .85, 0], [0, 0, 0], [2.1, 1, 1]); add(g, rbox(.9, .7, .7, .22), b, [-.05, 1.7, 0]); add(g, tor(.77, .06), M.red, [.6, .85, 0], [0, PI / 2, 0], [.95, .95, 1]); add(g, tor(.77, .06), M.red, [-.6, .85, 0], [0, PI / 2, 0], [.95, .95, 1]);
    for (const x of [-.85, -.2, .45, 1.0]) { const z = .72 * Math.sqrt(1 - (x / 1.58) ** 2); add(g, tor(.19, .05), M.gold, [x, .95, z]); add(g, cyl(.18, .18, .05, 28), pane(), [x, .95, z], [PI / 2, 0, 0]); } add(g, sweep([[.05, 2, 0], [.05, 2.55, 0], [.42, 2.6, 0]], .06, 24, 12), M.steel); add(g, cyl(.09, .09, .06, 16), glossy(0x9ecbe8), [.46, 2.6, 0], [0, 0, PI / 2]);
    for (let i = 0; i < 4; i++) add(g, rbox(.07, .5, .2, .03), M.gold, [-1.66, .85 + cos(i * PI / 2) * .26, sin(i * PI / 2) * .26], [i * PI / 2, .3, 0]); add(g, rbox(.5, .5, .08, .04), M.red, [-1.4, 1.45, 0], [0, 0, .3]); return g;
  },
  ufo({ paint = 0x6f7fa8, beam = false } = {}) {
    const g = new THREE.Group(), m = std(paint, { metalness: .55, roughness: .25, clearcoat: 1 }); add(g, lathe([[0, .35], [.5, .36], [1.35, .62], [1.5, .74], [1.35, .86], [.6, 1.02], [0, 1.05]], 72), m); add(g, new THREE.SphereGeometry(.62, 48, 24, 0, PI * 2, 0, PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xa9e6d8, transparent: true, opacity: .42, roughness: .05, clearcoat: 1 }), [0, 1.0, 0], [0, 0, 0], [1, .95, 1]).castShadow = false;
    add(g, sph(.27, 32), std(0x7fc25a), [0, 1.2, 0], [0, 0, 0], [1, 1.1, 1]); both(k => { add(g, sph(.075, 20), M.coal, [k * .11, 1.26, .23], [0, 0, k * .4], [.8, 1.3, .6]); add(g, cyl(.015, .015, .2, 6), std(0x7fc25a), [k * .1, 1.5, 0], [0, 0, -k * .3]); add(g, sph(.04, 12), M.gold, [k * .14, 1.6, 0]); });
    for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; add(g, sph(.09, 18), glow([0xffb347, 0xe0483a, 0x59d98a, 0x5f9bf0][i % 4], 1.6), [cos(a) * 1.44, .74, sin(a) * 1.44]).castShadow = false; }
    if (beam) add(g, new THREE.ConeGeometry(1.25, beam, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0xbdf5d0, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false }), [0, .4 - beam / 2, 0]).castShadow = false; return g;
  },
  robot({ paint = 0x2b8a8f, eye = 0xffd34a } = {}) {
    const g = new THREE.Group(), b = glossy(paint, { roughness: .3 }), s = M.steel; add(g, rbox(1.0, .95, .7, .12), b, [0, .98, 0]); add(g, rbox(.82, .62, .62, .1), s, [0, 1.84, 0]); add(g, cyl(.14, .14, .16, 20), M.gold, [0, 1.5, 0]); add(g, cyl(.025, .025, .3, 8), M.gold, [0, 2.28, 0]); add(g, sph(.09, 20), glow(0xe0483a, 1.5), [0, 2.46, 0]);
    both(k => { add(g, cyl(.13, .13, .08, 24), glow(eye, 1.1), [k * .2, 1.9, .32], [PI / 2, 0, 0]); add(g, cyl(.13, .13, .12, 20), M.gold, [k * .45, 1.85, 0], [0, 0, PI / 2]); add(g, cyl(.09, .09, .62, 16), s, [k * .66, 1.05, .04], [.15, 0, k * .25]); add(g, tor(.13, .055, PI * 1.5), M.gold, [k * .74, .68, .1], [0, 0, k * .6 - PI * .75 + PI]); add(g, cyl(.13, .13, .4, 18), s, [k * .26, .34, 0]); add(g, rbox(.36, .2, .52, .07), b, [k * .26, .11, .06]); });
    add(g, rbox(.46, .09, .06, .02), M.coal, [0, 1.64, .32]); for (let i = 0; i < 3; i++) add(g, sph(.07, 18), glow([0xe0483a, 0xe9a52b, 0x59b98a][i], .8), [-.22 + i * .22, 1.18, .37]); add(g, rbox(.6, .26, .05, .03), M.cream, [0, .84, .36]); add(g, rbox(.03, .2, .03, .01), M.red, [.08, .86, .4], [0, 0, -.6]); return g;
  },
  cabin({ paint = 0xb8271f } = {}) { // вагончик канатной дороги, подвешен за верх (y = 2.6)
    const g = new THREE.Group(), b = glossy(paint); add(g, rbox(1.7, .62, 1.2, .16), b, [0, .4, 0]); add(g, rbox(1.62, .75, 1.12, .1), pane(0xffdf9e, .55), [0, 1.0, 0]); for (const x of [-.78, 0, .78]) both(k => add(g, rbox(.09, .8, .08, .02), M.cream, [x, 1.02, k * .56])); add(g, rbox(1.8, .2, 1.3, .09), b, [0, 1.48, 0]); add(g, bumpy(rbox(1.7, .16, 1.2, .07), .02, 5), M.snow, [0, 1.62, 0]); add(g, cyl(.05, .05, .95, 12), M.steel, [0, 2.1, 0]); add(g, rbox(.5, .14, .16, .05), M.coal, [0, 2.58, 0]); add(g, extr(starShape(.2, .09), .05, .015), M.gold, [0, .4, .62]); return g;
  },
  ferris({ n = 10 } = {}) { // колесо обозрения, высота около 5
    const g = new THREE.Group(), R = 1.95, C = [0xb8271f, 0xe9a52b, 0x2a7a55, 0x2b5b9e, 0x6a2c96]; both(k => { add(g, tor(R, .05), M.cream, [0, 2.7, k * .3]); add(g, tor(R * .55, .03), M.gold, [0, 2.7, k * .3]); both(q => add(g, cyl(.07, .1, 3, 14), M.steel, [q * .62, 1.36, k * .5], [0, 0, q * .44])); });
    for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + .3, x = cos(a) * R, y = 2.7 + sin(a) * R; both(k => add(g, cyl(.022, .022, R, 8), M.cream, [x / 2, 2.7 + sin(a) * R / 2, k * .3], [0, 0, a - PI / 2])); add(g, cyl(.03, .03, .7, 8), M.gold, [x, y, 0], [PI / 2, 0, 0]); const p = put(new THREE.Group(), [x, y - .36, 0]); add(p, rbox(.46, .24, .42, .08), glossy(C[i % 5]), [0, -.06, 0]); add(p, cone(.34, .2, 24), glossy(C[i % 5]), [0, .34, 0]); both(k => add(p, cyl(.015, .015, .34, 6), M.gold, [k * .19, .14, 0])); g.add(p); add(g, sph(.06, 14), glow(0xffd98a, 1.8), [x, y, .36]).castShadow = false; }
    add(g, sph(.2, 28), M.gold, [0, 2.7, .34]); add(g, rbox(2.6, .16, 1.5, .06), M.wood, [0, .08, 0]); return g;
  },
  // ---------- музыка и дом ----------
  gramophone() {
    const g = new THREE.Group(); add(g, rbox(1.5, .55, 1.3, .08), M.wood, [0, .3, 0]); add(g, rbox(1.62, .1, 1.42, .04), M.woodDark, [0, .06, 0]); add(g, cyl(.56, .56, .05, 56), M.coal, [0, .62, 0]); add(g, cyl(.2, .2, .06, 32), M.red, [0, .63, 0]); for (const r of [.3, .38, .46]) add(g, tor(r, .006), M.steel, [0, .65, 0], [PI / 2, 0, 0]);
    add(g, sweep([[-.6, .6, -.45], [-.62, 1.2, -.5], [-.35, 1.45, -.3]], t => .06 + t * .04, 30, 14), M.gold); const h = put(new THREE.Group(), [-.4, 1.4, -.35], [.85, .5, 0]); add(h, lathe([[.09, 0], [.13, .35], [.24, .7], [.5, 1.02], [.92, 1.2], [.95, 1.22], [.5, 1.08], [.2, .72]], 12), std(0xe9a52b, { metalness: .4, roughness: .28, side: THREE.DoubleSide })); g.add(h); add(g, sweep([[.45, .78, .4], [.1, .8, .35], [-.05, .7, .25]], .035, 20, 10), M.steel); add(g, cyl(.03, .03, .3, 10), M.steel, [.85, .32, .2], [0, 0, PI / 2]); add(g, sph(.07, 16), M.woodDark, [1.0, .42, .2]); return g;
  },
  piano({ paint = 0x5a2a1c } = {}) {
    const g = new THREE.Group(), b = glossy(paint, { roughness: .25 }); add(g, rbox(2.9, 1.75, .8, .07), b, [0, .98, -.25]); add(g, rbox(3.05, .12, .95, .05), b, [0, 1.9, -.22]); add(g, rbox(2.9, .16, .75, .05), b, [0, .86, .42]); add(g, rbox(2.62, .07, .45, .02), M.snow, [0, .97, .5]); for (let i = 0; i < 20; i++) add(g, rbox(.012, .02, .44, .004), M.coal, [-1.24 + i * .1305, 1.005, .5]); for (let i = 0; i < 19; i++) if (![2, 6].includes(i % 7)) add(g, rbox(.07, .07, .26, .015), M.coal, [-1.24 + (i + 1) * .1305, 1.03, .4]);
    both(k => { add(g, rbox(.16, .85, .2, .05), b, [k * 1.34, .42, .68]); add(g, sweep([[k * .95, 1.35, .2], [k * .95, 1.32, .42], [k * .95, 1.5, .44]], .03, 16, 8), M.gold); add(g, cyl(.06, .06, .3, 18), M.cream, [k * .95, 1.66, .44]); add(g, sph(.055, 14), glow(0xffb347, 2.4), [k * .95, 1.88, .44], [0, 0, 0], [1, 1.7, 1]).castShadow = false; }); add(g, rbox(.8, .55, .05, .02), M.cream, [0, 1.42, .2], [-.15, 0, 0]); for (let i = 0; i < 4; i++) add(g, rbox(.62, .015, .02, .005), M.coal, [0, 1.26 + i * .1, .245 - i * .015]); return g;
  },
  guitar({ paint = 0xc8762a } = {}) {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.75, 0, .85, .75, .48, .95); s.bezierCurveTo(.36, 1.05, .6, 1.5, 0, 1.52); s.bezierCurveTo(-.6, 1.5, -.36, 1.05, -.48, .95); s.bezierCurveTo(-.85, .75, -.75, 0, 0, 0); add(g, extr(s, .3, .05), glossy(paint, { roughness: .25 })); add(g, cyl(.2, .2, .02, 36), M.coal, [0, .98, .16], [PI / 2, 0, 0]); add(g, tor(.21, .025), M.woodDark, [0, .98, .16]); add(g, rbox(.17, 1.25, .1, .03), M.woodDark, [0, 1.98, .14]); add(g, rbox(.27, .38, .09, .04), M.wood, [0, 2.75, .13]); add(g, rbox(.42, .07, .06, .02), M.woodDark, [0, .42, .18]); for (let i = 0; i < 6; i++) add(g, cyl(.006, .006, 2.3, 5), M.steel, [-.055 + i * .022, 1.55, .21]); both(k => { for (const y of [2.64, 2.76, 2.88]) add(g, sph(.035, 12), M.gold, [k * .17, y, .13]); }); return g;
  },
  books({ n = 5, seed = 0 } = {}) {
    const g = new THREE.Group(), C = [0xa8231f, 0x2b5b9e, 0x1c5a3c, 0xe39a1c, 0x6a2c96, 0x2b8a8f]; let y = 0; for (let i = 0; i < n; i++) { const h = .24 + ((i * 7 + seed) % 3) * .06, w = 1.7 - ((i * 5 + seed) % 4) * .13, b = put(new THREE.Group(), [0, y + h / 2, 0], [0, (((i * 3 + seed) % 5) - 2) * .12, 0]), c = std(C[(i + seed) % 6], { roughness: .7 }); add(b, rbox(w - .08, h - .08, 1.1, .02), M.cream, [.03, 0, 0]); both(k => add(b, rbox(w, .045, 1.2, .015), c, [0, k * (h / 2 - .02), 0])); add(b, rbox(.06, h, 1.2, .02), c, [-w / 2 + .02, 0, 0]); add(b, rbox(.012, h * .5, .7, .004), M.gold, [-w / 2 - .012, 0, 0]); g.add(b); y += h; } return g;
  },
  telescope() {
    const g = new THREE.Group(), t = put(new THREE.Group(), [0, 1.75, 0], [0, 0, -.95]); add(t, cyl(.26, .22, 1.3, 40), glossy(0x23406e), [0, .45, 0]); add(t, cyl(.17, .17, .8, 32), M.cream, [0, -.5, 0]); add(t, cyl(.1, .13, .22, 24), M.coal, [0, -.98, 0]); for (const y of [1.08, -.18, -.86]) add(t, tor(y > 1 ? .27 : y > -.5 ? .23 : .17, .04), M.gold, [0, y, 0], [PI / 2, 0, 0]); add(t, cyl(.24, .24, .02, 32), glossy(0x9ecbe8), [0, 1.1, 0]); g.add(t); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; add(g, cyl(.045, .06, 1.8, 12), M.wood, [cos(a) * .36, .84, sin(a) * .36], [sin(a) * -.42, 0, cos(a) * .42]); } add(g, sph(.15, 24), M.gold, [0, 1.68, 0]); return g;
  },
  // ---------- отдых ----------
  skate({ paint = 0xf3f0ea, lace = 0xb8271f } = {}) {
    const g = new THREE.Group(), b = std(paint, { roughness: .45 }); add(g, sweep([[-.28, 2.0, 0], [-.3, 1.3, 0], [-.22, .8, 0], [.25, .62, 0], [.72, .56, 0]], t => .34 - .08 * t + .04 * sin(t * PI), 60, 32), b); add(g, sph(.3, 32), b, [.74, .56, 0], [0, 0, 0], [1, .85, 1]); add(g, sph(.33, 32), b, [-.3, .64, 0]); add(g, tor(.33, .07), M.cream, [-.28, 2.0, 0], [PI / 2, 0, 0]); add(g, rbox(1.6, .12, .4, .05), M.woodDark, [.2, .3, 0]); for (const x of [-.35, .65]) add(g, rbox(.12, .22, .1, .03), M.steel, [x, .18, 0]); add(g, sweep([[-.8, .06, 0], [.7, .05, 0], [1.12, .12, 0], [1.2, .28, 0]], .05, 40, 10), M.steel); for (let i = 0; i < 6; i++) add(g, rbox(.05, .05, .42, .02), std(lace), [.02 + i * .02 - (i > 3 ? (i - 3) * .1 : 0), .95 + i * .17, .08], [0, .35, .2]); return g;
  },
  campfire() {
    const g = new THREE.Group(); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; add(g, cyl(.1, .12, 1.2, 16), i % 2 ? M.wood : M.woodDark, [cos(a) * .32, .3, sin(a) * .32], [sin(a) * -.95, 0, cos(a) * .95]); } for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2; add(g, bumpy(sph(.2, 24), .03, 5), std(0x7a8190, { roughness: .95 }), [cos(a) * .92, .1, sin(a) * .92], [0, i, 0], [1, .75, 1]); }
    [[0, 0, 1.5, .42, 0xff7a1a, 1.5], [.2, .1, 1.05, .3, 0xffa62b, 1.9], [-.22, .05, 1.1, .3, 0xff8f1f, 1.8], [0, .22, .8, .22, 0xffe08a, 2.6]].forEach(([x, z, h, r, c, k]) => add(g, lathe([[0, 0], [r * .8, h * .12], [r, h * .3], [r * .55, h * .62], [r * .18, h * .86], [0, h]], 24), glow(c, k), [x, .22, z], [0, 0, x * -.5]).castShadow = false); return g;
  },
  tent({ paint = 0x2a7a55 } = {}) {
    const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(-1.4, 0); s.lineTo(0, 1.95); s.lineTo(1.4, 0); s.closePath(); add(g, extr(s, 2.3, .05), std(paint, { roughness: .9 }), [0, 0, -.3]); const d = new THREE.Shape(); d.moveTo(-.55, 0); d.lineTo(0, 1.35); d.lineTo(.55, 0); d.closePath(); add(g, extr(d, .04, .01), glow(0xffb95a, .75), [0, .03, .87]).castShadow = false; both(k => add(g, extr((() => { const q = new THREE.Shape(); q.moveTo(0, 1.38); q.lineTo(k * .55, 0); q.lineTo(k * .92, .1); q.closePath(); return q; })(), .05, .015), std(0xe9a52b, { roughness: .9 }), [0, 0, .9])); add(g, cyl(.04, .04, 2.5, 10), M.wood, [0, 1.95, -.3], [PI / 2, 0, 0]); both(k => add(g, bumpy(rbox(1.5, .09, 2.2, .04), .03, 4), M.snow, [k * .52, 1.36, -.3], [0, 0, -k * .95])); return g;
  },
  pinecone() {
    const g = new THREE.Group(); add(g, sph(.6, 32), M.woodDark, [0, 1, 0], [0, 0, 0], [.85, 1.45, .85]); for (let i = 0; i < 90; i++) { const q = i / 90, y = .2 + q * 1.65, r = .62 * sin(PI * (.12 + q * .82)) + .05, a = i * 2.39996; add(g, sph(.15, 14), i % 2 ? std(0x8a5a34, { roughness: .8 }) : M.wood, [cos(a) * r, y, sin(a) * r], [0, -a, .5], [1.15, .35, .95]); if (i % 5 === 0) add(g, sph(.09, 10), M.snow, [cos(a) * (r + .06), y + .05, sin(a) * (r + .06)], [0, 0, 0], [1, .4, 1]); } return g;
  },
  windmill({ wall = 0xe4d3b4, a = .35 } = {}) { // высота около 4
    const g = new THREE.Group(); add(g, cyl(.62, 1.02, 2.5, 8), std(wall, { roughness: .9, flatShading: true }), [0, 1.25, 0]); add(g, cone(.86, .95, 8), std(0x8a2a22, { roughness: .8, flatShading: true }), [0, 2.95, 0]); add(g, bumpy(cone(.72, .7, 24), .03, 4), M.snow, [0, 3.14, 0]); add(g, rbox(.5, .86, .1, .04), M.woodDark, [0, .43, .96], [-.16, 0, 0]); for (const y of [1.25, 1.95]) add(g, rbox(.34, .36, .08, .03), pane(), [0, y, .87 - (y - 1.25) * .16], [-.16, 0, 0]); const w = put(new THREE.Group(), [0, 2.6, .98], [0, 0, a]); add(w, sph(.15, 24), M.gold); for (let i = 0; i < 4; i++) { const b = put(new THREE.Group(), [0, 0, 0], [0, 0, i * PI / 2]); add(b, rbox(.09, 1.75, .07, .02), M.wood, [0, .9, 0]); add(b, rbox(.46, 1.2, .04, .02), std(0xf3e6cf, { roughness: .9 }), [.26, 1.12, 0]); for (let j = 0; j < 4; j++) add(b, rbox(.5, .035, .06, .01), M.wood, [.25, .62 + j * .33, .02]); w.add(b); } g.add(w); add(g, bumpy(cyl(1.25, 1.35, .16, 40), .04, 3), M.snow, [0, .06, 0]); return g;
  },
});
export { W };
