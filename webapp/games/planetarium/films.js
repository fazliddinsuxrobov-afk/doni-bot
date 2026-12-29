// Нападение и концовки роликом: картинка снята одним куском, звук идёт отдельно, по её времени.
// Ролик не готов или не пошёл — сцена сама возвращается к рисованной.
import { pull } from './assets.js';
const WHO = ['lunokhod', 'comet', 'eclipse'], F = {};
// сколько идёт ролик; quick — откуда и докуда, если этой ночью его уже видели; cut — когда картинка обрывается с треском
const SPAN = { lunokhod: { end: 4.66, quick: [0.45, 3.3], cut: 4.33 }, comet: { end: 4.12, quick: [0.4, 3.8] }, eclipse: { end: 4.24, quick: [1.5, 4.24] } };
export const ENDFILMS = { 1: ['end1'], 2: ['end2'], 3: ['end3a', 'end3b'] };
let box = null, shown = null, busy = null; const queue = [], gone = new Set(), fails = {}, share = {}, lost = new Set(), drop = new Set();
// связь вернулась: недокачанное просим снова
addEventListener('online', () => { const l = [...lost]; lost.clear(); for (const w of l) fails[w] = 0; if (l.length) loadFilms(l); });

// качаем только то, что нужно этой ночью, и по одному, чтобы не мешать остальному; first — вне очереди
export function loadFilms(list = WHO, first = false) {
  if (!box) { box = document.createElement('div'); box.id = 'film'; document.querySelector('#app').append(box); }
  for (const w of list) drop.delete(w); const need = list.filter(w => !F[w] && w !== busy && !gone.has(w)); for (const w of need) if (first && queue.includes(w)) queue.splice(queue.indexOf(w), 1);
  const add = need.filter(w => !queue.includes(w)); if (first) queue.unshift(...add); else queue.push(...add); pump();
}
async function pump() {
  if (busy || !queue.length) return; const who = (busy = queue.shift());
  // не вышло: пропускаем вперёд остальные и просим снова, с каждым разом реже; пока ролика нет, сцена остаётся рисованной
  try { await grab(who); lost.delete(who); } catch { const k = (fails[who] = (fails[who] || 0) + 1); lost.add(who); if (k < 8) setTimeout(() => { if (lost.has(who)) loadFilms([who]); }, 1500 * k); } busy = null; pump();
}
async function grab(who) {
  let file; share[who] ||= 0; try { file = await pull(new URL(`film/${who}.mp4`, import.meta.url), k => { share[who] = Math.max(share[who] || 0, k); }); } catch (e) { if (e.status !== 404) throw e; gone.add(who); return; } if (drop.delete(who)) { delete share[who]; return; }
  const v = document.createElement('video'); Object.assign(v, { muted: true, defaultMuted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true }); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.src = URL.createObjectURL(new Blob([file], { type: 'video/mp4' }));
  v.onerror = () => { URL.revokeObjectURL(v.src); if (F[who] === v) { delete F[who]; fails[who] = (fails[who] || 0) + 1; } v.remove(); }; box.append(v); v.load(); F[who] = v; share[who] = 1; wake(v);
}
// айфон не готовит видео заранее, пока его не запустить: пускаем на миг без звука и ставим обратно в начало
const wake = v => v.play().then(() => { if (shown !== v) { v.pause(); v.currentTime = 0; } }).catch(() => {});
// ждём, пока ролики докачаются и будут готовы к показу; tell — сколько пришло, 0..1; go — ещё ждём или уже ушли. Нет файла или три неудачи — false
export async function filmReady(list, tell = () => {}, go = () => true) {
  for (const w of list) { gone.delete(w); fails[w] = 0; } let late = 0, again = 0; loadFilms(list, true);
  for (;;) {
    if (!go()) return false; const left = list.filter(w => !F[w] && !gone.has(w) && !(fails[w] >= 3)); tell(list.reduce((s, w) => s + (F[w] ? 1 : share[w] || 0), 0) / list.length);
    if (!left.length && (list.every(w => !F[w] || F[w].readyState > 1) || (late += 0.1) > 4)) return list.every(w => F[w]);
    if (left.some(w => w !== busy && !queue.includes(w)) && (again += 0.1) > 0.8) { again = 0; loadFilms(left, true); }
    await new Promise(r => setTimeout(r, 100));
  }
}
export const hasFilm = who => !!F[who] && !F[who].error;
export const holdFilm = () => { if (shown && !shown.paused) shown.pause(); }; // на паузе стоит и картинка, дальше её пустит сама сцена
export function hideFilm() { if (!shown) return; shown.pause(); shown.className = shown.style.opacity = ''; shown = null; box.className = box.style.opacity = ''; }
// показанные концовки держать в памяти телефона незачем
export function dropFilms(list) { for (const w of list) { lost.delete(w); if (queue.includes(w)) queue.splice(queue.indexOf(w), 1); if (busy === w) drop.add(w); else delete share[w]; const v = F[w]; if (!v || v === shown) continue; delete F[w]; v.onerror = null; v.pause(); URL.revokeObjectURL(v.src); v.removeAttribute('src'); v.load(); v.remove(); } }

// что и когда слышно, секунды ролика
const CUES = {
  lunokhod: [[0.58, 'cry'], [0.8, 'blow'], [1.02, 'fall'], [1.8, 'land'], [2.05, 'follow'], [2.4, 'wheel', 0.7], [3.1, 'wheel', 0.95], [3.7, 'wheel', 1.25]],
  comet: [[0.18, 'drag', 0.7], [0.36, 'whip'], [0.5, 'cry'], [0.62, 'yank'], [1.03, 'land'], [1.23, 'spark'], [1.5, 'brush', 0.5, 0.9], [1.57, 'spark'], [1.8, 'drag', 1], [2.2, 'drag', 1.1], [2.6, 'drag', 1.2], [2.65, 'brush', 1, 1.25], [2.8, 'growl'], [3, 'drag', 1.3], [3.5, 'bite']],
  eclipse: [[0.12, 'jam'], [0.34, 'wind'], [0.45, 'burn', 0.9], [1.28, 'nail', 0.4], [1.52, 'nail', 0.5], [1.75, 'burn', 0.5], [2.5, 'tear', 0.7], [3, 'tear', 1], [3.3, 'breath', 1], [3.6, 'low']],
};
const DO = {
  cry(e, w) { e.sound.hit(w); e.buzz('medium'); }, blow(e) { e.sound.slam(1.15); e.buzz('heavy'); }, fall(e) { e.sound.play('wall_scratch', { gain: 0.7, rate: 1.6 }); }, land(e) { e.sound.slam(0.8, false); e.sound.thud(); e.buzz('heavy'); },
  follow(e, w, k, o) { if (!o.quick) o.speak('follow', { gain: 0.55 }); }, wheel(e, w, gain) { e.sound.play('wheel_creak', { gain }); }, drag(e, w, gain) { e.sound.play('cable_drag', { gain, rate: 1.1 }); }, breath(e, w, gain) { e.sound.play('breath_out', { gain, rate: 0.6 }); },
  // Комета: кабели хватают, рывок под стол, щётка всё быстрее, зубы
  whip(e) { e.sound.play('cable_drag', { gain: 1.1, rate: 2.1 }); }, yank(e) { e.sound.slam(0.8, false); e.buzz('heavy'); }, brush(e, w, gain, o, rate) { e.sound.play('brush_loop', { gain, rate, vary: false }); }, spark(e) { if (e.sound.ctx) e.sound.crackle(0, 0.09, 5200, 0.5); e.sound.play('relay_click', { gain: 0.4 }); },
  growl(e) { e.sound.play('metal_scream', { gain: 0.8, rate: 0.5 }); }, bite(e) { e.sound.slam(1.2, false); e.sound.play('door_feel', { gain: 1, rate: 1.3 }); e.buzz('heavy'); },
  // Затмение: без крика. Кадр застрял, мотор глохнет, плёнка горит и рвётся, в конце один низкий удар
  jam(e) { e.sound.play('shutter', { gain: 0.8, vary: false }); e.sound.play('relay_click', { gain: 0.7, delay: 0.09 }); }, wind(e) { if (e.sound.ctx) e.sound.boom(210, 36, 0.4, 1.5); }, burn(e, w, k) { if (e.sound.ctx) for (let i = 0; i < 16; i++) e.sound.crackle(Math.random() * 1.1, 0.02 + Math.random() * 0.07, 1800 + Math.random() * 5200, (0.15 + Math.random() * 0.45) * k); },
  nail(e, w, gain) { e.sound.play('wall_scratch', { gain, rate: 0.75 }); e.buzz('light'); }, tear(e, w, k) { e.sound.play('wall_scratch', { gain: k, rate: 0.55 }); DO.burn(e, w, k); }, low(e) { if (e.sound.ctx) e.sound.boom(64, 24, 1.4, 1.5); e.buzz('heavy'); },
};
export const cue = (env, who, [, what, k, rate], o) => DO[what](env, who, k, o, rate);
// шаг сцены; rest — рисованные шаги на случай, если картинка так и не пошла
export function filmStep(env, who, { quick, speak, rest, scene }) {
  const v = F[who], S = SPAN[who], [from, till] = quick ? S.quick : [0, S.end], cues = CUES[who].filter(c => c[0] >= from && c[0] < till); let i = 0, cut = false;
  const s = { d: 99, draw() { const { g, pw, ph } = env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, pw, ph); },
    start() { try { v.currentTime = from; } catch { /* начнёт сначала */ } v.play().catch(() => {}); shown = v; box.className = v.className = 'on'; },
    run(p, t) {
      const now = v.currentTime; if (v.paused && !v.ended) v.play().catch(() => {});
      if (t > 0.7 && now <= from + 0.01) { hideFilm(); const l = scene(); l.steps.splice(l.i + 1, 0, ...rest); s.d = t; return; }
      while (i < cues.length && now >= cues[i][0]) { const [, what, k, rate] = cues[i++]; DO[what](env, who, k, { quick, speak }, rate); }
      if (S.cut && !cut && now >= (quick ? till - 0.2 : S.cut)) { cut = true; if (env.sound.ctx) env.sound.crackle(0, 0.32, 2600, 0.7); env.sound.play('relay_click', { gain: 0.5, delay: 0.3 }); }
      if (now >= till || v.ended || t > 8) { hideFilm(); s.d = t; }
    } };
  return s;
}

// шаг концовки. cues — [секунда ролика, что сделать]; fade — проявить поверх комнаты, dark — проявить из чёрного;
// till — когда дальше: если ролик короче, стоит его последний кадр. rest — рисованные шаги на случай, если картинка так и не пошла
export function endFilm(env, name, { till, cues = [], begin, run, fade = 0, dark = 0, rest, scene }) {
  const v = F[name]; let i = 0, T = 0, seen = 0, idle = 0;
  const s = { d: 9999, get at() { return T; },
    draw() { if (T < fade) return; const { g, pw, ph } = env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, pw, ph); },
    start() { begin?.(); try { v.currentTime = 0; } catch { /* начнёт сначала */ } v.play().catch(() => {}); shown = v; box.className = v.className = 'on'; box.style.opacity = fade ? 0 : 1; v.style.opacity = dark ? 0 : 1; },
    run(p, t, dt) {
      const now = v.currentTime; if (v.paused && !v.ended) v.play().catch(() => {});
      if (!seen && t > 1.5 && now <= 0.01) { hideFilm(); const l = scene(); l.steps.splice(l.i + 1, 0, ...rest); s.d = t; return; }
      if (now > seen + 0.001) { seen = now; idle = 0; } else idle += dt;
      T = seen && (v.ended || idle > 0.8) ? T + dt : Math.max(T, now); // картинка кончилась или застряла — история идёт дальше
      if (fade) { box.style.opacity = Math.min(1, T / fade); if (T >= fade) env.bare(true); } if (dark) v.style.opacity = Math.min(1, T / dark);
      while (i < cues.length && T >= cues[i][0]) cues[i++][1](); run?.(T, dt); if (T >= till) { hideFilm(); s.d = t; }
    } };
  return s;
}
