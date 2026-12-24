// Прямая связь двух телефонов (WebRTC): сообщения идут между игроками, а не через сервер и Европу.
// Не соединилось или оборвалось — игра продолжает слать через сервер. Знакомит телефоны тот же вебсокет.
const STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const now = () => performance.now();

export class Direct {
  // signal — отправить второму телефону через сервер, got — пришло сообщение игры
  constructor(signal, got) {
    Object.assign(this, { signal, got, host: false, on: false, pc: null, ch: null, id: 0, born: -1e9, heard: 0, fails: 0, ping: null, via: '', wait: [], asks: 0, asked: 0 });
    setInterval(() => this.beat(), 500);
  }
  // хозяин комнаты предлагает соединение, гость отвечает; вызывать можно сколько угодно раз.
  // rtc = false — напрямую не соединяемся, только меряем задержку через сервер
  start(host, rtc = true) {
    if (this.on && this.host === host) return;
    Object.assign(this, { on: true, host, rtc: rtc && typeof RTCPeerConnection !== 'undefined', fails: 0, ping: null, via: '', asks: 0, asked: now() });
    if (this.rtc) this.signal({ hi: 1 });
  }
  stop() { this.on = false; this.drop(); this.ping = null; }
  drop() { const { pc, ch } = this; this.pc = this.ch = null; try { ch?.close(); pc?.close(); } catch (e) { /* уже закрыто */ } }
  get live() { return this.ch?.readyState === 'open' && now() - this.heard < 1200; }
  // false — напрямую сейчас нельзя, пусть идёт через сервер
  send(d) {
    if (!this.live || this.ch.bufferedAmount > 20000) return false;
    try { this.ch.send(JSON.stringify({ d })); return true; } catch (e) { return false; }
  }

  peer(id) {
    this.drop(); this.id = id; this.born = now(); this.wait = [];
    const pc = this.pc = new RTCPeerConnection({ iceServers: STUN });
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.signal({ id, ice: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc || pc.connectionState !== 'failed') return;
      this.drop();
      if (this.host && ++this.fails < 3) setTimeout(() => { if (this.on && !this.pc) this.offer(); }, 3000);
    };
    return pc;
  }
  wire(ch) {
    this.ch = ch;
    ch.onopen = () => { this.heard = now(); this.fails = 0; this.beat(); };
    ch.onmessage = e => {
      if (this.ch !== ch) return;
      this.heard = now();
      let m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (m?.d) this.got(m.d); else this.clock(m, a => { try { ch.send(JSON.stringify(a)); } catch (x) { /* закрылся */ } }, 'direct');
    };
  }
  async offer() {
    try {
      const id = (Math.random() * 1e9) | 0, pc = this.peer(id);
      // без повторов и очереди: опоздавшее сообщение игре уже не нужно
      this.wire(pc.createDataChannel('game', { ordered: false, maxRetransmits: 0 }));
      await pc.setLocalDescription(await pc.createOffer());
      this.signal({ id, sdp: { type: 'offer', sdp: pc.localDescription.sdp } });
    } catch (e) { this.drop(); }
  }
  // сообщение знакомства, пришло через сервер
  async meet(m) {
    if (!this.on || !m || typeof m !== 'object') return;
    if (m.ping || m.pong) { this.clock(m, a => this.signal(a), 'server'); return; }
    if (!this.rtc) return;
    try {
      if (m.hi) { // второй телефон готов (или перезагрузился)
        if (!this.host) { if (m.hi === 1) this.signal({ hi: 2 }); } else if (now() - this.born > 1500 || !this.pc) await this.offer();
      } else if (m.sdp?.type === 'offer' && !this.host) {
        const pc = this.peer(m.id);
        pc.ondatachannel = e => { if (this.pc === pc) this.wire(e.channel); };
        await pc.setRemoteDescription(m.sdp); await pc.setLocalDescription(await pc.createAnswer());
        this.signal({ id: m.id, sdp: { type: 'answer', sdp: pc.localDescription.sdp } }); this.late(pc);
      } else if (m.id !== this.id || !this.pc) { /* ответ на прошлую попытку */
      } else if (m.sdp?.type === 'answer' && this.host) { const pc = this.pc; await pc.setRemoteDescription(m.sdp); this.late(pc); }
      else if (m.ice) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.ice); else this.wait.push(m.ice); }
    } catch (e) { /* не вышло — остаёмся на сервере */ }
  }
  // адреса, которые пришли раньше описания
  late(pc) { const w = this.wait; this.wait = []; for (const c of w) pc.addIceCandidate(c).catch(() => {}); }

  // раз в полсекунды: проверка связи и время туда-обратно
  beat() {
    if (!this.on) return;
    if (this.ch?.readyState === 'open') { try { this.ch.send(JSON.stringify({ ping: Math.round(now()) })); } catch (e) { /* закрылся */ } }
    if (this.live) { this.asks = 0; return; }
    this.signal({ ping: Math.round(now()) });
    // не соединились или оборвалось: гость ещё несколько раз просит хозяина попробовать снова
    if (this.rtc && !this.host && this.asks < 5 && now() - this.asked > 6000) { this.asks++; this.asked = now(); this.signal({ hi: 1 }); }
  }
  clock(m, reply, via) {
    if (typeof m?.ping === 'number') reply({ pong: m.ping });
    else if (typeof m?.pong === 'number' && (via === 'direct' || !this.live)) { const v = now() - m.pong; if (v < 0 || v > 1e4) return; this.ping = this.via === via && this.ping != null ? this.ping * 0.7 + v * 0.3 : v; this.via = via; }
  }
}
