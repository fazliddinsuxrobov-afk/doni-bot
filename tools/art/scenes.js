// Окна дома: в каждом комната со своей игрой. Готовые игры — горит свет, будущие — темно и лунный свет.
import * as THREE from '../../webapp/vendor/three.module.min.js';
import { ITEMS, M, std, glossy, glow, tex, add, put, G, V, rbox, extr, bow, lathe, sph, cyl, tor, sweep, bumpy, fur, starShape } from './items.js';
import { renderer, ENV, shoot, key } from './studio.js';
import { createShip } from '../../webapp/games/battleship/js/models.js';
import { PICTURES } from './pictures.js';
import { MORE } from './pictures-more.js';
import { NEW } from './pictures-new.js';
const { PI, sin, cos } = Math;

const plank = (a, b) => tex(512, 512, (c, w, h) => {
  for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(0, i * h / 6, w, h / 6); c.fillStyle = 'rgba(0,0,0,.35)'; c.fillRect(0, i * h / 6, w, 3); c.fillRect((i * 173) % w, i * h / 6, 3, h / 6); c.strokeStyle = 'rgba(0,0,0,.1)'; for (let k = 0; k < 5; k++) { c.beginPath(); const y = i * h / 6 + 12 + k * 14; c.moveTo(0, y); c.bezierCurveTo(w * .3, y + 7, w * .6, y - 7, w, y + 3); c.stroke(); } }
});
const wallpaper = (base, mark, kind) => tex(512, 512, (c, w, h) => {
  c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = mark; c.lineWidth = 4;
  if (kind === 'stripe') for (let i = 0; i < 8; i++) c.fillRect(i * 64, 0, 26, h);
  if (kind === 'dot') for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.beginPath(); c.arc(32 + i * 64, 32 + j * 64 , 7, 0, 7); c.fill(); }
  if (kind === 'fir') for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const x = 42 + i * 85 + (j % 2) * 42, y = 30 + j * 85; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 16, y + 30); c.lineTo(x - 16, y + 30); c.fill(); c.fillRect(x - 3, y + 30, 6, 8); }
  if (kind === 'grid') for (let i = 0; i <= 8; i++) { c.strokeRect(i * 64, -4, .1, h + 8); c.strokeRect(-4, i * 64, w + 8, .1); }
});
const label = (t, { bg = '#f3e6cf', fg = '#2a1a16', size = 150, w = 256, h = 256 } = {}) => tex(w, h, c => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = `${size}px "Dela Gothic One"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, w / 2, h / 2 + size * .04); });
const face = (parent, map, w, h, p, r = [0, 0, 0]) => add(parent, new THREE.PlaneGeometry(w, h), std(0xffffff, { map, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2 }), p, r);

// рама окна: арка сверху, снег на карнизе
const FW = 4.4, FH = 4.5;
function arch(w, h, rise) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - rise); s.quadraticCurveTo(w / 2, h, 0, h); s.quadraticCurveTo(-w / 2, h, -w / 2, h - rise); return s; }
function ledgeSnow(w, d, h, seed = 1) {
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0);
  for (let i = 0; i <= 40; i++) { const q = i / 40, e = Math.min(1, Math.min(q, 1 - q) * 9) ** .5; s.lineTo(-w / 2 + q * w, e * h * (.8 + .22 * sin(q * 9 + seed) + .1 * sin(q * 23 + seed * 3))); }
  s.lineTo(w / 2, 0); for (let i = 10; i >= 0; i--) { const q = i / 10; s.lineTo(-w / 2 + q * w, -.05 - .07 * Math.abs(sin(q * 14 + seed))); }
  return extr(s, d, .07, 5);
}
function frame(scene, W, H, rise, lit, seed) {
  const wood = std(lit ? 0x5a3423 : 0x33241f, { roughness: .75 }), snow = M.snow, t = .24;
  const o = arch(W + t * 2, H + t, rise + .05), hole = arch(W, H, rise); o.holes.push(hole);
  add(scene, extr(o, .5, .06, 4), wood, [0, 0, 0]);
  add(scene, rbox(W + .95, .2, .95, .05), wood, [0, -.1, .22]);
  add(scene, ledgeSnow(W + .85, .8, .26, seed), snow, [0, .02, .3]);
  const pts = []; for (let i = 0; i <= 24; i++) { const x = (i / 24 - .5) * (W * .86), q = Math.abs(x) / (W / 2); pts.push([x, H + t - rise * (1 - Math.sqrt(1 - q * .98)) * 1.02 + .02, .02]); }
  add(scene, bumpy(sweep(pts, t => .05 + .17 * Math.sqrt(sin(t * PI)) * (1 + .18 * sin(t * 17 + seed)), 90, 24), .02, 7), snow).scale.z = 1.5;
  for (let i = 0; i < 6; i++) { const x = -W * .42 + i * W * .168 + .12 * sin(i * 5 + seed), l = .16 + .2 * Math.abs(sin(i * 2.7 + seed)); add(scene, new THREE.ConeGeometry(.04, l, 10), glossy(0xbfdcf0), [x, -.22 - l / 2, .55], [PI, 0, 0]); }
}
function room(W, H, D, { wall = '#7a2f2a', mark = '#8a3b33', kind = 'stripe', open = false } = {}) {
  const g = new THREE.Group(), wp = wallpaper(wall, mark, kind), fl = plank('#8a5a34', '#7c4f2d');
  if (!open) {
    wp.repeat.set(1.6, 1.4); add(g, new THREE.PlaneGeometry(W * 1.8, H * 1.5), std(0xffffff, { map: wp, roughness: .9 }), [0, H * .6, -D]);
    for (const k of [-1, 1]) add(g, new THREE.PlaneGeometry(D * 1.2, H * 1.5), std(0xffffff, { map: wp, roughness: .9 }), [k * (W * .5 + .1), H * .6, -D / 2], [0, -k * PI / 2, 0]);
    add(g, rbox(W * 1.8, .3, .12, .03), M.cream, [0, .16, -D + .08]);
    fl.repeat.set(1.4, 1); add(g, new THREE.BoxGeometry(W * 1.8, .1, D * 1.3), std(0xffffff, { map: fl, roughness: .7 }), [0, -.05, -D / 2]);
  }
  return g;
}
const bulbsLine = (g, W, y, z, n, lit) => { const C = [0xffb347, 0xe0483a, 0x59b98a, 0x5f9be0]; const pts = []; for (let i = 0; i <= 20; i++) { const q = i / 20; pts.push([(q - .5) * W, y - .38 * sin(q * PI * 2) ** 2 * .8, z]); } add(g, sweep(pts, .016, 60, 6), M.coal); for (let i = 0; i < n; i++) { const q = (i + .5) / n; add(g, sph(.075, 16), lit ? glow(C[i % 4], 1.15) : glossy(new THREE.Color(C[i % 4]).multiplyScalar(.5)), [(q - .5) * W, y - .38 * sin(q * PI * 2) ** 2 * .8 - .09, z], [0, 0, 0], [1, 1.35, 1]).castShadow = false; } };

function windowShot(build, { lit = true, W = FW, H = FH, rise = 1.1, D = 3, w = 440, h = 470, look = {}, seed = 1, open = false, fov = 22 } = {}) {
  const s = new THREE.Scene(); s.environment = lit ? ENV.lit : ENV.dark; s.environmentIntensity = lit ? .36 : 1.5;
  renderer.toneMappingExposure = lit ? 1.05 : 1.15;
  const fr = new THREE.Group(), inside = room(W, H, D, { ...look, open }); s.add(fr, inside);
  frame(fr, W, H, rise, lit, seed); build(inside, s);
  if (lit) {
    const lamp = new THREE.PointLight(0xffb866, 34, 14, 1.8); lamp.position.set(-.5, H - .5, -.6); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.radius = 6; lamp.shadow.bias = -.002; lamp.shadow.normalBias = .03; s.add(lamp);
    const front = new THREE.SpotLight(0xffd9a8, 34, 20, .5, .8, 1.6); front.position.set(1.5, H * .8, 6.5); front.target.position.set(0, 1.5, -1.5); s.add(front, front.target);
  } else {
    const l = new THREE.PointLight(0x7392c4, 9, 12, 1.6); l.position.set(1, H - .8, -.4); s.add(l);
  }
  key(s, 0x7d9fd8, lit ? .8 : 1.9, [5, 7, 6], 6);
  const cam = new THREE.PerspectiveCamera(fov, w / h, .1, 80), T = 1.03, vh = (H + 1.45) * T, vw = (W + 1.15) * T, tan = Math.tan(fov * PI / 360);
  const dist = Math.max(vh / 2 / tan, vw / 2 / tan / (w / h));
  cam.position.set(0, H * .5 + .35, dist); cam.lookAt(0, H * .5 - .06, 0);
  // комната видна только в проёме: снимаем её отдельно, вырезаем по арке, сверху кладём раму
  const hole = new THREE.Scene(); hole.add(new THREE.Mesh(new THREE.ShapeGeometry(arch(W + .12, H + .06, rise), 40), new THREE.MeshBasicMaterial({ color: 0xffffff })));
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  fr.visible = false; g.drawImage(shoot(s, cam, w, h), 0, 0); fr.visible = true;
  g.globalCompositeOperation = 'destination-in'; g.drawImage(shoot(hole, cam, w, h), 0, 0);
  g.globalCompositeOperation = 'source-over'; inside.visible = false; g.drawImage(shoot(s, cam, w, h), 0, 0);
  return c.toDataURL('image/webp', .86);
}

// ---------- готовые игры ----------
const card = (map, back) => { const g = new THREE.Group(); add(g, rbox(1.25, 1.75, .08, .14), std(back ? 0x8c2620 : 0xf3e6cf, { roughness: .5 }), [0, .88, 0]); face(g, map, 1.05, 1.55, [0, .88, .045]); return g; };
const backTex = () => tex(256, 380, (c, w, h) => { c.fillStyle = '#8c2620'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9b44c'; c.lineWidth = 7; c.strokeRect(12, 12, w - 24, h - 24); c.lineWidth = 9; c.lineCap = 'round'; c.translate(w / 2, h / 2); for (let i = 0; i < 6; i++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 74); c.moveTo(0, 48); c.lineTo(16, 64); c.moveTo(0, 48); c.lineTo(-16, 64); c.stroke(); } });
const treeTex = () => tex(256, 380, (c, w, h) => { c.fillStyle = '#f3e6cf'; c.fillRect(0, 0, w, h); c.translate(w / 2, 70); c.fillStyle = '#1f6a49'; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, i * 55); c.lineTo(52 + i * 16, 100 + i * 58); c.lineTo(-52 - i * 16, 100 + i * 58); c.fill(); } c.fillStyle = '#7a4b2a'; c.fillRect(-12, 215, 24, 30); c.fillStyle = '#e9a52b'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, q = i % 2 ? 12 : 28; c.lineTo(cos(a) * q, sin(a) * q); } c.fill(); c.fillStyle = '#c22b22'; for (const [x, y] of [[-14, 78], [20, 130], [-32, 150], [8, 190], [48, 196]]) { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); } });
const block = (n, col, size = 1.25) => { const g = new THREE.Group(); add(g, rbox(size, size, size, .17), std(col, { roughness: .42 }), [0, size / 2, 0]); const t = tex(256, 256, c => { c.fillStyle = '#f7ecd9'; c.font = `${n > 99 ? 104 : n > 9 ? 138 : 178}px "Dela Gothic One"`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 128, 136); }); const m = add(g, new THREE.PlaneGeometry(size * .8, size * .8), std(0xffffff, { map: t, transparent: true }), [0, size / 2, size / 2 + .012]); m.castShadow = false; add(g, bumpy(sph(.5, 40), .03, 7), M.snow, [0, size + .0, 0], [0, 0, 0], [size * 1.02, .24, size * 1.02]); return g; };
const table = (g, w, y, d, z, c = 0x6b3f26) => { add(g, rbox(w, .16, d, .05), std(c, { roughness: .55 }), [0, y - .08, z]); for (const x of [-1, 1]) add(g, cyl(.1, .08, y, 20), std(c), [x * (w / 2 - .25), y / 2 - .1, z + d * .3]); };

function sea(g, z0, moon = true) {
  const geo = new THREE.PlaneGeometry(26, 14, 220, 120), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .1 * sin(x * 1.5 + y * .7) + .07 * sin(y * 2.6 - x * .8) + .035 * sin(x * 4.2 + y * 3.4)); }
  geo.computeVertexNormals();
  add(g, geo, std(0x174a70, { roughness: .24, clearcoat: .5, emissive: 0x0b2c4a, emissiveIntensity: .75 }), [0, .35, z0], [-PI / 2, 0, 0]).castShadow = false;
  const sky = tex(1024, 512, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#060913'); q.addColorStop(.7, '#16294a'); q.addColorStop(1, '#2d4870'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#e8eefc'; for (let i = 0; i < 170; i++) { c.globalAlpha = .3 + .7 * Math.abs(sin(i * 7)); c.beginPath(); c.arc((i * 397) % w, (i * 211) % (h * .8), .8 + (i % 3) * .6, 0, 7); c.fill(); } });
  add(g, new THREE.PlaneGeometry(30, 13), new THREE.MeshBasicMaterial({ map: sky }), [0, 6, z0 - 7]).castShadow = false;
  if (moon) add(g, sph(.72, 40), new THREE.MeshBasicMaterial({ color: 0xfbe9c6 }), [2.1, 4.55, z0 - 6.4]).castShadow = false;
}

export const SCENES = {
  'win-battleship': () => windowShot((g, s) => {
    sea(g, -3.2);
    const a = createShip(4); a.scale.setScalar(1.95); a.position.set(-.5, .3, -2.0); a.rotation.set(.03, .34, -.04); g.add(a);
    const b = createShip(3); b.scale.setScalar(.95); b.position.set(3.5, .4, -7.2); b.rotation.y = -.5; g.add(b);
    const l = new THREE.PointLight(0xffc27a, 34, 10, 1.7); l.position.set(-1.6, 3.6, 1.2); s.add(l);
  }, { W: 9.4, H: 4.6, rise: .9, D: 3, w: 900, h: 500, open: true, seed: 2 }),
  'win-memory': () => windowShot(g => {
    const b = backTex(), t = treeTex(); table(g, 4.1, 1.0, 1.7, -1.4);
    g.add(put(card(t), [-1.0, 1.0, -1.2], [-.12, .26, .03])); g.add(put(card(b, 1), [.12, 1.0, -1.75], [-.1, -.08, 0], 1.02)); g.add(put(card(t), [1.18, 1.0, -1.15], [-.12, -.3, -.03]));
    bulbsLine(g, 4.4, 4.0, -2.6, 9, true);
  }, { look: { wall: '#7d302a', mark: '#8c3b33', kind: 'stripe' }, seed: 1 }),
  'win-merge': () => windowShot(g => {
    g.add(put(block(8, 0x2b5b9e), [-1.0, 0, -1.5], [0, .22, 0])); g.add(put(block(16, 0x2a7a55), [.62, 0, -1.25], [0, -.16, 0])); g.add(put(block(64, 0xb8271f), [-.2, 1.3, -1.5], [0, .06, .02]));
    g.add(put(ITEMS.snowman(), [1.45, 0, -2.4], [0, -.45, 0], .82)); g.add(put(block(2, 0x7a5a86, .62), [-1.62, 0, -.55], [0, .5, 0]));
  }, { look: { wall: '#2c4a5c', mark: '#355769', kind: 'dot' }, seed: 5 }),
  'win-flyer': () => windowShot((g, s) => {
    sea(g, -5, false); add(g, bumpy(new THREE.PlaneGeometry(20, 12, 90, 60), .4, .6), M.snow, [0, .1, -5.5], [-PI / 2, 0, 0]);
    for (const [x, z, k] of [[-2.7, -6, .9], [3.4, -7, 1.1]]) g.add(put(ITEMS.tree({ lights: true }), [x, .2, z], [0, x, 0], k));
    const ice = glossy(0x8cc4e6, { roughness: .16 });
    add(g, bumpy(cyl(.42, .5, 1.5, 9), .05, 5), ice, [1.62, .7, -1.7]); add(g, bumpy(sph(.55, 40), .03, 6), M.snow, [1.62, 1.45, -1.7], [0, 0, 0], [1, .36, 1]);
    add(g, bumpy(cyl(.5, .42, 1.4, 9), .05, 5), ice, [1.62, 4.35, -1.7]); for (let i = 0; i < 5; i++) add(g, new THREE.ConeGeometry(.12, .4 + .3 * (i % 2), 12), ice, [1.3 + i * .16, 3.5 - (i % 2) * .1, -1.6], [PI, 0, 0]);
    g.add(put(ITEMS.snowman({ hat: 'prop' }), [-.55, 1.25, -1.3], [.1, .62, -.3], .94));
    for (let i = 0; i < 26; i++) add(g, sph(.035 + .02 * (i % 3), 10), M.snow, [-2 + (i * 1.37) % 4, .4 + (i * .83) % 3.8, -2.6 + (i * .61) % 2.4]).castShadow = false;
  }, { open: true, seed: 8 }),
  'win-sudoku': () => windowShot(g => {
    const b = new THREE.Group(), nums = [5, 3, '', '', 7, 1, 9, '', 6]; add(b, rbox(3.3, 3.3, .3, .12), std(0x5a3423, { roughness: .5 }), [0, 1.65, -.12]);
    nums.forEach((n, i) => { const x = (i % 3 - 1) * 1.03, y = 1.65 + (1 - (i / 3 | 0)) * 1.03; add(b, rbox(.95, .95, .2, .1), std(n === '' ? 0x3c2219 : i === 5 ? 0xe9a52b : 0xf3e6cf, { roughness: .5 }), [x, y, n === '' ? -.02 : .1]); if (n !== '') face(b, label(n, { bg: i === 5 ? '#e9a52b' : '#f3e6cf', size: 180 }), .72, .72, [x, y, .205]); });
    g.add(put(b, [-.1, .14, -1.55], [-.2, .16, 0], .98)); 
    const c = put(new THREE.Group(), [1.45, 0, -.5], [0, -.5, 0], .8); add(c, rbox(.95, .95, .2, .1), std(0xf3e6cf), [0, .48, 0], [-.25, 0, 0]); face(c, label(8, { size: 180 }), .7, .7, [0, .5, .13], [-.25, 0, 0]); g.add(c);
  }, { look: { wall: '#2b5641', mark: '#33634c', kind: 'grid' }, seed: 3 }),
  'win-rps': () => windowShot(g => {
    g.add(put(ITEMS.santa(), [0, 1.5, -2.0], [.03, 0, 0], 1.2)); table(g, 8.6, 1.15, 1.6, -.95);
    g.add(put(ITEMS.rock(), [-2.75, 1.14, -.85], [0, .4, 0], .98)); g.add(put(ITEMS.paper(), [2.85, 1.13, -.95], [0, -.4, 0], 1.02)); g.add(put(ITEMS.scissors(), [1.45, 1.22, -.35], [-1.1, 0, .7], .78));
    g.add(put(ITEMS.mitten({ color: 0xb8271f }), [-1.25, 1.1, -.75], [-.1, .2, .25], .62)); bulbsLine(g, 9.2, 4.15, -2.6, 17, true);
  }, { W: 9.4, H: 4.6, rise: .9, w: 900, h: 500, look: { wall: '#7a4d1e', mark: '#865828', kind: 'fir' }, seed: 6 }),
};

// ---------- будущие игры: тёмные окна ----------
// OPEN — уже готовые игры из этого списка: те же комнаты, но с включённым светом
const OPEN = new Set(['bubbles', 'rope', 'jigsaw', 'defense', 'chess', 'words', 'alias', 'whoami', 'draw30', 'shop', 'life', 'soccer', 'drawduel']);
const WIDE = new Set(['chess']);
const soon = (build, look, seed) => id => windowShot(build, WIDE.has(id.slice(4)) ? { W: 9.4, H: 4.6, rise: .9, w: 900, h: 500, look, seed } : OPEN.has(id.slice(4)) ? { look, seed } : { lit: false, w: 300, h: 320, look, seed });
const puzzle = () => { const s = new THREE.Shape(), k = .28; s.moveTo(-.7, -.7); s.lineTo(-.2, -.7); s.absarc(0, -.62, .22, PI * 1.15, PI * -.15, true); s.lineTo(.7, -.7); s.lineTo(.7, -.2); s.absarc(.85, 0, k * .85, -PI * .7, PI * .7, false); s.lineTo(.7, .7); s.lineTo(.2, .7); s.absarc(0, .85, k * .85, -PI * .2, PI * 1.2, false); s.lineTo(-.7, .7); s.closePath(); return extr(s, .34, .06, 4); };
Object.assign(SCENES, {
  'win-bubbles': soon(g => { [[-1, 0, -1.4, 0xb8271f], [.1, 0, -1.1, 0x2b5b9e], [1.15, 0, -1.5, 0xe9a52b], [-.45, 1.25, -1.4, 0x2a7a55], [.68, 1.25, -1.35, 0xb8271f], [.1, 2.4, -1.4, 0xe9a52b]].forEach(([x, y, z, c]) => g.add(put(ITEMS.ball({ color: c, band: false }), [x, y, z], [0, 0, .2 * x], .68))); }, { wall: '#5a2a44', mark: '#6b3552', kind: 'dot' }, 2),
  'win-rope': soon(g => { add(g, sweep([[-.1, 5, -1.4], [0, 3.6, -1.4], [.05, 2.6, -1.4]], .045, 30, 10), M.cream); g.add(put(ITEMS.gift(), [.05, .95, -1.4], [.05, .5, .12], .98)); g.add(put(ITEMS.scissors(), [1.45, 2.4, -1.0], [0, 0, 1.2], .8)); }, { wall: '#6b4326', mark: '#7a4f30', kind: 'stripe' }, 4),
  'win-jigsaw': soon(g => { add(g, puzzle(), std(0xb8271f), [-.75, 1.0, -1.4], [-.1, .3, .15], 1.1); add(g, puzzle(), std(0xe9a52b), [.95, 1.35, -1.2], [-.1, -.35, -.35], 1.05); add(g, puzzle(), std(0x2b5b9e), [.1, 2.85, -1.6], [0, 0, .5], .95); }, { wall: '#2c4a5c', mark: '#355769', kind: 'grid' }, 5),
  'win-defense': soon(g => { g.add(put(ITEMS.tree({ lights: false }), [0, 0, -1.9], [0, .4, 0], 1.35)); for (const k of [-1, 1]) { add(g, cyl(.42, .5, 1.5, 24), M.woodDark, [k * 1.4, .75, -.95]); add(g, cyl(.56, .5, .24, 24), M.wood, [k * 1.4, 1.6, -.95]); for (let i = 0; i < 8; i++) add(g, rbox(.18, .26, .14, .03), M.wood, [k * 1.4 + cos(i * PI / 4) * .48, 1.84, -.95 + sin(i * PI / 4) * .48], [0, -i * PI / 4 + PI / 2, 0]); add(g, sph(.24, 24), M.snow, [k * 1.4, 1.92, -.95]); } }, { wall: '#2b5641', mark: '#33634c', kind: 'fir' }, 7),
  'win-chess': soon(g => { const L = [[0, 0], [.52, 0], [.54, .14], [.42, .24], [.44, .32], [.26, .5], [.19, 1.1], [.24, 1.4], [.38, 1.5], [.24, 1.58], [.36, 2.02], [.3, 2.12], [0, 2.2]]; const K = (c, p, s) => { const k = new THREE.Group(); add(k, lathe(L), glossy(c)); add(k, rbox(.11, .44, .11, .03), glossy(c), [0, 2.38, 0]); add(k, rbox(.32, .11, .11, .03), glossy(c), [0, 2.42, 0]); g.add(put(k, p, [0, .3, 0], s)); }; const P = (c, p) => { const k = new THREE.Group(); add(k, lathe([[0, 0], [.46, 0], [.48, .13], [.34, .24], [.18, .5], [.16, .85], [.3, .95], [0, 1]]), glossy(c)); add(k, sph(.29), glossy(c), [0, 1.18, 0]); g.add(put(k, p)); }; const t = tex(512, 512, (c, w) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { c.fillStyle = (i + j) % 2 ? '#3c2219' : '#d9c3a0'; c.fillRect(i * w / 8, j * w / 8, w / 8, w / 8); } }); if (WIDE.has('chess')) { for (const x of [-3.5, 3.5]) { add(g, rbox(6, .3, 6, .05), M.woodDark, [x, 0, -2.6]); add(g, new THREE.PlaneGeometry(6, 6), std(0xffffff, { map: t }), [x * .857, .155, -2.6], [-PI / 2, 0, 0]); } const I = (n, p, r, s) => g.add(put(ITEMS['ch-' + n](), p, [0, r, 0], s)); I('wn', [-2.6, .16, -1.2], .3, 1.25); I('wr', [-3.7, .16, -2.1], 0, 1.15); I('bq', [2.8, .16, -1.7], 0, 1.3); I('bn', [3.75, .16, -1.0], .5, 1.05); I('bp', [2.0, .16, -.75], 0, .95); I('wk', [-.75, .16, -1.6], 0, 1.4); I('bk', [1.1, .16, -2.1], 0, 1.35); I('wp', [.35, .16, -.7], 0, .95); return; } add(g, rbox(6, .3, 6, .05), M.woodDark, [0, 0, -2.6]); add(g, new THREE.PlaneGeometry(6, 6), std(0xffffff, { map: t }), [0, .16, -2.6], [-PI / 2, 0, 0]); K(0xe8d6b4, [-.62, .16, -1.5], 1.3); K(0x3a2430, [1.05, .16, -2.4], 1.2); P(0xe8d6b4, [1.0, .16, -.85]); }, { wall: '#4a4250', mark: '#554c5c', kind: 'stripe' }, 1),
  'win-soccer': soon(g => { const net = std(0xd9dfe8); add(g, sweep([[-1.7, 0, -2.4], [-1.7, 2.6, -2.4]], .07, 8, 12), net); add(g, sweep([[1.7, 0, -2.4], [1.7, 2.6, -2.4]], .07, 8, 12), net); add(g, sweep([[-1.7, 2.6, -2.4], [1.7, 2.6, -2.4]], .07, 8, 12), net); for (let i = 1; i < 10; i++) { add(g, cyl(.012, .012, 2.6, 6), net, [-1.7 + i * .34, 1.3, -2.55]); if (i < 8) add(g, cyl(.012, .012, 3.4, 6), net, [0, i * .33, -2.55], [0, 0, PI / 2]); } const b = new THREE.Group(); add(b, sph(.82, 64), std(0xf0ede6, { roughness: .5 })); const f = (1 + Math.sqrt(5)) / 2; for (const [x, y, z] of [[0, 1, f], [0, -1, f], [0, 1, -f], [0, -1, -f], [1, f, 0], [-1, f, 0], [1, -f, 0], [-1, -f, 0], [f, 0, 1], [-f, 0, 1], [f, 0, -1], [-f, 0, -1]]) { const n = V(x, y, z).normalize(), m = add(b, new THREE.SphereGeometry(.828, 5, 6, 0, PI * 2, 0, .36), M.coal); m.quaternion.setFromUnitVectors(V(0, 1, 0), n); } g.add(put(b, [.2, .84, -.95], [.3, .5, .2])); }, { wall: '#2b5641', mark: '#33634c', kind: 'stripe' }, 3),
  'win-drawduel': soon(g => { for (const k of [-1, 1]) add(g, cyl(.07, .07, 3.9, 14), M.wood, [k * .75, 1.8, -1.9], [.12, 0, k * -.14]); add(g, cyl(.07, .07, 3.6, 14), M.wood, [0, 1.7, -2.5], [-.2, 0, 0]); add(g, rbox(2.5, .14, .4, .04), M.wood, [0, 1.12, -1.6]); add(g, rbox(2.35, 1.85, .1, .03), std(0xf0e6d2), [0, 2.12, -1.72], [-.12, 0, 0]); face(g, treeTex(), 1.0, 1.5, [0, 2.12, -1.65], [-.12, 0, 0]); [0xb8271f, 0xe9a52b, 0x2b5b9e].forEach((c, i) => { add(g, cyl(.26, .23, .5, 24), M.steel, [-1.2 + i * .75, .25, -.6]); add(g, cyl(.23, .23, .03, 24), glossy(c), [-1.2 + i * .75, .5, -.6]); }); }, { wall: '#6a3a5a', mark: '#774666', kind: 'dot' }, 6),
  'win-draw30': soon(g => { const c = new THREE.Group(); add(c, cyl(1.1, 1.1, .5, 64), glossy(0xb8271f), [0, 0, 0], [PI / 2, 0, 0]); add(c, cyl(.95, .95, .06, 64), M.cream, [0, 0, .25], [PI / 2, 0, 0]); for (let i = 0; i < 12; i++) add(c, rbox(.07, i % 3 ? .12 : .24, .04, .01), M.coal, [sin(i * PI / 6) * .78, cos(i * PI / 6) * .78, .3], [0, 0, -i * PI / 6]); add(c, rbox(.1, .62, .05, .02), M.coal, [0, .28, .33]); add(c, rbox(.08, .5, .05, .02), M.red, [.2, -.08, .35], [0, 0, -1.9]); for (const k of [-1, 1]) { add(c, new THREE.SphereGeometry(.38, 32, 16, 0, PI * 2, 0, PI / 2), M.gold, [k * .72, .98, 0], [0, 0, -k * .6]); add(c, cyl(.07, .05, .5, 14), M.gold, [k * .7, -1.12, 0], [0, 0, k * .45]); } g.add(put(c, [-.45, 1.35, -1.5], [-.05, .25, 0])); const p = new THREE.Group(); add(p, cyl(.17, .17, 2.1, 6), std(0xe9a52b), [0, 1.35, 0]); add(p, new THREE.ConeGeometry(.17, .4, 6), M.cream, [0, .1, 0], [PI, 0, 0]); add(p, new THREE.ConeGeometry(.07, .16, 12), M.coal, [0, -.05, 0], [PI, 0, 0]); add(p, cyl(.18, .18, .2, 16), M.steel, [0, 2.45, 0]); add(p, cyl(.17, .17, .22, 16), std(0xc9655c), [0, 2.64, 0]); g.add(put(p, [1.35, .12, -.9], [0, 0, -.16])); }, { wall: '#6b5426', mark: '#7a6130', kind: 'grid' }, 8),
  'win-alias': soon(g => { const B = (c, p, s, k) => { const b = new THREE.Group(); add(b, rbox(2.0, 1.25, .4, .4), std(c, { roughness: .45 })); const t = new THREE.Shape(); t.moveTo(-.2, 0); t.lineTo(.3, 0); t.lineTo(-.25 * 1, -.5); t.closePath(); add(b, extr(t, .3, .05, 3), std(c, { roughness: .45 }), [k * .45, -.52, 0], [0, k < 0 ? 0 : PI, 0]); for (let i = -1; i < 2; i++) add(b, sph(.14, 24), M.cream, [i * .45, 0, .2], [0, 0, 0], [1, 1, .5]); g.add(put(b, p, [0, -k * .25, 0], s)); }; B(0x2b5b9e, [-.45, 2.6, -1.6], 1.15, -1); B(0xb8271f, [.65, 1.2, -1.1], 1.05, 1); }, { wall: '#2c3f5c', mark: '#364b6b', kind: 'dot' }, 2),
  'win-words': soon(g => { [0xe9a52b, 0xb8271f, 0xe9a52b, 0x2a7a55].forEach((c, i) => { const m = add(g, new THREE.TorusGeometry(.5, .17, 24, 60), glossy(c), [-1.25 + i * .84, 1.1 + i * .55, -1.4], [i % 2 ? 1.1 : .25, i % 2 ? .5 : -.2, .58]); m.scale.set(1.35, .95, 1); }); }, { wall: '#4c3a66', mark: '#594675', kind: 'stripe' }, 4),
  'win-whoami': soon(g => { g.add(put(ITEMS.snowman({ hat: 'none' }), [0, 0, -1.6], [0, .12, 0], 1.62)); const n = put(new THREE.Group(), [.1, 3.02, -.78], [-.16, .12, .06]); add(n, rbox(.72, .56, .03, .02), std(0xf2cf63)); face(n, label('?', { bg: '#f2cf63', size: 200 }), .5, .5, [0, 0, .02]); g.add(n); }, { wall: '#6e3327', mark: '#7c3e31', kind: 'fir' }, 5),
  'win-shop': soon(g => { table(g, 3.5, 1.35, 1.1, -1.5); add(g, rbox(3.4, 1.2, .12, .03), M.wood, [0, .7, -.98]); for (const k of [-1, 1]) add(g, cyl(.07, .07, 3.6, 14), M.wood, [k * 1.6, 1.8, -1.15]); for (let i = 0; i < 8; i++) { add(g, rbox(.45, .06, 1.4, .02), i % 2 ? M.cream : M.red, [-1.58 + i * .45, 3.45, -1.2], [.42, 0, 0]); add(g, cyl(.225, .225, .06, 24), i % 2 ? M.cream : M.red, [-1.58 + i * .45, 3.17, -.55], [PI / 2, 0, 0]); } g.add(put(ITEMS.gift(), [-1.0, 1.36, -1.4], [0, .4, 0], .52)); g.add(put(ITEMS.ball(), [0, 1.36, -1.3], [0, 0, 0], .5)); g.add(put(ITEMS.bell(), [1.0, 1.36, -1.3], [0, 0, 0], .56)); }, { wall: '#6b4326', mark: '#7a4f30', kind: 'dot' }, 7),
  'win-life': soon(g => { add(g, lathe([[0, 0], [.62, 0], [.82, 1.0], [.92, 1.0], [.92, 1.22], [.78, 1.22], [.74, 1.02], [0, 1.02]]), std(0xa8522e, { roughness: .85 }), [0, 0, -1.4]); add(g, sweep([[0, 1, -1.4], [.06, 1.8, -1.4], [-.05, 2.5, -1.35], [0, 3.0, -1.35]], .07, 40, 12), M.green); const leaf = (p, r, s) => { const m = add(g, sph(.55, 40), std(0x3f9a68, { roughness: .5 }), p, [r[0] + .95, r[1], r[2]], s); return m; }; leaf([.55, 2.5, -1.3], [0, .2, .5], [1.1, .16, .55]); leaf([-.6, 2.15, -1.3], [0, -.2, -.45], [1.1, .16, .55]); leaf([.32, 3.25, -1.3], [0, .2, .9], [.85, .15, .45]); leaf([-.3, 3.2, -1.3], [0, -.2, -.85], [.8, .15, .42]); g.add(put(ITEMS.star(), [0, 3.2, -1.2], [0, 0, 0], .0001)); }, { wall: '#3c5540', mark: '#48634c', kind: 'stripe' }, 3),
});

// ---------- дом: крыша с вывеской, карниз, вход, кирпич ----------
function ortho(w, h, W, cy, tilt = .16) { const H = W * h / w, c = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, .1, 100); c.position.set(0, cy + Math.sin(tilt) * 40, Math.cos(tilt) * 40); c.lookAt(0, cy, 0); return c; }
const png = (c, q = .88) => c.toDataURL('image/webp', q);
function roof(phase) {
  const s = new THREE.Scene(); s.environment = ENV.dark; s.environmentIntensity = 1.2; renderer.toneMappingExposure = 1.1;
  const slope = new THREE.Group(); slope.rotation.x = -.62; slope.position.set(0, 0, 0); s.add(slope);
  const cols = [0x2c1f2a, 0x33242f, 0x271b25, 0x3a2832].map(c => std(c, { roughness: .8 }));
  for (let r = 0; r < 8; r++) { const y = .22 + r * .44, half = 6.35 - y * .42; for (let i = -9; i <= 9; i++) { const x = i * .74 + (r % 2) * .37; if (Math.abs(x) > half + .3) continue; add(slope, rbox(.71, .62, .1, .09), cols[(i * 7 + r * 3 + 90) % 4], [Math.sign(x) * Math.min(Math.abs(x), half), y, -.02 * r], [.09, 0, 0]); } }
  const sn = new THREE.Shape(); sn.moveTo(-4.95, 3.75); sn.lineTo(4.95, 3.75);
  for (let i = 0; i <= 80; i++) { const q = i / 80, x = 5.55 - q * 11.1; sn.lineTo(x, 2.05 + .32 * sin(x * 1.25 + 1) + .2 * sin(x * 2.9) + .08 * sin(x * 7)); }
  sn.closePath(); add(slope, extr(sn, .42, .17, 6), M.snow, [0, 0, .08]);
  add(slope, ledgeSnow(11.4, .55, .3, 3), M.snow, [0, 3.6, .02]);
  // снег и сосульки по краю крыши
  add(s, rbox(13, .26, .5, .06), std(0x3a2620), [0, -.02, .16]); add(s, ledgeSnow(12.9, .62, .34, 5), M.snow, [0, .1, .24]);
  for (let i = 0; i < 24; i++) { const x = -6.1 + i * .53, l = .14 + .34 * Math.abs(sin(i * 2.31)); add(s, new THREE.ConeGeometry(.055, l, 10), glossy(0xa9cde8), [x, -.14 - l / 2, .34], [PI, 0, 0]); }
  // труба
  const ch = std(0xffffff, { map: tex(256, 256, (c, w, h) => { c.fillStyle = '#1b1215'; c.fillRect(0, 0, w, h); for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) { c.fillStyle = ['#5a2c26', '#63322a', '#4f2722'][(i * 5 + j * 2 + 10) % 3]; c.fillRect(i * 86 + (j % 2) * 43 + 3, j * 43 + 3, 80, 37); } }), roughness: .9 });
  add(s, new THREE.BoxGeometry(1.05, 1.9, .9), ch, [4.45, 3.1, -2.1]); add(s, rbox(1.3, .24, 1.15, .05), std(0x4f2722), [4.45, 4.1, -2.1]); add(s, bumpy(sph(.62, 40), .03, 6), M.snow, [4.45, 4.22, -2.1], [0, 0, 0], [1.05, .3, .95]);
  // вывеска
  const sg = new THREE.Group(); sg.position.set(-.35, 4.15, .1); sg.rotation.z = -.012; s.add(sg);
  for (const x of [-3.1, 0, 3.1]) add(sg, cyl(.07, .07, 2.6, 12), M.woodDark, [x, -1.5, -.35]);
  add(sg, rbox(8.7, 2.05, .3, .3), std(0x5c1c1a, { roughness: .5 }), [0, 0, -.1]); add(sg, rbox(8.2, 1.56, .3, .2), std(0x1d1013, { roughness: .8 }), [0, 0, -.04]);
  const T = tex(2048, 400, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; let z = 330; do { z -= 4; c.font = `${z}px "Dela Gothic One"`; } while (c.measureText('ИГРОТЕКА').width > w * .96); c.fillText('ИГРОТЕКА', w / 2, h / 2 + 10); });
  const pg = new THREE.PlaneGeometry(7.6, 7.6 * 400 / 2048);
  for (let i = 0; i < 16; i++) { const top = i === 15, m = top ? new THREE.MeshStandardMaterial({ color: 0xffd593, emissive: 0xffa63a, emissiveIntensity: .85, map: T, emissiveMap: T, alphaTest: .5 }) : std(0x9a4a1c, { map: T, alphaTest: .5 }); add(sg, pg, m, [0, -.02, .12 + i * .016]); }
  const n = 26, m = 5; const P = []; for (let i = 0; i < n; i++) { P.push([-4.2 + i * 8.4 / (n - 1), .9]); P.push([-4.2 + i * 8.4 / (n - 1), -.9]); } for (let j = 1; j < m; j++) { P.push([-4.2, -.9 + j * 1.8 / m]); P.push([4.2, -.9 + j * 1.8 / m]); }
  P.forEach(([x, y], i) => { const on = (Math.round((x + 4.2) / .336) + (y > 0 ? 0 : 1)) % 2 === phase; add(sg, sph(.075, 14), on ? glow(0xffbe5c, 2.4) : std(0x6b4520, { roughness: .3 }), [x, y, .1]).castShadow = false; });
  add(sg, ledgeSnow(8.6, .5, .3, 9), M.snow, [0, 1.0, -.08]);
  const l = new THREE.PointLight(0xffa94d, 26, 9, 1.7); l.position.set(-.35, 3.6, 2.4); s.add(l); const l2 = new THREE.PointLight(0xffa94d, 10, 7, 1.8); l2.position.set(-.35, 1.9, 2.6); s.add(l2);
  key(s, 0x8fb0ea, 1.7, [6, 10, 7], 9);
  const w = 1080, h = 560; return png(shoot(s, ortho(w, h, 12.55, 2.75), w, h));
}
function ledge() {
  const s = new THREE.Scene(); s.environment = ENV.dark; s.environmentIntensity = 1.3; renderer.toneMappingExposure = 1.1;
  add(s, rbox(13, .62, .5, .07), std(0x3a2620), [0, -.3, 0]); add(s, ledgeSnow(12.4, .8, .34, 7), M.snow, [0, .02, .1]);
  for (let i = 0; i < 22; i++) { const x = -6 + i * .57, l = .12 + .28 * Math.abs(sin(i * 1.93 + 1)); add(s, new THREE.ConeGeometry(.05, l, 10), glossy(0xa9cde8), [x, -.6 - l / 2, .2], [PI, 0, 0]); }
  key(s, 0x8fb0ea, 1.7, [4, 8, 7], 9); const w = 1080, h = 130; return png(shoot(s, ortho(w, h, 12.55, -.22), w, h));
}
function wreath() {
  const g = new THREE.Group(); add(g, bumpy(new THREE.TorusGeometry(.5, .17, 28, 160), .06, 17), M.pine);
  for (let i = 0; i < 9; i++) { const a = i * PI * 2 / 9 + .3; add(g, sph(.07, 16), i % 3 ? M.redGloss : M.gold, [cos(a) * .5, sin(a) * .5, .17]); } g.add(put(bow(M.red, .8), [0, -.52, .2], [.3, 0, 0])); return g;
}
function street() {
  const s = new THREE.Scene(); s.environment = ENV.dark; s.environmentIntensity = 1.1; renderer.toneMappingExposure = 1.1;
  // дверь
  const o = arch(3.1, 4.5, .9); o.holes.push(arch(2.4, 4.1, .75)); add(s, extr(o, .5, .06, 4), std(0x5a3423), [0, .3, 0]); add(s, new THREE.ShapeGeometry(arch(2.5, 4.15, .75)), std(0x7d2420, { roughness: .55 }), [0, .3, -.12]);
  for (const x of [-.55, .55]) for (const [y, h] of [[.55, 1.2], [2.0, 1.55]]) add(s, rbox(.86, h, .12, .06), std(0x8c2a25, { roughness: .5 }), [x, .3 + y + h / 2, -.06]);
  s.add(put(wreath(), [0, 3.15, .12])); add(s, sph(.09, 20), M.gold, [.93, 2.1, .12]);
  add(s, ledgeSnow(3.4, .7, .32, 4), M.snow, [0, 4.72, .12]);
  for (let i = 0; i < 2; i++) add(s, rbox(3.9 + i * .9, .3, 1 + i * .6, .06), std(0x4a4048), [0, .15 - i * .3, .5 + i * .3]);
  // фонари у двери
  for (const k of [-1, 1]) { const f = new THREE.Group(); add(f, rbox(.36, .5, .36, .04), glow(0xffb347, 1.3), [0, 0, 0]).castShadow = false; for (const [x, z] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) add(f, rbox(.05, .56, .05, .02), M.coal, [x, 0, z]); add(f, new THREE.ConeGeometry(.36, .26, 4), M.coal, [0, .4, 0], [0, PI / 4, 0]); add(f, rbox(.44, .06, .44, .02), M.coal, [0, -.3, 0]); add(f, sph(.2, 20), M.snow, [0, .5, 0], [0, 0, 0], [1.1, .4, 1.1]); s.add(put(f, [k * 2.15, 3.2, .35])); const l = new THREE.PointLight(0xffa94d, 15, 7, 1.7); l.position.set(k * 2.15, 3.1, 1.2); s.add(l); }
  s.add(put(ITEMS.tree(), [-4.35, -.35, .6], [0, .5, 0], 1.72)); s.add(put(ITEMS.snowman(), [4.1, -.3, 1.2], [0, -.35, 0], 1.32));
  s.add(put(ITEMS.gift(), [-2.75, -.45, 1.9], [0, .5, 0], .72)); s.add(put(ITEMS.gift({ box: 0x2a7a55, rib: 0xf3e6cf }), [-3.75, -.55, 2.4], [0, -.3, 0], .55));
  const L = new THREE.PointLight(0xffa94d, 12, 6, 1.7); L.position.set(-3.6, 1.2, 3.4); s.add(L);
  // сугробы
  const geo = new THREE.PlaneGeometry(18, 9, 180, 90), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .34 * sin(x * .8 + 1) * sin(y * .7) + .16 * sin(x * 2.1 + y) + .34 * Math.min(1, Math.abs(x) / 3.4) + .02 * sin(x * 13) * sin(y * 11)); } geo.computeVertexNormals();
  add(s, geo, M.snow, [0, -.5, 4.2], [-PI / 2, 0, 0]);
  key(s, 0x8fb0ea, 1.5, [6, 9, 8], 9);
  const w = 1080, h = 640; return png(shoot(s, ortho(w, h, 12.55, 2.0, .2), w, h));
}
function brick() {
  const W = 480, H = 288, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), bw = 80, bh = 36; g.fillStyle = '#130c0f'; g.fillRect(0, 0, W, H);
  let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < H / bh; j++) for (let i = 0; i < W / bw; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh, l = 11.5 + R() * 4.5, hue = 344 + R() * 20, sat = 20 + R() * 9; for (const X of [x, x - W]) { g.fillStyle = `hsl(${hue} ${sat}% ${l}%)`; g.beginPath(); g.roundRect(X + 2, y + 2, bw - 4, bh - 4, 3); g.fill(); g.fillStyle = `hsl(${hue} ${sat}% ${l + 4}%)`; g.fillRect(X + 4, y + 2, bw - 8, 1.6); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X + 4, y + bh - 5, bw - 8, 2.4); } }
  const d = g.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const n = (R() - .5) * 9; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); return c.toDataURL('image/webp', .8);
}
Object.assign(SCENES, { 'roof-a': () => roof(0), 'roof-b': () => roof(1), ledge, street, brick });

// ---------- «Летучий снеговик» ----------
function flyer(spin) {
  const s = new THREE.Scene(); s.environment = ENV.lit; s.environmentIntensity = .6; renderer.toneMappingExposure = 1.05;
  s.add(put(ITEMS.snowman({ hat: 'prop', spin }), [0, -1.22, 0], [0, .85, 0]));
  key(s, 0xffe2b8, 2.2, [-3, 5, 5], 3); const r = new THREE.DirectionalLight(0x86aef0, 2.4); r.position.set(4, 3, -4); s.add(r);
  const c = new THREE.PerspectiveCamera(18, 1, .1, 60); c.position.set(0, .7, 9.6); c.lookAt(0, 0, 0); return png(shoot(s, c, 256, 256, 3), .9);
}
// столб: ширина тела 74 единицы игры, картинка чуть шире из-за снега
function pillar(top) {
  const s = new THREE.Scene(); s.environment = ENV.lit; s.environmentIntensity = .5; renderer.toneMappingExposure = 1.05;
  const ice = std(0x86bfe8, { roughness: .16, clearcoat: 1, clearcoatRoughness: .1, emissive: 0x1d4a70, emissiveIntensity: .45 }), g = new THREE.Group(); s.add(g);
  const body = new THREE.CylinderGeometry(1, 1, 14, 10, 60), p = body.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 - .06 * Math.abs(sin(y * 1.9 + x * 2)) - .03 * Math.abs(sin(y * 5 + z * 3)); p.setXYZ(i, x * k, y, z * k); } const b2 = body.toNonIndexed(); b2.computeVertexNormals();
  add(g, b2, ice, [0, top ? 7 : -7, 0]);
  if (top) { for (let i = 0; i < 11; i++) { const x = -.86 + i * .172, l = .3 + .5 * Math.abs(sin(i * 2.4 + 1)); add(g, new THREE.ConeGeometry(.13, l, 12), ice, [x, -l / 2 + .04, .35 * cos(x * 1.4)], [PI, 0, 0]); } add(g, tor(.98, .09), M.snow, [0, .1, 0], [PI / 2, 0, 0]); }
  else { add(g, bumpy(sph(1.16, 64), .04, 4), M.snow, [0, .02, 0], [0, 0, 0], [1, .32, 1]); for (let i = 0; i < 7; i++) { const x = -.9 + i * .3, l = .04 + .22 * Math.abs(sin(i * 1.7)); add(g, new THREE.CapsuleGeometry(.19, l, 8, 14), M.snow, [x, -.12 - l / 2, Math.sqrt(Math.max(0, 1.04 - x * x)) * .95]); } }
  for (let i = 0; i < 9; i++) { const y = (top ? 1 : -1) * (1.3 + i * 1.35); const pts = []; for (let j = 0; j <= 12; j++) { const a = PI * j / 12; pts.push([-cos(a) * 1.03, y + (j / 12 - .5) * .7, sin(a) * 1.06]); } add(g, sweep(pts, .018, 40, 6), M.coal); [.2, .4, .6, .8].forEach((q, j) => { const a = PI * q; add(g, sph(.085, 16), glow([0xffb347, 0xe0483a, 0x59b98a, 0xffb347][(i + j) % 4], 1.3), [-cos(a) * 1.08, y + (q - .5) * .7 - .08, sin(a) * 1.1]).castShadow = false; }); }
  key(s, 0xe3ecff, 2.1, [-5, 6, 6], 9); const r = new THREE.DirectionalLight(0x86aef0, 2); r.position.set(5, 2, -3); s.add(r);
  // 200x1000: 1 = 80 px, край столба на 100 px от «открытого» конца
  const c = new THREE.OrthographicCamera(-1.25, 1.25, 6.25, -6.25, .1, 60); const cy = top ? 5 : -5; c.position.set(0, cy, 30); c.lookAt(0, cy, 0); return png(shoot(s, c, 200, 1000, 3), .86);
}
Object.assign(SCENES, { fly0: () => flyer(0), fly1: () => flyer(.8), fly2: () => flyer(1.6), fly3: () => flyer(2.4), 'ice-top': () => pillar(true), 'ice-bottom': () => pillar(false) });

// корабль для итогов боя
const shipShot = sunk => () => {
  const s = new THREE.Scene(); s.environment = ENV.lit; s.environmentIntensity = .7; renderer.toneMappingExposure = 1.05;
  const a = createShip(4); a.rotation.set(0, .6, 0); const g = new THREE.Group(); g.add(a); g.position.y = sunk ? -.35 : .05; g.rotation.set(.1, 0, sunk ? .42 : 0); s.add(g);
  const w = new THREE.CylinderGeometry(2.2, 2.05, .3, 72, 1), t = new THREE.CircleGeometry(2.2, 72), sea = std(0x1d5a86, { roughness: .2, clearcoat: .8 }); add(s, w, sea, [0, -.05, 0]); add(s, t, sea, [0, .102, 0], [-PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) add(s, tor(1 + i * .42, .022), M.snow, [0, .1, 0], [PI / 2, 0, 0], [1, .8, .5]);
  key(s, 0xffe2b8, 2.4, [-3, 6, 5], 4); const r = new THREE.DirectionalLight(0x86aef0, 2); r.position.set(4, 3, -4); s.add(r);
  const c = new THREE.PerspectiveCamera(20, 1, .1, 60); c.position.set(0, 4.6, 12.6); c.lookAt(0, .85, 0); return shoot(s, c, 256, 256, 3).toDataURL('image/webp', .9);
};
Object.assign(SCENES, { ship: shipShot(false), 'ship-sunk': shipShot(true) });
Object.assign(SCENES, PICTURES, Object.fromEntries(Object.entries({ ...MORE, ...NEW }).map(([id, f]) => [`pz-${id}`, f])));
