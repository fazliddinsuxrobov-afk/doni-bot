// Гость в проёме: готовые кадры вместе с коридором. Снята левая дверь, правая — зеркало.
// Позы: 0..3 — всё ближе ко входу, 4 — у окошка закрытой створки. В каждой два кадра: выдох и вдох.
import { bitmap, fetchOne, url } from './assets.js';
import { clamp } from './paint.js';

const AT = [46, 328, 182, 504], COLS = 5, NEAR = [0.2, 0.48, 0.76], BACK = 0.05, WINDOW = 4, BLINK = 0.16, SOFT = 0.5;
// листы кадров: пока не пришли, гостя рисует прежний код
const SHEETS = {}; let job = null;
// k — точек экрана на единицу комнаты: крупнее телефону не нужно
export const loadDoor = (k, seen = () => {}) => (job ||= (async () => { for (const n of ['lunokhod_on', 'lunokhod_off', 'comet_on', 'comet_off']) { const im = await fetchOne(url(`door/${n}.webp`)); if (im.width < 9) continue; SHEETS[n] = await bitmap(im, AT[2] * COLS * k, AT[3] * 2 * k); seen(SHEETS[n]); } })());
const pick = (near, was) => { let p = 0; NEAR.forEach((n, i) => { if (near >= n - (was > i && was < WINDOW ? BACK : 0)) p = i + 1; }); return p; };
export class Guest {
  constructor(id) { this.id = id; this.t = 0; this.pose = -1; this.from = -1; this.k = 1; }
  static ready(id) { return !!(SHEETS[`${id}_on`] && SHEETS[`${id}_off`]); }
  update(dt) { this.t += dt; this.k = Math.min(1, this.k + dt / (this.calm ? SOFT : BLINK)); }
  // shut: 0 открыта, 1 закрыта; пока створка закрывает почти весь проём, поза меняется незаметно
  get gone() { return this.pose < 0 && this.k >= 1; }
  leave(calm) { this.calm = calm; if (this.pose < 0) return; this.from = this.pose; this.pose = -1; this.k = 0; }
  aim(near, shut, calm) { this.calm = calm; const p = shut > 0.6 ? WINDOW : pick(near, this.pose); if (p === this.pose) return; this.from = this.pose; this.pose = p; this.k = 0; }
  draw(g, side, wx, L) {
    const n = this.id, [x, y, w, h] = AT, on = SHEETS[`${n}_on`], off = SHEETS[`${n}_off`], air = 0.5 - 0.5 * Math.cos(this.t * 1.9), hid = this.pose === WINDOW || this.from === WINDOW;
    const one = (im, p, b, a) => { if (a <= 0.004) return; const cw = im.width / COLS, ch = im.height / 2; g.globalAlpha = a; g.drawImage(im, p * cw + 0.5, b * ch + 0.5, cw - 1, ch - 1, x, y, w, h); };
    const pose = (p, a) => { if (p < 0 || a <= 0) return; if (L < 1) { one(off, p, 0, a); one(off, p, 1, a * air); } if (L > 0) { one(on, p, 0, a * L); one(on, p, 1, a * L * air); } };
    g.save(); if (side === 'left') g.translate(wx, 0); else { g.translate(wx + 1120, 0); g.scale(-1, 1); }
    if (this.calm || hid) { if (this.k < 1) pose(this.from, this.pose < 0 ? 1 - this.k : 1); pose(this.pose, this.k); } // спокойный режим: без мигания
    else { // лампа в коридоре гаснет на миг, и он уже ближе
      pose(this.k < 0.45 ? this.from : this.pose, 1); const dark = 1 - Math.abs(clamp(this.k / 0.9) - 0.5) * 2; if (dark > 0 && this.k < 1) { g.globalAlpha = 0.86 * dark; g.fillStyle = '#020308'; g.fillRect(x, y, w, h); }
    }
    g.globalAlpha = 1; g.restore();
  }
}
