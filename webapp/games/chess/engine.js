// Шахматный движок «Шахмат 2.0»: правила, магия (лёд, щит, прыжок) и перебор с отсечением.
// Клетка = ряд * 8 + столбец, ряд 0 сверху (чёрные). Фигуры: 'wp', 'bk'…
export const VAL = { p: 100, n: 320, b: 335, r: 500, q: 950, k: 0 };
const other = c => (c === 'w' ? 'b' : 'w');
const DIR = { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]], n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]] };
DIR.q = DIR.k = [...DIR.b, ...DIR.r];

export function start() {
  const b = Array(64).fill(null);
  [...'rnbqkbnr'].forEach((t, i) => { b[i] = 'b' + t; b[8 + i] = 'bp'; b[48 + i] = 'wp'; b[56 + i] = 'w' + t; });
  return { b, turn: 'w', castle: 'KQkq', ep: -1, half: 0, ply: 0, ice: { w: null, b: null }, shield: { w: null, b: null } };
}
export const clone = s => ({ ...s, b: s.b.slice(), ice: { ...s.ice }, shield: { ...s.shield } });
export const frozen = (s, i) => { const p = s.b[i], z = p && s.ice[p[0]]; return !!z && z.sq === i && z.until >= s.ply; };
export const guarded = (s, i) => { const p = s.b[i], z = p && s.shield[p[0]]; return !!z && z.sq === i && z.until >= s.ply; };

export function attacked(b, sq, by) {
  const r = sq >> 3, c = sq & 7, on = (y, x) => (y >= 0 && y < 8 && x >= 0 && x < 8 ? b[y * 8 + x] : null), pd = by === 'w' ? 1 : -1;
  if (on(r + pd, c - 1) === by + 'p' || on(r + pd, c + 1) === by + 'p') return true;
  for (const [y, x] of DIR.n) if (on(r + y, c + x) === by + 'n') return true;
  for (const [y, x] of DIR.k) if (on(r + y, c + x) === by + 'k') return true;
  for (const [kind, dirs] of [['b', DIR.b], ['r', DIR.r]]) for (const [dy, dx] of dirs) {
    let y = r + dy, x = c + dx;
    while (y >= 0 && y < 8 && x >= 0 && x < 8) { const p = b[y * 8 + x]; if (p) { if (p === by + kind || p === by + 'q') return true; break; } y += dy; x += dx; }
  }
  return false;
}
export const inCheck = (s, c = s.turn) => attacked(s.b, s.b.indexOf(c + 'k'), other(c));

function pseudo(s, caps) {
  const { b, turn: me } = s, out = [];
  const push = (from, to, x) => { const t = b[to]; if (t && (t[0] === me || t[1] === 'k' || guarded(s, to))) return; out.push({ from, to, cap: t, ...x }); };
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || p[0] !== me || frozen(s, i)) continue;
    const r = i >> 3, c = i & 7, k = p[1];
    if (k === 'p') {
      const d = me === 'w' ? -1 : 1, last = me === 'w' ? 0 : 7, promo = (to, x) => { if (to >> 3 === last) for (const q of caps ? 'q' : 'qrbn') push(i, to, { ...x, promo: q }); else push(i, to, x); };
      const f = i + d * 8;
      if (!b[f] && (!caps || f >> 3 === last)) { promo(f); if (!caps && r === (me === 'w' ? 6 : 1) && !b[f + d * 8]) push(i, f + d * 8, { dbl: true }); }
      for (const dc of [-1, 1]) { if (c + dc < 0 || c + dc > 7) continue; const to = f + dc; if (b[to] && b[to][0] !== me) promo(to); else if (to === s.ep && !b[to] && !guarded(s, r * 8 + c + dc)) out.push({ from: i, to, cap: b[r * 8 + c + dc], ep: true }); }
      continue;
    }
    for (const [dy, dx] of DIR[k]) {
      let y = r + dy, x = c + dx;
      while (y >= 0 && y < 8 && x >= 0 && x < 8) { const to = y * 8 + x; if (b[to]) { push(i, to); break; } if (!caps) push(i, to); if (k === 'n' || k === 'k') break; y += dy; x += dx; }
    }
    if (k === 'k' && !caps && s.castle && c === 4 && !inCheck(s)) {
      const [K, Q] = me === 'w' ? 'KQ' : 'kq', e = other(me);
      if (s.castle.includes(K) && b[i + 3] === me + 'r' && !frozen(s, i + 3) && !b[i + 1] && !b[i + 2] && !attacked(b, i + 1, e)) push(i, i + 2, { castle: 1 });
      if (s.castle.includes(Q) && b[i - 4] === me + 'r' && !frozen(s, i - 4) && !b[i - 1] && !b[i - 2] && !b[i - 3] && !attacked(b, i - 1, e)) push(i, i - 2, { castle: -1 });
    }
  }
  return out;
}
export function make(s, m) {
  const n = clone(s), { b } = n, me = s.turn, p = b[m.from];
  if (m.ep) b[(m.from >> 3) * 8 + (m.to & 7)] = null;
  b[m.to] = m.promo ? me + m.promo : p; b[m.from] = null;
  if (m.castle) { const r = m.from & 56; if (m.castle > 0) { b[r + 5] = b[r + 7]; b[r + 7] = null; } else { b[r + 3] = b[r]; b[r] = null; } }
  if (n.castle) { let c = n.castle; if (p[1] === 'k') c = c.replace(me === 'w' ? /[KQ]/g : /[kq]/g, ''); for (const [sq, k] of [[0, 'q'], [7, 'k'], [56, 'Q'], [63, 'K']]) if (m.from === sq || m.to === sq) c = c.replace(k, ''); n.castle = c; }
  // замороженную фигуру съели — лёд исчезает вместе с ней, а не достаётся тому, кто встанет на её клетку
  if (m.cap && n.ice[other(me)]?.sq === (m.ep ? (m.from >> 3) * 8 + (m.to & 7) : m.to)) n.ice[other(me)] = null;
  if (n.shield[me]?.sq === m.from) n.shield[me] = { ...n.shield[me], sq: m.to };
  n.ep = m.dbl ? (m.from + m.to) / 2 : -1; n.half = p[1] === 'p' || m.cap ? 0 : s.half + 1; n.turn = other(me); n.ply = s.ply + 1;
  return n;
}
export function legal(s, caps = false) { return pseudo(s, caps).map(m => ({ m, n: make(s, m) })).filter(({ n }) => !inCheck(n, s.turn)); }
export const moves = s => legal(s).map(x => x.m);
// чьи фигуры бьют клетку: остальные только загораживают
const hitters = (b, sq, by) => b.flatMap((p, i) => (p && p[0] === by && attacked(b.map((q, j) => (q && q[0] === by && j !== i ? other(by) + 'p' : q)), sq, by) ? [i] : []));
// почему так ходить нельзя: shield — цель под щитом, king — король попадёт под удар, check — шах не снят, pin — откроется король; by — кто мешает
export function why(s, from, to) {
  const p = s.b[from], me = s.turn; if (!p || p[0] !== me) return null;
  const m = pseudo({ ...s, shield: { w: null, b: null } }, false).find(q => q.from === from && q.to === to); if (!m) return null;
  const prey = m.ep ? (from >> 3) * 8 + (to & 7) : to; if (m.cap && guarded(s, prey)) return { k: 'shield', by: [prey], cap: true };
  const n = make(s, m), by = hitters(n.b, n.b.indexOf(me + 'k'), other(me)); return by.length ? { k: p[1] === 'k' ? 'king' : inCheck(s) ? 'check' : 'pin', by, cap: !!m.cap } : null;
}

// ---------- магия: каждая один раз за партию ----------
export function castIce(s, sq) { const p = s.b[sq]; if (!p || p[0] === s.turn || p[1] === 'k') return null; const n = clone(s); n.ice[p[0]] = { sq, until: s.ply + 3 }; return n; }
export function castShield(s, sq) { const p = s.b[sq]; if (!p || p[0] !== s.turn || p[1] === 'k') return null; const n = clone(s); n.shield[p[0]] = { sq, until: s.ply + 1 }; return n; }
export function jumps(s, from) { const p = s.b[from]; if (!p || p[0] !== s.turn || p[1] === 'k' || frozen(s, from)) return []; const out = []; for (let i = s.turn === 'w' ? 32 : 0; i < (s.turn === 'w' ? 64 : 32); i++) { const r = i >> 3; if (s.b[i] || (p[1] === 'p' && (r === 0 || r === 7))) continue; const m = { from, to: i, jump: true }; if (!inCheck(make(s, m), s.turn)) out.push(m); } return out; }

export const key = s => s.b.map(p => p || '-').join('') + s.turn + s.castle + s.ep;
export function status(s, history = []) {
  if (!legal(s).length) {
    if (inCheck(s)) return 'mate';
    // если ходить нечем только из-за льда — он тает
    if (s.ice[s.turn] && s.ice[s.turn].until >= s.ply) { const n = clone(s); n.ice[s.turn] = null; if (legal(n).length) return 'thaw'; }
    return 'stalemate';
  }
  if (s.half >= 100) return 'fifty';
  const k = key(s); if (history.filter(h => h === k).length >= 3) return 'repeat';
  const rest = s.b.filter(p => p && p[1] !== 'k'); if (!rest.length || (rest.length === 1 && 'nb'.includes(rest[0][1]))) return 'material';
  return inCheck(s) ? 'check' : 'play';
}

// ---------- оценка и перебор ----------
const cen = i => 3.5 - Math.max(Math.abs((i >> 3) - 3.5), Math.abs((i & 7) - 3.5));
const BONUS = {
  p: (r, c, i) => [0, 60, 34, 20, 12, 4, 0, 0][r] + (c === 3 || c === 4 ? (r === 4 ? 18 : r === 6 ? -14 : 6) : 0), n: (r, c, i) => cen(i) * 13 - 22, b: (r, c, i) => cen(i) * 7 - (r === 7 ? 12 : 0),
  r: (r, c) => (r === 1 ? 22 : 0) + (r === 7 && (c === 3 || c === 4) ? 8 : 0), q: (r, c, i) => cen(i) * 3, k: () => 0,
};
export function evaluate(s) {
  let v = 0, heavy = 0; const kings = {};
  for (let i = 0; i < 64; i++) { const p = s.b[i]; if (!p) continue; const w = p[0] === 'w', j = w ? i : i ^ 56, sg = w ? 1 : -1; if (p[1] === 'k') { kings[p[0]] = j; continue; } if (p[1] !== 'p') heavy += VAL[p[1]]; v += sg * (VAL[p[1]] + BONUS[p[1]](j >> 3, j & 7, i)); }
  for (const c of ['w', 'b']) { const j = kings[c], sg = c === 'w' ? 1 : -1; v += sg * (heavy > 2600 ? ((j >> 3) === 7 ? 18 : -30) + ((j & 7) > 5 || (j & 7) < 3 ? 22 : -8) : cen(j) * 12); }
  return s.turn === 'w' ? v : -v;
}
const order = list => list.sort((a, b) => sc(b.m) - sc(a.m)), sc = m => (m.cap ? 10 * VAL[m.cap[1]] + 1000 : 0) + (m.promo === 'q' ? 900 : 0) + (m.castle ? 50 : 0) - (m.score || 0);
let deadline = 0, nodes = 0; const TIME = Symbol('time');
function quiet(s, a, b, d) {
  if (!(++nodes & 255) && performance.now() > deadline) throw TIME;
  const e = evaluate(s); if (e >= b || !d) return e; if (e > a) a = e;
  for (const { m, n } of order(legal(s, true))) { if (m.cap && e + VAL[m.cap[1]] + 200 < a) continue; const v = -quiet(n, -b, -a, d - 1); if (v >= b) return v; if (v > a) a = v; }
  return a;
}
function search(s, d, a, b, ply) {
  if (d <= 0) return quiet(s, a, b, 6);
  if (!(++nodes & 255) && performance.now() > deadline) throw TIME;
  const list = order(legal(s)), chk = inCheck(s);
  if (!list.length) return chk ? -100000 + ply : 0;
  if (s.half >= 100) return 0;
  for (const { n } of list) { const v = -search(n, d - 1 + (chk && ply < 6 ? 1 : 0), -b, -a, ply + 1); if (v >= b) return v; if (v > a) a = v; }
  return a;
}
// лучший ход: углубляемся, пока есть время; noise делает слабого бота слабее
export function best(s, { depth = 3, ms = 400, noise = 0, history = [] } = {}) {
  let list = legal(s).map(x => ({ ...x, v: 0 })), done = null; deadline = performance.now() + ms; nodes = 0;
  if (!list.length) return null;
  list.sort((a, b) => sc(b.m) - sc(a.m));
  try {
    for (let d = 1; d <= depth; d++) {
      let a = -Infinity;
      for (const x of list) { x.t = -search(x.n, d - 1, -Infinity, noise ? Infinity : -a + 1, 1); if (history.filter(h => h === key(x.n)).length >= 2) x.t = Math.min(x.t, 0); if (x.t > a) a = x.t; }
      list.forEach(x => { x.v = x.t; }); list.sort((p, q) => q.v - p.v); done = d; if (Math.abs(list[0].v) > 90000) break;
    }
  } catch (e) { if (e !== TIME) throw e; }
  if (noise) list.forEach(x => { x.v += (Math.random() - 0.5) * 2 * noise; });
  list.sort((p, q) => q.v - p.v);
  return { move: list[0].m, value: list[0].v, depth: done, nodes };
}
// стоит ли боту потратить магию: сравниваем позицию с ней и без неё
export function bestMagic(s, left, { ms = 500, gain = 140 } = {}) {
  const end = performance.now() + ms, base = best(s, { depth: 2, ms: 160 }); let top = null; if (!base || base.value > 90000) return null;
  const tryIt = (kind, sq, n) => { if (!n || performance.now() > end) return; const r = best(n, { depth: 2, ms: 90 }); if (r && r.value - base.value > (top?.gain ?? gain)) top = { kind, sq, gain: r.value - base.value }; };
  for (let i = 0; i < 64; i++) { const p = s.b[i]; if (!p || 'pk'.includes(p[1])) continue; if (left.ice && p[0] !== s.turn) tryIt('ice', i, castIce(s, i)); if (left.shield && p[0] === s.turn && attacked(s.b, i, other(s.turn))) tryIt('shield', i, castShield(s, i)); }
  if (left.jump) for (let i = 0; i < 64; i++) if (s.b[i]?.[0] === s.turn && !'pk'.includes(s.b[i][1])) for (const m of jumps(s, i)) { if (performance.now() > end) break; deadline = Infinity; const v = -quiet(make(s, m), -Infinity, Infinity, 5); if (v - base.value > (top?.gain ?? gain + 60)) top = { kind: 'jump', move: m, gain: v - base.value }; }
  return top;
}
