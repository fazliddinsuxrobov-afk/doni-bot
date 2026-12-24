// Главный модуль: экраны, бой с ботом, онлайн, друзья, звук, Telegram.
import { World } from './world.js';
import { audio } from './audio.js';
import { I18N, t, setLang, getLang } from './i18n.js';
import { Net } from './net.js';
import * as L from './logic.js';
import { art, icon, hydrateIcons } from '../../../core/art.js';

hydrateIcons();

const tg = window.Telegram?.WebApp;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tgv = v => { try { return !!tg?.isVersionAtLeast?.(v); } catch (e) { return false; } };
const fmtTime = sec => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
const LETTERS = { ru: 'АБВГДЕЖЗИК'.split(''), uz: 'ABCDEFGHIJ'.split('') };
const EMOTES = ['😂', '🔥', '😱', '👏', '😎', '🎄', '💪', '😭', '🤝', '🎯'];
const NICK_RE = /^[A-Za-zА-Яа-яЁё0-9_]{3,16}$/;

const haptic = {
  tap() { try { tgv('6.1') && tg.HapticFeedback.selectionChanged(); } catch (e) { /* нет вибро */ } },
  impact(s = 'light') { try { tgv('6.1') && tg.HapticFeedback.impactOccurred(s); } catch (e) { /* нет вибро */ } },
  note(k) { try { tgv('6.1') && tg.HapticFeedback.notificationOccurred(k); } catch (e) { /* нет вибро */ } },
};

// ---------- хранилище (облако Telegram + localStorage) ----------
const store = {
  cloud: tgv('6.9') ? tg.CloudStorage : null,
  get(key) {
    const local = () => { try { return localStorage.getItem(key); } catch (e) { return null; } };
    if (!this.cloud) return Promise.resolve(local());
    return Promise.race([
      new Promise(res => this.cloud.getItem(key, (err, v) => res(err ? local() : (v || local())))),
      sleep(1500).then(local),
    ]);
  },
  set(key, val) {
    try { localStorage.setItem(key, val); } catch (e) { /* приватный режим */ }
    try { this.cloud?.setItem(key, val, () => {}); } catch (e) { /* облако недоступно */ }
  },
};

const blankStats = () => ({ g: 0, w: 0, streak: 0, best: 0 });
const S = {
  screen: null, sheet: null, modal: null, viewing: false,
  prefs: { lang: null, sfx: true, diff: 'mid' },
  stats: { easy: blankStats(), mid: blankStats(), hard: blankStats() },
  mode: null, gid: 0, diff: 'mid',
  my: null, foe: null, turn: 'me', busy: false, over: false, ready: false,
  shots: 0, hits: 0, t0: 0, tEnd: 0, aiOff: 0, drag: null, aim: null,
  // онлайн
  serverOk: false, net: null, connected: false, me: null, suggest: null,
  online: null, stateQ: [], pumping: false, lastN: 0, sent: false, flight: null, leftRoom: null, resultFor: null,
  friends: { friends: [], incoming: [], outgoing: [] }, searchQ: '', searchItems: null, top: null,
  tab: 'friends', challenge: null, pendingJoin: null, afterNick: null, waitKind: null,
};
let world;

// ---------- тексты ----------
function applyLang() {
  document.documentElement.lang = getLang();
  $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
  $('#rulesList').innerHTML = t('rules_list').map(s => `<li>${esc(s)}</li>`).join('');
  $('#btnLang').textContent = getLang() === 'ru' ? 'UZ' : 'RU';
  document.title = `${t('title1')} ${t('title2')} — ${t('edition')}`;
  world?.setLetters(LETTERS[getLang()]);
  tickCountdown();
  renderProfile();
  if (S.screen === 'setup') renderSetup();
  if (S.screen === 'battle') renderBattle();
  if (S.screen === 'online') renderOnline();
  if (S.sheet === 'botSheet') renderBotStats();
}

function tickCountdown() {
  const now = new Date();
  const ny = new Date(now.getFullYear() + 1, 0, 1);
  const el = $('#cdText');
  if (now.getMonth() === 0 && now.getDate() <= 7) { el.textContent = t('ny_now'); return; }
  let s = Math.max(0, Math.floor((ny - now) / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const hh = String(Math.floor(s / 3600)).padStart(2, '0'), mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  el.textContent = `${t('ny_until')}: ${d ? `${d} ${t('d')} ` : ''}${hh}:${mm}:${ss}`;
}

function savePrefs() { store.set('sb3', JSON.stringify({ prefs: S.prefs, stats: S.stats })); }

// ---------- уведомления ----------
function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3300);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}

function popText(kind, text) {
  const el = $('#pop');
  el.className = '';
  void el.offsetWidth;
  el.textContent = text;
  el.className = `show ${kind}`;
}

function confirmBox(text) {
  return new Promise(res => {
    if (tgv('6.2')) { try { tg.showConfirm(text, ok => res(!!ok)); return; } catch (e) { /* ниже — обычный */ } }
    res(window.confirm(text));
  });
}

function avaColor(nick) {
  let h = 0;
  for (const ch of String(nick || '?')) h = (h * 31 + ch.codePointAt(0)) % 360;
  return `hsl(${h} 42% 36%)`;
}
function ava(el, nick) { el.textContent = [...String(nick || '?')][0]; el.style.background = avaColor(nick); }
function avaHtml(nick) { return `<div class="ava" style="background:${avaColor(nick)}">${esc([...String(nick || '?')][0])}</div>`; }

// ---------- экраны ----------
function showScreen(name) {
  S.screen = name;
  for (const id of ['menu', 'setup', 'battle', 'online']) $('#' + id).classList.toggle('on', id === name);
  $('#emoteBar').hidden = true;
  world.menuFireworks = name === 'menu';
  updateBack();
  requestAnimationFrame(updateInsets);
  setTimeout(updateInsets, 120);
  try {
    if (tgv('6.2')) (S.mode === 'online' && (name === 'setup' || name === 'battle')) ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation();
  } catch (e) { /* старый Telegram */ }
}

function updateInsets() {
  if (!world) return;
  const h = window.innerHeight;
  const scr = S.screen && $('#' + S.screen);
  if (!scr) return;
  if (S.screen === 'menu') {
    world.setInsets($('#logo').getBoundingClientRect().bottom, h - $('#menuBottom').getBoundingClientRect().top);
  } else if (S.screen === 'setup' || S.screen === 'battle') {
    const top = scr.querySelector('.hud-top').getBoundingClientRect().bottom + 6;
    const bottom = S.viewing ? h - $('#viewBar').getBoundingClientRect().top + 6 : h - scr.querySelector('.hud-bottom').getBoundingClientRect().top + 6;
    world.setInsets(top, bottom);
  }
}

function openSheet(id) {
  if (S.sheet && S.sheet !== id) $('#' + S.sheet).classList.remove('open');
  if (S.sheet !== id) audio.play('open');
  S.sheet = id;
  $('#' + id).classList.add('open');
  updateBack();
}
function closeSheet(silent = false) {
  if (!S.sheet) return;
  $('#' + S.sheet).classList.remove('open');
  S.sheet = null;
  if (!silent) audio.play('back');
  updateBack();
}
function openModal(id) { S.modal = id; $('#' + id).classList.add('open'); updateBack(); }
function closeModal(id = S.modal) {
  if (!id) return;
  $('#' + id).classList.remove('open');
  if (S.modal === id) S.modal = null;
  updateBack();
}

function updateBack() {
  if (!tgv('6.1')) return;
  try { tg.BackButton.show(); } catch (e) { /* старый Telegram */ }
}

// В общий каталог игр
function toHub() {
  audio.play('back');
  location.href = new URL('../../', location.href).pathname;
}

function goBack() {
  if (S.modal === 'rules') { audio.play('back'); return closeModal(); }
  if (S.sheet) return S.sheet === 'waitSheet' ? cancelWait() : closeSheet();
  if (S.viewing) return stopViewing();
  if (S.modal === 'result') return leaveToMenu();
  if (S.screen === 'online') return toMenu();
  if (S.screen === 'setup' || S.screen === 'battle') return askLeave();
  if (S.screen === 'menu') return toHub();
}

// ---------- меню ----------
function toMenu() {
  S.gid++;
  S.mode = null;
  S.busy = false;
  dropFlight();
  S.online = null;
  S.stateQ = [];
  S.viewing = false;
  document.body.classList.remove('viewing');
  $('#viewBar').hidden = true;
  closeModal('result');
  closeSheet(true);
  world.resetBoards();
  world.showFleet('player', false);
  world.showFleet('enemy', false);
  world.setView('menu');
  showScreen('menu');
  renderProfile();
}

function renderProfile() {
  const me = S.me;
  const chip = $('#profileChip');
  chip.hidden = !(me && me.nick);
  if (me && me.nick) {
    ava($('#pAva'), me.nick);
    $('#pNick').textContent = me.nick;
    $('#pStats').textContent = `${t('wins_short')}: ${me.wins}`;
  }
  const inc = S.friends.incoming.length;
  $('#onlineBadge').hidden = !inc;
  $('#onlineBadge').textContent = inc;
  $('#reqBadge').hidden = !inc;
  $('#reqBadge').textContent = inc;
}

function renderBotStats() {
  $$('.diff').forEach(b => b.classList.toggle('sel', b.dataset.diff === S.prefs.diff));
  const st = S.stats[S.prefs.diff];
  $('#botStats').innerHTML = [['st_games', st.g], ['st_wins', st.w], ['st_streak', st.streak], ['st_best', st.best || '—']]
    .map(([k, v]) => `<div class="stat"><b>${v}</b><small>${t(k)}</small></div>`).join('');
}

// ---------- расстановка ----------
function enterSetup(board) {
  S.gid++;
  S.my = board || L.randomBoard();
  S.over = false;
  S.busy = false;
  S.ready = false;
  S.drag = null;
  world.resetBoards();
  world.setFleet('player', S.my.ships);
  world.showFleet('player', true);
  world.showFleet('enemy', false);
  closeModal('result');
  showScreen('setup');
  world.setView('setup');
  renderSetup();
}

function renderSetup() {
  const online = S.mode === 'online';
  $('#fightText').textContent = online ? (S.ready ? t('waiting_short') : t('ready')) : t('fight');
  $('#btnFight').disabled = S.ready;
  $('#btnShuffle').disabled = S.ready;
  const line = $('#setupOpp');
  const st = S.online;
  if (!online || !st?.opp) { line.hidden = true; return; }
  line.hidden = false;
  const name = st.opp.nick;
  line.textContent = S.ready ? t('wait_opp_place', { name }) : st.opp.ready ? t('opp_ready', { name }) : name;
  requestAnimationFrame(updateInsets);
}

function shuffle() {
  if (S.ready) return;
  S.my = L.randomBoard();
  S.my.ships.forEach((s, k) => world.placeShip('player', k, s));
  audio.play('drop');
  audio.play('drop', { delay: 0.08, rate: 1.1 });
  haptic.impact('light');
}

function onFight() {
  audio.play('confirm');
  haptic.impact('medium');
  if (S.mode === 'online') {
    if (S.ready) return;
    S.ready = true;
    S.net.send({ t: 'ready', ships: L.layoutOf(S.my) });
    renderSetup();
    return;
  }
  startSoloBattle();
}

// ---------- перетаскивание кораблей и выстрелы ----------
function bindCanvas() {
  const cv = $('#gl');
  cv.addEventListener('pointerdown', e => {
    audio.unlock();
    if (S.sheet || S.modal) return;
    const p = world.pick(e.clientX, e.clientY);
    if (S.screen === 'setup' && !S.ready && p?.side === 'player' && p.inside) {
      const sid = S.my.owner[p.i];
      if (sid < 0) return;
      const s = S.my.ships[sid];
      S.drag = { sid, s, x0: e.clientX, y0: e.clientY, moved: false, offX: p.fx - s.x, offY: p.fy - s.y, nx: s.x, ny: s.y, ok: true };
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* не важно */ }
      return;
    }
    if (S.screen === 'battle' && canShoot() && p?.side === 'enemy' && p.inside && !foeShot(p.i)) {
      S.aim = p.i;
      world.setHighlight('enemy', [p.i], 1);
      haptic.tap();
    }
  });
  cv.addEventListener('pointermove', e => {
    if (S.drag) {
      const d = S.drag;
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) {
        d.moved = true;
        audio.play('select', { vol: 0.7 });
        haptic.tap();
      }
      if (!d.moved) return;
      const p = world.pick(e.clientX, e.clientY);
      if (!p || p.side !== 'player') return;
      const s = d.s, w = s.v ? 1 : s.len, h = s.v ? s.len : 1;
      const fx = Math.min(Math.max(p.fx - d.offX, -0.4), L.N - w + 0.4);
      const fy = Math.min(Math.max(p.fy - d.offY, -0.4), L.N - h + 0.4);
      const nx = Math.min(Math.max(Math.round(fx), 0), L.N - w), ny = Math.min(Math.max(Math.round(fy), 0), L.N - h);
      if (nx !== d.nx || ny !== d.ny) haptic.tap();
      d.nx = nx; d.ny = ny;
      d.ok = L.canPlace(S.my, nx, ny, s.len, s.v, s.id);
      world.dragShip('player', d.sid, fx, fy, s.v);
      world.setHighlight('player', L.cellsOf(nx, ny, s.len, s.v), d.ok ? 2 : 3);
      return;
    }
    if (S.aim != null && S.screen === 'battle') {
      const p = world.pick(e.clientX, e.clientY);
      const i = p?.side === 'enemy' && p.inside && !foeShot(p.i) ? p.i : null;
      if (i !== S.aim) {
        S.aim = i;
        world.setHighlight('enemy', i == null ? [] : [i], 1);
        if (i != null) haptic.tap();
      }
    }
  });
  const end = () => {
    if (S.drag) {
      const d = S.drag, s = d.s;
      S.drag = null;
      world.clearHighlights();
      if (!d.moved) {
        if (L.rotateShip(S.my, s)) { world.placeShip('player', d.sid, s); audio.play('rotate'); haptic.impact('light'); }
        else { audio.play('error'); haptic.note('error'); world.fx.shake(0.05); }
        return;
      }
      if (d.ok) {
        L.liftShip(S.my, s);
        s.x = d.nx; s.y = d.ny;
        L.putShip(S.my, s);
        audio.play('drop');
        haptic.impact('medium');
      } else {
        audio.play('error');
        haptic.note('error');
      }
      world.placeShip('player', d.sid, s);
      return;
    }
    if (S.aim != null) {
      const i = S.aim;
      S.aim = null;
      if (S.screen === 'battle' && canShoot() && !foeShot(i)) shootAt(i);
      else world.setHighlight('enemy', [], 0);
    }
  };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', () => {
    if (S.drag) { world.placeShip('player', S.drag.sid, S.drag.s); S.drag = null; world.clearHighlights(); }
    if (S.aim != null) { S.aim = null; world.setHighlight('enemy', [], 0); }
  });
}

function foeShot(i) {
  if (S.mode === 'online') return !!S.online?.opp?.shots?.[i];
  return !!S.foe?.shot[i];
}

function canShoot() {
  if (S.busy || S.viewing || world.view !== 'enemy') return false;
  if (S.mode === 'online') {
    const st = S.online;
    return st && st.phase === 'battle' && st.turn === st.you && !S.sent && S.connected;
  }
  return S.mode === 'solo' && S.turn === 'me' && !S.over;
}

function shootAt(i) {
  world.setHighlight('enemy', [], 0);
  if (S.mode === 'online') {
    S.sent = true;
    S.net.send({ t: 'shot', i });
    // Снаряд вылетает сразу, а ответ сервера приходит, пока он летит: задержки сети не видно
    audio.play('fire', { vol: 0.8 });
    S.flight = { i, epoch: S.net.epoch, shell: world.launch('enemy', i, 0.6, true) };
    watchFlight(S.flight, 4000);
    return;
  }
  soloShoot(i);
}

// Ответа долго нет — связь зависла: переподключаемся, пока выстрел не разрешится
function watchFlight(f, ms) {
  f.timer = setTimeout(() => { S.net.kick(); watchFlight(f, Math.min(ms * 1.5, 12000)); }, ms);
}

// Снаряд, на который ещё нет ответа: забрать для попадания или убрать совсем
function takeFlight() {
  const f = S.flight;
  if (!f) return null;
  clearTimeout(f.timer);
  S.flight = null;
  return f.shell;
}
function dropFlight() {
  const shell = takeFlight();
  if (shell) shell.dead = true;
  S.sent = false;
}

// Анимация выстрела со звуком, вибрацией и надписью
function animateShot(side, i, res, cells, onImpact, opts = {}) {
  if (!opts.shell) audio.play('fire', { vol: 0.8 });
  const mine = side === 'enemy';
  return world.shoot(side, i, res, {
    ...opts,
    cells,
    onImpact: () => {
      if (res === 'miss') { audio.play('splash'); popText('miss', t('p_miss')); }
      else if (res === 'hit') { audio.play('hit'); popText('hit', mine ? t('p_hit') : t('p_ouch')); haptic.impact(mine ? 'medium' : 'heavy'); }
      else { audio.play('sunk'); popText('sunk', t('p_sunk')); haptic.impact('heavy'); if (mine) haptic.note('success'); }
      onImpact?.();
    },
  });
}

// ---------- бой с ботом ----------
function startSolo(diff) {
  S.mode = 'solo';
  S.diff = diff;
  S.prefs.diff = diff;
  savePrefs();
  closeSheet(true);
  enterSetup();
}

function startSoloBattle() {
  S.foe = L.randomBoard();
  S.turn = 'me';
  S.over = false;
  S.busy = false;
  S.shots = S.hits = 0;
  S.t0 = Date.now();
  S.tEnd = 0;
  S.aiOff = (Math.random() * 4) | 0;
  world.setFleet('enemy', []);
  world.showFleet('enemy', true);
  showScreen('battle');
  world.setView('enemy');
  renderBattle(true);
}

async function soloShoot(i) {
  const gid = S.gid;
  S.busy = true;
  const r = L.fire(S.foe, i);
  if (!r) { S.busy = false; return; }
  S.shots++;
  if (r.res !== 'miss') S.hits++;
  await animateShot('enemy', i, r.res, r.ship?.cells || [], () => {
    world.syncShots('enemy', S.foe.shot);
    if (r.res === 'sunk') world.revealShip('enemy', { x: r.ship.x, y: r.ship.y, len: r.ship.len, v: r.ship.v, sunk: true });
    world.setLast('enemy', i);
    renderBattle();
  });
  if (gid !== S.gid) return;
  if (L.allSunk(S.foe)) return finishSolo(true);
  if (r.res === 'miss') {
    S.turn = 'foe';
    renderBattle(true);
    await sleep(450);
    if (gid !== S.gid) return;
    world.setView('player');
    await sleep(800);
    if (gid !== S.gid) return;
    aiTurn(gid);
  } else {
    S.busy = false;
  }
}

async function aiTurn(gid) {
  while (gid === S.gid && !S.over && S.turn === 'foe') {
    await sleep(S.diff === 'hard' ? 350 + Math.random() * 300 : 500 + Math.random() * 500);
    if (gid !== S.gid) return;
    const i = L.aiPick(S.my, S.diff, S.aiOff);
    const r = L.fire(S.my, i);
    await animateShot('player', i, r.res, r.ship?.cells || [], () => {
      world.syncShots('player', S.my.shot);
      if (r.res === 'sunk') world.sinkShip('player', r.ship.id);
      world.setLast('player', i);
      renderBattle();
    });
    if (gid !== S.gid) return;
    if (L.allSunk(S.my)) return finishSolo(false);
    if (r.res === 'miss') {
      await sleep(350);
      if (gid !== S.gid) return;
      S.turn = 'me';
      world.setView('enemy');
      renderBattle(true);
      await sleep(500);
      S.busy = false;
      return;
    }
  }
}

async function finishSolo(win) {
  const gid = S.gid;
  S.over = true;
  S.busy = true;
  S.tEnd = Date.now();
  const st = S.stats[S.diff];
  st.g++;
  let record = false;
  if (win) {
    st.w++;
    st.streak++;
    if (!st.best || S.shots < st.best) { st.best = S.shots; record = true; }
  } else st.streak = 0;
  savePrefs();
  renderBattle();
  if (!win) {
    S.foe.ships.filter(s => !s.sunk).forEach(s => world.revealShip('enemy', { x: s.x, y: s.y, len: s.len, v: s.v, sunk: false }));
    await sleep(900);
    if (gid !== S.gid) return;
    world.setView('enemy');
  }
  await sleep(win ? 700 : 900);
  if (gid !== S.gid) return;
  showResult({
    win, record,
    title: win ? t('win_t') : t('lose_t'),
    sub: win ? t('win_s') : t('lose_s', { name: t(S.diff) }),
    shots: S.shots, hits: S.hits, time: (S.tEnd - S.t0) / 1000,
  });
}

// ---------- интерфейс боя ----------
function pipsHtml(ships) {
  return [...ships].sort((a, b) => b.len - a.len)
    .map(s => `<span class="pip${s.sunk ? ' dead' : ''}">${'<i></i>'.repeat(s.len)}</span>`).join('');
}

function foeFleet() {
  if (S.mode === 'online') {
    const sunk = (S.online?.opp?.ships || []).filter(s => s.sunk).map(s => s.len);
    return L.FLEET.map(len => {
      const k = sunk.indexOf(len);
      if (k >= 0) { sunk.splice(k, 1); return { len, sunk: true }; }
      return { len, sunk: false };
    });
  }
  return S.foe ? S.foe.ships : L.FLEET.map(len => ({ len, sunk: false }));
}

function renderBattle(pulse = false) {
  if (S.screen !== 'battle') return;
  const online = S.mode === 'online';
  const st = S.online;
  const myShips = online ? (st?.me.ships || []) : (S.my?.ships || []);
  $('#pipsMe').innerHTML = pipsHtml(myShips);
  $('#pipsFoe').innerHTML = pipsHtml(foeFleet());
  const foeName = online ? (st?.opp?.nick || '—') : t(S.diff);
  $('#foeName').textContent = foeName;
  const myTurn = online ? st?.turn === st?.you : S.turn === 'me';
  const over = online ? st?.phase === 'over' : S.over;
  const banner = $('#turnBanner');
  banner.hidden = over;
  banner.textContent = myTurn ? t('your_turn') : t('foe_turn', { name: online ? (st?.opp?.nick || '') : t(S.diff) });
  banner.classList.toggle('foe', !myTurn);
  if (pulse) { banner.classList.remove('pulse'); void banner.offsetWidth; banner.classList.add('pulse'); }
  const warn = $('#warnLine');
  let w = '';
  if (online && !S.connected) w = t('net_lost');
  else if (online && st?.opp && !st.opp.online && !st.opp.left && st.phase !== 'over') w = t('opp_offline', { name: st.opp.nick });
  warn.hidden = !w;
  warn.textContent = w;
  $('#btnEmote').hidden = !online;
  renderStats();
  renderPeek();
  requestAnimationFrame(updateInsets);
}

function battleStats() {
  if (S.mode === 'online' && S.online) {
    const s = S.online.me.stats;
    return { shots: s.shots, hits: s.hits };
  }
  return { shots: S.shots, hits: S.hits };
}

function renderStats() {
  const { shots, hits } = battleStats();
  $('#stShots').textContent = shots;
  $('#stAcc').textContent = shots ? `${Math.round((hits / shots) * 100)}%` : '0%';
  const end = S.mode === 'online' ? (S.online?.phase === 'over' ? S.tEnd || Date.now() : Date.now()) : (S.tEnd || Date.now());
  $('#stTime').textContent = S.t0 ? fmtTime((end - S.t0) / 1000) : '0:00';
}

function renderPeek() { $('#peekText').textContent = world.view === 'enemy' ? t('peek_mine') : t('peek_enemy'); }

function togglePeek() {
  audio.play('toggle');
  haptic.tap();
  world.setView(world.view === 'enemy' ? 'player' : 'enemy');
  world.setHighlight('enemy', [], 0);
  renderPeek();
}

async function askLeave() {
  const online = S.mode === 'online';
  const inGame = online ? ['place', 'battle'].includes(S.online?.phase) : S.screen === 'battle' && !S.over;
  if (inGame && !(await confirmBox(online ? t('leave_q') : t('leave_solo')))) return;
  audio.play('back');
  leaveToMenu();
}

function leaveToMenu() {
  if (S.mode === 'online') { S.leftRoom = S.online?.code; S.net?.send({ t: 'leave' }); Net.clearResume(); }
  toMenu();
}

// ---------- результат ----------
function showResult(r) {
  const card = $('#resultCard');
  card.classList.toggle('lose', !r.win);
  $('#rEmoji').src = art(r.win ? 'ship' : 'ship-sunk');
  $('#rTitle').textContent = r.title;
  $('#rSub').textContent = r.sub;
  $('#rRecord').hidden = !r.record;
  $('#rShots').textContent = r.shots;
  $('#rAcc').textContent = r.shots ? `${Math.round((r.hits / r.shots) * 100)}%` : '0%';
  $('#rTime').textContent = fmtTime(r.time || 0);
  $('#rNote').hidden = true;
  $('#btnAddFriend').hidden = true;
  $('#btnView').hidden = !!r.noView;
  $('#btnAgain').disabled = false;
  $('#btnAgain').textContent = S.mode === 'online' ? t('rematch') : t('again');
  S.viewing = false;
  document.body.classList.remove('viewing');
  $('#viewBar').hidden = true;
  openModal('result');
  if (r.win) {
    audio.play('win');
    haptic.note('success');
    world.celebrate(9);
  } else {
    audio.play('lose');
    haptic.note('error');
  }
}

function startViewing() {
  audio.play('click');
  closeModal('result');
  S.viewing = true;
  document.body.classList.add('viewing');
  $('#viewBar').hidden = false;
  world.setView('both');
  updateBack();
  requestAnimationFrame(updateInsets);
}
function stopViewing() {
  audio.play('back');
  S.viewing = false;
  document.body.classList.remove('viewing');
  $('#viewBar').hidden = true;
  world.setView('enemy');
  openModal('result');
}

function onAgain() {
  audio.play('confirm');
  if (S.mode === 'online') {
    const st = S.online;
    if (!st || st.opp?.left || !st.opp) { leaveToMenu(); openOnline(); return; }
    S.net.send({ t: 'rematch' });
    $('#btnAgain').disabled = true;
    $('#btnAgain').textContent = t('rematch_wait');
    return;
  }
  enterSetup();
}

// ---------- онлайн: соединение ----------
function setupNet() {
  const host = location.hostname;
  S.serverOk = /^https?:$/.test(location.protocol) && !host.endsWith('github.io');
  const init = tg?.initData || '';
  if (!S.serverOk || !init) return;
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
  const net = S.net = new Net(url, init);
  net.on('_open', () => { S.connected = true; renderBattle(); });
  net.on('_close', () => { S.connected = false; renderBattle(); });
  net.on('hello', m => {
    S.me = m.me;
    S.suggest = m.suggest;
    renderProfile();
    if (!m.me) return;
    if (!m.resumed && S.mode === 'online' && S.online && S.online.phase !== 'over') {
      toast(t('t_expired'));
      Net.clearResume();
      toMenu();
    } else if (!m.resumed) Net.clearResume();
    if (S.pendingJoin) {
      if (!m.me.nick) { S.afterNick = () => joinRoom(S.pendingJoin); openNickSheet(); }
      else joinRoom(S.pendingJoin);
    }
  });
  net.on('profile', m => {
    const hadNick = S.me?.nick;
    S.me = m.me;
    renderProfile();
    if (S.screen === 'online') renderOnline();
    if (S.sheet === 'nickSheet') {
      closeSheet(true);
      audio.play('confirm');
      if (!hadNick) haptic.note('success');
      const next = S.afterNick;
      S.afterNick = null;
      next?.();
    }
  });
  net.on('nick_err', m => {
    $('#nickErr').textContent = m.code === 'taken' ? t('nick_taken') : t('nick_invalid');
    audio.play('error');
    haptic.note('error');
  });
  net.on('friends', m => {
    S.friends = m;
    renderProfile();
    if (S.screen === 'online') renderOnline();
  });
  net.on('search', m => {
    if (m.q.toLowerCase() !== S.searchQ.replace(/^@/, '').toLowerCase()) return;
    S.searchItems = m.items;
    if (S.screen === 'online' && S.tab === 'search') renderSearch();
  });
  net.on('top', m => { S.top = m; if (S.screen === 'online' && S.tab === 'top') renderTop(); });
  net.on('toast', m => {
    const map = {
      friend_request: 't_friend_request', friend_accepted: 't_friend_accepted', add_sent: 't_add_sent',
      add_accepted: 't_add_accepted', add_already: 't_add_already', add_friends: 't_add_friends',
    };
    if (!map[m.kind]) return;
    toast(t(map[m.kind], { name: m.nick }));
    if (m.kind === 'friend_request' || m.kind === 'friend_accepted') { audio.play('notify'); haptic.note('success'); }
    if (S.searchQ && S.screen === 'online') net.send({ t: 'search', q: S.searchQ });
  });
  net.on('challenge', m => showChallenge(m));
  net.on('challenge_gone', m => { if (S.challenge?.code === m.code) hideChallenge(); });
  net.on('closed', m => {
    Net.clearResume();
    const text = { declined: t('t_declined', { name: m.nick }), expired: t('t_expired'), elsewhere: t('t_elsewhere') }[m.reason];
    if (text) toast(text);
    if (m.reason === 'declined') audio.play('error');
    if (S.sheet === 'waitSheet') closeSheet(true);
    if (S.mode === 'online') { const wasGame = S.screen !== 'online'; S.mode = null; S.online = null; if (wasGame) toMenu(); }
  });
  net.on('queue', m => {
    if (m.on) openWait('quick');
    else if (S.sheet === 'waitSheet' && S.waitKind === 'quick') closeSheet(true);
  });
  net.on('state', m => {
    if (m.code === S.leftRoom) return; // сообщение было в пути, когда мы вышли, — не возвращаем в бой
    m.epoch = net.epoch;
    S.stateQ.push(m);
    pump();
  });
  net.on('emote', m => showEmote(m.e, m.by === S.online?.you ? 'me' : 'foe'));
  net.on('error', m => {
    const map = { notfound: 'err_notfound', full: 'err_full', private: 'err_private', notfriend: 'err_notfriend', busy: 'err_conn', badfleet: 'err_conn' };
    if (m.code === 'nonick') { openNickSheet(); return; }
    if (map[m.code]) toast(t(map[m.code]));
    audio.play('error');
    if (m.code === 'badfleet') { S.ready = false; renderSetup(); }
  });
  net.connect();
}

function onlineGate() {
  if (!tg?.initData) { toast(t('err_offline')); audio.play('error'); return false; }
  if (!S.serverOk) { toast(t('err_conn')); audio.play('error'); return false; }
  if (!S.me) { toast(S.connected ? t('err_offline') : t('err_conn')); audio.play('error'); S.net?.connect(); return false; }
  return true;
}

function openOnline() {
  if (!onlineGate()) return;
  audio.play('open');
  if (!S.me.nick) { S.afterNick = openOnline; openNickSheet(); return; }
  closeSheet(true);
  showScreen('online');
  world.setView('menu');
  setTab(S.tab);
  S.net.send({ t: 'friends' });
  renderOnline();
}

function openNickSheet() {
  const inp = $('#nickInput');
  const sug = (S.suggest || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16);
  inp.value = S.me?.nick || (sug.length >= 3 ? sug : '');
  $('#nickErr').textContent = '';
  openSheet('nickSheet');
  setTimeout(() => inp.focus(), 350);
}

function saveNick() {
  const nick = $('#nickInput').value.trim();
  if (!NICK_RE.test(nick)) { $('#nickErr').textContent = t('nick_invalid'); audio.play('error'); haptic.note('error'); return; }
  if (nick === S.me?.nick) { closeSheet(); return; }
  S.net.send({ t: 'set_nick', nick });
}

// ---------- онлайн: друзья, поиск, рейтинг ----------
function setTab(tab) {
  S.tab = tab;
  $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  $('#tabFriends').hidden = tab !== 'friends';
  $('#tabSearch').hidden = tab !== 'search';
  $('#tabTop').hidden = tab !== 'top';
  if (tab === 'top') S.net?.send({ t: 'top' });
  if (tab === 'search') { renderSearch(); }
  renderOnline();
}

function statusHtml(st) {
  return `<small><span class="dot ${st}"></span>${t({ online: 'st_online', game: 'st_game', offline: 'st_offline' }[st] || 'st_offline')}</small>`;
}

function renderOnline() {
  const me = S.me;
  if (!me) return;
  ava($('#oAva'), me.nick);
  $('#oNick').textContent = me.nick || '';
  $('#oSub').textContent = `${t('wins_short')}: ${me.wins} · ${t('losses_short')}: ${me.losses}`;
  renderProfile();
  if (S.tab === 'friends') renderFriends();
  if (S.tab === 'search') renderSearch();
  if (S.tab === 'top') renderTop();
}

function renderFriends() {
  const { friends, incoming, outgoing } = S.friends;
  let h = '';
  if (incoming.length) {
    h += `<div class="sec">${t('requests')}</div>`;
    h += incoming.map(u => `<div class="row">${avaHtml(u.nick)}<div class="info"><b>${esc(u.nick)}</b><small>${t('wins_short')}: ${u.wins}</small></div>
      <button class="mini green" data-act="accept" data-id="${u.id}">${t('accept')}</button>
      <button class="x" data-act="decline" data-id="${u.id}">${icon('close')}</button></div>`).join('');
  }
  if (friends.length) {
    h += `<div class="sec">${t('tab_friends')} · ${friends.length}</div>`;
    h += friends.map(u => `<div class="row">${avaHtml(u.nick)}<div class="info"><b>${esc(u.nick)}</b>${statusHtml(u.status)}</div>
      <button class="mini red" data-act="challenge" data-id="${u.id}" ${u.status === 'online' ? '' : 'disabled'}>${t('challenge')}</button>
      <button class="x" data-act="remove" data-id="${u.id}" data-nick="${esc(u.nick)}">${icon('close')}</button></div>`).join('');
  }
  if (outgoing.length) {
    h += `<div class="sec">${t('outgoing')}</div>`;
    h += outgoing.map(u => `<div class="row">${avaHtml(u.nick)}<div class="info"><b>${esc(u.nick)}</b><small>${t('sent')}</small></div>
      <button class="x" data-act="decline" data-id="${u.id}">${icon('close')}</button></div>`).join('');
  }
  if (!friends.length && !incoming.length) h += `<div class="empty">${t('no_friends')}</div>`;
  $('#tabFriends').innerHTML = h;
}

function renderSearch() {
  const list = $('#searchList');
  if (!S.searchQ) { list.innerHTML = `<div class="empty">${t('search_hint')}</div>`; return; }
  if (!S.searchItems) { list.innerHTML = ''; return; }
  if (!S.searchItems.length) { list.innerHTML = `<div class="empty">${t('not_found')}</div>`; return; }
  list.innerHTML = S.searchItems.map(u => {
    let act;
    if (u.rel === 'friend') act = u.status === 'online' ? `<button class="mini red" data-act="challenge" data-id="${u.id}">${t('challenge')}</button>` : `<button class="mini ghost" disabled>${t('in_friends')}</button>`;
    else if (u.rel === 'out') act = `<button class="mini ghost" disabled>${t('sent')}</button>`;
    else if (u.rel === 'in') act = `<button class="mini green" data-act="accept" data-id="${u.id}">${t('accept')}</button>`;
    else act = `<button class="mini green" data-act="add" data-id="${u.id}">＋ ${t('add')}</button>`;
    return `<div class="row">${avaHtml(u.nick)}<div class="info"><b>${esc(u.nick)}</b>${statusHtml(u.status)}</div>${act}</div>`;
  }).join('');
}

function renderTop() {
  const box = $('#tabTop');
  if (!S.top) { box.innerHTML = ''; return; }
  if (!S.top.items.length) { box.innerHTML = `<div class="empty">${t('top_empty')}</div>`; return; }
  const medal = k => k + 1;
  box.innerHTML = S.top.items.map((u, k) => `<div class="row${u.id === S.me?.id ? ' mine' : ''}"><div class="rank">${medal(k)}</div>${avaHtml(u.nick)}
    <div class="info"><b>${esc(u.nick)}</b><small>${t('wins_short')}: ${u.wins} · ${t('losses_short')}: ${u.losses}</small></div><div class="wins">${u.wins}</div></div>`).join('')
    + (S.top.rank ? `<div class="empty">${t('your_rank', { n: S.top.rank })}</div>` : '');
}

async function onListAction(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const id = Number(b.dataset.id);
  const act = b.dataset.act;
  audio.play('click');
  haptic.tap();
  if (act === 'add') { S.net.send({ t: 'friend_add', id }); b.disabled = true; }
  if (act === 'accept') S.net.send({ t: 'friend_accept', id });
  if (act === 'decline') S.net.send({ t: 'friend_decline', id });
  if (act === 'remove' && (await confirmBox(t('remove_q', { name: b.dataset.nick })))) S.net.send({ t: 'friend_remove', id });
  if (act === 'challenge') { S.net.send({ t: 'challenge', id }); }
}

// ---------- онлайн: комнаты ----------
function openWait(kind, st) {
  S.waitKind = kind;
  $('#waitTitle').textContent = kind === 'quick' ? t('wait_quick') : kind === 'friend' ? t('wait_friend', { name: st?.invited || '' }) : t('wait_code');
  $('#waitCodeBox').hidden = kind !== 'code';
  if (kind === 'code' && st) $('#waitCode').textContent = st.code;
  openSheet('waitSheet');
}

function cancelWait() {
  audio.play('back');
  if (S.waitKind === 'quick') S.net.send({ t: 'quick_cancel' });
  else { S.net.send({ t: 'leave' }); Net.clearResume(); S.online = null; S.mode = null; }
  closeSheet(true);
}

function joinRoom(code) {
  S.pendingJoin = null;
  code = String(code || '').trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(code)) { $('#codeErr').textContent = t('err_code'); audio.play('error'); return; }
  S.leftRoom = null;
  S.net.send({ t: 'join', code });
}

function invite() {
  const st = S.online;
  if (!st?.invite) return;
  audio.play('click');
  const url = `https://t.me/share/url?url=${encodeURIComponent(st.invite)}&text=${encodeURIComponent(t('invite_text'))}`;
  try { tg.openTelegramLink(url); } catch (e) { window.open(url, '_blank'); }
}

async function copyInvite() {
  const st = S.online;
  if (!st?.invite) return;
  try { await navigator.clipboard.writeText(st.invite); toast(t('copied')); audio.play('confirm'); }
  catch (e) { toast(st.invite); }
}

function showChallenge(m) {
  S.challenge = m;
  ava($('#chAva'), m.from.nick);
  $('#chTitle').textContent = t('ch_t', { name: m.from.nick });
  $('#challenge').hidden = false;
  audio.play('notify');
  haptic.note('warning');
}
function hideChallenge() { S.challenge = null; $('#challenge').hidden = true; }

async function acceptChallenge() {
  const ch = S.challenge;
  if (!ch) return;
  audio.play('confirm');
  hideChallenge();
  const inGame = S.mode === 'solo' && S.screen === 'battle' && !S.over;
  if (inGame && !(await confirmBox(t('leave_solo')))) return;
  if (S.mode === 'online' && S.online && S.online.code !== ch.code) S.net.send({ t: 'leave' });
  S.leftRoom = null;
  S.net.send({ t: 'join', code: ch.code });
}
function declineChallenge() {
  const ch = S.challenge;
  if (!ch) return;
  audio.play('back');
  S.net.send({ t: 'challenge_decline', code: ch.code });
  hideChallenge();
}

function showEmote(e, who) {
  const el = document.createElement('div');
  el.className = `emo ${who}`;
  el.textContent = e;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2500);
  if (who === 'foe') { audio.play('select'); haptic.impact('light'); }
}

// ---------- онлайн: состояние игры ----------
const CAM = 0.55; // перелёт камеры между полями в игре по сети, с
async function pump() {
  if (S.pumping) return;
  S.pumping = true;
  try {
    while (S.stateQ.length) {
      const st = S.stateQ.shift();
      try { await applyState(st, S.stateQ.length > 2); } catch (e) { console.error(e); }
    }
  } finally { S.pumping = false; }
}

function sameLayout(a, b) {
  return a.length === b.length && a.every((s, k) => s.x === b[k].x && s.y === b[k].y && s.len === b[k].len && !!s.v === !!b[k].v);
}

function syncOnlineBoards(st) {
  world.syncShots('player', st.me.shots);
  st.me.ships.forEach((s, k) => { if (s.sunk) world.sinkShip('player', k); });
  if (st.opp) {
    world.syncShots('enemy', st.opp.shots);
    st.opp.ships.forEach(s => world.revealShip('enemy', s));
  }
  if (st.last) world.setLast(st.last.by === st.you ? 'enemy' : 'player', st.last.i);
}

function shipCells(ships, i) {
  const s = ships.find(q => L.cellsOf(q.x, q.y, q.len, q.v)?.includes(i));
  return s ? L.cellsOf(s.x, s.y, s.len, s.v) : [];
}

async function applyState(st, fast) {
  const prev = S.online;
  const fresh = !prev || prev.code !== st.code || S.mode !== 'online';
  if (fresh) { S.gid++; S.mode = 'online'; }
  S.online = st;
  if (st.phase === 'over' || (st.opp && st.opp.left)) Net.clearResume();
  else Net.saveResume(st.code, st.me.token);
  if (S.challenge?.code === st.code) hideChallenge();

  if (st.phase === 'wait') {
    if (S.screen !== 'online') { showScreen('online'); world.setView('menu'); renderOnline(); }
    openWait(st.kind === 'friend' ? 'friend' : 'code', st);
    return;
  }
  if (S.sheet === 'waitSheet' || S.sheet === 'codeSheet') closeSheet(true);

  if (st.phase === 'place') {
    if (fresh || prev.phase !== 'place' || S.screen !== 'setup') {
      S.lastN = 0;
      S.resultFor = null;
      dropFlight();
      S.t0 = 0;
      enterSetup(st.me.ready ? L.boardFrom(st.me.ships) : null);
      S.ready = st.me.ready;
      audio.play('notify');
      haptic.note('success');
    }
    renderSetup();
    return;
  }

  if (st.phase === 'battle' || st.phase === 'over') {
    const enteringBattle = S.screen !== 'battle' && !S.resultFor;
    if (enteringBattle) {
      if (!sameLayout(L.layoutOf(S.my || L.newBoard()), st.me.ships)) { world.resetBoards(); world.setFleet('player', st.me.ships); }
      S.my = L.boardFrom(st.me.ships);
      world.setFleet('enemy', []);
      world.showFleet('player', true);
      world.showFleet('enemy', true);
      S.lastN = st.last?.n || 0;
      syncOnlineBoards(st);
      showScreen('battle');
      world.setView(st.turn === st.you || st.phase === 'over' ? 'enemy' : 'player');
      if (!st.last) { audio.play('confirm'); }
    } else if (st.last && st.last.n > S.lastN) {
      const last = st.last;
      if (!fast && last.n === S.lastN + 1) {
        const mine = last.by === st.you;
        const side = mine ? 'enemy' : 'player';
        const shell = mine && S.flight?.i === last.i ? takeFlight() : null;
        if (world.view !== side) { world.setView(side, false, CAM); renderPeek(); if (!shell) await sleep(250); }
        const cells = last.res === 'sunk' ? shipCells(mine ? st.opp.ships : st.me.ships, last.i) : [];
        S.busy = true;
        // чужой снаряд вылетел раньше, чем мы о нём узнали, — летит быстрее, чтобы попасть у обоих одновременно
        await animateShot(side, last.i, last.res, cells, () => { syncOnlineBoards(st); renderBattle(); }, {
          shell: shell || undefined,
          dur: S.stateQ.length ? 0.25 : 0.4,
          wait: last.res === 'miss' && st.phase === 'battle' ? 280 : 0,
        });
        S.busy = false;
      } else { dropFlight(); syncOnlineBoards(st); }
      S.lastN = last.n;
    } else {
      syncOnlineBoards(st);
    }
    // ответа на выстрел ещё нет — ждём; после обрыва связи сервер прислал поле без него — выстрел не дошёл, можно повторить
    if (S.flight && (st.epoch !== S.flight.epoch || st.phase === 'over')) dropFlight();
    if (!S.flight) S.sent = false;
    S.t0 = Date.now() - st.elapsed * 1000;
    if (st.phase === 'battle') {
      S.tEnd = 0;
      const want = st.turn === st.you ? 'enemy' : 'player';
      const turnChanged = prev && prev.phase === 'battle' && prev.turn !== st.turn;
      if (turnChanged || enteringBattle) {
        if (S.online === st || S.online?.turn === st.turn) world.setView(want, false, turnChanged ? CAM : undefined);
        if (st.turn === st.you) { haptic.impact('light'); }
      }
      renderBattle(turnChanged);
      return;
    }
    // конец игры
    S.tEnd = Date.now();
    renderBattle();
    if (S.resultFor !== st.code + ':' + (st.elapsed || 0) && !$('#result').classList.contains('open') && !S.viewing) {
      if (!enteringBattle) await sleep(st.winner === st.you ? 500 : 1200);
      if (S.online !== st && S.online?.phase !== 'over') return;
      S.resultFor = st.code + ':' + (st.elapsed || 0);
      showOnlineResult(S.online);
    } else updateOnlineResult(st);
  }
}

function showOnlineResult(st) {
  const win = st.winner === st.you;
  const name = st.opp?.nick || '';
  let title = win ? t('win_t') : t('lose_t'), sub = win ? t('win_friend', { name }) : t('lose_friend', { name });
  if (st.reason === 'left') {
    title = t('left_t');
    sub = st.winner == null ? t('left_place') : win ? t('left_win') : t('lose_friend', { name });
  }
  if (st.winner === st.you) world.setView('enemy');
  showResult({ win, title, sub, noView: st.winner == null, shots: st.me.stats.shots, hits: st.me.stats.hits, time: st.elapsed });
  updateOnlineResult(st);
}

function updateOnlineResult(st) {
  const gone = !st.opp || st.opp.left;
  const again = $('#btnAgain');
  if (gone) { again.disabled = false; again.textContent = t('new_game'); }
  else if (st.me.rematch) { again.disabled = true; again.textContent = t('rematch_wait'); }
  else { again.disabled = false; again.textContent = t('rematch'); }
  const note = $('#rNote');
  const offer = !gone && st.opp.rematch && !st.me.rematch;
  if (offer && note.hidden) { audio.play('notify'); haptic.note('warning'); }
  note.hidden = !offer;
  if (offer) note.textContent = t('rematch_offer', { name: st.opp.nick });
  $('#btnAddFriend').hidden = !(st.opp && st.opp.friend === 'none');
}

// ---------- запуск ----------
function bindUI() {
  document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
  document.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && !b.closest('#gl') && !b.dataset.act && !b.classList.contains('diff') && !b.classList.contains('tab')) haptic.tap();
  }, { capture: true });
  const on = (sel, fn) => $(sel).addEventListener('click', fn);

  on('#btnHub', toHub);
  on('#btnBot', () => { renderBotStats(); openSheet('botSheet'); });
  $$('.diff').forEach(b => b.addEventListener('click', () => {
    S.prefs.diff = b.dataset.diff;
    audio.play('select');
    haptic.tap();
    renderBotStats();
  }));
  on('#btnStartBot', () => { audio.play('confirm'); startSolo(S.prefs.diff); });
  on('#btnOnline', openOnline);
  on('#profileChip', openOnline);
  on('#btnRules', () => { audio.play('open'); openModal('rules'); });
  on('#btnRulesOk', () => { audio.play('back'); closeModal('rules'); });
  on('#btnSound', () => {
    S.prefs.sfx = !S.prefs.sfx;
    audio.setSfx(S.prefs.sfx);
    audio.play('toggle');
    renderToggles();
    savePrefs();
  });
  on('#btnLang', () => {
    S.prefs.lang = getLang() === 'ru' ? 'uz' : 'ru';
    setLang(S.prefs.lang);
    audio.play('toggle');
    applyLang();
    savePrefs();
  });

  on('#btnShuffle', shuffle);
  on('#btnFight', onFight);
  on('#btnPeek', togglePeek);
  on('#btnEmote', () => { audio.play('open'); $('#emoteBar').hidden = !$('#emoteBar').hidden; });
  $('#emoteBar').innerHTML = EMOTES.map(e => `<button data-e="${e}">${e}</button>`).join('');
  $('#emoteBar').addEventListener('click', e => {
    const b = e.target.closest('[data-e]');
    if (!b) return;
    S.net?.send({ t: 'emote', e: b.dataset.e });
    $('#emoteBar').hidden = true;
    haptic.tap();
  });

  on('#btnAgain', onAgain);
  on('#btnView', startViewing);
  on('#btnViewBack', stopViewing);
  on('#btnMenu', () => { audio.play('back'); leaveToMenu(); });
  on('#btnAddFriend', () => {
    const id = S.online?.opp?.id;
    if (id) S.net.send({ t: 'friend_add', id });
    $('#btnAddFriend').hidden = true;
    audio.play('confirm');
  });

  on('#btnOnlineClose', () => { audio.play('back'); toMenu(); });
  on('#meCard', () => openNickSheet());
  on('#btnQuick', () => { audio.play('confirm'); S.net.send({ t: 'quick' }); openWait('quick'); });
  on('#btnCode', () => { $('#codeErr').textContent = ''; $('#codeInput').value = ''; openSheet('codeSheet'); });
  on('#btnCreate', () => { audio.play('confirm'); S.net.send({ t: 'create' }); });
  on('#btnJoin', () => { audio.play('click'); joinRoom($('#codeInput').value); });
  $('#codeInput').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); $('#codeErr').textContent = ''; });
  $('#codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom(e.target.value); });
  on('#btnInvite', invite);
  on('#btnCopy', copyInvite);
  on('#btnWaitCancel', cancelWait);
  on('#btnNickSave', saveNick);
  $('#nickInput').addEventListener('keydown', e => { if (e.key === 'Enter') saveNick(); });
  $('#nickInput').addEventListener('input', () => { $('#nickErr').textContent = ''; });
  on('#btnChAccept', acceptChallenge);
  on('#btnChDecline', declineChallenge);
  $$('.tab').forEach(b => b.addEventListener('click', () => { audio.play('toggle'); haptic.tap(); setTab(b.dataset.tab); }));
  for (const id of ['#tabFriends', '#searchList']) $(id).addEventListener('click', onListAction);
  let timer;
  $('#searchInput').addEventListener('input', e => {
    S.searchQ = e.target.value.trim();
    S.searchItems = null;
    clearTimeout(timer);
    if (!S.searchQ) { renderSearch(); return; }
    timer = setTimeout(() => S.net?.send({ t: 'search', q: S.searchQ }), 250);
  });

  // клик по фону шторки — закрыть
  $$('.sheet').forEach(sh => sh.addEventListener('click', e => { if (e.target === sh) goBack(); }));
  $('#rules').addEventListener('click', e => { if (e.target.id === 'rules') { audio.play('back'); closeModal('rules'); } });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') goBack(); });
  window.addEventListener('resize', () => requestAnimationFrame(updateInsets));
  bindCanvas();
}

function renderToggles() {
  $('#btnSound').innerHTML = icon(S.prefs.sfx ? 'sound' : 'mute');
  $('#btnSound').classList.toggle('off', !S.prefs.sfx);
}

function initTelegram() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    if (tgv('6.1')) { tg.setHeaderColor('#070a16'); tg.setBackgroundColor('#070a16'); }
    if (tgv('7.10')) tg.setBottomBarColor('#070a16');
    if (tgv('7.7')) tg.disableVerticalSwipes();
    if (tgv('6.1')) tg.BackButton.onClick(goBack);
  } catch (e) { /* старый клиент */ }
  const sp = tg.initDataUnsafe?.start_param;
  if (sp && /^r_[A-Za-z0-9]{6}$/.test(sp)) S.pendingJoin = sp.slice(2);
}

function fatal(text) {
  const el = $('#fatal');
  el.innerHTML = `<div>${esc(text)}</div>`;
  el.hidden = false;
  $('#loader').classList.add('done');
}

async function boot() {
  initTelegram();
  const room = new URLSearchParams(location.search).get('room');
  if (room) S.pendingJoin = room;
  try {
    const raw = JSON.parse((await store.get('sb3')) || 'null');
    if (raw?.prefs) Object.assign(S.prefs, raw.prefs);
    if (raw?.stats) for (const k of ['easy', 'mid', 'hard']) Object.assign(S.stats[k], raw.stats[k] || {});
  } catch (e) { /* испорченные данные — начинаем заново */ }
  const userLang = tg?.initDataUnsafe?.user?.language_code;
  setLang(S.prefs.lang || (userLang === 'uz' ? 'uz' : 'ru'));
  audio.setSfx(S.prefs.sfx);
  try {
    world = new World($('#gl'));
  } catch (e) {
    console.error(e);
    applyLang();
    fatal(t('no_webgl'));
    return;
  }
  window.__world = world;
  window.__S = S;
  world.onBurst = p => {
    const d = p.distanceTo(world.camera.position);
    const vol = Math.min(0.8, Math.max(0.06, 10 / d)) * (S.screen === 'menu' ? 0.35 : 1);
    audio.play(['fw1', 'fw2', 'fw3'][(Math.random() * 3) | 0], { vol });
  };
  let tick = 0;
  world.onFrame = dt => {
    tick += dt;
    if (tick > 0.5) { tick = 0; if (S.screen === 'battle') renderStats(); }
  };
  bindUI();
  applyLang();
  renderToggles();
  world.setLetters(LETTERS[getLang()]);
  showScreen('menu');
  world.setView('menu', true);
  setInterval(tickCountdown, 1000);
  setupNet();
  try { await Promise.race([document.fonts?.ready, sleep(1500)]); } catch (e) { /* шрифт не важен */ }
  world.setLetters(LETTERS[getLang()]);
  await sleep(350);
  $('#loader').classList.add('done');
  updateInsets();
  if (S.pendingJoin && !S.net) { toast(t('err_offline')); S.pendingJoin = null; }
}

boot();
setTimeout(() => import('../../../core/seen.js'), 1200); // кто сейчас играет — для админки

