// Связь с игровым сервером: WebSocket с автопереподключением.
const RESUME_KEY = 'sb_room';

export class Net {
  constructor(url, initData) {
    this.url = url;
    this.initData = initData;
    this.ws = null;
    this.handlers = {};
    this.open = false;
    this.wanted = false;
    this.retry = 0;
    this.queue = [];
    this.everOpened = false;
    this.epoch = 0; // номер соединения
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && this.wanted && !this.open) this.connect();
    });
  }

  on(type, fn) { (this.handlers[type] ||= []).push(fn); return this; }
  emit(type, data) { (this.handlers[type] || []).forEach(fn => fn(data)); }

  connect() {
    this.wanted = true;
    if (this.ws && (this.ws.readyState === 0 || this.ws.readyState === 1)) return;
    let ws;
    try { ws = new WebSocket(this.url); } catch (e) { this.scheduleRetry(); return; }
    this.ws = ws;
    ws.onopen = () => {
      this.open = true;
      this.retry = 0;
      this.everOpened = true;
      this.epoch++;
      ws.send(JSON.stringify({ t: 'hello', init: this.initData, resume: Net.resume() }));
      const q = this.queue; this.queue = [];
      q.forEach(m => ws.send(JSON.stringify(m)));
      this.emit('_open');
    };
    ws.onmessage = ev => {
      let m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m && m.t) this.emit(m.t, m);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      const was = this.open;
      this.open = false;
      this.emit('_close', { was });
      this.scheduleRetry();
    };
    ws.onerror = () => {};
  }

  // Связь зависла (сменилась сеть, телефон спал): не ждём, пока это заметит система, а подключаемся заново
  kick() {
    const ws = this.ws;
    if (!ws || !this.open) return;
    ws.onmessage = ws.onclose = null;
    this.ws = null;
    this.open = false;
    try { ws.close(); } catch (e) { /* уже закрыт */ }
    this.emit('_close', { was: true });
    this.retry = 0;
    this.connect();
  }

  scheduleRetry() {
    if (!this.wanted) return;
    clearTimeout(this.timer);
    const delay = Math.min(8000, 700 * 2 ** this.retry++);
    this.timer = setTimeout(() => this.connect(), delay);
  }

  send(m) {
    if (this.open && this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
    else if (!['search', 'top', 'friends', 'emote'].includes(m.t)) this.queue.push(m);
  }

  static resume() {
    try { return JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); } catch (e) { return null; }
  }
  static saveResume(code, token) {
    try { localStorage.setItem(RESUME_KEY, JSON.stringify({ code, token })); } catch (e) { /* приватный режим */ }
  }
  static clearResume() {
    try { localStorage.removeItem(RESUME_KEY); } catch (e) { /* приватный режим */ }
  }
}
