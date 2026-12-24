// Звук: эффекты через WebAudio с вариациями высоты. Музыки нет.
const SFX = ['click', 'select', 'toggle', 'confirm', 'error', 'drop', 'rotate', 'back', 'open',
  'fire', 'splash', 'hit', 'sunk', 'fw1', 'fw2', 'fw3', 'win', 'lose', 'notify'];
const BASE = new URL('../../../sfx/', import.meta.url).href;
const SFX_V = 2; // как в webapp/core/audio.js

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.raw = {};      // скачанные байты (до создания AudioContext)
    this.buf = {};      // декодированные буферы
    this.sfxOn = true;
    this.sfxGain = null;
    this.fetching = Promise.all(SFX.map(n => fetch(`${BASE}${n}.m4a?v=${SFX_V}`).then(r => r.ok ? r.arrayBuffer() : null)
      .then(b => { if (b) this.raw[n] = b; }).catch(() => {})));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  // Вызывать из обработчика нажатия: браузеры разрешают звук только после жеста
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.ctx.destination);
      this.fetching.then(() => this.decodeAll());
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  async decodeAll() {
    for (const n of Object.keys(this.raw)) {
      if (this.buf[n]) continue;
      try { this.buf[n] = await this.ctx.decodeAudioData(this.raw[n].slice(0)); } catch (e) { /* формат не поддержан */ }
    }
  }

  play(name, { vol = 1, rate = 1, vary = 0.06, delay = 0 } = {}) {
    if (!this.sfxOn || !this.ctx || !this.buf[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf[name];
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.sfxGain);
    src.start(this.ctx.currentTime + delay);
  }

  setSfx(on) { this.sfxOn = on; }
}

export const audio = new AudioEngine();
