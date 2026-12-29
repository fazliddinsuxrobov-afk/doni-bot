// Экран после проигрыша: камера лежит на полу, над ней стоит тот, кто пришёл последним. Стекло разбито, если по нему били.
import { A, bitmap } from './assets.js';
import { rng, once, clamp } from './paint.js';
import { grains } from './stills.js';

// кадры: 0 — смотрит, 1 — наклонился, 2 — свет в нём погас. Готовим их ещё во время удара, чтобы экран открылся без рывка
let kept = { who: '', f: [] };
export async function prepare(who) {
  if (kept.who === who) return; for (const b of kept.f) b.close?.(); const mine = (kept = { who, f: [] });
  for (let i = 0; i < 3; i++) { const im = A.set[`dead_${who}_${i}`]; if (!im || im.width < 2) { if (kept === mine) kept = { who: '', f: [] }; return; } const b = await bitmap(im); if (kept !== mine) { b.close?.(); return; } mine.f[i] = b; }
}
const frame = (who, i) => (kept.who === who && kept.f[i]) || A.set[`dead_${who}_${i}`];
// где у кого горит (точка картинки, к ней камеру и тянет) и как быстро дышит жар
const HEAT = { lunokhod: [0.49, 0.38, 1.7], comet: [0.55, 0.22, 2.6], eclipse: [0.53, 0.33, 1.1] }, LEAK = [[0.2, 6.1, 0], [0.74, 8.3, 3.1], [0.9, 11.7, 5]];
const jerk = { at: 4, till: 0, n: 0, next: 0, t: 0 };
// сначала темно, потом в нём загорается свет; дальше он изредка дёргается ближе
function pose(t) {
  const J = jerk; if (t < J.t) Object.assign(J, { at: 3.4 + Math.random() * 2, till: 0, n: 0, next: 0 }); J.t = t; if (t < J.at) return 0;
  if (!J.till) { J.till = t + 0.4 + Math.random() * 1.3; J.next = 0; } if (t > J.till) { J.till = 0; J.n = 0; J.at = t + 2.5 + Math.random() * 5; return 0; }
  if (t > J.next) { J.n = J.n ? 0 : 1; J.next = t + 0.18 + Math.random() * 0.3; } return J.n; // не чаще трёх раз в секунду
}
export function night(g, w, h, t, who, { a = 1, still = false } = {}) {
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#010203'; g.fillRect(0, 0, w, h); const off = frame(who, 2); if (!off) return;
  const [u, v, pace] = HEAT[who] || HEAT.eclipse, n = still ? 0 : pose(t), near = still ? 1.02 : 1.02 + 0.1 * (1 - Math.exp(-t / 26)) + 0.004 * Math.sin(t * 0.9), k = Math.max(w / off.width, h / off.height) * near, W = off.width * k, H = off.height * k, x = clamp((w * 0.5 - u * W) / (w - W || -1)) * (w - W), y = (h - H) * v + (still ? 0 : Math.sin(t * 0.9) * 1.2);
  const lit = still ? clamp((t - 0.3) / 1.6) : t < 0.7 ? 0 : t < 1.15 ? 0.55 : t < 1.4 ? 0.12 : clamp((t - 1.4) / 0.5) * (0.8 + 0.2 * Math.sin(t * pace)), put = (im, q) => { if (!im || q <= 0.004) return; g.globalAlpha = q * a; g.drawImage(im, x, y, W, H); };
  if (n) put(frame(who, 1), 1); else { put(off, 1); put(frame(who, 0), lit); }
  // капли с потолка летят прямо в объектив
  if (!still) for (const [q, d, o] of LEAK) { const p = ((t + o) % d) / 0.62; if (p < 1) { const r = 1.2 + 9 * p ** 3, X = w * (0.5 + (q - 0.5) * (0.5 + 0.7 * p)), Y = h * (0.08 + 0.95 * p * p); g.globalAlpha = a; g.fillStyle = '#010202'; g.beginPath(); g.ellipse(X, Y, r * 0.8, r * 1.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(190,214,222,.5)'; g.fillRect(X - r * 0.4, Y - r * 0.7, Math.max(0.8, r * 0.16), r * 0.9); } }
  const c = who === 'lunokhod' || still ? A.set.crack : null; if (c) { const q = Math.max(w / c.width, h / c.height); g.globalAlpha = 0.85 * a; g.drawImage(c, (w - c.width * q) / 2, (h - c.height * q) / 2, c.width * q, c.height * q); }
  const G = grains(), i = still ? 0 : Math.floor(t * 14), s = 320, ox = (i * 97) % s, oy = (i * 61) % s; g.globalAlpha = still ? 0.2 : n ? 0.8 : 0.36; for (let X = -ox; X < w; X += s) for (let Y = -oy; Y < h; Y += s) g.drawImage(G[i % 4], X, Y, s, s);
  g.globalAlpha = 1; g.fillStyle = once(`end${w | 0}x${h | 0}`, () => { const q = g.createLinearGradient(0, h * 0.46, 0, h); q.addColorStop(0, 'rgba(1,2,4,0)'); q.addColorStop(0.4, 'rgba(1,2,4,.66)'); q.addColorStop(1, 'rgba(1,2,4,.94)'); return q; }); g.fillRect(0, h * 0.46, w, h * 0.54);
}
// обрыв картинки: на миг остаётся одна рябь
const snow = () => once('aftersnow', () => { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), d = q.createImageData(256, 256), r = rng(5); for (let y = 0; y < 256; y++) { const line = r() < 0.12 ? 1.7 : 0.75 + r() * 0.3; for (let x = 0; x < 256; x++) { const i = (y * 256 + x) * 4, v = Math.min(255, r() ** 1.7 * 215 * line); d.data[i] = v * 0.86; d.data[i + 1] = v * 0.96; d.data[i + 2] = v; d.data[i + 3] = 255; } } q.putImageData(d, 0, 0); return c; });
export function lost(env, p) {
  const { g, pw, ph } = env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, pw, ph); if (env.reduce) return;
  const shut = clamp((p - 0.62) / 0.38), h = ph * (1 - shut) ** 3 + 3, x = (Math.random() * 120) | 0, y = (Math.random() * 100) | 0; g.save(); g.imageSmoothingEnabled = false; g.globalAlpha = 0.72 * (1 - shut * 0.4); g.drawImage(snow(), x, y, 132, 156, 0, (ph - h) / 2, pw, h); if (shut > 0) { g.globalAlpha = shut * (1 - p) * 5; g.fillStyle = '#e8f4ff'; g.fillRect(0, (ph - h) / 2, pw, h); } g.restore();
}
