// Ложные испуги, ложное утро, редкие события и повтор голоса из коридора. Никого не двигают и энергию не тратят.
import CFG, { MORE } from './config.js';

const S = 1000, T = MORE.tricks;
export class Tricks {
  constructor(night) {
    this.night = night; const N = night, r = N.rng;
    this.plan = []; this.last = -1e9; this.rare = null; this.echoAt = null; this.ring = 0;
    if (N.n >= T.fromNight) {
      let x = r(), k = 0; while (k < T.counts.length - 1 && x >= T.counts[k]) x -= T.counts[k++];
      const [a, b] = T.windowSec, at = Array.from({ length: k }, () => a + r() * (b - a)).sort((p, q) => p - q);
      if (k === 2 && at[1] - at[0] < T.gapSec) { if (at[0] + T.gapSec <= b) at[1] = at[0] + T.gapSec; else at[0] = at[1] - T.gapSec; }
      this.plan = at.map(t => ({ at: t * S, kind: this.kinds()[Math.floor(r() * this.kinds().length)] }));
    }
    if (N.n >= MORE.rare.fromNight) this.rare = ['call', 'morse', 'room'].find(() => r() < CFG.rareEventChance) || null;
    if (N.n >= MORE.echo.fromNight) { const [a, b] = MORE.echo.windowSec; this.echoAt = (a + r() * (b - a)) * S; }
  }
  kinds() { const N = this.night; return ['lens', 'behind', 'knock', ...(N.satellite && N.n >= T.photoFromNight && !N.photo ? ['photo'] : [])]; }

  // игрок что-то сделал: не пора ли испугать
  did(what) {
    const N = this.night;
    if (what === 'look' && this.rare === 'room' && !N.jam) { this.rare = null; N.emit('rare', { kind: 'room' }); return; }
    const p = this.plan[0];
    if (!p || N.t < p.at || N.t - this.last < T.gapSec * S || N.atDoor().length || N.mic.held) return;
    const { left, right } = N.doors, fits = { lens: what === 'look' && !N.jam, behind: what === 'camsShut', knock: what === 'door' && left !== right, photo: what === 'reset' && !N.photo }[p.kind];
    if (!fits) return;
    this.plan.shift(); this.last = N.t;
    const data = { kind: p.kind };
    if (p.kind === 'lens' || p.kind === 'behind') { const w = N.walkers; data.who = w[Math.floor(N.rng() * w.length)].id; }
    if (p.kind === 'knock') data.side = left ? 'left' : 'right';
    if (p.kind === 'photo') N.photo = true;
    N.emit('trick', data);
  }
  tick() {
    const N = this.night, m = N.minutes, R = MORE.rare, F = MORE.fakeMorning;
    if (N.n === F.night && !N.fakeDone && !this.missed && m >= F.atMin) {
      if (N.atDoor().length || N.energy <= 0) this.missed = true; // в следующий раз
      else { N.fakeDone = true; N.freeze = { kind: 'morning', left: F.holdSec * S }; N.mic.held = false; N.clockAs = 360; N.emit('fakeMorning'); return; }
    }
    if (this.rare === 'call' && m >= R.callMin) { this.rare = null; N.clockAs = N.clockMin = R.callMin; /* назад часы не идут */ this.ring = R.rings; this.ringT = 0; }
    if (this.ring && (this.ringT -= CFG.tickMs) <= 0) { this.ring--; this.ringT = 4000; N.emit('ring', { left: this.ring }); if (!this.ring) this.ringEnd = N.t + 2500; }
    if (this.ringEnd && N.t >= this.ringEnd) { this.ringEnd = 0; N.clockAs = null; N.emit('ringStop'); }
    if (this.rare === 'morse' && N.watching(N.lunokhod.room) && !N.lunokhod.at) { this.rare = null; N.emit('rare', { kind: 'morse' }); }
    if (this.echoAt != null && N.t >= this.echoAt) {
      const free = ['left', 'right'].filter(s => !N.atDoor(s).length && !N.walkers.some(w => !w.at && w.room === `corridor_${s}`) && N.eclipse?.room !== `corridor_${s}`);
      if (N.t > MORE.echo.windowSec[1] * S) this.echoAt = null;
      else if (free.length) { this.echoAt = null; N.emit('echo', { side: free[Math.floor(N.rng() * free.length)], n: 1 + Math.floor(N.rng() * 3) }); }
    }
  }
  // сняли трубку
  answer() {
    const N = this.night;
    if (!this.ring && !this.ringEnd) return null;
    this.ring = 0; this.ringEnd = 0; N.clockAs = null;
    const list = N.presses.slice(-MORE.rare.presses), end = list.at(-1)?.[0] || 0, from = Math.max(list[0]?.[0] || 0, end - MORE.rare.replaySec * S);
    return list.filter(([t]) => t >= from).map(([t, kind]) => [t - from, kind]);
  }
  morningOver() { const N = this.night; N.freeze = null; N.clockAs = MORE.fakeMorning.backMin; N.t = N.now = Math.ceil((MORE.fakeMorning.backMin / 360) * N.end / CFG.tickMs) * CFG.tickMs; N.emit('morningOver'); } // часы стоят на 05:52 до самого утра: назад на 05:50 не прыгают
}
