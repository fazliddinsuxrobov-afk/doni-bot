// Рисует поле, игроков и эффекты. Состояние берёт готовым, само ничего не решает.
import { stage, pics, sprite, particles } from '../../core/stage.js';
import { art } from '../../core/core.js';
import { W, G, GW, GH, BR, TIME } from './sim.js';
const F = "'Dela Gothic One', sans-serif", SIZE = 104, KIDS = Array.from({ length: 22 }, (_, i) => ({ x: (i * 137.5) % W, row: i % 3, k: ['snowman', 'kid', 'imp'][(i * 7) % 3 === 0 ? 2 : i % 2], p: i * 1.7 }));
const BOOT = { santa: '#1d1416', snowman: '#a3271f', queen: '#2b5b9e', kid: '#8a4a22' };
export function view(cv) {
  const S = stage(cv, { w: W, h: G + 44, align: 1 }), IMG = pics(['santa', 'snowman', 'queen', 'kid', 'imp', 'fball', 'flake', 'star', 'tree', 'gift', 'hut']), fx = particles(), flakes = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), v: 0.03 + Math.random() * 0.05, r: 1 + Math.random() * 1.8 }));
  const V = { S, fx, shake: 0, text: null, t: 0, rot: 0, squash: [0, 0], cheer: 0 };
  V.say = (text, sec = 1.2, color = '#f5ab45') => { V.text = { text, left: sec, max: sec, color }; };
  V.update = dt => { V.t += dt; V.shake = Math.max(0, V.shake - dt); V.cheer = Math.max(0, V.cheer - dt); fx.update(dt); if (V.text && (V.text.left -= dt) <= 0) V.text = null; for (const f of flakes) { f.y += f.v * dt * 2; if (f.y > 1) f.y = 0; } V.squash = V.squash.map(q => Math.max(0, q - dt * 5)); };
  const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  function scene(c) {
    const L = S.left, R = S.right, T = S.top, w = R - L, g = c.createLinearGradient(0, T, 0, G); g.addColorStop(0, '#0b0d1f'); g.addColorStop(1, '#25345f'); c.fillStyle = g; c.fillRect(L, T, w, G - T);
    c.fillStyle = '#fff'; for (let i = 0; i < 34; i++) { c.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(V.t * 0.7 + i)); c.fillRect(L + ((i * 97.3) % w), T + ((i * 53.7) % ((G - T) * 0.5)), 2, 2); } c.globalAlpha = 1;
    // луна, горы и домики за полем
    const mx = W * 0.77, my = G - 466; c.fillStyle = 'rgba(190,210,255,.10)'; c.beginPath(); c.arc(mx, my, 70, 0, 7); c.fill(); c.fillStyle = '#e8edfb'; c.beginPath(); c.arc(mx, my, 40, 0, 7); c.fill(); c.fillStyle = 'rgba(150,165,205,.5)'; for (const [a, b, q] of [[-12, -8, 9], [14, 6, 6], [-4, 17, 5]]) { c.beginPath(); c.arc(mx + a, my + b, q, 0, 7); c.fill(); }
    for (const [y, h, col, cap, k] of [[G - 300, 170, '#1b2550', '#7f95c9', 0], [G - 230, 120, '#141c3e', '#5f74a8', 1.7]]) for (let i = -1; i < 4; i++) { const x = i * 200 + k * 60, z = h * (0.75 + 0.25 * Math.sin(i * 2.3 + k)); c.fillStyle = col; c.beginPath(); c.moveTo(x - 150, G); c.lineTo(x + 40, y - z); c.lineTo(x + 230, G); c.fill(); c.fillStyle = cap; c.beginPath(); c.moveTo(x + 40, y - z); c.lineTo(x + 40 - z * 0.22, y - z * 0.66); c.lineTo(x + 26, y - z * 0.76); c.lineTo(x + 42, y - z * 0.62); c.lineTo(x + 56, y - z * 0.76); c.lineTo(x + 40 + z * 0.23, y - z * 0.64); c.fill(); }
    for (const [x, z] of [[150, 92], [300, 78], [452, 96]]) sprite(c, IMG.hut, x, G - 206, z);
    for (const [x, d] of [[W * 0.1, 1], [W * 0.9, -1]]) { const y = G - 372; c.strokeStyle = '#0a0c18'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, G - 90); c.lineTo(x, y); c.stroke(); const q = c.createLinearGradient(x, y, x + d * 190, G); q.addColorStop(0, 'rgba(255,226,170,.30)'); q.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(x - 16, y); c.lineTo(x + 16, y); c.lineTo(x + d * 330, G); c.lineTo(x + d * 30, G); c.fill(); c.fillStyle = '#0a0c18'; box(c, x - 34, y - 24, 68, 34, 6); c.fill(); c.fillStyle = '#ffe9bd'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x - 20 + i * 20, y - 7, 7, 0, 7); c.fill(); } }
    for (let i = 0; i < 6; i++) sprite(c, IMG.tree, 20 + i * 110, G - 176 - (i % 2) * 14, 130);
    // трибуны
    for (let r = 0; r < 3; r++) { const y = G - 66 - (2 - r) * 33; c.fillStyle = ['#1a2140', '#1f284c', '#263159'][r]; c.fillRect(L, y, w, 66); for (const k of KIDS) if (k.row === r) { const j = Math.abs(Math.sin(V.t * (V.cheer ? 11 : 2.4) + k.p)) * (V.cheer ? 16 : 3); sprite(c, IMG[k.k], k.x + r * 9, y - 8 - j, 42); } }
    c.fillStyle = 'rgba(8,10,26,.42)'; c.fillRect(L, G - 150, w, 96); c.fillStyle = '#7d2a22'; c.fillRect(L, G - 54, w, 30); c.fillStyle = '#5a1c18'; c.fillRect(L, G - 24, w, 24); c.fillStyle = 'rgba(255,236,205,.9)'; c.font = `17px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let i = 0; i < 2; i++) c.fillText(['С НОВЫМ ГОДОМ', 'ИГРОТЕКА'][i], W * (0.33 + i * 0.37), G - 38);
    const s = c.createLinearGradient(0, G - 8, 0, S.bottom); s.addColorStop(0, '#eef5ff'); s.addColorStop(1, '#8fb0dc'); c.fillStyle = s; c.fillRect(L, G - 6, w, S.bottom - G + 20); c.fillStyle = 'rgba(90,130,190,.35)'; c.fillRect(W / 2 - 2, G - 2, 4, 50); c.beginPath(); c.ellipse(W / 2, G + 14, 74, 11, 0, 0, 7); c.strokeStyle = 'rgba(90,130,190,.4)'; c.lineWidth = 3; c.stroke();
  }
  function board(c, s, names) {
    const z = S.top < G - 620 ? 1.25 : 1, y0 = Math.max(S.top + 74 * z, Math.min(G - 470, (S.top + G - 470) / 2)), y = 0, t = Math.ceil(s.time / 60); c.save(); c.translate(W / 2, y0); c.scale(z, z); c.translate(-W / 2, 0); const a = c.createLinearGradient(0, y - 52, 0, y + 52); a.addColorStop(0, '#4a3027'); a.addColorStop(1, '#2c1b18'); c.strokeStyle = '#17100f'; c.lineWidth = 4; c.beginPath(); c.moveTo(W / 2 - 110, y - 50); c.lineTo(W / 2 - 110, (S.top - y0) / z); c.moveTo(W / 2 + 110, y - 50); c.lineTo(W / 2 + 110, (S.top - y0) / z); c.stroke();
    c.fillStyle = a; box(c, W / 2 - 190, y - 52, 380, 104, 16); c.fill(); c.strokeStyle = 'rgba(255,214,160,.28)'; c.lineWidth = 2; c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f6ead8'; c.font = `52px ${F}`; c.fillText(s.score[0], W / 2 - 62, y - 6); c.fillText(s.score[1], W / 2 + 62, y - 6); c.fillStyle = '#f5ab45'; c.font = `22px ${F}`; c.fillText(s.gold ? 'гол!' : `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`, W / 2, y - 6);
    c.font = "600 19px 'Golos Text', sans-serif"; c.fillStyle = '#cdb9a8'; [[-128, 0], [128, 1]].forEach(([d, i]) => { sprite(c, IMG[V.heroes[i]], W / 2 + d, y - 12, 64); c.fillText(names[i].length > 12 ? `${names[i].slice(0, 11)}…` : names[i], W / 2 + d * 0.86, y + 35); }); c.restore();
  }
  function goal(c, side, front) {
    const x = side ? W : 0, d = side ? -1 : 1, y = G - GH; if (!front) { c.fillStyle = 'rgba(10,14,34,.35)'; c.fillRect(side ? W - GW : 0, y, GW, GH); c.strokeStyle = 'rgba(235,244,255,.5)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 5; i++) { c.moveTo(x + (d * i * GW) / 5, y); c.lineTo(x + (d * i * GW) / 5, G); } for (let i = 0; i <= 12; i++) { c.moveTo(x, y + (i * GH) / 12); c.lineTo(x + d * GW, y + (i * GH) / 12); } c.stroke(); return; }
    c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - d * 10, y); c.lineTo(x + d * GW, y); c.lineTo(x + d * GW, G); c.stroke(); c.strokeStyle = '#d8342b'; c.lineWidth = 9; c.setLineDash([12, 24]); c.lineCap = 'butt'; c.stroke(); c.setLineDash([]);
  }
  function man(c, s, i, x, y, tag) {
    const p = s.p[i], k = p.big > 0 ? 1.42 : 1, d = i ? -1 : 1, z = SIZE * k, run = Math.abs(p.vx) > 30 && y >= G - 1, bob = run ? Math.abs(Math.sin(V.t * 15)) * 5 : 0, sq = V.squash[i] * 0.16;
    c.fillStyle = 'rgba(30,50,90,.28)'; c.beginPath(); c.ellipse(x, G + 3, 34 * k * (1 - Math.min(0.6, (G - y) / 300)), 7, 0, 0, 7); c.fill(); c.save(); c.translate(x, y - bob); c.scale(1 + sq, 1 - sq); c.rotate((p.vx / 262) * 0.1);
    // ботинки: дальний, картинка, ближний с замахом
    const boot = (bx, by, a) => { c.save(); c.translate(bx, by); c.rotate(a * d); c.scale(d * k, k); c.fillStyle = BOOT[V.heroes[i]]; c.beginPath(); c.roundRect(-10, -15, 17, 17, 5); c.roundRect(-10, -8, 32, 11, 6); c.fill(); c.fillStyle = '#f4efe4'; c.fillRect(-10, -17, 17, 5); c.restore(); }, w = run ? Math.sin(V.t * 15) * 9 : 0;
    boot(-13 * d * k - w, 0, 0); c.save(); if (d < 0) c.scale(-1, 1); c.drawImage(IMG[V.heroes[i]], -z / 2, -z - 1, z, z); c.restore(); const kick = p.kick ? Math.sin((p.kick / 11) * Math.PI) : 0; boot((12 + kick * 26) * d * k + w, -kick * 26 * k, -kick * 1.15);
    if (p.ice > 0) { c.fillStyle = 'rgba(150,215,255,.5)'; c.strokeStyle = 'rgba(240,250,255,.9)'; c.lineWidth = 3; c.beginPath(); c.roundRect(-40 * k, -100 * k, 80 * k, 102 * k, 10); c.fill(); c.stroke(); c.beginPath(); c.moveTo(-26 * k, -84 * k); c.lineTo(-8 * k, -92 * k); c.moveTo(-28 * k, -66 * k); c.lineTo(-20 * k, -72 * k); c.stroke(); } c.restore();
    if (p.pow >= 1 && s.phase < 2 && Math.random() < 0.35) fx.burst(x + (Math.random() - 0.5) * 50, y - Math.random() * 70, ['#ffd27a', '#ff9a3c'], 1, 40, 4, 0.5);
    if (tag) { const ty = y - z - 14 + Math.sin(V.t * 5) * 3; c.fillStyle = '#f5ab45'; c.beginPath(); c.moveTo(x - 9, ty - 6); c.lineTo(x + 9, ty - 6); c.lineTo(x, ty + 6); c.fill(); }
  }
  // o: { me — номер своего игрока, names, off — сглаживание после поправок сети }
  V.draw = (c, s, o) => {
    if (V.shake) c.translate((Math.random() - 0.5) * 26 * V.shake, (Math.random() - 0.5) * 26 * V.shake); scene(c); board(c, s, o.names); goal(c, 0); goal(c, 1); const f = o.off;
    if (s.it) { const t = s.it, y = t.y + Math.sin(V.t * 3) * 6, q = c.createRadialGradient(t.x, y, 6, t.x, y, 44); q.addColorStop(0, ['rgba(130,205,255,.9)', 'rgba(120,230,160,.9)', 'rgba(255,190,90,.95)'][t.k]); q.addColorStop(1, 'rgba(255,255,255,0)'); c.globalAlpha = t.t < 120 ? 0.45 + 0.4 * Math.sin(V.t * 12) : 1; c.fillStyle = q; c.beginPath(); c.arc(t.x, y, 44, 0, 7); c.fill(); sprite(c, [IMG.flake, IMG.gift, IMG.star][t.k], t.x, y, 48); c.globalAlpha = 1; }
    man(c, s, 1 - o.me, s.p[1 - o.me].x + f.p[1 - o.me][0], s.p[1 - o.me].y + f.p[1 - o.me][1], false); man(c, s, o.me, s.p[o.me].x + f.p[o.me][0], s.p[o.me].y + f.p[o.me][1], true);
    const x = s.b.x + f.b[0], y = s.b.y + f.b[1]; V.rot += s.b.vx / 60 / BR; c.fillStyle = 'rgba(30,50,90,.3)'; c.beginPath(); c.ellipse(x, G + 3, 16 * (1 - Math.min(0.7, (G - y) / 420)), 4.5, 0, 0, 7); c.fill();
    if (s.b.fire > 0) { fx.burst(x, y, ['#ff7a2c', '#ffd27a', '#ff4a2c'], 3, 90, 7, 0.4); const q = c.createRadialGradient(x, y, 8, x, y, 46); q.addColorStop(0, 'rgba(255,170,60,.95)'); q.addColorStop(1, 'rgba(255,90,20,0)'); c.fillStyle = q; c.beginPath(); c.arc(x, y, 46, 0, 7); c.fill(); }
    if (IMG.fball.complete) sprite(c, IMG.fball, x, y, BR * 2.24, V.rot % 6.283); goal(c, 0, true); goal(c, 1, true); fx.draw(c);
    c.fillStyle = '#fff'; for (const k of flakes) { c.globalAlpha = 0.6; c.beginPath(); c.arc(S.left + k.x * (S.right - S.left) + Math.sin(V.t + k.r * 9) * 8, S.top + k.y * (S.bottom - S.top), k.r, 0, 7); c.fill(); } c.globalAlpha = 1;
    const T = s.phase === 0 && s.tick < 172 ? { text: String(Math.max(1, Math.ceil(s.wait / 57))), color: '#f6ead8', left: 1, max: 1 } : V.text; if (T) { const a = Math.min(1, T.left * 4), z = 1 + Math.max(0, T.left - T.max + 0.18) * 4; c.save(); c.translate(W / 2, G - 236); c.scale(z, z); c.globalAlpha = a; c.font = `${T.text.length > 10 ? 40 : 70}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 12; c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,10,14,.85)'; c.strokeText(T.text, 0, 0); c.fillStyle = T.color; c.fillText(T.text, 0, 0); c.restore(); }
  };
  V.heroes = ['santa', 'snowman']; return V;
}
