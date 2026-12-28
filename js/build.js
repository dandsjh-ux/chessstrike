// Tools for making models out of simple shapes. Every model uses one shared material:
// colour, metalness, roughness and glow are stored in the vertices, so a whole soldier is only a few draw calls.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const MAT = { cloth: [0, 0.95, 0], gear: [0, 0.82, 0], rubber: [0, 0.6, 0], metal: [0.7, 0.42, 0], steel: [0.85, 0.3, 0], brass: [0.95, 0.32, 0], skin: [0, 0.55, 0], glass: [0.5, 0.08, 0], glow: [0, 0.4, 1.7], lamp: [0, 0.4, 5], stone: [0, 0.95, 0], leaf: [0, 0.8, 0], paint: [0.35, 0.5, 0] };
const V = (a) => new THREE.Vector3(...a), UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Color();

export class Build {
  constructor() { this.parts = []; this.count = 0; }
  add(geo, color, mat = 'cloth', m4) {
    if (m4) geo.applyMatrix4(m4);
    this.parts.push({ geo, color, mre: MAT[mat] || mat });
    return geo;
  }
  box(x, y, z, w, h, d, color, mat, rot, r = 0.18) {
    const g = r ? new RoundedBoxGeometry(w, h, d, 1, Math.min(w, h, d) * r) : new THREE.BoxGeometry(w, h, d);
    return this.add(g, color, mat, new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), V([1, 1, 1])));
  }
  ball(x, y, z, rx, ry, rz, color, mat, o = {}) {
    const g = new THREE.SphereGeometry(1, o.seg || 14, o.rows || 10, 0, Math.PI * 2, o.from || 0, o.len || Math.PI);
    return this.add(g, color, mat, new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), V([rx, ry, rz])));
  }
  // a tapered tube between two points; folds adds cloth wrinkles
  tube(a, b, r1, r2, color, mat, o = {}) {
    const A = V(a), B = V(b), d = B.clone().sub(A), len = d.length(), rows = o.folds ? 9 : 1;
    const g = new THREE.CylinderGeometry(r2, r1, len, o.seg || 10, rows, !!o.open);
    if (o.folds) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), an = Math.atan2(z, x), k = 1 + o.folds * Math.sin(y * 58 + an * 2 + (o.seed || 0)) * (0.5 + 0.5 * Math.sin(an + y * 9)); p.setX(i, x * k); p.setZ(i, z * k); } g.computeVertexNormals(); }
    if (o.flat) g.scale(1, 1, o.flat);
    return this.add(g, color, mat, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V([1, 1, 1])));
  }
  limb(a, b, r1, r2, color, mat, folds = 0.05, seed = 0) { this.tube(a, b, r1, r2, color, mat, { folds, seed }); this.ball(...a, r1, r1, r1, color, mat, { seg: 10, rows: 7 }); this.ball(...b, r2, r2, r2, color, mat, { seg: 10, rows: 7 }); }
  ring(x, y, z, R, r, color, mat, o = {}) {
    const g = new THREE.TorusGeometry(R, r, o.sides || 6, o.seg || 22, o.arc || Math.PI * 2);
    g.rotateX(Math.PI / 2); g.scale(o.sx || 1, o.sy || 1, o.sz || 1);
    return this.add(g, color, mat, new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.rot || [0, 0, 0]))), V([1, 1, 1])));
  }
  lathe(pts, color, mat, seg = 40, m4) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), color, mat, m4); }
  surf(nu, nv, f, color, mat, both = true) {
    const pos = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    this.add(g, color, mat);
    if (both) { const h = g.clone(); h.setIndex(idx.slice().reverse()); h.computeVertexNormals(); this.add(h, color, mat); }
    return g;
  }
  rock(x, y, z, sx, sy, sz, color, rnd, o = {}) {
    const g = o.mat === 'leaf' || o.mat === 'cloth' ? new THREE.SphereGeometry(1, 13, 9) : new THREE.IcosahedronGeometry(1, o.detail ?? 2), p = g.attributes.position, a = rnd() * 9, b = rnd() * 9, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = Math.sin(v.x * 2.3 + a) * Math.cos(v.y * 2.9 + b) * 0.2 + Math.sin(v.z * 4.7 + a + v.y * 3) * 0.1 + Math.sin(v.x * 9 + v.z * 7 + b) * (o.mat === 'leaf' ? 0.09 : 0.035);
      v.multiplyScalar(1 + n); if (o.layers) v.y = v.y * 0.85 + Math.round(v.y * o.layers) / o.layers * 0.15 + 0; if (o.flat && v.y > o.flat) v.y = o.flat + (v.y - o.flat) * 0.15;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return this.add(g, color, o.mat || 'stone', new THREE.Matrix4().compose(V([x, y, z]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rnd() * 6.3, 0)), V([sx, sy, sz])));
  }
  move(from, m4) { for (let i = from; i < this.parts.length; i++) this.parts[i].geo.applyMatrix4(m4); return this; }
  get mark() { return this.parts.length; }

  merge() {
    let nv = 0, ni = 0;
    for (const { geo } of this.parts) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), mre = new Float32Array(nv * 3), idx = new Uint32Array(ni);
    let v = 0, q = 0;
    for (const { geo, color, mre: m } of this.parts) {
      const p = geo.attributes.position, n = geo.attributes.normal, c = tmp.set(color);
      pos.set(p.array.subarray(0, p.count * 3), v * 3); nor.set(n.array.subarray(0, p.count * 3), v * 3);
      // a missing normal would become a broken pixel, and the glow would spread it over the whole screen
      for (let i = v * 3; i < (v + p.count) * 3; i += 3) if (!(nor[i] * nor[i] + nor[i + 1] * nor[i + 1] + nor[i + 2] * nor[i + 2] > 0.01)) { nor[i] = 0; nor[i + 1] = 1; nor[i + 2] = 0; }
      for (let i = 0; i < p.count; i++) { col[(v + i) * 3] = c.r; col[(v + i) * 3 + 1] = c.g; col[(v + i) * 3 + 2] = c.b; mre[(v + i) * 3] = m[0]; mre[(v + i) * 3 + 1] = m[1]; mre[(v + i) * 3 + 2] = m[2]; }
      if (geo.index) for (let i = 0; i < geo.index.count; i++) idx[q++] = geo.index.array[i] + v; else for (let i = 0; i < p.count; i++) idx[q++] = v + i;
      v += p.count; geo.dispose();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mre', new THREE.BufferAttribute(mre, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1)); this.parts = [];
    return g;
  }
}

// A small picture of tiling noise, used by every shader for dirt and detail
export const noiseTex = (() => {
  const n = 128, d = new Uint8Array(n * n * 4), grid = (s, f) => { const r = []; let a = s; for (let i = 0; i < f * f; i++) { a = (a * 16807) % 2147483647; r.push(a / 2147483647); } return (x, y) => { x *= f; y *= f; const X = Math.floor(x), Y = Math.floor(y), u = x - X, v = y - Y, k = u * u * (3 - 2 * u), l = v * v * (3 - 2 * v), g = (i, j) => r[(((j % f) + f) % f) * f + (((i % f) + f) % f)]; return (g(X, Y) * (1 - k) + g(X + 1, Y) * k) * (1 - l) + (g(X, Y + 1) * (1 - k) + g(X + 1, Y + 1) * k) * l; }; };
  const L = [0, 1, 2, 3].map(c => [3, 7, 13, 29, 61].map((f, i) => grid(77 + c * 131 + i * 17, f)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { let v = 0, a = 0.5; const q = L[(c + 1) % 4], X = x / n + (q[1](x / n, y / n) - 0.5) * 0.16, Y = y / n + (q[1](y / n, x / n) - 0.5) * 0.16; for (const f of L[c]) { v += f(X + 1, Y + 1) * a; a *= 0.55; } d[(y * n + x) * 4 + c] = Math.max(0, Math.min(255, (v - 0.12) * 330)); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
})();

// dirt: how strong the stains are. rim: coloured light on the edges that shows the team.
export function modelMaterial({ dirt = 0.5, rim = 0x000000, rimPower = 0, sway = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true });
  m.userData.u = { uNoise: { value: noiseTex }, uDirt: { value: dirt }, uRim: { value: new THREE.Color(rim) }, uRimP: { value: rimPower }, uFlash: { value: 0 }, uTime: { value: 0 }, uSway: { value: sway }, uFade: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 mre; varying vec3 vMre; varying vec3 vObj; varying vec3 vObjN; uniform float uTime, uSway;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMre = mre; vObj = position; vObjN = normal;\nif (uSway > 0.0) { float k = max(0.0, position.y - 0.3) * uSway; transformed.x += sin(uTime * 1.3 + position.x * 0.7 + position.z) * k; transformed.z += cos(uTime * 1.1 + position.z * 0.6) * k * 0.7; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMre; varying vec3 vObj; varying vec3 vObjN; uniform sampler2D uNoise; uniform float uDirt, uRimP, uFlash; uniform vec3 uRim;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vObjN) + 0.0001; an /= an.x + an.y + an.z;
        vec4 nA = texture2D(uNoise, vObj.zy * 0.9) * an.x + texture2D(uNoise, vObj.xz * 0.9) * an.y + texture2D(uNoise, vObj.xy * 0.9) * an.z;
        vec4 nB = texture2D(uNoise, vObj.zy * 5.0) * an.x + texture2D(uNoise, vObj.xz * 5.0) * an.y + texture2D(uNoise, vObj.xy * 5.0) * an.z;
        diffuseColor.rgb *= 1.0 + uDirt * ((nA.r - 0.5) * 0.9 + (nB.g - 0.5) * 0.8);
        float worn = smoothstep(0.62, 0.8, nB.b * 0.55 + nA.b * 0.5) * vMre.x;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 + 0.03, worn * uDirt);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vMre.y + (nB.r - 0.5) * 0.35 * uDirt, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMre.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vMre.z;')
      .replace('#include <opaque_fragment>', `float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.6);
        outgoingLight += uRim * fres * uRimP; outgoingLight = mix(outgoingLight, vec3(2.4, 1.9, 1.5), uFlash);
        outgoingLight = clamp(outgoingLight, 0.0, 40.0); if (!(outgoingLight.r + outgoingLight.g + outgoingLight.b >= 0.0)) outgoingLight = vec3(0.05);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'cs-model';
  return m;
}
