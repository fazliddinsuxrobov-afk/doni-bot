// Нападение роликом: удар, падение камеры и ноги рядом сняты одним куском. Звук идёт отдельно, по времени картинки.
// Ролик не готов или не пошёл — сцена сама возвращается к рисованной.
const WHO = ['lunokhod', 'comet', 'eclipse'], F = {}, END = 4.66, QUICK = [0.45, 3.3];
let box = null, queue = Promise.resolve(), shown = null; const asked = new Set();

// качаем только тех, кто ходит этой ночью: на мобильном интернете это заметно
export function loadFilms(list = WHO) {
  if (!box) { box = document.createElement('div'); box.id = 'film'; document.querySelector('#app').append(box); }
  const need = list.filter(w => WHO.includes(w) && !asked.has(w)); need.forEach(w => asked.add(w));
  queue = queue.then(async () => { for (const who of need) try { // по одному, чтобы не мешать остальному
    const r = await fetch(new URL(`film/${who}.mp4`, import.meta.url)); if (!r.ok) continue; const v = document.createElement('video'); Object.assign(v, { muted: true, defaultMuted: true, playsInline: true, preload: 'auto', disablePictureInPicture: true }); v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.src = URL.createObjectURL(new Blob([await r.blob()], { type: 'video/mp4' })); v.onerror = () => { delete F[who]; v.remove(); }; box.append(v); v.load(); F[who] = v; wake(v);
  } catch { asked.delete(who); /* останется рисованная сцена, в следующую ночь попробуем снова */ } });
}
// айфон не готовит видео заранее, пока его не запустить: пускаем на миг без звука и ставим обратно в начало
const wake = v => v.play().then(() => { if (shown !== v) { v.pause(); v.currentTime = 0; } }).catch(() => {});
export const hasFilm = who => !!F[who] && !F[who].error;
export const holdFilm = () => { if (shown && !shown.paused) shown.pause(); }; // на паузе стоит и картинка, дальше её пустит сама сцена
export function hideFilm() { if (!shown) return; shown.pause(); shown.className = ''; shown = null; box.className = ''; }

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
