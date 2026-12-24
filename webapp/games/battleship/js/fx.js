// Частицы и эффекты: выстрел, взрыв, всплеск, огонь, дым, фейерверки, тряска камеры.
import * as THREE from '../../../vendor/three.module.min.js';

const rand = (a, b) => a + Math.random() * (b - a);
const col = hex => new THREE.Color(hex);

const VS = /* glsl */`
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vColor = aColor;
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(0.1, -mv.z), 0.0, 256.0);
  gl_Position = projectionMatrix * mv;
}`;
const FS_ADD = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.0, d);
  gl_FragColor = vec4(vColor, a * a * vAlpha);
  #include <colorspace_fragment>
}`;
const FS_SMOKE = /* glsl */`
varying vec3 vColor;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.12, d);
  gl_FragColor = vec4(vColor, a * vAlpha);
  #include <colorspace_fragment>
}`;

class Particles {
  constructor(max, additive) {
    this.max = max;
    this.n = 0;
    const f = k => new Float32Array(max * k);
    Object.assign(this, {
      p: f(3), v: f(3), c0: f(3), c1: f(3), col: f(3),
      size: f(1), alpha: f(1), s0: f(1), s1: f(1), age: f(1), life: f(1), grav: f(1), drag: f(1), a0: f(1),
    });
    const g = new THREE.BufferGeometry();
    const attr = (name, arr, k) => {
      const a = new THREE.BufferAttribute(arr, k);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(name, a);
    };
    attr('position', this.p, 3);
    attr('aColor', this.col, 3);
    attr('aSize', this.size, 1);
    attr('aAlpha', this.alpha, 1);
    g.setDrawRange(0, 0);
    this.geo = g;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: VS,
      fragmentShader: additive ? FS_ADD : FS_SMOKE,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 3 : 2;
  }

  spawn(x, y, z, vx, vy, vz, o) {
    let i = this.n;
    if (i >= this.max) i = (Math.random() * this.max) | 0; // переполнение — заменяем случайную
    else this.n++;
    const i3 = i * 3;
    this.p[i3] = x; this.p[i3 + 1] = y; this.p[i3 + 2] = z;
    this.v[i3] = vx; this.v[i3 + 1] = vy; this.v[i3 + 2] = vz;
    const c0 = o.c0, c1 = o.c1 || o.c0;
    this.c0[i3] = c0.r; this.c0[i3 + 1] = c0.g; this.c0[i3 + 2] = c0.b;
    this.c1[i3] = c1.r; this.c1[i3 + 1] = c1.g; this.c1[i3 + 2] = c1.b;
    this.s0[i] = o.s0; this.s1[i] = o.s1 ?? o.s0;
    this.age[i] = 0; this.life[i] = o.life;
    this.grav[i] = o.grav || 0; this.drag[i] = o.drag || 0; this.a0[i] = o.a ?? 1;
  }

  kill(i) {
    const j = --this.n;
    if (i === j) return;
    for (const k of ['p', 'v', 'c0', 'c1']) {
      const a = this[k];
      a[i * 3] = a[j * 3]; a[i * 3 + 1] = a[j * 3 + 1]; a[i * 3 + 2] = a[j * 3 + 2];
    }
    for (const k of ['s0', 's1', 'age', 'life', 'grav', 'drag', 'a0']) this[k][i] = this[k][j];
  }

  update(dt) {
    const { p, v } = this;
    for (let i = 0; i < this.n; i++) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) { this.kill(i); i--; continue; }
      const i3 = i * 3;
      const dr = Math.exp(-this.drag[i] * dt);
      v[i3] *= dr; v[i3 + 1] = v[i3 + 1] * dr + this.grav[i] * dt; v[i3 + 2] *= dr;
      p[i3] += v[i3] * dt; p[i3 + 1] += v[i3 + 1] * dt; p[i3 + 2] += v[i3 + 2] * dt;
      const t = this.age[i] / this.life[i];
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      this.alpha[i] = this.a0[i] * Math.min(1, t * 12) * Math.pow(1 - t, 1.4);
      for (let k = 0; k < 3; k++) this.col[i3 + k] = this.c0[i3 + k] + (this.c1[i3 + k] - this.c0[i3 + k]) * t;
    }
    this.geo.setDrawRange(0, this.n);
    for (const name of ['position', 'aColor', 'aSize', 'aAlpha']) this.geo.attributes[name].needsUpdate = true;
  }
}

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,220,150,0.8)');
  gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const C = {
  spark: col(0xffe08a), sparkEnd: col(0xff5a1f),
  fire: col(0xffd27a), fireMid: col(0xff5a1f), fireEnd: col(0x5a1208),
  smoke: col(0x3a3a46), smokeEnd: col(0x1c1c24),
  water: col(0xe6f6ff), waterEnd: col(0x8fd3ff),
  snow: col(0xffffff),
};
const FW = [
  [0xff3b5c, 0xffb3c1], [0xffd23f, 0xfff2b3], [0x3ef07f, 0xc7ffd9], [0x4cc9f0, 0xd6f5ff],
  [0xb388ff, 0xeadcff], [0xff8a3d, 0xffe0c2], [0xffffff, 0xbfe8ff],
].map(([a, b]) => [col(a), col(b)]);

export class FX {
  constructor(scene) {
    this.scene = scene;
    this.add = new Particles(3000, true);
    this.smoke = new Particles(1400, false);
    scene.add(this.smoke.points, this.add.points);
    this.emitters = new Map();
    this.flying = [];
    this.rockets = [];
    this.timers = [];
    this.shakeAmt = 0;
    this.onBurst = null;
    this.light = new THREE.PointLight(0xffa860, 0, 14, 1.6);
    this.light.position.set(0, -50, 0);
    scene.add(this.light);
    this.glow = glowTexture();
    this.heads = [];
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.82, 1, 48);
    ringGeo.rotateX(-Math.PI / 2);
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xdff4ff, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      m.renderOrder = 1;
      scene.add(m);
      this.rings.push({ mesh: m, age: 0, life: 1, on: false });
    }
  }

  setScale(px) { this.add.mat.uniforms.uScale.value = this.smoke.mat.uniforms.uScale.value = px; }

  after(sec, fn) { this.timers.push({ t: sec, fn }); }

  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }

  flash(pos, intensity = 30) {
    this.light.position.copy(pos).y += 0.8;
    this.light.intensity = Math.max(this.light.intensity, intensity);
  }

  ring(pos, size = 1, life = 1) {
    const r = this.rings.find(x => !x.on) || this.rings[0];
    Object.assign(r, { on: true, age: 0, life, size });
    r.mesh.position.set(pos.x, 0.03, pos.z);
    r.mesh.visible = true;
  }

  // ---------- выстрел ----------
  // hold: ответа сервера ещё нет — у цели снаряд притормаживает и ждёт; dead: выстрел отменён
  shot(from, to, dur, onHit, hold = false) {
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    head.scale.setScalar(0.7);
    head.renderOrder = 4;
    this.scene.add(head);
    const h = Math.max(2.5, from.distanceTo(to) * 0.35);
    const f = { from: from.clone(), to: to.clone(), h, k: 0, dur, onHit, hold, dead: false, head, acc: 0 };
    this.flying.push(f);
    return f;
  }

  // ---------- взрыв ----------
  explosion(pos, big = false) {
    const k = big ? 1.6 : 1;
    const { x, y, z } = pos;
    for (let i = 0; i < 34 * k; i++) {
      const a = Math.random() * Math.PI * 2, u = rand(0.2, 1), sp = rand(2.5, 6) * k;
      this.add.spawn(x, y + 0.2, z, Math.cos(a) * sp * (1 - u * 0.5), sp * u * 1.2, Math.sin(a) * sp * (1 - u * 0.5),
        { c0: C.spark, c1: C.sparkEnd, s0: 0.12, s1: 0.03, life: rand(0.4, 0.9), grav: -7, drag: 1.2 });
    }
    for (let i = 0; i < 14 * k; i++) {
      this.add.spawn(x + rand(-0.2, 0.2), y + 0.25, z + rand(-0.2, 0.2), rand(-0.8, 0.8), rand(0.6, 1.8) * k, rand(-0.8, 0.8),
        { c0: C.fire, c1: C.fireEnd, s0: rand(0.5, 0.8) * k, s1: rand(1.1, 1.6) * k, life: rand(0.45, 0.8), drag: 2.5, a: 0.9 });
    }
    for (let i = 0; i < 12 * k; i++) {
      this.smoke.spawn(x + rand(-0.3, 0.3), y + 0.4, z + rand(-0.3, 0.3), rand(-0.4, 0.4), rand(0.5, 1.1), rand(-0.4, 0.4),
        { c0: C.smoke, c1: C.smokeEnd, s0: rand(0.4, 0.7) * k, s1: rand(1.4, 2.2) * k, life: rand(1.4, 2.4), drag: 1.2, a: 0.6 });
    }
    this.flash(pos, big ? 45 : 28);
    this.shake(big ? 0.32 : 0.16);
    this.ring(pos, 1.3 * k, 0.7);
  }

  // ---------- всплеск ----------
  splash(pos) {
    const { x, z } = pos;
    for (let i = 0; i < 36; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(0, 1), sp = rand(0.4, 1.6);
      this.smoke.spawn(x + Math.cos(a) * r * 0.15, 0.05, z + Math.sin(a) * r * 0.15, Math.cos(a) * sp, rand(2.6, 5.2), Math.sin(a) * sp,
        { c0: C.water, c1: C.waterEnd, s0: rand(0.08, 0.14), s1: 0.05, life: rand(0.7, 1.1), grav: -10, drag: 0.4, a: 0.95 });
    }
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      this.smoke.spawn(x, 0.15, z, Math.cos(a) * 0.6, rand(0.3, 1), Math.sin(a) * 0.6,
        { c0: C.water, c1: C.waterEnd, s0: 0.35, s1: 1.1, life: rand(0.8, 1.2), drag: 2, a: 0.35 });
    }
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, sp = rand(0.5, 1.4);
      this.add.spawn(x, 0.3, z, Math.cos(a) * sp, rand(0.5, 2), Math.sin(a) * sp,
        { c0: C.snow, c1: C.waterEnd, s0: 0.07, s1: 0.02, life: rand(0.8, 1.4), grav: -1.2, drag: 1.5, a: 0.8 });
    }
    this.ring(pos, 0.9, 1.2);
    this.after(0.25, () => this.ring(pos, 0.6, 1.0));
  }

  // ---------- огонь и дым на подбитом корабле ----------
  setEmitter(key, pos, kind) {
    const e = this.emitters.get(key);
    if (e) { e.kind = kind; e.pos.copy(pos); return; }
    this.emitters.set(key, { pos: pos.clone(), kind, acc: Math.random() });
  }
  dropEmitter(key) { this.emitters.delete(key); }
  dropEmitters(prefix) { for (const k of [...this.emitters.keys()]) if (k.startsWith(prefix)) this.emitters.delete(k); }

  emit(e, dt) {
    const fire = e.kind === 'fire';
    e.acc += dt * (fire ? 26 : 7);
    while (e.acc >= 1) {
      e.acc--;
      const { x, y, z } = e.pos;
      if (fire && Math.random() < 0.8) {
        this.add.spawn(x + rand(-0.09, 0.09), y, z + rand(-0.09, 0.09), rand(-0.1, 0.1), rand(0.6, 1.2), rand(-0.1, 0.1),
          { c0: C.fire, c1: C.fireMid, s0: rand(0.32, 0.46), s1: 0.06, life: rand(0.35, 0.65), drag: 0.5, a: 1 });
      } else {
        this.smoke.spawn(x + rand(-0.06, 0.06), y + 0.15, z + rand(-0.06, 0.06), rand(0.05, 0.25), rand(0.5, 0.9), rand(-0.12, 0.05),
          { c0: C.smoke, c1: C.smokeEnd, s0: 0.2, s1: rand(0.8, 1.1), life: rand(1.6, 2.6), drag: 0.6, a: fire ? 0.38 : 0.3 });
      }
    }
  }

  // ---------- фейерверк ----------
  firework(base, height, scale = 1) {
    const [c0, c1] = FW[(Math.random() * FW.length) | 0];
    this.rockets.push({ p: base.clone(), v: new THREE.Vector3(rand(-0.6, 0.6), height / 1.1, rand(-0.6, 0.6)), t: 0, dur: rand(0.95, 1.2), c0, c1, scale });
  }

  burst(r) {
    const { x, y, z } = r.p, s = r.scale;
    const n = 110, kind = Math.random();
    for (let i = 0; i < n; i++) {
      const u = rand(-1, 1), a = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u);
      const sp = (kind < 0.3 ? 5.2 : rand(3.6, 5.6)) * s;
      this.add.spawn(x, y, z, Math.cos(a) * q * sp, u * sp, Math.sin(a) * q * sp,
        { c0: r.c1, c1: r.c0, s0: 0.22 * s, s1: 0.06 * s, life: rand(1.3, 2.1), grav: -2.4 * s, drag: 1.5, a: 1 });
    }
    for (let i = 0; i < 26; i++) {
      const u = rand(-1, 1), a = Math.random() * Math.PI * 2, q = Math.sqrt(1 - u * u), sp = rand(1, 2.4) * s;
      this.add.spawn(x, y, z, Math.cos(a) * q * sp, u * sp, Math.sin(a) * q * sp,
        { c0: C.snow, c1: r.c0, s0: 0.14 * s, s1: 0.02, life: rand(1.6, 2.6), grav: -1.2 * s, drag: 1.8, a: 0.9 });
    }
    this.add.spawn(x, y, z, 0, 0, 0, { c0: r.c1, c1: r.c0, s0: 3.2 * s, s1: 5 * s, life: 0.35, a: 0.55 });
    this.onBurst?.(r.p);
  }

  update(dt) {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      if ((tm.t -= dt) <= 0) { this.timers.splice(i, 1); tm.fn(); }
    }
    // снаряды
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      const slow = f.hold && f.k > 0.75 ? Math.max(0, (0.97 - f.k) / 0.22) : 1;
      f.k = Math.min(f.hold ? 0.97 : 1, f.k + dt / f.dur * slow);
      const k = f.dead ? 1 : f.k;
      const pos = f.from.clone().lerp(f.to, k);
      pos.y += Math.sin(k * Math.PI) * f.h;
      f.head.position.copy(pos);
      f.acc += dt * 90;
      while (f.acc >= 1) {
        f.acc--;
        this.add.spawn(pos.x + rand(-0.04, 0.04), pos.y, pos.z + rand(-0.04, 0.04), rand(-0.3, 0.3), rand(-0.2, 0.3), rand(-0.3, 0.3),
          { c0: C.spark, c1: C.sparkEnd, s0: 0.16, s1: 0.02, life: rand(0.25, 0.5), drag: 2, a: 0.8 });
        if (Math.random() < 0.25) this.smoke.spawn(pos.x, pos.y, pos.z, 0, 0.2, 0, { c0: C.smoke, c1: C.smokeEnd, s0: 0.12, s1: 0.5, life: 0.9, a: 0.25 });
      }
      if (k >= 1) {
        this.scene.remove(f.head);
        f.head.material.dispose();
        this.flying.splice(i, 1);
        if (!f.dead) f.onHit?.();
      }
    }
    // ракеты фейерверка
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      r.p.addScaledVector(r.v, dt);
      r.v.y -= 2.5 * dt;
      this.add.spawn(r.p.x, r.p.y, r.p.z, rand(-0.2, 0.2), rand(-1, -0.3), rand(-0.2, 0.2),
        { c0: C.spark, c1: r.c0, s0: 0.14 * r.scale, s1: 0.02, life: rand(0.3, 0.6), drag: 1, a: 0.9 });
      if (r.t >= r.dur) { this.rockets.splice(i, 1); this.burst(r); }
    }
    for (const e of this.emitters.values()) this.emit(e, dt);
    for (const r of this.rings) {
      if (!r.on) continue;
      r.age += dt;
      const k = r.age / r.life;
      if (k >= 1) { r.on = false; r.mesh.visible = false; continue; }
      r.mesh.scale.setScalar(0.2 + r.size * (1 - Math.pow(1 - k, 3)));
      r.mesh.material.opacity = 0.7 * (1 - k);
    }
    this.add.update(dt);
    this.smoke.update(dt);
    this.light.intensity *= Math.exp(-dt * 9);
    this.shakeAmt *= Math.exp(-dt * 7);
  }

  clear() {
    this.emitters.clear();
    this.add.n = this.smoke.n = 0;
  }
}
