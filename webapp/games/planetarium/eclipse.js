// Затмение: идёт на свет одной и той же дорогой, двери и замки ему не мешают. Темнота отодвигает его назад.
import CFG from './config.js';

export class Eclipse {
  constructor(night, need) { Object.assign(this, { night, need: need * 1000, i: 0, light: 0, dark: 0 }); }
  get room() { return CFG.eclipsePath[this.i]; }
  shift(d) { const from = this.room; this.i += d; this.light = 0; this.night.emit('shade', { from, to: this.room, back: d < 0 }); }
  goHome() { this.i = 0; this.light = this.dark = 0; }
  tick(dt) {
    const N = this.night;
    if (N.lamp || N.cams) {
      this.dark = 0; this.light += dt;
      if (this.light >= this.need) { this.shift(1); return this.room === 'control_room'; }
      return false;
    }
    if ((this.dark += dt) >= CFG.eclipseBackSec * 1000) { this.dark = 0; if (this.i) this.shift(-1); else this.light = 0; }
    return false;
  }
}
