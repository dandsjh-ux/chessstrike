// Every sound effect is made in the browser from noise and tones. Only the voices are recorded files.
import TIMES from './timings.js';
import { LINES, plain } from './lines.js';

let ac, master, sfx, music, voice, echo, noise, brown;
export const vol = { sfx: 0.8, music: 0.45, voice: 1 };
export function setVolumes() { if (!ac) return; sfx.gain.value = vol.sfx; music.gain.value = vol.music * 0.55; voice.gain.value = vol.voice * 1.25; }

export function startAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(ac.destination);
  [sfx, music, voice] = [0, 0, 0].map(() => { const g = ac.createGain(); g.connect(master); return g; });
  const mk = (sec, f) => { const b = ac.createBuffer(1, ac.sampleRate * sec, ac.sampleRate), d = b.getChannelData(0); f(d); return b; };
  noise = mk(2, d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
  brown = mk(3, d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * 0.03) / 1.01; d[i] = v * 6; } });
  const ir = ac.createBuffer(2, ac.sampleRate * 1.9, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) { const t = i / ac.sampleRate; d[i] = (Math.random() * 2 - 1) * Math.exp(-t * 3.6) * (t < 0.02 ? 0.2 : 1); } }
  echo = ac.createConvolver(); echo.buffer = ir; const eg = ac.createGain(); eg.gain.value = 0.5; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; echo.connect(lp).connect(eg).connect(sfx);
  setVolumes();
}
const now = () => ac.currentTime;
function env(g, t, peak, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
// filtered noise
function hiss(t, { type = 'bandpass', f = 1000, f2, q = 0.8, peak = 0.5, a = 0.002, d = 0.15, wet = 0, buf, to = sfx, rate = 1 }) {
  const s = ac.createBufferSource(); s.buffer = buf || noise; s.loop = true; s.playbackRate.value = rate; const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + a + d); const g = ac.createGain(); env(g, t, peak, a, d); s.connect(b).connect(g); g.connect(to); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w).connect(echo); } s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}
function tone(t, { type = 'sine', f = 200, f2, peak = 0.4, a = 0.002, d = 0.2, wet = 0, to = sfx }) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); const g = ac.createGain(); env(g, t, peak, a, d); o.connect(g).connect(to); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w).connect(echo); } o.start(t); o.stop(t + a + d + 0.05);
}
const bang = (t, v, lo, bright, tail) => { hiss(t, { type: 'highpass', f: 1800 * bright, peak: 0.5 * v, d: 0.035 }); hiss(t, { type: 'lowpass', f: 3800 * bright, f2: 300, peak: 1.0 * v, d: tail, wet: 0.5 }); tone(t, { f: lo, f2: lo * 0.3, peak: 0.9 * v, d: 0.11, wet: 0.2 }); };

const FX = {
  rifle(t) { for (let i = 0; i < 3; i++) bang(t + i * 0.085, 0.55 + Math.random() * 0.1, 170, 1, 0.13); hiss(t + 0.35, { f: 4200, q: 6, peak: 0.05, d: 0.05 }); },
  smg(t) { for (let i = 0; i < 7; i++) bang(t + i * 0.058, 0.3, 230, 1.5, 0.07); },
  sniper(t) { bang(t, 1.05, 120, 1.1, 0.4); hiss(t + 0.03, { type: 'lowpass', f: 1400, f2: 120, peak: 0.5, d: 1.3, wet: 1 }); for (const [k, f] of [[0.55, 2600], [0.68, 1900], [0.8, 2300]]) { hiss(t + k, { f, q: 9, peak: 0.16, d: 0.04 }); tone(t + k, { type: 'square', f: f * 0.4, peak: 0.025, d: 0.03 }); } },
  shotgun(t) { bang(t, 1.15, 95, 0.7, 0.32); hiss(t + 0.01, { type: 'lowpass', f: 900, f2: 90, peak: 0.8, d: 0.5, wet: 0.7 }); hiss(t + 0.48, { f: 1500, q: 4, peak: 0.24, d: 0.07 }); hiss(t + 0.6, { f: 2300, q: 4, peak: 0.24, d: 0.07 }); },
  boom(t) { hiss(t, { type: 'highpass', f: 1200, peak: 0.6, d: 0.08 }); hiss(t, { type: 'lowpass', f: 2600, f2: 60, peak: 1.5, a: 0.004, d: 1.3, wet: 0.8 }); hiss(t, { type: 'lowpass', f: 300, f2: 40, peak: 1.6, d: 1.9, buf: brown }); tone(t, { f: 95, f2: 24, peak: 1.3, d: 0.8 }); for (let i = 0; i < 9; i++) hiss(t + 0.3 + Math.random() * 1.1, { f: 900 + Math.random() * 2600, q: 5, peak: 0.07, d: 0.05 }); },
  hit(t) { hiss(t, { f: 700, q: 1, peak: 0.5, d: 0.08 }); tone(t, { type: 'triangle', f: 150, f2: 60, peak: 0.5, d: 0.12 }); for (const f of [1870, 2790]) tone(t, { f, peak: 0.06, d: 0.18 }); },
  block(t) { for (const [f, p] of [[940, 0.2], [1530, 0.16], [2410, 0.12], [3720, 0.08]]) tone(t, { type: 'triangle', f, peak: p, d: 0.55, wet: 0.4 }); hiss(t, { type: 'highpass', f: 3000, peak: 0.4, d: 0.04 }); },
  smash(t) { for (let i = 0; i < 8; i++) hiss(t + i * 0.025 + Math.random() * 0.03, { f: 500 + Math.random() * 1500, q: 2.5, peak: 0.35, d: 0.09, wet: 0.15 }); tone(t, { f: 130, f2: 50, peak: 0.4, d: 0.2 }); },
  fall(t) { tone(t + 0.28, { f: 110, f2: 45, peak: 0.8, d: 0.22 }); hiss(t + 0.28, { type: 'lowpass', f: 900, f2: 150, peak: 0.6, d: 0.2 }); hiss(t + 0.5, { f: 1500, q: 3, peak: 0.14, d: 0.07 }); },
  lift(t) { hiss(t, { type: 'bandpass', f: 500, f2: 1400, q: 1, peak: 0.12, a: 0.05, d: 0.12 }); },
  step(t) { tone(t, { f: 125, f2: 58, peak: 0.55, d: 0.1 }); hiss(t, { type: 'lowpass', f: 1100, f2: 250, peak: 0.32, d: 0.08 }); },
  jump(t) { hiss(t, { f: 400, f2: 1800, q: 1.2, peak: 0.28, a: 0.06, d: 0.24 }); },
  hook(t) { hiss(t, { type: 'highpass', f: 2400, peak: 0.3, d: 0.05 }); hiss(t + 0.03, { f: 1200, f2: 3800, q: 5, peak: 0.25, a: 0.02, d: 0.35 }); tone(t + 0.3, { type: 'triangle', f: 1800, peak: 0.16, d: 0.15, wet: 0.3 }); },
  jet(t) { hiss(t, { type: 'bandpass', f: 350, f2: 2400, q: 0.7, peak: 1.0, a: 0.75, d: 0.35 }); hiss(t + 0.8, { type: 'lowpass', f: 2600, f2: 110, peak: 1.3, a: 0.05, d: 2.0, wet: 0.4 }); tone(t, { type: 'sawtooth', f: 210, f2: 640, peak: 0.09, a: 0.7, d: 0.4 }); },
  whistle(t) { tone(t, { f: 1900, f2: 520, peak: 0.16, a: 0.03, d: 0.75 }); },
  shield(t) { tone(t, { type: 'sawtooth', f: 160, f2: 420, peak: 0.12, a: 0.02, d: 0.22 }); FX.block(t + 0.12); },
  heal(t) { [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.07, { f, peak: 0.16, d: 0.35, wet: 0.4 })); },
  rally(t) { [[196, 0], [294, 0.12], [392, 0.24], [494, 0.36]].forEach(([f, k]) => { tone(t + k, { type: 'sawtooth', f, peak: 0.13, a: 0.02, d: 0.5, wet: 0.5 }); tone(t + k, { type: 'triangle', f: f * 2, peak: 0.08, a: 0.02, d: 0.4 }); }); },
  promote(t) { [392, 494, 587, 784, 988].forEach((f, i) => { tone(t + i * 0.1, { type: 'triangle', f, peak: 0.22, d: 0.6, wet: 0.5 }); }); },
  pickup(t) { tone(t, { type: 'square', f: 660, peak: 0.07, d: 0.09 }); tone(t + 0.09, { type: 'square', f: 990, peak: 0.07, d: 0.16 }); hiss(t, { f: 900, q: 3, peak: 0.2, d: 0.08 }); },
  flashbang(t) { hiss(t, { type: 'highpass', f: 900, peak: 1.0, d: 0.16, wet: 0.7 }); tone(t + 0.03, { f: 3400, peak: 0.12, d: 1.4 }); },
  radio(t) { hiss(t, { f: 2200, q: 2, peak: 0.16, d: 0.12 }); tone(t + 0.1, { type: 'square', f: 1250, peak: 0.05, d: 0.08 }); tone(t + 0.22, { type: 'square', f: 1250, peak: 0.05, d: 0.08 }); },
  click(t) { tone(t, { type: 'square', f: 1150, f2: 800, peak: 0.05, d: 0.03 }); hiss(t, { f: 3200, q: 2, peak: 0.08, d: 0.02 }); },
  select(t) { tone(t, { type: 'triangle', f: 520, peak: 0.12, d: 0.06 }); tone(t + 0.05, { type: 'triangle', f: 780, peak: 0.12, d: 0.09 }); },
  no(t) { tone(t, { type: 'square', f: 190, peak: 0.07, d: 0.08 }); tone(t + 0.1, { type: 'square', f: 150, peak: 0.07, d: 0.12 }); },
  turn(t) { tone(t, { type: 'sawtooth', f: 98, peak: 0.2, a: 0.02, d: 0.6, wet: 0.5 }); hiss(t, { type: 'lowpass', f: 500, f2: 80, peak: 0.5, d: 0.4, wet: 0.4 }); tone(t + 0.02, { f: 65, peak: 0.6, d: 0.45 }); },
  check(t) { for (let i = 0; i < 3; i++) { tone(t + i * 0.17, { type: 'square', f: 880, peak: 0.08, d: 0.1 }); tone(t + i * 0.17, { type: 'square', f: 1108, peak: 0.05, d: 0.1 }); } },
  buy(t) { [880, 1175, 1568].forEach((f, i) => tone(t + i * 0.055, { type: 'triangle', f, peak: 0.15, d: 0.18 })); hiss(t, { type: 'highpass', f: 5000, peak: 0.1, d: 0.1 }); },
  win(t) { [[262, 0, 0.35], [330, 0, 0.35], [392, 0, 0.35], [349, 0.38, 0.35], [440, 0.38, 0.35], [523, 0.38, 0.35], [392, 0.78, 1.6], [494, 0.78, 1.6], [587, 0.78, 1.6], [784, 0.78, 1.6]].forEach(([f, k, d]) => { tone(t + k, { type: 'sawtooth', f, peak: 0.09, a: 0.03, d, wet: 0.5 }); tone(t + k, { type: 'triangle', f, peak: 0.12, a: 0.02, d, wet: 0.3 }); }); for (const k of [0, 0.38, 0.78]) tone(t + k, { f: 90, f2: 50, peak: 0.7, d: 0.4 }); },
  lose(t) { [[294, 0], [277, 0.4], [262, 0.8], [196, 1.3]].forEach(([f, k]) => { tone(t + k, { type: 'sawtooth', f, peak: 0.11, a: 0.04, d: k > 1 ? 1.8 : 0.45, wet: 0.6 }); tone(t + k, { type: 'triangle', f: f / 2, peak: 0.2, a: 0.04, d: k > 1 ? 1.8 : 0.45 }); }); },
};
export function play(name, delay = 0) { if (ac && vol.sfx > 0 && FX[name]) FX[name](now() + 0.005 + delay); }

// ---------------------------------------------------------------- background: wind, birds, and a slow drum
let amb = null, beat = null;
export function ambience(theme) {
  stopAmbience(); if (!ac) return;
  const g = ac.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(1, now() + 2.5); g.connect(sfx); const nodes = [], loop = (buf, type, f, v, lfo) => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; const k = ac.createGain(); k.gain.value = v; s.connect(b).connect(k).connect(g); if (lfo) { const o = ac.createOscillator(), og = ac.createGain(); o.frequency.value = lfo; og.gain.value = v * 0.6; o.connect(og).connect(k.gain); o.start(); nodes.push(o); } s.start(); nodes.push(s); };
  const T = { desert: ['wind', 420], dusk: ['wind', 380], jungle: ['jungle'], urban: ['city'], arctic: ['wind', 700], fortress: ['city'] }[theme] || ['wind', 400];
  if (T[0] === 'wind') { loop(noise, 'bandpass', T[1], 0.05, 0.11); loop(brown, 'lowpass', 300, 0.12, 0.07); } else if (T[0] === 'jungle') { loop(noise, 'bandpass', 5200, 0.012, 7.3); loop(brown, 'lowpass', 500, 0.07, 0.1); } else { loop(brown, 'lowpass', 180, 0.26, 0.05); loop(noise, 'bandpass', 800, 0.008, 0.09); }
  const timer = setInterval(() => { if (document.hidden || ac.state !== 'running') return; const t = now(); if (T[0] === 'jungle' && Math.random() < 0.6) { const f = 1800 + Math.random() * 1900, n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) tone(t + i * 0.13, { f: f * (1 + Math.random() * 0.1), f2: f * (Math.random() < 0.5 ? 1.35 : 0.75), peak: 0.03, a: 0.02, d: 0.08, wet: 0.6 }); } if (T[0] === 'city' && Math.random() < 0.25) { hiss(t, { type: 'lowpass', f: 260, f2: 60, peak: 0.35, a: 0.05, d: 1.6, wet: 1, buf: brown }); } }, 2600);
  amb = { g, nodes, timer };
}
export function stopAmbience() { if (!amb) return; const a = amb; amb = null; clearInterval(a.timer); a.g.gain.cancelScheduledValues(now()); a.g.gain.setTargetAtTime(0, now(), 0.3); setTimeout(() => { a.nodes.forEach(n => n.stop()); a.g.disconnect(); }, 1500); }

// Quiet music: a drum pattern, a low bass and slow chords. "tension" adds more drums.
export let tension = 0; export const setTension = v => { tension = v; };
export function startMusic() {
  if (!ac || beat) return; let step = 0, next = now() + 0.1; const bass = [55, 55, 65.4, 49], pad = [[220, 261.6, 329.6], [220, 261.6, 349.2], [196, 261.6, 329.6], [196, 246.9, 293.7]];
  beat = setInterval(() => { if (ac.state !== 'running') return; if (next < now() - 0.5) next = now() + 0.05; while (next < now() + 0.4) { const s = step % 16, bar = Math.floor(step / 16) % 4, t = next, to = music; if (s === 0 || s === 10 || (tension && s === 6)) { tone(t, { f: 82, f2: 40, peak: 0.55, d: 0.28, to }); hiss(t, { type: 'lowpass', f: 500, f2: 90, peak: 0.22, d: 0.12, to }); } if (s === 4 || s === 12) hiss(t, { f: 1700, q: 0.7, peak: 0.1 + tension * 0.05, d: 0.09, to }); if (s % 2 === 0 || tension) hiss(t, { type: 'highpass', f: 7000, peak: s % 4 === 2 ? 0.05 : 0.025, d: 0.03, to }); if (s % 4 === 0 || (tension && s % 2 === 0)) tone(t, { type: 'sawtooth', f: bass[bar], peak: 0.09, a: 0.01, d: 0.2, to }); if (s === 0) for (const f of pad[bar]) { tone(t, { type: 'triangle', f, peak: 0.05, a: 0.7, d: 1.7, to }); tone(t, { type: 'sine', f: f * 1.004, peak: 0.04, a: 0.9, d: 1.5, to }); } step++; next += 0.148; } }, 120);
}
export function stopMusic() { clearInterval(beat); beat = null; }

// ---------------------------------------------------------------- voices
const clips = new Map(); let cur = null, token = 0; export let onLine = () => {};
export const setLineHandler = f => { onLine = f; };
async function load(id) { if (!clips.has(id)) clips.set(id, fetch(`audio/${id}.mp3`).then(r => { if (!r.ok) throw new Error(id); return r.arrayBuffer(); }).then(b => ac.decodeAudioData(b)).catch(e => { clips.delete(id); throw e; })); return clips.get(id); }
export function preload(ids) { if (ac) ids.forEach(id => load(id).catch(() => {})); }
// pri: 2 = lessons and briefings, 1 = important radio calls, 0 = soldiers talking. A line never interrupts a more important one.
export async function say(id, pri = 0, show = pri > 0) {
  if (!LINES[id]) return; if (cur && cur.pri > pri) return; stopVoice(); const me = ++token, line = { id, pri }; cur = line; const text = plain(LINES[id].t);
  if (show) onLine({ id, text, words: TIMES[id] || [], time: () => 0 });
  const wait = ms => new Promise(ok => setTimeout(ok, ms));
  try {
    if (!ac || vol.voice <= 0) throw new Error('muted'); const buf = await load(id); if (me !== token) return; const s = ac.createBufferSource(); s.buffer = buf; s.connect(voice); line.src = s; const t0 = now(); s.start(); if (pri > 0) music.gain.setTargetAtTime(vol.music * 0.2, now(), 0.15);
    if (show) onLine({ id, text, words: TIMES[id] || [], time: () => now() - t0 });
    await Promise.race([new Promise(ok => { s.onended = ok; }), wait(buf.duration * 1000 + 1500)]);
  } catch { if (show) await wait(Math.min(9000, 900 + text.length * 48)); }
  if (me === token) { cur = null; if (ac) music.gain.setTargetAtTime(vol.music * 0.55, now(), 0.5); if (show) onLine(null); }
}
export function stopVoice() { token++; if (cur) { try { cur.src?.stop(); } catch { /* already finished */ } cur = null; onLine(null); if (ac) music.gain.setTargetAtTime(vol.music * 0.55, now(), 0.3); } }
export const talking = () => !!cur;
