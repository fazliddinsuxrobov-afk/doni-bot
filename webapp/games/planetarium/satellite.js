// Спутник: стучит в вентиляции, потом забивает камеры помехами, пока их не перезапустят.
import CFG from './config.js';

export class Satellite {
  constructor(night, range) { Object.assign(this, { night, range, jam: false, warn: false, hold: 0 }); this.plan(); }
  plan() { const [a, b] = this.range; this.left = Math.round((a + this.night.rng() * (b - a)) * 10) * 100; this.warn = this.jam = false; this.hold = 0; }
  tick(dt) {
    const N = this.night;
    if (this.jam) {
      if (!N.resetting || !N.cams) { this.hold = 0; return; }
      if ((this.hold += dt) >= CFG.resetHoldSec * 1000) { this.plan(); N.emit('reset'); N.tricks.did('reset'); }
      return;
    }
    this.left -= dt;
    if (!this.warn && this.left <= 0) { this.warn = true; this.left = CFG.satelliteWarnSec * 1000; N.emit('knock'); } else if (this.warn && this.left <= 0) { this.jam = true; this.hold = 0; N.emit('jam'); }
  }
}
