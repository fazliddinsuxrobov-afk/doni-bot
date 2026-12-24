// «Судоку»: заметки, подсказки, до 3 ошибок, сохранение партии.
import { $, $$, sound, haptic, initPage, toHub, fmtTime, result, closeResult, saveBest, confirmBox, toast } from '../../core/core.js';
import { generate } from './gen.js';

const SAVE = 'sudoku_state', MAX_MIST = 3, HINTS = 3;
const LNAME = { e: 'лёгкий', m: 'средний', h: 'сложный' };
let S = null, sel = -1, notesMode = false, timer = 0;

sound.preload(['select', 'error', 'drop']);

const peers = i => {
  const r = (i / 9) | 0, c = i % 9, br = r - (r % 3), bc = c - (c % 3), out = new Set();
  for (let k = 0; k < 9; k++) { out.add(r * 9 + k); out.add(k * 9 + c); }
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) out.add((br + a) * 9 + bc + b);
  out.delete(i);
  return out;
};

function newGame(level) {
  closeResult();
  const { puzzle, solution } = generate(level);
  S = { level, puzzle, solution, cur: puzzle.slice(), notes: Array.from({ length: 81 }, () => []), mist: 0, hints: HINTS, sec: 0, hist: [], done: false };
  sel = -1;
  localStorage.setItem('sudoku_level', level);
  render();
  startTimer();
  save();
}

function save() { if (S) localStorage.setItem(SAVE, JSON.stringify({ ...S, hist: S.hist.slice(-40) })); }

function startTimer() {
  clearInterval(timer);
  timer = setInterval(() => {
    if (!S || S.done || document.hidden || $('#resultModal')) return;
    S.sec++;
    $('#time').textContent = fmtTime(S.sec);
    if (S.sec % 5 === 0) save();
  }, 1000);
}

function render() {
  const grid = $('#grid');
  if (!grid.children.length) grid.innerHTML = '<div class="cell"></div>'.repeat(81);
  const cells = grid.children;
  const selV = sel >= 0 ? S.cur[sel] : 0;
  const pr = sel >= 0 ? peers(sel) : new Set();
  for (let i = 0; i < 81; i++) {
    const el = cells[i], v = S.cur[i];
    el.className = 'cell';
    if (S.puzzle[i]) el.classList.add('given');
    if (pr.has(i)) el.classList.add('peer');
    if (selV && v === selV) el.classList.add('same');
    if (i === sel) el.classList.add('sel');
    if (v && v !== S.solution[i]) el.classList.add('bad');
    if (v) el.textContent = v;
    else if (S.notes[i].length) el.innerHTML = `<div class="notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<span>${S.notes[i].includes(n) ? n : ''}</span>`).join('')}</div>`;
    else el.textContent = '';
  }
  const counts = new Array(10).fill(0);
  S.cur.forEach((v, i) => { if (v && v === S.solution[i]) counts[v]++; });
  const pad = $('#pad');
  if (!pad.children.length) pad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-n="${n}">${n}<small></small></button>`).join('');
  [...pad.children].forEach((b, k) => { const left = 9 - counts[k + 1]; b.classList.toggle('done', left <= 0); b.querySelector('small').textContent = left > 0 ? left : ''; });
  $('#mist').innerHTML = Array.from({ length: MAX_MIST }, (_, k) => `<i class="${k < S.mist ? 'on' : ''}"></i>`).join('');
  $('#left').textContent = S.cur.filter((v, i) => v !== S.solution[i]).length;
  $('#hints').textContent = S.hints;
  $('#time').textContent = fmtTime(S.sec);
  $('#tNotes').classList.toggle('on', notesMode);
  $$('#levels button').forEach(b => b.classList.toggle('on', b.dataset.l === S.level));
}

// near — заметки соседей, которые сотрёт эта цифра: «Отмена» вернёт и их
function pushHist(i, digit = 0) {
  const near = digit ? [...peers(i)].filter(j => S.notes[j].includes(digit)).map(j => [j, S.notes[j].slice()]) : [];
  S.hist.push({ i, v: S.cur[i], n: S.notes[i].slice(), near });
}

function input(n) {
  if (!S || S.done) return;
  if (sel < 0) { toast('Сначала выбери клетку'); return; }
  if (S.puzzle[sel]) return;
  if (S.cur[sel] && S.cur[sel] === S.solution[sel]) return;
  if (notesMode) {
    if (S.cur[sel]) return;
    pushHist(sel);
    const ns = S.notes[sel];
    S.notes[sel] = ns.includes(n) ? ns.filter(x => x !== n) : [...ns, n].sort();
    sound.play('click', { vol: 0.4 });
    haptic.tap();
    render(); save();
    return;
  }
  if (S.cur[sel] === n) return; // та же неверная цифра: вторую ошибку не считаем
  pushHist(sel, n === S.solution[sel] ? n : 0);
  S.cur[sel] = n;
  S.notes[sel] = [];
  if (n !== S.solution[sel]) {
    S.mist++;
    sound.play('error');
    haptic.note('error');
    const el = $('#grid').children[sel];
    el.style.animation = 'shake .35s';
    setTimeout(() => { el.style.animation = ''; }, 360);
    render(); save();
    if (S.mist >= MAX_MIST) lose();
    return;
  }
  // убрать эту цифру из заметок соседей
  peers(sel).forEach(j => { S.notes[j] = S.notes[j].filter(x => x !== n); });
  sound.play('select', { vol: 0.5, rate: 0.9 + n * 0.03 });
  haptic.impact('light');
  render();
  flashGroups(sel);
  save();
  if (S.cur.every((v, i) => v === S.solution[i])) win();
}

// подсветка, когда закрыта строка, столбец или квадрат
function flashGroups(i) {
  const r = (i / 9) | 0, c = i % 9, br = r - (r % 3), bc = c - (c % 3);
  const groups = [[...Array(9)].map((_, k) => r * 9 + k), [...Array(9)].map((_, k) => k * 9 + c), [...Array(9)].map((_, k) => (br + ((k / 3) | 0)) * 9 + bc + (k % 3))];
  let any = false;
  groups.forEach(g => {
    if (g.every(j => S.cur[j] === S.solution[j])) {
      any = true;
      g.forEach((j, k) => { const el = $('#grid').children[j]; setTimeout(() => { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }, k * 30); });
    }
  });
  if (any) sound.play('confirm', { vol: 0.6 });
}

function erase() {
  if (!S || S.done || sel < 0 || S.puzzle[sel]) return;
  if (S.cur[sel] === S.solution[sel] && S.cur[sel]) return;
  if (!S.cur[sel] && !S.notes[sel].length) return;
  pushHist(sel);
  S.cur[sel] = 0; S.notes[sel] = [];
  sound.play('drop', { vol: 0.5 });
  render(); save();
}

function undo() {
  const h = S?.hist.pop();
  if (!h || S.done) return;
  S.cur[h.i] = h.v; S.notes[h.i] = h.n;
  for (const [j, n] of h.near || []) S.notes[j] = n;
  sel = h.i;
  sound.play('back');
  render(); save();
}

function hint() {
  if (!S || S.done) return;
  if (S.hints <= 0) { toast('Подсказки закончились'); sound.play('error'); return; }
  let i = sel;
  if (i < 0 || S.cur[i] === S.solution[i]) {
    const empty = S.cur.map((v, k) => (v === S.solution[k] ? -1 : k)).filter(k => k >= 0);
    if (!empty.length) return;
    i = empty[(Math.random() * empty.length) | 0];
  }
  S.hints--;
  sel = i;
  pushHist(i, S.solution[i]);
  S.cur[i] = S.solution[i];
  S.notes[i] = [];
  peers(i).forEach(j => { S.notes[j] = S.notes[j].filter(x => x !== S.solution[i]); });
  sound.play('open');
  haptic.impact('medium');
  render();
  flashGroups(i);
  save();
  if (S.cur.every((v, k) => v === S.solution[k])) win();
}

async function win() {
  S.done = true;
  save();
  const { record, best } = await saveBest(`sudoku:${S.level}`, S.sec, true);
  setTimeout(() => result({
    icon: 'star', title: 'Решено!', sub: `Уровень: ${LNAME[S.level]}`, record,
    stats: [[fmtTime(S.sec), 'время'], [`${S.mist}/${MAX_MIST}`, 'ошибки'], [fmtTime(best), 'рекорд']],
    buttons: [{ text: 'Новое судоку', cls: 'btn-primary', onClick: () => newGame(S.level) }, { text: 'Все игры', onClick: toHub }],
  }), 500);
}

function lose() {
  S.done = true;
  save();
  setTimeout(() => result({
    icon: 'candle', title: 'Три ошибки', sub: 'Партия окончена. Попробуй ещё раз.', lose: true,
    buttons: [{ text: 'Новое судоку', cls: 'btn-primary', onClick: () => newGame(S.level) }, { text: 'Все игры', onClick: toHub }],
  }), 400);
}

$('#grid').addEventListener('pointerdown', e => {
  const el = e.target.closest('.cell');
  if (!el || !S) return;
  sel = [...$('#grid').children].indexOf(el);
  sound.play('click', { vol: 0.25, rate: 1.3 });
  render();
});
$('#pad').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) input(+b.dataset.n); });
$('#tErase').addEventListener('click', erase);
$('#tUndo').addEventListener('click', undo);
$('#tHint').addEventListener('click', hint);
$('#tNotes').addEventListener('click', () => { notesMode = !notesMode; sound.play('toggle'); haptic.tap(); render(); });
$('#levels').addEventListener('click', async e => {
  const b = e.target.closest('[data-l]');
  if (!b || !S) return;
  const started = !S.done && S.cur.some((v, i) => v && !S.puzzle[i]);
  if (started && !(await confirmBox('Начать новое судоку? Текущее пропадёт.'))) return;
  sound.play('confirm');
  newGame(b.dataset.l);
});
addEventListener('keydown', e => {
  if (!S) return;
  if (/^[1-9]$/.test(e.key)) input(+e.key);
  else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') erase();
  else if (e.key === 'n' || e.key === 'т') { notesMode = !notesMode; render(); }
  else if (e.key.startsWith('Arrow')) {
    if (sel < 0) sel = 40;
    const r = (sel / 9) | 0, c = sel % 9;
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    sel = ((r + d[0] + 9) % 9) * 9 + ((c + d[1] + 9) % 9);
    e.preventDefault();
    render();
  }
});
$('#btnBack').addEventListener('click', () => { save(); toHub(); });
addEventListener('pagehide', save);

initPage({ back: () => { save(); toHub(); } });
try {
  const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
  if (s && !s.done && s.puzzle?.length === 81) { S = s; render(); startTimer(); } else newGame(localStorage.getItem('sudoku_level') || 'e');
} catch (e) { newGame('e'); }
