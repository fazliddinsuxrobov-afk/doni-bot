// Модельки второй волны игр: шары, мешок, пушка, проказники, шахматы.
import * as THREE from '../../webapp/vendor/three.module.min.js';
import { ITEMS, M, std, glossy, glow, tex, add, put, V, rbox, extr, bow, lathe, sph, cyl, tor, sweep, bumpy, fur, starShape, gemStar } from './items.js';
const { PI, sin, cos } = Math;

// ---------- шары: у каждого цвета свой узор, чтобы различать не только по цвету ----------
const orb = (base, ink, draw) => () => {
  const g = new THREE.Group();
  const t = tex(1024, 512, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = ink; c.lineCap = c.lineJoin = 'round'; draw(c, w, h); });
  add(g, sph(1, 96), glossy(0xffffff, { map: t, metalness: 0.12, roughness: 0.2 }), [0, 1, 0], [0.12, -PI / 2, 0]); return g;
};
const starAt = (c, x, y, R, n = 5, k = 0.45) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -PI / 2 + (i * PI) / n, q = i % 2 ? R * k : R; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.closePath(); c.fill(); };
Object.assign(ITEMS, {
  'orb-red': orb('#b3161a', '#ffd9a0', (c, w, h) => { c.lineWidth = 26; for (const y of [h * 0.4, h * 0.6]) { c.beginPath(); for (let x = 0; x <= w; x += 4) c.lineTo(x, y + (Math.abs(((x / 64) % 2) - 1) - 0.5) * 60); c.stroke(); } }),
  'orb-gold': orb('#e39a1c', '#fff2d2', (c, w, h) => { for (let i = 0; i < 8; i++) starAt(c, 64 + i * 128, h * 0.5, 58); }),
  'orb-green': orb('#1d7a4a', '#d9f5df', (c, w, h) => { for (let i = 0; i < 8; i++) { const x = 64 + i * 128; for (const [y, s] of [[-62, 26], [-28, 38], [10, 50]]) { c.beginPath(); c.moveTo(x, h / 2 + y); c.lineTo(x + s, h / 2 + y + 46); c.lineTo(x - s, h / 2 + y + 46); c.fill(); } } }),
  'orb-blue': orb('#1f55b0', '#dcefff', (c, w, h) => { c.lineWidth = 14; for (let i = 0; i < 8; i++) { const x = 64 + i * 128; for (let k = 0; k < 3; k++) { const a = (k * PI) / 3 + PI / 2; c.beginPath(); c.moveTo(x - cos(a) * 52, h / 2 - sin(a) * 52); c.lineTo(x + cos(a) * 52, h / 2 + sin(a) * 52); c.stroke(); } } }),
  'orb-violet': orb('#6a2c96', '#f3dcff', (c, w, h) => { c.lineWidth = 24; for (const y of [0.36, 0.5, 0.64]) { c.beginPath(); c.moveTo(0, h * y); c.lineTo(w, h * y); c.stroke(); } }),
  'orb-white': orb('#d9dde8', '#c02a26', (c, w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(32 + i * 64 + (j % 2) * 32, h * (0.36 + j * 0.14), 17, 0, 7); c.fill(); } }),
  // ---------- подарок на нитке ----------
  // футбольный мяч с тёмными звёздами вместо пятиугольников
  fball() {
    const g = new THREE.Group(), b = put(new THREE.Group(), [0, 1, 0], [0.35, 0.3, 0.1]), f = (1 + Math.sqrt(5)) / 2; g.add(b); add(b, sph(1, 64), std(0xf4efe4, { roughness: 0.45 }));
    for (const [x, y, z] of [[0, 1, f], [0, -1, f], [0, 1, -f], [0, -1, -f], [1, f, 0], [-1, f, 0], [1, -f, 0], [-1, -f, 0], [f, 0, 1], [-f, 0, 1], [f, 0, -1], [-f, 0, -1]]) { const n = V(x, y, z).normalize(), m = add(b, new THREE.SphereGeometry(1.01, 5, 6, 0, PI * 2, 0, 0.36), M.coal); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); }
    return g;
  },
  sack() {
    const g = new THREE.Group(), cloth = std(0xa5231d, { roughness: 0.95, side: THREE.DoubleSide });
    add(g, bumpy(lathe([[0, 0], [0.62, 0.01], [0.95, 0.25], [1.02, 0.62], [0.86, 1.05], [0.68, 1.3], [0.74, 1.42]], 96), 0.03, 6), cloth);
    add(g, cyl(0.7, 0.6, 0.02), std(0x2a0c0c, { roughness: 1 }), [0, 1.3, 0]);
    add(g, fur(0.76, 0.17), M.cream, [0, 1.44, 0], [PI / 2, 0, 0]);
    add(g, extr(starShape(0.32, 0.15), 0.1, 0.03), M.gold, [0, 0.62, 1.0], [-0.1, 0, 0]);
    add(g, new THREE.TorusGeometry(0.8, 0.035, 12, 80), M.gold, [0, 1.18, 0], [PI / 2, 0, 0]); return g;
  },
  fan() {
    const g = new THREE.Group();
    add(g, sph(0.72, 64), glossy(0x2b5b9e), [0, 1, -0.25], [0, 0, 0], [1, 1, 0.7]);
    add(g, tor(0.82, 0.13), M.snow, [0, 1, 0.12]); add(g, cyl(0.76, 0.76, 0.05), std(0x101a2c), [0, 1, 0.05], [PI / 2, 0, 0]);
    for (let i = 0; i < 4; i++) add(g, rbox(0.62, 0.26, 0.06, 0.11), M.steel, [cos(i * PI / 2) * 0.34, 1 + sin(i * PI / 2) * 0.34, 0.12], [0.35, 0.3, i * PI / 2]);
    add(g, sph(0.14), M.gold, [0, 1, 0.18]); return g;
  },
  // магнит полюсами вниз
  magnet() {
    const g = new THREE.Group(), red = glossy(0xb01a1a, { roughness: 0.25 }), arc = new THREE.TorusGeometry(0.62, 0.27, 28, 64, PI); arc.scale(1, 1, 1.05);
    add(g, arc, red, [0, 1.15, 0]);
    for (const k of [-1, 1]) { add(g, cyl(0.27, 0.27, 0.5, 40), red, [k * 0.62, 0.9, 0]); add(g, cyl(0.285, 0.285, 0.34, 40), M.steel, [k * 0.62, 0.48, 0]); add(g, tor(0.28, 0.035), M.gold, [k * 0.62, 0.66, 0], [PI / 2, 0, 0]); }
    add(g, extr(starShape(0.17, 0.08), 0.08, 0.02), M.gold, [0, 1.78, 0.27]); return g;
  },
  // ствол пушки дулом вверх: поворачивается вокруг середины картинки
  mortar() {
    const g = new THREE.Group();
    const t = tex(256, 256, (c, w, h) => { c.fillStyle = '#1f5a44'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9d9b8'; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) starAt(c, 16 + i * 32 + (j % 2) * 16, 34 + j * 62, 9); });
    add(g, lathe([[0, 0], [0.5, 0.04], [0.72, 0.26], [0.76, 0.6], [0.7, 1.2], [0.66, 1.72], [0.8, 1.8], [0.8, 2], [0.62, 2], [0.58, 1.5], [0, 1.5]], 72), glossy(0xffffff, { map: t }));
    add(g, cyl(0.6, 0.58, 0.02), std(0x120a0c, { roughness: 1 }), [0, 1.86, 0]);
    add(g, tor(0.78, 0.075), M.gold, [0, 1.9, 0], [PI / 2, 0, 0]); add(g, tor(0.77, 0.06), M.gold, [0, 0.52, 0], [PI / 2, 0, 0]); add(g, tor(0.72, 0.04), M.gold, [0, 1.12, 0], [PI / 2, 0, 0]); return g;
  },
  // ---------- защита ёлки ----------
  cannon() {
    const g = new THREE.Group();
    const t = tex(256, 256, (c, w, h) => { c.fillStyle = '#f5ead8'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8231c'; for (let i = 0; i < 4; i++) c.fillRect(0, i * 64, w, 32); });
    const b = put(new THREE.Group(), [0, 0.95, 0], [0, 0, -1.05]); g.add(b);
    add(b, lathe([[0, -0.7], [0.36, -0.66], [0.46, -0.4], [0.42, 0.1], [0.36, 1.0], [0.46, 1.06], [0.46, 1.24], [0.3, 1.24], [0.28, 0.9], [0, 0.9]], 64), glossy(0xffffff, { map: t }));
    add(b, tor(0.46, 0.06), M.gold, [0, -0.36, 0], [PI / 2, 0, 0]); add(b, tor(0.42, 0.06), M.gold, [0, 1.15, 0], [PI / 2, 0, 0]);
    add(g, rbox(1.3, 0.24, 0.6, 0.08), M.wood, [-0.1, 0.42, 0]);
    for (const k of [-1, 1]) { add(g, tor(0.42, 0.09), M.woodDark, [0.1, 0.48, k * 0.46]); for (let i = 0; i < 4; i++) add(g, rbox(0.08, 0.8, 0.06, 0.02), M.wood, [0.1, 0.48, k * 0.46], [0, 0, i * PI / 4]); add(g, sph(0.12), M.gold, [0.1, 0.48, k * 0.5]); }
    return g;
  },
  imp({ skin = 0x6f9e3c, cap = 0x7a2f8a, horns = false, scarf = false, big = false } = {}) {
    const g = new THREE.Group(), s = std(skin, { roughness: 0.55 }), eye = new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffc21a, emissiveIntensity: 0.55 });
    add(g, sph(0.62, 48), std(cap, { roughness: 0.9 }), [0, 0.55, 0], [0, 0, 0], [1, 0.95, 0.88]);
    for (const k of [-1, 1]) {
      add(g, sph(0.22, 24), M.woodDark, [k * 0.3, 0.1, 0.14], [0, 0, 0], [1, 0.6, 1.4]);
      add(g, new THREE.CapsuleGeometry(0.12, 0.4, 8, 16), s, [k * 0.68, 0.72, 0.22], [0.7, 0, k * 0.7]);
      const ear = add(g, new THREE.ConeGeometry(0.2, 0.85, 24), s, [k * 0.85, 1.5, 0], [0, 0, -k * 1.2]); ear.scale.z = 0.5;
      add(g, sph(0.17, 24), eye, [k * 0.24, 1.5, 0.52], [0, 0, 0], [1, 1.1, 0.6]); add(g, sph(0.07, 16), M.coal, [k * 0.21, 1.48, 0.62]);
      add(g, new THREE.CapsuleGeometry(0.045, 0.24, 6, 12), std(0x2c3517), [k * 0.25, 1.72, 0.52], [0, 0, PI / 2 - k * 0.45]);
      if (horns) add(g, sweep([[k * 0.35, 1.85, 0], [k * 0.62, 2.1, 0], [k * 0.58, 2.42, 0.05]], t => 0.13 * (1 - t) + 0.02, 24, 16), M.cream);
    }
    add(g, sph(0.62, 64), s, [0, 1.42, 0], [0, 0, 0], [1.06, 0.9, 0.94]); add(g, sph(0.13, 24), std(new THREE.Color(skin).multiplyScalar(0.8)), [0, 1.34, 0.62], [0, 0, 0], [1, 0.9, 1.2]);
    add(g, tor(0.24, 0.035, PI), M.coal, [0, 1.2, 0.52], [0.2, 0, PI]); for (const x of [-0.1, 0.1]) add(g, new THREE.ConeGeometry(0.045, 0.11, 8), M.cream, [x, 1.0 + (big ? 0.09 : 0.03), 0.58], [0, 0, 0]);
    if (!horns) { add(g, sweep([[0, 1.75, 0], [0, 2.1, 0], [0.28, 2.38, 0], [0.62, 2.3, 0.05]], t => 0.5 * (1 - t) ** 0.8 + 0.05, 50, 32), std(cap, { roughness: 0.9 })); add(g, sph(0.13), M.gold, [0.68, 2.25, 0.05]); }
    if (scarf) { add(g, tor(0.42, 0.12), M.gold, [0, 1.0, 0.04], [PI / 2, 0, 0]); add(g, rbox(0.7, 0.2, 0.08, 0.05), M.gold, [-0.72, 1.05, -0.1], [0, 0.4, 0.25]); }
    if (big) { add(g, tor(0.55, 0.09), M.steel, [0, 0.62, 0], [PI / 2, 0, 0], [1.13, 1, 1]); add(g, rbox(0.3, 0.26, 0.12, 0.04), M.gold, [0, 0.62, 0.6]); }
    return g;
  },
  'imp-fast': () => ITEMS.imp({ skin: 0xc9672c, cap: 0x23406e, scarf: true }),
  'imp-big': () => ITEMS.imp({ skin: 0x4f6fa8, cap: 0x4a2c1b, horns: true, big: true }),
});

// ---------- шахматы ----------
const FOOT = [[0, 0], [0.56, 0], [0.6, 0.1], [0.56, 0.2], [0.42, 0.28], [0.44, 0.36], [0.34, 0.44]];
const PIECE = {
  p: (g, m) => { add(g, lathe([...FOOT, [0.2, 0.7], [0.17, 0.92], [0.32, 1.0], [0.32, 1.06], [0, 1.1]]), m); add(g, sph(0.31), m, [0, 1.3, 0]); },
  r: (g, m) => { add(g, lathe([...FOOT, [0.3, 0.7], [0.28, 1.15], [0.44, 1.3], [0.44, 1.5], [0.28, 1.5], [0.28, 1.4], [0, 1.4]]), m); for (let i = 0; i < 5; i++) { const a = PI / 2 + (i / 5) * PI * 2; add(g, rbox(0.2, 0.24, 0.15, 0.03), m, [cos(a) * 0.36, 1.58, sin(a) * 0.36], [0, PI / 2 - a, 0]); } },
  n: (g, m, eye) => {
    add(g, lathe([...FOOT, [0.36, 0.5], [0, 0.52]]), m); const s = new THREE.Shape();
    s.moveTo(0.4, 0.4); s.bezierCurveTo(0.56, 0.95, 0.52, 1.45, 0.14, 1.72); s.lineTo(0.08, 1.95); s.lineTo(-0.1, 1.72); s.bezierCurveTo(-0.3, 1.62, -0.46, 1.4, -0.66, 1.18); s.bezierCurveTo(-0.76, 1.04, -0.66, 0.9, -0.5, 0.94); s.bezierCurveTo(-0.36, 1.0, -0.26, 1.06, -0.1, 1.02); s.bezierCurveTo(-0.1, 0.8, -0.42, 0.72, -0.4, 0.4); s.closePath();
    add(g, extr(s, 0.46, 0.12, 8), m); for (const k of [-1, 1]) add(g, sph(0.055, 16), eye, [-0.2, 1.38, k * 0.235]);
    for (let i = 0; i < 5; i++) add(g, sph(0.12, 20), m, [0.44 - i * i * 0.022 + (i > 2 ? 0 : 0.03), 0.8 + i * 0.22, 0], [0, 0, 0], [0.9, 1, 1.3]);
  },
  b: (g, m, eye) => { add(g, lathe([...FOOT, [0.2, 0.75], [0.17, 1.05], [0.34, 1.14], [0.2, 1.22], [0.3, 1.45], [0.22, 1.72], [0.06, 1.9], [0, 1.9]]), m); add(g, sph(0.1), m, [0, 1.96, 0]); add(g, rbox(0.34, 0.07, 0.3, 0.02), eye, [0.13, 1.62, 0.12], [0, 0, 0.85]); },
  q: (g, m, eye, gold) => { add(g, lathe([...FOOT, [0.22, 0.8], [0.18, 1.2], [0.38, 1.32], [0.22, 1.4], [0.3, 1.7], [0.44, 1.92], [0.3, 1.86], [0, 1.86]]), m); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; add(g, sph(0.085, 20), gold, [cos(a) * 0.42, 1.96, sin(a) * 0.42]); } add(g, sph(0.17), gold, [0, 2.0, 0]); },
  k: (g, m, eye, gold) => { add(g, lathe([...FOOT, [0.24, 0.8], [0.2, 1.25], [0.42, 1.38], [0.24, 1.47], [0.32, 1.8], [0.4, 2.02], [0.2, 2.12], [0, 2.14]]), m); add(g, rbox(0.13, 0.46, 0.13, 0.04), gold, [0, 2.34, 0]); add(g, rbox(0.38, 0.13, 0.13, 0.04), gold, [0, 2.38, 0]); },
};
const CH = { w: [0xefdcb8, 0x5a3423], b: [0x2c4a86, 0xdfe9ff] };
for (const c of ['w', 'b']) for (const t of 'prnbqk') ITEMS[`ch-${c}${t}`] = () => { const g = new THREE.Group(); PIECE[t](g, glossy(CH[c][0], { roughness: 0.32 }), std(CH[c][1]), M.gold); return g; };
export const FLAT = new Set(Object.keys(ITEMS).filter(n => /^orb-/.test(n)));
