// Правила морского боя и ИИ соперника.
export const N = 10;
export const FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1];
export const id = (x, y) => y * N + x;
export const X = i => i % N;
export const Y = i => (i / N) | 0;
export const rnd = a => a[(Math.random() * a.length) | 0];

// shot: 0 — нет, 1 — мимо, 2 — попал, 3 — мимо (вокруг потопленного)
export function newBoard() {
  return { ships: [], owner: new Int8Array(N * N).fill(-1), shot: new Uint8Array(N * N) };
}

export function cellsOf(x, y, len, v) {
  const out = [];
  for (let k = 0; k < len; k++) {
    const cx = v ? x : x + k, cy = v ? y + k : y;
    if (cx < 0 || cy < 0 || cx >= N || cy >= N) return null;
    out.push(id(cx, cy));
  }
  return out;
}

export function around(i) {
  const out = [], x = X(i), y = Y(i);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const nx = x + dx, ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(id(nx, ny));
  }
  return out;
}

export function orth(i) {
  const out = [], x = X(i), y = Y(i);
  if (x > 0) out.push(i - 1);
  if (x < N - 1) out.push(i + 1);
  if (y > 0) out.push(i - N);
  if (y < N - 1) out.push(i + N);
  return out;
}

export function canPlace(b, x, y, len, v, ignore = -1) {
  const cells = cellsOf(x, y, len, v);
  if (!cells) return false;
  for (const c of cells) {
    for (const n of [c, ...around(c)]) {
      const o = b.owner[n];
      if (o !== -1 && o !== ignore) return false;
    }
  }
  return true;
}

export function putShip(b, s) { s.cells = cellsOf(s.x, s.y, s.len, s.v); s.cells.forEach(c => (b.owner[c] = s.id)); }
export function liftShip(b, s) { s.cells.forEach(c => (b.owner[c] = -1)); }

export function randomBoard() {
  for (;;) {
    const b = newBoard();
    let ok = true;
    for (let sid = 0; sid < FLEET.length && ok; sid++) {
      const len = FLEET[sid], opts = [];
      for (let v = 0; v < 2; v++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
        if (canPlace(b, x, y, len, !!v)) opts.push([x, y, !!v]);
      if (!opts.length) { ok = false; break; }
      const [x, y, v] = rnd(opts);
      const s = { id: sid, len, x, y, v, hits: 0, sunk: false };
      b.ships.push(s); putShip(b, s);
    }
    if (ok) return b;
  }
}

export function boardFrom(layout) {
  const b = newBoard();
  layout.forEach((l, sid) => {
    const s = { id: sid, len: l.len, x: l.x, y: l.y, v: !!l.v, hits: 0, sunk: false };
    b.ships.push(s); putShip(b, s);
  });
  return b;
}

export const layoutOf = b => b.ships.map(({ x, y, len, v }) => ({ x, y, len, v }));

export function fire(b, i) {
  if (b.shot[i]) return null;
  const o = b.owner[i];
  if (o === -1) { b.shot[i] = 1; return { res: 'miss', i }; }
  b.shot[i] = 2;
  const s = b.ships[o];
  s.hits++;
  if (s.hits < s.len) return { res: 'hit', i, ship: s };
  s.sunk = true;
  const auto = [];
  for (const c of s.cells) for (const n of around(c)) if (!b.shot[n] && b.owner[n] === -1) { b.shot[n] = 3; auto.push(n); }
  return { res: 'sunk', i, ship: s, auto };
}
export const allSunk = b => b.ships.every(s => s.sunk);
export const shipsLeft = b => b.ships.filter(s => !s.sunk).length;

// Повернуть корабль. Сначала на месте, иначе — ближайшая свободная позиция, задевающая старые клетки.
export function rotateShip(b, s) {
  const nv = !s.v, len = s.len;
  const old = cellsOf(s.x, s.y, len, s.v);
  const cx = s.x + (s.v ? 0 : (len - 1) / 2), cy = s.y + (s.v ? (len - 1) / 2 : 0);
  const cand = [[s.x, s.y]];
  for (const c of old) for (let k = 0; k < len; k++) cand.push(nv ? [X(c), Y(c) - k] : [X(c) - k, Y(c)]);
  const dist = ([x, y]) => Math.hypot(x + (nv ? 0 : (len - 1) / 2) - cx, y + (nv ? (len - 1) / 2 : 0) - cy);
  const first = cand.shift();
  cand.sort((p, q) => dist(p) - dist(q));
  for (const [nx, ny] of [first, ...cand]) {
    if (canPlace(b, nx, ny, len, nv, s.id)) {
      liftShip(b, s); s.x = nx; s.y = ny; s.v = nv; putShip(b, s);
      return true;
    }
  }
  return false;
}

// ---------- ИИ ----------
export function aiPick(b, diff, off = 0) {
  const unknown = [], open = [];
  for (let i = 0; i < N * N; i++) {
    if (!b.shot[i]) unknown.push(i);
    else if (b.shot[i] === 2 && !b.ships[b.owner[i]].sunk) open.push(i);
  }
  const remaining = b.ships.filter(s => !s.sunk).map(s => s.len);
  if (diff === 'easy') {
    if (open.length && Math.random() < 0.7) {
      const c = [...new Set(open.flatMap(orth))].filter(n => !b.shot[n]);
      if (c.length) return rnd(c);
    }
    return rnd(unknown);
  }
  if (diff === 'hard') {
    const p = probPick(b, unknown, open, remaining);
    if (p !== -1) return p;
  }
  if (open.length) {
    const c = targetCells(b, open);
    if (c.length) return rnd(c);
  }
  const step = Math.min(...remaining);
  const par = unknown.filter(i => (X(i) + Y(i)) % step === off % step);
  return rnd(par.length ? par : unknown);
}

function targetCells(b, open) {
  if (open.length >= 2) {
    const sameY = open.every(i => Y(i) === Y(open[0]));
    const sameX = open.every(i => X(i) === X(open[0]));
    if (sameY || sameX) {
      const sorted = [...open].sort((a, c) => a - c);
      const first = sorted[0], last = sorted[sorted.length - 1];
      const c = [];
      if (sameY) { if (X(first) > 0) c.push(first - 1); if (X(last) < N - 1) c.push(last + 1); }
      else { if (Y(first) > 0) c.push(first - N); if (Y(last) < N - 1) c.push(last + N); }
      const free = c.filter(n => !b.shot[n]);
      if (free.length) return free;
    }
  }
  return [...new Set(open.flatMap(orth))].filter(n => !b.shot[n]);
}

function probPick(b, unknown, open, remaining) {
  const score = new Float64Array(N * N);
  const openSet = new Set(open);
  for (const len of remaining) {
    for (let v = 0; v < 2; v++) {
      if (len === 1 && v) continue;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const cells = cellsOf(x, y, len, !!v);
        if (!cells) continue;
        let bad = false, hits = 0;
        for (const c of cells) {
          const s = b.shot[c];
          if (s === 1 || s === 3 || (s === 2 && !openSet.has(c))) { bad = true; break; }
          if (s === 2) hits++;
        }
        if (bad) continue;
        if (open.length) {
          if (!hits) continue;
          const set = new Set(cells);
          if (cells.some(c => around(c).some(n => openSet.has(n) && !set.has(n)))) continue;
          const w = Math.pow(hits, 3) * 10;
          for (const c of cells) if (!b.shot[c]) score[c] += w;
        } else {
          for (const c of cells) score[c] += 1;
        }
      }
    }
  }
  let bestScore = 0, ties = [];
  for (const i of unknown) {
    if (score[i] > bestScore) { bestScore = score[i]; ties = [i]; }
    else if (score[i] === bestScore && bestScore > 0) ties.push(i);
  }
  return ties.length ? rnd(ties) : -1;
}
