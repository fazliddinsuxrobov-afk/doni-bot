// Три концовки: картинка роликом, а если его нет — рисованные шаги. Список шагов тот же, что и у сцен проигрыша.
import { A, SIZE } from './assets.js';
import { C, clamp, ease, lerp, glow, rgba, rng, grad } from './paint.js';
import { Scene } from './scares.js';
import { EclipseArt, actor, stand, DIM } from './actors.js';
import { sky, cover, windowView, LONE } from './stills.js';
import { VOICE, ENDINGS } from './story.js';
import { hasFilm, endFilm } from './films.js';

const black = env => { const { g, pw, ph } = env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, pw, ph); };
const css = env => env.g.setTransform(env.dpr, 0, 0, env.dpr, 0, 0);
const title = (env, text, d = 3.2) => ({ d, start() { env.bare(true); env.line(''); env.big(text); }, draw: () => black(env) });

// parts: [ролик, что под ним звучит, рисованные шаги]. Второй ролик проверяем, когда до него дошло: мог успеть докачаться
function staged(env, parts, last) {
  let l = null; const make = ([name, o, rest]) => (hasFilm(name) ? [endFilm(env, name, { ...o, rest, scene: () => l })] : rest), steps = [...make(parts[0])];
  for (const q of parts.slice(1)) steps.push({ d: 0.001, start() { env.line(''); env.bare(true); l.steps.splice(l.i + 1, 0, ...make(q)); }, draw: () => black(env) });
  return (l = new Scene(env, [...steps, last], { kind: 'ending' }));
}

// 1: дожил до утра, но не закончил
export function first(env) {
  const { st, sound } = env, flip = () => { env.big(''); sound.stopAll(); for (let i = 0; i < 6; i++) sound.play('relay_click', { gain: 0.5, delay: i * 0.12, rate: 1.4 }); };
  const film = { till: 9, fade: 0.5, begin() { env.live(false); sound.stopAll(); sound.gate = true; env.quiet = true; env.hud(false); }, cues: [
    [0.2, () => { sound.play('relay_click', { gain: 0.8 }); sound.play('birds', { gain: 0.4, vary: false, dist: 'near' }); st.clock = '06:00'; env.clock('06:00'); }],
    [2, () => env.big(ENDINGS[1])],
    [6, flip],
    [6.9, () => { st.clock = '00:00'; st.lamp = 1; env.quiet = false; }],
  ] };
  return staged(env, [['end1', film, [
    { d: 2, start() { env.live(false); sound.stopAll(); sound.gate = true; env.quiet = true; sound.play('relay_click', { gain: 0.8 }); sound.play('birds', { gain: 0.4, vary: false, dist: 'near' }); st.clock = '06:00'; env.clock('06:00'); env.hud(false); }, run: p => { st.morning = p; } },
    { d: 4, start() { env.big(ENDINGS[1]); } },
    { d: 0.9, start: flip, run(p) { st.morning = 1 - ease(clamp(p * 1.4)); st.clock = p < 0.85 ? `0${Math.floor(Math.random() * 7)}:${Math.floor(Math.random() * 6)}0` : '00:00'; } },
    { d: 2.2, start() { st.clock = '00:00'; env.quiet = false; st.morning = 0; } },
  ]]], title(env, `Запуск № ${env.number + 1}`));
}

// 2: зал, гости лицом к куполу
export function second(env) {
  const { sound } = env, r = rng(61), stars = Array.from({ length: 70 }, (_, i) => ({ x: 0.04 + r() * 0.92, y: 0.03 + r() * 0.42, s: 1 + r() * 1.7, at: (i / 70) * 6 })), lone = [0.52, 0.27], guests = { zatmenie: actor('zatmenie'), lunokhod: actor('lunokhod'), comet: actor('comet') };
  let t0 = 0; for (const a of Object.values(guests)) a.reduce = true;
  const scene = t => {
    css(env); const { g, w, h } = env; g.fillStyle = '#04060c'; g.fillRect(0, 0, w, h); cover(g, A.set.end, w, h, { f: [0.5, 1] });
    for (const s of stars) { const a = clamp((t - s.at) / 0.7); if (!a) continue; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, s.x * w, s.y * h, 9 * s.s, '#bcd2ff', 0.5 * a); g.restore(); g.fillStyle = `rgba(238,244,255,${a})`; g.beginPath(); g.arc(s.x * w, s.y * h, s.s, 0, 7); g.fill(); }
    const l = 1 - clamp((t - 8) / 1.6); if (l > 0) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, lone[0] * w, lone[1] * h, 24, C.lamp, 0.8 * l); g.restore(); g.fillStyle = rgba('#ffe6b8', l); g.beginPath(); g.arc(lone[0] * w, lone[1] * h, 2.4, 0, 7); g.fill(); }
    // стоят спиной: одни очертания, на плечах свет купола
    for (const [id, x, hh, y] of [['zatmenie', 0.16, 0.42, 1.0], ['lunokhod', 0.43, 0.32, 0.99], ['comet', 0.79, 0.2, 1.0]]) { const H = h * hh; g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x * w, y * h - H * 0.8, H * 0.5, '#5f82c8', 0.16); g.restore(); stand(g, guests[id], x * w, y * h - H, H, { light: { ...DIM.back, hot: 0 } }); }
    g.fillStyle = grad(g, 0, h * 0.86, 0, h, 'rgba(3,4,9,0)', 'rgba(3,4,9,.85)'); g.fillRect(0, h * 0.86, w, h * 0.14);
  };
  // комнаты не видно, а лампа в ней гудит: её тишину и должны услышать
  const begin = () => { env.live(false); env.bare(true); sound.stopAll(); env.st.lamp = 1; env.hum = 1; }, said = Math.max(17.4, 13.6 + sound.len('say_thanks'));
  const film = { till: Math.max(18, said + 0.4), dark: 1.2, begin, run(t) { env.hum = 1 - clamp((t - 8.6) / 1.6); }, cues: [
    [10.2, () => { env.quiet = true; sound.silence(); }],
    [13.4, () => { sound.gate = true; env.line('Спасибо. Можно отдыхать.'); env.tell('say_thanks'); }],
    [said, () => env.line('')],
  ] };
  return staged(env, [['end2', film, [
    { d: 1.2, start: begin, draw: p => { black(env); env.g.globalAlpha = p; scene(0); env.g.globalAlpha = 1; } },
    { d: 9.8, run(p, t, dt) { t0 = t; for (const a of Object.values(guests)) a.update(dt); env.hum = 1 - clamp((t - 8) / 1.6); }, draw: () => scene(t0) },
    { d: 3, start() { env.quiet = true; sound.silence(); }, draw: () => scene(12) },
    { d: 4, start() { sound.gate = true; env.line('Спасибо. Можно отдыхать.'); env.tell('say_thanks'); }, draw: () => scene(12) },
  ]]], { ...title(env, ENDINGS[2]), start() { env.quiet = true; env.bare(true); env.line(''); env.big(ENDINGS[2]); } });
}

// 3: гость садится рядом, магнитофон, звезда на куполе
export function third(env) {
  const { st, sound } = env, art = new EclipseArt(), r = rng(29); art.reduce = true;
  const lights = Array.from({ length: 38 }, (_, i) => ({ x: 178 + r() * 98, y: 205 + r() * 470, s: 1.1 + r() ** 2 * 2.4, at: i * 0.17 })), voice = Math.max(8.2, sound.len('final') + 0.6); let lit = 0;
  const guest = (a, dx, dy) => { css(env); const { g, w, h } = env, [W, H] = SIZE.zatmenie, k = (h * 0.7) / H, x = w * 0.3 + dx * w, y = h * 0.18 + dy * h; g.save(); g.globalAlpha = a; g.translate(x - (W * k) / 2, y); g.scale(k, k); art.draw(g, { haze: true }); for (const s of lights) { const q = clamp((lit - s.at) / 0.8); if (!q) continue; g.globalCompositeOperation = 'lighter'; glow(g, s.x, s.y, s.s * 10, '#cfe0ff', 0.7 * q); g.globalCompositeOperation = 'source-over'; g.fillStyle = `rgba(245,248,255,${q})`; g.beginPath(); g.arc(s.x, s.y, s.s, 0, 7); g.fill(); } g.restore(); const q = g; q.save(); q.fillStyle = grad(q, 0, h * 0.62, 0, h * 0.82, 'rgba(3,5,10,0)', 'rgba(3,5,10,.96)'); q.fillRect(0, h * 0.62, w, h * 0.38); q.restore(); };
  const fly = (p, on, t) => { css(env); const { g, w, h } = env, z = 1 + ease(p) ** 2 * 26, e = ease(p); sky(g, w, h, t, { zoom: z, cx: LONE[0] + (0.5 - LONE[0]) * e, cy: LONE[1] + (0.42 - LONE[1]) * e, a: 1 - e * 0.5 }); const x = w * (LONE[0] + (0.5 - LONE[0]) * e), y = h * (LONE[1] + (0.42 - LONE[1]) * e), W = lerp(0.006, 0.86, ease(p) ** 3) * w; if (W < 10) { g.save(); g.globalCompositeOperation = 'lighter'; glow(g, x, y, 18 + W, C.lamp, 0.8); g.restore(); g.fillStyle = '#ffe6b8'; g.beginPath(); g.arc(x, y, 2 + W * 0.2, 0, 7); g.fill(); } else windowView(g, x, y, W, t, on); };
  // шаги босиком: по коридору, потом уже здесь, пока гость идёт к пульту
  const WALK = [0.3, 0.82, 1.34, 1.86, 2.38, 2.9, 3.42, 3.94, 4.46, 4.98, 5.5], dim = () => { st.lamp = 0; st.doors.left = st.doors.right = 0; env.live(false); env.hud(false); env.quiet = true; sound.stopAll(); };
  const inside = { till: Math.max(19.2, 8.6 + voice), fade: 0.8, begin: dim, cues: [
    ...WALK.map((t, i) => [t, () => sound.play('bare_step', { side: Math.min(-0.45, -1 + i * 0.05), dist: i < 4 ? 'corridor' : 'near', gain: 0.35 + Math.min(i, 6) * 0.04 })]),
    [6.2, () => sound.play('breath_out', { side: -0.7, gain: 0.3 })],
    [7.4, () => { st.reels = true; sound.play('relay_click', { gain: 0.5 }); }],
    [8.6, () => { sound.play('final', { vary: false, gain: 0.7 }); env.words(VOICE.final, voice - 0.6); }],
  ] };
  const dome = { till: 10.8, dark: 1.2, begin() { env.quiet = true; env.bare(true); env.line(''); }, cues: [[9.2, () => sound.play('lamp_click', { gain: 0.6 })]] };
  return staged(env, [['end3a', inside, [
    { d: 3.4, start() { dim(); env.look(-0.55, 2.6); for (let i = 0; i < 6; i++) sound.play('bare_step', { side: -1 + i * 0.08, dist: i < 3 ? 'corridor' : 'near', gain: 0.35 + i * 0.05, delay: 0.3 + i * 0.52 }); } },
    { d: 2.6, run(p, t, dt) { art.update(dt); }, draw: p => guest(0.85 * ease(p), -0.42 * (1 - ease(p)), 0) },
    { d: 1.4, start() { sound.play('breath_out', { side: -0.7, gain: 0.3 }); }, run(p, t, dt) { art.update(dt); }, draw: p => guest(0.85, 0, 0.13 * ease(p)) },
    { d: 1.2, start() { st.reels = true; sound.play('relay_click', { gain: 0.5 }); }, run(p, t, dt) { art.update(dt); lit += dt; }, draw: () => guest(0.85, 0, 0.13) },
    { d: voice, start() { sound.play('final', { vary: false, gain: 0.7 }); env.words(VOICE.final, voice - 0.6); }, run(p, t, dt) { art.update(dt); lit += dt; }, draw: () => guest(0.85, 0, 0.13) },
  ]], ['end3b', dome, [
    { d: 1.2, start() { env.line(''); env.bare(true); }, draw: p => { black(env); env.g.globalAlpha = p; fly(0, 1, 0); env.g.globalAlpha = 1; } },
    { d: 5.5, draw: (p, t) => fly(p, 1, t) },
    { d: 2.4, draw: (p, t) => fly(1, 1, t + 5.5) },
    { d: 1.6, start() { sound.play('lamp_click', { gain: 0.6 }); }, draw: (p, t) => fly(1, 1 - clamp(t / 0.1), 7.9) },
  ]]], title(env, ENDINGS[3], 3.6));
}
export const ENDS = { 1: first, 2: second, 3: third };
