// Builds the battlefield: ground, water, scenery, light and weather for one map.
import * as THREE from 'three';
import { Build, modelMaterial, noiseTex } from './build.js';
import * as P from './props.js';
import { rng } from './maps.js';

export const CELL = 2;
export const THEMES = {
  desert: { sky: 0x9cc4e0, low: 0xf0d6a8, fog: 0xe9cfa2, near: 45, far: 120, sun: 0xffe6bd, power: 3.5, dir: [-0.62, 0.78, 0.42], env: 0.62, a: 0xd2b388, b: 0xb8936a, rock: 0xb3814f, water: 0x3a8f98, weather: 'dust', expo: 0.98 },
  dusk: { sky: 0x4a5a8c, low: 0xe8a27c, fog: 0xc99478, near: 42, far: 115, sun: 0xffbd86, power: 3.3, dir: [-0.85, 0.42, 0.25], env: 0.55, a: 0xb8926e, b: 0x94705a, rock: 0x8f5d3f, water: 0x4a6f80, weather: 'dust', expo: 1.05 },
  jungle: { sky: 0x9fc6b8, low: 0xc9dba0, fog: 0xa9c09a, near: 36, far: 95, sun: 0xfff0c0, power: 3.2, dir: [0.5, 0.82, 0.4], env: 0.6, a: 0x66803a, b: 0x7a6640, rock: 0x6d6f5a, water: 0x2f7566, weather: 'spores', expo: 1.0 },
  urban: { sky: 0x93a9bd, low: 0xd3cdc2, fog: 0xb9bab8, near: 45, far: 115, sun: 0xffeed6, power: 3.0, dir: [0.6, 0.75, 0.5], env: 0.65, a: 0x77787a, b: 0x5f6164, rock: 0x7b756c, water: 0x3f6675, weather: 'ash', expo: 1.0 },
  arctic: { sky: 0x86b4dc, low: 0xe4eef5, fog: 0xd3e2ee, near: 38, far: 100, sun: 0xffe9d0, power: 2.5, dir: [-0.55, 0.62, 0.55], env: 0.55, a: 0xdfe9f1, b: 0xbfd2e2, rock: 0x7c8d9c, water: 0x2f7fa6, weather: 'snow', expo: 0.88 },
  fortress: { sky: 0x1b2744, low: 0x4a4f68, fog: 0x2c3348, near: 36, far: 95, sun: 0x9db8ff, power: 2.3, dir: [-0.5, 0.72, -0.35], env: 0.75, a: 0x565a60, b: 0x43474e, rock: 0x4a4e57, water: 0x274a63, weather: 'embers', expo: 1.25, night: true },
};
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

export class World {
  constructor(scene, renderer, quality) { this.scene = scene; this.renderer = renderer; this.q = quality; this.root = new THREE.Group(); scene.add(this.root); this.time = 0; }
  pos(x, y) { const wx = (x - (this.w - 1) / 2) * CELL, wz = (y - (this.h - 1) / 2) * CELL; return new THREE.Vector3(wx, this.cellHeight(x, y), wz); }
  toCell(p) { return [Math.round(p.x / CELL + (this.w - 1) / 2), Math.round(p.z / CELL + (this.h - 1) / 2)]; }
  type(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.map[y][x]; }
  cellHeight(x, y) { const t = this.type(x, y); if (t === '^') return 0.8; if (t === '~') return -0.8; if (t === null) return this.type(Math.min(this.w - 1, Math.max(0, x)), Math.min(this.h - 1, Math.max(0, y))) === '~' ? -0.8 : 0; return 0; }
  heightAt(wx, wz) {
    const fx = wx / CELL + (this.w - 1) / 2, fy = wz / CELL + (this.h - 1) / 2, x0 = Math.floor(fx), y0 = Math.floor(fy), u = smooth(0.34, 0.66, fx - x0), v = smooth(0.34, 0.66, fy - y0);
    const g = (a, b) => this.cellHeight(a, b); let h = (g(x0, y0) * (1 - u) + g(x0 + 1, y0) * u) * (1 - v) + (g(x0, y0 + 1) * (1 - u) + g(x0 + 1, y0 + 1) * u) * v;
    const out = Math.max(Math.abs(wx) - this.w, Math.abs(wz) - this.h);
    if (out > 1 && h > -0.3 && this.theme !== 'urban') { const k = smooth(1, 16, out), big = this.theme === 'fortress' ? 0.8 : 2.6; h += k * big * (0.5 + 0.5 * Math.sin(wx * 0.13 + 1.3 + Math.sin(wz * 0.09) * 2) * Math.cos(wz * 0.11 + 0.4)) + k * 0.3 * Math.sin(wx * 0.5) * Math.cos(wz * 0.43); }
    return h;
  }

  build(level) {
    this.clear();
    this.map = level.map.map(r => r.split('')); this.w = this.map[0].length; this.h = this.map.length; this.theme = level.theme; this.T = THEMES[level.theme]; this.level = level;
    const r = this.r = rng(level.seed || 1);
    this.props = new Map(); this.boxes = new Map(); this.mats = []; this.tall = [];
    this.mat = this.own(modelMaterial({ dirt: 0.75 })); this.leafMat = this.own(modelMaterial({ dirt: 0.7, sway: 0.018 }));
    this.lights(); this.ground(r); this.water(); this.scenery(r); this.weather(r);
    if (level.zone?.length) this.zone(level.zone);
    for (const p of level.pickups || []) this.addBox(p);
  }
  own(m) { this.mats.push(m); return m; }
  mesh(geo, mat = this.mat, shadow = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; this.root.add(m); return m; }

  lights() {
    const T = this.T, s = this.scene, R = Math.max(this.w, this.h) + 3;
    s.fog = new THREE.Fog(T.fog, T.near, T.far); s.background = new THREE.Color(T.fog);
    const sun = this.sun = new THREE.DirectionalLight(T.sun, T.power); sun.position.set(...T.dir).multiplyScalar(40); sun.castShadow = true;
    const size = this.q.shadow; sun.shadow.mapSize.set(size, size); Object.assign(sun.shadow.camera, { left: -R * 1.25, right: R * 1.25, top: R * 1.25, bottom: -R * 1.25, near: 5, far: 90 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035; sun.shadow.radius = 2.5;
    this.root.add(sun, sun.target);
    // reflections come from a small painted sky
    const e = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(T.sky) }, b: { value: new THREE.Color(T.low) }, c: { value: new THREE.Color(T.b).multiplyScalar(0.45) }, d: { value: new THREE.Vector3(...T.dir).normalize() }, s: { value: new THREE.Color(T.sun).multiplyScalar(T.night ? 5 : 14) } }, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 p; uniform vec3 a,b,c,d,s; void main(){ vec3 n = normalize(p); vec3 k = n.y > 0. ? mix(b, a, pow(n.y, .55)) : mix(b, c, min(1., -n.y * 5.)); k += s * smoothstep(.93, 1., dot(n, d)); gl_FragColor = vec4(k * 1.25, 1.); }' })); e.add(dome);
    const pm = new THREE.PMREMGenerator(this.renderer), rt = pm.fromScene(e, 0.02); this.env = rt; s.environment = rt.texture; s.environmentIntensity = T.env; pm.dispose(); dome.geometry.dispose(); dome.material.dispose();
    this.renderer.toneMappingExposure = T.expo;
  }

  paint(r) { // roads, tracks, stains and soft shadows, drawn on a picture that lies on the ground
    const S = this.q.paint, R = this.paintSize = Math.max(this.w, this.h) * CELL + 16, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), k = S / R, X = v => (v + R / 2) * k, th = this.theme, blob = (x, z, rad, col, a) => { const q = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), rad * k); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(X(x - rad), X(z - rad), rad * 2 * k, rad * 2 * k); };
    const each = f => { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const p = this.pos(x, y); f(this.map[y][x], p.x, p.z, x, y); } };
    if (th === 'urban') {
      g.fillStyle = '#6d6e70'; g.fillRect(0, 0, S, S);
      each((t, x, z) => { if ('#gW'.includes(t)) { g.fillStyle = '#a5a099'; g.fillRect(X(x - 1.45), X(z - 1.45), 2.9 * k, 2.9 * k); } });
      each((t, x, z) => { if ('#gW'.includes(t)) { g.strokeStyle = 'rgba(70,66,60,.5)'; g.lineWidth = 0.03 * k; for (let i = -1.45; i <= 1.46; i += 0.58) { g.beginPath(); g.moveTo(X(x + i), X(z - 1.45)); g.lineTo(X(x + i), X(z + 1.45)); g.moveTo(X(x - 1.45), X(z + i)); g.lineTo(X(x + 1.45), X(z + i)); g.stroke(); } } });
      const mid = (this.h % 2 ? 0 : 1); g.fillStyle = 'rgba(235,225,200,.75)'; for (let i = -R / 2; i < R / 2; i += 1.6) { g.fillRect(X(i), X(mid - 0.06), 0.9 * k, 0.12 * k); g.fillRect(X(-0.06), X(i), 0.12 * k, 0.9 * k); }
      for (let i = 0; i < 7; i++) { g.fillRect(X(-3.4 + i * 1.05), X(this.h - 2.4), 0.55 * k, 1.5 * k); g.fillRect(X(-3.4 + i * 1.05), X(-this.h + 1), 0.55 * k, 1.5 * k); }
      for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(30,30,32,.5)'; g.lineWidth = (0.02 + r() * 0.03) * k; let x = (r() - 0.5) * R, z = (r() - 0.5) * R; g.beginPath(); g.moveTo(X(x), X(z)); for (let j = 0; j < 7; j++) { x += (r() - 0.5) * 1.3; z += (r() - 0.5) * 1.3; g.lineTo(X(x), X(z)); } g.stroke(); }
      for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(52,54,57,.55)'; g.save(); g.translate(X((r() - 0.5) * R), X((r() - 0.5) * R)); g.rotate(r() * 0.2); g.fillRect(0, 0, (0.8 + r() * 1.8) * k, (0.6 + r()) * k); g.restore(); }
    } else if (th === 'fortress') {
      g.fillStyle = '#5b5f66'; g.fillRect(0, 0, S, S); g.lineWidth = 0.05 * k; for (let i = -R / 2; i < R / 2; i += 2) { g.strokeStyle = 'rgba(20,22,26,.7)'; g.beginPath(); g.moveTo(X(i), 0); g.lineTo(X(i), S); g.moveTo(0, X(i)); g.lineTo(S, X(i)); g.stroke(); }
      for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '40,43,48' : '120,125,134'},${0.08 + r() * 0.12})`; g.fillRect(X(Math.floor((r() - 0.5) * R / 2) * 2), X(Math.floor((r() - 0.5) * R / 2) * 2), 2 * k, 2 * k); }
      g.strokeStyle = 'rgba(214,162,44,.75)'; g.lineWidth = 0.12 * k; g.strokeRect(X(-this.w - 0.5), X(-this.h - 0.5), (this.w * 2 + 1) * k, (this.h * 2 + 1) * k);
    }
    // tyre tracks and paths on soft ground
    const track = th === 'jungle' ? '92,70,42' : th === 'arctic' ? '150,176,200' : th === 'desert' || th === 'dusk' ? '120,82,46' : '25,25,27';
    for (let n = 0; n < (th === 'jungle' ? 5 : 3); n++) { const pts = []; let x = (r() - 0.5) * this.w, dir = (r() - 0.5) * 0.5; for (let z = -R / 2; z <= R / 2; z += 1.2) { pts.push([x, z]); x += dir + (r() - 0.5) * 0.35; dir *= 0.98; } if (th === 'jungle') { for (const [a, z] of pts) blob(a, z, 1.7, track, 0.34); continue; } for (const o of [-0.42, 0.42]) { g.setLineDash([0.12 * k, 0.07 * k]); g.lineWidth = 0.24 * k; g.strokeStyle = `rgba(${track},.28)`; g.beginPath(); pts.forEach(([a, z], i) => (i ? g.lineTo(X(a + o), X(z)) : g.moveTo(X(a + o), X(z)))); g.stroke(); g.setLineDash([]); } }
    for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * R * 0.9, z = (r() - 0.5) * R * 0.9; blob(x, z, 0.8 + r() * 0.8, '25,20,16', 0.4); }
    each((t, x, z) => { if ('#W'.includes(t)) blob(x, z, 1.75, '18,14,10', 0.55); else if ('scb'.includes(t)) blob(x, z, 1.25, '18,14,10', 0.42); else if (t === 'g') blob(x, z, 1.5, th === 'jungle' ? '30,52,18' : '40,44,24', 0.42); });
    // very faint corner marks, so that players can count squares
    g.strokeStyle = th === 'arctic' ? 'rgba(60,95,125,.42)' : th === 'fortress' ? 'rgba(170,190,215,.32)' : 'rgba(40,28,16,.34)'; g.lineWidth = 0.05 * k; const L = 0.2;
    for (let y = 0; y <= this.h; y++) for (let x = 0; x <= this.w; x++) { const a = x * CELL - this.w, z = y * CELL - this.h; g.beginPath(); g.moveTo(X(a - (x ? L : 0)), X(z)); g.lineTo(X(a + (x < this.w ? L : 0)), X(z)); g.moveTo(X(a), X(z - (y ? L : 0))); g.lineTo(X(a), X(z + (y < this.h ? L : 0))); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t;
  }

  ground(r) {
    const T = this.T, line = half => { const a = [], step = this.q.low ? 0.4 : 0.25; for (let v = 0; v <= half + 3; v += step) a.push(v); let v = a[a.length - 1], s = step; while (v < 85) { s *= 1.28; v += s; a.push(v); } return [...a.slice(1).reverse().map(n => -n), ...a]; };
    const xs = line(this.w), zs = line(this.h), pos = [], idx = [], nx = xs.length;
    for (const z of zs) for (const x of xs) pos.push(x, this.heightAt(x, z) + (this.T.weather === 'dust' ? Math.sin(x * 1.7 + Math.sin(z * 0.8)) * 0.018 : 0), z);
    for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = this.own(new THREE.MeshStandardMaterial({ roughness: 0.95 })), tex = this.paintTex = this.paint(r);
    const kind = { desert: 0, dusk: 0, jungle: 1, urban: 2, arctic: 3, fortress: 2 }[this.theme];
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uN: { value: noiseTex }, uP: { value: tex }, uA: { value: new THREE.Color(T.a) }, uB: { value: new THREE.Color(T.b) }, uR: { value: new THREE.Color(T.rock) }, uSize: { value: this.paintSize } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vWN = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; uniform sampler2D uN, uP; uniform vec3 uA, uB, uR; uniform float uSize; float gRough;')
        .replace('#include <color_fragment>', `
          vec4 n1 = texture2D(uN, vW.xz * 0.045), n2 = texture2D(uN, vW.zx * 0.21 + 0.3), n3 = texture2D(uN, vW.xz * 1.1);
          vec3 col = mix(uA, uB, smoothstep(0.3, 0.75, n1.r * 0.6 + n2.g * 0.4));
          col *= 0.82 + 0.2 * n3.b + 0.16 * n2.a;
          gRough = 0.94;
          ${kind === 0 ? 'float rip = sin((vW.x * 0.8 + vW.z * 0.35 + n2.r * 1.6) * 9.0); col *= 1.0 + rip * 0.035 * smoothstep(0.35, 0.6, n1.g);' : ''}
          ${kind === 1 ? 'col = mix(col, vec3(0.13, 0.22, 0.06), smoothstep(0.45, 0.7, n2.r * 0.55 + n3.r * 0.45) * 0.65);' : ''}
          ${kind === 3 ? 'gRough = 0.75 - 0.25 * smoothstep(0.55, 0.75, n1.b); col = mix(col, vec3(0.55, 0.72, 0.85), smoothstep(0.6, 0.8, n1.b) * 0.5);' : ''}
          vec2 puv = vW.xz / uSize + 0.5; float inside = step(max(abs(puv.x - 0.5), abs(puv.y - 0.5)), 0.5) * smoothstep(0.5, 0.44, max(abs(puv.x - 0.5), abs(puv.y - 0.5)));
          vec4 pt = texture2D(uP, puv); col = mix(col, pt.rgb ${kind === 2 ? '* (0.72 + 0.35 * n3.r + 0.25 * n2.g)' : ''}, pt.a * inside * ${kind === 2 ? '1.0' : '(0.72 + 0.4 * n3.g)'});
          ${kind === 2 ? 'float wet = smoothstep(0.62, 0.74, n1.b * 0.7 + n2.r * 0.3); col *= 1.0 - wet * 0.45; gRough = mix(0.9, 0.16, wet);' : ''}
          float steep = 1.0 - smoothstep(0.72, 0.93, normalize(vWN).y); vec3 rc = uR * (0.55 + 0.45 * n3.r + 0.3 * step(0.5, fract(vW.y * 3.2 + n2.r * 0.7)));
          col = mix(col, rc, steep); gRough = mix(gRough, 0.95, steep);
          col = mix(col, uR * 0.42, smoothstep(-0.12, -0.5, vW.y));
          diffuseColor.rgb = col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
        .replace('#include <normal_fragment_maps>', `vec2 e = vec2(0.02, 0.0); float h0 = texture2D(uN, vW.xz * 0.55).g; vec2 dg = vec2(texture2D(uN, (vW.xz + e.xy) * 0.55).g - h0, texture2D(uN, (vW.xz + e.yx) * 0.55).g - h0) * ${kind === 2 ? '1.2' : '3.0'}; normal = normalize(normal - (viewMatrix * vec4(dg.x, 0.0, dg.y, 0.0)).xyz);`);
    };
    m.customProgramCacheKey = () => 'ground' + kind;
    this.floor = this.mesh(g, m, false); this.floor.name = 'floor';
  }

  water() {
    const pos = [], idx = []; const quad = (x0, z0, x1, z1) => { const o = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z0, x0, 0, z1, x1, 0, z1); idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); };
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.map[y][x] === '~') { const p = this.pos(x, y), f = 80; quad(x === 0 ? -f : p.x - 1, y === 0 ? -f : p.z - 1, x === this.w - 1 ? f : p.x + 1, y === this.h - 1 ? f : p.z + 1); }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
    const m = this.own(new THREE.MeshStandardMaterial({ color: this.T.water, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.86 })), u = m.userData.u = { uTime: { value: 0 }, uN: { value: noiseTex } };
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float uTime; uniform sampler2D uN; float wv(vec2 p){ return texture2D(uN, p * .16 + vec2(uTime * .02, uTime * .006)).r + texture2D(uN, p * .31 - vec2(uTime * .012, -uTime * .017)).g; }').replace('#include <color_fragment>', '#include <color_fragment>\nfloat w0 = wv(vW.xz); diffuseColor.rgb *= 0.75 + 0.35 * w0; diffuseColor.rgb += smoothstep(1.32, 1.5, w0) * 0.35;').replace('#include <normal_fragment_maps>', 'float ww = wv(vW.xz); vec2 wd = vec2(wv(vW.xz + vec2(.06, 0.)) - ww, wv(vW.xz + vec2(0., .06)) - ww) * 2.2; normal = normalize(normal - (viewMatrix * vec4(wd.x, 0., wd.y, 0.)).xyz);'); };
    m.customProgramCacheKey = () => 'water';
    const w = this.mesh(g, m, false); w.position.y = -0.3; this.waterMat = m;
  }

  scenery(r) {
    const th = this.theme, L = P.LOOK[th], still = new Build(), leafy = new Build(), is = (x, y, t) => this.type(x, y) === t, used = new Set(), join = th === 'urban' || th === 'fortress';
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const t = this.map[y][x], p = this.pos(x, y);
      if (t === '#' && !used.has(x + ',' + y)) {
        let cw = 1, cd = 1; const ok = (a, b) => is(a, b, '#') && !used.has(a + ',' + b);
        if (join) { while (ok(x + cw, y)) cw++; while ([...Array(cw).keys()].every(i => ok(x + i, y + cd))) cd++; }
        for (let j = 0; j < cd; j++) for (let i = 0; i < cw; i++) used.add((x + i) + ',' + (y + j));
        const m = still.mark; P.solid(still, th, r, cw, cd); still.move(m, new THREE.Matrix4().makeTranslation(p.x + cw - 1, 0, p.z + cd - 1));
      }
      if (t === 'g') { const m = leafy.mark; P.bush(leafy, L, r, th); leafy.move(m, new THREE.Matrix4().makeTranslation(p.x, 0, p.z)); }
      if ('Wscb'.includes(t)) {
        const b = new Build(); if (t === 's') P.sandbags(b, L, r, th); if (t === 'c') P.crates(b, L, r); if (t === 'b') P.barrel(b, r);
        if (t === 'W') P.brickWall(b, L, r, is(x - 1, y, 'W') || is(x + 1, y, 'W') || is(x - 1, y, '#') || is(x + 1, y, '#') || !(is(x, y - 1, 'W') || is(x, y + 1, 'W')), th);
        const m = this.mesh(b.merge()); m.position.copy(p); this.props.set(x + ',' + y, m);
      }
      // small stones and grass so that open ground is not empty
      if (t === '.' || t === '^') for (let i = 0; i < 2; i++) if (r() < 0.45) { const a = r() * 6.28, d = 0.82 + r() * 0.12, sx = p.x + Math.sin(a) * d, sz = p.z + Math.cos(a) * d, s = 0.05 + r() * 0.09; if (th === 'jungle' || (th === 'desert' && r() < 0.3)) { for (let q = 0; q < 5; q++) { const an = r() * 6; leafy.add(new THREE.ConeGeometry(0.018, 0.28 + r() * 0.2, 3), L.leaf, 'leaf', new THREE.Matrix4().makeTranslation(sx + Math.sin(an) * 0.07, this.heightAt(sx, sz) + 0.12, sz + Math.cos(an) * 0.07)); } } else still.rock(sx, this.heightAt(sx, sz) + s * 0.3, sz, s, s * 0.7, s, L.rock, r, { detail: 0 }); }
    }
    this.outside(r, still, leafy);
    if (still.parts.length) this.mesh(still.merge()); if (leafy.parts.length) this.mesh(leafy.merge(), this.leafMat);
    if (this.level.goal === 'reach') { const H = P.helicopter(), g = new THREE.Group(), z = this.pos(...this.level.zone[0]); const a = new THREE.Mesh(H.body, this.mat), b = this.rotor = new THREE.Mesh(H.rotor, this.mat); a.castShadow = b.castShadow = a.receiveShadow = true; b.position.set(0, 2.28, 0.3); g.add(a, b); g.position.set(this.w + 3.4, this.heightAt(this.w + 3.4, z.z), z.z + 0.6); g.rotation.y = -0.9; g.scale.setScalar(1.25); this.root.add(g); }
    if (this.T.night) for (const [x, z] of [[-1, -1], [1, 1], [1, -1], [-1, 1]]) { const l = new THREE.PointLight(0xff8a4a, 60, 17, 1.7); l.position.set(x * (this.w - 1.5), 3.2, z * (this.h - 1.5)); this.root.add(l); }
  }

  outside(r, still, leafy) { // the land around the battlefield
    const th = this.theme, L = P.LOOK[th], W = this.w, H = this.h, put = (b, f, x, z, ry, s = 1) => { const m = b.mark; f(); b.move(m, new THREE.Matrix4().compose(new THREE.Vector3(x, this.heightAt(x, z) - 0.06, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s))); };
    const heli = this.level.goal === 'reach' ? [W + 3.4, this.pos(...this.level.zone[0]).z] : null, n = Math.round({ desert: 60, dusk: 60, jungle: 130, urban: 46, arctic: 90, fortress: 40 }[th] * this.q.scenery);
    if (th === 'urban') { // streets of houses
      const house = (...q) => { const m = still.mark, b = new THREE.Box3(); put(...q); for (const { geo } of still.parts.slice(m)) { geo.computeBoundingBox(); b.union(geo.boundingBox); } this.tall.push(b); }; // the camera stays above these
      for (const s of [-1, 1]) for (let k = 0; k < 2; k++) for (let i = -4; i <= 4; i++) { const h = () => 2.4 + r() * 2.6 + k * 2.2, a = i * 5.2 + (r() - 0.5), off = 4.4 + k * 7.5; house(still, () => P.building(still, r, 3.6 + r(), 3.8 + r(), h(), L), a, s * (H + off + 1.6), 0); if (Math.abs(i) < 4) house(still, () => P.building(still, r, 3.6 + r(), 3.8 + r(), h(), L), s * (W + off + 1.6), a, 0); }
      for (let i = 0; i < 9; i++) { const s = r() < 0.5 ? -1 : 1, v = (r() - 0.5) * 2; r() < 0.5 ? put(still, () => P.wreck(still, r), s * (W + 1.5), v * H, 0, 1.2) : put(still, () => P.wreck(still, r), v * W, s * (H + 1.5), 0, 1.2); }
      return;
    }
    if (th === 'fortress') for (const s of [-1, 1]) for (let i = -W - 8; i <= W + 8; i += 4) { for (const [x, z, a] of [[i, s * (H + 5), 0], [s * (W + 5), i, Math.PI / 2]]) put(still, () => { still.box(0, 1.5, 0, 4.1, 3, 0.9, 0x5f646d, 'stone', null, 0.03); still.box(0, 3.1, 0, 4.1, 0.24, 1.2, 0x4c5058, 'stone', null, 0); for (const q of [-1.4, 0, 1.4]) still.box(q, 3.42, 0.4, 0.8, 0.5, 0.25, 0x5f646d, 'stone', null, 0); if ((i / 4) % 2 === 0) still.box(0, 2.3, 0.5 * (z > 0 || x > 0 ? -1 : 1), 0.5, 0.12, 0.12, 0xff7a3a, 'lamp', null, 0); }, x, z, a); }
    for (let i = 0; i < n; i++) {
      const a = r() * 6.28, d = 2.6 + Math.pow(r(), 1.4) * 34, x = Math.sin(a) * (W + d), z = Math.cos(a) * (H + d); if (this.heightAt(x, z) < -0.25 || (heli && Math.hypot(x - heli[0], z - heli[1]) < 5)) continue;
      const near = d < 7, s = near ? 0.75 : 0.95 + r() * 0.8, k = r(), ry = r() * 6;
      if (th === 'desert' || th === 'dusk') { if (k < 0.45) put(still, () => still.rock(0, 0.4, 0, 1.2 + r(), 1 + r() * 1.4, 1.1 + r(), L.rock, r, { layers: 4, flat: 0.6 }), x, z, ry, near ? 0.6 : 1 + r() * 1.4); else if (k < 0.8) put(leafy, () => P.palm(leafy, r, 2.6 + r() * 1.4), x, z, ry, s); else put(leafy, () => P.bush(leafy, L, r, th, true), x, z, ry, 1); }
      else if (th === 'jungle') { if (k < 0.62) put(leafy, () => P.jungleTree(leafy, r, near ? 1.9 : 3 + r() * 1.6, !near), x, z, ry, near ? 0.7 : s * 0.85); else if (k < 0.78) put(leafy, () => P.palm(leafy, r, 2.8 + r()), x, z, ry, s); else if (k < 0.92) put(leafy, () => P.bush(leafy, L, r, th, true), x, z, ry, 1.2); else put(still, () => still.rock(0, 0.3, 0, 1, 0.8, 1, L.rock, r), x, z, ry, 1 + r()); }
      else if (th === 'arctic') { if (k < 0.68) put(leafy, () => P.pine(leafy, r, 2.6 + r() * 1.8), x, z, ry, s); else put(still, () => { still.rock(0, 0.4, 0, 1.2, 1.4, 1.1, L.rock, r, { layers: 3 }); still.rock(0, 1.3, 0, 0.9, 0.45, 0.85, 0xf4f9fc, r, { mat: 'cloth' }); }, x, z, ry, near ? 0.6 : 0.9 + r() * 1.4); }
      else if (d < 4) { if (k < 0.5) put(still, () => P.crates(still, L, r), x, z, ry, 0.9); else put(still, () => P.sandbags(still, L, r, th), x, z, ry, 1); }
    }
  }

  weather(r) {
    const k = this.T.weather, n = Math.round({ dust: 260, spores: 260, ash: 160, snow: 900, embers: 260 }[k] * this.q.scenery), p = new Float32Array(n * 3), s = new Float32Array(n), R = Math.max(this.w, this.h) + 10;
    for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * 2 * R; p[i * 3 + 1] = r() * 14; p[i * 3 + 2] = (r() - 0.5) * 2 * R; s[i] = r(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
    const C = { dust: [0xfff0cc, 0.4, 0.07, [1.6, 0.05, 0.4]], spores: [0xf4ffb0, 0.75, 0.06, [0.25, 0.12, 0.2]], ash: [0xffffff, 0.35, 0.05, [0.5, -0.25, 0.2]], snow: [0xffffff, 0.9, 0.085, [0.9, -1.5, 0.35]], embers: [0xff9a4a, 1, 0.055, [0.4, 0.7, 0.2]] }[k];
    const m = this.wx = this.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: k === 'embers' || k === 'spores' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(C[0]) }, o: { value: C[1] }, z: { value: C[2] }, v: { value: new THREE.Vector3(...C[3]) }, R: { value: R }, px: { value: 900 } },
      vertexShader: 'attribute float s; uniform float t, z, R, px; uniform vec3 v; varying float a; void main(){ vec3 p = position + v * t * (.6 + s * .8); p.x = mod(p.x + R, 2. * R) - R; p.z = mod(p.z + R, 2. * R) - R; p.y = mod(p.y, 14.); p.x += sin(t * .9 + s * 40.) * .35; p.z += cos(t * .7 + s * 60.) * .35; a = smoothstep(0., 1.5, p.y) * smoothstep(14., 11., p.y) * (.5 + .5 * sin(t * (1. + s * 2.) + s * 90.) * .6 + .2); vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = z * (.6 + s) * px / -q.z; }',
      fragmentShader: 'uniform vec3 c; uniform float o; varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c, smoothstep(.5, .1, d) * a * o); }' }));
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; this.root.add(pts);
  }

  zone(cells) {
    const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), a = this.pos(Math.min(...xs), Math.min(...ys)), b = this.pos(Math.max(...xs), Math.max(...ys)), w = b.x - a.x + 2, d = b.z - a.z + 2;
    const m = this.zoneMat = this.own(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform float t; void main(){ float s = .75 + .25 * sin(t * 3.); gl_FragColor = vec4(vec3(.15, 1., .42) * s, pow(clamp(1. - u.y, 0., 1.), 2.2) * (.5 + .25 * step(.5, fract(u.x * 14. - t * .3)))); }' }));
    for (const [x, z, l, ry] of [[(a.x + b.x) / 2, a.z - 1, w, 0], [(a.x + b.x) / 2, b.z + 1, w, 0], [a.x - 1, (a.z + b.z) / 2, d, Math.PI / 2], [b.x + 1, (a.z + b.z) / 2, d, Math.PI / 2]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, 1.1), m); q.position.set(x, 0.58, z); q.rotation.y = ry; this.root.add(q); }
  }
  addBox(p) { const m = this.mesh(P.supplyBox(p.kind)); m.position.copy(this.pos(p.x, p.y)); m.position.y += 0.1; m.userData.y = m.position.y; this.boxes.set(p.x + ',' + p.y, m); }
  takeBox(x, y) { const m = this.boxes.get(x + ',' + y); if (m) { this.root.remove(m); m.geometry.dispose(); this.boxes.delete(x + ',' + y); } }
  breakProp(x, y) { const k = x + ',' + y, m = this.props.get(k); this.map[y][x] = '.'; if (m) { this.root.remove(m); m.geometry.dispose(); this.props.delete(k); } }

  update(dt) {
    const t = (this.time += dt); if (!this.map) return;
    this.leafMat.userData.u.uTime.value = t; this.wx.uniforms.t.value = t; if (this.waterMat) this.waterMat.userData.u.uTime.value = t; if (this.zoneMat) this.zoneMat.uniforms.t.value = t; if (this.rotor) this.rotor.rotation.y += dt * 9;
    for (const m of this.boxes.values()) { m.rotation.y += dt * 0.8; m.position.y = m.userData.y + Math.sin(t * 2.2) * 0.07 + 0.07; }
  }
  clear() {
    this.root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isLight && o.shadow?.map) o.shadow.dispose(); }); this.root.clear(); (this.mats || []).forEach(m => m.dispose()); this.paintTex?.dispose(); this.env?.dispose(); this.waterMat = this.zoneMat = this.rotor = this.map = null;
  }
}
