// Весь звук: стороны, расстояние, фон, удар. Пока записи нет, вместо неё играет заглушка из synth.js.
import { RATE, COUNTS, VOICES, make1 } from './synth.js';
import { MORE } from './config.js';
import { insist, loadAll } from './assets.js';

// Сюда вписываем имена готовых записей из папки snd, например 'heel_step_1.m4a' или 'tape_1.mp3'. Чего нет в списке, то пока заглушка.
export const FILES = [
  'amb_drip_1.mp3', 'amb_drip_2.mp3', 'amb_metal_1.mp3', 'amb_metal_2.mp3', 'amb_pipe_1.mp3', 'amb_pipe_2.mp3', 'amb_window_1.mp3', 'amb_window_2.mp3',
  'bare_step_1.mp3', 'bare_step_2.mp3', 'bare_step_3.mp3', 'bare_step_4.mp3', 'breath_loop_1.mp3', 'breath_out_1.mp3', 'breath_out_2.mp3', 'breath_out_3.mp3',
  'brush_loop_1.mp3', 'cable_drag_1.mp3', 'cable_drag_2.mp3', 'cable_drag_3.mp3', 'cable_drag_4.mp3', 'cable_drag_5.mp3', 'count_1.mp3', 'count_2.mp3', 'count_3.mp3',
  'count_4.mp3', 'count_5.mp3', 'count_6.mp3', 'count_7.mp3', 'count_8.mp3', 'count_9.mp3', 'count_10.mp3', 'count_11.mp3', 'count_12.mp3', 'count_13.mp3',
  'count_14.mp3', 'count_15.mp3', 'count_16.mp3', 'count_17.mp3', 'count_18.mp3', 'count_19.mp3', 'count_20.mp3', 'doc_1.mp3', 'doc_2.mp3', 'doc_3.mp3', 'doc_4.mp3',
  'doc_5.mp3', 'door_feel_1.mp3', 'door_feel_2.mp3', 'door_feel_3.mp3', 'door_feel_4.mp3', 'door_feel_5.mp3', 'door_push_1.mp3', 'door_push_2.mp3', 'door_push_3.mp3',
  'door_push_4.mp3', 'door_push_5.mp3', 'door_slam_1.mp3', 'door_slam_2.mp3', 'door_slam_3.mp3', 'echo_1.mp3', 'echo_2.mp3', 'echo_3.mp3', 'final.mp3', 'follow.mp3',
  'handle_jerk_1.mp3', 'handle_jerk_2.mp3', 'handle_jerk_3.mp3', 'heel_step_1.mp3', 'heel_step_2.mp3', 'heel_step_3.mp3', 'heel_step_4.mp3', 'heel_step_5.mp3',
  'heel_step_6.mp3', 'here_please.mp3', 'hint_blink.mp3', 'hint_comet.mp3', 'hint_doc.mp3', 'hint_energy.mp3', 'hint_heels.mp3', 'hint_how.mp3', 'hint_jam.mp3',
  'hint_lock.mp3', 'hint_look.mp3', 'hint_routes.mp3', 'hint_shade.mp3', 'hint_wait.mp3', 'hint_watch.mp3', 'knock_1.mp3', 'knock_2.mp3', 'knock_3.mp3',
  'lamp_click_1.mp3', 'lamp_click_2.mp3', 'lock_click_1.mp3', 'lock_click_2.mp3', 'lock_click_3.mp3', 'metal_scream_1.mp3', 'metal_scream_2.mp3', 'metal_scream_3.mp3',
  'morning.mp3', 'move_over.mp3', 'phone_ring_1.mp3', 'read_1.mp3', 'read_2.mp3',
  'read_3.mp3', 'relay_click_1.mp3', 'relay_click_2.mp3', 'say_back.mp3', 'say_thanks.mp3', 'shutter_1.mp3',
  'shutter_2.mp3', 'tape_1.mp3', 'tape_2.mp3', 'tape_3.mp3', 'tape_4.mp3', 'tape_5.mp3', 'vent_knock_1.mp3', 'vent_knock_2.mp3', 'vent_knock_3.mp3', 'vent_knock_4.mp3',
  'vent_knock_5.mp3', 'vent_knock_6.mp3', 'wall_scratch_1.mp3', 'wall_scratch_2.mp3', 'wall_scratch_3.mp3', 'wall_scratch_4.mp3', 'wall_scratch_5.mp3',
  'wall_scratch_6.mp3', 'wheel_creak_1.mp3', 'wheel_creak_2.mp3', 'wheel_creak_3.mp3', 'wheel_creak_4.mp3', 'wheel_creak_5.mp3',
];
export const hasFile = name => FILES.some(f => f.replace(/\.\w+$/, '') === name || (COUNTS[name] && f.startsWith(`${name}_`)));

const R = Math.random, between = (a, b) => a + R() * (b - a);
// насколько звук близко: громкость, срез, доля эха
const DIST = { near: [1, 0, 0], door: [0.95, 0, 0], corridor: [0.55, 0, 0.12], far: [0.42, 600, 0.55] };

export class Sound {
  constructor({ volume = 80, headphones = true } = {}) { Object.assign(this, { volume, headphones, ctx: null, raw: new Map(), bufs: new Map(), last: {}, live: new Set(), loops: {}, hum: null, amb: 12, crack: 14, tick: 3, muted: false, gate: true }); }
  // заглушки считаем заранее маленькими порциями, чтобы не подвесить экран
  async prepare(tick = () => {}, n = 1) {
    let open; this.core = new Promise(ok => { open = ok; });
    const all = [...Object.entries(COUNTS).flatMap(([n, c]) => Array.from({ length: c }, (_, i) => [n, i])).filter(([n]) => !hasFile(n)), ...VOICES.filter(n => !hasFile(n)).map(n => [n, 0])];
    let t = performance.now();
    for (const [n, i] of all) { this.raw.set(`${n}_${i}`, make1(n, i)); if (performance.now() - t > 12) { tick(this.raw.size / all.length); await new Promise(r => setTimeout(r, 0)); t = performance.now(); } }
    // сперва плёнка этой ночи, потом всё, что звучит за ночь (это core), голоса других ночей и находок в конце; что пришло после первого касания, готовим сразу
    const soon = f => (f === `tape_${n}.mp3` ? 0 : /^(lamp|relay)_/.test(f) ? 1 : /^(tape|doc|read|count|say|final|echo|move_over|here_please|follow|morning|phone)/.test(f) ? 3 : 2), queue = (this.queue = [...FILES].sort((a, b) => soon(a) - soon(b))); let left = queue.filter(f => soon(f) < 3).length; const need = left; this.got = () => 1 - Math.max(0, left) / need;
    const get = async f => { try { this.raw.set(`file:${f}`, await (await insist(new URL(`snd/${f}`, import.meta.url), soon(f) < 3 ? 80000 : 600000)).arrayBuffer()); if (this.ctx) await this.ready(`file:${f}`); } catch { /* так и не дошёл: останется тишина этого звука */ } };
    // голоса ждут, пока придут картинки аппаратной: на слабой связи ночь начнётся раньше. Плёнка, которую включили, не ждёт
    let hold = loadAll().catch(() => {}).then(() => { hold = null; }); const wake = []; this.poke = () => { for (const ok of wake.splice(0)) ok(); };
    await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) { while (hold && queue.length && soon(queue[0]) > 2 && queue[0] !== this.rush) await Promise.race([hold, new Promise(ok => { wake.push(ok); })]); if (!queue.length) break; const f = queue.shift(), main = soon(f) < 3; await get(f); if (main && --left <= 0) open(); } })); open();
  }
  // эта запись нужна сейчас: ставим её первой в очередь
  first(f) { const i = this.queue?.indexOf(f) ?? -1; if (i > 0) this.queue.unshift(...this.queue.splice(i, 1)); if (i >= 0) { this.rush = f; this.poke?.(); } }
  // первый раз — только по касанию
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const c = this.ctx = new AC(), comp = c.createDynamicsCompressor(); this.comp = comp; comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 7; comp.attack.value = 0.003; comp.release.value = 0.22;
      this.master = c.createGain(); this.setVolume(this.volume); this.bus = c.createGain(); this.bus.connect(comp); comp.connect(this.master); this.master.connect(c.destination);
      // эхо пустого здания
      const n = Math.floor(c.sampleRate * 1.9), ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { y += 0.22 * ((R() * 2 - 1) - y); d[i] = y * (1 - i / n) ** 2.6; } }
      this.echo = c.createConvolver(); this.echo.buffer = ir; this.echo.connect(this.bus);
      this.startHum(); this.decode();
    }
    if (this.ctx.state !== 'running' && !this.held) this.ctx.resume().catch(() => {});
  }
  async ready(k) { if (this.bufs.has(k) || !this.ctx) return; try { this.bufs.set(k, await this.ctx.decodeAudioData(this.raw.get(k).slice(0))); } catch (e) { /* повреждённый файл пропускаем */ } }
  async decode() { for (const k of [...this.raw.keys()]) if (k.startsWith('file:')) await this.ready(k); }
  has(name) { return this.bufs.has(`file:${name}.mp3`); }
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : (v / 100) ** 1.5, this.ctx.currentTime, 0.02); }
  mute(on) { this.muted = on; this.setVolume(this.volume); }
  // пауза останавливает и то, что уже звучит
  hold(on) { this.held = on; if (!this.ctx) return; if (on) this.ctx.suspend().catch(() => {}); else this.ctx.resume().catch(() => {}); }
  destroy() { this.stopAll(); this.ctx?.close().catch(() => {}); this.ctx = null; }

  buffer(name) {
    const files = FILES.filter(f => f.replace(/\.\w+$/, '') === name || (COUNTS[name] && f.startsWith(`${name}_`))).map(f => `file:${f}`), n = files.length || COUNTS[name] || 1;
    let i = Math.floor(R() * n); if (n > 1 && i === this.last[name]) i = (i + 1 + Math.floor(R() * (n - 1))) % n; this.last[name] = i;
    if (files.length) return this.bufs.get(files[i]);
    return this.stub(name, i);
  }
  stub(name, i) { const k = `${name}_${i}`; if (!this.bufs.has(k)) { let a = this.raw.get(k); if (!a) this.raw.set(k, a = make1(name, i)); const b = this.ctx.createBuffer(1, a.length, RATE); b.getChannelData(0).set(a); this.bufs.set(k, b); } return this.bufs.get(k); }
  place(side, up, back) {
    const c = this.ctx;
    if (this.headphones && c.createPanner) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; const x = side, y = up, z = back ? 1 : -(1 - Math.abs(side)) * 0.8 - 0.05; if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z); return p; }
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.92, Math.min(0.92, side)); return p; }
    return c.createGain();
  }
  // side: -1 слева, 1 справа; up: 1 сверху; back: сзади
  play(name, { side = 0, up = 0, back = 0, dist = 'near', gain = 1, delay = 0, rate = 1, cut = 0, vary = true, loop = false } = {}) {
    if (!this.ctx || !this.gate) return null;
    const b = this.buffer(name); if (!b) return null;
    const c = this.ctx, [dg, df, de] = DIST[dist], s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + delay;
    s.buffer = b; s.loop = loop; s.playbackRate.value = rate * (vary ? between(0.94, 1.06) : 1); g.gain.value = gain * dg * (vary ? between(0.85, 1.15) : 1); s.connect(g);
    let out = g; if (df || cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut || df; g.connect(f); out = f; }
    const p = this.place(side, up, back); out.connect(p); p.connect(this.bus); if (de) { const e = c.createGain(); e.gain.value = de; p.connect(e); e.connect(this.echo); }
    s.start(t); const h = { s, g, name, stop: (f = 0.03) => { try { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, f / 3); s.stop(c.currentTime + f + 0.02); } catch (e) { /* уже кончился */ } } };
    this.live.add(h); s.onended = () => { this.live.delete(h); p.disconnect(); }; h.len = b.duration; return h;
  }
  len(name) { return this.ctx ? this.buffer(name)?.duration || 0 : 0; }
  // звук по кругу: on — громкость или 0
  loop(key, name, on, o = {}) { const L = this.loops[key]; if (!on) { if (L) { L.stop(0.25); delete this.loops[key]; } return; } if (!L || L.side !== o.side) { L?.stop(0.1); const h = this.play(name, { ...o, gain: on, loop: true, vary: false }); if (h) { h.side = o.side; this.loops[key] = h; } } else L.g.gain.setTargetAtTime(on * DIST[o.dist || 'near'][0], this.ctx.currentTime, 0.1); }
  // два коротких тона вместо фразы динамика, пока её нет
  tones(o) { if (!this.ctx || !this.gate) return; [[784, 0], [588, 0.24]].forEach(([f, d]) => { const c = this.ctx, q = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(), p = this.place(o.side || 0, 0, 0), t = c.currentTime + d; q.type = 'triangle'; q.frequency.value = f; l.type = 'lowpass'; l.frequency.value = 1400; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.015); g.gain.setValueAtTime(0.16, t + 0.16); g.gain.linearRampToValueAtTime(0, t + 0.2); q.connect(l); l.connect(g); g.connect(p); p.connect(this.bus); const e = c.createGain(); e.gain.value = 0.5; p.connect(e); e.connect(this.echo); q.start(t); q.stop(t + 0.25); }); }
  beep(on) { // гудок в трубке
    if (!this.ctx) return; if (!on) { this.tone?.stop(); this.tone = null; return; } const c = this.ctx, q = c.createOscillator(), g = c.createGain(); q.frequency.value = 425; g.gain.value = 0; const t = c.currentTime; for (let i = 0; i < 4; i++) { g.gain.setValueAtTime(0.05, t + i * 0.7); g.gain.setValueAtTime(0, t + i * 0.7 + 0.35); } q.connect(g); g.connect(this.bus); q.start(); q.stop(t + 2.9); this.tone = q; }

  // ---------- фон ----------
  startHum() {
    const c = this.ctx, H = this.hum = { g: c.createGain(), osc: [], beat: c.createGain(), lfo: c.createOscillator(), depth: c.createGain() };
    H.g.gain.value = 0; H.beat.gain.value = 1; H.depth.gain.value = 0; H.lfo.frequency.value = 7; H.lfo.connect(H.depth); H.depth.connect(H.beat.gain); H.lfo.start();
    for (const [f, a] of [[100, 0.5], [200, 0.42], [300, 0.26], [400, 0.17], [600, 0.12]]) { const q = c.createOscillator(), g = c.createGain(); q.type = f > 250 ? 'triangle' : 'sine'; q.frequency.value = f; g.gain.value = a; q.connect(g); g.connect(H.beat); q.start(); H.osc.push([q, f]); }
    H.beat.connect(H.g); H.g.connect(this.bus);
    const noise = (type, f, q) => { const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = R() * 2 - 1; const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.value = 0; s.connect(l); l.connect(g); g.connect(this.bus); s.start(); return { f: l, g }; };
    this.wind = noise('lowpass', 260, 1.5); this.hiss = noise('bandpass', 4200, 0.5); this.radio = noise('bandpass', 1500, 0.9);
  }
  // каждый кадр: st { lamp 0..1, dark, cams, jam, tone (оттенок комнаты), low, hunt 0..1, quiet }
  back(dt, st) {
    if (!this.ctx || !this.hum) return;
    const c = this.ctx, t = c.currentTime, H = this.hum, ease = (p, v, k = 0.05) => p.setTargetAtTime(v, t, k);
    this.t = (this.t || 0) + dt; const off = st.quiet || !this.gate, shaky = st.low ? 0.7 + 0.3 * Math.sin(this.t * 21) * Math.sin(this.t * 3.7) : 1, h = st.hunt || 0;
    ease(H.g.gain, off ? 0 : 0.062 * (st.lamp || 0) * shaky * (1 + h * 0.8), st.lamp ? 0.03 : 0.008);
    for (const [q, f] of H.osc) ease(q.frequency, f * (1 + 0.004 * Math.sin(this.t * 0.7) + h * 0.55), 0.08); ease(H.depth.gain, h * 0.5); ease(H.lfo.frequency, 6 + h * 13);
    ease(this.wind.g.gain, off || !st.dark ? 0 : 0.035 + 0.02 * Math.sin(this.t * 0.4), 0.6);
    ease(this.hiss.g.gain, off ? 0 : st.cams && !st.jam ? 0.02 : st.menu ? 0.012 : 0, 0.05); ease(this.hiss.f.frequency, 3000 + (st.tone || 0) * 420, 0.05);
    // помехи: шипение, похожее на дыхание
    ease(this.radio.g.gain, off || !st.jam ? 0 : (st.cams ? 0.05 : 0.02) * (0.55 + 0.45 * Math.sin(this.t * 1.5)), 0.1); ease(this.radio.f.frequency, 1300 + 700 * Math.sin(this.t * 1.5), 0.1);
    if (off || st.menu) return;
    if (st.lamp > 0.5 && (this.crack -= dt) <= 0) { this.crack = between(...MORE.crackleSec); for (let i = 0; i < 3; i++) this.play('lamp_click', { gain: 0.05, delay: i * between(0.03, 0.09), rate: 1.5 }); }
    if (st.dark && (this.tick -= dt) <= 0) { this.tick = between(1.6, 4.5); this.play(R() < 0.6 ? 'amb_drip' : 'amb_metal', { side: between(-0.8, 0.8), dist: 'far', gain: 0.16 }); }
    if ((this.amb -= dt) <= 0) { this.amb = between(...MORE.ambientSec); let n; do n = ['amb_drip', 'amb_pipe', 'amb_window', 'amb_metal'][Math.floor(R() * 4)]; while (n === this.lastAmb); this.lastAmb = n; this.play(n, { side: between(-0.9, 0.9), dist: 'far', gain: 0.32 }); }
  }
  // разом тишина: gate закрыт — не звучит ничего нового
  stopAll(f = 0.02) { for (const h of this.live) h.stop(f); this.loops = {}; this.beep(false); }
  silence(on = true) { if (on) { this.stopAll(); if (this.ctx) { this.back(0, { quiet: true }); } } this.gate = !on; }

  // ---------- нападение ----------
  // крик, когда он появляется вплотную
  hit(kind) {
    if (!this.ctx) return; this.gate = true; const c = this.ctx, t = c.currentTime;
    if (kind === 'eclipse') { this.boom(74, 28, 1.1, 1.3); this.play('metal_scream', { gain: 1.1, rate: 0.42 }); this.play('breath_out', { gain: 1.2, rate: 0.7 }); return; }
    const out = c.createGain(), base = kind === 'comet' ? [330, 470, 890, 1700, 2600] : [300, 640, 1230, 2050, 3000]; out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(0.7, t + 0.006); out.gain.setValueAtTime(0.7, t + 0.42); out.gain.exponentialRampToValueAtTime(0.001, t + 0.8); out.connect(this.bus);
    base.forEach((f, i) => { const q = c.createOscillator(), g = c.createGain(); q.type = 'sawtooth'; q.frequency.setValueAtTime(f * 0.8, t); q.frequency.linearRampToValueAtTime(f * between(1, 1.08), t + 0.12); q.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.8); g.gain.value = 0.3 / (1 + i * 0.25); q.connect(g); g.connect(out); q.start(t); q.stop(t + 0.82); });
    this.play('metal_scream', { gain: 1.5 }); this.play('wall_scratch', { gain: 0.7, rate: 1.4 });
  }
  // низкий удар: f0 → f1 герц за d секунд
  boom(f0, f1, a, d) { const c = this.ctx, t = c.currentTime, q = c.createOscillator(), g = c.createGain(); q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + d * 0.7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.001, t + d); q.connect(g); g.connect(this.bus); q.start(t); q.stop(t + d + 0.02); }
  // короткий шум: удар стекла, осколки
  crackle(at, d, f, a) { const c = this.ctx, n = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), v = b.getChannelData(0); for (let i = 0; i < n; i++) v[i] = (R() * 2 - 1) * (1 - i / n) ** 3; const s = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; h.type = 'bandpass'; h.frequency.value = f; h.Q.value = 1.1; g.gain.value = a; s.connect(h); h.connect(g); g.connect(this.bus); s.start(c.currentTime + at); }
  // кулак в экран
  slam(k = 1, glass = true) {
    if (!this.ctx || !this.gate) return; this.boom(150, 34, 1.5 * k, 0.34); this.play('door_slam', { gain: 1.1 * k, rate: 0.85 }); if (!glass) return;
    this.crackle(0, 0.11, 3400, 1.5 * k); this.crackle(0.012, 0.2, 6200, 0.9 * k); for (let i = 0; i < 9; i++) this.crackle(0.05 + R() * 0.5, between(0.02, 0.06), between(4200, 9000), between(0.12, 0.4) * k);
  }
  // камера ударилась об пол, в ушах звенит
  thud() {
    if (!this.ctx || !this.gate) return; const c = this.ctx, t = c.currentTime; this.play('door_slam', { gain: 0.9, rate: 0.55 }); this.play('amb_metal', { gain: 0.6, delay: 0.16, rate: 1.2 }); for (let i = 0; i < 5; i++) this.crackle(0.1 + R() * 0.4, 0.04, between(4000, 8000), 0.2);
    const q = c.createOscillator(), g = c.createGain(); q.frequency.value = 4000; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0002, t + 3.2); q.connect(g); g.connect(this.bus); q.start(t); q.stop(t + 3.3);
  }
}
