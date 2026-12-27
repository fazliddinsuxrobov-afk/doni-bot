// Картинка с камеры: готовый кадр комнаты, гости, огоньки на стенах, помехи, зерно и полосы.
import { A, canvas, bitmap, idle } from './assets.js';
import { C, Box, glow, grain, once } from './paint.js';
import { SCENES, VIEW, S } from './rooms.js';
import { ROOM_INFO } from './roomdata.js';
import { PLACE, LunokhodArt, CometArt, headGlow, nose } from './actors.js';

const [W, H] = VIEW, WEAK = navigator.deviceMemory <= 3, KEEP = WEAK ? 4 : 10; // столько комнат держим собранными: слабому телефону меньше
const sheet = ([x, y, w, h] = [0, 0, W, H]) => { const c = canvas(w * S, h * S); c.getContext('2d').setTransform(S, 0, 0, S, -x * S, -y * S); c.at = [x, y, w, h]; return c; };
// от самых нужных к редким
const ORDER = ['vestibule', 'corridor_left', 'corridor_right', 'planets', 'star_hall', 'observatory', 'lecturer', 'workshop', 'cloakroom', 'archive'];
export class Cams {
  constructor({ n, name, launches, reduce = false }) { Object.assign(this, { n, name, launches, reduce, t: 0, ready: new Map(), out: sheet(), sheets: {}, art: { lunokhod: new LunokhodArt(), comet: new CometArt() }, grainOn: true }); this.art.lunokhod.reduce = this.art.comet.reduce = reduce; }

  room(id) {
    let q = this.ready.get(id); if (q) { this.ready.delete(id); this.ready.set(id, q); return q; }
    const s = SCENES[id], I = ROOM_INFO[id] || {}; q = { id, s, I, P: new Box(W, H, s.box), stars: I.stars || [], lamps: I.lamps || [], list: s.patches?.(this.n) || [] };
    this.ready.set(id, q); if (this.ready.size > KEEP) { const [old, o] = this.ready.entries().next().value; this.drop(o); this.ready.delete(old); }
    return q;
  }
  drop(q) { for (const k of ['open', 'shut', 'front', 'boss']) if (q[k]) { q[k].width = 1; q[k] = null; } }
  // лист комнаты этой ночи (стены, передний план, дверь) собираем один раз вместе с уликами
  part(q, k, R = A.rooms[q.id] || {}) {
    if (q[k] !== undefined && q[k] !== null) return q[k]; if (!R[k]) return null; const I = q.I, base = k === 'open' || k === 'shut', mine = n => k !== 'boss' && (I.rects?.[n]?.[0] === 'base') === base;
    const c = sheet(base ? undefined : k === 'front' && q.list.some(mine) ? undefined : I.at?.[k]), g = c.getContext('2d'); g.drawImage(R[k], ...(base ? [0, 0, W, H] : I.at?.[k] || [0, 0, W, H]));
    for (const n of q.list) { const im = R[n], [lay, x0, y0, x1, y1] = I.rects?.[n] || []; if (!im || !lay || !mine(n)) continue; if (lay === 'front') g.clearRect(x0, y0, x1 - x0, y1 - y0); g.drawImage(im, x0, y0, x1 - x0, y1 - y0); }
    if (base) q.s.draw?.(g, q.P, this); return (q[k] = c);
  }
  // всё это собираем заранее и понемногу, пока игрок слушает плёнку: первое открытие камер не должно дёргаться
  async warm() {
    if (this.warmed) return; this.warmed = true; const ids = ORDER.slice(0, KEEP); let first = true;
    for (const id of ids) for (const k of WEAK ? ['open', 'front', 'boss'] : ['open', 'front', 'boss', 'shut']) {
      const q = this.room(id), src = A.rooms[id] || {}; if (q[k] || !src[k]) continue; const R = { [k]: await bitmap(src[k]) }; for (const n of q.list) if (src[n]) R[n] = await bitmap(src[n]);
      if (this.dead) return; await idle(); if (this.dead) return; this.part(q, k, R); for (const b of Object.values(R)) b.close?.();
      if (first && k === 'front') { first = false; for (const st of [{ noise: 1 }, { noise: 0.5 }, { who: ['lunokhod'], noise: 0 }, { who: ['comet'], noise: 0, locked: true }]) { await idle(); if (this.dead) return; this.draw({ room: id, ...st }); } }
    }
  }
  close() { this.dead = true; for (const q of this.ready.values()) this.drop(q); this.ready.clear(); for (const c of [this.out, ...Object.values(this.sheets)]) c.width = 1; this.sheets = {}; }
  docPoint(id) { const d = SCENES[id].doc; return d && this.room(id).P.p(d.x, d.y, d.z); }
  update(dt) { this.t += dt; for (const a of Object.values(this.art)) a.update(dt); }
  meet(list) { for (const w of list) this.art[w]?.meet(); }

  // st: { room, who: [], shade, locked, boss: 'открыта ли дверь аппаратной', doc, noise 0..1, nose, still }
  draw(st) {
    const g = this.out.getContext('2d'), t = this.t, all = (c, a = 1) => { if (!c) return; g.globalAlpha = a; g.drawImage(c, ...(c.at || [0, 0, W, H])); g.globalAlpha = 1; };
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.setTransform(S, 0, 0, S, 0, 0);
    if (st.still) { all(st.still); this.film(g, st.noise); return this.out; }
    if (st.noise >= 1) { this.snow(g); return this.out; }
    const shut = st.shade || st.locked; if (!A.rooms[st.room]?.[shut ? 'shut' : 'open']) { this.snow(g); return this.out; } // комната ещё в пути
    const q = this.room(st.room), { P, s } = q;
    all(this.part(q, shut ? 'shut' : 'open')); if (!(st.boss && !st.shade)) all(this.part(q, 'boss'));
    // огоньки-звёзды на стенах; рядом с тем, кто их гасит, стена темнее
    if (st.shade) { const { x, z } = s.shade, [X, Y] = P.p(x, 1.5, z), k = P.scale(z); g.save(); g.translate(X, Y); g.scale(0.62, 1.25); for (let i = 0; i < 2; i++) glow(g, 0, 0, k * 1.55, '#010205', 0.8, 2); g.restore(); }
    else for (let i = 0; i < q.stars.length; i++) { const [x, y] = q.stars[i], a = 0.75 + Math.sin(t * (0.7 + i * 0.13) + i * 2) * 0.2; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 34, '#9dbcff', 0.17 * a); glow(g, x, y, 9, '#cfe0ff', 0.8 * a); g.fillStyle = `rgba(244,248,255,${a})`; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.restore(); }
    if (st.locked) for (const [x, y] of q.lamps) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 60, '#ff3a22', 0.34); glow(g, x, y, 17, '#ff5a3c', 0.95); g.fillStyle = '#ffd2c2'; g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill(); g.restore(); }
    const drawn = (st.who || []).map(w => { const c = (this.sheets[w] ||= sheet()), k = c.getContext('2d'); k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, c.width, c.height); k.setTransform(S, 0, 0, S, 0, 0); return { w, c, r: PLACE[w](st.room, k, P, this.art[w]) }; });
    for (const d of drawn) if (d.r.layer === 'mid') { if (d.r.foot) P.shadow(g, ...d.r.foot); all(d.c); }
    all(this.part(q, 'front')); if (st.doc) this.paper(g, P, s.doc);
    for (const d of drawn) if (d.r.layer === 'top') { if (d.r.foot) P.shadow(g, ...d.r.foot); all(d.c); }
    s.live?.(g, t, this, q.I);
    for (const { w, r } of drawn) if (w === 'lunokhod') { const lit = this.art.lunokhod.lit; if (r.light) headGlow(g, ...r.light, lit); if (r.back) headGlow(g, ...r.back, 70, 0.5 * lit); if (r.mirror) this.reflect(g, P, lit); }
    if (st.doc) this.spark(g, ...this.docPoint(st.room));
    if (st.nose) nose(g, st.nose, this.art[st.nose], W, H, st.noseLeft);
    this.film(g, st.noise || 0);
    return this.out;
  }
  // шлем в зеркале лекторской
  reflect(g, P, lit) { const q = P.rect('right', 0.5, 1.05, 2.3, 2.45), [X, Y] = P.p(4.1, 1.62, 4.35), k = (1.9 * P.scale(4.35)) / 820; g.save(); g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.clip(); g.save(); g.translate(X, Y); g.scale(-k, k); g.translate(-338, -290); g.globalAlpha = 0.55; this.art.lunokhod.onlyHead(g); g.restore(); headGlow(g, X, Y, 60, lit); g.restore(); }
  // листок лежит на поверхности
  paper(g, P, { x, y, z }) {
    const q = [[-0.13, -0.1], [0.1, -0.15], [0.14, 0.12], [-0.1, 0.16]].map(([i, j]) => P.p(x + i, y + 0.012, z + j)), path = d => { g.beginPath(); q.forEach(([i, j], k) => (k ? g.lineTo(i, j + d) : g.moveTo(i, j + d))); g.closePath(); };
    g.save(); g.fillStyle = 'rgba(0,0,0,.55)'; path(2); g.fill(); const f = g.createLinearGradient(q[0][0], 0, q[2][0], 0); f.addColorStop(0, '#d9c999'); f.addColorStop(1, '#8f7f58'); g.fillStyle = f; path(0); g.fill();
    g.strokeStyle = 'rgba(60,44,22,.55)'; g.lineWidth = 0.7; for (let i = 1; i < 6; i++) { const u = i / 6, m = (A0, B0) => [A0[0] + (B0[0] - A0[0]) * u, A0[1] + (B0[1] - A0[1]) * u], l = m(q[0], q[3]), r = m(q[1], q[2]); g.beginPath(); g.moveTo(l[0] + (r[0] - l[0]) * 0.12, l[1] + (r[1] - l[1]) * 0.12); g.lineTo(l[0] + (r[0] - l[0]) * (i === 5 ? 0.5 : 0.88), l[1] + (r[1] - l[1]) * (i === 5 ? 0.5 : 0.88)); g.stroke(); }
    g.restore();
  }
  // и поблёскивает
  spark(g, X, Y) {
    const a = 0.3 + 0.32 * Math.max(0, Math.sin(this.t * 2.2)); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, X, Y, 30, '#fff1c8', a); g.strokeStyle = `rgba(255,246,220,${a})`; g.lineWidth = 1; g.beginPath(); g.moveTo(X - 17, Y); g.lineTo(X + 17, Y); g.moveTo(X, Y - 11); g.lineTo(X, Y + 11); g.stroke(); g.restore();
  }

  // ---------- плёнка: одинаково для всех кадров ----------
  film(g, noise = 0) {
    g.save(); if (noise > 0) this.tear(g, noise);
    const fill = (mode, a, col) => { g.globalCompositeOperation = mode; g.globalAlpha = a; g.fillStyle = col; g.fillRect(0, 0, W, H); };
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.62; g.drawImage(this.out, 0, 0, W, H); // камера вытягивает темноту
    fill('color', 0.5, '#86a698'); fill('lighter', 0.055, C.cam);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = once('lines', () => { const c = canvas(4, 4), q = c.getContext('2d'); q.fillStyle = 'rgba(0,0,0,.3)'; q.fillRect(0, 0, 4, 1); q.fillStyle = 'rgba(0,0,0,.12)'; q.fillRect(0, 1, 4, 1); return g.createPattern(c, 'repeat'); }); g.fillRect(0, 0, W, H);
    if (this.grainOn) { const x = Math.floor(Math.random() * 256), y = Math.floor(Math.random() * 256); g.save(); g.setTransform(1, 0, 0, 1, -x, -y); g.globalAlpha = 0.17 + noise * 0.5; g.globalCompositeOperation = 'overlay'; g.fillStyle = once('grainp', () => g.createPattern(grain(), 'repeat')); g.fillRect(0, 0, W * S + 256, H * S + 256); g.restore(); }
    // бегущая полоса
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1; const y = ((this.t * 46) % (H + 160)) - 80, q = g.createLinearGradient(0, y - 50, 0, y + 50); q.addColorStop(0, 'rgba(143,179,165,0)'); q.addColorStop(0.5, 'rgba(143,179,165,.06)'); q.addColorStop(1, 'rgba(143,179,165,0)'); g.fillStyle = q; g.fillRect(0, y - 50, W, 100);
    g.globalCompositeOperation = 'source-over'; const v = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,3,3,.8)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    g.restore();
  }
  tear(g, k) { if (this.reduce) return; const o = this.out; for (let i = 0; i < 7; i++) { const y = Math.random() * H, h = 4 + Math.random() * 40 * k, dx = (Math.random() - 0.5) * 120 * k; g.drawImage(o, 0, y * S, o.width, Math.min(h, H - y) * S, dx, y, W, Math.min(h, H - y)); } g.fillStyle = `rgba(160,190,178,${0.12 * k})`; for (let i = 0; i < 12 * k; i++) g.fillRect(0, Math.random() * H, W, 1 + Math.random() * 3); }
  // сплошные помехи
  snow(g) {
    g.save(); g.fillStyle = '#0e1516'; g.fillRect(0, 0, W, H); const p = once('grainp', () => g.createPattern(grain(), 'repeat')), slow = this.reduce ? Math.floor(this.t) : Math.random() * 97 | 0, x = (slow * 83) % 256, y = (slow * 149) % 256;
    g.save(); g.setTransform(1.6, 0, 0, 1.6, -x, -y); g.globalAlpha = 0.36; g.fillStyle = p; g.fillRect(0, 0, W * S + 256, H * S + 256); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'color'; g.fillStyle = C.cam; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    if (!this.reduce) for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(200,220,210,${Math.random() * 0.14})`; g.fillRect(0, Math.random() * H, W, 2 + Math.random() * 22); }
    g.fillStyle = 'rgba(0,0,0,.34)'; for (let y0 = 0; y0 < H; y0 += 3) g.fillRect(0, y0, W, 1); const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.6); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,3,3,.85)'); g.fillStyle = v; g.fillRect(0, 0, W, H); g.restore();
  }
}
