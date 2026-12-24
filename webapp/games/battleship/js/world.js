// 3D-мир: ночное море с северным сиянием, снег, два поля, корабли, камера и эффекты.
import * as THREE from '../../../vendor/three.module.min.js';
import { createShip, setCharred, animateMaterials, snowflakeGeometry, debrisGeometry, labelSprite, createIsland, MAT } from './models.js';
import { FX } from './fx.js';
import { N, X, Y, cellsOf } from './logic.js';

const V3 = THREE.Vector3;
export const CENTER = { player: new V3(0, 0, 0), enemy: new V3(0, 0, -20) };
const HERO = new V3(-34, 0, -46);
const MOON = new V3(-0.32, 0.3, -1).normalize();
const rand = (a, b) => a + Math.random() * (b - a);
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const backOut = k => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };

// Волны: одни и те же в шейдере и в JS (чтобы корабли качались вместе с водой)
const WAVES = [[1, 0.3, 0.9, 0.035, 1.4], [-0.4, 1, 1.3, 0.025, 1.1], [0.7, 0.7, 2.1, 0.015, 2.3], [-0.9, 0.2, 3.7, 0.008, 2.9], [0.2, -1, 5.3, 0.005, 3.7]]
  .map(([dx, dz, f, a, s]) => { const l = Math.hypot(dx, dz); return [dx / l, dz / l, f, a, s]; });
function waveH(x, z, t) {
  let h = 0;
  for (const [dx, dz, f, a, s] of WAVES) h += a * Math.sin((dx * x + dz * z) * f + t * s);
  return h;
}
const WAVES_GLSL = WAVES.map(([dx, dz, f, a, s]) =>
  `W(vec2(${dx.toFixed(5)}, ${dz.toFixed(5)}), ${f.toFixed(3)}, ${a.toFixed(4)}, ${s.toFixed(3)})`).join('\n  ');

const COMMON = /* glsl */`
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}`;

const OCEAN_VS = /* glsl */`
varying vec3 vW;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const OCEAN_FS = /* glsl */`
uniform float uTime, uGrid, uFogD;
uniform vec3 uMoonDir, uSkyTop, uSkyHor, uDeep, uTile, uLine, uHitCol, uMissCol, uAimCol, uOkCol, uBadCol, uFogCol;
uniform vec4 uBoards;
uniform vec2 uActive;
uniform sampler2D uCells;
varying vec3 vW;
${COMMON}
#define W(d, f, a, s) { float ph = dot(d, p) * f + t * s; g += d * (cos(ph) * f * a); }
vec2 waveGrad(vec2 p, float t) {
  vec2 g = vec2(0.0);
  ${WAVES_GLSL}
  return g;
}
void board(vec2 p, vec2 c, float row, float act, inout vec3 col) {
  vec2 l = p - c + 5.0;
  vec2 e2 = min(l, 10.0 - l);
  float edge = min(e2.x, e2.y);
  if (edge < -1.2) return;
  float aa = fwidth(l.x) + fwidth(l.y);
  float frame = exp(-abs(edge) * 7.0) * 0.45 + (1.0 - smoothstep(0.0, aa + 0.02, abs(edge))) * 0.9;
  col += uLine * frame * uGrid * (0.45 + 0.55 * act);
  if (edge <= 0.0) return;
  vec2 cell = floor(l);
  vec2 f = fract(l);
  vec2 d = min(f, 1.0 - f);
  float line = 1.0 - smoothstep(0.0, aa * 0.8 + 0.012, min(d.x, d.y));
  vec4 s = texture2D(uCells, vec2((cell.x + 0.5) / 10.0, (cell.y + 0.5 + row * 10.0) / 20.0));
  float st = floor(s.r * 255.0 + 0.5);
  float hl = floor(s.g * 255.0 + 0.5);
  vec3 tint = uTile;
  float a = 0.12 + 0.08 * act;
  float r = length(f - 0.5);
  if (st == 1.0 || st == 3.0) { tint = uMissCol; a = st == 1.0 ? 0.42 : 0.3; }
  if (st == 2.0) { tint = uHitCol; a = 0.5 + 0.1 * sin(uTime * 3.0 + cell.x * 1.7 + cell.y); }
  float pulse = 0.5 + 0.5 * sin(uTime * 7.0);
  if (hl == 1.0) { tint = mix(tint, uAimCol, 0.85); a = 0.55 + 0.3 * pulse; }
  if (hl == 2.0) { tint = uOkCol; a = 0.6; }
  if (hl == 3.0) { tint = uBadCol; a = 0.6; }
  float cv = 0.8 + 0.2 * smoothstep(0.75, 0.15, r);
  col = mix(col, tint, a * uGrid * cv);
  if (hl == 4.0) col += uAimCol * (1.0 - smoothstep(0.0, 0.06, abs(r - 0.4))) * 0.9 * uGrid;
  col += uLine * line * (0.38 + 0.22 * act) * uGrid;
}
void main() {
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  vec2 g = waveGrad(vW.xz, uTime);
  vec2 q = vW.xz * 2.2 + vec2(uTime * 0.25, uTime * 0.17);
  float n0 = noise(q), nx = noise(q + vec2(0.15, 0.0)), nz = noise(q + vec2(0.0, 0.15));
  float detail = 0.05 * (1.0 - smoothstep(10.0, 40.0, dist));
  g += vec2(nx - n0, nz - n0) / 0.15 * detail;
  vec3 Nn = normalize(vec3(-g.x, 1.0, -g.y));
  float fres = 0.03 + 0.97 * pow(1.0 - max(dot(Nn, V), 0.0), 5.0);
  vec3 R = reflect(-V, Nn);
  vec3 sky = mix(uSkyHor, uSkyTop, smoothstep(0.0, 0.5, R.y));
  float m = max(dot(R, uMoonDir), 0.0);
  float patches = noise(vW.xz * 0.18 + vec2(uTime * 0.03, -uTime * 0.02)) * 0.6 + noise(vW.xz * 0.47 - uTime * 0.05) * 0.4;
  vec3 col = mix(uDeep * (0.7 + 0.6 * patches), sky, fres);
  col += vec3(0.5, 0.7, 1.0) * pow(max(dot(Nn, normalize(V + uMoonDir)), 0.0), 120.0) * 0.32;
  col += vec3(0.85, 0.92, 1.0) * (pow(m, 600.0) * 2.6 + pow(m, 60.0) * 0.12);
  board(vW.xz, uBoards.xy, 0.0, uActive.x, col);
  board(vW.xz, uBoards.zw, 1.0, uActive.y, col);
  float fog = 1.0 - exp(-pow(dist * uFogD, 1.6));
  float mf = max(dot(-V, uMoonDir), 0.0);
  vec3 haze = uFogCol + vec3(0.75, 0.85, 1.0) * (pow(mf, 220.0) * 0.45 + pow(mf, 10.0) * 0.07);
  col = mix(col, haze, fog);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SKY_VS = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;

const SKY_FS = /* glsl */`
uniform float uTime;
uniform vec3 uTop, uHor, uMoonDir, uAur1, uAur2;
varying vec3 vDir;
${COMMON}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uTop, smoothstep(-0.02, 0.55, h));
  float az = atan(d.z, d.x);
  float alt = smoothstep(0.04, 0.2, h) * (1.0 - smoothstep(0.32, 0.8, h));
  float wave = sin(az * 3.0 + uTime * 0.05 + sin(az * 7.0 - uTime * 0.11) * 0.7) * 0.5 + 0.5;
  float curtain = noise(vec2(az * 14.0 + sin(h * 9.0 + uTime * 0.2), uTime * 0.12));
  curtain = pow(curtain, 1.6) * (0.6 + 0.4 * noise(vec2(az * 40.0, h * 6.0 - uTime * 0.3)));
  float aur = alt * wave * curtain;
  col += mix(uAur1, uAur2, smoothstep(0.12, 0.5, h)) * aur * 1.9;
  vec3 sc = d * 170.0;
  vec3 cid = floor(sc);
  float hs = hash3(cid);
  if (hs > 0.993) {
    float sd = length(fract(sc) - 0.5);
    float tw = 0.55 + 0.45 * sin(uTime * (1.5 + hs * 3.0) + hs * 80.0);
    col += vec3(0.9, 0.95, 1.0) * smoothstep(0.32, 0.0, sd) * tw * smoothstep(0.02, 0.2, h) * (1.0 - aur);
  }
  float m = dot(d, uMoonDir);
  col += vec3(1.0, 0.96, 0.86) * smoothstep(0.99935, 0.9996, m) * 1.4;
  col += vec3(0.75, 0.85, 1.0) * (pow(max(m, 0.0), 220.0) * 0.45 + pow(max(m, 0.0), 10.0) * 0.07);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const SNOW_VS = /* glsl */`
attribute float aRnd;
uniform float uTime, uScale;
uniform vec3 uCenter;
varying float vA;
void main() {
  vec3 b = vec3(34.0, 15.0, 34.0);
  vec3 p = position;
  p.y = mod(p.y - uTime * (0.55 + aRnd * 0.6), b.y);
  p.x += sin(uTime * 0.6 + aRnd * 40.0) * 0.4 + uTime * 0.3;
  p.z += cos(uTime * 0.5 + aRnd * 30.0) * 0.3;
  p.xz = mod(p.xz - uCenter.xz + b.xz * 0.5, b.xz) - b.xz * 0.5 + uCenter.xz;
  p.y += uCenter.y - 1.0;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_PointSize = min(36.0, 0.09 * (0.6 + aRnd * 0.9) * uScale / max(0.1, -mv.z));
  vA = smoothstep(-0.8, 1.0, p.y) * (0.45 + 0.55 * aRnd) * smoothstep(0.8, 3.0, -mv.z);
  gl_Position = projectionMatrix * mv;
}`;
const SNOW_FS = /* glsl */`
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5);
  gl_FragColor = vec4(0.94, 0.97, 1.0, smoothstep(0.5, 0.1, d) * vA * 0.9);
  #include <colorspace_fragment>
}`;

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.dpr);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.94;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(38, 1, 0.1, 1500);
    this.camera.position.set(0, 20, 20);
    this.tmpCam = new THREE.PerspectiveCamera();
    this.insets = { top: 0, bottom: 0 };
    this.time = 0;
    this.grid = 0;
    this.gridTarget = 0;
    this.active = new THREE.Vector2(1, 1);
    this.poseCache = {};
    this.view = 'menu';
    this.cam = { pos: new V3(), target: new V3(), from: null, t: 1, dur: 1, arc: 0 };
    this.nextFirework = 2;
    this.menuFireworks = true;
    this.onBurst = null;
    this.onFrame = null;
    this.frames = [];

    const hemi = new THREE.HemisphereLight(0x9cbcff, 0x0b1a33, 0.95);
    const moon = new THREE.DirectionalLight(0xcfe0ff, 1.7);
    moon.position.copy(MOON).multiplyScalar(60);
    const warm = new THREE.DirectionalLight(0xffa860, 1.3);
    warm.position.set(30, 12, 40);
    this.scene.add(hemi, moon, warm, new THREE.AmbientLight(0x6080b0, 0.25));

    this.makeSky();
    this.makeOcean();
    this.makeSnow();
    this.makeBoards();
    this.makeMenuScene();
    this.fx = new FX(this.scene);
    this.fx.onBurst = p => this.onBurst?.(p);

    window.addEventListener('resize', () => this.resize());
    window.Telegram?.WebApp?.onEvent?.('viewportChanged', () => this.resize());
    this.resize();
    this.setView('menu', true);
    this.clock = new THREE.Clock();
    try { r.compile(this.scene, this.camera); } catch (e) { /* не страшно */ }
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  // ---------- построение ----------
  makeSky() {
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uTop: { value: new THREE.Color(0x030817) },
        uHor: { value: new THREE.Color(0x1b2a52) },
        uMoonDir: { value: MOON },
        uAur1: { value: new THREE.Color(0x22f0a0) },
        uAur2: { value: new THREE.Color(0x8a5cff) },
      },
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 24), this.skyMat);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.scene.add(this.sky);
  }

  makeOcean() {
    this.cellData = new Uint8Array(10 * 20 * 4);
    this.cellTex = new THREE.DataTexture(this.cellData, 10, 20, THREE.RGBAFormat);
    this.cellTex.magFilter = this.cellTex.minFilter = THREE.NearestFilter;
    this.cellTex.needsUpdate = true;
    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uGrid: { value: 0 }, uFogD: { value: 0.0065 },
        uMoonDir: { value: MOON },
        uSkyTop: { value: new THREE.Color(0x0a1a3a) }, uSkyHor: { value: new THREE.Color(0x24406e) },
        uDeep: { value: new THREE.Color(0x082a4c) }, uTile: { value: new THREE.Color(0x3aa6e0) },
        uLine: { value: new THREE.Color(0xffdca8) }, uHitCol: { value: new THREE.Color(0xff3045) },
        uMissCol: { value: new THREE.Color(0xc9ecff) }, uAimCol: { value: new THREE.Color(0xffd166) },
        uOkCol: { value: new THREE.Color(0x3ef07f) }, uBadCol: { value: new THREE.Color(0xff4d6d) },
        uFogCol: { value: new THREE.Color(0x1b2a52) },
        uBoards: { value: new THREE.Vector4(CENTER.player.x, CENTER.player.z, CENTER.enemy.x, CENTER.enemy.z) },
        uActive: { value: this.active },
        uCells: { value: this.cellTex },
      },
      vertexShader: OCEAN_VS, fragmentShader: OCEAN_FS,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), this.oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.renderOrder = -5;
    this.scene.add(ocean);
  }

  makeSnow() {
    const n = 1500, pos = new Float32Array(n * 3), rnd = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = Math.random() * 34; pos[i * 3 + 1] = Math.random() * 15; pos[i * 3 + 2] = Math.random() * 34;
      rnd[i] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 1));
    this.snowMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uScale: { value: 400 }, uCenter: { value: new V3() } },
      vertexShader: SNOW_VS, fragmentShader: SNOW_FS, transparent: true, depthWrite: false,
    });
    const snow = new THREE.Points(g, this.snowMat);
    snow.frustumCulled = false;
    snow.renderOrder = 5;
    this.scene.add(snow);
  }

  makeBoards() {
    this.sides = {};
    for (const side of ['player', 'enemy']) {
      const group = new THREE.Group();
      const labels = new THREE.Group();
      this.scene.add(group, labels);
      this.sides[side] = {
        side, row: side === 'player' ? 0 : 1, center: CENTER[side], group, labels,
        ships: [], shot: new Uint8Array(100), born: new Float32Array(100), hl: new Uint8Array(100), last: -1,
      };
    }
    this.flakes = new THREE.InstancedMesh(snowflakeGeometry(), MAT.flake, 220);
    this.flakes.count = 0;
    this.flakes.frustumCulled = false;
    this.debris = new THREE.InstancedMesh(debrisGeometry(), MAT.debris, 40);
    this.debris.count = 0;
    this.debris.frustumCulled = false;
    this.scene.add(this.flakes, this.debris);
    this.markers = [];
    this.setLetters('АБВГДЕЖЗИК'.split(''));
  }

  setLetters(letters) {
    for (const S of Object.values(this.sides)) {
      for (const sp of [...S.labels.children]) { sp.material.map.dispose(); sp.material.dispose(); S.labels.remove(sp); }
      const c = S.center;
      for (let k = 0; k < N; k++) {
        const a = labelSprite(letters[k]);
        a.position.set(c.x + k - 4.5, 0.25, c.z - 5.55);
        const b = labelSprite(String(k + 1));
        b.position.set(c.x - 5.6, 0.25, c.z + k - 4.5);
        S.labels.add(a, b);
      }
    }
  }

  makeMenuScene() {
    const g = this.menu = new THREE.Group();
    g.position.copy(HERO);
    const hero = createShip(4);
    hero.scale.setScalar(2.4);
    hero.rotation.order = 'YXZ';
    hero.rotation.y = -0.75;
    const island = createIsland();
    island.position.set(-6, 0, -7.5);
    island.scale.setScalar(1.6);
    g.add(hero, island);
    this.hero = hero;
    const spots = [[7, -9, 2.4], [-1, -16, 0.9], [12, -2, -0.6]];
    this.escorts = [createShip(3), createShip(2), createShip(1)].map((m, k) => {
      m.scale.setScalar(2);
      m.rotation.order = 'YXZ';
      const [x, z, ry] = spots[k];
      m.position.set(x, 0, z);
      m.rotation.y = ry;
      g.add(m);
      return { m, x, z, ph: k * 1.7 };
    });
    this.scene.add(g);
  }

  // ---------- размеры и камера ----------
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.applyOffset();
  }

  setInsets(top, bottom) {
    if (Math.abs(top - this.insets.top) < 1 && Math.abs(bottom - this.insets.bottom) < 1) return;
    this.insets = { top, bottom };
    this.applyOffset();
  }

  applyOffset() {
    const w = window.innerWidth, h = window.innerHeight;
    const { top, bottom } = this.insets;
    const yc = top + Math.max(80, h - top - bottom) / 2;
    const fullH = 2 * Math.max(yc, h - yc);
    this.camera.aspect = w / fullH;
    this.camera.setViewOffset(w, fullH, 0, fullH / 2 - yc, w, h);
    this.camera.updateProjectionMatrix();
    const scale = (fullH * this.renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)));
    this.fx.setScale(scale);
    this.snowMat.uniforms.uScale.value = scale;
    this.poseCache = {};
  }

  fit(sides, pitchDeg) {
    const min = new V3(Infinity, 0, Infinity), max = new V3(-Infinity, 0, -Infinity);
    for (const s of sides) {
      const c = CENTER[s];
      min.x = Math.min(min.x, c.x - 6.0); max.x = Math.max(max.x, c.x + 5.3);
      min.z = Math.min(min.z, c.z - 6.0); max.z = Math.max(max.z, c.z + 5.3);
    }
    const target = new V3((min.x + max.x) / 2, 0, (min.z + max.z) / 2);
    const p = THREE.MathUtils.degToRad(pitchDeg);
    const dir = new V3(0, Math.sin(p), Math.cos(p));
    const cam = this.tmpCam;
    cam.projectionMatrix.copy(this.camera.projectionMatrix);
    cam.projectionMatrixInverse.copy(this.camera.projectionMatrixInverse);
    const h = window.innerHeight;
    const yt = 1 - (2 * this.insets.top) / h - 0.03, yb = -1 + (2 * this.insets.bottom) / h + 0.03;
    const corners = [[min.x, min.z], [max.x, min.z], [min.x, max.z], [max.x, max.z]].map(([x, z]) => new V3(x, 0, z));
    const v = new V3();
    const bbox = (d, tgt) => {
      cam.position.copy(tgt).addScaledVector(dir, d);
      cam.lookAt(tgt);
      cam.updateMatrixWorld(true);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const c of corners) {
        v.copy(c).project(cam);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      return { x0, x1, y0, y1 };
    };
    let d = 20;
    for (let pass = 0; pass < 3; pass++) {
      let lo = 3, hi = 200;
      for (let k = 0; k < 24; k++) {
        const mid = (lo + hi) / 2, b = bbox(mid, target);
        if (b.x0 >= -0.97 && b.x1 <= 0.97 && b.y0 >= yb && b.y1 <= yt) hi = mid; else lo = mid;
      }
      d = hi;
      const b = bbox(d, target);
      const dy = (b.y0 + b.y1) / 2 - (yt + yb) / 2;
      target.z -= (dy * (max.z - min.z)) / Math.max(0.01, b.y1 - b.y0);
    }
    return { pos: target.clone().addScaledVector(dir, d), target };
  }

  pose(name) {
    if (name === 'menu') {
      const tanH = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect;
      const d = THREE.MathUtils.clamp(5.4 / tanH, 14, 34);
      const a = 0.12 + Math.sin(this.time * 0.06) * 0.22;
      const tgt = HERO.clone().add(new V3(-1.2, 1.3, -1.5));
      return { pos: tgt.clone().add(new V3(Math.sin(a) * d, 1.2 + d * 0.13, Math.cos(a) * d)), target: tgt };
    }
    if (!this.poseCache[name]) {
      this.poseCache[name] = name === 'setup' ? this.fit(['player'], 66)
        : name === 'player' ? this.fit(['player'], 62)
          : name === 'enemy' ? this.fit(['enemy'], 62)
            : this.fit(['player', 'enemy'], 72);
    }
    return this.poseCache[name];
  }

  setView(name, instant = false, dur = 0.85) {
    const prev = this.view;
    this.view = name;
    this.gridTarget = name === 'menu' ? 0 : 1;
    this.active.set(name === 'enemy' ? 0.35 : 1, name === 'player' || name === 'setup' ? 0.35 : 1);
    if (name === 'both') this.active.set(1, 1);
    if (instant) {
      const p = this.pose(name);
      this.cam.pos.copy(p.pos);
      this.cam.target.copy(p.target);
      this.cam.t = 1;
      return;
    }
    if (prev === name && this.cam.t >= 1) return;
    this.cam.from = { pos: this.camera.position.clone(), target: this.cam.target.clone() };
    const far = prev === 'menu' || name === 'menu';
    this.cam.t = 0;
    this.cam.dur = far ? 2.0 : dur;
    this.cam.arc = far ? 5 : 0.6;
  }

  // ---------- корабли ----------
  cellPos(side, fx, fy, out = new V3()) {
    const c = CENTER[side];
    return out.set(c.x + fx - 4.5, 0, c.z + fy - 4.5);
  }
  shipPos(side, x, y, len, v, out = new V3()) {
    return v ? this.cellPos(side, x, y + (len - 1) / 2, out) : this.cellPos(side, x + (len - 1) / 2, y, out);
  }

  makeEntry(side, s, appear) {
    const model = createShip(s.len);
    model.rotation.order = 'YXZ';
    const pos = this.shipPos(side, s.x, s.y, s.len, s.v);
    const rot = s.v ? -Math.PI / 2 : 0;
    const e = {
      model, len: s.len, x: s.x, y: s.y, v: !!s.v, sunk: !!s.sunk,
      pos: pos.clone(), tpos: pos, rot, trot: rot, lift: 0, tlift: 0,
      sinkK: s.sunk && !appear ? 1 : 0, rise: appear ? 0 : 1, phase: Math.random() * 6,
    };
    if (s.sunk) setCharred(model, true);
    this.sides[side].group.add(model);
    return e;
  }

  setFleet(side, ships) {
    const S = this.sides[side];
    for (const e of S.ships) S.group.remove(e.model);
    S.ships = ships.map(s => this.makeEntry(side, s, false));
    this.refreshMarkers();
  }

  // Показать корабль (потопленный враг или все корабли в конце боя)
  revealShip(side, s) {
    const S = this.sides[side];
    let e = S.ships.find(q => q.x === s.x && q.y === s.y && q.len === s.len && q.v === !!s.v);
    if (!e) { e = this.makeEntry(side, s, true); S.ships.push(e); }
    if (s.sunk && !e.sunk) { e.sunk = true; setCharred(e.model, true); }
    this.refreshMarkers();
    return e;
  }

  sinkShip(side, idx) {
    const e = this.sides[side].ships[idx];
    if (!e || e.sunk) return;
    e.sunk = true;
    setCharred(e.model, true);
    this.refreshMarkers();
  }

  placeShip(side, idx, s) {
    const e = this.sides[side].ships[idx];
    Object.assign(e, { x: s.x, y: s.y, v: !!s.v, tlift: 0 });
    e.tpos = this.shipPos(side, s.x, s.y, e.len, s.v);
    e.trot = s.v ? -Math.PI / 2 : 0;
  }

  dragShip(side, idx, fx, fy, v) {
    const e = this.sides[side].ships[idx];
    e.tpos = this.shipPos(side, fx, fy, e.len, v);
    e.trot = v ? -Math.PI / 2 : 0;
    e.tlift = 0.45;
  }

  showFleet(side, on) { this.sides[side].group.visible = on; }

  // ---------- клетки и метки ----------
  syncShots(side, shot) {
    const S = this.sides[side];
    let changed = false;
    for (let i = 0; i < 100; i++) {
      if (S.shot[i] !== shot[i]) { S.shot[i] = shot[i]; S.born[i] = this.time; changed = true; }
    }
    if (changed) this.refreshMarkers();
  }

  resetBoards() {
    for (const S of Object.values(this.sides)) {
      S.shot.fill(0); S.hl.fill(0); S.last = -1;
      for (const e of S.ships) S.group.remove(e.model);
      S.ships = [];
    }
    this.fx.clear();
    this.refreshMarkers();
  }

  setHighlight(side, cells, val) {
    const S = this.sides[side];
    S.hl.fill(0);
    for (const c of cells) if (c >= 0 && c < 100) S.hl[c] = val;
    this.writeCells();
  }
  clearHighlights() { for (const S of Object.values(this.sides)) S.hl.fill(0); this.writeCells(); }
  setLast(side, i) { this.sides[side].last = i; this.writeCells(); }

  writeCells() {
    const d = this.cellData;
    for (const S of Object.values(this.sides)) {
      for (let i = 0; i < 100; i++) {
        const o = ((S.row * 10 + Y(i)) * 10 + X(i)) * 4;
        d[o] = S.shot[i];
        d[o + 1] = S.hl[i] || (i === S.last ? 4 : 0);
        d[o + 3] = 255;
      }
    }
    this.cellTex.needsUpdate = true;
  }

  refreshMarkers() {
    this.writeCells();
    this.markers = [];
    const keys = new Set();
    let flakes = 0, debris = 0;
    const dim = new THREE.Color(0x6f8ea8), bright = new THREE.Color(0xe4f6ff);
    for (const S of Object.values(this.sides)) {
      const owner = new Int16Array(100).fill(-1);
      S.ships.forEach((e, k) => cellsOf(e.x, e.y, e.len, e.v)?.forEach(c => (owner[c] = k)));
      const sunkDone = new Set();
      for (let i = 0; i < 100; i++) {
        const st = S.shot[i];
        if (!st) continue;
        const pos = this.cellPos(S.side, X(i), Y(i));
        if (st === 1 || st === 3) {
          if (flakes >= 220) continue;
          this.flakes.setColorAt(flakes, st === 1 ? bright : dim);
          this.markers.push({ mesh: this.flakes, k: flakes++, pos, scale: st === 1 ? 0.62 : 0.36, born: S.born[i], spin: Math.random() * 6 });
          continue;
        }
        const e = owner[i] >= 0 ? S.ships[owner[i]] : null;
        if (!e) {
          if (debris < 40) this.markers.push({ mesh: this.debris, k: debris++, pos, scale: 1, born: S.born[i], spin: Math.random() * 6 });
          const key = `${S.side}:${i}`;
          keys.add(key);
          this.fx.setEmitter(key, pos.clone().setY(0.12), 'fire');
        } else if (!e.sunk) {
          const key = `${S.side}:${i}`;
          keys.add(key);
          this.fx.setEmitter(key, pos.clone().setY(0.38), 'fire');
        } else if (!sunkDone.has(e)) {
          sunkDone.add(e);
          const key = `${S.side}:s${e.x},${e.y}`;
          keys.add(key);
          this.fx.setEmitter(key, this.shipPos(S.side, e.x, e.y, e.len, e.v).setY(0.2), 'smoke');
        }
      }
    }
    for (const k of [...this.fx.emitters.keys()]) if (!keys.has(k)) this.fx.dropEmitter(k);
    this.flakes.count = flakes;
    this.debris.count = debris;
    if (this.flakes.instanceColor) this.flakes.instanceColor.needsUpdate = true;
  }

  // ---------- выстрел ----------
  launch(side, i, dur = 0.72, hold = false) {
    const to = this.cellPos(side, X(i), Y(i)).setY(0.12);
    const from = side === 'enemy'
      ? new V3(to.x * 0.4 + rand(-1, 1), 0.8, CENTER.player.z - 2)
      : new V3(to.x * 0.4 + rand(-1, 1), 0.8, CENTER.enemy.z + 2);
    return this.fx.shot(from, to, dur, null, hold);
  }

  // shell — уже летящий снаряд (в игре по сети он вылетает, не дожидаясь ответа); wait — пауза после попадания, мс
  shoot(side, i, res, { cells = [], onImpact, dur, shell = this.launch(side, i, dur), wait = res === 'miss' ? 420 : res === 'hit' ? 600 : 900 } = {}) {
    const to = shell.to;
    return new Promise(resolve => {
      shell.hold = false;
      shell.onHit = () => {
        if (res === 'miss') this.fx.splash(to);
        else if (res === 'hit') this.fx.explosion(to);
        else {
          this.fx.explosion(to, true);
          cells.filter(c => c !== i).forEach((c, k) => this.fx.after(0.13 * (k + 1), () => this.fx.explosion(this.cellPos(side, X(c), Y(c)).setY(0.15))));
        }
        onImpact?.();
        if (wait) setTimeout(resolve, wait); else resolve();
      };
    });
  }

  celebrate(count = 8) {
    const c = this.cam.target;
    for (let k = 0; k < count; k++) {
      this.fx.after(k * 0.38 + rand(0, 0.2), () =>
        this.fx.firework(new V3(c.x + rand(-6, 6), 0, c.z + rand(-7, -2)), rand(6, 9), 1));
    }
  }

  // ---------- кадр ----------
  loop() {
    requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    const t = this.time;
    this.oceanMat.uniforms.uTime.value = t;
    this.skyMat.uniforms.uTime.value = t;
    this.snowMat.uniforms.uTime.value = t;
    this.grid += (this.gridTarget - this.grid) * (1 - Math.exp(-dt * 3));
    this.oceanMat.uniforms.uGrid.value = this.grid;
    for (const S of Object.values(this.sides)) {
      S.labels.visible = this.grid > 0.05;
      for (const sp of S.labels.children) sp.material.opacity = this.grid;
    }
    animateMaterials(t);
    this.updateShips(dt, t);
    this.updateMarkers(t);
    this.updateMenu(dt, t);
    this.fx.update(dt);
    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
    this.onFrame?.(dt);
  }

  updateShips(dt, t) {
    const k = 1 - Math.exp(-dt * 14);
    for (const S of Object.values(this.sides)) {
      for (const e of S.ships) {
        e.pos.lerp(e.tpos, k);
        let dr = e.trot - e.rot;
        while (dr > Math.PI) dr -= Math.PI * 2;
        while (dr < -Math.PI) dr += Math.PI * 2;
        e.rot += dr * k;
        e.lift += (e.tlift - e.lift) * k;
        e.sinkK = Math.min(1, Math.max(0, e.sinkK + (e.sunk ? dt * 0.7 : -dt * 2)));
        e.rise = Math.min(1, e.rise + dt * 1.3);
        const h = waveH(e.pos.x, e.pos.z, t);
        const sink = ease(e.sinkK);
        e.model.position.set(e.pos.x, h * 0.9 + e.lift - sink * 0.14 - (1 - backOut(e.rise)) * 0.6, e.pos.z);
        e.model.rotation.y = e.rot;
        e.model.rotation.x = Math.sin(t * 0.9 + e.phase) * 0.03 + sink * 0.12 + e.lift * 0.08;
        e.model.rotation.z = Math.sin(t * 1.2 + e.phase) * 0.025 + sink * 0.05;
      }
    }
  }

  updateMarkers(t) {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3();
    for (const mk of this.markers) {
      const a = Math.min(1, Math.max(0, (t - mk.born) / 0.5));
      const sc = mk.scale * backOut(a);
      const flake = mk.mesh === this.flakes;
      p.copy(mk.pos);
      p.y = waveH(p.x, p.z, t) * 0.8 + (flake ? 0.05 : 0.02);
      e.set(0, flake ? t * 0.35 + mk.spin : mk.spin, 0);
      q.setFromEuler(e);
      s.setScalar(Math.max(0.0001, sc));
      m4.compose(p, q, s);
      mk.mesh.setMatrixAt(mk.k, m4);
    }
    this.flakes.instanceMatrix.needsUpdate = true;
    this.debris.instanceMatrix.needsUpdate = true;
  }

  updateMenu(dt, t) {
    this.hero.position.y = waveH(HERO.x, HERO.z, t) * 3 + 0.05;
    this.hero.rotation.x = Math.sin(t * 0.8) * 0.025;
    this.hero.rotation.z = Math.sin(t * 1.1) * 0.02;
    for (const es of this.escorts) {
      es.m.position.y = waveH(es.x, es.z, t) * 2.5;
      es.m.rotation.x = Math.sin(t * 0.9 + es.ph) * 0.03;
      es.m.rotation.z = Math.sin(t * 1.3 + es.ph) * 0.025;
    }
    if (this.view !== 'menu' || !this.menuFireworks || this.cam.t < 1) return;
    this.nextFirework -= dt;
    if (this.nextFirework > 0) return;
    this.nextFirework = rand(1.6, 3.4);
    const fwd = HERO.clone().sub(this.camera.position).setY(0).normalize();
    const right = new V3(-fwd.z, 0, fwd.x);
    const base = HERO.clone().addScaledVector(fwd, rand(14, 22)).addScaledVector(right, rand(-14, 10));
    this.fx.firework(base, rand(10, 14), 1.8);
  }

  updateCamera(dt) {
    const c = this.cam;
    const p = this.pose(this.view);
    const pos = new V3(), tgt = new V3();
    if (c.t < 1 && c.from) {
      c.t = Math.min(1, c.t + dt / c.dur);
      const k = ease(c.t);
      pos.lerpVectors(c.from.pos, p.pos, k);
      tgt.lerpVectors(c.from.target, p.target, k);
      pos.y += Math.sin(k * Math.PI) * c.arc;
    } else {
      pos.copy(p.pos);
      tgt.copy(p.target);
    }
    c.pos.copy(pos);
    c.target.copy(tgt);
    const sh = this.fx.shakeAmt;
    if (sh > 0.002) pos.add(new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(sh));
    this.camera.position.copy(pos);
    this.camera.lookAt(tgt);
    this.sky.position.copy(pos);
    this.snowMat.uniforms.uCenter.value.copy(tgt);
  }

  // Если устройство не тянет — понижаем чёткость
  adapt(dt) {
    if (this.time < 4) return;
    this.frames.push(dt);
    if (this.frames.length < 90) return;
    const avg = this.frames.reduce((a, b) => a + b, 0) / this.frames.length;
    this.frames = [];
    if (avg > 1 / 40 && this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.25);
      this.renderer.setPixelRatio(this.dpr);
      this.resize();
    }
  }

  // Точка экрана → клетка поля
  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = new V3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new V3(0, 1, 0), 0), hit)) return null;
    for (const side of ['player', 'enemy']) {
      const c = CENTER[side];
      const fx = hit.x - c.x + 5, fy = hit.z - c.z + 5;
      if (fx >= -1.5 && fy >= -1.5 && fx <= 11.5 && fy <= 11.5) {
        const x = Math.floor(fx), y = Math.floor(fy);
        const inside = x >= 0 && y >= 0 && x < N && y < N;
        return { side, fx, fy, x, y, inside, i: inside ? y * N + x : -1 };
      }
    }
    return null;
  }
}
