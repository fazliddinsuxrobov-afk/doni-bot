// Поле на canvas с постоянными размерами мира: сам подгоняет масштаб, даёт координаты касания и цикл.
import { art } from './art.js';

export function stage(cv, { w, h, align = 0.5 }) {
  const ctx = cv.getContext('2d');
  const S = { ctx, w, h, scale: 1, ox: 0, oy: 0, dpr: 1, left: 0, right: w, top: 0, bottom: h };
  const fit = () => {
    const r = cv.getBoundingClientRect();
    if (!r.width || !r.height) return;
    S.dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * S.dpr); cv.height = Math.round(r.height * S.dpr);
    S.scale = Math.min(r.width / w, r.height / h);
    S.ox = (r.width - w * S.scale) / 2; S.oy = (r.height - h * S.scale) * align;
    S.left = -S.ox / S.scale; S.right = w - S.left; S.top = -S.oy / S.scale; S.bottom = S.top + r.height / S.scale;
    S.onfit?.();
  };
  new ResizeObserver(fit).observe(cv);
  fit();
  S.fit = fit;
  S.pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left - S.ox) / S.scale, y: (e.clientY - r.top - S.oy) / S.scale }; };
  S.begin = () => { const k = S.scale * S.dpr; ctx.setTransform(k, 0, 0, k, S.ox * S.dpr, S.oy * S.dpr); ctx.imageSmoothingQuality = 'high'; };
  S.loop = (update, draw) => {
    let last = performance.now();
    const tick = now => { const dt = Math.min(1 / 30, (now - last) / 1000); last = now; update(dt); S.begin(); draw(ctx); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  return S;
}

export const pics = names => Object.fromEntries(names.map(n => { const i = new Image(); i.src = art(n); return [n, i]; }));
// картинка по центру точки
export function sprite(ctx, img, x, y, size, rot = 0, flip = false) {
  if (!img?.complete || !img.naturalWidth) return;
  if (!rot && !flip) { ctx.drawImage(img, x - size / 2, y - size / 2, size, size); return; }
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); if (flip) ctx.scale(-1, 1); ctx.drawImage(img, -size / 2, -size / 2, size, size); ctx.restore();
}

// искры, снежки, осколки
export function particles() {
  let list = [];
  return {
    burst(x, y, colors, n = 10, speed = 160, size = 4, life = 0.6) {
      for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = speed * (0.4 + Math.random() * 0.8); list.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: size * (0.5 + Math.random() * 0.7), life, max: life, c: colors[(Math.random() * colors.length) | 0] }); }
    },
    update(dt, g = 300) { for (const p of list) { p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; } list = list.filter(p => p.life > 0); },
    draw(ctx) { for (const p of list) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; },
    clear() { list = []; },
  };
}
