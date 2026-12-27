// Комета: идёт на звук. Динамик уводит её в соседнюю комнату, у закрытой двери ждёт и уходит сама.
import CFG, { MORE } from './config.js';
import { ROOMS, near } from './map.js';
import { Walker } from './walker.js';

export class Comet extends Walker {
  constructor(night, chance) { super(night, 'comet', 'planets', chance, CFG.firstCheck.comet); this.heard = -1e9; this.lure = null; }
  // шум: закрылась дверь, щёлкнул замок, дочитали в микрофон — проверка вне очереди
  noise() {
    const N = this.night;
    if (N.t - this.heard < CFG.cometNoiseGapSec * 1000) return;
    this.heard = N.t;
    if (this.at || this.lure || this.room === N.lock.room) return;
    this.tryMove();
  }
  // динамик в комнате room
  call(room) {
    const N = this.night, here = this.at ? ROOMS[room].door === this.at : near(this.room, room);
    if (!here || this.lure || room === N.lock.room || (!this.at && this.room === N.lock.room)) return false;
    this.lure = { to: room, left: MORE.lureSec * 1000 }; N.emit('lure', { to: room });
    return true;
  }
  closed(dt) { if ((this.wait += dt) >= CFG.cometWaitSec * 1000) this.goHome(); }
  tick(dt) {
    if (this.lure) {
      if ((this.lure.left -= dt) > 0) return false;
      const { to } = this.lure; this.lure = null;
      if (to !== this.night.lock.room && (this.at || this.room !== this.night.lock.room)) this.go(to);
      this.check = CFG.moveCheckSec * 1000; return false;
    }
    return super.tick(dt);
  }
  goHome() { this.lure = null; super.goHome(); }
}
