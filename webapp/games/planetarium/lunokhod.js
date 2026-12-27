// Луноход: стоит, пока на него смотрят через камеру. От закрытой двери сам не уходит, его прогоняют тремя миганиями лампы.
import CFG from './config.js';
import { Walker } from './walker.js';

export class Lunokhod extends Walker {
  constructor(night, chance) { super(night, 'lunokhod', 'workshop', chance, night.n === 1 ? CFG.firstCheck.lunokhodNight1 : CFG.firstCheck.lunokhod); this.blinks = []; this.off = null; }
  held() { return this.night.watching(this.room); }
  arrived() { this.blinks = []; this.off = null; }
  // мигание считается, только пока он стоит у закрытой двери
  lampOff(now) { this.off = this.at && this.night.doors[this.at] ? now : null; }
  lampOn(now) {
    if (this.off == null || !this.at || !this.night.doors[this.at]) return;
    this.blinks.push([this.off, now]); this.off = null;
    const first = this.blinks.at(-CFG.lamp.blinks);
    if (first && now - first[0] <= CFG.lamp.blinkWindowSec * 1000) { this.arrived(); this.goHome(); }
  }
  doorOpened(side) { if (side === this.at) this.arrived(); }
}
