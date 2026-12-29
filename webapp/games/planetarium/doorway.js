// Гость в проёме: готовые кадры вместе с коридором. Снята левая дверь, правая — зеркало.
// Подход идёт все секунды, что дверь открыта: где он дёргается — кадры часто, где ползёт — редко, между ними плавный переход.
// Дальше петля: он ждёт у окошка закрытой створки.
import { bitmap, fetchOne, url } from './assets.js';
import { clamp } from './paint.js';

const AT = [46, 328, 182, 504], SPAN = 5, LOOP = 2.4, SOFT = 0.25;
// когда снят каждый кадр подхода, секунды
const T_ON = [0, 0.25, 0.5, 0.57, 0.64, 0.71, 0.78, 0.86, 0.95, 1.1, 1.3, 1.5, 1.7, 1.9, 2, 2.07, 2.14, 2.21, 2.28, 2.36, 2.5, 2.75, 3, 3.25, 3.5, 3.6, 3.66, 3.72, 3.78, 3.85, 3.93, 4.05, 4.2, 4.35, 4.5, 4.6, 4.7, 4.8, 4.9, 5];
const T_OFF = [0, 2, 5, 8, 11, 13, 16, 19, 22, 24, 27, 30, 33, 35, 37, 39].map(i => T_ON[i]);
// лист: столбцы, строки, моменты подхода, сколько кадров в петле. С выключенной лампой видно меньше, и кадров меньше
const KIND = { on: [8, 6, T_ON, 8], off: [5, 4, T_OFF, 4] };
const SHEETS = {}; let job = null;
// k — точек экрана на единицу комнаты: крупнее телефону не нужно. Пока листы не пришли, гостя рисует прежний код
export const loadDoor = (k, seen = () => {}) => (job ||= (async () => {
  for (const who of ['lunokhod', 'comet']) for (const m of ['on', 'off']) { const im = await fetchOne(url(`door/${who}_go_${m}.webp`)); if (im.width < 9) continue; const [c, r] = KIND[m]; SHEETS[`${who}_${m}`] = await bitmap(im, AT[2] * c * k, AT[3] * r * k); seen(SHEETS[`${who}_${m}`]); }
})());
export class Guest {
  constructor(id) { this.id = id; this.t = 0; this.at = 0; this.k = 0; this.here = true; this.hid = null; this.shut = false; }
  static ready(id) { return !!(SHEETS[`${id}_on`] && SHEETS[`${id}_off`]); }
  update(dt) { this.t += dt; this.k = clamp(this.k + (this.here ? dt : -dt) / SOFT); if (this.hid != null) this.hid = clamp(this.hid + (this.shut ? dt : -dt) / SOFT); }
  get gone() { return !this.here && this.k <= 0; }
  leave() { this.here = false; }
  // near: 0 только пришёл, 1 — вошёл. shut: 0 открыта, 1 закрыта; пока створка закрывает почти весь проём, он незаметно переходит к окошку
  aim(near, shut) { this.here = true; this.at = clamp(near) * SPAN; this.shut = shut > 0.6; this.hid ??= this.shut ? 1 : 0; }
  draw(g, side, wx, L) {
    if (this.k <= 0) return; const [x, y, w, h] = AT, hid = this.hid || 0;
    const show = (m, a) => {
      const im = SHEETS[`${this.id}_${m}`], [cols, rows, T, loop] = KIND[m], cw = im.width / cols, ch = im.height / rows;
      const one = (i, q) => { if (q <= 0.004) return; g.globalAlpha = q; g.drawImage(im, (i % cols) * cw + 0.5, Math.floor(i / cols) * ch + 0.5, cw - 1, ch - 1, x, y, w, h); };
      if (hid < 1) { let i = 0; while (i < T.length - 2 && T[i + 1] <= this.at) i++; const u = clamp((this.at - T[i]) / (T[i + 1] - T[i])); one(i, a); one(i + 1, a * u); }
      if (hid > 0) { const p = ((this.t % LOOP) / LOOP) * loop, i = Math.floor(p); one(T.length + i, a * hid); one(T.length + ((i + 1) % loop), a * hid * (p - i)); }
    };
    g.save(); if (side === 'left') g.translate(wx, 0); else { g.translate(wx + 1120, 0); g.scale(-1, 1); }
    if (L < 1) show('off', this.k); if (L > 0) show('on', this.k * L);
    g.globalAlpha = 1; g.restore();
  }
}
