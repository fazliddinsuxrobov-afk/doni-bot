// Картинки для пазлов: маленькие сцены из тех же моделек, 900×900.
import * as THREE from '../../webapp/vendor/three.module.min.js';
import { ITEMS, M, std, glossy, glow, tex, add, put, rbox, sph, cyl, bumpy, sweep, gemStar } from './items.js';
import { renderer, ENV, shoot, key } from './studio.js';
import { createShip } from '../../webapp/games/battleship/js/models.js';
const { PI, sin, cos } = Math;
export const rnd = i => { const v = sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };

export function picture(build, { paint = null, fov = 30, exposure = 1.1, sky = ['#0a1030', '#2b3f78', '#7d6f9c'], cam = [0, 3.4, 13], look = [0, 1.9, 0], warm = 2.2, cool = 1.6, stars = true } = {}) {
  const s = new THREE.Scene(); s.environment = ENV.lit; s.environmentIntensity = .55; renderer.toneMappingExposure = exposure;
  s.background = tex(900, 900, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h * .8); sky.forEach((k, i) => g.addColorStop(i / (sky.length - 1), k)); c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (stars) { c.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { c.globalAlpha = .35 + .6 * Math.abs(sin(i * 5)); c.beginPath(); c.arc(rnd(i) * w, rnd(i + 200) * h * .55, 1 + (i % 3) * .9, 0, 7); c.fill(); } } c.globalAlpha = 1; paint?.(c, w, h);
  });
  build(s); key(s, 0xffdcae, warm, [-5, 8, 7], 9); const r = new THREE.DirectionalLight(0x86aef0, cool); r.position.set(6, 4, -5); s.add(r);
  const c = new THREE.PerspectiveCamera(fov, 1, .1, 100); c.position.set(...cam); c.lookAt(...look); return shoot(s, c, 900, 900, 2).toDataURL('image/webp', .84);
}
export const moon = (s, p, r = .9) => add(s, sph(r, 40), new THREE.MeshBasicMaterial({ color: 0xfbe9c6 }), p).castShadow = false;
export function ground(s, amp = .25) {
  const g = new THREE.PlaneGeometry(50, 40, 160, 120), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, amp * (sin(x * .7 + y * .4) + .6 * sin(y * .9 - x * .3)) - .1); }
  g.computeVertexNormals(); add(s, g, M.snow, [0, -.12, -6], [-PI / 2, 0, 0]);
}
export const flakes = (s, n = 60) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff }); for (let i = 0; i < n; i++) add(s, sph(.03 + (i % 3) * .015, 8), m, [rnd(i) * 11 - 5.5, rnd(i + 70) * 7, 2 - rnd(i + 140) * 6]).castShadow = false; };
export const hedge = (s, list) => list.forEach(([x, z, k, r = 0]) => s.add(put(ITEMS.tree({ lights: k > 1.4 }), [x, 0, z], [0, r, 0], k)));
export const lamp = (s, p, k = 14, c = 0xffb866) => { const l = new THREE.PointLight(c, k, 9, 1.8); l.position.set(...p); s.add(l); };

export const PICTURES = {
  'pz-forest': () => picture(s => {
    ground(s); moon(s, [3.4, 6.2, -14], 1.1); hedge(s, [[-4.6, -5, 1.9], [4.7, -5.5, 1.8, 1], [-2.6, -7, 1.6, 2], [2.4, -7.5, 1.7, 3], [-3.7, -.6, 1.35, 1], [6.4, -8, 1.5], [-6.4, -8, 1.6]]);
    s.add(put(ITEMS.hut(), [.5, 0, -2.2], [0, -.35, 0], 1.55)); lamp(s, [.2, 1, .4], 16); s.add(put(ITEMS.snowman(), [3.0, 0, .4], [0, -.4, 0], .95)); s.add(put(ITEMS.gift(), [-1.5, 0, 1.6], [0, .4, 0], .55)); s.add(put(ITEMS.gift({ box: 0x2b5b9e }), [-.6, 0, 2.1], [0, -.3, 0], .42)); flakes(s);
  }),
  'pz-santa': () => picture(s => {
    ground(s, .12); hedge(s, [[-3.4, -4, 2.0], [3.6, -4.5, 2.1, 1]]);
    s.add(put(ITEMS.santa(), [0, 1.2, -.4], [0, .12, 0], 1.7)); [[-2.4, 1.5, .85, 0xa8231f, .4], [2.3, 1.6, .8, 0x1c5a3c, -.4], [-1.2, 2.6, .55, 0x2b5b9e, .1], [1.1, 2.7, .6, 0x6a2c96, -.2]].forEach(([x, z, k, c, r]) => s.add(put(ITEMS.gift({ box: c }), [x, 0, z], [0, r, 0], k)));
    s.add(put(ITEMS.cane(), [3.1, .2, .4], [0, 0, -.2], 1.1)); flakes(s);
  }, { sky: ['#1a0d18', '#4b1c2c', '#b0603c'], cool: 2.2, cam: [0, 4, 15.4], look: [0, 2.6, 0] }),
  'pz-snowmen': () => picture(s => {
    ground(s, .16); moon(s, [-3.6, 6.1, -14]); hedge(s, [[4.5, -4, 2.1], [-4.8, -4.6, 1.9, 2], [0, -7, 2.1, 1]]);
    s.add(put(ITEMS.snowman(), [-1.7, 0, -.4], [0, .25, 0], 1.55)); s.add(put(ITEMS.snowman({ hat: 'prop', scarf: 0x2a7a55, spin: .5 }), [1.7, 0, 0], [0, -.3, 0], 1.25)); s.add(put(ITEMS.snowman({ hat: 'none', scarf: 0xe9a52b }), [.1, 0, 1.7], [0, 0, 0], .8)); s.add(put(ITEMS.gift(), [3.1, 0, 1.6], [0, .5, 0], .6)); flakes(s);
  }, { sky: ['#07122b', '#1c4a78', '#6fa0b8'] }),
  'pz-toys': () => picture(s => {
    add(s, rbox(16, .4, 8, .1), M.wood, [0, -.2, 0]); add(s, new THREE.PlaneGeometry(40, 20), std(0x4b1f1f, { roughness: .95 }), [0, 5, -4]);
    s.add(put(ITEMS.tree(), [0, 0, -1.8], [0, .3, 0], 1.95)); [[-2.6, .2, 0xa9191c, 1], [2.7, 0, 0x2b5b9e, 1.05], [-3.7, -1.6, 0xe9a52b, 1.05], [3.8, -1.7, 0x2a7a55, 1.1], [-1.3, 1.7, 0x6a2c96, .7]].forEach(([x, z, c, k]) => s.add(put(ITEMS.ball({ color: c }), [x, 0, z], [0, x, x * .06], k)));
    s.add(put(ITEMS.bell(), [1.2, 0, 1.5], [0, -.3, 0], .85)); s.add(put(ITEMS.candle(), [-3.1, 0, 2.0], [0, 0, 0], .8)); s.add(put(ITEMS.gift({ box: 0x1c5a3c }), [3.0, 0, 2.0], [0, -.5, 0], .65)); lamp(s, [-3.1, 1.8, 2.3], 7);
  }, { stars: false, warm: 2.6, cam: [0, 3.8, 15], look: [0, 2.3, 0] }),
  'pz-sea': () => picture(s => {
    const g = new THREE.PlaneGeometry(60, 50, 260, 200), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .12 * sin(x * 1.3 + y * .6) + .09 * sin(y * 2.2 - x * .7) + .04 * sin(x * 4 + y * 3)); } g.computeVertexNormals();
    add(s, g, std(0x1a5480, { roughness: .22, clearcoat: .6 }), [0, 0, -14], [-PI / 2, 0, 0]).castShadow = false; moon(s, [2.6, 6.4, -20], 1.7);
    const a = createShip(4); a.scale.setScalar(2.1); a.position.set(-.3, 0, 0); a.rotation.set(.02, .5, -.03); s.add(a); const b = createShip(3); b.scale.setScalar(1.2); b.position.set(4, .1, -8); b.rotation.y = -.4; s.add(b);
    const ice = bumpy(sph(1.6, 48), .12, 3); add(s, ice, M.snow, [-4, -.3, -4], [0, 0, 0], [1.3, .55, 1]); s.add(put(ITEMS.tree(), [-4, .4, -4], [0, 0, 0], 1.2)); flakes(s, 40);
  }, { sky: ['#060a1c', '#16305e', '#4c6f9e'], cam: [0, 3.6, 12], look: [0, 1.7, 0] }),
  'pz-queen': () => picture(s => {
    ground(s, .14); const ice = glossy(0x8fc8ec, { roughness: .12, emissive: 0x15406a, emissiveIntensity: .35 });
    for (let i = 0; i < 13; i++) { const x = -6 + i, h = 3.4 + 1.8 * Math.abs(sin(i * 2.3)); add(s, new THREE.ConeGeometry(.62, h, 6), ice, [x, h / 2 - .1, -3.4 - (i % 3) * .8], [0, i, (i % 2 ? .08 : -.08)]); }
    s.add(put(ITEMS.queen(), [0, 1.25, .1], [0, .1, 0], 1.65)); s.add(put(ITEMS.flake(), [-2.9, .2, .8], [0, .4, .1], 1)); s.add(put(ITEMS.flake(), [2.9, .4, .6], [0, -.4, -.1], 1.15)); flakes(s);
  }, { sky: ['#0a0f2c', '#2a3a7c', '#8a7fc0'], cool: 2.6 }),
};
