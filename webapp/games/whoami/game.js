// «Кто я?»: телефон ко лбу, друзья объясняют. Наклон вниз — угадал, вверх — пропустить; можно и тапать.
import { $, tg, tgv, sound, haptic, img, esc, icon, initPage, toHub, saveBest, bests } from '../../core/core.js';
import { WORDS, deck } from '../../core/words-ru.js';

const SETS = { heroes: ['Герои', 'santa', ['heroes']], animals: ['Животные', 'mitten', ['animals']], newyear: ['Новый год', 'tree', ['newyear']], jobs: ['Профессии', 'hat', ['jobs']], things: ['Предметы', 'candle', ['things', 'food']], actions: ['Действия', 'fly0', ['actions']] };
const SEC = 60, app = $('#app'); let run = null, decks = {}; sound.preload(['notify', 'select']);
async function menu() {
  stop(); const b = await bests(); $('#title').textContent = 'Кто я?';
  app.innerHTML = `<div class="pick">${Object.entries(SETS).map(([k, [n, p]]) => `<button data-k="${k}">${img(p)}<b>${n}</b><small>${b[`whoami:${k}`] ? `Рекорд: ${b[`whoami:${k}`]}` : 'Минута на игру'}</small></button>`).join('')}</div><p class="hint">Приложи телефон ко лбу экраном к друзьям. Они объясняют, ты угадываешь.</p>`;
  app.onclick = e => { const x = e.target.closest('button'); if (x) { sound.play('confirm'); ready(x.dataset.k); } };
}
function ready(k) {
  $('#title').textContent = SETS[k][0];
  app.innerHTML = `<div class="center">${img(SETS[k][1], 'pic')}<h2>Телефон ко лбу</h2><p>Угадал: наклони экраном вниз. Не знаешь: экраном вверх. Можно и просто тапать: правая половина «угадал», левая «пропустить».</p></div><button class="btn btn-primary" id="go">Старт</button>`;
  app.onclick = e => { if (e.target.closest('#go')) { sound.play('confirm'); start(k); } };
}
// насколько экран смотрит вверх: 1 — в потолок, 0 — вперёд, −1 — в пол
function tilt(cb) {
  const own = tgv('8.0') && tg.DeviceOrientation?.start;
  if (own) { const f = () => { const o = tg.DeviceOrientation; if (o.beta != null) cb(Math.cos(o.beta) * Math.cos(o.gamma)); }; try { tg.DeviceOrientation.start({ refresh_rate: 60 }); tg.onEvent('deviceOrientationChanged', f); return () => { tg.offEvent?.('deviceOrientationChanged', f); tg.DeviceOrientation.stop?.(); }; } catch (e) { /* ниже — датчик браузера */ } }
  const f = e => { if (e.beta != null) cb(Math.cos(e.beta * Math.PI / 180) * Math.cos(e.gamma * Math.PI / 180)); };
  try { window.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); } catch (e) { /* датчика нет */ } addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f);
}
function start(k) {
  const next = (decks[k] ||= deck(SETS[k][2].flatMap(q => WORDS[q]))), st = document.createElement('div'); st.id = 'stage'; st.innerHTML = '<div id="turn"><span class="t"></span><b></b><small></small></div>'; document.body.appendChild(st);
  const T = st.querySelector('b'), sub = st.querySelector('small'), clock = st.querySelector('.t'), log = []; let left = SEC, count = 3, word = null, lock = false, armed = false, last = performance.now();
  T.textContent = count; sub.textContent = 'Приготовься';
  const show = () => { word = next(); T.textContent = word; sub.textContent = ''; st.className = ''; lock = false; };
  const mark = ok => { if (lock || !word) return; lock = true; log.push([word, ok]); st.className = ok ? 'yes' : 'no'; T.textContent = ok ? 'Верно!' : 'Дальше'; sound.play(ok ? 'select' : 'back', { rate: ok ? 1.1 : 1 }); haptic.note(ok ? 'success' : 'warning'); setTimeout(() => { if (run) show(); }, 650); };
  const off = tilt(z => { if (Math.abs(z) < 0.35) armed = true; else if (armed && Math.abs(z) > 0.65) { armed = false; mark(z < 0); } });
  // стол повёрнут на 90°, поэтому «право» для зрителя — это низ экрана
  st.addEventListener('pointerdown', e => mark(e.clientY > innerHeight / 2));
  const intro = setInterval(() => { count--; if (count) { T.textContent = count; sound.play('click'); return; } clearInterval(intro); last = performance.now(); sound.play('notify'); show(); run.t = setInterval(() => { const n = performance.now(); if (!document.hidden) left -= (n - last) / 1000; last = n; clock.textContent = Math.max(0, Math.ceil(left)); if (left <= 0) { const r = log.slice(); stop(); done(k, r); } }, 100); }, 900);
  run = { st, off, intro, get log() { return log; }, get word() { return word; }, end() { left = 0; } };
}
function stop() { if (!run) return; clearInterval(run.intro); clearInterval(run.t); run.off(); run.st.remove(); run = null; }
async function done(k, log) {
  sound.play('win'); haptic.note('success'); const n = log.filter(x => x[1]).length, all = await saveBest(`whoami:${k}`, n); const b = await bests(); await saveBest('whoami', Math.max(n, b.whoami || 0));
  app.innerHTML = `<h2 style="font:400 24px/1.2 var(--display);margin:4px 0 2px">Угадано: ${n}</h2><p class="hint" style="margin:0 0 10px;text-align:left">${all.record ? 'Новый рекорд!' : `Рекорд в этой теме: ${all.best}`}</p><div class="res">${log.map(([w, ok]) => `<div class="${ok ? '' : 'no'}">${esc(w)}${icon(ok ? 'check' : 'close')}</div>`).join('')}</div><div class="stack" style="padding-top:12px"><button class="btn btn-primary" id="go">Следующий игрок</button><button class="btn btn-second small" id="mn">Другая тема</button></div>`;
  app.onclick = e => { const q = e.target.closest('button'); if (!q) return; sound.play('confirm'); if (q.id === 'go') ready(k); else menu(); };
}
const back = () => { if (run) { stop(); menu(); } else if ($('#title').textContent !== 'Кто я?') { sound.play('back'); menu(); } else toHub(); };
$('#btnBack').addEventListener('click', back); initPage({ music: null, back }); menu();
window.__game = { get run() { return run; } };
