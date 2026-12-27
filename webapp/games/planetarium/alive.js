// Оживление рисунков. Каждый слой натянут на сетку с рельефом, сетку ведут кости: рисунок остаётся тем же, двигаются только точки сетки.
// Свой маленький шейдер без библиотек. Нет WebGL — paint() вернёт false, и рисует обычный Canvas.
import { A, SIZE, canvas } from './assets.js';

const CW = 1024, CH = 1280, S = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// где на листе рельефа лежит рисунок и на сколько единиц он выпуклый
const RELIEF = { lunokhod: [0, 90, 135, 170], kometa: [90, 135, 90, 230], zatmenie: [225, 68, 130, 150], lunokhod_on: [293, 72, 128, 330], kometa_1: [365, 72, 128, 300], zatmenie_1: [437, 72, 128, 330] };
// кости: имя, родитель, точка поворота x, y, z
const BONES = {
  lunokhod: [['root', -1, 345, 940, 0], ['cart', 0, 345, 780, 0], ['spine', 1, 345, 738, 0], ['chest', 2, 345, 600, 0], ['head', 3, 336, 366, -10], ['armL', 3, 212, 395, -20], ['foreL', 5, 140, 562, -20], ['handL', 6, 180, 642, -20], ['armR', 3, 470, 398, -20], ['foreR', 8, 572, 505, -20], ['handR', 9, 606, 352, -20]],
  kometa: [['root', -1, 540, 560, 0], ['ball', 0, 535, 470, 0], ['jaw', 1, 530, 400, 40], ['footL', 0, 205, 530, 0], ['footR', 0, 905, 530, 0], ['L1', -2, 380, 290], ['L2', -2, 237, 188], ['L3', -2, 182, 378], ['R1', -2, 700, 300], ['R2', -2, 838, 232], ['R3', -2, 895, 382]],
  zatmenie: [['root', -1, 235, 850, 0], ['hips', 0, 232, 520, 0], ['chest', 1, 228, 400, 0], ['head', 2, 240, 205, 0], ['armL', 2, 128, 245, 0], ['foreL', 4, 95, 412, 0], ['handL', 5, 74, 598, 0], ['armR', 2, 322, 245, 0], ['foreR', 7, 372, 408, 0], ['handR', 8, 384, 596, 0]],
};
// ноги Кометы: отрезки между плечом и ступнёй, каждый остаётся прямым; доля — сколько от движения ступни достаётся суставу
const LEGS = [['L1', 'ball', 'footL', [380, 290], [237, 188], 0, 0.22], ['L2', 'ball', 'footL', [237, 188], [182, 378], 0.22, 0.6], ['L3', 'ball', 'footL', [182, 378], [205, 520], 0.6, 1], ['R1', 'ball', 'footR', [700, 300], [838, 232], 0, 0.22], ['R2', 'ball', 'footR', [838, 232], [895, 382], 0.22, 0.6], ['R3', 'ball', 'footR', [895, 382], [905, 520], 0.6, 1]];
const near = (x, y, [ax, ay], [bx, by]) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
const leg = (x, y, segs) => { const d = segs.map(([, , , a, b]) => 1 / (near(x, y, a, b) + 3) ** 5), s = d.reduce((a, b) => a + b, 0); return segs.map((q, i) => [q[0], d[i] / s]); };
// какая кость ведёт точку рисунка
const LEAD = {
  lunokhod(l, x, y) {
    if (l === 'arm_left') { const f = S(545, 582, y), h = S(626, 655, y); return [['armL', 1 - f], ['foreL', f * (1 - h)], ['handL', f * h]]; }
    if (l === 'arm_right') { const f = S(548, 582, x), h = f * S(372, 338, y); return [['armR', 1 - f], ['foreR', f - h], ['handR', h]]; }
    if (l !== 'base') { const h = 1 - S(394, 520, y); return [['head', h], ['chest', 1 - h]]; }
    const a = S(748, 700, y), b = S(690, 540, y); return [['cart', 1 - a], ['spine', a * (1 - b)], ['chest', a * b]];
  },
  kometa(l, x, y) {
    if (l === 'arm_left') { if (x > 392) return [['ball', 1]]; const f = S(500, 528, y); return [...leg(x, y, LEGS.slice(0, 3)).map(([n, w]) => [n, w * (1 - f)]), ['footL', f]]; }
    if (l === 'arm_right') { if (x < 690) return [['ball', 1]]; const f = S(500, 528, y); return [...leg(x, y, LEGS.slice(3)).map(([n, w]) => [n, w * (1 - f)]), ['footR', f]]; }
    if (l === 'jaw_down') return [['jaw', 1]];
    const r = S(250, 470, Math.abs(x - 540)); return l === 'body' ? [['ball', 1 - r], ['root', r]] : [['ball', 1]];
  },
  zatmenie(l, x, y) {
    const lim = 146 - 14 * S(380, 540, y) - 18 * S(540, 640, y), lir = 310 + 18 * S(480, 540, y) + 12 * S(590, 640, y), e = 16 - 13 * S(320, 375, y), v = S(222, 268, y) * (1 - S(790, 812, y)), al = (1 - S(lim - e, lim + e, x)) * v, ar = S(lir - e, lir + e, x) * v, // граница руки и тела идёт по просвету между ними
      f = S(392, 432, y), h = S(584, 622, y), rest = 1 - al - ar, hd = 1 - S(176, 226, y), ch = 1 - S(400, 520, y), hp = 1 - S(500, 760, y);
    return [['armL', al * (1 - f)], ['foreL', al * f * (1 - h)], ['handL', al * f * h], ['armR', ar * (1 - f)], ['foreR', ar * f * (1 - h)], ['handR', ar * f * h], ['head', rest * hd], ['chest', rest * (1 - hd) * ch], ['hips', rest * (1 - hd) * (1 - ch) * hp], ['root', rest * (1 - hd) * (1 - ch) * (1 - hp)]];
  },
};
// висячее и дышащее: сдвиг точки до костей. F.sway — на сколько отстали концы кабелей
const WARP = {
  lunokhod(F, l, p) {
    const t = F.t, [x, y] = p;
    if (l === 'base') { const w = S(545, 600, y) * (1 - S(690, 738, y)), rag = S(520, 690, y) * (1 - S(700, 720, y)) * (S(420, 470, x) + 1 - S(200, 250, x)); p[0] += w * (Math.sin(t * 1.9 + x * 0.05) * 3.4 + F.sway.p * 0.5) + rag * (Math.sin(t * 1.3 + y * 0.02 + x) * 5 - F.sway.p); p[1] -= S(420, 480, y) * (1 - S(500, 540, y)) * F.breath * 2; p[2] += (1 - S(560, 640, y)) * F.breath * 9; }
    else if (l.startsWith('head') && y > 395) { const w = S(395, 470, y) * (1 - S(500, 545, y) * 0.6); p[0] += w * (Math.sin(t * 2.3 + x * 0.09) * 3 + F.sway.p * 0.8); }
  },
  kometa(F, l, p) {
    const t = F.t, [x, y] = p, puff = F.breath;
    if (l === 'hair') { const w = S(200, 540, y); p[0] += w * (Math.sin(t * 2.1 + x * 0.031) * 9 + Math.sin(t * 5.3 + x * 0.07 + y * 0.02) * 3 - F.sway.p * 1.5); p[1] += w * (Math.sin(t * 1.7 + x * 0.05) * 5 - F.lift.p * 0.6); p[2] += w * Math.sin(t * 1.4 + x * 0.04) * 26; }
    else if (l === 'body') { const r = Math.abs(x - 540), w = S(170, 330, r) * (1 - S(500, 560, y) * 0.7); p[0] += w * (Math.sin(t * 1.6 + x * 0.02) * 6 - F.sway.p * 0.7); p[1] += w * Math.sin(t * 2 + x * 0.03) * 7; const q = 1 - S(150, 260, r); p[2] += q * puff * 26; p[0] += (x - 540) * q * puff * 0.03; p[1] += (y - 470) * q * puff * 0.045; }
    else if (l.startsWith('brush')) { p[1] += Math.sin(x * 0.07 - t * 26) * 4; p[2] += 12 + Math.sin(x * 0.05 - t * 26) * 14; p[1] += (y - 450) * F.jaw * 0.35; }
    else if (l === 'jaw_up') { p[1] -= F.jaw * 20; p[2] += 18 + F.jaw * 26; }
    else if (l === 'jaw_down') p[2] += 18;
    else if (l.startsWith('face')) { p[2] += puff * 20; p[1] -= F.jaw * 5; }
  },
  zatmenie(F, l, p) {
    const t = F.t, [x, y] = p, low = S(520, 860, y), mid = x > 125 && x < 350 ? 1 : S(790, 815, y); p[0] += low * mid * (Math.sin(t * 1.1 + y * 0.013 + x * 0.02) * 13 - F.sway.p); p[2] += low * mid * Math.sin(t * 0.9 + x * 0.05) * 30; p[0] += (1 - S(420, 520, y)) * S(230, 300, y) * (x - 228) * F.breath * 0.03;
    if (x > 262 && x < 316 && y < 330) p[0] += S(120, 320, y) * Math.sin(t * 1.4 + y * 0.02) * 5; // прядь
  },
};
// крупные планы: один лист, у каждого своё движение. F.o — раскрыт, F.k — сила дрожи
const FACE = {
  lunokhod(F, p) { const t = F.t, r = Math.hypot(p[0] - 380, (p[1] - 630) * 0.8), w = 1 - S(90, 170, r); p[2] += w * F.o * 90; p[0] += w * Math.sin(t * 47) * 5 * F.k; }, // нить внутри шлема дрожит и лезет к стеклу
  kometa(F, p) {
    const t = F.t, [x, y] = p, o = F.o; const up = 1 - S(585, 665, y), dn = S(870, 930, y), mid = S(590, 670, y) * (1 - S(860, 930, y)); p[1] += dn * (o > 0 ? o * 130 : o * 620) - up * o * (o > 0 ? 105 : 60); p[2] += (up * S(300, 430, y) + dn) * Math.abs(o) * 60 - mid * o * 120; // челюсти ходят целиком, тянется только щётка между ними
    p[1] += mid * Math.sin(x * 0.045 - t * 60) * 15; p[0] += mid * Math.sin(y * 0.05 + t * 41) * 11; const c = S(400, 1000, y) * (1 - S(40, 120, Math.abs(x - 430 + (y - 700) * 0.12))); p[0] += c * Math.sin(t * 13 + y * 0.006) * 42; p[2] += c * 60;
  },
  zatmenie(F, p) {
    const t = F.t, dx = p[0] - 405 + (p[1] - 600) * 0.12, dy = p[1] - 590, r = Math.hypot(dx / 215, dy / 345), w = S(0.55, 1.02, r) * (1 - S(1.5, 2.4, r)), claw = Math.max(1 - S(230, 330, p[0]), S(500, 580, p[0])) * S(300, 380, p[1]) * (1 - S(760, 820, p[1])); // края растаскивают пальцы
    p[0] += dx * w * F.o * 0.62 + claw * Math.sin(t * 21 + p[1] * 0.09) * 12 * F.k; p[1] += dy * w * F.o * 0.4 + claw * Math.sin(t * 17 + p[1] * 0.13) * 9 * F.k; p[2] += claw * F.o * 110;
  },
};

// ---------- WebGL ----------
const VS = 'attribute vec2 p;attribute vec4 u;attribute vec3 n;uniform vec4 v;varying vec2 q,w;varying vec3 m;void main(){gl_Position=vec4((p.x-v.x)*v.z-1.,1.-(p.y-v.y)*v.w,0.,1.);q=u.xy;w=u.zw;m=n;}';
// t — рисунок, k — грязь поверх него: r — слизь, g — ржавчина. fl — насколько слизь уже стекла, mess — сколько её
const FS = `precision mediump float;uniform sampler2D t,k;uniform float a,hot,fl,mess;uniform vec3 amb,key,dir,rim;uniform vec2 ro,cs;varying vec2 q,w;varying vec3 m;
void main(){vec4 c=texture2D(t,q);if(c.a<.004)discard;if(cs.x!=0.){c.r=texture2D(t,q+cs).r;c.b=texture2D(t,q-cs).b;}vec3 n=normalize(m),s=c.rgb/c.a;float b=max(s.r,max(s.g,s.b)),e=max(smoothstep(.42,.88,b)*smoothstep(.1,.42,s.r-s.b),smoothstep(.86,.98,min(s.r,min(s.g,s.b)))),x=1.-(texture2D(t,q+ro).a+texture2D(t,q-ro).a)*.5,g=0.,l=0.;
if(mess>0.){vec2 z=w-vec2(0.,fl);vec3 d=texture2D(k,z).rgb;float h=d.r,hx=texture2D(k,z+vec2(.006,0.)).r-h,hy=texture2D(k,z+vec2(0.,.006)).r-h,r=texture2D(k,w*1.7+.37).g;float q0=mix(.98,.2,mess);g=smoothstep(q0,q0+.13,h)*(1.-e*.9);s=mix(s,vec3(dot(s,vec3(.45,.4,.15)))*mix(vec3(.95,.42,.17),vec3(.42,.2,.1),d.b)*1.25,r*.62*mess*(1.-e));s*=1.-.45*mess*d.b*(1.-e);
vec3 o=normalize(n+vec3(-hx,-hy,0.)*2.6*g);l=pow(max(dot(reflect(-dir,o),vec3(0.,0.,1.)),0.),9.)*g*smoothstep(.03,.2,length(vec2(hx,hy)));s=mix(s,vec3(.014,.013,.016)+h*.012,g);n=o;}
vec3 y=s*(amb+key*max(dot(n,dir),0.))+(key*.55+rim*.8+amb*.1)*l+rim*(x*1.3+pow(1.-clamp(n.z,0.,1.),2.)*(.12+b+g*.35))+s*e*hot;gl_FragColor=vec4(min(y,1.),1.)*c.a*a;}`;
let gl = null, cv = null, prog = null, loc = {}, dyn = null, hills = null, state = 'no'; const layers = {};
export const alive = () => state === 'yes' && !!gl;
function start() {
  cv = canvas(CW, CH); gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) return false;
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o) || 'шейдер'); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); ['p', 'u', 'n'].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('шейдер не собрался');
  gl.useProgram(prog); for (const n of ['v', 'a', 'hot', 'amb', 'key', 'dir', 'rim', 'ro', 'cs', 'fl', 'mess', 't', 'k']) loc[n] = gl.getUniformLocation(prog, n); dyn = gl.createBuffer(); gl.uniform1i(loc.t, 0); gl.uniform1i(loc.k, 1); for (let i = 0; i < 3; i++) gl.enableVertexAttribArray(i); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.SCISSOR_TEST);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); state = 'lost'; }); cv.addEventListener('webglcontextrestored', () => { state = 'no'; gl = null; for (const k in layers) delete layers[k]; build(); }); // телефон отобрал видеокарту и вернул: старые текстуры и программа пропали, собираем всё на новом холсте
  return true;
}
const TILE = 560, pot = v => 2 ** Math.min(10, Math.ceil(Math.log2(v)));
function add(kind, name, img, [x0, y0, x1, y1], nx, ny, { mip = true, dome = null, lead = null, tear = 0 } = {}) {
  const [W, H] = SIZE[kind === 'face' ? 'scare' : kind], w = x1 - x0, h = y1 - y0, c = canvas(mip ? pot(w) : w, mip ? pot(h) : h), g = c.getContext('2d'), kx = img.width / W, ky = img.height / H; g.imageSmoothingQuality = 'high'; g.drawImage(img, x0 * kx, y0 * ky, w * kx, h * ky, 0, 0, c.width, c.height);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
  const [rx, rw, rh, deep] = RELIEF[kind === 'face' ? name : kind], z = (x, y) => { if (dome) { const d = dome(x, y); if (d != null) return d; } const u = Math.max(0, Math.min(rw - 1.01, (x / W) * rw - 0.5)), v = Math.max(0, Math.min(rh - 1.01, (y / H) * rh - 0.5)), i = u | 0, j = v | 0, a = u - i, b = v - j, q = (m, n) => hills.data[((j + n) * hills.width + rx + i + m) * 4]; return (((q(0, 0) * (1 - a) + q(1, 0) * a) * (1 - b) + (q(0, 1) * (1 - a) + q(1, 1) * a) * b) / 255 - 0.5) * deep; };
  const n = (nx + 1) * (ny + 1), rest = new Float32Array(n * 3), uv = new Float32Array(n * 4), idx = new Uint16Array(nx * ny * 6), bi = new Uint8Array(n * 4), bw = new Float32Array(n * 4), bones = BONES[kind]?.map(b => b[0]); let k = 0, q = 0;
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k++) {
    const x = x0 + (w * i) / nx, y = y0 + (h * j) / ny; rest.set([x, y, z(x, y)], k * 3); uv.set([i / nx, j / ny, x / TILE, y / TILE], k * 4);
    if (lead) { const l = lead(name, x, y).filter(e => e[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, e) => a + e[1], 0) || 1; l.forEach(([b, v], m) => { bi[k * 4 + m] = bones.indexOf(b); bw[k * 4 + m] = v / s; }); }
    if (i < nx && j < ny) { const a = k, b = k + 1, d = k + nx + 1, e = d + 1; idx.set([a, d, b, b, d, e], q); q += 6; }
  }
  // когда руки раскинуты, сетка между рукой и телом рвётся, а не тянется
  let cut = null; if (tear) { const hand = i => { let s = 0; for (let m = 0; m < 4; m++) if (/^(arm|fore|hand)/.test(bones[bi[i * 4 + m]])) s += bw[i * 4 + m]; return s; }, o = []; for (let c = 0; c < idx.length; c += 3) { const t = [idx[c], idx[c + 1], idx[c + 2]], w = t.map(hand); if (rest[t[0] * 3 + 1] < tear || Math.max(...w) - Math.min(...w) < 0.4) o.push(...t); } cut = new Uint16Array(o); }
  const buf = (t, d) => { const o = gl.createBuffer(); gl.bindBuffer(t, o); gl.bufferData(t, d, gl.STATIC_DRAW); return o; };
  layers[`${kind}/${name}`] = { name, tex, n, nx, ny, rest, bi, bw, uv: buf(gl.ARRAY_BUFFER, uv), idx: buf(gl.ELEMENT_ARRAY_BUFFER, idx), count: idx.length, cut: cut && buf(gl.ELEMENT_ARRAY_BUFFER, cut), left: cut?.length, out: new Float32Array(n * 5), pos: new Float32Array(n * 3), ro: [3.2 / w, 1.6 / h] };
}
// шлем: стекло вогнуто внутрь, обод ближе всего, дальше корпус уходит назад
const helmet = (x, y) => { const r = Math.hypot(x - 345, y - 292); return y > 392 ? null : r < 78 ? -34 + 112 * (r / 78) ** 2 : 78 - (r - 78) * 3; };
// рамка слоя и густота сетки
const PLAN = [
  ['lunokhod', 'base', [80, 336, 622, 972], 22, 26], ['lunokhod', 'arm_left', [110, 355, 252, 728], 10, 24], ['lunokhod', 'arm_right', [428, 140, 672, 530], 16, 24], ['lunokhod', 'head_off', [230, 189, 470, 552], 20, 26, { dome: helmet }], ['lunokhod', 'head_on', [230, 189, 470, 552], 20, 26, { dome: helmet }],
  ['kometa', 'body', [0, 164, 1080, 602], 44, 18], ...['face_off', 'face_a', 'face_b', 'face_all'].map(n => ['kometa', n, [355, 176, 696, 472], 16, 14]), ...['brush_1', 'brush_2', 'brush_3'].map(n => ['kometa', n, [373, 370, 737, 546], 24, 6]), ['kometa', 'jaw_down', [364, 424, 690, 508], 16, 4], ['kometa', 'jaw_up', [362, 339, 690, 422], 16, 4], ['kometa', 'hair', [270, 179, 763, 559], 30, 16], ['kometa', 'arm_left', [83, 168, 638, 584], 30, 24], ['kometa', 'arm_right', [278, 210, 1017, 578], 36, 22],
  ['zatmenie', 'body', [0, 0, 455, 868], 52, 64, { tear: 350 }],
  ...['lunokhod_off', 'lunokhod_on'].map(n => ['face', n, [0, 0, 720, 1280], 20, 34, { mip: false }]), ...['kometa_1', 'kometa_2', 'kometa_3'].map(n => ['face', n, [0, 0, 720, 1280], 26, 48, { mip: false }]), ['face', 'zatmenie_1', [0, 0, 720, 1280], 30, 52, { mip: false }],
];
const REL = { lunokhod_off: 'lunokhod_on', kometa_2: 'kometa_1', kometa_3: 'kometa_1' }; for (const k in REL) RELIEF[k] = RELIEF[REL[k]];
// готовим по одному слою за раз, чтобы меню не дёргалось
const rest = () => new Promise(ok => setTimeout(ok, 0));
// лица крупным планом приходят позже остальных: без них сцена рисуется запасным способом
export const faces = async () => { if (state !== 'yes') return; const mine = gl; try { for (const [kind, name, box, nx, ny, o = {}] of PLAN) if (kind === 'face' && A.scare[name].width > 1 && !layers[`face/${name}`]) { if (gl !== mine) return; add(kind, name, A.scare[name], box, nx, ny, { ...o, lead: LEAD[kind] }); await rest(); } } catch (e) { /* останется рисованная */ } };
export const build = () => ((async () => {
  if (state === 'yes' || state === 'bad') return;
  try {
    if (!hills) { const c = canvas(A.relief.width, A.relief.height), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(A.relief, 0, 0); hills = g.getImageData(0, 0, c.width, c.height); }
    if (!gl && !start()) { state = 'bad'; return; } gl.useProgram(prog);
    { const c = canvas(512, 512); c.getContext('2d').drawImage(A.grime, 0, 0, 512, 512); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); }
    for (const [kind, name, box, nx, ny, o = {}] of PLAN) { if (kind === 'face') continue; const img = A[kind][name]; if (img?.width > 1) add(kind, name, img, box, nx, ny, { ...o, lead: LEAD[kind] }); await rest(); }
    state = 'yes'; await faces();
  } catch (e) { state = 'bad'; gl = null; }
})());

// ---------- фигура ----------
const zero = () => ({ rx: 0, ry: 0, rz: 0, s: 1, x: 0, y: 0, z: 0 });
export class Figure {
  constructor(kind) { this.kind = kind; this.t = Math.random() * 40; this.sway = { p: 0, v: 0 }; this.lift = { p: 0, v: 0 }; this.breath = 0; this.jaw = 0; this.b = Object.fromEntries(BONES[kind].map(b => [b[0], zero()])); this.m = BONES[kind].map(() => new Float32Array(12)); }
  bones() {
    const B = BONES[this.kind], M = this.m, at = n => M[B.findIndex(b => b[0] === n)], tr = (m, x, y) => [m[0] * x + m[1] * y + m[3], m[4] * x + m[5] * y + m[7], m[8] * x + m[9] * y + m[11]];
    B.forEach(([n, up, px, py, pz], i) => {
      if (up === -2) return; const q = this.b[n], cx = Math.cos(q.rx), sx = Math.sin(q.rx), cy = Math.cos(q.ry), sy = Math.sin(q.ry), cz = Math.cos(q.rz), sz = Math.sin(q.rz), s = q.s;
      const r = [cy * cz * s, (sx * sy * cz - cx * sz) * s, (cx * sy * cz + sx * sz) * s, cy * sz * s, (sx * sy * sz + cx * cz) * s, (cx * sy * sz - sx * cz) * s, -sy * s, sx * cy * s, cx * cy * s], l = [px + q.x - r[0] * px - r[1] * py - r[2] * pz, py + q.y - r[3] * px - r[4] * py - r[5] * pz, pz + q.z - r[6] * px - r[7] * py - r[8] * pz], o = M[i];
      if (up < 0) { o.set([r[0], r[1], r[2], l[0], r[3], r[4], r[5], l[1], r[6], r[7], r[8], l[2]]); return; } const P = M[up];
      for (let a = 0; a < 3; a++) { const p0 = P[a * 4], p1 = P[a * 4 + 1], p2 = P[a * 4 + 2]; for (let c = 0; c < 3; c++) o[a * 4 + c] = p0 * r[c] + p1 * r[3 + c] + p2 * r[6 + c]; o[a * 4 + 3] = p0 * l[0] + p1 * l[1] + p2 * l[2] + P[a * 4 + 3]; }
    });
    if (this.kind === 'kometa') for (const [n, top, foot, a, b, u, v] of LEGS) { // отрезок ноги переносим по двум концам
      const T = at(top), F = at(foot), mid = ([x, y], k) => { const p = tr(T, x, y), q = tr(F, x, y); return p.map((e, i) => e + (q[i] - e) * k); }, p = mid(a, u), q = mid(b, v), dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, ex = q[0] - p[0], ey = q[1] - p[1], c = (dx * ex + dy * ey) / L, s = (dx * ey - dy * ex) / L, zx = ((q[2] - p[2]) * dx) / L, zy = ((q[2] - p[2]) * dy) / L;
      at(n).set([c, -s, 0, p[0] - c * a[0] + s * a[1], s, c, 0, p[1] - s * a[0] - c * a[1], zx, zy, 1, p[2] - zx * a[0] - zy * a[1]]);
    }
  }
}
const P = [0, 0, 0];
function bend(L, F, cam, face) {
  const { n, nx, rest, bi, bw, pos, out } = L, warp = face ? FACE[face] : WARP[F.kind], M = F.m, { x: cx, y: cy, d } = cam, my = face ? F.m0 : null;
  for (let i = 0; i < n; i++) {
    P[0] = rest[i * 3]; P[1] = rest[i * 3 + 1]; P[2] = rest[i * 3 + 2]; if (face) warp(F, P); else warp(F, L.name, P); let X = 0, Y = 0, Z = 0; const [x, y, z] = P;
    if (my) { X = my[0] * x + my[1] * y + my[2] * z + my[3]; Y = my[4] * x + my[5] * y + my[6] * z + my[7]; Z = my[8] * x + my[9] * y + my[10] * z + my[11]; }
    else for (let k = i * 4, e = k + 4; k < e; k++) { const w = bw[k]; if (!w) break; const m = M[bi[k]]; X += w * (m[0] * x + m[1] * y + m[2] * z + m[3]); Y += w * (m[4] * x + m[5] * y + m[6] * z + m[7]); Z += w * (m[8] * x + m[9] * y + m[10] * z + m[11]); }
    pos[i * 3] = X; pos[i * 3 + 1] = Y; pos[i * 3 + 2] = Z; const f = d / Math.max(d * 0.12, d - Z); out[i * 5] = cx + (X - cx) * f; out[i * 5 + 1] = cy + (Y - cy) * f;
  }
  const w = nx + 1, h = L.ny + 1; // наклон поверхности по соседям — для света
  for (let j = 0, i = 0; j < h; j++) for (let c = 0; c < w; c++, i++) {
    const a = (c ? i - 1 : i) * 3, b = (c < w - 1 ? i + 1 : i) * 3, u = (j ? i - w : i) * 3, v = (j < h - 1 ? i + w : i) * 3, ax = pos[b] - pos[a], ay = pos[b + 1] - pos[a + 1], az = pos[b + 2] - pos[a + 2], bx = pos[v] - pos[u], by = pos[v + 1] - pos[u + 1], bz = pos[v + 2] - pos[u + 2]; let X = ay * bz - az * by, Y = az * bx - ax * bz, Z = ax * by - ay * bx; const l = Math.hypot(X, Y, Z) || 1; out[i * 5 + 2] = X / l; out[i * 5 + 3] = Y / l; out[i * 5 + 4] = Z / l;
  }
}
function put(L, a, hot, l, torn) {
  gl.uniform1f(loc.a, a); gl.uniform1f(loc.hot, hot); gl.uniform2f(loc.ro, L.ro[0] * (l.edge || 1), L.ro[1] * (l.edge || 1)); gl.bindTexture(gl.TEXTURE_2D, L.tex);
  gl.bindBuffer(gl.ARRAY_BUFFER, dyn); gl.bufferData(gl.ARRAY_BUFFER, L.out, gl.STREAM_DRAW); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 20, 8); gl.bindBuffer(gl.ARRAY_BUFFER, L.uv); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0); torn = torn && L.cut; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, torn ? L.cut : L.idx); gl.drawElements(gl.TRIANGLES, torn ? L.left : L.count, gl.UNSIGNED_SHORT, 0);
}
export const LIGHT = { plain: { amb: [0.98, 0.98, 0.98], key: [0.75, 0.7, 0.6], dir: [-0.35, -0.45, 0.82], rim: [0, 0, 0], hot: 0.25 } };
// рисует слои list=[[имя, прозрачность, жар]] в окно [x, y, ширина, высота] в единицах рисунка; g уже стоит в этих единицах
function paint(g, F, list, [x0, y0, w, h], { light = LIGHT.plain, cam = null, face = null, fine = 1, ghost = null, split = 0, mess = 1 } = {}) {
  if (!alive() || gl.isContextLost()) return false; const T = g.getTransform(), px = Math.min(Math.hypot(T.a, T.b) * fine, CW / w, CH / h), W = Math.max(2, Math.round(w * px)), H = Math.max(2, Math.round(h * px)), c = cam || { x: x0 + w / 2, y: y0 + h / 2, d: 1500 };
  gl.viewport(0, CH - H, W, H); gl.scissor(0, CH - H, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform4f(loc.v, x0, y0, 2 / w, 2 / h); gl.uniform3fv(loc.amb, light.amb); gl.uniform3fv(loc.key, light.key); const d = light.dir, k = Math.hypot(...d); gl.uniform3f(loc.dir, d[0] / k, d[1] / k, d[2] / k); gl.uniform3fv(loc.rim, light.rim); gl.uniform2f(loc.cs, split, split * 0.3); gl.uniform1f(loc.fl, (F.t * 0.0045) % 1); gl.uniform1f(loc.mess, mess);
  if (!face) F.bones(); for (const [name, a = 1, hot = 1] of list) { const L = layers[`${face ? 'face' : F.kind}/${name}`]; if (!L || a <= 0.004) continue; bend(L, F, c, face); put(L, a, hot * light.hot, light, F.torn); }
  gl.flush(); if (ghost) for (const [dx, dy, s, a] of ghost) { g.save(); g.globalAlpha *= a; g.translate(c.x + dx, c.y + dy); g.scale(s, s); g.translate(-c.x, -c.y); g.drawImage(cv, 0, 0, W, H, x0, y0, w, h); g.restore(); }
  g.drawImage(cv, 0, 0, W, H, x0, y0, w, h); return true;
}
export { paint };
// где на рисунке окажется точка кости после всех поворотов
export function where(F, bone, x, y, z, d = 1500, cx = 0, cy = 0) { const m = F.m[BONES[F.kind].findIndex(b => b[0] === bone)], X = m[0] * x + m[1] * y + m[2] * z + m[3], Y = m[4] * x + m[5] * y + m[6] * z + m[7], Z = m[8] * x + m[9] * y + m[10] * z + m[11], f = d / (d - Z); return [cx + (X - cx) * f, cy + (Y - cy) * f, f]; }
// поворот крупного плана целиком: o = { rx, ry, rz, x, y, z, s }
export function turn(F, { rx = 0, ry = 0, rz = 0, x = 0, y = 0, z = 0, s = 1 }, [px, py, pz] = [360, 640, 0]) {
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz), r = [cy * cz * s, (sx * sy * cz - cx * sz) * s, (cx * sy * cz + sx * sz) * s, cy * sz * s, (sx * sy * sz + cx * cz) * s, (cx * sy * sz - sx * cz) * s, -sy * s, sx * cy * s, cx * cy * s];
  F.m0 = [r[0], r[1], r[2], px + x - r[0] * px - r[1] * py - r[2] * pz, r[3], r[4], r[5], py + y - r[3] * px - r[4] * py - r[5] * pz, r[6], r[7], r[8], pz + z - r[6] * px - r[7] * py - r[8] * pz]; return F;
}
// пружина: догоняет цель и чуть проскакивает, как настоящая тяжёлая вещь
export function spring(o, to, k, c, dt) { for (let n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n, i = 0; i < n; i++) { o.v += ((to - o.p) * k - o.v * c) * h; o.p += o.v * h; } return o.p; }
