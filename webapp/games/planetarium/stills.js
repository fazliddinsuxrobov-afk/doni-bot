// Неподвижные картинки: зал с куполом для меню, аппаратная сверху, снимок, окно аппаратной снаружи.
import { A } from './assets.js';
import { C, glow, rgba, rng, clamp } from './paint.js';

// заполнить экран картинкой; f — какая её точка остаётся на месте при увеличении
export function cover(g, im, w, h, { zoom = 1, f = [0.5, 0.5], at = f, a = 1, top = 0.5 } = {}) { if (!im) return; const k = Math.max(w / im.width, h / im.height), W = im.width * k, H = im.height * k, x = (w - W) / 2, y = (h - H) * top, px = w * f[0], py = h * f[1]; g.save(); g.globalAlpha *= a; g.translate(w * at[0], h * at[1]); g.scale(zoom, zoom); g.translate(-px, -py); g.drawImage(im, x, y, W, H); g.restore(); }
const stars = (() => { const r = rng(83); return Array.from({ length: 210 }, () => ({ x: r(), y: r() ** 1.25 * 0.4, s: 0.35 + r() ** 3 * 1.35, a: 0.25 + r() * 0.7, v: 0.4 + r() * 1.4, p: r() * 6.3 })); })();
export const LONE = [0.69, 0.255]; // ещё одна звезда на куполе меню
export function sky(g, w, h, t, { lone = 0, a = 1, still = false, zoom = 1, cx = 0.5, cy = 0.4 } = {}) {
  g.fillStyle = '#04060c'; g.fillRect(0, 0, w, h); const near = clamp(1 - (zoom - 1) / 7); cover(g, A.set.menu, w, h, { zoom: 1 + (zoom - 1) * 0.35, f: LONE, at: zoom > 1 ? [cx, cy] : LONE, a: a * near, top: 0.3 });
  const at = (x, y) => (zoom > 1 ? [w * cx + (x - LONE[0]) * w * zoom, h * cy + (y - LONE[1]) * h * zoom] : [x * w, y * h]), k = Math.max(1, Math.min(w, h) / 420);
  g.save(); g.globalCompositeOperation = 'lighter'; for (const s of stars) { const [x, y] = at(s.x, s.y); if (x < -4 || y < -4 || x > w + 4 || y > h + 4) continue; const b = a * s.a * (still ? 1 : 0.7 + 0.3 * Math.sin(t * s.v + s.p)), q = s.s * k * Math.min(2, zoom ** 0.3); if (s.s > 0.9) glow(g, x, y, q * 7, '#8fb2ff', 0.28 * b); g.fillStyle = `rgba(222,232,255,${b})`; g.beginPath(); g.arc(x, y, q, 0, 7); g.fill(); }
  if (lone > 0) { const [x, y] = at(...LONE); glow(g, x, y, 17, C.lamp, 0.55 * lone); g.fillStyle = rgba('#ffe6b8', lone); g.beginPath(); g.arc(x, y, 1.7 * k, 0, 7); g.fill(); } g.restore();
}
// меню: стена в чёрной жиже, из темноты смотрит Луноход; кадры 1 и 2 мелькают, как сбой камеры
const DROPS = [[0.17, 0.33, 7.3, 1], [0.33, 0.47, 11.1, 4], [0.9, 0.3, 8.7, 6]], SPOT = [0.235, 0.475]; let grain = null, twitch = { at: 2.6, till: 0, n: 0, next: 0 };
export const grains = () => (grain ||= Array.from({ length: 4 }, () => { const c = document.createElement('canvas'), n = 160; c.width = c.height = n; const q = c.getContext('2d'), d = q.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 0.5 ? 215 : 0; d.data[i + 3] = Math.random() ** 2 * 62; } q.putImageData(d, 0, 0); return c; }));
export function front(g, w, h, t, { lone = 0, still = false } = {}) {
  g.fillStyle = '#030404'; g.fillRect(0, 0, w, h); const F = A.set.front, im = F?.[0]; if (!im) return; const T = twitch; if (t < T.at - 20) T.at = t + 2;
  if (!still && t > T.at) { if (!T.till || t > T.till) { if (T.till) { T.till = 0; T.n = 0; T.at = t + 3 + Math.random() * 6; } else { T.till = t + 0.35 + Math.random() * 0.9; T.next = 0; } } if (T.till && t > T.next) { T.n = T.n ? 0 : Math.random() < 0.55 ? 2 : 1; T.next = t + 0.17 + Math.random() * 0.16; } } // не чаще трёх мельканий в секунду
  const n = still ? 0 : T.n, k = Math.max(w / im.width, h / im.height) * (1.03 + (still ? 0 : 0.006 * Math.sin(t * 0.5))), x = w * 0.5 - im.width * k * 0.53, y = (h - im.height * k) * 0.4, jump = n === 1 ? (Math.random() - 0.5) * 5 : 0, at = (u, v) => [x + u * im.width * k, y + v * im.height * k]; g.drawImage(F[n] || im, x + jump, y, im.width * k, im.height * k);
  for (const [u, v, d, o] of DROPS) { const p = ((t + o) % d) / d, [a, b] = at(u, v), r = 2.4 * Math.max(1, w / 390); if (still || p < 0.6) { const q = still ? 0.5 : p / 0.6; g.fillStyle = '#010202'; g.beginPath(); g.ellipse(a, b + q * 5, r * (0.5 + q * 0.5), r * (0.5 + q), 0, 0, 7); g.fill(); g.fillStyle = `rgba(190,214,216,${0.5 * q})`; g.fillRect(a - r * 0.45, b + q * 5 - r * 0.6, 0.9, r * 0.9); } else { const f = (p - 0.6) * d, z = b + 5 + f * f * 620; if (z < h + 20) { g.fillStyle = '#010202'; g.beginPath(); g.ellipse(a, z, r * 0.7, r * (1.3 + f * 2), 0, 0, 7); g.fill(); g.fillStyle = 'rgba(190,214,216,.4)'; g.fillRect(a - r * 0.4, z - r, 0.8, r * 1.4); } } }
  if (lone > 0) { const [a, b] = at(...SPOT); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, a, b, 15, C.lamp, 0.4 * lone); g.fillStyle = rgba('#ffe6b8', lone); g.beginPath(); g.arc(a, b, 1.6, 0, 7); g.fill(); g.restore(); }
  const G = grains(), i = still ? 0 : Math.floor(t * 14), s = 320, ox = still ? 0 : (i * 97) % s, oy = still ? 0 : (i * 61) % s; g.globalAlpha = still ? 0.3 : n ? 0.95 : 0.5; for (let X = -ox; X < w; X += s) for (let Y = -oy; Y < h; Y += s) g.drawImage(G[i % 4], X, Y, s, s); g.globalAlpha = 1;
  if (!still) { const b = ((t * 0.09) % 1.3) * h - h * 0.15, q = g.createLinearGradient(0, b, 0, b + h * 0.13); q.addColorStop(0, 'rgba(170,195,195,0)'); q.addColorStop(0.8, 'rgba(170,195,195,.05)'); q.addColorStop(1, 'rgba(170,195,195,0)'); g.fillStyle = q; g.fillRect(0, b, w, h * 0.13); }
}
export const topRoom = () => A.set.top;
export const photo = () => A.set.photo;
// окно аппаратной, вид снаружи: внутри лампа, микрофон, магнитофон и пустой стул
export function windowView(g, cx, cy, w, t, on) {
  const im = A.set.win_on; if (!im) return; const h = (w * im.height) / im.width; g.save(); if (on > 0) { g.globalCompositeOperation = 'lighter'; glow(g, cx, cy, w * 1.05, '#ffa850', 0.4 * on); g.globalCompositeOperation = 'source-over'; }
  g.drawImage(A.set.win_off, cx - w / 2, cy - h / 2, w, h); g.globalAlpha = on; g.drawImage(im, cx - w / 2, cy - h / 2, w, h); g.restore();
}
