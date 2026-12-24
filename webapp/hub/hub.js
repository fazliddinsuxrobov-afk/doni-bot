// Каталог игр.
import { $, tg, sound, haptic, toast, snow, initPage, bindSoundButtons, bests, esc } from '../core/core.js';

const CATS = [
  ['all', 'Все'], ['friends', 'С друзьями'], ['puzzle', 'Головоломки'], ['arcade', 'Аркады'], ['party', 'Для компании'], ['sim', 'Симуляторы'],
];

// grad — цвета карточки; best — как показать рекорд
const GAMES = [
  { id: 'battleship', name: 'Морской бой', desc: '3D-битва флотов с ботом и друзьями', icon: '🚢', cat: 'friends', ready: true, grad: ['#2a6cff', '#0d2f86'] },
  { id: 'memory', name: 'Найди пары', desc: 'Открой все пары новогодних картинок', icon: '🃏', cat: 'puzzle', ready: true, grad: ['#ff6a88', '#a3123a'],
    best: b => b['memory:m'] != null && `🏅 ${b['memory:m']} ходов` },
  { id: 'merge', name: 'Снежный ком', desc: 'Сдвигай и сливай снежки до 2048', icon: '⛄', cat: 'puzzle', ready: true, grad: ['#3cc3f0', '#165a9c'],
    best: b => b.merge != null && `🏅 ${b.merge} очков` },
  { id: 'flyer', name: 'Летучий снеговик', desc: 'Лети между сосульками и не упади', icon: '🌨️', cat: 'arcade', ready: true, grad: ['#8a6cff', '#2d1b84'],
    best: b => b.flyer != null && `🏅 ${b.flyer} очков` },
  { id: 'sudoku', name: 'Судоку', desc: 'Три уровня, заметки и подсказки', icon: '🔢', cat: 'puzzle', ready: true, grad: ['#2fd18a', '#0f6b42'],
    best: b => b['sudoku:m'] != null && `🏅 ${fmt(b['sudoku:m'])}` },
  { id: 'rps', name: 'Камень, ножницы, бумага', desc: 'Обыграй Деда Мороза до трёх побед', icon: '✊', cat: 'friends', ready: true, grad: ['#ffb43a', '#a85000'],
    best: b => b.rps != null && `🏅 серия ${b.rps}` },
  { id: 'bubbles', name: 'Ёлочные шары', desc: 'Стреляй шарами и собирай по три', icon: '🎈', cat: 'arcade', grad: ['#ff5ab0', '#7a1458'] },
  { id: 'rope', name: 'Подарок на нитке', desc: 'Режь нитки и доставь подарок', icon: '🎁', cat: 'puzzle', grad: ['#ff8a3d', '#9a3300'] },
  { id: 'jigsaw', name: 'Пазлы', desc: 'Собери новогоднюю картинку', icon: '🧩', cat: 'puzzle', grad: ['#4cc9f0', '#1c4f8a'] },
  { id: 'defense', name: 'Защита ёлки', desc: 'Строй башни и отбивай снеговиков', icon: '🏰', cat: 'arcade', grad: ['#5fd068', '#1f6b2a'] },
  { id: 'chess', name: 'Шахматы 2.0', desc: 'Шахматы с новыми фигурами', icon: '♟️', cat: 'friends', grad: ['#9aa6c8', '#3a4466'] },
  { id: 'soccer', name: 'Футбол 1 на 1', desc: 'Быстрые матчи с другом', icon: '⚽', cat: 'friends', grad: ['#3ad16f', '#136b33'] },
  { id: 'drawduel', name: 'Рисуй и угадывай', desc: 'Один рисует, другой угадывает', icon: '🎨', cat: 'party', grad: ['#ff6ad5', '#6b1fa0'] },
  { id: 'draw30', name: 'Нарисуй за 30 секунд', desc: 'Успей нарисовать слово', icon: '✏️', cat: 'party', grad: ['#ffd166', '#9a6a00'] },
  { id: 'alias', name: 'Alias', desc: 'Объясни слово, не называя его', icon: '💬', cat: 'party', grad: ['#4cc9f0', '#2a3fa0'] },
  { id: 'words', name: 'Цепочка слов', desc: 'Слово на последнюю букву', icon: '🔗', cat: 'party', grad: ['#b388ff', '#4a2a9e'] },
  { id: 'whoami', name: 'Кто я?', desc: 'Угадай, кто написан у тебя на лбу', icon: '🎭', cat: 'party', grad: ['#ff7a59', '#8a2a14'] },
  { id: 'shop', name: 'Магазин', desc: 'Открой лавку и разбогатей', icon: '🏪', cat: 'sim', grad: ['#ffb43a', '#8a4a00'] },
  { id: 'life', name: 'Симулятор жизни', desc: 'Проживи жизнь по-своему', icon: '🌱', cat: 'sim', grad: ['#6fdc8c', '#1f6b45'] },
];

const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
let cat = 'all';
let best = {};

function render() {
  const list = GAMES.filter(g => g.id !== 'battleship' && (cat === 'all' || g.cat === cat || (cat === 'friends' && g.id === 'battleship')));
  if (cat === 'friends') list.unshift(GAMES[0]);
  $('#grid').innerHTML = list.map((g, k) => {
    const b = g.best?.(best);
    return `<button class="game${g.ready ? '' : ' soon'}" data-id="${g.id}" style="background:linear-gradient(150deg,${g.grad[0]},${g.grad[1]});animation-delay:${k * 40}ms">
      ${g.ready ? '' : '<span class="ribbon">скоро</span>'}
      <div class="g-ico">${g.icon}</div><b>${esc(g.name)}</b><small>${esc(g.desc)}</small>
      ${b ? `<div class="best">${esc(b)}</div>` : ''}
    </button>`;
  }).join('');
  $('#filters').innerHTML = CATS.map(([id, name]) => `<button data-cat="${id}" class="${id === cat ? 'on' : ''}">${name}</button>`).join('');
}

function open(id) {
  const g = GAMES.find(x => x.id === id);
  if (!g) return;
  haptic.impact('light');
  if (!g.ready) { sound.play('error'); toast(`«${g.name}» скоро появится — уже делаем 🎄`); return; }
  sound.play('confirm');
  location.href = `games/${id}/`;
}

function countdown() {
  const now = new Date();
  if (now.getMonth() === 0 && now.getDate() <= 7) { $('#cd').textContent = '🎉 С Новым годом!'; return; }
  let s = Math.max(0, Math.floor((new Date(now.getFullYear() + 1, 0, 1) - now) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const p = n => String(n).padStart(2, '0');
  $('#cd').textContent = `🎄 До Нового года ${d ? `${d} дн. ` : ''}${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

async function boot() {
  initPage({ back: null, music: 'music_menu' });
  snow($('#snow'));
  bindSoundButtons();
  const user = tg?.initDataUnsafe?.user;
  if (user?.first_name) {
    $('#hello').textContent = `Привет, ${user.first_name}!`;
    $('#ava').textContent = [...user.first_name][0];
  }
  countdown();
  setInterval(countdown, 1000);
  render();
  $('#grid').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) open(b.dataset.id); });
  $('#hero').addEventListener('click', () => open('battleship'));
  $('#filters').addEventListener('click', e => {
    const b = e.target.closest('[data-cat]');
    if (!b || b.dataset.cat === cat) return;
    cat = b.dataset.cat;
    sound.play('toggle');
    haptic.tap();
    render();
  });
  best = await bests();
  render();
}

boot();
