// Десять комнат, как их видят камеры. Сами кадры — готовые картинки; здесь геометрия, улики по ночам и то, что шевелится.
import { MORE } from './config.js';
import { rng } from './paint.js';

export const VIEW = [760, 460]; // единицы комнаты
// во сколько раз собранные картинки крупнее: на телефоне ровно столько точек, сколько покажет экран камеры, памяти уходит почти вдвое меньше
export const S = innerHeight > innerWidth ? Math.min(1.5, Math.max(1, Math.ceil(innerWidth * Math.min(2, devicePixelRatio || 1) * 0.0307) / 20)) : 1.5;
const corridor = { w: 3.4, h: 3.1, d: 9, back: 0.27 };
export const SCENES = {
  vestibule: { box: { w: 9, h: 3.6, d: 6.4, back: 0.56, cx: 0.44 }, shade: { x: -1.6, z: 5.6 }, doc: { x: -2.55, y: 0.52, z: 3 } },
  observatory: { box: { w: 9, h: 4.2, d: 6.4, back: 0.54, cx: 0.55 }, shade: { x: -0.5, z: 5.6 }, patches: n => [0, 1, 2].filter(i => (n >= i + 2 && n <= 4) || n === 5).map(i => `p${i}`) },
  planets: { box: { w: 6, h: 4, d: 7, back: 0.52 }, shade: { x: 1.2, z: 6 }, doc: { x: -1.5, y: 0.04, z: 4.9 }, draw: poster },
  star_hall: { box: { w: 12, h: 6, d: 12, eye: 3.5, back: 0.6, hy: 0.34, ox: 2.3, cx: 0.38 }, shade: { x: -3.4, z: 10.4 }, patches: n => [`n${n}`] },
  lecturer: { box: { w: 6, h: 3.2, d: 5.4, back: 0.54, cx: 0.52 }, shade: { x: -1.9, z: 4.9 }, doc: { x: 1.45, y: 0.86, z: 3.1 }, live: steam },
  workshop: { box: { w: 6, h: 3.2, d: 5.4, back: 0.62 }, shade: { x: -1.8, z: 5 }, doc: { x: 0.9, y: 0.95, z: 4.45 } },
  cloakroom: { box: { w: 4.6, h: 3.2, d: 7, back: 0.44 }, shade: { x: 1.4, z: 6.4 }, patches: n => [n >= 3 ? 'coatB' : 'coatA', ...(n === 5 ? ['puddle'] : [])], live: drops },
  corridor_left: { box: corridor, shade: { x: 0.4, z: 6.8 } },
  corridor_right: { box: corridor, shade: { x: -0.4, z: 6.8 }, draw: notches },
  archive: { box: { w: 4.6, h: 3.3, d: 7, back: 0.44 }, shade: { x: -1.2, z: 6.3 }, doc: { x: -0.6, y: 0.04, z: 5 } },
};

// нижняя строка афиши
function poster(g, P, { n, name }) {
  const [x0, y0] = P.on('back', 1.1, 2.8), [x1, y1] = P.on('back', 2.45, 1.05), w = x1 - x0, h = y1 - y0, who = n === 5 ? `Лектор: ${name || 'ты'}` : 'Лектор: В. Лугова', cx = x0 + w / 2, cy = y0 + h * 0.905;
  let s = w * 0.092; g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${s}px 'Golos Text', sans-serif`; s = Math.min(s, (s * w * 0.88) / g.measureText(who).width); g.font = `600 ${s}px 'Golos Text', sans-serif`; g.fillStyle = 'rgba(30,20,10,.86)'; g.fillText(who, cx, cy);
  if (n === 3 || n === 4) { const r = rng(9), mark = () => { for (let i = 0; i < 15; i++) { const y = cy + (i - 7) * h * 0.0055 + (r() - 0.5) * 1.6; g.strokeStyle = `rgba(14,10,8,${0.72 + r() * 0.26})`; g.lineWidth = 1.1 + r() * 1.4; g.beginPath(); g.moveTo(x0 + w * (0.34 + r() * 0.04), y + r() * 1.5); g.quadraticCurveTo(cx + w * 0.1, y - 1.5 + r() * 3, x0 + w * (0.9 + r() * 0.05), y - 1 + r() * 2); g.stroke(); } }; g.lineCap = 'round'; mark(); mark(); }
  g.restore();
}
// свежие зарубки по числу запусков, группами по пять
function notches(g, P, { launches }) {
  const total = Math.min(MORE.maxNotches, launches), r = rng(77), cut = (u, v, l, k = 0) => { const a = P.on('left', u, v), b = P.on('left', u + k + (r() - 0.5) * 0.015, v - l), w = 0.011 * P.scale(P.d - u), N = 7, Q = Array.from({ length: N + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / N + (r() - 0.5) * w * 0.9, a[1] + ((b[1] - a[1]) * i) / N + (r() - 0.5) * w * 0.5]), lit = 0.35 + 0.65 * Math.min(1, u / 6.2);
    // процарапано гвоздём: линия рвётся, то глубже, то едва видна, по краю тёмный скол
    g.lineCap = 'round'; for (const [col, d, k0] of [['10,8,5', 0.8, 1.7], ['168,148,112', 0, 0.75]]) for (let i = 0; i < N; i++) { const q = r(), end = i === 0 || i === N - 1 ? 0.55 : 1; if (q < 0.07) continue; g.strokeStyle = `rgba(${col},${(d ? 0.55 : 0.3 + q * 0.42 * lit) * end})`; g.lineWidth = w * k0 * (0.45 + r() * 0.75) * end; g.beginPath(); g.moveTo(Q[i][0] + w * d * 0.8, Q[i][1] + w * d * 0.6); g.lineTo(Q[i + 1][0] + w * d * 0.8, Q[i + 1][1] + w * d * 0.6); g.stroke(); } };
  for (let i = 0; i < total; i++) { const G = Math.floor(i / 5), j = i % 5, col = G % 5, row = Math.floor(G / 5), u = 4.98 + col * 0.31, v = 2.34 - row * 0.21; if (j < 4) cut(u + j * 0.05, v + (r() - 0.5) * 0.02, 0.15 + r() * 0.02); else cut(u - 0.03, v - 0.01, 0.12, 0.23); }
}
// пар над чашкой, с третьей ночи
function steam(g, t, { n }, I) {
  if (n < 3 || !I.tea) return; const [x, y] = I.tea; g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) { const p = (t * 0.22 + i / 9) % 1, r = 3 + p * 11, X = x + Math.sin(t * 0.9 + i * 1.7 + p * 4) * (1 + p * 7), Y = y - p * 52, q = g.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgba(210,205,190,${0.17 * Math.sin(p * Math.PI)})`); q.addColorStop(1, 'rgba(210,205,190,0)'); g.fillStyle = q; g.fillRect(X - r, Y - r, r * 2, r * 2); } g.restore();
}
// с пальто капает вода
function drops(g, t, { n }, I) {
  if (n !== 5 || !I.coat) return; const [x, y0, y1] = I.coat; g.save();
  for (let i = 0; i < 3; i++) { const p = (t * (0.62 + i * 0.09) + i * 0.37) % 1, X = x + [-17, 3, 15][i], Y = y0 + (y1 - 10 - y0) * p * p; if (p < 0.94) { g.strokeStyle = 'rgba(205,220,235,.75)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y + 3 + p * 5); g.stroke(); } else { g.strokeStyle = `rgba(205,220,235,${(1 - p) * 9})`; g.lineWidth = 1; g.beginPath(); g.ellipse(X, y1 - 8, (p - 0.94) * 260, (p - 0.94) * 60, 0, 0, 7); g.stroke(); } } g.restore();
}
