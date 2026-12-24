// Общий звук для всех игр: короткие эффекты через WebAudio. Музыки нет. Сами звуки делает tools/sfx/make.py.
const BASE = new URL('../sfx/', import.meta.url).href;
const SFX_V = 2; // поднять, если звуки поменялись: файлы лежат в памяти телефона неделю
const KEY_SFX = 'arcade_sfx';
const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v === '1'; } catch (e) { return d; } };

class Sound {
  constructor() {
    this.ctx = null;
    this.raw = {};
    this.buf = {};
    this.asked = new Set();
    this.queue = document.readyState === 'complete' ? null : []; // пока страница грузится, звуки ждут: сначала картинки
    addEventListener('load', () => this.flush());
    this.sfxOn = ls(KEY_SFX, true);
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  flush() { const q = this.queue; this.queue = null; if (q) this.preload(q); }

  preload(names) {
    if (this.queue) { this.queue.push(...names); return; }
    for (const n of names) {
      if (this.asked.has(n)) continue;
      this.asked.add(n);
      fetch(`${BASE}${n}.m4a?v=${SFX_V}`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => {
        if (!b) return;
        this.raw[n] = b;
        if (this.ctx) this.decode(n);
      }).catch(() => {});
    }
  }

  async decode(n) {
    if (this.buf[n] || !this.raw[n]) return;
    try { this.buf[n] = await this.ctx.decodeAudioData(this.raw[n].slice(0)); } catch (e) { return; /* формат не поддержан */ }
    const w = this.late;
    if (w?.name === n) { this.late = null; if (performance.now() - w.at < 250) this.play(n, w.opt); }
  }

  // Браузер разрешает звук только после касания — вызываем на первом нажатии
  unlock() {
    this.flush();
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.out = this.ctx.createGain();
      this.out.gain.value = 0.9;
      this.out.connect(this.ctx.destination);
      Object.keys(this.raw).forEach(n => this.decode(n));
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  play(name, opt = {}) {
    const { vol = 1, rate = 1, vary = 0.05, delay = 0 } = opt;
    if (!this.sfxOn || !this.ctx) return;
    // первое касание: звук ещё готовится, сыграет через мгновение
    if (!this.buf[name]) { this.late = { name, opt, at: performance.now() }; return; }
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf[name];
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = this.ctx.createGain();
    g.gain.value = Math.sqrt(vol); // звуки и так мягкие: тихие не должны пропадать совсем
    src.connect(g).connect(this.out);
    src.start(this.ctx.currentTime + delay);
  }

  setSfx(on) { this.sfxOn = on; try { localStorage.setItem(KEY_SFX, on ? '1' : '0'); } catch (e) { /* нет хранилища */ } }
}

export const sound = new Sound();
sound.preload(['click', 'back', 'toggle', 'open', 'confirm', 'error', 'select', 'win', 'lose']);
