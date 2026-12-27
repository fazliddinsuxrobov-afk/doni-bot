// Логика ночи без рисования и звука. Шаг 100 мс, наружу сообщает через emit(событие, данные).
import CFG, { MORE } from './config.js';
import { ROOMS, lockable } from './map.js';
import { Lunokhod } from './lunokhod.js';
import { Comet } from './comet.js';
import { Satellite } from './satellite.js';
import { Eclipse } from './eclipse.js';
import { Tricks } from './tricks.js';

const S = 1000, hour = h => h * CFG.hourSec * S;
export const DOC_ROOM = { 1: 'vestibule', 2: 'archive', 3: 'workshop', 4: 'planets', 5: 'lecturer' };

export class Night {
  // docs — найденные документы, photo — есть ли снимок, fakeDone — было ли ложное утро, from — с какого часа начать (для проверки)
  constructor(n, { rng = Math.random, emit = () => {}, docs = [], photo = false, fakeDone = false, from = 0 } = {}) {
    Object.assign(this, { n, rng, emit, docs: [...docs], photo, fakeDone, t: hour(from), end: CFG.nightSec * S });
    this.now = this.t; // время с точностью до касания, его ведёт игра
    this.energy = CFG.energy.start;
    this.doors = { left: false, right: false }; // true — закрыта
    this.lamp = true; this.lampAt = -1e9; this.cams = false; this.room = 'workshop';
    this.speaker = { cd: 0, last: null };
    this.lock = { room: null, left: 0, cd: 0, push: 0 };
    this.mic = { held: false, hold: 0, reads: 0, gap: 0 };
    this.docHold = 0; this.docHeld = false; this.resetting = false;
    this.presses = []; // что и когда нажимал игрок
    this.freeze = null; this.outage = null; this.over = null; this.clockAs = null;
    this.god = false; this.freeLock = false;
    const c = CFG.nights[n];
    this.lunokhod = new Lunokhod(this, c.lunokhod);
    this.comet = c.comet ? new Comet(this, c.comet) : null;
    this.satellite = c.satellite ? new Satellite(this, c.satellite) : null;
    this.eclipse = c.eclipse ? new Eclipse(this, c.eclipse) : null;
    this.tricks = new Tricks(this);
  }

  // ---------- что сейчас ----------
  get jam() { return !!this.satellite?.jam; }
  get walkers() { return [this.lunokhod, this.comet].filter(Boolean); }
  get minutes() { return (this.t / this.end) * 360; }
  get clock() { const m = this.clockAs ?? Math.min(360, Math.max(this.clockMin || 0, Math.floor(this.minutes / 10 + 1e-6) * 10)); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  get use() { const E = CFG.energy; return E.base + (this.lamp ? E.lamp : 0) + (this.doors.left + this.doors.right) * E.door + (this.cams ? E.cameras : 0); }
  // деления расхода, от 1 до 5: столько включено приборов
  get level() { return 1 + this.lamp + this.doors.left + this.doors.right + this.cams; }
  get final() { return this.freeze?.kind === 'final'; }
  get dead() { return !!(this.over || this.outage || this.freeze?.kind === 'morning'); } // кнопки не работают
  watching(room) { return this.cams && !this.jam && this.room === room; }
  atDoor(side) { return this.walkers.filter(w => (side ? w.at === side : w.at)); }

  // ---------- действия игрока ----------
  press(kind) { this.presses.push([Math.round(this.now), kind]); if (this.presses.length > MORE.rare.presses) this.presses.shift(); }
  can() { return !this.dead && !this.mic.held; }
  spend(x) { if (!this.freeze) this.energy = Math.max(0, this.energy - x); }
  door(side) {
    if (!this.can() || this.cams) return false;
    const shut = this.doors[side] = !this.doors[side];
    this.press(shut ? 'shut' : 'open'); this.emit('panel', { what: 'door', side, shut });
    if (!shut) this.lunokhod.doorOpened(side);
    if (!this.freeze) { if (shut) this.comet?.noise(); this.tricks.did('door'); }
    return true;
  }
  lampTap() {
    if (!this.can() || this.cams || this.now - this.lampAt < CFG.lamp.tapGapMs) return false;
    this.lampAt = this.now; this.lamp = !this.lamp; this.press('lamp'); this.emit('panel', { what: 'lamp', on: this.lamp });
    if (this.lamp) { this.spend(CFG.energy.lampOn); if (!this.freeze) this.lunokhod.lampOn(this.now); } else if (!this.freeze) this.lunokhod.lampOff(this.now);
    return true;
  }
  camsTap() {
    if (!this.can()) return false;
    this.cams = !this.cams; this.resetting = this.docHeld = false; this.press('cams'); this.emit('panel', { what: 'cams', on: this.cams });
    if (!this.freeze) { this.tricks.did(this.cams ? 'camsOpen' : 'camsShut'); }
    return true;
  }
  look(room) {
    if (!this.can() || !this.cams || !ROOMS[room]) return false;
    const other = room !== this.room;
    this.room = room; this.docHeld = false; this.press('room');
    if (other) { this.emit('look', { room }); if (!this.freeze) this.tricks.did('look'); }
    return true;
  }
  get speakerWhy() { return this.jam ? 'jam' : this.speaker.cd > 0 ? 'cd' : this.speaker.last === this.room ? 'same' : ''; }
  speak() {
    if (!this.can() || !this.cams || this.freeze || this.speakerWhy) return false;
    this.speaker = { cd: CFG.speakerCooldownSec * S, last: this.room };
    this.spend(CFG.energy.speaker); this.press('speaker'); this.emit('speaker', { room: this.room });
    this.comet?.call(this.room);
    return true;
  }
  get lockWhy() { return this.n < CFG.lock.fromNight ? 'night' : this.jam ? 'jam' : !lockable(this.room) ? 'corridor' : this.lock.cd > 0 && !this.freeLock ? 'cd' : ''; }
  lockTap() {
    if (!this.can() || !this.cams || this.freeze || this.lockWhy) return false;
    const L = CFG.lock;
    this.lock = { room: this.room, left: L.durationSec * S, cd: this.freeLock ? 0 : L.cooldownSec * S, push: this.pushIn() };
    if (!this.freeLock) this.spend(L.cost);
    this.press('lock'); this.emit('lock', { room: this.room });
    this.comet?.noise();
    return true;
  }
  pushIn() { const [a, b] = MORE.pushSec; return (a + this.rng() * (b - a)) * S; }
  // удержания: перезапуск камер, находка, микрофон
  reset(on) { this.resetting = !!on && this.can() && this.cams && this.jam; if (on) this.press('reset'); return this.resetting; }
  get docHere() { return !this.freeze && this.watching(DOC_ROOM[this.n]) && !this.docs.includes(this.n) && this.t >= hour(CFG.document.fromHour) && this.t < hour(CFG.document.toHour); }
  doc(on) { this.docHeld = !!on && this.can() && this.docHere; if (!this.docHeld) this.docHold = 0; return this.docHeld; }
  get micShown() { return this.n === 5 && this.t >= hour(CFG.mic.fromHour); }
  get micReady() { return this.micShown && !this.cams && !this.freeze && !this.dead && this.mic.gap <= 0 && this.mic.reads < CFG.mic.reads; }
  speakMic(on) {
    if (on === this.mic.held) return false;
    if (on && !this.micReady) return false;
    this.mic.held = !!on; this.mic.hold = 0; if (on) this.press('mic');
    this.emit('mic', { on: !!on, read: this.mic.reads + 1 });
    return true;
  }

  // ---------- шаг времени ----------
  tick() {
    if (this.over) return;
    const dt = CFG.tickMs;
    if (this.freeze) { this.frozen(dt); return; }
    this.t += dt; this.now = this.t;
    if (this.outage) { this.dark(dt); return; }
    this.spend(this.use * dt / S);
    this.speaker.cd = Math.max(0, this.speaker.cd - dt);
    this.tickLock(dt);
    this.tickHolds(dt);
    if (this.freeze) return; // дочитали третий раз
    // при нескольких проигрышах сразу порядок такой: Затмение, Луноход, Комета
    this.satellite?.tick(dt);
    const hit = [];
    for (const who of ['eclipse', 'lunokhod', 'comet']) if (this[who]?.tick(dt)) hit.push(who);
    if (this.t >= this.end) { this.finish({ kind: 'win' }); return; }
    if (hit.length && this.die(hit[0], hit)) return;
    if (this.energy <= 0) { this.blackout(); return; }
    this.tricks.tick(dt);
  }
  tickLock(dt) {
    const L = this.lock; L.cd = Math.max(0, L.cd - dt);
    if (!L.room) return;
    if (this.walkers.some(w => !w.at && w.room === L.room) && (L.push -= dt) <= 0) { L.push = this.pushIn(); this.emit('push', { room: L.room }); }
    if ((L.left -= dt) <= 0) { const { room } = L; L.room = null; L.left = 0; this.emit('unlock', { room }); }
  }
  tickHolds(dt) {
    if (this.docHeld) {
      if (!this.docHere) this.doc(false);
      else if ((this.docHold += dt) >= CFG.document.holdSec * S) { this.docs.push(this.n); this.docHeld = false; this.docHold = 0; this.emit('document', { n: this.n }); }
    }
    const M = this.mic; M.gap = Math.max(0, M.gap - dt);
    if (M.held && (M.hold += dt) >= CFG.mic.holdSec * S) {
      M.held = false; M.hold = 0; M.reads++; M.gap = CFG.mic.gapSec * S;
      const last = M.reads >= CFG.mic.reads;
      this.energy = Math.max(last ? 0.1 : 0, this.energy - CFG.energy.mic); // последнее чтение не обрывается пустой шкалой: дальше расход стоит
      this.emit('read', { n: M.reads });
      this.comet?.noise();
      if (last) { this.freeze = { kind: 'final', left: CFG.finalPauseSec * S, hold: 0 }; this.emit('final'); }
    }
  }
  frozen(dt) {
    const F = this.freeze; F.left -= dt; this.now += dt;
    if (F.kind === 'morning') { if (F.left <= 0) this.tricks.morningOver(); return; }
    const all = [1, 2, 3, 4, 5].every(n => this.docs.includes(n));
    F.hold = all && !this.lamp && !this.cams && !this.doors.left && !this.doors.right ? F.hold + dt : 0;
    if (F.hold >= CFG.finalHoldSec * S) this.finish({ kind: 'ending', n: 3 }); else if (F.left <= 0) this.finish({ kind: 'ending', n: 2 });
  }

  // ---------- энергия кончилась ----------
  blackout() {
    const [a, b] = CFG.energy.outageSec;
    this.outage = { t: 0, left: (a + this.rng() * (b - a)) * S, count: 0 };
    this.doors.left = this.doors.right = this.lamp = this.cams = this.mic.held = this.resetting = this.docHeld = false;
    this.emit('blackout');
  }
  dark(dt) {
    const O = this.outage; O.t += dt; O.left -= dt;
    if (this.t >= this.end) { this.finish({ kind: 'win', voice: true }); return; }
    if (O.left <= 0) {
      // приходит тот, кто ближе к своей двери; поровну — Луноход
      const L = this.lunokhod.far(), C = this.comet?.far(), who = C && C.steps < L.steps ? 'comet' : 'lunokhod', { sides } = who === 'comet' ? C : L;
      if (this.god) { this.outage = null; this.energy = 100; this.lamp = true; this.emit('panel', { what: 'lamp', on: true }); return; }
      this.finish({ kind: 'dead', who, side: sides[Math.floor(this.rng() * sides.length)], outage: true }); return;
    }
    const k = Math.floor((O.t - MORE.silenceSec * S) / S) + 1;
    if (O.t >= MORE.silenceSec * S && k > O.count) { O.count = k; this.emit('count', { k }); }
  }

  // ---------- конец ----------
  die(who, all) {
    if (this.god) { for (const w of all) this[w].goHome(); return false; }
    this.finish({ kind: 'dead', who, side: who === 'eclipse' ? 'left' : this[who].at });
    return true;
  }
  finish(over) { this.over = over; this.mic.held = this.resetting = this.docHeld = false; this.emit('over', over); }
}
