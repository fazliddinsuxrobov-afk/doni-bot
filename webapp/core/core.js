// Общее для всех игр: Telegram, вибрация, хранилище рекордов, окна, тосты, снег.
import { sound } from './audio.js';
import { art, img, icon, hydrateIcons } from './art.js';

export { sound };
export const tg = window.Telegram?.WebApp;
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[(Math.random() * a.length) | 0];
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtTime = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const tgv = v => { try { return !!tg?.isVersionAtLeast?.(v); } catch (e) { return false; } };

export { art, img, icon };

export const haptic = {
  tap() { try { tgv('6.1') && tg.HapticFeedback.selectionChanged(); } catch (e) { /* нет вибро */ } },
  impact(s = 'light') { try { tgv('6.1') && tg.HapticFeedback.impactOccurred(s); } catch (e) { /* нет вибро */ } },
  note(k) { try { tgv('6.1') && tg.HapticFeedback.notificationOccurred(k); } catch (e) { /* нет вибро */ } },
};

// ---------- хранилище: облако Telegram + localStorage ----------
const cloud = tgv('6.9') ? tg.CloudStorage : null;
export const store = {
  get(key) {
    const local = () => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    if (!cloud) return Promise.resolve(local());
    return Promise.race([
      new Promise(res => cloud.getItem(key, (err, v) => res(err ? local() : (v || local())))),
      sleep(1500).then(local),
    ]);
  },
  set(key, val) {
    try { localStorage.setItem(key, val); } catch (e) { /* приватный режим */ }
    try { cloud?.setItem(key, val, () => {}); } catch (e) { /* облако недоступно */ }
  },
};

// ---------- рекорды ----------
const BEST_KEY = 'arcade_best';
let bestCache = null;
export async function bests() {
  if (!bestCache) { try { bestCache = JSON.parse((await store.get(BEST_KEY)) || '{}') || {}; } catch (e) { bestCache = {}; } }
  return bestCache;
}
export async function getBest(key) { return (await bests())[key] ?? null; }
// lower = true, если меньше — лучше (время, ходы)
export async function saveBest(key, value, lower = false) {
  const all = await bests();
  const old = all[key];
  const record = old == null || (lower ? value < old : value > old);
  if (record) { all[key] = value; store.set(BEST_KEY, JSON.stringify(all)); }
  return { best: record ? value : old, record: record && old != null, first: old == null };
}

// ---------- навигация и Telegram ----------
export function toHub() {
  sound.play('back');
  location.href = new URL('../../', location.href).pathname;
}

export function initPage({ back = toHub, music = null, theme = '#171013' } = {}) {
  hydrateIcons();
  try {
    tg?.ready();
    tg?.expand();
    if (tgv('6.1')) { tg.setHeaderColor(theme); tg.setBackgroundColor(theme); }
    if (tgv('7.10')) tg.setBottomBarColor(theme);
    if (tgv('7.7')) tg.disableVerticalSwipes();
    if (tgv('6.1') && back) { tg.BackButton.show(); tg.BackButton.onClick(() => back()); }
    if (tgv('6.1') && !back) tg.BackButton.hide();
  } catch (e) { /* старый клиент */ }
  document.addEventListener('pointerdown', () => sound.unlock(), { capture: true });
  if (music) sound.music(music);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && back) back(); });
}

export function confirmBox(text) {
  return new Promise(res => {
    if (tgv('6.2')) { try { tg.showConfirm(text, ok => res(!!ok)); return; } catch (e) { /* ниже — обычный */ } }
    res(window.confirm(text));
  });
}

// ---------- тосты ----------
export function toast(text) {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3300);
  while (box.children.length > 3) box.firstChild.remove();
}

// ---------- окно результата ----------
// result({ icon: имя картинки из art/, title, sub, lose, stats: [[value, label]], record, buttons: [{ text, cls, onClick }] })
export function result({ icon = 'star', title, sub = '', lose = false, stats = [], record = false, buttons = [] }) {
  closeResult();
  const wrap = document.createElement('div');
  wrap.className = 'modal open';
  wrap.id = 'resultModal';
  wrap.innerHTML = `<div class="modal-card result-card${lose ? ' lose' : ''}">
    ${img(icon, 'r-art')}
    <h1>${esc(title)}</h1>
    ${sub ? `<p>${esc(sub)}</p>` : ''}
    ${record ? '<div class="r-record">Новый рекорд!</div>' : ''}
    ${stats.length ? `<div class="r-stats" style="grid-template-columns:repeat(${stats.length},1fr)">${stats.map(([v, l]) => `<div class="stat"><b>${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>` : ''}
    <div class="stack"></div>
  </div>`;
  const stack = wrap.querySelector('.stack');
  buttons.forEach(b => {
    const btn = document.createElement('button');
    btn.className = `btn ${b.cls || 'btn-second small'}`;
    btn.textContent = b.text;
    btn.addEventListener('click', () => { sound.play('click'); b.onClick?.(); });
    stack.appendChild(btn);
  });
  document.body.appendChild(wrap);
  if (!lose) { sound.play('win'); haptic.note('success'); confetti(); } else { sound.play('lose'); haptic.note('error'); }
  return wrap;
}
export function closeResult() { $('#resultModal')?.remove(); }

// ---------- конфетти-снежинки при победе ----------
export function confetti(n = 70) {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const colors = ['#c8372d', '#f5ab45', '#59b98a', '#6f9fe0', '#f6ead8'];
  const parts = Array.from({ length: n }, () => ({
    x: innerWidth / 2 + rand(-40, 40), y: innerHeight * 0.45, vx: rand(-6, 6), vy: rand(-13, -5),
    r: rand(4, 8), rot: rand(0, 6), vr: rand(-0.3, 0.3), col: pick(colors), shape: Math.random() < 0.5,
  }));
  let t0 = performance.now();
  const step = now => {
    const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const p of parts) {
      p.vy += 22 * dt; p.vx *= 0.99; p.x += p.vx * 60 * dt; p.y += p.vy * 60 * dt; p.rot += p.vr;
      if (p.y < innerHeight + 20) alive++;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillStyle = p.col;
      if (p.shape) g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { g.beginPath(); g.arc(0, 0, p.r * 0.7, 0, 7); g.fill(); }
      g.restore();
    }
    if (alive) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

// ---------- снег на фоне ----------
export function snow(canvas, count = 70) {
  const g = canvas.getContext('2d');
  let w, h, dpr;
  const resize = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = canvas.width = innerWidth * dpr; h = canvas.height = innerHeight * dpr;
  };
  resize();
  addEventListener('resize', resize);
  const flakes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.8, 2.6), s: rand(0.02, 0.07), p: rand(0, 6) }));
  let t0 = performance.now();
  const step = now => {
    const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    for (const f of flakes) {
      f.y += f.s * dt; f.p += dt;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = (f.x + Math.sin(f.p) * 0.01) * w, y = f.y * h;
      g.globalAlpha = 0.35 + f.r / 5;
      g.beginPath(); g.arc(x, y, f.r * dpr, 0, 7); g.fill();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Кнопки звука и музыки, если на странице есть #btnSfx / #btnMusic
export function bindSoundButtons() {
  const s = $('#btnSfx'), m = $('#btnMusic');
  const render = () => {
    if (s) { s.innerHTML = icon(sound.sfxOn ? 'sound' : 'mute'); s.classList.toggle('off', !sound.sfxOn); }
    if (m) m.classList.toggle('off', !sound.musicOn);
  };
  s?.addEventListener('click', () => { sound.setSfx(!sound.sfxOn); sound.play('toggle'); haptic.tap(); render(); });
  m?.addEventListener('click', () => { sound.setMusic(!sound.musicOn); sound.play('toggle'); haptic.tap(); render(); });
  render();
}
