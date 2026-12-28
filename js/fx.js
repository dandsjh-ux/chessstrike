// Effects: muzzle flashes, bullets, explosions, smoke, flying pieces, burn marks and the coloured squares on the ground.
import * as THREE from 'three';
import { jet } from './props.js';
import { modelMaterial } from './build.js';

const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

class Particles {
  constructor(scene, max, additive) {
    this.max = max; this.list = []; this.a = new Float32Array(max * 4); this.b = new Float32Array(max * 4);
    const g = this.g = quad(); g.setAttribute('ia', this.ia = new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('ib', this.ib = new THREE.InstancedBufferAttribute(this.b, 4).setUsage(THREE.DynamicDrawUsage)); this.r = new Float32Array(max); g.setAttribute('ir', this.ir = new THREE.InstancedBufferAttribute(this.r, 1).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec4 ia, ib; attribute float ir; varying vec4 c; varying vec2 u; varying float s; void main(){ u = position.xy; c = ib; s = ir; vec4 q = modelViewMatrix * vec4(ia.xyz, 1.); float a = ir; q.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * ia.w; gl_Position = projectionMatrix * q; }',
      fragmentShader: additive ? 'varying vec4 c; varying vec2 u; void main(){ float d = max(0., 1. - length(u)); gl_FragColor = vec4(c.rgb * c.a * d * d * 2.2, 1.); }'
        : 'varying vec4 c; varying vec2 u; varying float s; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main(){ float k = n(u * 2.4 + s * 3.) * .6 + n(u * 5. + s * 7.) * .4; float d = 1. - length(u) - k * .38; gl_FragColor = vec4(c.rgb * (.72 + .5 * k + u.y * .12), smoothstep(0., .42, d) * c.a); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5; scene.add(this.mesh);
  }
  add(o) { if (this.list.length < this.max) this.list.push({ vx: 0, vy: 0, vz: 0, g: 0, drag: 0, s0: 0.3, s1: 0.3, a: 1, rot: Math.random() * 6, spin: 0, t: 0, wait: 0, ...o }); }
  update(dt) {
    let n = 0; const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; if (p.wait > 0) { p.wait -= dt; L[n] = p; this.a.fill(0, n * 4, n * 4 + 4); this.b.fill(0, n * 4, n * 4 + 4); n++; continue; }
      p.t += dt; if (p.t >= p.life) continue;
      const k = p.t / p.life, d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -0.4; }
      p.rot += p.spin * dt; const e = 1 - (1 - k) * (1 - k), c = p.c, c2 = p.c2 || c, o = n * 4;
      this.a[o] = p.x; this.a[o + 1] = p.y; this.a[o + 2] = p.z; this.a[o + 3] = p.s0 + (p.s1 - p.s0) * e; this.b[o] = c[0] + (c2[0] - c[0]) * k; this.b[o + 1] = c[1] + (c2[1] - c[1]) * k; this.b[o + 2] = c[2] + (c2[2] - c[2]) * k; this.b[o + 3] = p.a * (k < 0.12 ? k / 0.12 : 1) * (1 - k) ** (p.fade || 1); this.r[n] = p.rot; L[n++] = p;
    }
    L.length = n; this.g.instanceCount = n; this.ia.needsUpdate = this.ib.needsUpdate = this.ir.needsUpdate = true;
  }
}

const rnd = (a, b) => a + Math.random() * (b - a);
const TILE = { move: [0.0, 0.34, 0.95], shoot: [0.95, 0.025, 0.01], ability: [1, 0.42, 0.02], pick: [1, 0.9, 0.35], danger: [0.75, 0.01, 0.05], sel: [1, 1, 1], blast: [1, 0.16, 0.01], heal: [0.05, 0.75, 0.15] };

export class FX {
  constructor(scene, world) {
    this.scene = scene; this.world = world; this.fire = new Particles(scene, 900, true); this.smoke = new Particles(scene, 420, false); this.jobs = []; this.shakeAmt = 0;
    this.light = [0, 1].map(() => { const l = new THREE.PointLight(0xffa050, 0, 16, 1.6); scene.add(l); return l; }); this.li = 0;
    // flying pieces
    const dg = new THREE.BoxGeometry(1, 1, 1); this.bits = []; this.bitMesh = new THREE.InstancedMesh(dg, new THREE.MeshStandardMaterial({ roughness: 0.9 }), 260); this.bitMesh.castShadow = true; this.bitMesh.count = 0; this.bitMesh.frustumCulled = false; this.bitMesh.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(this.bitMesh);
    // bullets
    this.trMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4, 1.8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); this.trGeo = new THREE.BoxGeometry(1, 1, 1);
    // burn marks
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, d = Math.random() ** 1.6 * 50, r = 7 + Math.random() * 17, q = g.createRadialGradient(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 0, 64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r); q.addColorStop(0, 'rgba(12,9,7,.3)'); q.addColorStop(1, 'rgba(12,9,7,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
    this.burnMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); this.burnGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.burns = [];
    // coloured squares
    const tg = new THREE.InstancedBufferGeometry(), pg = new THREE.PlaneGeometry(1.84, 1.84).rotateX(-Math.PI / 2); tg.index = pg.index; tg.attributes.position = pg.attributes.position; tg.attributes.uv = pg.attributes.uv; this.tmax = 340; this.tp = new THREE.InstancedBufferAttribute(new Float32Array(this.tmax * 4), 4); this.tc = new THREE.InstancedBufferAttribute(new Float32Array(this.tmax * 4), 4); tg.setAttribute('tp', this.tp); tg.setAttribute('tc', this.tc); tg.instanceCount = 0;
    this.tileMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, uniforms: { t: { value: 0 } }, vertexShader: 'attribute vec4 tp, tc; varying vec4 c; varying vec2 u; varying float w; uniform float t; void main(){ u = uv * 2. - 1.; c = tc; w = tp.w; float k = clamp((t - tp.w) * 5., 0., 1.); k = 1. - (1. - k) * (1. - k); gl_Position = projectionMatrix * modelViewMatrix * vec4(position * (.4 + .6 * k) + tp.xyz, 1.); }',
      fragmentShader: 'varying vec4 c; varying vec2 u; uniform float t; void main(){ vec2 q = abs(u); float r = length(max(q - .72, 0.)) - .24; float edge = smoothstep(.05, .0, abs(r + .035)); float fill = smoothstep(.0, -.05, r); float corner = step(.42, min(q.x, q.y)); float p = .82 + .18 * sin(t * 4. + u.x * 2.); float a = c.a > 1.5 ? max(edge, fill * .16) : c.a > .75 ? max(edge * (.55 + .45 * corner), fill * .74) * p : fill * .45; gl_FragColor = vec4(c.rgb * (1. + edge * .9), a); }' });
    this.tiles = new THREE.Mesh(tg, this.tileMat); this.tiles.frustumCulled = false; this.tiles.renderOrder = 2; scene.add(this.tiles); this.time = 0;
    // arrow used by the tutorial
    const ar = new THREE.Shape(); ar.moveTo(0, 0); ar.lineTo(0.5, 0.62); ar.lineTo(0.2, 0.62); ar.lineTo(0.2, 1.3); ar.lineTo(-0.2, 1.3); ar.lineTo(-0.2, 0.62); ar.lineTo(-0.5, 0.62); ar.closePath(); this.arrow = new THREE.Mesh(new THREE.ExtrudeGeometry(ar, { depth: 0.2, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }).translate(0, 0, -0.1), new THREE.MeshStandardMaterial({ color: 0xffc62e, emissive: 0xffa800, emissiveIntensity: 0.9 })); this.arrow.visible = false; scene.add(this.arrow);
    this.jet = new THREE.Mesh(jet(), modelMaterial({ dirt: 0.5 })); this.jet.castShadow = true; this.jet.visible = false; this.jet.frustumCulled = false; scene.add(this.jet);
  }
  // list of [x, y, kind, strong]
  setTiles(list) {
    let i = 0; for (const [x, y, kind, a = 1, instant] of list) { if (i >= this.tmax) break; const p = this.world.pos(x, y), c = TILE[kind]; if (this.world.type(x, y) === '~') p.y = -0.26; this.tp.setXYZW(i, p.x, p.y + 0.05, p.z, instant ? -9 : this.time); this.tc.setXYZW(i, c[0], c[1], c[2], a); i++; }
    this.tiles.geometry.instanceCount = i; this.tp.needsUpdate = this.tc.needsUpdate = true;
  }
  point(p, h = 2.9) { this.arrow.visible = !!p; if (p) { this.arrow.userData.p = p.clone(); this.arrow.userData.h = h; } }
  run(dur, f, done) { this.jobs.push({ t: 0, dur, f, done }); }
  flash(p, power, color = 0xffa050, dur = 0.12) { const l = this.light[(this.li = 1 - this.li)]; l.color.set(color); l.position.copy(p); const id = (l.userData.id = Math.random()); this.run(dur, k => { if (l.userData.id === id) l.intensity = power * (1 - k) * (1 - k); }, () => { if (l.userData.id === id) l.intensity = 0; }); }
  shake(a) { this.shakeAmt = Math.min(1.2, this.shakeAmt + a); }

  muzzle(p, dir, big = 1) {
    for (let i = 0; i < 5; i++) this.fire.add({ x: p.x + dir.x * i * 0.09 * big, y: p.y + dir.y * i * 0.09, z: p.z + dir.z * i * 0.09 * big, life: 0.07 + Math.random() * 0.03, s0: 0.24 * big * (1 - i * 0.13), s1: 0.1 * big, c: [4, 2.6, 1.1] });
    for (let i = 0; i < 3; i++) this.smoke.add({ x: p.x, y: p.y, z: p.z, vx: dir.x * rnd(0.6, 1.6), vy: rnd(0.2, 0.6), vz: dir.z * rnd(0.6, 1.6), life: rnd(0.4, 0.8), s0: 0.08, s1: 0.42 * big, a: 0.28, c: [0.75, 0.73, 0.7], drag: 3 });
    this.flash(p, 26 * big, 0xffc070, 0.09);
  }
  tracer(a, b, w = 0.035, color) {
    const d = b.clone().sub(a), len = d.length(), m = new THREE.Mesh(this.trGeo, this.trMat.clone()); if (color) m.material.color.set(...color); m.lookAt(d.normalize()); this.scene.add(m); const seg = Math.min(2.2, len * 0.6), dur = Math.max(0.05, len / 60);
    this.run(dur, k => { const h = k * (len + seg), s = Math.max(0, h - seg), e = Math.min(len, h); m.position.copy(a).addScaledVector(d, (s + e) / 2); m.scale.set(w, w, Math.max(0.01, e - s)); }, () => { this.scene.remove(m); m.material.dispose(); });
  }
  beam(a, b, color, w = 0.07, dur = 0.5) { const m = new THREE.Mesh(this.trGeo, this.trMat.clone()); m.material.color.set(...color); m.position.copy(a).lerp(b, 0.5); m.lookAt(b); const l = a.distanceTo(b); this.scene.add(m); this.run(dur, k => { m.scale.set(w * (1 - k), w * (1 - k), l); m.material.opacity = 1 - k; }, () => { this.scene.remove(m); m.material.dispose(); }); }
  sparks(p, n = 14, c = [3.5, 2, 0.8], sp = 4) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, u = Math.random(); this.fire.add({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * sp * u, vy: rnd(0.5, sp * 0.9), vz: Math.sin(a) * sp * u, g: 11, life: rnd(0.25, 0.6), s0: 0.07, s1: 0.02, c, floor: 0.03 }); } }
  puff(p, n = 6, c = [0.7, 0.62, 0.5], size = 0.7, up = 0.6, a = 0.5) { for (let i = 0; i < n; i++) { const an = Math.random() * 6.28, v = rnd(0.4, 1.6); this.smoke.add({ x: p.x, y: p.y + 0.1, z: p.z, vx: Math.cos(an) * v, vy: rnd(0.1, up), vz: Math.sin(an) * v, life: rnd(0.5, 1.1), s0: size * 0.3, s1: size, a, c, drag: 2.2, spin: rnd(-1, 1) }); } }
  debris(p, n, color, sp = 6, size = 0.16) { const c = new THREE.Color(color); for (let i = 0; i < n && this.bits.length < 260; i++) { const a = Math.random() * 6.28, v = rnd(0.3, 1) * sp; this.bits.push({ p: p.clone().add(new THREE.Vector3(rnd(-0.5, 0.5), rnd(0.1, 0.9), rnd(-0.5, 0.5))), v: new THREE.Vector3(Math.cos(a) * v * 0.7, rnd(0.4, 1) * sp, Math.sin(a) * v * 0.7), r: new THREE.Euler(rnd(0, 6), rnd(0, 6), 0), w: rnd(-9, 9), s: new THREE.Vector3(rnd(0.4, 1.3), rnd(0.4, 1), rnd(0.4, 1.3)).multiplyScalar(size), c: c.clone().multiplyScalar(rnd(0.6, 1.2)), t: rnd(1.4, 2.6) }); } }
  burn(p, size) { const m = new THREE.Mesh(this.burnGeo, this.burnMat); m.position.set(p.x, p.y + 0.03, p.z); m.scale.setScalar(size); m.rotation.y = Math.random() * 6; m.renderOrder = 1; this.scene.add(m); this.burns.push(m); if (this.burns.length > 24) this.scene.remove(this.burns.shift()); }

  explosion(p, size = 1) {
    this.flash(p.clone().setY(p.y + 1.2), 260 * size, 0xff9a40, 0.45); this.shake(0.55 * size); this.burn(p, 3.6 * size);
    for (let i = 0; i < 26; i++) { const a = Math.random() * 6.28, v = rnd(0.5, 4) * size; this.fire.add({ x: p.x + Math.cos(a) * 0.2, y: p.y + rnd(0.2, 0.9), z: p.z + Math.sin(a) * 0.2, vx: Math.cos(a) * v, vy: rnd(0.6, 4.6) * size, vz: Math.sin(a) * v, drag: 3.4, life: rnd(0.28, 0.65), s0: 0.45 * size, s1: rnd(0.9, 1.5) * size, c: [3.2, 1.5, 0.45], c2: [1.2, 0.18, 0.03], a: 0.8 }); }
    for (let i = 0; i < 22; i++) { const a = Math.random() * 6.28, v = rnd(0.4, 2.8) * size; this.smoke.add({ x: p.x, y: p.y + rnd(0.2, 1), z: p.z, vx: Math.cos(a) * v, vy: rnd(0.8, 3.4) * size, vz: Math.sin(a) * v, drag: 1.7, g: -0.35, wait: rnd(0.03, 0.22), life: rnd(1.1, 2.5), s0: 0.4 * size, s1: rnd(1.2, 2.1) * size, a: 0.72, c: [0.2, 0.17, 0.15], c2: [0.42, 0.39, 0.36], spin: rnd(-0.8, 0.8) }); }
    for (let i = 0; i < 18; i++) { const a = i / 18 * 6.28; this.smoke.add({ x: p.x, y: p.y + 0.15, z: p.z, vx: Math.cos(a) * 7 * size, vy: 0.2, vz: Math.sin(a) * 7 * size, drag: 4.5, life: 0.8, s0: 0.25, s1: 0.95 * size, a: 0.42, c: [0.62, 0.54, 0.44] }); }
    this.sparks(p.clone().setY(p.y + 0.5), 34, [4, 2, 0.6], 9 * size); this.debris(p, 16, 0x4a4038, 7 * size, 0.13);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.9, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); ring.position.set(p.x, p.y + 0.12, p.z); this.scene.add(ring);
    this.run(0.38, k => { ring.scale.setScalar(0.3 + 3.4 * size * (1 - (1 - k) ** 2)); ring.material.opacity = 0.75 * (1 - k); }, () => { this.scene.remove(ring); ring.geometry.dispose(); ring.material.dispose(); });
  }
  aura(p, c, n = 18, h = 1.8) { for (let i = 0; i < n; i++) { const a = i / n * 6.28; this.fire.add({ x: p.x + Math.cos(a) * 0.8, y: p.y + rnd(0, 0.4), z: p.z + Math.sin(a) * 0.8, vy: rnd(0.8, h), life: rnd(0.5, 1), s0: 0.13, s1: 0.03, c }); } }
  bomb(from, to, dur) { return new Promise(ok => { const m = new THREE.Mesh(this.trGeo, new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.5 })); m.scale.set(0.16, 0.16, 0.5); m.castShadow = true; this.scene.add(m); const last = from.clone(); this.run(dur, k => { const p = from.clone().lerp(to, k); p.y = from.y + (to.y - from.y) * k * k; if (p.distanceToSquared(last) > 1e-6) m.lookAt(p.clone().multiplyScalar(2).sub(last)); m.position.copy(p); last.copy(p); this.smoke.add({ x: p.x, y: p.y, z: p.z, life: 0.5, s0: 0.05, s1: 0.22, a: 0.3, c: [0.8, 0.8, 0.8] }); }, () => { this.scene.remove(m); ok(); }); }); }
  lob(from, to, h, dur) { return new Promise(ok => { const m = new THREE.Mesh(this.trGeo, new THREE.MeshStandardMaterial({ color: 0x3a3d33 })); m.scale.setScalar(0.2); m.castShadow = true; this.scene.add(m); this.run(dur, k => { m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * h; m.rotation.x += 0.3; m.rotation.z += 0.2; this.fire.add({ x: m.position.x, y: m.position.y, z: m.position.z, life: 0.25, s0: 0.1, s1: 0.02, c: [2, 1, 0.4] }); }, () => { this.scene.remove(m); ok(); }); }); }
  flyby(target, dir, eye, dur = 1.7) { const j = this.jet; j.rotation.set(0, Math.atan2(dir.x, dir.z), 0); this.run(dur, k => { j.position.copy(target).addScaledVector(dir, (k - 0.42) * 95); j.position.y = 9.5 + Math.abs(k - 0.45) * 7; j.rotation.z = Math.sin(k * 5) * 0.12; j.visible = j.position.distanceTo(eye) > 9; /* closer than this, it fills the screen */ if (j.visible) for (const s of [-0.36, 0.36]) this.fire.add({ x: j.position.x - dir.x * 2.5 + dir.z * s, y: j.position.y, z: j.position.z - dir.z * 2.5 - dir.x * s, life: 0.2, s0: 0.35, s1: 0.05, c: [2.5, 1.2, 0.5] }); }, () => { j.visible = false; }); }

  update(dt) {
    this.time += dt; this.tileMat.uniforms.t.value = this.time; this.fire.update(dt); this.smoke.update(dt); this.shakeAmt = Math.max(0, this.shakeAmt - dt * 1.7);
    const J = this.jobs; this.jobs = []; for (const j of J) { j.t += dt; const k = Math.min(1, j.t / j.dur); j.f(k); if (k < 1) this.jobs.push(j); else j.done?.(); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(); let n = 0;
    this.bits = this.bits.filter(b => { b.t -= dt; if (b.t <= 0) return false; const f = this.world.map ? Math.max(-0.6, this.world.heightAt(b.p.x, b.p.z)) + b.s.y / 2 : 0; b.v.y -= 15 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < f) { b.p.y = f; b.v.y *= -0.35; b.v.x *= 0.6; b.v.z *= 0.6; b.w *= 0.5; } b.r.x += b.w * dt; b.r.z += b.w * 0.7 * dt; m.compose(b.p, q.setFromEuler(b.r), b.s.clone().multiplyScalar(Math.min(1, b.t * 2))); this.bitMesh.setMatrixAt(n, m); this.bitMesh.setColorAt(n++, b.c); return true; });
    this.bitMesh.count = n; if (n) { this.bitMesh.instanceMatrix.needsUpdate = true; this.bitMesh.instanceColor.needsUpdate = true; }
    if (this.arrow.visible) { const u = this.arrow.userData; this.arrow.position.copy(u.p); this.arrow.position.y += u.h + Math.sin(this.time * 5) * 0.16; this.arrow.rotation.y += dt * 2; }
  }
  clear() { this.fire.list.length = 0; this.smoke.list.length = 0; this.bits.length = 0; for (const j of this.jobs) { j.f(1); j.done?.(); } this.jobs = []; this.burns.forEach(b => this.scene.remove(b)); this.burns = []; this.setTiles([]); this.point(null); this.jet.visible = false; this.light.forEach(l => (l.intensity = 0)); this.shakeAmt = 0; }
}
