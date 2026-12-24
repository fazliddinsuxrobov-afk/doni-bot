// Свет, камера и съёмка: рендер в 3x и уменьшение, чтобы края были гладкими.
import * as THREE from '../../webapp/vendor/three.module.min.js';

export const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.setClearColor(0, 0);

// окружение для бликов: тёплая лампа, холодное окно, тёмная комната
function envFrom(warm, cool, base) {
  const s = new THREE.Scene(); s.background = new THREE.Color(base);
  const panel = (c, k, p, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  panel(warm, 9, [-3, 5, 4], 3, 2); panel(warm, 3, [4, 3, 3], 1.4, 3); panel(cool, 2.4, [4, 2, -4], 4, 4); panel(warm, 0.6, [0, -5, 2], 8, 8);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.03).texture; return t;
}
export const ENV = { lit: envFrom(0xffd9a0, 0x7ea6e0, 0x2a1d18), dark: envFrom(0x31425f, 0x4a6590, 0x07090f) };

export function shoot(scene, camera, w, h, ss = 2) {
  renderer.setPixelRatio(1); renderer.setSize(w * ss, h * ss, false);
  renderer.render(scene, camera);
  let src = renderer.domElement, W = w * ss, H = h * ss;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, W, H, 0, 0, w, h);
  return c;
}
export function key(scene, color, k, pos, size = 5, soft = 6) {
  const l = new THREE.DirectionalLight(color, k); l.position.set(...pos); l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048); l.shadow.radius = soft; l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02;
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far: 40 });
  scene.add(l); scene.add(l.target); return l;
}
