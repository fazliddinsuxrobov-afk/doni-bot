// Экран проверки для автора: пять касаний по надписи «Запуск №». Удалить вместе с ним: этот файл, строки с check в game.js и .testbox, #spy в style.css.
import { show, el } from './screens.js';
import { COUNTS, VOICES } from './synth.js';
import { hasFile } from './sound.js';
import { ROOMS } from './map.js';

export const flags = { fast: false, god: false, freeLock: false, spy: false };
let hour = 0;
export function open(on) {
  const b = (id, arg, text, cls = '') => `<button data-do="${id}" data-arg="${arg}" class="${cls}">${text}</button>`, row = (h, list) => `<h2>${h}</h2><div class="row">${list.join('')}</div>`, draw = () => {
    const top = el('.scroll')?.scrollTop || 0;
    show(`<div class="bar"><button data-do="back" aria-label="Назад">←</button><h1>Экран проверки</h1></div><div class="scroll testbox"><p>То, что запущено отсюда, в прогресс не записывается.</p>
      ${row('С какого часа', [0, 1, 2, 3, 4, 5].map(h => b('hour', h, `0${h}:00`, h === hour ? 'on' : '')))}
      ${row('Запустить ночь', [1, 2, 3, 4, 5].map(n => b('go', n, `Ночь ${n}`)))}
      ${row('Режимы', [['fast', 'Время ×5'], ['god', 'Бессмертие'], ['freeLock', 'Замок без затрат'], ['spy', 'Где персонажи']].map(([k, t]) => b('flag', k, t, flags[k] ? 'on' : '')))}
      ${row('Скримеры', [['lunokhod', 'Луноход'], ['comet', 'Комета'], ['eclipse', 'Затмение']].flatMap(([k, t]) => [...['А', 'Б', 'В'].map((v, i) => b('scare', `${k}:${i}`, `${t} ${v}`)), b('scare', `${k}:0:q`, `${t}, коротко`)]))}
      ${row('Ложные испуги', [['lens:lunokhod', 'В объектив: Луноход'], ['lens:comet', 'В объектив: Комета'], ['behind:lunokhod', 'За спиной: Луноход'], ['behind:comet', 'За спиной: Комета'], ['knock', 'Стук'], ['photo', 'Снимок'], ['morning', 'Ложное утро']].map(([k, t]) => b('trick', k, t)))}
      ${row('Редкие события', [['call', 'Звонок'], ['morse', 'Морзе'], ['room', 'Не та комната']].map(([k, t]) => b('rare', k, t)))}
      ${row('Концовки', [1, 2, 3].map(n => b('end', n, `Концовка ${n}`)))}
      <h2>Звуки</h2><p>Пунктир — пока заглушка вместо записи.</p><div class="row">${[...Object.keys(COUNTS), ...VOICES].map(n => b('snd', n, n, hasFile(n) ? '' : 'stub')).join('')}${b('snd', 'hit:lunokhod', 'удар')}${b('snd', 'hit:eclipse', 'удар Затмения')}</div><div style="height:20px"></div></div>`, 'solid', { ...on, hour: h => { hour = +h; draw(); }, flag: k => { flags[k] = !flags[k]; draw(); }, go: n => on.go(+n, hour) });
    el('.scroll').scrollTop = top;
  };
  draw();
}
// где сейчас каждый
export function where(N) {
  const at = w => (w.at ? `у ${w.at === 'left' ? 'левой' : 'правой'} двери` : ROOMS[w.room]?.name || w.room), out = [`Луноход: ${at(N.lunokhod)}`];
  if (N.comet) out.push(`Комета: ${at(N.comet)}`); if (N.satellite) out.push(`Спутник: ${N.jam ? 'помехи' : N.satellite.warn ? 'стучит' : `через ${Math.ceil(N.satellite.left / 1000)} с`}`); if (N.eclipse) out.push(`Затмение: ${ROOMS[N.eclipse.room]?.name || 'аппаратная'} ${(N.eclipse.light / 1000).toFixed(1)}/${N.eclipse.need / 1000}`);
  return `${out.join('\n')}\n${N.minutes.toFixed(0)} мин, ${N.energy.toFixed(1)}%`;
}
