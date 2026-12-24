// Онлайн-комнаты (party.py): связь с сервером и экран «позови друга / случайный соперник / код».
import { $, tg, sound, haptic, esc, img, icon, toast, needNick } from './core.js';
import { Direct } from './direct.js';

const KEY = 'party_room', FRESH = 90_000;
const saved = game => { try { const r = JSON.parse(localStorage.getItem(KEY) || 'null'); return r && r.game === game && Date.now() - r.at < FRESH ? r : null; } catch (e) { return null; } };
const keep = r => { try { r ? localStorage.setItem(KEY, JSON.stringify(r)) : localStorage.removeItem(KEY); } catch (e) { /* приватный режим */ } };
const ERR = { notfound: 'Игра с таким кодом не найдена', full: 'В этой игре уже нет мест', started: 'Эта игра уже началась', busy: 'Сервер занят, попробуй чуть позже' };

export class Party {
  // fast — игре важны доли секунды: с другом соединяем телефоны напрямую
  constructor(game, { fast = false } = {}) {
    Object.assign(this, { game, room: null, open: false, ws: null, want: false, tries: 0, queue: [], fn: {} });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.want && !this.open) this.connect(); });
    if (fast) this.direct = new Direct(rtc => { if (this.open) this.send({ t: 'p_send', d: { rtc } }, true); }, d => this.emit('p_msg', { d }));
    setInterval(() => { if (this.room) keep({ game, code: this.room.code, token: this.room.token, at: Date.now() }); }, 5000);
  }
  on(map) { for (const [t, f] of Object.entries(map)) (this.fn[t] ||= []).push(f); return this; }
  emit(t, m) { (this.fn[t] || []).forEach(f => f(m)); }
  // чужая и своя сетевая задержка не важна для этих сообщений: копим, пока нет связи
  send(m, drop = false) { if (this.open) this.ws.send(JSON.stringify(m)); else if (!drop) { this.queue.push(m); this.connect(); } }
  connect() {
    this.want = true; if (this.ws && this.ws.readyState < 2) return;
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', init: tg?.initData || '' }));
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m.t === 'hello') {
        if (!m.me) { this.close(); this.emit('fail', { text: 'Онлайн работает только внутри Telegram' }); return; }
        this.open = true; this.tries = 0; const r = this.room || this.back; this.back = null; if (r) this.send({ t: 'p_resume', code: r.code, token: r.token });
        const q = this.queue; this.queue = []; q.forEach(x => this.send(x)); this.emit('link', { on: true }); return;
      }
      if (m.t === 'p_room') { this.room = m; keep({ game: this.game, code: m.code, token: m.token, at: Date.now() }); }
      if (m.t === 'p_closed') { this.room = null; keep(null); }
      if (this.direct && (m.t === 'p_room' || m.t === 'p_closed')) {
        // со случайным соперником играем через сервер: при прямой связи телефоны видят IP-адреса друг друга
        const r = this.room; if (r?.phase === 'play') this.direct.start(r.host === r.you, !r.quick); else if (r?.phase !== 'over') this.direct.stop();
      }
      if (m.t === 'p_msg' && m.d?.rtc) { this.direct?.meet(m.d.rtc); return; }
      if (m.t === 'p_error') toast(ERR[m.code] || 'Не получилось');
      this.emit(m.t, m);
    };
    ws.onclose = () => { if (this.ws !== ws) return; const was = this.open; this.open = false; if (was) this.emit('link', { on: false }); if (!this.want) return; if (++this.tries === 4) this.emit('fail', { text: 'Нет связи с сервером, пробуем ещё' }); clearTimeout(this.timer); this.timer = setTimeout(() => this.connect(), Math.min(6000, 500 * 2 ** this.tries)); };
  }
  // частые сообщения игры: напрямую, если связь есть, иначе через сервер. Могут потеряться или прийти не по порядку
  quickly(d) { if (!this.direct?.send(d)) this.send({ t: 'p_send', d }, true); }
  close() { this.direct?.stop(); this.want = false; clearTimeout(this.timer); this.open = false; this.queue = []; this.ws?.close(); this.ws = null; }
  // приглашение в адресе или недоигранная комната: вернёт true, если есть куда идти
  enter() {
    const code = new URLSearchParams(location.search).get('party'); if (code) { history.replaceState(null, '', location.pathname + location.hash); needNick().then(() => this.send({ t: 'p_join', code, game: this.game })); return true; } // новичок сначала придумывает ник: матч на двоих начинается сразу
    const r = saved(this.game); if (r) { this.back = r; this.connect(); return true; } return false;
  }
  leave() { this.direct?.stop(); if (this.room) this.send({ t: 'p_leave' }); this.room = null; keep(null); }
  get me() { return this.room?.you ?? 0; }
  name(i) { return this.room?.players.find(p => p.i === i)?.name || 'Игрок'; }
  here() { return (this.room?.players || []).filter(p => !p.left); }
}

export const share = (room, text) => { if (!room.link) return toast(`Код игры: ${room.code}`); const url = `https://t.me/share/url?url=${encodeURIComponent(room.link)}&text=${encodeURIComponent(text)}`; try { tg.openTelegramLink(url); } catch (e) { window.open(url, '_blank'); } };

// экран входа. o: { pic, title, text, invite, rival } ; faces — картинки игроков по местам
export function entry(app, P, o) {
  app.innerHTML = `<div class="center" style="flex:none;padding:6px 0 10px">${img(o.pic, 'pic')}<h2>${o.title}</h2><p>${o.text}</p></div><div class="stack"><button class="btn btn-primary" id="pNew">${icon('smile')}Позвать друга</button><button class="btn btn-second" id="pAny">${icon('target')}${o.rival}</button></div><div class="label">Есть код?</div><form class="codebox" id="pForm"><input class="text" id="pCode" maxlength="6" placeholder="Например, K7M2QX" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go"><button class="btn btn-second">Войти</button></form>`;
  const go = m => { sound.play('confirm'); haptic.impact('light'); P.send({ ...m, game: P.game, opt: o.opt?.() }); };
  $('#pNew').onclick = () => go({ t: 'p_create' }); $('#pAny').onclick = () => go({ t: 'p_quick' });
  $('#pForm').onsubmit = e => { e.preventDefault(); const code = $('#pCode').value.trim().toUpperCase(); if (code.length !== 6) return toast('В коде 6 букв и цифр'); go({ t: 'p_join', code }); };
}
// экран ожидания: код, список, кнопка «Начать» у ведущего
export function waiting(app, P, o) {
  const r = P.room, who = P.here(), mine = r.host === r.you;
  app.innerHTML = r.quick ? `<div class="center">${img(o.pic, 'pic wob')}<h2>Ищем соперника</h2><p>Как только кто-нибудь зайдёт, сразу начнём. Можно пока позвать друга.</p></div><div class="stack"><button class="btn btn-primary" id="pShare">Позвать друга</button><button class="btn btn-second small" id="pOut">Отмена</button></div>`
    : `<div class="center" style="flex:none;padding:10px 0 4px"><p style="margin:0">Код игры</p><h2 class="bigcode">${esc(r.code)}</h2></div><button class="btn ${who.length > 1 && mine ? 'btn-second' : 'btn-primary'}" id="pShare">Отправить приглашение</button><div class="label">Игроки: ${who.length} из ${r.max}</div><div class="board">${who.map(p => `<div class="${p.on ? '' : 'off'}">${img(o.faces[p.i % o.faces.length])}<span>${esc(p.name)}${p.i === r.you ? ' (ты)' : ''}</span></div>`).join('')}</div><div style="flex:1"></div><div class="stack">${who.length < 2 ? '<p class="hint">Ждём друзей. Приглашение можно отправить в любой чат.</p>' : mine ? '<button class="btn btn-primary" id="pGo">Начать игру</button>' : `<p class="hint">Игру начнёт ${esc(P.name(r.host))}</p>`}<button class="btn btn-second small" id="pOut">Выйти</button></div>`;
  $('#pShare').onclick = () => { sound.play('click'); share(r, o.invite); }; $('#pOut').onclick = () => { sound.play('back'); P.leave(); o.out(); }; const go = $('#pGo'); if (go) go.onclick = () => { sound.play('confirm'); P.send({ t: 'p_start' }); };
}

// ---------- окно результата в играх на двоих: кнопка реванша живёт вместе с комнатой ----------
export const rematch = (P, out) => [{ text: 'Реванш', cls: 'btn-primary', onClick: () => P.send({ t: 'p_again' }) }, { text: 'Выйти', onClick: () => { P.leave(); out(); } }];
export function rematchState(P) {
  const b = $('#resultModal .btn-primary'), r = P.room; if (!b || !r) return;
  if (P.here().length < 2) { b.disabled = true; b.textContent = 'Соперник ушёл'; return; }
  const me = r.again.includes(r.you), foe = r.again.some(i => i !== r.you); b.disabled = me; b.textContent = me ? 'Ждём соперника' : foe ? 'Соперник зовёт на реванш' : 'Реванш';
}

// ---------- быстрые фразы ----------
const SAY = ['Привет!', 'Красиво!', 'Ого!', 'Ой-ой', 'Хм, думаю', 'Повезло!', 'Хорошая игра', 'Сдавайся!'];
// btn — кнопка в шапке; heard(i, текст) — показать фразу игрока i
export function phrases(P, btn, heard) {
  const box = document.createElement('div'); box.className = 'says'; box.hidden = true; box.innerHTML = SAY.map((t, i) => `<button data-k="${i}">${t}</button>`).join(''); document.body.append(box); let last = 0;
  btn.onclick = e => { e.stopPropagation(); box.hidden = !box.hidden; sound.play('toggle', { vol: 0.5 }); };
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; box.hidden = true; if (Date.now() - last < 1100) return; last = Date.now(); haptic.tap(); P.send({ t: 'p_say', k: +b.dataset.k }, true); };
  document.addEventListener('pointerdown', e => { if (!box.hidden && !box.contains(e.target) && !btn.contains(e.target)) box.hidden = true; });
  P.on({ p_say(m) { if (SAY[m.k]) { heard(m.i, SAY[m.k]); if (m.i !== P.me) { sound.play('select', { vol: 0.5, rate: 1.2 }); haptic.tap(); } } } });
}
