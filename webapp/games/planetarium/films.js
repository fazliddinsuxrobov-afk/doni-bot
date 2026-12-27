// Нападение и концовки роликом: картинка снята одним куском, звук идёт отдельно, по её времени.
// Ролик не готов или не пошёл — сцена сама возвращается к рисованной.
import { pull } from './assets.js';
const WHO = ['lunokhod', 'comet', 'eclipse'], F = {}, END = 4.66, QUICK = [0.45, 3.3];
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
  lunokhod: [[0.66, 'cry'], [0.8, 'blow'], [1, 'fall'], [1.83, 'land'], [2.05, 'follow'], [2.5, 'wheel', 0.7], [3.2, 'wheel', 0.95], [3.85, 'wheel', 1.2]],
  comet: [[0.45, 'cry'], [0.8, 'blow'], [0.98, 'fall'], [1.8, 'land'], [2.13, 'drag', 0.6], [2.63, 'drag', 0.8], [3.2, 'drag', 1], [3.43, 'claw', 0.8], [4.1, 'drag', 1.3]],
  eclipse: [[0.5, 'cry'], [0.8, 'blow'], [0.98, 'fall'], [1.8, 'land'], [2.43, 'bare', 0.7], [2.9, 'bare', 0.9], [3.05, 'breath', 0.9], [3.36, 'bare', 1.1], [3.76, 'bare', 1.3], [4.2, 'bare', 1.5]],
};
const DO = {
  cry(e, w) { e.sound.hit(w); e.buzz('medium'); }, blow(e) { e.sound.slam(1.15); e.buzz('heavy'); }, fall(e) { e.sound.play('wall_scratch', { gain: 0.7, rate: 1.6 }); }, land(e) { e.sound.slam(0.8, false); e.sound.thud(); e.buzz('heavy'); },
  follow(e, w, k, o) { if (!o.quick) o.speak('follow', { gain: 0.55 }); }, wheel(e, w, gain) { e.sound.play('wheel_creak', { gain }); }, drag(e, w, gain) { e.sound.play('cable_drag', { gain, rate: 1.1 }); }, claw(e, w, gain) { e.sound.play('door_feel', { gain }); }, bare(e, w, gain) { e.sound.play('bare_step', { gain }); }, breath(e, w, gain) { e.sound.play('breath_out', { gain }); },
};
// шаг сцены; rest — рисованные шаги на случай, если картинка так и не пошла
export function filmStep(env, who, { quick, speak, rest, scene }) {
  const v = F[who], [from, till] = quick ? QUICK : [0, END], cues = CUES[who].filter(c => c[0] >= from && c[0] < till); let i = 0, cut = false;
  const s = { d: 99, draw() { const { g, pw, ph } = env; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, pw, ph); },
    start() { try { v.currentTime = from; } catch { /* начнёт сначала */ } v.play().catch(() => {}); shown = v; box.className = v.className = 'on'; },
    run(p, t) {
      const now = v.currentTime; if (v.paused && !v.ended) v.play().catch(() => {});
      if (t > 0.7 && now <= from + 0.01) { hideFilm(); const l = scene(); l.steps.splice(l.i + 1, 0, ...rest); s.d = t; return; }
      while (i < cues.length && now >= cues[i][0]) { const [, what, k] = cues[i++]; DO[what](env, who, k, { quick, speak }); }
      if (!cut && now >= (quick ? till - 0.2 : 4.33)) { cut = true; if (env.sound.ctx) env.sound.crackle(0, 0.32, 2600, 0.7); env.sound.play('relay_click', { gain: 0.5, delay: 0.3 }); }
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
