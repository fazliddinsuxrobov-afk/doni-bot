// 3D-модели: новогодние корабли, снежинки-промахи, обломки, подписи поля.
import * as THREE from '../../../vendor/three.module.min.js';

const V3 = THREE.Vector3;

// ---------- текстуры ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
const stripes = (a, b, n, diag) => canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = a; g.fillRect(0, 0, w, h);
  g.fillStyle = b;
  const step = h / n;
  for (let k = 0; k < n; k += 2) {
    if (diag) {
      g.beginPath();
      g.moveTo(0, k * step); g.lineTo(w, k * step - h * 0.5); g.lineTo(w, (k + 1) * step - h * 0.5); g.lineTo(0, (k + 1) * step);
      g.closePath(); g.fill();
      g.beginPath();
      g.moveTo(0, k * step + h); g.lineTo(w, k * step + h * 0.5); g.lineTo(w, (k + 1) * step + h * 0.5); g.lineTo(0, (k + 1) * step + h);
      g.closePath(); g.fill();
    } else g.fillRect(0, k * step, w, step);
  }
});

// ---------- материалы ----------
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.05, ...o });
const glow = (color, intensity = 1.5, o = {}) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.35, ...o });

export const MAT = {
  hull: std(0xd0213f, { roughness: 0.35, metalness: 0.2 }),
  snow: std(0xf7fbff, { roughness: 0.9, emissive: 0x16283f, emissiveIntensity: 0.35 }),
  deck: std(0xb88a5c, { roughness: 0.85 }),
  cabin: std(0xf1e7d0, { roughness: 0.55 }),
  roof: std(0x1f7a55, { roughness: 0.5 }),
  window: glow(0xffc35c, 1.6),
  metal: std(0x262d40, { roughness: 0.45, metalness: 0.5 }),
  funnel: std(0xffffff, { map: stripes('#f4f6fb', '#d0213f', 6, false), roughness: 0.45 }),
  cane: std(0xffffff, { map: stripes('#f4f6fb', '#d0213f', 8, true), roughness: 0.4 }),
  buoy: std(0xffffff, { map: stripes('#f4f6fb', '#e0303f', 4, false), roughness: 0.5 }),
  tree: std(0x1d8a55, { roughness: 0.7, emissive: 0x06341f, emissiveIntensity: 0.5, flatShading: true }),
  trunk: std(0x6b4423),
  gold: glow(0xffc93c, 1.8, { metalness: 0.4 }),
  giftR: std(0xe63946, { roughness: 0.5 }),
  giftG: std(0x2a9d8f, { roughness: 0.5 }),
  giftB: std(0x4361ee, { roughness: 0.5 }),
  ribbon: std(0xfff1c1, { roughness: 0.4, emissive: 0x3a2a00, emissiveIntensity: 0.4 }),
  flagR: std(0xe63946, { side: THREE.DoubleSide, emissive: 0x400000, emissiveIntensity: 0.5 }),
  flagG: std(0x2ec27e, { side: THREE.DoubleSide, emissive: 0x003d1a, emissiveIntensity: 0.5 }),
  flagY: std(0xffd166, { side: THREE.DoubleSide, emissive: 0x4a3400, emissiveIntensity: 0.5 }),
  flagB: std(0x4cc9f0, { side: THREE.DoubleSide, emissive: 0x00334a, emissiveIntensity: 0.5 }),
  bulbs: [glow(0xff3b5c, 2), glow(0xffd23f, 2), glow(0x3ef07f, 2), glow(0x4cc9f0, 2)],
  flake: new THREE.MeshBasicMaterial({ color: 0xd9f3ff }),
  debris: std(0x1b1b22, { roughness: 0.9, flatShading: true }),
};

// Мигание гирлянд и звёзд
export function animateMaterials(t) {
  MAT.bulbs.forEach((m, k) => {
    const s = 0.5 + 0.5 * Math.sin(t * 2.6 + k * 1.9);
    m.emissiveIntensity = 0.5 + 2.2 * s * s;
  });
  MAT.gold.emissiveIntensity = 1.5 + 0.5 * Math.sin(t * 1.7);
  MAT.window.emissiveIntensity = 1.45 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
}

// Обгоревшие версии материалов (для потопленных кораблей)
const charredCache = new Map();
function charredOf(mat) {
  if (!charredCache.has(mat)) {
    const c = mat.clone();
    c.color = mat.color.clone().lerp(new THREE.Color(0x15151a), 0.78);
    c.emissive = new THREE.Color(0x000000);
    c.emissiveIntensity = 0;
    c.roughness = 0.95;
    c.metalness = 0;
    charredCache.set(mat, c);
  }
  return charredCache.get(mat);
}

// ---------- геометрия ----------
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cone: new THREE.ConeGeometry(1, 1, 9),
  ball: new THREE.SphereGeometry(1, 10, 8),
  bulb: new THREE.SphereGeometry(1, 6, 5),
  torus: new THREE.TorusGeometry(1, 0.34, 8, 18),
  disc: new THREE.CircleGeometry(1, 14),
  flag: (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.04, 0, 0, 0.04, 0, 0, 0, -0.085, 0], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    return g;
  })(),
  star: (() => {
    const s = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? 0.42 : 1, a = Math.PI / 2 + (k * Math.PI) / 5;
      k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.08, bevelSegments: 1 });
    g.translate(0, 0, -0.175);
    return g;
  })(),
};

function hullShape(L, inset = 0) {
  const hl = L / 2 - 0.06 - inset, w = 0.29 - inset;
  const bs = Math.max(hl - 0.5, -hl + 0.12);
  const s = new THREE.Shape();
  s.moveTo(-hl, -w * 0.86);
  s.lineTo(bs, -w);
  s.bezierCurveTo(bs + (hl - bs) * 0.55, -w, hl - 0.02, -w * 0.35, hl, 0);
  s.bezierCurveTo(hl - 0.02, w * 0.35, bs + (hl - bs) * 0.55, w, bs, w);
  s.lineTo(-hl, w * 0.86);
  s.quadraticCurveTo(-hl - 0.09, 0, -hl, -w * 0.86);
  return s;
}

// Плоская фигура (XY) → лежит в XZ, выдавлена вверх
function flatExtrude(shape, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 12,
    bevelEnabled: !!bevel, bevelThickness: bevel || 0, bevelSize: bevel || 0, bevelSegments: 2,
  });
  g.rotateX(-Math.PI / 2);
  return g;
}

function hullGeometry(L) {
  const g = flatExtrude(hullShape(L), 0.3, 0.03);
  g.translate(0, -0.1, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < 0.02) {
      const k = THREE.MathUtils.clamp((y + 0.13) / 0.15, 0, 1);
      p.setZ(i, p.getZ(i) * (0.55 + 0.45 * k));
    }
  }
  g.computeVertexNormals();
  return g;
}

function rimGeometry(L) {
  const outer = hullShape(L, -0.01);
  outer.holes.push(hullShape(L, 0.045));
  const g = flatExtrude(outer, 0.035, 0.012);
  g.translate(0, 0.235, 0);
  return g;
}

function deckGeometry(L) {
  const g = flatExtrude(hullShape(L, 0.03), 0.02, 0);
  g.translate(0, 0.215, 0);
  return g;
}

// Склеиваем детали с одинаковым материалом в один меш → мало draw calls
function concat(list) {
  let n = 0;
  for (const g of list) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

class Parts {
  constructor() { this.list = []; }
  add(geo, mat, x, y, z, { r = [0, 0, 0], s = [1, 1, 1] } = {}) {
    const m = new THREE.Matrix4().compose(
      new V3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2])),
      new V3(s[0], s[1], s[2]),
    );
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m);
    this.list.push({ g, mat });
  }
  build() {
    const byMat = new Map();
    for (const { g, mat } of this.list) {
      if (!byMat.has(mat)) byMat.set(mat, []);
      byMat.get(mat).push(g);
    }
    return [...byMat].map(([mat, gs]) => ({ geometry: concat(gs), material: mat }));
  }
}

const D = 0.235; // высота палубы

function tree(P, x, z, h, base = D) {
  const k = h / 0.7;
  P.add(G.cyl, MAT.trunk, x, base + 0.05 * k, z, { s: [0.045 * k, 0.1 * k, 0.045 * k] });
  let top = base;
  for (let i = 0; i < 3; i++) {
    const r = (0.23 - i * 0.055) * k, hh = (0.28 - i * 0.035) * k;
    const y = base + 0.08 * k + i * 0.15 * k + hh / 2;
    P.add(G.cone, MAT.tree, x, y, z, { s: [r, hh, r], r: [0, i * 0.7, 0] });
    for (let j = 0; j < 4; j++) {
      const a = j * (Math.PI / 2) + i * 0.8;
      P.add(G.bulb, MAT.bulbs[(i + j) % 4], x + Math.cos(a) * r * 0.62, y - hh * 0.18, z + Math.sin(a) * r * 0.62, { s: [0.028 * k, 0.028 * k, 0.028 * k] });
    }
    top = y + hh / 2;
  }
  P.add(G.star, MAT.gold, x, top + 0.035 * k, z, { s: [0.06 * k, 0.06 * k, 0.06 * k] });
}

function gift(P, x, z, s, mat, rot = 0, base = D) {
  const y = base + s / 2;
  P.add(G.box, mat, x, y, z, { s: [s, s, s], r: [0, rot, 0] });
  P.add(G.box, MAT.ribbon, x, y, z, { s: [s * 1.04, s * 1.04, s * 0.22], r: [0, rot, 0] });
  P.add(G.box, MAT.ribbon, x, y, z, { s: [s * 0.22, s * 1.04, s * 1.04], r: [0, rot, 0] });
  P.add(G.ball, MAT.gold, x, y + s * 0.55, z, { s: [s * 0.16, s * 0.12, s * 0.16] });
}

function cabin(P, cx, len, w, h, y0 = D, windows = true) {
  P.add(G.box, MAT.cabin, cx, y0 + h / 2, 0, { s: [len, h, w] });
  P.add(G.box, MAT.roof, cx, y0 + h + 0.015, 0, { s: [len + 0.05, 0.03, w + 0.05] });
  P.add(G.box, MAT.snow, cx, y0 + h + 0.042, 0, { s: [len + 0.02, 0.03, w + 0.02] });
  if (!windows) return y0 + h + 0.03;
  const n = Math.max(1, Math.round(len / 0.17));
  for (let k = 0; k < n; k++) {
    const x = cx - len / 2 + (k + 0.5) * (len / n);
    for (const sz of [-1, 1]) P.add(G.box, MAT.window, x, y0 + h * 0.55, sz * (w / 2 + 0.004), { s: [Math.min(0.08, len / n * 0.55), h * 0.36, 0.012] });
  }
  P.add(G.box, MAT.window, cx + len / 2 + 0.004, y0 + h * 0.55, 0, { s: [0.012, h * 0.36, w * 0.55] });
  return y0 + h + 0.03;
}

function funnel(P, x, y0, h = 0.3, r = 0.07) {
  P.add(G.cyl, MAT.funnel, x, y0 + h / 2, 0, { s: [r, h, r] });
  P.add(G.cyl, MAT.metal, x, y0 + h + 0.015, 0, { s: [r * 1.12, 0.03, r * 1.12] });
  P.add(G.cyl, MAT.snow, x, y0 + h + 0.035, 0, { s: [r * 0.95, 0.015, r * 0.95] });
}

function mast(P, x, h, bowX, sternX) {
  P.add(G.cyl, MAT.cane, x, D + h / 2, 0, { s: [0.022, h, 0.022] });
  P.add(G.star, MAT.gold, x, D + h + 0.06, 0, { s: [0.075, 0.075, 0.075] });
  const top = new V3(x, D + h - 0.02, 0);
  const flags = [MAT.flagR, MAT.flagY, MAT.flagG, MAT.flagB];
  let f = 0;
  for (const end of [new V3(bowX, D + 0.08, 0), new V3(sternX, D + 0.08, 0)]) {
    const len = top.distanceTo(end), n = Math.max(3, Math.round(len / 0.11));
    const ang = Math.atan2(end.y - top.y, end.x - top.x);
    for (let k = 1; k < n; k++) {
      const p = top.clone().lerp(end, k / n);
      p.y -= Math.sin((Math.PI * k) / n) * 0.05;
      P.add(G.flag, flags[f++ % 4], p.x, p.y, 0, { r: [0, 0, ang + (end.x < x ? Math.PI : 0)] });
    }
  }
}

function lights(P, L) {
  const pts = hullShape(L, 0.022).getSpacedPoints(Math.max(10, Math.round(L * 13)));
  pts.pop();
  pts.forEach((p, k) => P.add(G.bulb, MAT.bulbs[k % 4], p.x, 0.292, -p.y, { s: [0.026, 0.026, 0.026] }));
}

function portholes(P, L) {
  const hl = L / 2 - 0.06;
  const n = Math.max(0, Math.round((L - 0.9) / 0.32));
  for (let k = 0; k < n; k++) {
    const x = -hl + 0.35 + k * ((2 * hl - 0.85) / Math.max(1, n - 1 || 1));
    for (const sz of [-1, 1]) P.add(G.disc, MAT.window, x, 0.1, sz * 0.322, { s: [0.035, 0.035, 1], r: [0, sz > 0 ? 0 : Math.PI, 0] });
  }
}

function buildShip(L) {
  const P = new Parts();
  P.add(hullGeometry(L), MAT.hull, 0, 0, 0);
  P.add(rimGeometry(L), MAT.snow, 0, 0, 0);
  P.add(deckGeometry(L), MAT.deck, 0, 0, 0);
  lights(P, L);
  portholes(P, L);
  const hl = L / 2 - 0.06;
  if (L === 1) {
    tree(P, 0.04, 0, 0.6);
    gift(P, -0.28, 0.09, 0.1, MAT.giftR, 0.4);
    gift(P, -0.3, -0.1, 0.08, MAT.giftG, -0.3);
  } else if (L === 2) {
    cabin(P, -0.3, 0.6, 0.36, 0.22);
    tree(P, 0.48, 0, 0.6);
    gift(P, -0.78, 0, 0.1, MAT.giftB, 0.5);
    P.add(G.torus, MAT.buoy, -0.3, D + 0.12, 0.185, { s: [0.05, 0.05, 0.05] });
  } else if (L === 3) {
    const top = cabin(P, -0.3, 0.9, 0.4, 0.25);
    cabin(P, -0.12, 0.42, 0.3, 0.16, top - 0.03);
    funnel(P, -0.6, top - 0.03, 0.26);
    mast(P, 0.3, 0.82, hl - 0.05, -hl + 0.05);
    tree(P, 0.95, 0, 0.6);
    gift(P, -1.15, 0.08, 0.11, MAT.giftR, 0.3);
    gift(P, -1.2, -0.1, 0.09, MAT.giftG, -0.4);
    for (const sz of [-1, 1]) P.add(G.torus, MAT.buoy, -0.42, D + 0.13, sz * 0.205, { s: [0.05, 0.05, 0.05] });
  } else {
    const t1 = cabin(P, -0.45, 1.3, 0.42, 0.27);
    const t2 = cabin(P, -0.32, 0.8, 0.34, 0.19, t1 - 0.03);
    cabin(P, -0.15, 0.36, 0.27, 0.15, t2 - 0.03);
    funnel(P, -0.92, t1 - 0.03, 0.32, 0.075);
    funnel(P, -0.62, t2 - 0.03, 0.3, 0.07);
    mast(P, 0.42, 1.12, hl - 0.05, -hl + 0.05);
    tree(P, 1.32, 0, 0.78);
    gift(P, -1.55, 0.1, 0.12, MAT.giftR, 0.2);
    gift(P, -1.6, -0.1, 0.1, MAT.giftB, -0.5);
    gift(P, -1.42, -0.02, 0.08, MAT.giftG, 0.9);
    for (const sz of [-1, 1]) P.add(G.torus, MAT.buoy, -0.2, D + 0.14, sz * 0.215, { s: [0.055, 0.055, 0.055] });
  }
  return P.build();
}

const templates = {};
export function createShip(len) {
  templates[len] ||= buildShip(len);
  const group = new THREE.Group();
  for (const { geometry, material } of templates[len]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.mat = material;
    group.add(mesh);
  }
  group.userData.len = len;
  return group;
}

export function setCharred(group, on) {
  group.traverse(o => { if (o.isMesh) o.material = on ? charredOf(o.userData.mat) : o.userData.mat; });
}

// Снежинка (метка промаха)
export function snowflakeGeometry() {
  const P = new Parts();
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3;
    P.add(G.box, MAT.flake, 0, 0, 0, { r: [0, a, 0], s: [1, 0.05, 0.075] });
    for (const sgn of [-1, 1]) for (const br of [-1, 1]) {
      const d = 0.3 * sgn;
      const bx = Math.cos(a) * d, bz = -Math.sin(a) * d;
      P.add(G.box, MAT.flake, bx + Math.cos(a + br * 0.9) * 0.07 * sgn, 0, bz - Math.sin(a + br * 0.9) * 0.07 * sgn, { r: [0, a + br * 0.9, 0], s: [0.18, 0.05, 0.05] });
    }
  }
  P.add(G.ball, MAT.flake, 0, 0, 0, { s: [0.09, 0.05, 0.09] });
  return P.build()[0].geometry;
}

// Обломки (попадание по неизвестному кораблю)
export function debrisGeometry() {
  const P = new Parts();
  P.add(G.box, MAT.debris, 0, 0.02, 0, { r: [0.3, 0.5, 0.2], s: [0.34, 0.08, 0.2] });
  P.add(G.box, MAT.debris, 0.12, 0.05, 0.08, { r: [0.8, 1.2, -0.4], s: [0.18, 0.06, 0.1] });
  P.add(G.box, MAT.debris, -0.1, 0.06, -0.1, { r: [-0.5, 2.1, 0.6], s: [0.06, 0.24, 0.06] });
  return P.build()[0].geometry;
}

// Подпись у края поля (буква или цифра)
export function labelSprite(text) {
  const tex = canvasTex(64, 64, (g, w, h) => {
    g.font = '700 38px Rubik, system-ui, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(120,210,255,0.9)'; g.shadowBlur = 10;
    g.fillStyle = 'rgba(225,244,255,0.95)';
    g.fillText(text, w / 2, h / 2 + 2);
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(0.55, 0.55, 1);
  return sp;
}

// Льдина с большой ёлкой и подарками (для меню)
export function createIsland() {
  const P = new Parts();
  const ice = new THREE.IcosahedronGeometry(1, 1);
  const p = ice.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + 0.18 * Math.sin(x * 5.1 + z * 3.3) + 0.1 * Math.sin(z * 7.7 - x * 2.2);
    p.setXYZ(i, x * n, y > 0 ? y * 0.35 : y * 0.9, z * n);
  }
  ice.computeVertexNormals();
  const iceMat = std(0xdff3ff, { roughness: 0.35, metalness: 0.05, flatShading: true, emissive: 0x1a3550, emissiveIntensity: 0.4 });
  P.add(ice, iceMat, 0, 0.05, 0, { s: [2.4, 1, 2.0] });
  P.add(ice, iceMat, 1.9, 0.0, 1.2, { s: [0.9, 0.7, 0.8], r: [0, 1.1, 0] });
  P.add(ice, iceMat, -1.7, -0.02, 1.0, { s: [0.7, 0.5, 0.6], r: [0, 2.3, 0] });
  tree(P, -0.2, -0.2, 2.6, 0.32);
  gift(P, 0.75, 0.45, 0.32, MAT.giftR, 0.4, 0.3);
  gift(P, 0.35, 0.85, 0.24, MAT.giftG, -0.3, 0.3);
  gift(P, 1.05, -0.15, 0.22, MAT.giftB, 0.9, 0.3);
  gift(P, -0.95, 0.55, 0.26, MAT.giftB, 0.2, 0.3);
  // снеговик
  P.add(G.ball, MAT.snow, -1.0, 0.5, -0.65, { s: [0.26, 0.26, 0.26] });
  P.add(G.ball, MAT.snow, -1.0, 0.86, -0.65, { s: [0.18, 0.18, 0.18] });
  P.add(G.ball, MAT.snow, -1.0, 1.12, -0.65, { s: [0.13, 0.13, 0.13] });
  P.add(G.cone, MAT.giftR, -0.88, 1.13, -0.62, { s: [0.03, 0.14, 0.03], r: [0, 0, -Math.PI / 2] });
  P.add(G.cyl, MAT.metal, -1.0, 1.27, -0.65, { s: [0.1, 0.03, 0.1] });
  P.add(G.cyl, MAT.metal, -1.0, 1.34, -0.65, { s: [0.07, 0.13, 0.07] });
  P.add(G.torus, MAT.giftR, -1.0, 1.0, -0.65, { s: [0.13, 0.13, 0.2], r: [Math.PI / 2, 0, 0] });
  const group = new THREE.Group();
  for (const { geometry, material } of P.build()) group.add(new THREE.Mesh(geometry, material));
  return group;
}
