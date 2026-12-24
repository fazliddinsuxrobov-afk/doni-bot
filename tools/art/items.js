// Свои 3D-модельки для Игротеки. Каждая стоит на y=0, высота около 2.
import * as THREE from '../../webapp/vendor/three.module.min.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { PI, sin, cos } = Math;

// ---------- материалы ----------
export const std = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.62, ...o });
export const glossy = (color, o = {}) => std(color, { roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.12, ...o });
export const glow = (color, k = 2) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k });
export const M = {
  snow: std(0xeef3fa, { roughness: 0.95 }),
  red: std(0xb8271f, { roughness: 0.7 }), redGloss: glossy(0xb01a1a),
  pine: std(0x1c5a3c, { roughness: 0.85 }), green: std(0x2a7a55),
  gold: std(0xf0a828, { roughness: 0.3, metalness: 0.42 }),
  coal: std(0x1b1b22, { roughness: 0.5 }), felt: std(0x23232e, { roughness: 0.9 }),
  carrot: std(0xe8762a), wood: std(0x7a4b2a, { roughness: 0.8 }), woodDark: std(0x4a2c1b, { roughness: 0.85 }),
  cream: std(0xf3e6cf, { roughness: 0.75 }), steel: std(0xc4cedb, { roughness: 0.28, metalness: 0.45 }),
  skin: std(0xe9ae88, { roughness: 0.6 }), blue: std(0x2b5b9e), ice: glossy(0x9ecbe8, { transmission: 0, roughness: 0.12 }),
};

export function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}
export function add(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p); m.rotation.set(...r);
  Array.isArray(s) ? m.scale.set(...s) : m.scale.setScalar(s);
  m.castShadow = m.receiveShadow = true;
  parent.add(m); return m;
}
export const G = (...kids) => { const g = new THREE.Group(); kids.forEach(k => g.add(k)); return g; };
export function put(o, p = [0, 0, 0], r = [0, 0, 0], s = 1) { o.position.set(...p); o.rotation.set(...r); o.scale.setScalar(s); return o; }

// скруглённая коробка
export function rbox(w, h, d, r = 0.12) {
  const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r;
  s.absarc(x, y, r, 0, PI / 2); s.absarc(-x, y, r, PI / 2, PI); s.absarc(-x, -y, r, PI, PI * 1.5); s.absarc(x, -y, r, PI * 1.5, PI * 2);
  const b = Math.min(r, d / 2) * 0.8;
  const g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 5, curveSegments: 10 });
  g.translate(0, 0, -d / 2 + b); return g;
}
export function extr(shape, d, bevel = 0.08, seg = 6) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.4, bevelSegments: seg, curveSegments: 28 });
  g.translate(0, 0, -d / 2 + bevel); return g;
}
export const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
export const sph = (r, s = 48) => new THREE.SphereGeometry(r, s, s / 2);
export const cyl = (a, b, h, s = 48) => new THREE.CylinderGeometry(a, b, h, s);
export const tor = (R, r, arc = PI * 2) => new THREE.TorusGeometry(R, r, 20, 72, arc);

// труба переменной толщины вдоль кривой
export function sweep(points, radius, seg = 80, ring = 24) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => V(...p)));
  const fr = curve.computeFrenetFrames(seg, false), pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), R = typeof radius === 'function' ? radius(t) : radius;
    for (let j = 0; j <= ring; j++) {
      const a = (j / ring) * PI * 2, n = fr.normals[i].clone().multiplyScalar(cos(a)).addScaledVector(fr.binormals[i], sin(a));
      pos.push(c.x + n.x * R, c.y + n.y * R, c.z + n.z * R); uv.push(t, j / ring);
      if (i < seg && j < ring) { const k = i * (ring + 1) + j; idx.push(k, k + 1, k + ring + 1, k + 1, k + ring + 2, k + ring + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}
// лёгкий рельеф для меха и снега
export function bumpy(geo, amp, freq) {
  const p = geo.attributes.position, v = V(0, 0, 0), n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = (sin(v.x * freq + 1.3) * sin(v.y * freq * 1.1 + 0.4) * sin(v.z * freq * 0.9 + 2.1) + 0.5 * sin(v.x * freq * 2.3 + v.y * 3) * sin(v.z * freq * 2.1)) * amp;
    p.setXYZ(i, v.x + n.getX(i) * k, v.y + n.getY(i) * k, v.z + n.getZ(i) * k);
  }
  geo.computeVertexNormals(); return geo;
}
export const fur = (R, r, arc) => bumpy(new THREE.TorusGeometry(R, r, 32, 160, arc), r * 0.16, 9 / r * 0.35);

export function starShape(R = 1, r = 0.45, n = 5) {
  const s = new THREE.Shape();
  for (let i = 0; i < n * 2; i++) { const a = PI / 2 + (i * PI) / n, q = i % 2 ? r : R; s[i ? 'lineTo' : 'moveTo'](cos(a) * q, sin(a) * q); }
  s.closePath(); return s;
}
// гранёная звезда: середина выше краёв
export function gemStar(R, r, h, n = 5) {
  const pos = [], pt = i => { const a = PI / 2 + (i * PI) / n, q = i % 2 ? r : R; return [cos(a) * q, sin(a) * q, 0]; };
  for (let i = 0; i < n * 2; i++) { const a = pt(i), b = pt(i + 1); pos.push(0, 0, h, ...a, ...b, 0, 0, -h, ...b, ...a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}
export function bow(mat, s = 1) {
  const g = new THREE.Group();
  for (const k of [-1, 1]) {
    const loop = add(g, new THREE.TorusGeometry(0.26, 0.09, 16, 40), mat, [k * 0.3, 0.13, 0], [0.5, k * 0.35, k * 0.5]); loop.scale.set(1.15, 0.72, 1.5);
    add(g, sweep([[0, 0, 0.05], [k * 0.2, -0.05, 0.22], [k * 0.42, -0.02, 0.42]], t => 0.07 + t * 0.03, 20, 10), mat).scale.y = 0.5;
  }
  add(g, sph(0.14), mat, [0, 0.1, 0]);
  g.scale.setScalar(s); return g;
}

// ---------- предметы ----------
export const ITEMS = {
  star() {
    const g = new THREE.Group();
    add(g, gemStar(1.05, 0.5, 0.32), M.gold, [0, 1.02, 0]); return g;
  },
  cup() {
    const g = new THREE.Group();
    add(g, rbox(1.16, 0.36, 1.16, 0.08), M.woodDark, [0, 0.18, 0]);
    add(g, lathe([[0, 0.36], [0.46, 0.36], [0.46, 0.44], [0.2, 0.54], [0.12, 0.72], [0.2, 0.86], [0.52, 1.06], [0.7, 1.4], [0.76, 1.86], [0.82, 1.92], [0.76, 1.98], [0.68, 1.9], [0.6, 1.45], [0, 1.2]]), M.gold);
    for (const k of [-1, 1]) add(g, new THREE.TorusGeometry(0.33, 0.07, 14, 40, PI * 1.25), M.gold, [k * 0.76, 1.5, 0], [0, k > 0 ? 0 : PI, -PI * 0.62]);
    add(g, gemStar(0.27, 0.13, 0.14), M.redGloss, [0, 1.5, 0.7], [-0.2, 0, 0]);
    add(g, sph(0.62), M.snow, [0, 1.86, 0], [0, 0, 0], [1.1, 0.42, 1.1]); return g;
  },
  tree({ lights = true } = {}) {
    const g = new THREE.Group();
    add(g, cyl(0.16, 0.2, 0.4), M.wood, [0, 0.2, 0]);
    [[0.95, 0.3, 0.85], [0.76, 0.78, 0.78], [0.56, 1.22, 0.7], [0.36, 1.62, 0.6]].forEach(([R, y, h], k) => {
      const geo = lathe([[0, 0.06], [R * 0.7, 0.03], [R, 0], [R * 0.93, 0.08], [R * 0.55, h * 0.5], [0.05, h]], 96), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z) / R, a = Math.atan2(z, x);
        const w = 1 + 0.09 * q * cos(a * 9 + k), d = -0.07 * q * q * (1 + cos(a * 9 + k));
        p.setXYZ(i, x * w, p.getY(i) + d, z * w);
      }
      geo.computeVertexNormals();
      add(g, geo, M.pine, [0, y, 0]);
      const n = 7 - k;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + k * 0.7, col = [0xc22b22, 0xe9a52b, 0x3a73b8, 0xe8e2d4][(i + k) % 4];
        add(g, sph(0.085, 24), glossy(col), [cos(a) * R * 0.9, y + 0.02, sin(a) * R * 0.9]);
        if (lights) { const b = a + PI / n; add(g, sph(0.035, 12), glow(0xffc766, 3), [cos(b) * R * 0.66, y + h * 0.33, sin(b) * R * 0.66]).castShadow = false; }
      }
    });
    add(g, gemStar(0.27, 0.125, 0.09), new THREE.MeshStandardMaterial({ color: 0xffc34d, emissive: 0xff9d1c, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3 }), [0, 2.36, 0]);
    return g;
  },
  snowman({ hat = 'top', scarf = 0xb8271f, spin = 0 } = {}) {
    const g = new THREE.Group(), sc = std(scarf, { roughness: 0.9 });
    add(g, bumpy(sph(0.72, 64), 0.012, 9), M.snow, [0, 0.62, 0], [0, 0, 0], [1, 0.92, 1]);
    add(g, bumpy(sph(0.5, 64), 0.01, 10), M.snow, [0, 1.52, 0]);
    for (const k of [-1, 1]) {
      add(g, sph(0.062, 20), M.coal, [k * 0.17, 1.63, 0.455]);
      add(g, sph(0.1, 20), std(0xe58f86), [k * 0.3, 1.46, 0.37], [0, k * 0.6, 0], [1, 0.7, 0.3]);
      const arm = add(g, sweep([[k * 0.6, 0.85, 0.1], [k * 0.88, 1.05, 0.16], [k * 1.12, 1.32, 0.2]], 0.04, 20, 8), M.woodDark);
      add(arm, sweep([[k * 1.0, 1.18, 0.18], [k * 1.2, 1.2, 0.2]], 0.028, 8, 8), M.woodDark);
    }
    for (let i = 0; i < 5; i++) { const a = -0.62 + i * 0.31; add(g, sph(0.032, 14), M.coal, [sin(a) * 0.3, 1.38 - cos(a) * 0.05 + Math.abs(a) * 0.1, 0.475 - Math.abs(a) * 0.09]); }
    add(g, new THREE.ConeGeometry(0.075, 0.44, 24), M.carrot, [0.02, 1.53, 0.68], [PI / 2, 0, -0.1]);
    [0.98, 0.72, 0.45].forEach((y, i) => add(g, sph(0.062, 20), M.coal, [0, y, [0.6, 0.72, 0.69][i]]));
    add(g, tor(0.4, 0.12), sc, [0, 1.13, 0], [PI / 2, 0.08, 0]);
    add(g, rbox(0.24, 0.62, 0.1, 0.05), sc, [0.3, 0.82, 0.62], [-0.18, 0.35, 0.12]);
    if (hat === 'top') {
      add(g, cyl(0.52, 0.52, 0.06), M.felt, [0, 1.93, 0], [0.05, 0, -0.1]);
      add(g, cyl(0.36, 0.33, 0.5), M.felt, [0.03, 2.2, 0], [0.05, 0, -0.1]);
      add(g, cyl(0.352, 0.342, 0.12), M.red, [0.01, 2.03, 0], [0.05, 0, -0.1]);
    } else if (hat === 'prop') {
      add(g, new THREE.SphereGeometry(0.46, 48, 24, 0, PI * 2, 0, PI / 2), std(0x2b5b9e), [0, 1.72, 0]);
      add(g, tor(0.46, 0.06), std(0xe9a52b), [0, 1.73, 0], [PI / 2, 0, 0]);
      add(g, cyl(0.03, 0.03, 0.26), M.steel, [0, 2.28, 0]);
      const pr = new THREE.Group(); pr.position.set(0, 2.4, 0); pr.rotation.y = spin; g.add(pr);
      for (const k of [-1, 1]) add(pr, rbox(0.7, 0.2, 0.05, 0.09), std(k > 0 ? 0xb8271f : 0xe9a52b), [k * 0.38, 0, 0], [PI / 2 + k * 0.35, 0, 0]);
      add(g, sph(0.07), M.redGloss, [0, 2.42, 0]);
    }
    return g;
  },
  gift({ box = 0xa8231f, rib = 0xe9b44c } = {}) {
    const g = new THREE.Group(), a = std(box, { roughness: 0.5 }), b = std(rib, { roughness: 0.35, metalness: 0.3 });
    add(g, rbox(1.4, 1.05, 1.4, 0.07), a, [0, 0.53, 0]);
    add(g, rbox(1.54, 0.34, 1.54, 0.07), a, [0, 1.15, 0]);
    add(g, rbox(0.26, 1.07, 1.43, 0.03), b, [0, 0.53, 0]); add(g, rbox(1.43, 1.07, 0.26, 0.03), b, [0, 0.53, 0]);
    add(g, rbox(0.26, 0.37, 1.57, 0.03), b, [0, 1.15, 0]); add(g, rbox(1.57, 0.37, 0.26, 0.03), b, [0, 1.15, 0]);
    g.add(put(bow(b, 1.35), [0, 1.36, 0], [0, 0.2, 0])); return g;
  },
  ball({ color = 0xa9191c, band = true } = {}) {
    const g = new THREE.Group();
    add(g, sph(0.85, 96), glossy(color, { metalness: 0.35 }), [0, 0.85, 0]);
    if (band) {
      const t = tex(1024, 128, (c, w, h) => {
        c.fillStyle = '#e9b44c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff4dc'; c.lineWidth = 16; c.beginPath();
        for (let x = 0; x <= w; x += 4) c.lineTo(x, h / 2 + ((Math.abs(((x / 64) % 2) - 1) - 0.5) * 70)); c.stroke();
      });
      add(g, new THREE.SphereGeometry(0.862, 96, 32, 0, PI * 2, PI * 0.42, PI * 0.16), std(0xffffff, { map: t, roughness: 0.35, metalness: 0.25 }), [0, 0.85, 0]);
    }
    add(g, cyl(0.17, 0.19, 0.2), M.gold, [0, 1.76, 0]); add(g, tor(0.1, 0.025), M.gold, [0, 1.95, 0]); return g;
  },
  bell() {
    const g = new THREE.Group();
    add(g, lathe([[0, 1.72], [0.2, 1.7], [0.42, 1.52], [0.53, 1.2], [0.6, 0.8], [0.72, 0.52], [0.94, 0.3], [0.96, 0.22], [0.88, 0.2], [0.6, 0.42], [0, 0.5]]), M.gold);
    add(g, tor(0.66, 0.035), std(0xc98a22, { metalness: 0.4, roughness: 0.35 }), [0, 0.68, 0], [PI / 2, 0, 0]);
    add(g, sph(0.2), std(0xa8701c, { metalness: 0.4, roughness: 0.35 }), [0, 0.18, 0]);
    g.add(put(bow(M.red, 1.5), [0, 1.62, 0.12], [0.5, 0, 0])); return g;
  },
  sock() {
    const g = new THREE.Group(), s = new THREE.Shape();
    s.moveTo(-0.38, 1.6); s.lineTo(0.3, 1.6); s.lineTo(0.3, 0.85); s.bezierCurveTo(0.34, 0.62, 0.78, 0.66, 0.9, 0.36); s.bezierCurveTo(0.98, 0.08, 0.72, 0, 0.5, 0.04);
    s.lineTo(-0.12, 0.12); s.bezierCurveTo(-0.44, 0.18, -0.44, 0.46, -0.38, 0.72); s.closePath();
    add(g, extr(s, 0.52, 0.2, 8), M.red);
    add(g, sph(0.33), M.cream, [0.68, 0.33, 0], [0, 0, 0], [0.95, 0.9, 0.86]); add(g, sph(0.27), M.cream, [-0.24, 0.32, 0], [0, 0, 0], [0.9, 1, 1.02]);
    add(g, fur(0.3, 0.24), M.cream, [-0.04, 1.66, 0], [PI / 2, 0, 0], [1.05, 0.72, 1]); add(g, sph(0.34), M.cream, [-0.04, 1.72, 0], [0, 0, 0], [1, 0.5, 0.7]); return g;
  },
  flake() {
    const g = new THREE.Group(), m = glossy(0x9fd0f0, { roughness: 0.22 }), bar = (l, r = 0.075) => new THREE.CapsuleGeometry(r, l, 8, 16);
    const c = new THREE.Group(); c.position.y = 1.05; g.add(c);
    for (let i = 0; i < 6; i++) {
      const a = new THREE.Group(); a.rotation.z = (i * PI) / 3; c.add(a);
      add(a, bar(0.84), m, [0, 0.5, 0]);
      for (const k of [-1, 1]) { add(a, bar(0.24, 0.062), m, [k * 0.13, 0.8, 0], [0, 0, -k * 0.85]); add(a, bar(0.12, 0.055), m, [k * 0.09, 0.48, 0], [0, 0, -k * 0.85]); }
    }
    add(c, new THREE.CylinderGeometry(0.2, 0.2, 0.16, 6), m, [0, 0, 0], [PI / 2, 0, 0]); return g;
  },
  mitten({ color = 0x2a7a55 } = {}) {
    const g = new THREE.Group(), s = new THREE.Shape(), m = std(color, { roughness: 0.95 });
    s.moveTo(-0.42, 0.4); s.lineTo(0.42, 0.4); s.bezierCurveTo(0.56, 0.9, 0.56, 1.25, 0.44, 1.52); s.bezierCurveTo(0.28, 1.9, -0.28, 1.9, -0.44, 1.52); s.bezierCurveTo(-0.55, 1.2, -0.54, 0.9, -0.42, 0.4);
    add(g, extr(s, 0.6, 0.22, 8), m);
    add(g, new THREE.CapsuleGeometry(0.2, 0.42, 12, 24), m, [0.62, 0.98, 0], [0, 0, -0.62]);
    add(g, fur(0.36, 0.25), M.cream, [0, 0.3, 0], [PI / 2, 0, 0], [1, 0.72, 1]); add(g, sph(0.4), M.cream, [0, 0.26, 0], [0, 0, 0], [1, 0.5, 0.7]);
    add(g, extr(starShape(0.26, 0.12, 6), 0.08, 0.025), M.cream, [0, 1.18, 0.33]); return g;
  },
  cane() {
    const g = new THREE.Group();
    const t = tex(256, 256, (c, w, h) => { c.fillStyle = '#f5ead8'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8231c'; for (const o of [-h, 0, h]) { c.beginPath(); c.moveTo(0, o); c.lineTo(w * 0.5, o); c.lineTo(w * 1.5, o + h); c.lineTo(w, o + h); c.fill(); c.beginPath(); c.moveTo(-w, o); c.lineTo(-w * 0.5, o); c.lineTo(w * 0.5, o + h); c.lineTo(0, o + h); c.fill(); } });
    t.repeat.set(9, 1);
    const pts = [[0.32, 0.16, 0], [0.32, 0.6, 0], [0.32, 1.1, 0], [0.32, 1.42, 0]]; for (let i = 1; i <= 8; i++) { const a = (i / 8) * PI * 1.05; pts.push([-0.1 + cos(a) * 0.42, 1.44 + sin(a) * 0.46, 0]); }
    const m = glossy(0xffffff, { map: t });
    add(g, sweep(pts, 0.17, 160, 32), m); add(g, sph(0.17), std(0xb8231c), [0.32, 0.16, 0]); add(g, sph(0.17), std(0xf5ead8), [...pts.at(-1)]);
    g.add(put(bow(M.green, 0.95), [0.32, 0.92, 0.18], [0.4, 0, 0])); return g;
  },
  candle() {
    const g = new THREE.Group();
    add(g, lathe([[0, 0.1], [0.6, 0.1], [0.82, 0.24], [0.86, 0.22], [0.66, 0.02], [0, 0]]), M.gold); add(g, tor(0.2, 0.05), M.gold, [0.94, 0.24, 0]);
    add(g, lathe([[0.36, 0.08], [0.36, 1.3], [0.32, 1.36], [0.2, 1.3], [0, 1.28]]), std(0xf3e2c4, { emissive: 0xff9a3c, emissiveIntensity: 0.18 }));
    for (const [a, l] of [[0.4, 0.5], [1.5, 0.3], [2.4, 0.62], [4, 0.4]]) add(g, new THREE.CapsuleGeometry(0.06, l, 8, 12), M.cream, [sin(a) * 0.35, 1.28 - l / 2, cos(a) * 0.35]);
    add(g, cyl(0.02, 0.02, 0.18), M.coal, [0, 1.36, 0]);
    add(g, lathe([[0, 0], [0.1, 0.08], [0.15, 0.2], [0.11, 0.38], [0.04, 0.56], [0, 0.64]], 32), new THREE.MeshBasicMaterial({ color: 0xffb347 }), [0, 1.4, 0]).castShadow = false;
    add(g, lathe([[0, 0], [0.06, 0.06], [0.08, 0.14], [0.04, 0.28], [0, 0.34]], 24), new THREE.MeshBasicMaterial({ color: 0xfff3c8 }), [0, 1.42, 0.09]).castShadow = false;
    return g;
  },
  hat() {
    const g = new THREE.Group();
    add(g, sweep([[0, 0.25, 0], [0, 0.7, 0], [0.1, 1.2, 0], [0.45, 1.58, 0.05], [0.88, 1.52, 0.12], [1.08, 1.12, 0.18]], t => 0.76 * (1 - t) ** 0.72 + 0.07, 90, 48), M.red);
    add(g, fur(0.74, 0.21), M.cream, [0, 0.24, 0], [PI / 2, 0, 0]); add(g, bumpy(sph(0.25, 64), 0.03, 24), M.cream, [1.1, 0.92, 0.2]); return g;
  },
  // ---------- камень, ножницы, бумага ----------
  rock() {
    const g = new THREE.Group(), geo = new THREE.IcosahedronGeometry(0.95, 5), p = geo.attributes.position, v = V(0, 0, 0), col = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n = 0.12 * sin(v.x * 3.1 + 1) * cos(v.y * 2.7) + 0.09 * sin(v.z * 4.3 + v.x * 2) + 0.035 * sin(v.x * 11) * sin(v.y * 9) * sin(v.z * 10);
      v.multiplyScalar(0.95 + n); p.setXYZ(i, v.x * 1.12, v.y * 0.86, v.z);
    }
    geo.computeVertexNormals(); const N = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) { const s = N.getY(i) > 0.55 + 0.14 * sin(p.getX(i) * 6) * cos(p.getZ(i) * 5); const c = new THREE.Color(s ? 0xeef3fa : 0x6d6f7a); col.push(c.r, c.g, c.b); }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    add(g, geo, std(0xffffff, { vertexColors: true, roughness: 0.9, flatShading: true }), [0, 0.86, 0]); return g;
  },
  scissors() {
    const g = new THREE.Group(), c = new THREE.Group(); c.position.y = 0.95; g.add(c);
    for (const k of [-1, 1]) {
      const h = new THREE.Group(); h.rotation.z = k * 0.3; h.position.z = k * 0.045; c.add(h);
      const s = new THREE.Shape(); s.moveTo(-0.13, -0.15); s.lineTo(0.13, -0.15); s.lineTo(0.1 * (k > 0 ? 1 : -0.2), 1.25); s.lineTo(-0.1 * (k > 0 ? 0.2 : -1) * (k > 0 ? 1 : -1), 1.2); s.closePath();
      add(h, extr(s, 0.09, 0.02, 3), M.steel);
      add(h, sweep([[0, -0.1, 0], [k * 0.02, -0.3, 0], [k * 0.06, -0.46, 0]], 0.1, 16, 16), M.redGloss);
      const r = add(h, tor(0.27, 0.095), M.redGloss, [k * 0.14, -0.7, 0]); r.scale.set(0.9, 1.1, 1);
    }
    add(c, cyl(0.09, 0.09, 0.26), M.gold, [0, 0, 0], [PI / 2, 0, 0]); return g;
  },
  paper() {
    const g = new THREE.Group();
    const t = tex(512, 512, (c, w, h) => {
      c.fillStyle = '#1f6a49'; c.fillRect(0, 0, w, h); c.fillStyle = '#f3e6cf';
      const st = (x, y, R) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i * PI) / 5, q = i % 2 ? R * 0.45 : R; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.fill(); };
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) st(64 + i * 128, 64 + j * 128 + (i % 2) * 64, 26);
      c.fillStyle = '#e9b44c'; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.beginPath(); c.arc(i * 128, 100 + j * 128, 9, 0, 7); c.fill(); }
    });
    const seg = 90, W = 1.35, pos = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const q = i / seg; let y, z;
      if (q < 0.45) { y = 1.95 - (q / 0.45) * 1.55; z = 0.1 * sin((q / 0.45) * PI); }
      else { const a = ((q - 0.45) / 0.55) * PI * 4.4, R = 0.27 - a * 0.009; y = 0.4 - sin(a) * R * 1; z = 0.27 - cos(a) * R; }
      for (const k of [-1, 1]) { pos.push(k * W / 2, y, z); uv.push((k + 1) / 2, 1 - q * 1.9); }
      if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    add(g, geo, std(0xffffff, { map: t, side: THREE.DoubleSide, roughness: 0.45 })); return g;
  },
  'mitten-red': () => ITEMS.mitten({ color: 0xb8271f }),
  hut() {
    const g = new THREE.Group(), log = std(0x5a3423, { roughness: 0.85 });
    for (let i = 0; i < 6; i++) { add(g, cyl(0.13, 0.13, 1.9, 16), log, [0, 0.13 + i * 0.22, 0.6], [0, 0, PI / 2]); add(g, cyl(0.13, 0.13, 1.4, 16), log, [0.82, 0.13 + i * 0.22, 0], [PI / 2, 0, 0]); add(g, cyl(0.13, 0.13, 1.4, 16), log, [-0.82, 0.13 + i * 0.22, 0], [PI / 2, 0, 0]); }
    const w = new THREE.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff9a2e, emissiveIntensity: 1.1 });
    for (const x of [-0.45, 0.45]) { add(g, rbox(0.42, 0.44, 0.06, 0.03), M.cream, [x, 0.78, 0.73]); add(g, rbox(0.32, 0.34, 0.06, 0.02), w, [x, 0.78, 0.75]).castShadow = false; add(g, rbox(0.03, 0.34, 0.07, 0.01), M.cream, [x, 0.78, 0.76]); }
    add(g, rbox(0.3, 0.72, 0.07, 0.03), M.red, [0, 0.4, 0.73]);
    const s = new THREE.Shape(); s.moveTo(-1.02, 0); s.lineTo(1.02, 0); s.lineTo(0, 0.9); s.closePath(); add(g, extr(s, 1.4, 0.02, 2), log, [0, 1.36, 0]);
    for (const k of [-1, 1]) add(g, bumpy(rbox(1.56, 0.26, 1.75, 0.12), 0.03, 7), M.snow, [k * 0.56, 1.88, 0], [0, 0, -k * 0.72]);
    add(g, rbox(0.3, 0.7, 0.3, 0.03), std(0x4f2722), [0.55, 2.2, -0.2]); add(g, sph(0.2, 24), M.snow, [0.55, 2.56, -0.2], [0, 0, 0], [1, 0.45, 1]); return g;
  },
  // ---------- персонажи ----------
  santa() {
    const g = new THREE.Group();
    add(g, sph(0.98, 64), M.red, [0, -0.28, -0.1], [0, 0, 0], [1.1, 0.8, 0.85]);
    add(g, sph(0.62, 64), M.skin, [0, 1.02, 0]);
    const B = bumpy(sph(0.6, 96), 0.035, 13); add(g, B, M.cream, [0, 0.55, 0.18], [0, 0, 0], [1.12, 1.05, 0.8]);
    add(g, bumpy(sph(0.36, 64), 0.03, 14), M.cream, [0, 0.12, 0.34], [0, 0, 0], [1.1, 1, 0.8]);
    for (const k of [-1, 1]) {
      add(g, bumpy(sph(0.24, 48), 0.02, 18), M.cream, [k * 0.24, 0.83, 0.6], [0, 0, -k * 0.35], [1.35, 0.62, 0.7]);
      add(g, sph(0.058, 20), M.coal, [k * 0.21, 1.13, 0.575]);
      add(g, new THREE.CapsuleGeometry(0.05, 0.16, 8, 16), M.cream, [k * 0.22, 1.29, 0.56], [0, 0, PI / 2 + k * 0.22]);
      add(g, sph(0.13, 24), std(0xdd7f6a), [k * 0.38, 0.97, 0.46], [0, k * 0.6, 0], [1, 0.8, 0.4]);
    }
    add(g, sph(0.13, 32), std(0xd97f68), [0, 0.99, 0.66]);
    g.add(put(ITEMS.hat(), [0, 1.18, -0.05], [-0.12, 0, 0.04], 0.86)); return g;
  },
  queen() {
    const g = new THREE.Group(), hair = std(0xb9cbe6, { roughness: 0.45 }), pale = std(0xdfe3ee, { roughness: 0.55 }), ice = glossy(0x7fc0ee, { roughness: 0.12, emissive: 0x174a78, emissiveIntensity: 0.4 });
    add(g, sph(0.95, 64), std(0x2b4f8e, { roughness: 0.5 }), [0, -0.34, -0.05], [0, 0, 0], [1.02, 0.86, 0.82]);
    add(g, fur(0.56, 0.2), M.snow, [0, 0.33, 0], [PI / 2, 0, 0]);
    add(g, sph(0.72, 64), hair, [0, 0.98, -0.16], [0, 0, 0], [1, 1.06, 0.92]);
    for (const k of [-1, 1]) { add(g, sweep([[k * 0.52, 1.1, 0.1], [k * 0.72, 0.6, 0.22], [k * 0.52, 0.1, 0.5], [k * 0.56, -0.3, 0.62]], t => 0.2 * (1 - t * 0.55), 40, 20), hair); add(g, sph(0.062, 20), std(0x1d3f7a, { roughness: 0.25 }), [k * 0.2, 1.0, 0.56], [0, 0, 0], [1, 1.25, 1]); add(g, new THREE.CapsuleGeometry(0.022, 0.15, 6, 12), std(0x7f93b8), [k * 0.21, 1.17, 0.565], [0, 0, PI / 2 - k * 0.28]); add(g, sph(0.1, 20), std(0xc99ab0), [k * 0.34, 0.86, 0.46], [0, k * 0.6, 0], [1, 0.6, 0.4]); }
    add(g, sph(0.6, 64), pale, [0, 0.97, 0.03]); add(g, sph(0.055, 20), std(0xccb9c8), [0, 0.9, 0.635]); add(g, tor(0.08, 0.024, PI * 0.8), std(0xa84a66), [0, 0.8, 0.585], [0.25, 0, PI * 1.1]);
    for (let i = 0; i < 9; i++) { const a = -1.5 + i * 0.375, h = 0.34 + 0.4 * cos(a * 0.95) ** 2; add(g, new THREE.ConeGeometry(0.1, h, 6), ice, [sin(a) * 0.55, 1.45 + h / 2, cos(a) * 0.5 - 0.06], [cos(a) * 0.16, 0, -sin(a) * 0.2]); }
    add(g, tor(0.57, 0.055), M.steel, [0, 1.46, -0.04], [PI / 2, 0, 0]); add(g, sph(0.085, 20), ice, [0, 1.48, 0.55]); return g;
  },
  kid() {
    const g = new THREE.Group(), blue = std(0x2b5b9e, { roughness: 0.95 });
    add(g, sph(0.9, 64), std(0x8a3a22, { roughness: 0.9 }), [0, -0.3, -0.05], [0, 0, 0], [1.05, 0.78, 0.85]);
    add(g, sph(0.64, 64), M.skin, [0, 0.98, 0]);
    add(g, tor(0.46, 0.17), std(0xe9a52b, { roughness: 0.95 }), [0, 0.42, 0.02], [PI / 2, 0, 0]);
    add(g, new THREE.SphereGeometry(0.7, 64, 32, 0, PI * 2, 0, PI / 2), blue, [0, 1.12, -0.02], [-0.12, 0, 0], [1, 1.08, 1]);
    add(g, fur(0.67, 0.13), M.cream, [0, 1.16, -0.02], [PI / 2 - 0.12, 0, 0]); add(g, bumpy(sph(0.24, 64), 0.03, 24), M.cream, [0, 1.98, -0.1]);
    for (const k of [-1, 1]) { add(g, sph(0.066, 20), M.coal, [k * 0.21, 0.99, 0.595]); add(g, sph(0.12, 24), std(0xdd7f6a), [k * 0.36, 0.82, 0.5], [0, k * 0.6, 0], [1, 0.75, 0.4]); }
    add(g, sph(0.075, 24), std(0xe09a78), [0, 0.88, 0.65]);
    add(g, tor(0.13, 0.026, PI * 0.8), std(0x7a2f22), [0, 0.8, 0.59], [0.2, 0, PI * 1.1]); return g;
  },
};
