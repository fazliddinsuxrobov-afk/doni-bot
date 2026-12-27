// Общее у Лунохода и Кометы: ходят по комнатам, приходят к двери аппаратной, входят, когда дверь перед ними была открыта 5 с в сумме.
import CFG from './config.js';
import { ROOMS, route, toDoor } from './map.js';

export class Walker {
  constructor(night, id, home, chance, first) {
    Object.assign(this, { night, id, home, chance, room: home, at: null, check: first * 1000, kill: 0, wait: 0, stuck: false });
  }
  // шаг вперёд с шансом этой ночи; в темноте смелее
  tryMove() {
    const N = this.night;
    if (this.at || this.held()) return false;
    if (N.rng() >= this.chance + (N.lamp ? 0 : CFG.lamp.darkBonus)) return false;
    return this.step();
  }
  held() { return false; }
  step() {
    const N = this.night, side = ROOMS[this.room].door;
    if (side && N.walkers.some(w => w !== this && w.at === side)) return false; // у двери уже стоят: второй ждёт в коридоре своей очереди
    if (side) { this.at = side; this.kill = this.wait = 0; this.arrived?.(); N.emit('door', { who: this.id, side }); return true; }
    const to = route(this.room, N.lock.room, N.rng);
    if (!to) return false;
    this.go(to); return true;
  }
  go(to) { const from = this.at ? `door_${this.at}` : this.room; this.room = to; this.at = null; this.kill = this.wait = 0; this.night.emit('move', { who: this.id, from, to }); }
  // уход от двери к себе: проходит и в запертую комнату
  goHome() { const side = this.at; this.go(this.home); this.check = CFG.moveCheckSec * 1000; this.night.emit('gone', { who: this.id, side }); }
  tick(dt) {
    const N = this.night;
    if (this.at) {
      if (N.doors[this.at]) this.closed?.(dt); else { this.wait = 0; this.kill += dt; if (this.kill >= CFG.openDoorKillSec * 1000) return true; }
      return false;
    }
    if ((this.check -= dt) <= 0) { this.check += CFG.moveCheckSec * 1000; this.tryMove(); }
    return false;
  }
  far() { return this.at ? { steps: 0, sides: [this.at] } : toDoor(this.room); }
}
