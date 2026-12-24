// Лист для рисования: линии в долях листа, поэтому рисунок одинаков на любом экране и легко отправляется другу.
export const INKS = ['#2a1a1c', '#c8372d', '#e8862a', '#f0b62f', '#2f8a57', '#2f66b8', '#7a3fa0', '#8a5a3a', '#f3e6cf'];
export function pad(cv, { onDraw } = {}) {
  const g = cv.getContext('2d'), P = { strokes: [], on: false, color: INKS[0], size: 0.014 }; let cur = null, sent = 0, timer = 0;
  const line = s => { const k = cv.width, p = s.p; g.strokeStyle = g.fillStyle = s.c; g.lineWidth = Math.max(1, s.w * k); g.lineCap = g.lineJoin = 'round'; if (p.length < 4) { g.beginPath(); g.arc(p[0] * k, p[1] * k, (s.w * k) / 2, 0, 7); g.fill(); return; } g.beginPath(); g.moveTo(p[0] * k, p[1] * k); for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i] * k, p[i + 1] * k, ((p[i] + p[i + 2]) / 2) * k, ((p[i + 1] + p[i + 3]) / 2) * k); g.lineTo(p.at(-2) * k, p.at(-1) * k); g.stroke(); };
  P.redraw = () => { g.fillStyle = '#f3e6cf'; g.fillRect(0, 0, cv.width, cv.height); P.strokes.forEach(line); };
  P.fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); if (!r.width) return; cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); P.redraw(); };
  new ResizeObserver(P.fit).observe(cv);
  P.load = list => { P.strokes = list; P.redraw(); };
  P.clear = () => { P.strokes = []; cur = null; P.redraw(); onDraw?.({ k: 'clear' }); };
  P.undo = () => { P.strokes.pop(); cur = null; P.redraw(); onDraw?.({ k: 'undo' }); };
  // кусочек чужой линии: n — номер линии, p — новые точки
  P.apply = m => { if (m.k === 'clear') P.strokes = []; else if (m.k === 'undo') P.strokes.pop(); else if (Array.isArray(m.p)) { const s = (P.strokes[m.n] ||= { c: m.c, w: m.w, p: [] }); s.p.push(...m.p); } P.redraw(); };
  const flush = () => { if (cur && cur.p.length > sent) { onDraw?.({ k: 'line', n: P.strokes.length - 1, c: cur.c, w: cur.w, p: cur.p.slice(sent) }); sent = cur.p.length; } };
  const at = e => { const r = cv.getBoundingClientRect(), f = v => Math.round(v * 1000) / 1000; return [f((e.clientX - r.left) / r.width), f((e.clientY - r.top) / r.width)]; };
  cv.addEventListener('pointerdown', e => { if (!P.on || cur) return; try { cv.setPointerCapture(e.pointerId); } catch (x) { /* палец уже убран */ } cur = { c: P.color, w: P.color === INKS.at(-1) ? P.size * 3 : P.size, p: at(e), id: e.pointerId }; sent = 0; P.strokes.push(cur); line(cur); clearInterval(timer); timer = setInterval(flush, 70); });
  cv.addEventListener('pointermove', e => { if (!cur || e.pointerId !== cur.id) return; const c = e.getCoalescedEvents?.() || []; for (const q of c.length ? c : [e]) { const [x, y] = at(q), p = cur.p; if (Math.hypot(x - p.at(-2), y - p.at(-1)) > 0.004) p.push(x, y); } line(cur); });
  const end = () => { if (!cur) return; flush(); clearInterval(timer); cur = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  P.stop = () => { end(); P.on = false; };
  return P;
}
// палитра под листом
export function tools(el, P, { icon, tap }) {
  el.innerHTML = `<div class="inks">${INKS.map((c, i) => `<button data-c="${c}" style="--c:${c}" class="${i ? '' : 'on'}${i === INKS.length - 1 ? ' rub' : ''}" aria-label="${i === INKS.length - 1 ? 'Ластик' : 'Цвет'}">${i === INKS.length - 1 ? icon('erase') : ''}</button>`).join('')}<button data-a="undo" aria-label="Отменить линию">${icon('undo')}</button></div>`;
  el.onclick = e => { const b = e.target.closest('button'); if (!b || !P.on) return; tap?.(); if (b.dataset.a) return P.undo(); P.color = b.dataset.c; el.querySelectorAll('[data-c]').forEach(x => x.classList.toggle('on', x === b)); };
}
