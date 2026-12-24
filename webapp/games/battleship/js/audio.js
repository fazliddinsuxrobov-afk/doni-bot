// Звук: эффекты через WebAudio (с вариациями высоты), музыка — с плавной сменой треков.
const SFX = ['click', 'select', 'toggle', 'confirm', 'error', 'drop', 'rotate', 'back', 'open',
  'fire', 'splash', 'hit', 'sunk', 'fw1', 'fw2', 'fw3', 'win', 'lose', 'notify'];
const BASE = new URL('../../../sfx/', import.meta.url).href;
const MUSIC = { menu: BASE + 'music_menu.m4a', battle: BASE + 'music_battle.m4a' };

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.raw = {};      // скачанные байты (до создания AudioContext)
    this.buf = {};      // декодированные буферы
    this.sfxOn = true;
    this.musicOn = true;
    this.track = null;  // какой трек должен играть
    this.music = {};    // name → { el, gain }
    this.sfxGain = null;
    this.fetching = Promise.all(SFX.map(n => fetch(`${BASE}${n}.m4a`).then(r => r.ok ? r.arrayBuffer() : null)
      .then(b => { if (b) this.raw[n] = b; }).catch(() => {})));
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { this.ctx.suspend(); Object.values(this.music).forEach(m => m.el.pause()); }
      else { this.ctx.resume(); this.applyMusic(); }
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
    this.applyMusic();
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
  setMusic(on) { this.musicOn = on; this.applyMusic(); }
  setTrack(name) { this.track = name; this.applyMusic(); }

  ensureTrack(name) {
    if (this.music[name] || !this.ctx) return this.music[name];
    const el = new Audio(MUSIC[name]);
    el.loop = true;
    el.preload = 'auto';
    el.crossOrigin = 'anonymous';
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    try { this.ctx.createMediaElementSource(el).connect(gain).connect(this.ctx.destination); }
    catch (e) { /* без WebAudio — просто тише */ el.volume = 0.3; }
    return (this.music[name] = { el, gain });
  }

  applyMusic() {
    if (!this.ctx || document.hidden) return;
    const now = this.ctx.currentTime;
    for (const name of Object.keys(MUSIC)) {
      const want = this.musicOn && this.track === name;
      const m = want ? this.ensureTrack(name) : this.music[name];
      if (!m) continue;
      m.gain.gain.cancelScheduledValues(now);
      m.gain.gain.setValueAtTime(m.gain.gain.value, now);
      m.gain.gain.linearRampToValueAtTime(want ? (name === 'battle' ? 0.22 : 0.32) : 0, now + 1.2);
      if (want) { if (m.el.paused) m.el.play().catch(() => {}); }
      else setTimeout(() => { if (!(this.musicOn && this.track === name)) m.el.pause(); }, 1300);
    }
  }
}

export const audio = new AudioEngine();
