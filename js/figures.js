// The six chess soldiers from the design sheets. Each one has a base, legs, and an upper body in two poses (idle and aim).
import * as THREE from 'three';
import { Build, modelMaterial } from './build.js';

// Chess symbols in a 100 x 100 box, used on nameplates, shields and in the menus
const FOOT = 'M22 82H78V93H22Z';
export const ICONS = {
  p: 'M50 10A16 16 0 1 1 49.9 10ZM36 42H64V48H59C59 62 66 70 71 78H29C34 70 41 62 41 48H36Z' + FOOT,
  r: 'M24 12H38V22H44V12H56V22H62V12H76V34L67 42V66L73 78H27L33 66V42L24 34Z' + FOOT,
  n: 'M30 78C30 60 49 58 47 43C41 49 35 53 28 53L18 44C23 33 31 22 41 17L43 6L53 14C72 18 82 38 76 78Z' + FOOT,
  b: 'M50 4A6 6 0 1 1 49.9 4ZM50 16C68 29 73 43 64 55H54L60 38L55 36L47 55H36C27 43 32 29 50 16ZM39 59H61L66 78H34Z' + FOOT,
  q: 'M14 24L31 52L34 16L50 47L66 16L69 52L86 24L73 78H27ZM14 14A5 5 0 1 1 13.9 14ZM34 6A5 5 0 1 1 33.9 6ZM66 6A5 5 0 1 1 65.9 6ZM86 14A5 5 0 1 1 85.9 14Z' + FOOT,
  k: 'M46 3H54V11H62V19H54V29H46V19H38V11H46ZM50 42C46 33 36 30 28 35C14 44 22 62 30 78H70C78 62 86 44 72 35C64 30 54 33 50 42Z' + FOOT,
  t: 'M46 8H54V30L72 82H62L58 68H42L38 82H28L46 30ZM45 58H55L50 42ZM20 6L28 12Q18 24 28 36L20 42Q4 24 20 6ZM80 6L72 12Q82 24 72 36L80 42Q96 24 80 6Z',
};
const NAMES = { p: 'PAWN', r: 'ROOK', n: 'KNIGHT', b: 'BISHOP', q: 'QUEEN', k: 'KING' };

export const TEAM = [
  { cloth: 0x5d7391, cloth2: 0x43546b, gear: 0x7d8259, gear2: 0x5a6044, armor: 0x5b6a7e, glow: 0x35b8ff, css: '#4cc3ff' },
  { cloth: 0x9a5240, cloth2: 0x733a30, gear: 0xa3875a, gear2: 0x77603f, armor: 0x7c5048, glow: 0xff5a26, css: '#ff7a4a' },
];
const DARK = 0x2a2e33, GUN = 0x43484e, BRASS = 0xb98a3c, GOLD = 0xd9a441, SKIN = 0xc08a68;

// ---------------------------------------------------------------- nameplates and shield signs
let atlas;
const SLOT = {}; // name -> [u, v, w, h]
function makeAtlas() {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  Object.keys(NAMES).forEach((t, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 170, w = 512, h = 160;
    const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#d9b168'); gr.addColorStop(0.5, '#a87c37'); gr.addColorStop(1, '#6f4e20');
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 6, y + 6, w - 12, h - 12, 22); g.fill(); g.lineWidth = 8; g.strokeStyle = '#5a3f1a'; g.stroke();
    g.fillStyle = '#2c1f0d'; g.font = '900 98px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(NAMES[t], x + w / 2, y + h / 2 + 6, 380);
    for (const px of [38, w - 38]) { g.beginPath(); g.arc(x + px, y + h / 2, 12, 0, 7); g.fillStyle = '#e7c98a'; g.fill(); g.lineWidth = 3; g.stroke(); }
    SLOT['plate_' + t] = [x / S, y / S, w / S, h / S];
  });
  ['p', 'r', 'n', 'b'].forEach((t, i) => {
    const x = i * 256, y = 520;
    g.save(); g.translate(x + 28, y + 6); g.scale(2, 2); g.fillStyle = t === 'n' || t === 'b' ? '#b98a3c' : '#c9ccd0'; g.fill(new Path2D(ICONS[t]), 'evenodd'); g.restore();
    if (t === 'p' || t === 'r') { g.fillStyle = '#c9ccd0'; g.font = '900 62px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(NAMES[t], x + 128, y + 262, 220); }
    SLOT['sign_' + t] = [x / S, y / S, 256 / S, 276 / S];
  });
  // paint scratches on the shield signs
  g.globalCompositeOperation = 'destination-out'; let a = 5; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.5 + r() * 0.5; g.fillRect(r() * 512, 520 + r() * 276, 1 + r() * 16, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.flipY = false;
  return t;
}
// Flat signs: [slot, width, height, matrix, bend radius]
function decals(list) {
  const pos = [], nor = [], uv = [], idx = [], p = new THREE.Vector3(), n = new THREE.Vector3();
  for (const [slot, w, h, m4, bend] of list) {
    const [u0, v0, uw, vh] = SLOT[slot], N = bend ? 8 : 1, o = pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(m4);
    for (let j = 0; j <= 1; j++) for (let i = 0; i <= N; i++) {
      const x = (i / N - 0.5) * w, y = (0.5 - j) * h, a = bend ? x / bend : 0;
      p.set(bend ? Math.sin(a) * bend : x, y, bend ? (Math.cos(a) - 1) * bend : 0).applyMatrix4(m4); n.set(Math.sin(a), 0, Math.cos(a)).applyMatrix3(nm).normalize();
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push(u0 + uw * i / N, v0 + vh * j);
    }
    for (let i = 0; i < N; i++) idx.push(o + i, o + N + 1 + i, o + i + 1, o + i + 1, o + N + 1 + i, o + N + 2 + i);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
const M4 = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));

// ---------------------------------------------------------------- bases. The feet stand at y = 0.
export const BASE_H = { p: 0.36, n: 0.34, b: 0.38, r: 0.36, q: 0.46, k: 0.56 };
function base(type, T) {
  const b = new Build(), H = BASE_H[type], y = v => v - H, body = 0x4a4f54, rim = 0x62676c;
  const crownAt = (a, R, yy, s, col) => { const m = b.mark; b.box(0, 0, 0, 0.085 * s, 0.022 * s, 0.014, col, 'brass', null, 0); for (const k of [-1, 0, 1]) b.add(new THREE.ConeGeometry(0.018 * s, 0.05 * s, 4), col, 'brass', M4(k * 0.03 * s, 0.032 * s, 0)); b.move(m, M4(Math.sin(a) * R, yy, Math.cos(a) * R, 0, a)); };
  const knurl = (R, yy, h, col, mat, n = 64) => { b.tube([0, y(yy - h / 2), 0], [0, y(yy + h / 2), 0], R, R, col, mat, { seg: n }); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; b.box(Math.sin(a) * R, y(yy), Math.cos(a) * R, 0.02, h * 0.92, 0.02, col, mat, [0, a + 0.78, 0], 0); } };
  let plateR = 0.6, plateY = 0.17, plateW = 0.42, plateH = 0.13;
  if (type === 'p') {
    b.lathe([[0, y(0)], [0.7, y(0)], [0.71, y(0.03)], [0.71, y(0.09)], [0.67, y(0.12)], [0.61, y(0.13)], [0.585, y(0.2)], [0.61, y(0.26)], [0.65, y(0.27)], [0.65, y(0.34)], [0.63, y(0.36)], [0, y(0.36)]], body, 'metal'); knurl(0.71, 0.06, 0.05, rim, 'metal'); knurl(0.652, 0.305, 0.045, rim, 'metal'); plateR = 0.606; plateY = 0.195; plateW = 0.36; plateH = 0.115;
  } else if (type === 'r') {
    b.lathe([[0, y(0)], [0.72, y(0)], [0.73, y(0.03)], [0.73, y(0.07)], [0.69, y(0.09)], [0.67, y(0.1)], [0.67, y(0.25)], [0.7, y(0.27)], [0.71, y(0.33)], [0.69, y(0.36)], [0, y(0.36)]], body, 'metal'); knurl(0.672, 0.175, 0.13, rim, 'metal', 72);
    for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2; b.box(Math.sin(a) * 0.63, 0.03, Math.cos(a) * 0.63, 0.2, 0.11, 0.12, 0x3a3e42, 'metal', [0, a, 0]); }
    plateR = 0.7; plateY = 0.175; plateW = 0.42;
  } else if (type === 'n') {
    b.lathe([[0, y(0)], [0.7, y(0)], [0.71, y(0.04)], [0.68, y(0.07)], [0.66, y(0.08)], [0.66, y(0.25)], [0.69, y(0.27)], [0.69, y(0.32)], [0.67, y(0.34)], [0, y(0.34)]], body, 'metal'); knurl(0.692, 0.295, 0.045, BRASS, 'brass'); b.ring(0, y(0.075), 0, 0.68, 0.012, BRASS, 'brass', { seg: 44 }); plateR = 0.678; plateY = 0.165; plateW = 0.42;
  } else if (type === 'b') {
    b.lathe([[0, y(0)], [0.73, y(0)], [0.74, y(0.03)], [0.72, y(0.07)], [0.69, y(0.08)], [0.6, y(0.29)], [0.62, y(0.31)], [0.62, y(0.36)], [0.6, y(0.38)], [0, y(0.38)]], body, 'metal'); b.ring(0, y(0.3), 0, 0.612, 0.01, BRASS, 'brass', { seg: 44 }); b.ring(0, y(0.08), 0, 0.7, 0.01, BRASS, 'brass', { seg: 44 });
    for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; if (Math.abs(Math.sin(a)) > 0.45) b.box(Math.sin(a) * 0.655, y(0.185), Math.cos(a) * 0.655, 0.026, 0.19, 0.02, 0x4c4f52, 'steel', [-0.4, a, 0.5]); }
    plateR = 0.672; plateY = 0.185; plateW = 0.44;
  } else if (type === 'q') {
    b.lathe([[0, y(0)], [0.74, y(0)], [0.75, y(0.03)], [0.75, y(0.07)], [0.7, y(0.1)], [0.65, y(0.14)], [0.625, y(0.24)], [0.65, y(0.34)], [0.68, y(0.37)], [0.68, y(0.42)], [0.65, y(0.44)], [0.62, y(0.46)], [0, y(0.46)]], body, 'metal'); knurl(0.752, 0.05, 0.035, 0x5a4a30, 'metal');
    b.ring(0, y(0.395), 0, 0.685, 0.018, GOLD, 'brass', { seg: 48 });
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; b.add(new THREE.ConeGeometry(0.06, 0.11, 4), GOLD, 'brass', M4(Math.sin(a) * 0.68, y(0.46), Math.cos(a) * 0.68, 0.12 * Math.cos(a), a, -0.12 * Math.sin(a))); b.ball(Math.sin(a) * 0.694, y(0.535), Math.cos(a) * 0.694, 0.018, 0.018, 0.018, GOLD, 'brass', { seg: 8, rows: 6 }); }
    for (const a of [0.62, -0.62, 1.2, -1.2, 1.94, -1.94, 2.52, -2.52]) crownAt(a, 0.645, y(0.225), 1.25, GOLD);
    plateR = 0.645; plateY = 0.235; plateW = 0.42;
  } else {
    b.lathe([[0, y(0)], [0.77, y(0)], [0.78, y(0.03)], [0.78, y(0.08)], [0.73, y(0.11)], [0.7, y(0.12)], [0.69, y(0.15)], [0.67, y(0.16)], [0.67, y(0.34)], [0.7, y(0.36)], [0.7, y(0.4)], [0.62, y(0.42)], [0.6, y(0.43)], [0.6, y(0.53)], [0.58, y(0.56)], [0, y(0.56)]], body, 'metal'); knurl(0.672, 0.25, 0.15, 0x4a4030, 'metal', 72);
    for (const [R, yy] of [[0.735, 0.115], [0.7, 0.38], [0.605, 0.44], [0.6, 0.545]]) b.ring(0, y(yy), 0, R, 0.013, BRASS, 'brass', { seg: 48 });
    for (let i = 0; i < 14; i++) crownAt(i / 14 * Math.PI * 2, 0.607, y(0.475), 1.05, GOLD);
    plateR = 0.7; plateY = 0.25; plateW = 0.46; plateH = 0.15;
  }
  // the team ring that glows at the bottom
  b.tube([0, y(0.002), 0], [0, y(0.022), 0], 0.79, 0.79, T.glow, 'glow', { seg: 48 });
  const list = [0, Math.PI].map(a => ['plate_' + type, plateW, plateH, M4(Math.sin(a) * (plateR + 0.012), y(plateY), Math.cos(a) * (plateR + 0.012), type === 'b' ? (a ? 0.4 : -0.4) : 0, a, 0), plateR]);
  if (type === 'n' || type === 'b') list.push(['sign_' + type, 0.62, 0.67, M4(0, 0.006, 0, -Math.PI / 2), 0]);
  if (type === 'p') for (const a of [0.75, -0.75, 2.39, -2.39]) list.push(['sign_p', 0.13, 0.14, M4(Math.sin(a) * 0.605, y(0.18), Math.cos(a) * 0.605, 0, a, 0), 0.6]);
  return { geo: b.merge(), signs: decals(list) };
}

// ---------------------------------------------------------------- guns, pointing along +Z with the right hand at the origin
function gun(b, kind, T) {
  const m = b.mark; let tip = 0.6, left = 0.34;
  const G = GUN, K = DARK;
  b.box(0, -0.05, -0.005, 0.034, 0.12, 0.045, K, 'rubber', [0.3, 0, 0]);
  if (kind === 'rifle' || kind === 'queen') {
    const acc = kind === 'queen' ? GOLD : 0x55584a;
    b.box(0, 0.035, 0.05, 0.05, 0.085, 0.26, G, 'metal'); b.box(0, 0.035, -0.2, 0.042, 0.09, 0.15, K, 'rubber'); b.box(0, 0.045, -0.1, 0.03, 0.035, 0.12, G, 'metal'); b.box(0, 0.01, -0.275, 0.044, 0.13, 0.03, K, 'rubber');
    b.box(0, -0.065, 0.1, 0.034, 0.16, 0.065, K, 'metal', [0.22, 0, 0]); b.box(0, 0.04, 0.32, 0.054, 0.066, 0.28, G, 'metal'); for (let i = 0; i < 6; i++) b.box(0, 0.08, 0.21 + i * 0.045, 0.036, 0.016, 0.026, acc, 'metal', null, 0);
    b.box(0, 0.115, 0.07, 0.044, 0.06, 0.1, K, 'metal'); b.ball(0, 0.118, 0.123, 0.017, 0.02, 0.006, T.glow, 'glow', { seg: 8, rows: 6 }); b.box(0, 0.082, 0.06, 0.03, 0.02, 0.24, K, 'metal');
    b.tube([0, 0.042, 0.45], [0, 0.042, 0.56], 0.013, 0.013, K, 'steel'); b.tube([0, 0.042, 0.55], [0, 0.042, 0.72], 0.026, 0.026, K, 'metal'); b.box(0, -0.03, 0.34, 0.03, 0.09, 0.034, K, 'rubber'); tip = 0.73;
  } else if (kind === 'smg') {
    b.box(0, 0.035, 0.03, 0.05, 0.085, 0.24, G, 'metal'); b.box(0, -0.09, 0.09, 0.03, 0.2, 0.045, K, 'metal', [0.16, 0, 0]); b.box(0, 0.045, 0.2, 0.046, 0.055, 0.14, K, 'metal'); b.box(0, 0.1, 0.03, 0.04, 0.05, 0.07, K, 'metal'); b.ball(0, 0.1, 0.068, 0.014, 0.017, 0.005, T.glow, 'glow', { seg: 8, rows: 6 });
    b.box(0, 0.03, -0.14, 0.03, 0.06, 0.12, K, 'metal'); b.tube([0, 0.045, 0.26], [0, 0.045, 0.46], 0.027, 0.027, K, 'metal'); tip = 0.47; left = 0.18;
  } else if (kind === 'sniper') {
    b.box(0, 0.03, 0.08, 0.055, 0.085, 0.36, G, 'metal'); b.box(0, 0.02, -0.22, 0.045, 0.1, 0.2, K, 'rubber'); b.box(0, 0.09, -0.2, 0.035, 0.035, 0.13, G, 'metal'); b.box(0, 0.01, -0.335, 0.05, 0.15, 0.035, K, 'rubber'); b.box(0, -0.06, 0.13, 0.04, 0.12, 0.1, K, 'metal');
    b.box(0, 0.035, 0.42, 0.05, 0.06, 0.34, G, 'metal'); b.tube([0, 0.045, 0.55], [0, 0.045, 0.92], 0.017, 0.015, K, 'steel'); b.tube([0, 0.045, 0.9], [0, 0.045, 1.13], 0.031, 0.031, K, 'metal');
    b.tube([0, 0.135, -0.04], [0, 0.135, 0.2], 0.022, 0.022, K, 'metal'); b.tube([0, 0.135, 0.18], [0, 0.135, 0.3], 0.03, 0.04, K, 'metal'); b.tube([0, 0.135, -0.1], [0, 0.135, -0.03], 0.032, 0.026, K, 'metal'); b.ball(0, 0.135, 0.3, 0.035, 0.035, 0.006, T.glow, 'glow', { seg: 10, rows: 6 }); b.box(0, 0.1, 0.02, 0.03, 0.05, 0.03, K, 'metal'); b.box(0, 0.1, 0.16, 0.03, 0.05, 0.03, K, 'metal');
    for (const s of [-1, 1]) b.tube([s * 0.02, 0, 0.56], [s * 0.05, -0.05, 0.34], 0.009, 0.007, K, 'steel', { seg: 6 }); tip = 1.14; left = 0.4;
  } else {
    b.box(0, 0.03, 0.05, 0.06, 0.085, 0.26, G, 'metal'); b.box(0, 0.005, -0.2, 0.05, 0.1, 0.26, K, 'rubber', [0.12, 0, 0]); b.tube([0, 0.055, 0.17], [0, 0.055, 0.7], 0.02, 0.02, K, 'steel'); b.tube([0, 0.012, 0.17], [0, 0.012, 0.6], 0.018, 0.018, K, 'metal');
    b.box(0, 0.012, 0.36, 0.055, 0.052, 0.17, 0x38332c, 'rubber'); for (let i = 0; i < 5; i++) b.box(0, 0.012, 0.3 + i * 0.03, 0.06, 0.056, 0.01, K, 'rubber', null, 0); b.box(0, 0.085, 0.1, 0.03, 0.02, 0.2, K, 'metal');
    for (let i = 0; i < 4; i++) b.tube([0.038, 0.035, -0.03 + i * 0.035], [0.038, -0.025, -0.03 + i * 0.035], 0.012, 0.012, 0x8c2f22, 'rubber', { seg: 7 }); tip = 0.71; left = 0.36;
  }
  return { m, tip, left };
}

// ---------------------------------------------------------------- body
const STYLE = {
  p: { bulk: 1, stance: 0.25, gun: 'rifle' }, n: { bulk: 1, stance: 0.29, gun: 'smg' }, b: { bulk: 0.98, stance: 0.19, gun: 'sniper' },
  r: { bulk: 1.3, stance: 0.27, gun: 'shotgun' }, q: { bulk: 0.87, stance: 0.17, gun: 'queen' }, k: { bulk: 1.08, stance: 0.21, gun: 'rifle' },
};
function colours(type, T) {
  if (type === 'n') return { ...T, cloth: new THREE.Color(T.cloth2).multiplyScalar(0.95).getHex(), gear: T.gear2 };
  if (type === 'b') return { ...T, cloth: new THREE.Color(T.gear2).lerp(new THREE.Color(T.cloth), 0.35).getHex() };
  if (type === 'r' || type === 'q') return { ...T, cloth: T.cloth2 };
  return T;
}

function legs(type, T) {
  const b = new Build(), s = STYLE[type], k = s.bulk, C = colours(type, T), armor = type === 'r' || type === 'q';
  for (const d of [-1, 1]) {
    const fx = d * s.stance, fz = d < 0 ? -0.05 : 0.07, hip = [d * 0.1 * k, 0.92, 0], knee = [d * (s.stance * 0.72 + 0.03), 0.52, fz * 0.6 + 0.07], ank = [fx, 0.12, fz - 0.02];
    b.limb(hip, knee, 0.128 * k, 0.092 * k, C.cloth, 'cloth', 0.05, d); b.limb(knee, ank, 0.094 * k, 0.074 * k, C.cloth, 'cloth', 0.06, d + 2);
    // boots
    b.tube([fx, 0.05, fz - 0.02], [fx + (knee[0] - fx) * 0.35, 0.24, fz - 0.01], 0.08 * k, 0.088 * k, DARK, 'rubber'); b.box(fx + d * 0.012, 0.045, fz + 0.045, 0.13 * k, 0.1, 0.29 * k, DARK, 'rubber', [0, d * 0.22, 0], 0.4); b.box(fx + d * 0.012, 0.012, fz + 0.045, 0.14 * k, 0.028, 0.31 * k, 0x111214, 'rubber', [0, d * 0.22, 0]);
    // knee pads
    b.ball(knee[0] + d * 0.005, knee[1], knee[2] + 0.064 * k, 0.075 * k, 0.1 * k, 0.05 * k, armor ? T.armor : 0x30343a, armor ? 'metal' : 'rubber', { rot: [0.1, d * 0.2, 0] });
    b.ring(knee[0], knee[1] - 0.04, knee[2], 0.096 * k, 0.013, DARK, 'gear', { seg: 14 });
    if (armor) {
      const mid = [(knee[0] + ank[0]) / 2, 0.32, (knee[2] + ank[2]) / 2 + 0.035]; b.box(...mid, 0.15 * k, 0.27, 0.12 * k, T.armor, 'metal', [0.12, d * 0.18, d * -0.06], 0.35); b.box(d * 0.175 * k, 0.74, 0.05, 0.14 * k, 0.25, 0.18 * k, T.armor, 'metal', [0, d * 0.3, d * 0.16], 0.35);
      if (type === 'q') { b.box(mid[0], 0.4, mid[2] + 0.052, 0.05, 0.016, 0.01, GOLD, 'brass', [0, d * 0.18, 0], 0); b.box(d * 0.16, 0.66, 0.12, 0.05, 0.014, 0.01, GOLD, 'brass', [0, d * 0.3, 0.3], 0); }
      else b.box(fx + d * 0.012, 0.1, fz + 0.1, 0.12 * k, 0.05, 0.13, T.armor, 'metal', [0.3, d * 0.22, 0], 0.4);
    }
    // straps and thigh bags
    if (type !== 'q' || d < 0) { for (const yy of [0.77, 0.69]) b.ring(hip[0] + (knee[0] - hip[0]) * (0.93 - yy) / 0.41, yy, 0.02, 0.122 * k, 0.013, DARK, 'gear', { seg: 14, sy: 1.6 }); }
    if (d < 0) { b.box(-0.25 * k, 0.72, 0.01, 0.055, 0.2, 0.1, DARK, 'gear', [0, 0, -0.08]); b.box(-0.26 * k, 0.845, 0.0, 0.032, 0.08, 0.05, GUN, 'metal', [0.25, 0, -0.08]); }
    else if (type !== 'q') b.box(0.245 * k, 0.7, 0.03, 0.06, 0.15, 0.13, C.gear, 'gear', [0, 0, 0.1]);
  }
  b.ball(0, 0.94, 0, 0.19 * k, 0.13, 0.14 * k, C.cloth, 'cloth');
  if (type === 'k') { // the long coat, open at the front
    const R = (u, v) => { const a = 0.36 + u * (Math.PI * 2 - 0.72), f = 1 + 0.05 * v * Math.sin(a * 9), r = 0.2 + v * 0.17; return [Math.sin(a) * r * 1.08 * f, 1.02 - v * 0.68, Math.cos(a) * r * 0.92 * f - v * 0.03]; };
    b.surf(44, 10, R, T.cloth2, 'gear'); b.surf(44, 1, (u, v) => { const p = R(u, 0.95 + v * 0.05); return [p[0] * 1.012, p[1], p[2] * 1.012]; }, T.gear2, 'gear');
  }
  if (type === 'r') b.box(0, 0.84, 0.11, 0.2, 0.2, 0.05, T.armor, 'metal', [0.1, 0, 0], 0.3);
  return b.merge();
}

function upper(type, T, pose) {
  const b = new Build(), s = STYLE[type], k = s.bulk, C = colours(type, T), aim = pose === 'aim', signs = [];
  const sh = [0.205 * k, 1.44, 0], heavy = type === 'r', D = DARK;
  // torso
  b.tube([0, 0.95, 0], [0, 1.2, 0.01], 0.168 * k, 0.178 * k, C.cloth, 'cloth', { flat: 0.76, folds: 0.03, seg: 16 }); b.tube([0, 1.19, 0.01], [0, 1.47, 0], 0.166 * k, 0.15 * k, C.cloth, 'cloth', { flat: 0.76, seg: 16 }); b.ball(0, 1.46, 0, 0.17 * k, 0.075, 0.12 * k, C.cloth, 'cloth');
  b.tube([0, 1.47, 0], [0, 1.57, 0.012], 0.062, 0.056, type === 'k' ? SKIN : D, type === 'k' ? 'skin' : 'cloth');
  // belt
  b.ring(0, 0.985, 0, 0.178 * k, 0.028, D, 'gear', { sz: 0.8, sy: 1.3 }); b.box(0, 0.985, 0.138 * k, 0.07, 0.05, 0.025, 0x4a4d50, 'metal');
  if (type !== 'q') for (const a of [0.7, 1.25, 1.9, 2.5, -0.65, -1.3, -1.95, -2.55]) b.box(Math.sin(a) * 0.185 * k, 0.965, Math.cos(a) * 0.15 * k, 0.075, 0.095, 0.05, C.gear, 'gear', [0, a, 0]);
  else for (const a of [0.8, -0.8, 1.9, -1.9]) b.box(Math.sin(a) * 0.165, 0.965, Math.cos(a) * 0.135, 0.065, 0.075, 0.04, D, 'gear', [0, a, 0]);

  if (type === 'p' || type === 'b' || type === 'n' || type === 'k') {
    const vest = type === 'n' ? T.cloth2 : C.gear;
    b.box(0, 1.29, 0.115 * k, 0.28 * k, 0.3, 0.06, vest, 'gear'); b.box(0, 1.29, -0.115 * k, 0.29 * k, 0.33, 0.06, vest, 'gear');
    for (const d of [-1, 1]) { b.box(d * 0.105 * k, 1.47, 0.01, 0.062, 0.05, 0.22 * k, vest, 'gear', null, 0.4); b.box(d * 0.16 * k, 1.2, 0, 0.04, 0.16, 0.17, vest, 'gear'); }
    for (const x of [-0.088, 0, 0.088]) { b.box(x * k, 1.2, 0.162 * k, 0.074, 0.125, 0.045, C.gear2, 'gear'); b.box(x * k, 1.252, 0.168 * k, 0.076, 0.035, 0.048, C.gear, 'gear'); }
    b.box(-0.075, 1.37, 0.155 * k, 0.09, 0.06, 0.02, C.gear2, 'gear'); b.box(0.08, 1.37, 0.158 * k, 0.07, 0.07, 0.03, D, 'gear');
  }
  if (type === 'k' || type === 'q' || heavy) { // chest armour
    b.ball(0, 1.36, 0.045, 0.19 * k, 0.15, 0.13 * k, T.armor, 'metal', { seg: 8, rows: 6 }); b.box(0, 1.39, 0.16 * k, 0.2 * k, 0.085, 0.03, T.armor, 'metal', [-0.2, 0, 0], 0.35); b.box(0, 1.33, -0.115 * k, 0.28 * k, 0.26, 0.07, T.armor, 'metal', null, 0.3);
    if (type === 'q') { b.box(0, 1.19, 0.12, 0.17, 0.1, 0.05, T.armor, 'metal', [0.15, 0, 0], 0.35); b.box(0, 1.08, 0.11, 0.13, 0.08, 0.05, T.cloth2, 'metal', null, 0.35); const m = b.mark; b.box(0, 0, 0, 0.09, 0.02, 0.012, GOLD, 'brass', null, 0); for (const x of [-1, 0, 1]) b.add(new THREE.ConeGeometry(0.018, 0.055, 4), GOLD, 'brass', M4(x * 0.032, 0.035, 0)); b.move(m, M4(0, 1.375, 0.168, -0.2)); for (let i = 0; i < 4; i++) b.box(0, 1.42 - i * 0.045, -0.16, 0.08 - i * 0.01, 0.016, 0.02, i % 2 ? GOLD : T.glow, i % 2 ? 'brass' : 'glow', null, 0); }
    if (heavy) { b.box(0, 1.19, 0.16, 0.27, 0.14, 0.08, T.armor, 'metal', [0.12, 0, 0], 0.3); for (const x of [-0.11, 0, 0.11]) b.box(x, 1.07, 0.19, 0.09, 0.1, 0.055, T.gear2, 'gear'); }
  }
  // collar
  if (type === 'k') { b.tube([0, 1.47, 0], [0, 1.56, 0.0], 0.1, 0.115, T.cloth2, 'gear', { seg: 16, open: true }); b.ring(0, 1.56, 0, 0.115, 0.012, D, 'gear'); }
  if (heavy) { b.tube([0, 1.46, 0], [0, 1.58, 0.01], 0.17, 0.145, T.armor, 'metal', { seg: 14, open: true }); b.ring(0, 1.58, 0.01, 0.146, 0.016, T.armor, 'metal'); }

  // weapons and hands
  const hands = {};
  let muzzle = [0, 1.4, 0.7];
  const place = (kind, pos, dir, roll = 0) => {
    const g = gun(b, kind, T), z = new THREE.Vector3(...dir).normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll)), S = 1.18;
    const m4 = new THREE.Matrix4().compose(new THREE.Vector3(...pos), q, new THREE.Vector3(S, S, S)); b.move(g.m, m4);
    const at = (zz, yy = 0) => new THREE.Vector3(0, yy, zz).applyMatrix4(m4).toArray();
    return { grip: at(0, -0.05), left: at(g.left, 0.0), tip: at(g.tip, 0.045) };
  };
  if (type === 'n') {
    const L = aim ? place('smg', [0.17, 1.4, 0.4], [-0.05, 0, 1]) : place('smg', [0.37, 1.46, 0.2], [0.42, 0.9, 0.22], 0.2), R = aim ? place('smg', [-0.17, 1.4, 0.4], [0.05, 0, 1]) : place('smg', [-0.37, 1.46, 0.2], [-0.42, 0.9, 0.22], -0.2);
    hands.l = L.grip; hands.r = R.grip; muzzle = R.tip; hands.tip2 = L.tip;
  } else {
    const kk = heavy ? 1.12 : 1, g = aim ? place(s.gun, [-0.11 * k, 1.43, 0.25 * kk], [0.04, 0, 1]) : place(s.gun, [-0.1 * k, 1.2, 0.27 * kk], type === 'b' ? [0.7, -0.52, 0.3] : [0.7, -0.5, 0.36]);
    hands.r = g.grip; hands.l = g.left; muzzle = g.tip;
  }
  const armTo = (d, hand) => {
    const S = new THREE.Vector3(d * sh[0], sh[1], sh[2]), H = new THREE.Vector3(...hand), mid = S.clone().add(H).multiplyScalar(0.5), len = S.distanceTo(H), hint = new THREE.Vector3(d * 0.75, -0.75, -0.25).normalize(), ax = H.clone().sub(S).normalize(); hint.addScaledVector(ax, -hint.dot(ax)).normalize();
    const E = mid.addScaledVector(hint, Math.sqrt(Math.max(0.004, 0.29 * 0.29 - len * len / 4))), e = E.toArray(), w = E.clone().lerp(H, 0.82).toArray();
    b.limb(S.toArray(), e, 0.09 * k, 0.074 * k, C.cloth, 'cloth', 0.06, d); b.limb(e, w, 0.074 * k, 0.056 * k, C.cloth, 'cloth', 0.05, d + 1); b.ball(...hand, 0.058 * k, 0.06 * k, 0.064 * k, D, 'rubber', { seg: 9, rows: 7 }); b.ball(...e, 0.074 * k, 0.074 * k, 0.074 * k, heavy || type === 'q' ? T.armor : 0x30343a, heavy || type === 'q' ? 'metal' : 'rubber', { seg: 9, rows: 7 });
    const f = E.clone().lerp(H, 0.42).toArray(), u = S.clone().lerp(E, 0.45).toArray();
    if (heavy || type === 'q') b.tube(E.clone().lerp(H, 0.12).toArray(), E.clone().lerp(H, 0.72).toArray(), 0.084 * k, 0.07 * k, T.armor, 'metal', { seg: 8 });
    if (type === 'q') b.ring(...E.clone().lerp(H, 0.6).toArray(), 0.058, 0.008, GOLD, 'brass', { seg: 12 });
    if (type === 'k') { b.box(f[0] + d * 0.035, f[1] + 0.02, f[2] + 0.045, 0.09, 0.13, 0.05, D, 'metal', [0.2, d * 0.6, 0]); b.box(f[0] + d * 0.052, f[1] + 0.02, f[2] + 0.069, 0.07, 0.105, 0.012, T.glow, [0, 0.3, 1.4], [0.2, d * 0.6, 0], 0); }
    // shoulders
    if (heavy || type === 'k' || type === 'q') { b.ball(d * sh[0] * 1.08, 1.455, 0, 0.115 * k, 0.1 * k, 0.12 * k, T.armor, 'metal', { seg: 10, rows: 8, len: 1.75, rot: [0, 0, -d * 0.42] }); b.ring(d * sh[0] * 1.12, 1.43, 0, 0.11 * k, 0.012, type === 'q' ? GOLD : D, type === 'q' ? 'brass' : 'metal', { rot: [0, 0, -d * 0.42], seg: 16 }); if (heavy) b.box(u[0] + d * 0.05, u[1] - 0.02, u[2], 0.05, 0.13, 0.16, T.armor, 'metal', [0, 0, d * 0.35], 0.3); }
    else b.box(u[0] + d * 0.055 * k, u[1] + 0.02, u[2], 0.03, 0.09, 0.09, C.gear, 'gear', [0, 0, d * 0.4]);
  };
  armTo(-1, hands.r); armTo(1, hands.l);

  // head
  const hy = 1.665 + (heavy ? 0.02 : 0), h = b.mark;
  const goggles = (col = T.glow) => { b.box(0, hy + 0.005, 0.098, 0.17, 0.062, 0.05, D, 'rubber', null, 0.4); b.box(0, hy + 0.005, 0.12, 0.14, 0.04, 0.02, col, [0.3, 0.08, 0.35], null, 0.4); };
  if (type === 'p') {
    b.ball(0, hy - 0.02, 0.01, 0.1, 0.125, 0.112, D, 'cloth'); goggles(0x20262c);
    b.ball(0, hy + 0.035, -0.005, 0.135, 0.125, 0.15, T.armor, 'paint', { len: 1.72 }); b.ring(0, hy + 0.02, -0.005, 0.135, 0.009, D, 'metal', { sz: 1.11 }); b.box(0, hy + 0.1, 0.125, 0.06, 0.06, 0.03, D, 'metal', [-0.45, 0, 0]); for (const d of [-1, 1]) { b.box(d * 0.125, hy - 0.03, 0, 0.045, 0.1, 0.09, C.gear2, 'gear', null, 0.35); b.box(d * 0.133, hy + 0.05, 0.01, 0.012, 0.03, 0.13, D, 'metal'); } b.tube([0.12, hy - 0.05, 0.03], [0.05, hy - 0.09, 0.12], 0.006, 0.006, D, 'rubber', { seg: 5 });
  } else if (heavy) {
    b.ball(0, hy, 0, 0.145, 0.165, 0.16, T.armor, 'metal'); b.box(0, hy + 0.01, 0.12, 0.245, 0.13, 0.08, 0x2a2e33, 'metal', null, 0.35); b.box(0, hy + 0.025, 0.158, 0.17, 0.042, 0.014, T.glow, [0.3, 0.1, 0.5], null, 0.3); b.box(0, hy - 0.1, 0.1, 0.2, 0.09, 0.1, 0x2a2e33, 'metal', [0.2, 0, 0], 0.35); for (const d of [-1, 1]) b.ball(d * 0.14, hy, 0.05, 0.026, 0.026, 0.026, 0x5a5e62, 'steel', { seg: 8, rows: 6 }); b.box(0, hy + 0.14, 0, 0.04, 0.04, 0.24, T.armor, 'metal', null, 0.4);
  } else if (type === 'n' || type === 'b') {
    const col = type === 'n' ? T.cloth2 : C.gear2;
    b.ball(0, hy - 0.02, 0.015, 0.095, 0.125, 0.105, 0x17191b, 'rubber'); b.box(0, hy - 0.07, 0.1, 0.1, 0.085, 0.05, 0x24272a, 'rubber', [0.15, 0, 0], 0.4);
    if (type === 'n') for (const d of [-1, 1]) { b.tube([d * 0.043, hy + 0.012, 0.09], [d * 0.043, hy + 0.012, 0.185], 0.029, 0.033, D, 'metal'); b.ball(d * 0.043, hy + 0.012, 0.187, 0.026, 0.026, 0.008, T.glow, 'glow', { seg: 10, rows: 6 }); }
    else { goggles(0x20262c); b.tube([-0.045, hy + 0.01, 0.1], [-0.045, hy + 0.01, 0.16], 0.032, 0.03, D, 'metal'); b.ball(-0.045, hy + 0.01, 0.162, 0.024, 0.024, 0.008, T.glow, 'glow', { seg: 10, rows: 6 }); }
    b.box(0, hy + 0.075, 0.105, 0.06, 0.05, 0.04, D, 'metal');
    // hood: a pointed shell that is open at the front
    b.surf(22, 12, (u, v) => { const a = 0.62 + u * (Math.PI * 2 - 1.24), t = v * 1.0, r = 0.13 + 0.05 * Math.sin(t * Math.PI * 0.75) * (1 - t * 0.2) + (t < 0.25 ? (0.25 - t) * 0.22 : 0), top = t > 0.55 ? Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) : 1; const f = Math.cos(a) > 0 ? 1 : 1.05; return [Math.sin(a) * r * top * 0.98, hy - 0.2 + t * 0.4 + (Math.cos(a) < 0 ? 0.02 * top : 0), Math.cos(a) * r * top * f + 0.012 + 0.035 * t]; }, col, 'cloth');
    b.surf(14, 2, (u, v) => { const a = -2.5 + u * 5, R = 0.135 + v * 0.02; return [Math.sin(a) * R * 0.95, hy + 0.0 + Math.cos(a) * R * 1.25, 0.1 + v * -0.03 + 0.02 * Math.cos(a)]; }, col, 'cloth');
  } else if (type === 'q') {
    b.ball(0, hy - 0.025, 0.02, 0.09, 0.122, 0.1, SKIN, 'skin'); b.box(0, hy - 0.082, 0.117, 0.04, 0.012, 0.01, 0x8c4238, 'skin', null, 0.4); b.ball(0, hy - 0.045, 0.122, 0.012, 0.02, 0.014, SKIN, 'skin', { seg: 8, rows: 6 }); b.box(0, hy + 0.0, 0.1, 0.165, 0.062, 0.05, 0xffa21f, [0.4, 0.05, 0.45], null, 0.4);
    b.ball(0, hy + 0.035, -0.008, 0.132, 0.128, 0.148, T.armor, 'metal', { len: 1.7 }); b.ball(0, hy - 0.03, -0.045, 0.115, 0.11, 0.1, T.armor, 'metal'); for (const d of [-1, 1]) b.ball(d * 0.122, hy - 0.02, 0.01, 0.035, 0.06, 0.055, D, 'rubber');
    b.surf(24, 1, (u, v) => { const a = -1.25 + u * 2.5, i = Math.round(u * 24), peak = i % 4 === 2 ? 0.075 - Math.abs(a) * 0.02 : 0.02; return [Math.sin(a) * 0.14, hy + 0.045 + v * peak + 0.012 * Math.cos(a), Math.cos(a) * 0.156 - 0.005]; }, GOLD, 'brass'); b.ball(0, hy + 0.068, 0.157, 0.012, 0.016, 0.01, T.glow, 'glow', { seg: 8, rows: 6 }); b.tube([0.12, hy - 0.05, 0.03], [0.04, hy - 0.1, 0.12], 0.006, 0.006, D, 'rubber', { seg: 5 });
  } else {
    b.ball(0, hy - 0.02, 0.015, 0.093, 0.13, 0.106, SKIN, 'skin'); b.box(0, hy - 0.1, 0.045, 0.125, 0.075, 0.11, new THREE.Color(SKIN).multiplyScalar(0.72).getHex(), 'skin', null, 0.45); b.box(0, hy - 0.03, 0.122, 0.024, 0.055, 0.03, SKIN, 'skin', [-0.25, 0, 0], 0.45); b.box(0, hy - 0.08, 0.108, 0.05, 0.01, 0.012, 0x6b3a30, 'skin', null, 0);
    for (const d of [-1, 1]) { b.box(d * 0.036, hy + 0.022, 0.104, 0.045, 0.014, 0.02, 0x3a2a22, 'cloth', [0, 0, d * 0.18], 0.3); b.ball(d * 0.036, hy + 0.002, 0.105, 0.013, 0.008, 0.008, 0x16181a, 'glass', { seg: 8, rows: 6 }); b.ball(d * 0.108, hy - 0.005, 0.005, 0.035, 0.058, 0.05, D, 'rubber'); }
    b.ball(0, hy + 0.045, -0.018, 0.104, 0.1, 0.115, 0x3b2f29, 'cloth', { len: 1.75 }); b.box(0, hy + 0.105, 0.05, 0.13, 0.05, 0.09, 0x3b2f29, 'cloth', [0.25, 0, 0.1], 0.45); b.ring(0, hy + 0.01, 0.005, 0.118, 0.01, D, 'metal', { rot: [Math.PI / 2, 0, 0], arc: Math.PI, seg: 18 }); b.tube([0.11, hy - 0.03, 0.03], [0.03, hy - 0.095, 0.12], 0.006, 0.006, D, 'rubber', { seg: 5 });
    b.tube([-0.12, hy, -0.01], [-0.135, hy + 0.25, -0.03], 0.006, 0.004, D, 'metal', { seg: 5 });
  }
  { const S = heavy ? 1.12 : 1.13; b.move(h, new THREE.Matrix4().makeTranslation(0, hy - 0.1, 0).multiply(new THREE.Matrix4().makeScale(S, S, S)).multiply(new THREE.Matrix4().makeTranslation(0, 0.1 - hy, 0)).multiply(M4(0, 0, 0, 0, aim ? 0 : 0.12, 0))); }

  // backpacks and radios
  if (type === 'p' || type === 'b' || heavy) {
    const w = heavy ? 0.36 : 0.3; b.box(0, 1.29, -0.215 * k, w, 0.36, 0.14, C.gear, 'gear', null, 0.25); b.box(0, 1.24, -0.3 * k, w * 0.72, 0.2, 0.07, C.gear2, 'gear', null, 0.25); for (const d of [-1, 1]) { b.box(d * (w / 2 + 0.03), 1.22, -0.21 * k, 0.07, 0.17, 0.1, C.gear2, 'gear'); b.box(d * w * 0.28, 1.3, -0.292 * k, 0.022, 0.34, 0.02, D, 'gear', null, 0); } b.tube([-0.14 * k, 1.08, -0.22 * k], [0.14 * k, 1.08, -0.22 * k], 0.05, 0.05, C.cloth, 'cloth', { seg: 10 });
    if (heavy) { for (const x of [-0.13, 0.13]) b.tube([x, 1.05, -0.34], [x, 1.52, -0.34], 0.013, 0.013, 0x8a5a30, 'gear', { seg: 6 }); b.box(-0.13, 1.54, -0.34, 0.2, 0.05, 0.04, 0x55595c, 'steel'); for (let i = 0; i < 3; i++) b.tube([-0.05 + i * 0.05, 1.16, -0.375], [-0.05 + i * 0.05, 1.3, -0.375], 0.021, 0.021, 0x9c3322, 'rubber', { seg: 8 }); }
  }
  if (type === 'n') { b.box(0, 1.3, -0.19, 0.26, 0.3, 0.1, T.armor, 'metal', null, 0.3); b.box(0, 1.34, -0.25, 0.1, 0.13, 0.05, D, 'metal'); b.box(0, 1.37, -0.277, 0.045, 0.035, 0.01, T.glow, 'glow', null, 0); for (const d of [-1, 1]) { b.tube([d * 0.1, 1.42, -0.24], [d * 0.11, 1.13, -0.25], 0.045, 0.055, D, 'metal'); b.ball(d * 0.11, 1.125, -0.25, 0.04, 0.012, 0.04, T.glow, 'glow', { seg: 10, rows: 5 }); } b.tube([-0.06, 1.04, -0.2], [0.06, 1.04, -0.2], 0.065, 0.065, 0x6a6450, 'cloth', { seg: 14 }); b.ring(0.21, 0.83, 0.03, 0.055, 0.012, 0x8a8468, 'cloth', { rot: [Math.PI / 2, 0.3, 0], sz: 1.5, seg: 14 }); for (const [a, c] of [[[-0.1, 1.44, 0.14], [0.02, 1.27, 0.2]], [[0.02, 1.27, 0.2], [0.14, 1.2, 0.17]]]) b.tube(a, c, 0.01, 0.01, 0x9a9da0, 'steel', { seg: 5 }); }
  const ant = type === 'q' ? [0.13, 1.46, -0.13] : [0.15 * k, 1.42, -0.17 * k]; if (type !== 'n') { b.box(...ant, 0.05, 0.13, 0.04, D, 'rubber'); b.tube([ant[0], ant[1] + 0.05, ant[2]], [ant[0] + 0.01, ant[1] + 0.33, ant[2]], 0.008, 0.004, D, 'metal', { seg: 5 }); }
  if (type === 'k') { b.box(0, 1.3, -0.17, 0.2, 0.2, 0.05, D, 'gear'); for (let i = 0; i < 4; i++) b.box(0, 1.22 + i * 0.05, -0.198, 0.17, 0.014, 0.01, 0x4a4d50, 'metal', null, 0); }
  if (type === 'b') { // the sniper's cloak: over the shoulders and down the back
    b.surf(48, 16, (u, v) => { const a = 1.0 + u * (Math.PI * 2 - 2.0), t = v, front = Math.max(0, Math.cos(a)), r = 0.12 + Math.min(1, t * 4) * 0.13 + t * 0.2, f = 1 + 0.07 * t * Math.sin(a * 8 + 1) + 0.025 * t * Math.sin(a * 17), back = Math.cos(a) < 0 ? 1 + 0.42 * Math.min(1, t * 3) * -Math.cos(a) * (1 - t * 0.35) : 1, hem = 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 13); return [Math.sin(a) * r * 1.08 * f, 1.55 - Math.min(t * 0.55, 0.09) - t * (1.02 + hem * t - front * 0.35), Math.cos(a) * r * 0.86 * f * back - 0.01]; }, C.gear2, 'cloth');
    b.ring(0, 1.5, 0.01, 0.16, 0.04, C.gear2, 'cloth', { sz: 0.85, sy: 1.1 });
  }

  // ballistic shields on the left arm
  if (type === 'p' || heavy) {
    const W = heavy ? 0.5 : 0.42, Hh = heavy ? 1.02 : 0.84, m = b.mark, shp = new THREE.Shape(), c = 0.07;
    shp.moveTo(-W / 2 + c, -Hh / 2); shp.lineTo(W / 2 - c, -Hh / 2); shp.lineTo(W / 2, -Hh / 2 + c); shp.lineTo(W / 2, Hh / 2 - c); shp.lineTo(W / 2 - c, Hh / 2); shp.lineTo(-W / 2 + c, Hh / 2); shp.lineTo(-W / 2, Hh / 2 - c); shp.lineTo(-W / 2, -Hh / 2 + c); shp.closePath();
    b.add(new THREE.ExtrudeGeometry(shp, { depth: 0.022, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 1 }), 0x565c63, 'metal', M4(0, 0, -0.01));
    b.box(0, Hh * 0.29, 0.024, W * 0.55, 0.13, 0.016, 0x25282b, 'metal'); b.box(0, Hh * 0.29, 0.03, W * 0.47, 0.095, 0.014, 0xa9bcc6, [0.6, 0.05, 0.12]);
    for (const x of [-1, 1]) for (const yy of [-0.42, -0.05, 0.42]) b.ball(x * (W / 2 - 0.035), yy * Hh, 0.024, 0.012, 0.012, 0.008, 0x6a6e72, 'steel', { seg: 7, rows: 5 });
    b.box(0, 0, -0.04, 0.05, 0.3, 0.05, D, 'rubber'); b.box(0, Hh / 2 - 0.02, 0.012, W * 0.6, 0.012, 0.03, T.glow, [0, 0.4, 1.3], null, 0);
    if (heavy) for (const x of [-0.16, -0.1, 0.1, 0.16]) { b.box(x, 0.12, 0.034, 0.045, 0.05, 0.03, D, 'metal'); b.box(x, 0.12, 0.052, 0.03, 0.034, 0.006, 0xe8f6ff, 'glow', null, 0); }
    const m4 = aim ? M4(0.37 * k, 1.12, 0.32, 0, 0.12, 0.03) : M4(0.44 * k, 1.13, 0.2, 0.04, 0.5, -0.07); b.move(m, m4);
    signs.push(['sign_' + type, heavy ? 0.33 : 0.27, heavy ? 0.36 : 0.29, m4.clone().multiply(M4(0, -Hh * (heavy ? 0.14 : 0.1), 0.026)), 0]);
  }
  return { geo: b.merge(), signs: signs.length ? decals(signs) : null, muzzle, muzzle2: hands.tip2 };
}

// ---------------------------------------------------------------- radio tower target
function tower() {
  const b = new Build(), st = 0x6b7075;
  b.tube([0, -0.3, 0], [0, -0.12, 0], 0.78, 0.74, 0x55585a, 'stone', { seg: 8 }); b.box(0.42, 0.05, 0.3, 0.42, 0.42, 0.34, 0x4a5240, 'paint'); b.box(0.42, 0.1, 0.476, 0.28, 0.2, 0.01, 0xff5a26, [0, 0.3, 1.2], null, 0);
  const H = 3.1; for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) b.tube([x * 0.42, -0.12, z * 0.42], [x * 0.09, H, z * 0.09], 0.035, 0.022, st, 'metal', { seg: 6 });
  for (let i = 0; i < 7; i++) { const y0 = i * 0.43, y1 = y0 + 0.43, r0 = 0.42 - 0.33 * y0 / H, r1 = 0.42 - 0.33 * y1 / H; for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2, P = (r, y, k) => { const x = r * k, z = r; return [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)]; }; b.tube(P(r0, y0, -1), P(r1, y1, 1), 0.012, 0.012, st, 'metal', { seg: 5 }); b.tube(P(r1, y1, -1), P(r1, y1, 1), 0.014, 0.014, st, 'metal', { seg: 5 }); } }
  for (const [y, a, s] of [[2.2, 0.4, 0.34], [2.65, 3.4, 0.26]]) { const m = b.mark; b.add(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, 0.9), 0xc9cdd0, 'paint', M4(0, 0, 0, -Math.PI / 2).scale(new THREE.Vector3(s * 1.3, -s, s * 1.3))); b.add(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, 0.9), 0xc9cdd0, 'paint', M4(0, 0, -0.01, -Math.PI / 2).scale(new THREE.Vector3(s * 1.3, s, s * 1.3))); b.tube([0, 0, -s], [0, 0, 0.1], 0.012, 0.012, st, 'metal', { seg: 5 }); b.move(m, M4(Math.sin(a) * (0.35 + s), y, Math.cos(a) * (0.35 + s), 0, a, 0)); }
  b.tube([0, H, 0], [0, H + 0.6, 0], 0.02, 0.01, st, 'metal', { seg: 5 }); b.ball(0, H + 0.62, 0, 0.055, 0.055, 0.055, 0xff3010, 'lamp', { seg: 8, rows: 6 });
  return b.merge();
}

// ---------------------------------------------------------------- finished pieces
const cache = {};
function parts(type, side) {
  const key = type + side;
  if (cache[key]) return cache[key];
  atlas ||= makeAtlas();
  if (type === 't') return (cache[key] = { base: { geo: tower() } });
  const T = TEAM[side];
  return (cache[key] = { base: base(type, T), legs: legs(type, T), idle: upper(type, T, 'idle'), aim: upper(type, T, 'aim') });
}
let signMat;
export const FIG = 1.02; // size of the figure compared with its base

export function makeFigure(type, side) {
  const P = parts(type, side), root = new THREE.Group(), body = new THREE.Group(), T = TEAM[side];
  signMat ||= new THREE.MeshStandardMaterial({ map: atlas, transparent: true, alphaTest: 0.05, metalness: 0.55, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mat = modelMaterial({ dirt: 0.75, rim: T.glow, rimPower: 0.32 });
  const mesh = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = m === mat; return o; };
  const h = BASE_H[type] || 0.3; body.position.y = h; root.add(body);
  body.add(mesh(P.base.geo));
  if (P.base.signs) body.add(mesh(P.base.signs, signMat));
  const fig = new THREE.Group(), up = new THREE.Group(), out = { root, body, fig, up, mat, type, side, height: type === 't' ? 3.6 : 2.0 * FIG + h };
  if (type !== 't') {
    fig.scale.setScalar(FIG); body.add(fig); fig.add(mesh(P.legs), up);
    const a = mesh(P.idle.geo), c = mesh(P.aim.geo); up.add(a, c); c.visible = false; let s1, s2;
    if (P.idle.signs) { up.add(s1 = mesh(P.idle.signs, signMat), s2 = mesh(P.aim.signs, signMat)); s2.visible = false; }
    out.pose = aim => { a.visible = !aim; c.visible = aim; if (s1) { s1.visible = !aim; s2.visible = aim; } };
    out.muzzle = new THREE.Vector3(...P.aim.muzzle); if (P.aim.muzzle2) out.muzzle2 = new THREE.Vector3(...P.aim.muzzle2);
  } else out.pose = () => {};
  return out;
}
export const iconSvg = (t, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${ICONS[t]}"/></svg>`;
