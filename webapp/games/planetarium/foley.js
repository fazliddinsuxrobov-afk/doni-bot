// Кто как звучит: по местам персонажей на карте. Сюда приходят события ночи и каждый кадр — сама ночь.
import CFG, { MORE } from './config.js';
import { IDS, sideOf } from './map.js';
import { SAY } from './story.js';
import { hasFile } from './sound.js';

const between = (a, b) => a + Math.random() * (b - a), S = s => (s === 'left' ? -1 : 1);
export class Foley {
  // sound, caption(текст), buzz(сила)
  constructor(sound, caption, buzz) { Object.assign(this, { sound, caption, buzz, heel: 0, late: 0, creak: 0, drag: 0, feel: 0, scratch: 1.5, knocks: 0, knockT: 0, steps: [], said: {} }); }
  say(key, text, gap = 3.2) { const t = this.t || 0; if (t - (this.said[key] ?? -99) < gap) return; this.said[key] = t; this.caption(text); }
  event(type, d, N) {
    const { sound: s } = this;
    if (type === 'panel') {
      if (d.what === 'door') { s.play('door_slam', { side: S(d.side) * 0.9, gain: d.shut ? 0.62 : 0.36, rate: d.shut ? 1 : 0.86 }); this.buzz('medium'); }
      if (d.what === 'lamp') { s.play('lamp_click', { gain: 0.5, side: -0.2 }); this.buzz('light'); if (!d.on && N.eclipse?.room === 'corridor_left') { this.hush(); this.quietScratch = true; s.play('breath_out', { side: -0.9, gain: 0.4, dist: 'door' }); } }
      if (d.what === 'cams') { s.play('relay_click', { gain: 0.3 }); if (d.on) this.late = 1; }
    }
    if (type === 'speaker') { const o = { side: sideOf(d.room), dist: 'far', gain: 1 }; if (hasFile('here_please')) s.play('here_please', { ...o, dist: 'corridor', vary: false }); else s.tones(o); }
    if (type === 'lock' || type === 'unlock') { s.play('lock_click', { side: sideOf(d.room), gain: type === 'lock' ? 0.8 : 0.6, dist: 'near' }); if (type === 'lock') this.buzz('medium'); }
    if (type === 'push') { s.play('door_push', { side: sideOf(d.room), dist: 'far', gain: 1.5 }); this.say('push', SAY.push, 1.5); }
    if (type === 'knock') { this.knocks = 3; this.knockT = 0; this.caption(SAY.vent); }
    if (type === 'echo') { s.play(`echo_${d.n}`, { side: S(d.side), dist: 'corridor', gain: 0.8, vary: false, rate: 0.93 }); this.caption(SAY.whisper); }
    if (type === 'move' && !d.to.startsWith('corridor')) this.pass(d, N);
    if (type === 'door') { // пришёл к двери аппаратной
      const x = S(d.side); this.buzz('soft'); setTimeout(() => this.buzz('soft'), 160);
      if (d.who === 'lunokhod') { s.play('wheel_creak', { side: x, dist: 'door', gain: 0.5, delay: 0.28 }); this.creak = between(4, 7); this.say('wheels', SAY.wheels(d.side), 0); } else { this.feel = 0.3; this.say('cables', SAY.cables(d.side), 0); }
    }
    if (type === 'gone') { const x = S(d.side), n = d.who === 'lunokhod' ? 'wheel_creak' : 'cable_drag'; s.play(n, { side: x, dist: 'corridor', gain: 0.7 }); s.play(n, { side: x * 0.7, dist: 'far', gain: 0.8, delay: 1.1 }); }
  }
  // прошёл через дальнюю комнату: глухо, но сторона слышна
  pass(d, N) { const side = sideOf(d.to); if (d.who === 'lunokhod') { const n = N.cams ? 1 : 3; for (let i = 0; i < n; i++) this.steps.push([i * MORE.heelMs + between(-MORE.heelSpread, MORE.heelSpread), side]); } else this.sound.play('cable_drag', { side, dist: 'far', gain: 0.9 }); }

  update(dt, N) {
    const s = this.sound, ms = dt * 1000; this.t = (this.t || 0) + dt;
    this.steps = this.steps.filter(x => { if ((x[0] -= ms) > 0) return true; s.play('heel_step', { side: x[1], dist: 'far', gain: 0.9 }); return false; });
    const L = N.lunokhod, C = N.comet, E = N.eclipse, side = r => (r === 'corridor_left' ? 'left' : r === 'corridor_right' ? 'right' : null), frozen = !!N.freeze;
    // каблуки в коридоре; если открыть камеры, замирают на один шаг позже
    const ls = !L.at && side(L.room);
    if (ls !== this.where) { this.where = ls; this.run = MORE.heelRun[0]; this.heel = 0; }
    if (ls && !frozen && (!N.cams || this.late > 0)) { if ((this.heel -= ms) <= 0) { this.heel = MORE.heelMs + between(-MORE.heelSpread, MORE.heelSpread); if (--this.run <= 0) { this.run = MORE.heelRun[1]; this.heel += between(...MORE.heelRest) * 1000; } if (N.cams) this.late--; s.play('heel_step', { side: S(ls), dist: 'corridor', gain: 0.85 }); this.say('heels', SAY.heels(ls)); } }
    if (L.at && !frozen && (this.creak -= dt) <= 0) { this.creak = between(4, 8); s.play('wheel_creak', { side: S(L.at), dist: 'door', gain: 0.4 }); this.say('wheels', SAY.wheels(L.at)); }
    // кабели и щётки
    const cs = C && !C.at && side(C.room);
    s.loop('brush', 'brush_loop', cs && !frozen ? 0.16 : 0, { side: S(cs), dist: 'corridor' });
    if (cs && !frozen && (this.drag -= dt) <= 0) { this.drag = between(1.5, 2.3); s.play('cable_drag', { side: S(cs), dist: 'corridor', gain: 0.75 }); this.say('cables', SAY.cables(cs)); }
    if (C?.at && !frozen && (this.feel -= dt) <= 0) { this.feel = between(2.3, 2.9); const x = S(C.at), at = C.at; s.play('door_feel', { side: x, dist: 'door', gain: 0.6 }); s.play('handle_jerk', { side: x, dist: 'door', gain: 0.55, delay: 1.35 }); this.say('handle', SAY.handle(at), 2); }
    // дыхание за закрытой дверью
    for (const d of ['left', 'right']) { const on = !frozen && N.doors[d] && N.atDoor(d).length > 0; s.loop(`breath_${d}`, 'breath_loop', on ? 0.3 : 0, { side: S(d), dist: 'door' }); if (on) this.say(`breath_${d}`, SAY.breath, 6); }
    // ладонь по стене: долго, пауза, два коротких рывка. В темноте молчит
    if (E?.room === 'corridor_left' && !frozen) { if (!N.lamp && !N.cams) this.quietScratch = true; else if (this.quietScratch) { this.quietScratch = false; this.scratch = 0.6; } if (!this.quietScratch && (this.scratch -= dt) <= 0) { this.scratch = between(5.5, 8); this.hush(); this.scr = [[0.45, 0, 0.85], [0.4, 3.4, 2.1], [0.45, 4, 2.3]].map(([gain, delay, rate]) => s.play('wall_scratch', { side: -0.95, dist: 'door', gain, delay, rate })); this.say('scratch', SAY.scratch, 2); } } else { this.scratch = 0.4; if (this.scr) this.hush(); }
    // перестук в вентиляции
    if (this.knocks > 0) { this.knocks -= dt; if ((this.knockT -= dt) <= 0) { this.knockT = between(0.07, 0.19); s.play('vent_knock', { side: Math.sin(this.knocks * 2.2) * 0.7, up: 1, gain: 0.5 }); } }
  }
  hush() { for (const h of this.scr || []) h?.stop(0.02); this.scr = null; }
  // насколько близко расправа: гудение лампы становится выше
  static hunt(N) { return N.dead || N.freeze ? 0 : Math.max(0, ...N.walkers.map(w => (w.at && !N.doors[w.at] ? w.kill / (CFG.openDoorKillSec * 1000) : 0))); }
  static tone(room) { return IDS.indexOf(room); }
}
