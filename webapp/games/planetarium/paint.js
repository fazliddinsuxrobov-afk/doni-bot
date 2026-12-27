// Инструменты рисования: цвета, шум, свечение, перспектива комнаты. Всё на обычном Canvas 2D.
import { canvas } from './assets.js';

export const C = { dark: '#070B16', wall: '#121A2E', metal: '#2A3448', brass: '#B08A45', lamp: '#FFC66B', text: '#E8DFC8', alarm: '#C4553F', cam: '#8FB3A5' };
const num = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const rgba = (h, a) => { const [r, g, b] = num(h); return `rgba(${r},${g},${b},${a})`; };
export const mix = (a, b, t) => { const p = num(a), q = num(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')}`; };
export const dim = (h, k) => (k <= 1 ? mix('#000000', h, k) : mix(h, '#ffffff', k - 1));
export const rng = seed => { let s = (seed * 9301 + 49297) % 2147483647 || 1; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = t => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
export const lerp = (a, b, t) => a + (b - a) * t;

export function poly(g, pts, fill, stroke, lw = 1) {
  g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export const grad = (g, x0, y0, x1, y1, ...stops) => { const q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => q.addColorStop(i / (stops.length - 1), c)); return q; };
export const glow = (g, x, y, r, col, a = 1, k = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(col, a)); q.addColorStop(0.35 * k, rgba(col, a * 0.42)); q.addColorStop(1, rgba(col, 0)); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
export function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); }

// ---------- зерно ----------
const kept = new Map();
export const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
// мелкое зерно
export const grain = (n = 0) => once(`grain${n}`, () => { const c = canvas(256, 256), g = c.getContext('2d'), d = g.createImageData(256, 256), r = rng(11 + n); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; });
// ---------- перспектива комнаты ----------
// x: метры от середины, y: от пола, z: от камеры вглубь
export class Box {
  constructor(W, H, { w = 6, h = 3.3, d = 7, eye = 2, back = 0.5, cx = 0.5, hy = 0.42, ox = 0 } = {}) { Object.assign(this, { W, H, w, h, d, eye, ox, cx: W * cx, hy: H * hy, F: back * W * d / w }); }
  p(x, y, z) { const q = this.F / Math.max(0.35, z); return [this.cx + (x + this.ox) * q, this.hy - (y - this.eye) * q]; }
  // точка на стене: side back|left|right|floor|ceil, u — метры вдоль стены (у боковых от дальнего угла к камере), v — высота
  on(side, u, v) { const { w, h, d } = this; return side === 'back' ? this.p(u - w / 2, v, d) : side === 'left' ? this.p(-w / 2, v, d - u) : side === 'right' ? this.p(w / 2, v, d - u) : side === 'floor' ? this.p(u - w / 2, 0, d - v) : this.p(u - w / 2, h, d - v); }
  rect(side, u0, v0, u1, v1) { return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => this.on(side, u, v)); }
  shadow(g, x, z, rx, a = 0.6) { const [X, Y] = this.p(x, 0, z), R = rx * this.F / z; g.save(); g.translate(X, Y); g.scale(1, 0.26); glow(g, 0, 0, R, '#000000', a, 1.7); g.restore(); }
  scale(z) { return this.F / z; }
}
