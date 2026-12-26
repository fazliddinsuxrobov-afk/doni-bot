import * as THREE from '../../webapp/vendor/three.module.min.js';
import { ITEMS, put } from './items.js';
import { FLAT } from './items-games.js';
import './items-skins.js';
import { renderer, ENV, shoot, key } from './studio.js';

const TILT = { imp: 0.35, 'imp-fast': 0.35, 'imp-big': 0.35, sack: 0, cannon: -0.25, fan: 0.3, 'ch-wn': 0.45, 'ch-bn': 0.45, star: 0.35, tree: 0.3, snowman: 0.35, gift: 0.55, ball: 0.4, bell: 0.35, sock: -0.35, flake: 0.45, mitten: 0.4, cane: 0.4, candle: 0.3, hat: -0.25, rock: 0.5, 'mitten-red': 0.4, hut: 0.35, scissors: 0.4, paper: 0.45, santa: 0.2, queen: 0.2, kid: -0.2,
  'sg-duck': 0.7, 'sg-donut': 0.45, 'sg-pizza': 0.35, 'sg-melon': 0.4, 'sg-cube': 0.55, 'sg-bomb': 0.15, 'sg-planet': 0, 'sg-diamond': 0, 'sg-rocket': 0.3, 'sg-ghost': 0.25, 'sg-fish': 0.2, 'sb-boot': -0.35, 'sb-cart': 0.45, 'sb-chest': 0.35, 'sb-chimney': 0.6, 'sb-sleigh': 0.45, 'sb-hoop': 0.3, 'sb-bath': 0.3, 'sb-hole': 0, 'sb-monster': 0.1, 'sb-plant': 0.1, 'sb-hat': 0.1 };
export function sprite(name, size = 256) {
  const s = new THREE.Scene(); s.environment = ENV.lit; s.environmentIntensity = 0.95; renderer.toneMappingExposure = 1.12;
  const o = put(ITEMS[name](), [0, 0, 0], [0, FLAT.has(name) ? 0 : TILT[name] ?? 0.3, 0]); s.add(o); o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), d = b.getSize(new THREE.Vector3());
  const k = key(s, 0xffe2b8, 2.6, [c.x - 3, c.y + 5, c.z + 5], 2.4); k.target.position.copy(c);
  const fill = new THREE.DirectionalLight(0xffe9d0, 0.9); fill.position.set(2, 1.5, 6); s.add(fill);
  const rim = new THREE.DirectionalLight(0x86aef0, 2.2); rim.position.set(4, 3, -4); s.add(rim);
  const cam = new THREE.PerspectiveCamera(20, 1, 0.1, 60), R = Math.max(d.x, d.y) * 0.5 * (name === 'santa' || name === 'queen' || name === 'kid' ? 0.94 : 1.1);
  const bag = name.startsWith('sb-'); // на то, что ловит, смотрим чуть сверху: должна быть видна горловина
  cam.position.set(c.x, c.y + (FLAT.has(name) ? 0 : name === 'sack' ? 3 : bag ? 2.6 : 1.4), c.z + R / Math.tan(0.1745)); cam.lookAt(c); const shot = shoot(s, cam, size, size, 3); return (bag ? grounded(shot) : shot).toDataURL('image/webp', 0.9);
}
// ставит картинку на «пол»: низ всегда на одной высоте, как у мешка, середина — по центру
function grounded(cv) {
  const n = cv.width, px = cv.getContext('2d').getImageData(0, 0, n, n).data; let l = n, r = 0, b = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 40) { l = Math.min(l, x); r = Math.max(r, x); b = Math.max(b, y); }
  const o = document.createElement('canvas'); o.width = o.height = n; o.getContext('2d').drawImage(cv, Math.round(n / 2 - (l + r) / 2), Math.round(n * 0.91 - b)); return o;
}
window.THREE_READY = true;
window.sprite = sprite; window.names = Object.keys(ITEMS);
const ff = new FontFace('Dela Gothic One', "url(../../webapp/fonts/dela-cyr.woff2)", { unicodeRange: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116' }), fl = new FontFace('Dela Gothic One', "url(../../webapp/fonts/dela-lat.woff2)", { unicodeRange: 'U+0000-00FF,U+2000-206F' });
await Promise.all([ff.load(), fl.load()]); document.fonts.add(ff); document.fonts.add(fl);
import('./scenes.js').then(m => { window.scenes = m; window.READY = true; }).catch(e => { console.log('scenes: ' + e.message); window.READY = true; });
