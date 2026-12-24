// Общий звук для всех игр: эффекты через WebAudio, фоновая музыка с плавным включением.
const BASE = new URL('../sfx/', import.meta.url).href;
const KEY_SFX = 'arcade_sfx', KEY_MUSIC = 'arcade_music';
const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v === '1'; } catch (e) { return d; } };

class Sound {
  constructor() {
    this.ctx = null;
    this.raw = {};
    this.buf = {};
    this.asked = new Set();
    this.sfxOn = ls(KEY_SFX, true);
    this.musicOn = ls(KEY_MUSIC, true);
    this.track = null;
    this.el = null;
    this.gain = null;
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { this.ctx.suspend(); this.el?.pause(); } else { this.ctx.resume(); this.applyMusic(); }
    });
  }

  preload(names) {
    for (const n of names) {
      if (this.asked.has(n)) continue;
      this.asked.add(n);
      fetch(`${BASE}${n}.m4a`).then(r => (r.ok ? r.arrayBuffer() : null)).then(b => {
        if (!b) return;
        this.raw[n] = b;
        if (this.ctx) this.decode(n);
      }).catch(() => {});
    }
  }

  async decode(n) {
    if (this.buf[n] || !this.raw[n]) return;
    try { this.buf[n] = await this.ctx.decodeAudioData(this.raw[n].slice(0)); } catch (e) { /* формат не поддержан */ }
  }

  // Браузер разрешает звук только после касания — вызываем на первом нажатии
  unlock() {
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
    this.applyMusic();
  }

  play(name, { vol = 1, rate = 1, vary = 0.05, delay = 0 } = {}) {
    if (!this.sfxOn || !this.ctx || !this.buf[name]) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buf[name];
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary);
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g).connect(this.out);
    src.start(this.ctx.currentTime + delay);
  }

  setSfx(on) { this.sfxOn = on; try { localStorage.setItem(KEY_SFX, on ? '1' : '0'); } catch (e) { /* нет хранилища */ } }
  setMusic(on) { this.musicOn = on; try { localStorage.setItem(KEY_MUSIC, on ? '1' : '0'); } catch (e) { /* нет хранилища */ } this.applyMusic(); }

  // Фоновая музыка: имя файла из sfx (music_menu, music_battle)
  music(name, vol = 0.25) { this.track = name; this.trackVol = vol; this.applyMusic(); }

  applyMusic() {
    if (!this.ctx || document.hidden) return;
    const want = this.musicOn && this.track;
    if (want && (!this.el || this.el.dataset.name !== this.track)) {
      if (this.el) this.el.pause();
      this.el = new Audio(`${BASE}${this.track}.m4a`);
      this.el.dataset.name = this.track;
      this.el.loop = true;
      this.el.crossOrigin = 'anonymous';
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0;
      try { this.ctx.createMediaElementSource(this.el).connect(this.gain).connect(this.ctx.destination); } catch (e) { this.el.volume = 0.25; }
    }
    if (!this.el) return;
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(want ? this.trackVol : 0, now + 1);
    if (want) this.el.play().catch(() => {});
    else { const el = this.el; setTimeout(() => { if (!(this.musicOn && this.track)) el.pause(); }, 1100); }
  }
}

export const sound = new Sound();
sound.preload(['click', 'back', 'toggle', 'open', 'confirm', 'error', 'select', 'win', 'lose']);
