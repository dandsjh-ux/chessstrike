// Scenery: everything that stands on the battlefield, made from simple shapes. One square is 2 units wide.
import * as THREE from 'three';
import { Build } from './build.js';
const M4 = (x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s));
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const pick = (r, a) => a[Math.floor(r() * a.length)];

export const LOOK = {
  desert: { rock: 0xc49a66, wall: 0xcaa273, brick: 0xb98a5c, bag: 0xb8a17a, wood: 0x9a7448, leaf: 0x7d8a4a },
  dusk: { rock: 0xb07a56, wall: 0xb98862, brick: 0xa8744f, bag: 0xa58c68, wood: 0x8a6440, leaf: 0x6f7a45 },
  jungle: { rock: 0x7d8274, wall: 0x858b78, brick: 0x8a8d7a, bag: 0x7f8060, wood: 0x6f5636, leaf: 0x4f8a35 },
  urban: { rock: 0x8d8f92, wall: 0xa39a8e, brick: 0xa35a42, bag: 0x9a9078, wood: 0x8d6d47, leaf: 0x5f8048 },
  arctic: { rock: 0x9fb2c2, wall: 0xaab6c0, brick: 0x8d99a5, bag: 0xa9a894, wood: 0x7c6a55, leaf: 0x4c6b57 },
  fortress: { rock: 0x5b6068, wall: 0x6a6f78, brick: 0x666a72, bag: 0x7b7664, wood: 0x6d573d, leaf: 0x44553c },
};

// ---------------------------------------------------------------- pieces of cover
export function sandbags(b, L, r, theme) {
  const low = theme === 'urban' || theme === 'fortress';
  if (low && r() < 0.6) { // concrete road barrier
    const a = r() < 0.5 ? 0 : Math.PI / 2, m = b.mark, s = new THREE.Shape(); s.moveTo(-0.3, 0); s.lineTo(0.3, 0); s.lineTo(0.26, 0.16); s.lineTo(0.13, 0.32); s.lineTo(0.1, 0.72); s.lineTo(-0.1, 0.72); s.lineTo(-0.13, 0.32); s.lineTo(-0.26, 0.16); s.closePath();
    for (const x of [-0.45, 0.45]) b.add(new THREE.ExtrudeGeometry(s, { depth: 0.84, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), x < 0 ? 0xb9b6ae : 0xaaa79f, 'stone', M4(x - 0.42, 0, (r() - 0.5) * 0.08, Math.PI / 2));
    for (let i = 0; i < 4; i++) b.box(-0.66 + i * 0.44, 0.52, 0.12, 0.2, 0.1, 0.02, i % 2 ? 0xe8e2d2 : 0xc9502f, 'paint', [-0.05, 0, 0.5], 0); b.move(m, M4(0, 0, 0, a)); return;
  }
  if (theme === 'jungle' && r() < 0.5) { const m = b.mark; b.tube([-0.9, 0.3, 0], [0.9, 0.34, 0.05], 0.33, 0.28, 0x6b5233, 'cloth', { seg: 12, folds: 0.03 }); b.tube([0.89, 0.34, 0.05], [0.91, 0.34, 0.05], 0.24, 0.24, 0xb58f5c, 'cloth', { seg: 12 }); b.rock(-0.3, 0.52, 0.05, 0.5, 0.12, 0.3, 0x5c8a35, r, { detail: 1, mat: 'leaf' }); b.tube([0.3, 0.5, 0.1], [0.45, 0.85, 0.35], 0.07, 0.04, 0x6b5233, 'cloth', { seg: 7 }); b.move(m, M4(0, 0, 0, r() * 3)); return; }
  const m = b.mark, col = L.bag; // a curved wall of sandbags
  for (let row = 0; row < 3; row++) for (let i = 0; i < 6 - (row === 2 ? 1 : 0); i++) { const t = (i + (row % 2) * 0.5 + (row === 2 ? 0.0 : 0) - 2.7) * 0.31, bend = t * t * 0.38; b.ball(t * 0.98, 0.12 + row * 0.19, -0.18 + bend + (r() - 0.5) * 0.04, 0.18, 0.115, 0.15 - row * 0.008, shade(col, 0.86 + r() * 0.26), 'cloth', { seg: 9, rows: 7, rot: [0, -t * 0.7 + (r() - 0.5) * 0.2, (r() - 0.5) * 0.1] }); }
  if (theme === 'arctic') for (let i = 0; i < 5; i++) { const t = (i - 2) * 0.36; b.ball(t, 0.63, -0.18 + t * t * 0.38, 0.22, 0.06, 0.16, 0xf2f7fb, 'cloth', { seg: 9, rows: 5 }); }
  b.move(m, M4(0, 0, 0, Math.floor(r() * 4) * Math.PI / 2));
}
export function crates(b, L, r) {
  const crate = (x, y, z, s, ry, c) => { const m = b.mark; b.box(0, s / 2, 0, s * 0.94, s * 0.94, s * 0.94, shade(c, 0.8), 'cloth', null, 0.03); for (const q of [0, 1, 2, 3]) { const a = q * Math.PI / 2; for (const yy of [0.07, 0.93]) b.box(Math.sin(a) * s * 0.475, yy * s, Math.cos(a) * s * 0.475, s, s * 0.12, s * 0.05, c, 'cloth', [0, a, 0], 0); b.box(Math.sin(a) * s * 0.475, s / 2, Math.cos(a) * s * 0.475, s * 0.1, s * 1.05, s * 0.045, shade(c, 0.93), 'cloth', [0, a, 0.72], 0); b.box(Math.sin(a + 0.785) * s * 0.67, s / 2, Math.cos(a + 0.785) * s * 0.67, s * 0.09, s, s * 0.09, c, 'cloth', [0, a, 0], 0); } b.move(m, M4(x, y, z, ry)); };
  crate(-0.34, 0, 0.2, 0.92, 0.15, L.wood); crate(0.48, 0, -0.3, 0.72, -0.3, shade(L.wood, 1.12)); crate(-0.28, 0.92, 0.12, 0.6, 0.5, shade(L.wood, 0.92));
  b.box(0.5, 0.2, 0.52, 0.62, 0.34, 0.34, 0x59643f, 'paint', [0, 0.25, 0]); b.box(0.5, 0.38, 0.52, 0.64, 0.05, 0.36, 0x6b774c, 'paint', [0, 0.25, 0]);
}
export function barrel(b, r) {
  const one = (x, z, c, lie) => { const m = b.mark; b.tube([0, 0, 0], [0, 0.88, 0], 0.29, 0.29, c, 'paint', { seg: 20 }); for (const y of [0.02, 0.3, 0.58, 0.86]) b.ring(0, y, 0, 0.292, 0.018, shade(c, 0.8), 'paint', { seg: 20, sides: 5 }); b.tube([0, 0.44, 0], [0, 0.54, 0], 0.294, 0.294, 0xf0c33c, 'paint', { seg: 20 }); b.ball(0.13, 0.88, 0.05, 0.05, 0.03, 0.05, 0x303336, 'metal', { seg: 8, rows: 5 }); b.move(m, lie ? M4(x, 0.29, z, 0.6, 1, 0, Math.PI / 2) : M4(x, 0, z, r() * 6)); };
  one(-0.28, -0.12, 0xc23a22); one(0.34, -0.2, 0xb2331e); one(0.02, 0.42, 0xcc4426);
}
export function brickWall(b, L, r, alongX, theme) {
  const m = b.mark, h = 1.75, rows = 9, c = L.brick;
  b.box(0, h / 2 - 0.04, 0, 2.0, h - 0.1, 0.26, shade(c, 0.62), 'stone', null, 0);
  for (let y = 0; y < rows; y++) for (let i = 0; i < 6; i++) { const x = -1 + (i + 0.5 + (y % 2) * 0.5) / 6 * 2 - (y % 2 ? 0.0 : 0); if (y === rows - 1 && r() < 0.45) continue; const w = x > 0.95 ? 0.16 : 0.31; b.box(Math.min(x, 0.92), (y + 0.5) * h / rows, 0, w, h / rows - 0.03, 0.34, shade(c, 0.8 + r() * 0.42), 'stone', null, 0.08); }
  if (theme === 'arctic') b.box(0, h + 0.02, 0, 2, 0.1, 0.4, 0xf2f7fb, 'cloth', null, 0.45);
  b.box(0.3, 1.0, 0.18, 0.5, 0.34, 0.02, 0xe8b93a, 'paint', null, 0); b.box(0.3, 1.0, 0.193, 0.09, 0.22, 0.01, 0x1b1b1b, 'paint', [0, 0, 0.6], 0); b.box(0.16, 1.0, 0.193, 0.09, 0.22, 0.01, 0x1b1b1b, 'paint', [0, 0, 0.6], 0); b.box(0.44, 1.0, 0.193, 0.09, 0.22, 0.01, 0x1b1b1b, 'paint', [0, 0, 0.6], 0);
  if (!alongX) b.move(m, M4(0, 0, 0, Math.PI / 2));
}
export function bush(b, L, r, theme, wild) {
  const leaf = (x, z, n, len, up, c, w = 0.13) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r(), k = 0.75 + r() * 0.5, l = len * k; b.surf(2, 4, (u, v) => { const o = (u - 0.5) * w * Math.sin(Math.min(1, v * 1.15 + 0.12) * Math.PI) * 2; const d = v * l, y = up * k * Math.sin(v * 2.0) - v * v * 0.18; return [x + Math.sin(a) * d + Math.cos(a) * o, 0.02 + y + Math.abs(u - 0.5) * 0.08, z + Math.cos(a) * d - Math.sin(a) * o]; }, shade(c, 0.75 + r() * 0.5), 'leaf'); } };
  // most plants grow near the edge of the square, so that a soldier can stand in the middle
  const n = theme === 'desert' || theme === 'dusk' ? 10 : theme === 'arctic' ? 11 : 14;
  for (let i = 0; i < n; i++) { const a = i / n * 6.28 + r() * 0.3, d = wild ? r() * 0.8 : i % 3 ? 0.84 + r() * 0.12 : 0.3 + r() * 0.3, x = Math.sin(a) * d, z = Math.cos(a) * d; if (theme === 'arctic') { b.add(new THREE.ConeGeometry(0.27, 0.62, 7), L.leaf, 'leaf', M4(x, 0.34, z, r() * 6)); b.add(new THREE.ConeGeometry(0.2, 0.42, 7), 0xeaf2f7, 'cloth', M4(x, 0.52, z, r() * 6)); } else leaf(x, z, theme === 'jungle' ? 8 : 6, theme === 'jungle' ? 0.52 : 0.36, theme === 'jungle' ? 0.62 : 0.5, L.leaf, theme === 'jungle' ? 0.1 : 0.05); }
}

// ---------------------------------------------------------------- tall things
export function palm(b, r, h = 3.4) {
  const lean = (r() - 0.5) * 0.9, a0 = r() * 6; let p = [0, 0, 0];
  for (let i = 1; i <= 6; i++) { const t = i / 6, q = [Math.sin(a0) * lean * t * t, h * t, Math.cos(a0) * lean * t * t]; b.tube(p, q, 0.17 - t * 0.055, 0.15 - t * 0.055, shade(0x8d6c47, 0.85 + (i % 2) * 0.2), 'cloth', { seg: 8 }); p = q; }
  for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + r() * 0.3, l = 1.25 + r() * 0.4, up = 0.3 + r() * 0.4, c = shade(0x5f8a3a, 0.8 + r() * 0.4); b.surf(2, 6, (u, v) => { const w = (u - 0.5) * 0.42 * Math.sin(Math.min(1, v + 0.12) * 2.9), d = v * l; return [p[0] + Math.sin(a) * d + Math.cos(a) * w, p[1] + up * Math.sin(v * 2.2) - v * v * 0.95 - Math.abs(u - 0.5) * 0.18, p[2] + Math.cos(a) * d - Math.sin(a) * w]; }, c, 'leaf'); }
  for (let i = 0; i < 3; i++) b.ball(p[0] + Math.sin(i * 2.1) * 0.14, p[1] - 0.1, p[2] + Math.cos(i * 2.1) * 0.14, 0.1, 0.11, 0.1, 0x6b4a2a, 'cloth', { seg: 7, rows: 6 });
}
export function pine(b, r, h = 3, snow = true) {
  b.tube([0, 0, 0], [0, h * 0.4, 0], 0.15, 0.1, 0x5a4431, 'cloth', { seg: 7 });
  for (let i = 0; i < 5; i++) { const t = i / 5, R = (1 - t) * 0.95 * h / 3 + 0.14, y = h * (0.24 + t * 0.68), g = new THREE.ConeGeometry(R, h * 0.34, 11, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) { const q = 0.86 + ((k * 7) % 5) * 0.07; p.setX(k, p.getX(k) * q); p.setZ(k, p.getZ(k) * q); } g.computeVertexNormals(); b.add(g, shade(0x3f6350, 0.85 + t * 0.35), 'leaf', M4(0, y, 0, i * 1.3)); if (snow) b.add(new THREE.ConeGeometry(R * 0.72, h * 0.23, 9), 0xeef5fa, 'cloth', M4(0, y + h * 0.065, 0, i)); }
}
export function jungleTree(b, r, h = 4.2, big = true) {
  const c = 0x6d5539; b.tube([0, 0, 0], [0.1, h, 0.05], 0.3, 0.17, c, 'cloth', { seg: 10, folds: 0.05 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r() * 0.4; b.tube([Math.sin(a) * 0.72, -0.05, Math.cos(a) * 0.72], [Math.sin(a) * 0.1, 0.95, Math.cos(a) * 0.1], 0.09, 0.15, shade(c, 0.9), 'cloth', { seg: 6 }); }
  const n = big ? 8 : 5; for (let i = 0; i < n; i++) { const a = i / n * 6.28, d = i ? 0.75 + r() * 0.35 : 0; b.rock(Math.sin(a) * d, h + (r() - 0.3) * 0.6, Math.cos(a) * d, 0.75 + r() * 0.3, 0.42 + r() * 0.2, 0.75 + r() * 0.3, shade(pick(r, [0x4f8a35, 0x3f7a30, 0x6a9a3c]), 0.8 + r() * 0.35), r, { detail: 1, mat: 'leaf' }); }
  for (let i = 0; i < 4; i++) { const a = r() * 6.28, d = 0.5 + r() * 0.5; b.tube([Math.sin(a) * d, h, Math.cos(a) * d], [Math.sin(a) * d * 1.05, h - 1.1 - r(), Math.cos(a) * d * 1.05], 0.018, 0.012, 0x4d6b2c, 'leaf', { seg: 4 }); }
}
export function building(b, r, w, d, h, L, o = {}) {
  const c = o.color || pick(r, [0xb9a78f, 0xa9836a, 0x9c9a94, 0xb59a7a, 0x8f8478]), floors = Math.max(1, Math.round(h / 1.15)), dark = 0x23282e;
  b.box(0, h / 2, 0, w, h, d, c, 'stone', null, 0); b.box(0, 0.12, 0, w + 0.06, 0.24, d + 0.06, shade(c, 0.6), 'stone', null, 0);
  for (const [x, z, sx, sz] of [[0, d / 2, w, 0.1], [0, -d / 2, w, 0.1], [w / 2, 0, 0.1, d], [-w / 2, 0, 0.1, d]]) b.box(x, h + 0.09, z, sx + 0.1, 0.26, sz + 0.1, shade(c, 0.8), 'stone', null, 0);
  for (const [rot, W, D] of [[0, w, d], [Math.PI / 2, d, w], [Math.PI, w, d], [-Math.PI / 2, d, w]]) {
    const m = b.mark, n = Math.max(1, Math.round(W / 0.85));
    for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * W - W / 2, y = (f + 0.55) * h / floors, lit = r() < (o.lit ?? 0.08); if (r() < 0.08) continue; b.box(x, y, D / 2 + 0.005, 0.44, 0.6, 0.05, shade(c, 0.72), 'stone', null, 0); b.box(x, y, D / 2 + 0.02, 0.34, 0.5, 0.04, lit ? 0xffc46b : dark, lit ? [0, 0.4, 1.6] : 'glass', null, 0); b.box(x, y - 0.32, D / 2 + 0.05, 0.5, 0.05, 0.12, shade(c, 0.9), 'stone', null, 0); if (r() < 0.16) b.box(x, y + 0.27, D / 2 + 0.16, 0.5, 0.02, 0.3, pick(r, [0xb5483a, 0x3f6f86, 0xc9a04a]), 'cloth', [0.45, 0, 0], 0); }
    b.move(m, M4(0, 0, 0, rot));
  }
  b.box((r() - 0.5) * w * 0.4, h + 0.2, (r() - 0.5) * d * 0.4, 0.5, 0.32, 0.4, 0x9aa0a4, 'paint'); if (w > 1.6 && r() < 0.6) { b.tube([w * 0.25, h, d * 0.2], [w * 0.25, h + 0.45, d * 0.2], 0.2, 0.2, 0x7c5a45, 'paint', { seg: 12 }); }
  if (o.snow) b.box(0, h + 0.05, 0, w - 0.1, 0.12, d - 0.1, 0xf2f7fb, 'cloth', null, 0.1);
}
function mudHouse(b, r, L, w, d, h) {
  const c = shade(L.wall, 0.92 + r() * 0.16); b.box(0, h / 2, 0, w, h, d, c, 'stone', null, 0.05); for (const [x, z, sx, sz] of [[0, d / 2 - 0.08, w, 0.16], [0, -d / 2 + 0.08, w, 0.16], [w / 2 - 0.08, 0, 0.16, d], [-w / 2 + 0.08, 0, 0.16, d]]) if (r() < 0.85) b.box(x, h + 0.1, z, sx, 0.24, sz, shade(c, 1.06), 'stone', null, 0.2);
  for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, D = q % 2 ? w : d, W = q % 2 ? d : w; const at = (x, y, sx, sy, col, off) => { const m = b.mark; b.box(x, y, D / 2 + off, sx, sy, 0.05, col, 'cloth', null, 0); b.move(m, M4(0, 0, 0, a)); }; if (q === 0) { at(0.1, 0.5, 0.56, 1.0, shade(c, 0.7), 0); at(0.1, 0.48, 0.46, 0.94, 0x3b2c1e, 0.012); } else { at(-0.2, h * 0.62, 0.4, 0.42, shade(c, 0.72), 0); at(-0.2, h * 0.62, 0.3, 0.32, 0x2a2119, 0.012); } for (let i = -1; i <= 1; i++) { const m = b.mark; b.tube([i * W * 0.3, h - 0.16, D / 2 - 0.1], [i * W * 0.3, h - 0.16, D / 2 + 0.2], 0.045, 0.045, 0x6d5133, 'cloth', { seg: 6 }); b.move(m, M4(0, 0, 0, a)); } }
}
function container(b, r, c, snow) { const m = b.mark; b.box(0, 0.86, 0, 1.9, 1.6, 1.3, shade(c, 0.75), 'paint', null, 0); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) b.box(-0.86 + i * 0.156, 0.86, s * 0.66, 0.08, 1.46, 0.05, c, 'paint', null, 0); for (const x of [-0.95, 0.95]) for (const z of [-0.65, 0.65]) b.box(x, 0.86, z, 0.1, 1.72, 0.1, shade(c, 0.6), 'paint', null, 0); b.box(0.97, 0.86, 0, 0.03, 1.4, 1.1, c, 'paint', null, 0); for (const z of [-0.3, -0.12, 0.12, 0.3]) b.tube([1.0, 0.2, z], [1.0, 1.5, z], 0.018, 0.018, 0xc3c7ca, 'steel', { seg: 5 }); if (snow) b.box(0, 1.72, 0, 1.92, 0.14, 1.32, 0xf2f7fb, 'cloth', null, 0.4); b.move(m, M4(0, 0, 0, Math.floor(r() * 2) * Math.PI / 2)); }
function temple(b, r, L) { const c = L.wall; for (let y = 0, w = 1.85; y < 4; y++, w -= 0.3) { b.box((r() - 0.5) * 0.05, 0.24 + y * 0.48, (r() - 0.5) * 0.05, w, 0.47, w, shade(c, 0.85 + r() * 0.25), 'stone', [0, (r() - 0.5) * 0.06, 0], 0.08); if (r() < 0.9) b.rock((r() - 0.5) * w * 0.7, 0.48 + y * 0.48, (r() - 0.5) * w * 0.7, 0.4, 0.07, 0.35, 0x5c8a35, r, { detail: 1, mat: 'leaf' }); } b.box(0, 1.25, 0.78, 0.34, 0.4, 0.1, shade(c, 0.6), 'stone'); for (const d of [-1, 1]) b.ball(d * 0.075, 1.3, 0.83, 0.04, 0.05, 0.03, 0x20241c, 'stone', { seg: 7, rows: 5 }); b.box(0, 1.16, 0.83, 0.18, 0.05, 0.04, 0x20241c, 'stone'); for (let i = 0; i < 3; i++) { const a = r() * 6; b.tube([Math.sin(a) * 0.5, 1.8, Math.cos(a) * 0.5], [Math.sin(a) * 0.95, 0.4 + r() * 0.5, Math.cos(a) * 0.95], 0.02, 0.015, 0x4d6b2c, 'leaf', { seg: 4 }); } }
function bunker(b, r, L, w, d, h) { const c = L.wall; b.box(0, h / 2, 0, w, h, d, c, 'stone', null, 0.04); b.box(0, h + 0.06, 0, w + 0.1, 0.16, d + 0.1, shade(c, 0.8), 'stone', null, 0.1); for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2, D = q % 2 ? w : d, W = q % 2 ? d : w, m = b.mark; b.box(0, h * 0.7, D / 2 + 0.01, W * 0.6, 0.16, 0.06, 0x14171a, 'metal', null, 0); for (let i = -3; i <= 3; i++) b.box(i * W * 0.13, 0.16, D / 2 + 0.015, W * 0.075, 0.2, 0.03, i % 2 ? 0x1c1d1f : 0xd6a22c, 'paint', [0, 0, 0.5], 0); b.box(W * 0.36, h * 0.72, D / 2 + 0.06, 0.12, 0.12, 0.1, 0xff6a35, 'lamp', null, 0.3); b.move(m, M4(0, 0, 0, a)); } b.box(0.3, h + 0.25, -0.2, 0.4, 0.28, 0.4, 0x4b5057, 'metal'); b.tube([-0.4, h, 0.3], [-0.4, h + 0.9, 0.3], 0.02, 0.012, 0x7a7f85, 'metal', { seg: 5 }); }

// A solid block of cw x cd squares. Cities and fortresses join squares into one building.
export function solid(b, theme, r, cw = 1, cd = 1) {
  const L = LOOK[theme], w = cw * 2 - 0.3, d = cd * 2 - 0.3, one = cw * cd === 1;
  if (theme === 'urban') { if (!one || r() < 0.4) building(b, r, w, d, 2 + r() * 0.8, L); else container(b, r, pick(r, [0x3f6f8a, 0xb5512f, 0x5f7a4a])); }
  else if (theme === 'fortress') { if (!one || r() < 0.6) bunker(b, r, L, w, d, 1.8 + r() * 0.4); else container(b, r, 0x4b5a63); }
  else if (theme === 'desert' || theme === 'dusk') { if (r() < 0.36) mudHouse(b, r, L, 1.72, 1.72, 1.6 + r() * 0.5); else { b.rock(0, 0.55, 0, 0.98, 1.15 + r() * 0.35, 0.95, shade(L.rock, 0.92 + r() * 0.15), r, { layers: 4, flat: 0.62, detail: 3 }); b.rock(0.62, 0.15, 0.6, 0.4, 0.36, 0.36, L.rock, r); b.rock(-0.66, 0.12, 0.5, 0.3, 0.26, 0.3, shade(L.rock, 0.9), r); } }
  else if (theme === 'jungle') { const k = r(); if (k < 0.4) temple(b, r, L); else if (k < 0.7) jungleTree(b, r, 2.5, false); else { b.rock(0, 0.5, 0, 0.95, 1.05, 0.95, L.rock, r, { detail: 3 }); b.rock(0.05, 1.2, 0, 0.72, 0.26, 0.7, 0x5c8a35, r, { mat: 'leaf' }); b.rock(-0.6, 0.15, 0.55, 0.4, 0.35, 0.4, shade(L.rock, 0.85), r); } }
  else { const k = r(); if (k < 0.3) container(b, r, pick(r, [0xb5512f, 0x3f6f8a, 0xc9a23a]), true); else if (k < 0.55) pine(b, r, 2.7); else { b.rock(0, 0.5, 0, 0.95, 1.2, 0.92, L.rock, r, { detail: 3, layers: 3 }); b.rock(0, 1.22, 0, 0.7, 0.34, 0.68, 0xf4f9fc, r, { mat: 'cloth' }); b.rock(0.62, 0.15, 0.55, 0.4, 0.4, 0.36, 0xc4dbea, r); } }
}

// ---------------------------------------------------------------- vehicles and boxes
export function supplyBox(kind) {
  const b = new Build(), c = { med: 0xe9ecec, ammo: 0x6b774c, order: 0xd9a33a }[kind], g = { med: 0xff4a3a, ammo: 0xffb02e, order: 0x46c8ff }[kind];
  b.box(0, 0.26, 0, 0.72, 0.44, 0.5, c, 'paint', null, 0.12); b.box(0, 0.5, 0, 0.76, 0.08, 0.54, shade(c, 0.85), 'paint', null, 0.3); for (const x of [-0.24, 0.24]) b.box(x, 0.28, 0, 0.06, 0.5, 0.53, 0x34383b, 'metal', null, 0);
  for (const s of [-1, 1]) { b.box(0, 0.28, s * 0.256, 0.24, 0.07, 0.02, g, 'glow', null, 0); if (kind === 'med') b.box(0, 0.28, s * 0.256, 0.07, 0.24, 0.02, g, 'glow', null, 0); }
  if (kind === 'med') { b.box(0, 0.55, 0, 0.26, 0.02, 0.08, g, 'glow', null, 0); b.box(0, 0.55, 0, 0.08, 0.021, 0.26, g, 'glow', null, 0); } else b.box(0, 0.55, 0, 0.3, 0.02, 0.1, g, 'glow', null, 0);
  return b.merge();
}
export function helicopter() {
  const b = new Build(), c = 0x55663f; b.ball(0, 1.25, 0.5, 0.75, 0.72, 1.35, c, 'paint', { seg: 18, rows: 12 }); b.ball(0, 1.35, 1.15, 0.58, 0.5, 0.72, 0x1f2b33, 'glass', { seg: 16, rows: 10 }); b.tube([0, 1.45, -0.5], [0, 1.75, -3.1], 0.34, 0.12, c, 'paint', { seg: 12 }); b.box(0, 2.15, -3.15, 0.08, 0.95, 0.5, c, 'paint', [0.3, 0, 0]); b.box(0, 1.75, -2.8, 1.1, 0.06, 0.34, c, 'paint'); b.tube([0, 1.85, 0.3], [0, 2.25, 0.3], 0.2, 0.09, 0x3b4238, 'metal');
  for (const d of [-1, 1]) { b.tube([d * 0.6, 0.12, -0.7], [d * 0.6, 0.12, 1.6], 0.05, 0.05, 0x2c3029, 'metal', { seg: 7 }); for (const z of [0, 0.95]) b.tube([d * 0.6, 0.12, z], [d * 0.38, 0.75, z], 0.035, 0.035, 0x2c3029, 'metal', { seg: 6 }); b.box(d * 0.71, 1.2, 0.15, 0.05, 0.75, 0.8, 0x23291f, 'metal', [0, 0, d * 0.05], 0.2); }
  b.ball(0, 0.62, 0.6, 0.06, 0.05, 0.06, 0x54ff7a, 'lamp', { seg: 8, rows: 5 }); const body = b.merge(), q = new Build(); for (let i = 0; i < 4; i++) q.box(Math.sin(i * Math.PI / 2) * 1.45, 0, Math.cos(i * Math.PI / 2) * 1.45, i % 2 ? 2.8 : 0.16, 0.025, i % 2 ? 0.16 : 2.8, 0x22261f, 'metal', null, 0); q.ball(0, 0, 0, 0.14, 0.08, 0.14, 0x3b4238, 'metal', { seg: 8, rows: 6 });
  return { body, rotor: q.merge() };
}
export function jet() {
  const b = new Build(), c = 0x7d8893; b.tube([0, 0, -2.2], [0, 0, 1.6], 0.3, 0.3, c, 'paint', { seg: 12 }); b.tube([0, 0, 1.6], [0, -0.02, 3.1], 0.3, 0.02, c, 'paint', { seg: 12 }); b.ball(0, 0.24, 1.2, 0.17, 0.2, 0.62, 0x1f2b33, 'glass');
  for (const d of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(0, 1.0); s.lineTo(d * 2.1, -0.9); s.lineTo(d * 2.1, -1.35); s.lineTo(0, -1.3); s.closePath(); b.add(new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false }), c, 'paint', M4(d * 0.2, 0, 0, 0, 1, Math.PI / 2)); b.tube([d * 0.36, -0.05, -2.3], [d * 0.36, -0.05, 0.6], 0.19, 0.17, 0x5f6973, 'paint', { seg: 10 }); b.ball(d * 0.36, -0.05, -2.32, 0.14, 0.14, 0.1, 0xff8a3a, 'lamp', { seg: 8, rows: 6 }); b.box(d * 0.42, 0.45, -1.9, 0.05, 0.85, 0.6, c, 'paint', [-0.4, 0, -d * 0.25], 0); b.box(d * 0.95, 0, -2.0, 1.0, 0.05, 0.5, c, 'paint', [0, d * 0.35, 0], 0); }
  return b.merge();
}
export function wreck(b, r) { const c = pick(r, [0x7a4a38, 0x55616a, 0x6b6a4a]); const m = b.mark; b.box(0, 0.42, 0, 0.95, 0.4, 2.1, c, 'paint', null, 0.2); b.box(0, 0.75, -0.1, 0.84, 0.4, 1.05, shade(c, 0.7), 'paint', null, 0.3); b.box(0, 0.76, -0.1, 0.87, 0.26, 0.85, 0x15181b, 'glass', null, 0.2); for (const x of [-0.45, 0.45]) for (const z of [-0.65, 0.65]) b.tube([x - 0.08, 0.22, z], [x + 0.08, 0.22, z], 0.22, 0.22, 0x1b1c1d, 'rubber', { seg: 12 }); b.move(m, M4(0, 0, 0, r() * 6)); }
