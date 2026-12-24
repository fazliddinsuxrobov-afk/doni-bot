// «Снежный ком»: сдвигай поле, одинаковые фишки слипаются. Цель — 2048.
import { $, sound, haptic, snow, initPage, toHub, result, closeResult, saveBest, getBest, confirmBox } from '../../core/core.js';

const N = 4, GOAL = 2048, UNDOS = 3, SAVE = 'merge_state';
const LOOK = {
  2: ['❄️', '#e8f4ff', '#3a5a86'], 4: ['🌨️', '#cfe6ff', '#2c4c78'], 8: ['⛄', '#8fd3ff', '#0f3a66'], 16: ['🧤', '#4cc9f0', '#fff'],
  32: ['🧣', '#2ec27e', '#fff'], 64: ['🍪', '#f4a259', '#fff'], 128: ['🔔', '#ffd166', '#5a3d00'], 256: ['🎁', '#ff6b6b', '#fff'],
  512: ['🦌', '#c77dff', '#fff'], 1024: ['🎄', '#1fa463', '#fff'], 2048: ['🌟', 'linear-gradient(140deg,#ffe066,#ff9f1c)', '#5a2d00'],
};
const look = v => LOOK[v] || ['✨', 'linear-gradient(140deg,#ff4d8d,#7b2ff7)', '#fff'];

let tiles = [], score = 0, best = 0, undos = UNDOS, won = false, prev = null, nextId = 1, pending = null, over = false;

sound.preload(['drop', 'select']);
$('.cells').innerHTML = '<div></div>'.repeat(N * N);

function tileSize() { return $('#tiles').clientWidth / N; }

function makeEl(t) {
  const el = document.createElement('div');
  el.className = 't';
  $('#tiles').appendChild(el);
  t.el = el;
  paint(t);
  place(t);
  return el;
}
function paint(t) {
  const [icon, bg, fg] = look(t.v);
  const digits = String(t.v).length;
  t.el.style.setProperty('--bg', bg);
  t.el.style.setProperty('--fg', fg);
  t.el.style.setProperty('--cap', t.v >= 8 ? 1 : 0);
  t.el.style.setProperty('--fs', digits <= 2 ? .32 : digits === 3 ? .27 : .22);
  t.el.style.setProperty('--s', `${tileSize()}px`);
  t.el.innerHTML = `<i><em>${icon}</em><b>${t.v}</b></i>`;
}
function place(t) { t.el.style.setProperty('--r', t.r); t.el.style.setProperty('--c', t.c); }

function empties() {
  const used = new Set(tiles.map(t => t.r * N + t.c));
  const out = [];
  for (let i = 0; i < N * N; i++) if (!used.has(i)) out.push(i);
  return out;
}
function spawn() {
  const e = empties();
  if (!e.length) return;
  const i = e[(Math.random() * e.length) | 0];
  const t = { id: nextId++, v: Math.random() < 0.9 ? 2 : 4, r: (i / N) | 0, c: i % N };
  tiles.push(t);
  makeEl(t).classList.add('new');
}

function canMove() {
  if (tiles.length < N * N) return true;
  const m = {};
  tiles.forEach(t => { m[t.r * N + t.c] = t.v; });
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const v = m[r * N + c];
    if ((c < N - 1 && m[r * N + c + 1] === v) || (r < N - 1 && m[(r + 1) * N + c] === v)) return true;
  }
  return false;
}

// доводим прошлый ход до конца сразу, если игрок свайпает быстро
function settle() {
  if (!pending) return;
  clearTimeout(pending.timer);
  pending.done();
  pending = null;
}

function move(dir) {
  if (over || $('#resultModal')) return;
  settle();
  const snap = { tiles: tiles.map(({ v, r, c }) => ({ v, r, c })), score };
  const map = Array.from({ length: N }, () => Array(N).fill(null));
  tiles.forEach(t => { map[t.r][t.c] = t; });
  const horiz = dir === 'l' || dir === 'r', rev = dir === 'r' || dir === 'd';
  let moved = false, gained = 0, top = 0;
  const merged = [], dead = [];
  for (let line = 0; line < N; line++) {
    const pos = [];
    for (let k = 0; k < N; k++) { const idx = rev ? N - 1 - k : k; pos.push(horiz ? [line, idx] : [idx, line]); }
    let slot = 0, last = null;
    for (const [r, c] of pos) {
      const t = map[r][c];
      if (!t) continue;
      if (last && last.v === t.v && !last.grow) {
        t.r = last.r; t.c = last.c; dead.push(t);
        last.grow = true; gained += last.v * 2; top = Math.max(top, last.v * 2);
        merged.push(last); moved = true;
      } else {
        const [nr, nc] = pos[slot++];
        if (nr !== t.r || nc !== t.c) moved = true;
        t.r = nr; t.c = nc; last = t;
      }
    }
  }
  if (!moved) { haptic.tap(); return; }
  prev = snap;
  tiles.forEach(place);
  dead.forEach(t => t.el.classList.add('dead'));
  tiles = tiles.filter(t => !dead.includes(t));
  score += gained;
  if (gained) showPlus(gained);
  sound.play(gained ? 'select' : 'click', { vol: gained ? 0.55 : 0.25, rate: gained ? 0.9 + Math.log2(top) * 0.04 : 1.4, vary: 0.05 });
  haptic.impact(gained ? (top >= 128 ? 'medium' : 'light') : 'light');
  pending = {
    done() {
      dead.forEach(t => t.el.remove());
      merged.forEach(t => { t.v *= 2; t.grow = false; paint(t); t.el.classList.remove('pop'); void t.el.offsetWidth; t.el.classList.add('pop'); });
      tiles.forEach(t => t.el.classList.remove('new'));
      spawn();
      updateHud();
      save();
      if (!won && tiles.some(t => t.v >= GOAL)) { won = true; save(); setTimeout(winScreen, 350); } else if (!canMove()) { over = true; save(); setTimeout(loseScreen, 500); }
    },
  };
  pending.timer = setTimeout(() => { const p = pending; pending = null; p?.done(); }, 115);
}

function showPlus(n) {
  const el = document.createElement('div');
  el.className = 'plus';
  el.textContent = `+${n}`;
  $('#scoreBox').appendChild(el);
  setTimeout(() => el.remove(), 800);
}

function updateHud() {
  $('#score').textContent = score;
  if (score > best) best = score;
  $('#best').textContent = best;
  $('#undos').textContent = `(${undos})`;
  $('#btnUndo').disabled = !prev || undos <= 0;
}

function rebuild(list) {
  $('#tiles').innerHTML = '';
  tiles = list.map(({ v, r, c }) => ({ id: nextId++, v, r, c }));
  tiles.forEach(makeEl);
}

function save() { localStorage.setItem(SAVE, JSON.stringify({ tiles: tiles.map(({ v, r, c }) => ({ v, r, c })), score, undos, won, over })); }

function newGame() {
  settle();
  closeResult();
  $('#tiles').innerHTML = '';
  tiles = []; score = 0; undos = UNDOS; won = false; over = false; prev = null;
  spawn(); spawn();
  updateHud();
  save();
}

async function finishScore() { const r = await saveBest('merge', score); best = Math.max(best, r.best); return r; }

async function winScreen() {
  const { record } = await finishScore();
  result({
    icon: '🌟', title: 'Звезда собрана!', sub: 'Ты слепил 2048. Можно играть дальше.', record,
    stats: [[score, 'счёт'], [best, 'рекорд']],
    buttons: [{ text: 'Играть дальше', cls: 'btn-primary snowcap', onClick: closeResult }, { text: 'Новая игра', onClick: newGame }],
  });
}
async function loseScreen() {
  const { record } = await finishScore();
  const topTile = Math.max(...tiles.map(t => t.v));
  result({
    icon: look(topTile)[0], title: record ? 'Новый рекорд!' : 'Ходов больше нет', sub: `Самый большой ком: ${topTile}`, lose: !record, record,
    stats: [[score, 'счёт'], [best, 'рекорд']],
    buttons: [{ text: 'Ещё раз', cls: 'btn-primary snowcap', onClick: newGame }, { text: 'Все игры', onClick: toHub }],
  });
}

function undo() {
  if (!prev || undos <= 0) return;
  settle();
  undos--;
  score = prev.score;
  over = false;
  rebuild(prev.tiles);
  prev = null;
  sound.play('back');
  updateHud();
  save();
}

// ---------- управление ----------
const KEYS = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', a: 'l', d: 'r', w: 'u', s: 'd' };
addEventListener('keydown', e => { const d = KEYS[e.key]; if (d) { e.preventDefault(); move(d); } });
let sx = 0, sy = 0, swiping = false;
const wrap = $('#wrap');
wrap.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; swiping = true; wrap.setPointerCapture?.(e.pointerId); });
wrap.addEventListener('pointermove', e => {
  if (!swiping) return;
  const dx = e.clientX - sx, dy = e.clientY - sy;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  swiping = false;
  move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u'));
});
const stop = () => { swiping = false; };
wrap.addEventListener('pointerup', stop);
wrap.addEventListener('pointercancel', stop);
addEventListener('resize', () => tiles.forEach(paint));

$('#btnBack').addEventListener('click', toHub);
$('#btnUndo').addEventListener('click', undo);
$('#btnNew').addEventListener('click', async () => {
  if (score > 0 && !over && !(await confirmBox('Начать заново? Текущая игра пропадёт.'))) return;
  sound.play('confirm');
  newGame();
});

initPage({ music: 'music_menu' });
snow($('#snow'), 35);
best = (await getBest('merge')) || 0;
try {
  const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
  if (s && s.tiles?.length && !s.over) {
    ({ score, undos, won } = s);
    rebuild(s.tiles);
    updateHud();
  } else newGame();
} catch (e) { newGame(); }
