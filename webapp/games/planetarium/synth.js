// Временные звуки, пока нет записей: считаем волну один раз и дальше играем как обычный файл.
import { VOICE, words } from './story.js';

export const RATE = 22050;
const TAU = Math.PI * 2, R = Math.random, rnd = (a, b) => a + R() * (b - a), nz = () => R() * 2 - 1;
const make = sec => new Float32Array(Math.ceil(sec * RATE));
// полосовой фильтр: возвращает функцию от отсчёта
const band = (f, q) => { let a1, a2, b0, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const set = (F, Q) => { const w = (TAU * Math.min(F, RATE * 0.45)) / RATE, al = Math.sin(w) / (2 * Q), a0 = 1 + al; b0 = al / a0; a1 = (-2 * Math.cos(w)) / a0; a2 = (1 - al) / a0; }; set(f, q); const run = x => { const y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }; run.set = set; return run; };
const low = f => { const k = 1 - Math.exp((-TAU * f) / RATE); let y = 0; return x => (y += k * (x - y)); };
const fill = (sec, fn) => { const o = make(sec); for (let i = 0; i < o.length; i++) o[i] = fn(i / RATE, i); return o; };
// все звуки к одной громкости, чтобы записи и заглушки звучали одинаково
const norm = (o, peak = 0.9) => { let m = 0; for (const v of o) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < o.length; i++) o[i] *= peak / m; const n = Math.min(o.length, 110); for (let i = 0; i < n; i++) o[o.length - 1 - i] *= i / n; return o; };
const put = (o, at, src, a = 1) => { const s = Math.floor(at * RATE); for (let i = 0; i < src.length && s + i < o.length; i++) if (s + i >= 0) o[s + i] += src[i] * a; };
const metal = (sec, fs, dec) => fill(sec, t => fs.reduce((s, f, i) => s + Math.sin(TAU * f * t + i) * Math.exp(-t * dec * (1 + i * 0.5)) / (i + 1), 0));
const click = (f, dec, q = 2) => { const b = band(f, q); return fill(0.09, t => b(nz()) * Math.exp(-t * dec)); };
const thud = (f, dec, sec = 0.3) => { const l = low(f * 4); return fill(sec, t => Math.sin(TAU * f * t * (1 - t * 0.6)) * Math.exp(-t * dec) + l(nz()) * 0.5 * Math.exp(-t * dec * 1.6)); };

const G = {
  heel_step: () => { const o = make(0.3); put(o, 0, click(rnd(1500, 2100), 190, 1.6), 1); put(o, 0, thud(rnd(150, 190), 70, 0.12), 0.5); put(o, rnd(0.05, 0.075), click(rnd(2300, 2900), 260, 2), 0.42); return o; },
  wheel_creak: () => { const d = rnd(1, 1.5), f0 = rnd(420, 700), b = band(1500, 1.2); let p = 0; return fill(d, t => { const u = t / d, f = f0 * (1 + 0.35 * Math.sin(u * 5 + f0) + 0.12 * Math.sin(t * 31)); p += f / RATE; const stick = Math.max(0, Math.sin(TAU * (9 + u * 14) * t)) ** 2; return b(((p % 1) * 2 - 1) * stick + nz() * 0.12) * Math.sin(Math.PI * u) ** 0.6; }); },
  cable_drag: () => { const d = rnd(1.1, 2), l = low(900), b = band(rnd(260, 420), 0.8), k = rnd(3, 6); return fill(d, t => { const u = t / d, w = 0.4 + 0.6 * Math.max(0, Math.sin(t * k + Math.sin(t * 9))); return (l(nz()) * 0.8 + b(nz()) * 1.6 + (R() < 0.0016 ? nz() * 1.3 : 0)) * w * Math.sin(Math.PI * u) ** 0.5; }); },
  brush_loop: () => { const b = band(3300, 0.7); return fill(3, t => b(nz()) * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * 2 * t)))); },
  door_feel: () => { const d = rnd(1, 1.5), o = make(d), n = 5 + ((R() * 4) | 0); for (let i = 0; i < n; i++) { put(o, (i / n) * (d - 0.25) + rnd(0, 0.05), thud(rnd(110, 160) + i * 16, 34, 0.18), 0.6); put(o, (i / n) * (d - 0.25) + 0.03, click(rnd(800, 1500) + i * 120, 60, 1), 0.5); } return o; },
  handle_jerk: () => { const o = make(0.4); for (let i = 0; i < 5; i++) put(o, i * rnd(0.05, 0.07), metal(0.16, [rnd(700, 900), rnd(1500, 1900), rnd(2600, 3200)], 34), 0.8 - i * 0.1); put(o, 0, thud(120, 30, 0.25), 0.7); return o; },
  vent_knock: () => { const o = make(0.15), f = rnd(330, 460); put(o, 0, metal(0.15, [f, f * 2.3, f * 3.9, f * 6.1], 30), 1); put(o, 0, click(2600, 200), 0.6); return o; },
  wall_scratch: v => { const d = [2.4, 2.1, 2.5, 0.8, 0.9, 0.85][v], b = band(2600, 1.4), c = band(4300, 2); return fill(d, t => { const u = t / d, j = 0.35 + 0.65 * Math.abs(Math.sin(t * 47 + Math.sin(t * 13) * 3)); return (b(nz()) + c(nz()) * 0.7) * j * (u < 0.06 ? u / 0.06 : 1) * (1 - u) ** 0.4 * (R() < 0.002 ? 2.2 : 1); }); },
  breath_out: () => { const b = band(900, 0.8), k = rnd(0.9, 1.1); return fill(1.2, (t, i) => { if (i % 64 === 0) b.set((950 - 420 * t) * k, 0.8); return b(nz()) * Math.min(1, t / 0.12) * Math.exp(-t * 2.4); }); },
  breath_loop: () => { const b = band(700, 0.9); return fill(4, (t, i) => { const inn = t < 1.7; if (i % 64 === 0) b.set(inn ? 760 + t * 180 : 820 - (t - 1.9) * 170, 0.9); const e = inn ? Math.sin((Math.PI * t) / 1.7) * 0.6 : t < 1.9 ? 0 : Math.sin((Math.PI * (t - 1.9)) / 2.1); return b(nz()) * Math.max(0, e); }); },
  bare_step: () => { const o = make(0.3); put(o, 0, thud(rnd(80, 105), 26, 0.3), 1); const b = band(700, 0.7); put(o, 0.02, fill(0.1, t => b(nz()) * Math.exp(-t * 50)), 0.5); return o; },
  metal_scream: () => { const d = 0.8, fs = [rnd(2100, 2700), rnd(2900, 3500), rnd(1300, 1700)], p = [0, 0, 0], b = band(2400, 0.7); return fill(d, t => { let s = 0; for (let i = 0; i < 3; i++) { p[i] += (fs[i] * (1 - t * 0.45) * (1 + 0.05 * Math.sin(t * 190 + i))) / RATE; s += (p[i] % 1) * 2 - 1; } return (b(s * 0.6 + nz() * 0.9) * (0.7 + 0.3 * Math.sin(t * 260))) * Math.exp(-t * 2.2); }); },
  lock_click: () => { const o = make(0.3); put(o, 0, thud(95, 32, 0.25), 1); put(o, 0, metal(0.2, [rnd(520, 620), 1340, 2480], 40), 0.7); put(o, 0.06, click(3100, 170), 0.7); return o; },
  door_push: () => { const d = rnd(0.5, 1), o = make(d); put(o, 0, thud(rnd(62, 78), 15, 0.4), 1); if (d > 0.7) put(o, rnd(0.3, 0.42), thud(rnd(70, 88), 18, 0.35), 0.6); put(o, 0.02, metal(0.2, [240, 610], 30), 0.16); return o; },
  door_slam: () => { const o = make(0.6); put(o, 0, thud(58, 9, 0.6), 1); put(o, 0, metal(0.6, [rnd(150, 180), 402, 763, 1190], 11), 0.5); put(o, 0, click(1500, 70, 0.8), 0.8); return o; },
  lamp_click: () => { const o = make(0.1); put(o, 0, click(rnd(2200, 2700), 240), 1); put(o, 0.018, click(1500, 260), 0.6); return o; },
  relay_click: () => { const o = make(0.1); put(o, 0, click(1200, 170), 1); put(o, 0, thud(210, 90, 0.08), 0.6); put(o, 0.03, click(1900, 240), 0.5); return o; },
  shutter: () => { const o = make(0.1); put(o, 0, click(3600, 220), 1); put(o, 0.045, click(2700, 200), 0.9); return o; },
  knock: () => { const o = make(0.2); put(o, 0, thud(rnd(170, 200), 40, 0.2), 1); put(o, 0, click(900, 110, 1), 0.6); return o; },
  phone_ring: () => fill(2, t => { const on = t < 1.5 ? 1 : Math.exp(-(t - 1.5) * 9), h = Math.abs(Math.sin(TAU * 11 * t)) ** 3; return (Math.sin(TAU * 1320 * t) + Math.sin(TAU * 1660 * t) * 0.8 + Math.sin(TAU * 3950 * t) * 0.25) * (0.25 + 0.75 * h) * on * 0.5; }),
  birds: () => { const o = make(8); for (let n = 0; n < 34; n++) { const at = rnd(0, 7.4), base = rnd(2400, 4600), k = 1 + ((R() * 4) | 0), a = rnd(0.2, 0.9); for (let i = 0; i < k; i++) { const d = rnd(0.05, 0.13), sw = rnd(-900, 1100); let p = 0; put(o, at + i * 0.15, fill(d, t => { p += (base + sw * (t / d) + 180 * Math.sin(t * 160)) / RATE; return Math.sin(TAU * p) * Math.sin((Math.PI * t) / d); }), a); } } return o; },
  amb_drip: () => { const f = rnd(850, 1300); return fill(0.5, t => Math.sin(TAU * f * t * (1 + t * 3)) * Math.exp(-t * 26)); },
  amb_pipe: () => { const f = rnd(68, 96), l = low(420); let p = 0; return fill(3, t => { p += (f * (1 + 0.1 * Math.sin(t * 1.4))) / RATE; return l(((p % 1) * 2 - 1) * 0.8 + nz() * 0.1) * Math.sin((Math.PI * t) / 3) ** 1.4; }); },
  amb_window: () => { const o = make(1.2); put(o, 0, thud(120, 20, 0.4), 1); put(o, 0.02, metal(0.4, [1850, 2790], 22), 0.22); put(o, rnd(0.4, 0.6), thud(135, 26, 0.3), 0.5); return o; },
  amb_metal: () => { const o = make(1.4), f = rnd(1100, 1700); put(o, 0, metal(1.2, [f, f * 1.51, f * 2.7], 7), 0.6); put(o, rnd(0.25, 0.5), metal(0.8, [f * 1.2, f * 2.1], 9), 0.35); return o; },
};
// неразборчивый шёпот: шум через две «гласные» полосы, слог за слогом. Помеченное слово — медленнее и задом наперёд
export const FIT = { read_1: 4.7, read_2: 4.7, read_3: 4.7 }; // чтения укладываются в удержание кнопки
function whisper(text, total) {
  const list = words(text, total), o = make(list.total + 0.3), vow = { а: [780, 1250], е: [500, 1900], ё: [480, 1100], и: [330, 2250], о: [520, 900], у: [350, 720], ы: [370, 1600], э: [560, 1800], ю: [340, 1500], я: [720, 1500] };
  for (const { w, t, d, odd } of list) {
    const v = [...w.toLowerCase()].filter(c => vow[c]), n = v.length || 1, seg = make(d), step = d / n;
    v.forEach((c, i) => { const [a, b] = vow[c], f1 = band(a * 1.12, 4), f2 = band(b * 1.1, 5), hs = band(rnd(3800, 5600), 1.2), L = step; put(seg, i * step, fill(L, q => { const u = q / L; return (f1(nz()) * 1.5 + f2(nz())) * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** 0.7 + hs(nz()) * 0.55 * Math.exp(-u * 9); }), 1); });
    if (odd) seg.reverse();
    put(o, t, seg, odd ? 0.75 : 1);
  }
  return o;
}
export const COUNTS = { heel_step: 6, wheel_creak: 5, cable_drag: 5, brush_loop: 1, door_feel: 5, handle_jerk: 3, vent_knock: 6, wall_scratch: 6, breath_out: 3, breath_loop: 1, bare_step: 4, metal_scream: 3, lock_click: 3, door_push: 5, door_slam: 3, lamp_click: 2, relay_click: 2, shutter: 2, knock: 3, phone_ring: 1, birds: 1, amb_drip: 2, amb_pipe: 2, amb_window: 2, amb_metal: 2 };
export const VOICES = Object.keys(VOICE);
export const make1 = (name, i) => norm(VOICE[name] ? whisper(VOICE[name], FIT[name]) : G[name](i));
