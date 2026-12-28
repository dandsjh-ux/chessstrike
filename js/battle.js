// One battle: camera, clicks, animations, turns and the computer player.
import * as THREE from 'three';
import { UNITS, ABILITIES, POWERS, TERRAIN, PICKUPS, GOALS, TEAMS } from './data.js';
import * as E from './engine.js';
import { think } from './ai.js';
import { makeFigure, iconSvg, TEAM, FIG } from './figures.js';
import { World } from './world.js';
import { FX } from './fx.js';
import * as S from './sound.js';

const V3 = THREE.Vector3, $ = s => document.querySelector(s), ease = k => k * k * (3 - 2 * k), key = (x, y) => x + ',' + y;
const CHEST = 1.25;

export class Battle {
  constructor(renderer, scene, camera, quality, hud) {
    Object.assign(this, { renderer, scene, camera, hud }); this.world = new World(scene, renderer, quality); this.fx = new FX(scene, this.world); this.figs = new Map(); this.group = new THREE.Group(); scene.add(this.group);
    this.cam = { x: 0, z: 0, yaw: 0, pitch: 0.92, dist: 40, tx: 0, tz: 0, tyaw: 0, tpitch: 0.92, tdist: 40 }; this.timers = []; this.gen = 0; this.speed = 1; this.orbit = false; this.tags = $('#tags'); this.fastAI = false;
    try { this.worker = new Worker(new URL('./ai-worker.js', import.meta.url), { type: 'module' }); this.worker.onerror = () => { this.worker = null; this.pending?.(null); }; this.worker.onmessage = e => this.pending?.(e.data); } catch { this.worker = null; }
    this.input();
  }
  wait(s) { return new Promise(ok => this.timers.push({ t: s, ok })); }
  tween(dur, f) { return new Promise(ok => this.timers.push({ t: dur, dur, f, ok })); }

  // ---------------------------------------------------------------- setting up
  load(level, opt = {}) {
    this.gen++; this.timers = []; this.pending = null; this.fx.clear(); for (const f of this.figs.values()) this.drop(f); this.figs.clear(); this.group.clear();
    this.level = level; this.opt = opt; this.st = E.createState(level, opt); this.busy = false; this.sel = null; this.mode = null; this.hover = null; this.undoSt = null; this.lost = [0, 0]; this.speed = 1; this.rules = null; this.danger = false; this.shown = null;
    if (opt.recruits) { const k = this.st.units.find(u => u.type === 'k' && u.side === 0); for (const t of opt.recruits) { const s = E.nearestFree(this.st, k.x, k.y - 1); if (s) this.st.units.push({ ...k, tag: '', cd: 0, id: this.st.nextId++, type: t, x: s[0], y: s[1], hp: this.st.stats[0][t].hp, max: this.st.stats[0][t].hp }); } }
    this.world.build(level); for (const u of this.st.units) this.spawn(u);
    const c = this.cam, d = this.fit(); Object.assign(c, { x: 0, z: 0, tx: 0, tz: 0, yaw: 0.5, tyaw: 0.18, pitch: 0.7, tpitch: 0.92, dist: d * 1.35, tdist: d }); this.fit0 = d;
  }
  fit() { const a = innerWidth / innerHeight, w = this.world.w * 2 + 3, h = this.world.h * 2 + 3; return Math.min(86, Math.max(h * 1.42, (w * 1.95) / Math.max(0.5, a)) + 6.5); }
  spawn(u) {
    const f = makeFigure(u.type, u.side); f.root.position.copy(this.world.pos(u.x, u.y)); f.root.rotation.y = u.side === 0 ? Math.PI : 0; f.yaw = f.root.rotation.y; f.id = u.id; f.phase = Math.random() * 6; this.group.add(f.root);
    const el = f.tag = document.createElement('div'); el.className = 'tag s' + u.side; this.tags.append(el); this.figs.set(u.id, f); this.tagFor(u); return f;
  }
  drop(f) { f.tag?.remove(); this.group.remove(f.root); f.mat.dispose(); f.bubble && this.scene.remove(f.bubble); }
  tagFor(u, extra = '') {
    const f = this.figs.get(u.id); if (!f) return; const icons = (u.shield ? '<i class="st sh">' + this.hud.icon('shield') + '</i>' : '') + (u.buff ? '<i class="st bf">+1</i>' : '') + (u.stun ? '<i class="st zz">' + this.hud.icon('flash') + '</i>' : ''); let pips = ''; for (let i = 0; i < u.max; i++) pips += `<b class="${i < u.hp ? 'on' : ''}"></b>`;
    const html = `<span class="ti">${iconSvg(u.type)}</span><span class="pips">${pips}</span>${icons}${extra}`; if (f.html !== html) { f.tag.innerHTML = html; f.html = html; }
    f.tag.classList.toggle('spent', u.side === this.st.side && u.type !== 't' && u.moved && u.shot);
    this.bubble(f, u.shield > 0);
  }
  bubble(f, on) { // the see-through shield around a protected soldier
    if (on && !f.bubble) { const g = new THREE.SphereGeometry(1.02, 24, 16), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(TEAM[f.side].glow) }, t: { value: 0 } }, vertexShader: 'varying vec3 n, v; varying float y; void main(){ y = position.y; n = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); v = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: 'varying vec3 n, v; varying float y; uniform vec3 c; uniform float t; void main(){ float f = pow(clamp(1. - abs(dot(normalize(n), normalize(v))), 0., 1.), 2.); gl_FragColor = vec4(c * (f * 1.3 + .05 + .1 * step(.93, fract(y * 3. - t * .5))), 1.); }' }); f.bubble = new THREE.Mesh(g, m); f.bubble.scale.y = 1.25; f.bubble.position.y = 1.2; f.root.add(f.bubble); }
    if (!on && f.bubble) { f.root.remove(f.bubble); f.bubble.geometry.dispose(); f.bubble.material.dispose(); f.bubble = null; }
  }
  sync() { // put every figure where the rules say it is (used after undo)
    for (const u of this.st.units) { const f = this.figs.get(u.id); f.root.position.copy(this.world.pos(u.x, u.y)); this.tagFor(u); }
  }

  rebuild() { for (const f of this.figs.values()) this.drop(f); this.figs.clear(); for (const u of this.st.units) this.spawn(u); }

  start() { this.hud.battle(this); this.turnStart(true); }
  isHuman(side = this.st.side) { return side === 0 || this.opt.versus === 'human'; }

  // ---------------------------------------------------------------- turns
  async turnStart(first) {
    const g = this.gen, st = this.st, side = st.side, human = this.isHuman(); this.undoSt = null; this.deselect(); for (const u of st.units) this.tagFor(u); this.hud.refresh();
    if (this.opt.versus === 'human') { this.cam.tyaw = Math.round((this.cam.tyaw - (side ? Math.PI : 0)) / (Math.PI * 2)) * Math.PI * 2 + (side ? Math.PI : 0) + 0.18; this.cam.tx = this.cam.tz = 0; }
    if (this.level.tutorial && first) { this.busy = false; this.onTurn?.(side, first); return; }
    this.busy = true; const check = E.givesCheck(st, 1 - side), name = this.opt.versus === 'human' ? TEAMS[side].full : human ? 'Your turn' : 'Enemy turn';
    S.play('turn'); this.hud.banner(name, check && human ? 'Check! Your King is in danger.' : 'Round ' + st.round, side); S.setTension(check || st.units.filter(u => u.side === 0).length < 4 ? 1 : 0);
    if (check && human) { S.play('check', 0.4); S.say('a_check', 1, false); } else if (this.opt.versus === 'human') S.say(side ? 'a_red' : 'a_blue', 1, false); else if (!this.level.tutorial) S.say(human ? 'a_you' : 'a_enemy', 0);
    await this.wait(human ? 0.75 : 1.0); if (g !== this.gen) return; this.busy = false; this.hud.refresh();
    if (!human) this.enemyTurn(); else this.onTurn?.(side, first);
  }
  async enemyTurn() {
    const g = this.gen, st = this.st, view = [this.cam.tx, this.cam.tz]; this.busy = true; let acts;
    if (st.passive) acts = [{ a: 'end' }];
    else {
      acts = await new Promise(ok => { if (!this.worker) return ok(null); this.pending = ok; const { ...plain } = st; this.worker.postMessage({ st: plain, level: this.opt.level ?? 1 }); });
      if (g !== this.gen) return; acts ||= think(st, this.opt.level ?? 1);
    }
    for (const a of acts) { if (st.over || !E.legal(st, a)) continue; if (a.a === 'end') [this.cam.tx, this.cam.tz] = view; await this.perform(a); if (g !== this.gen) return; await this.wait(0.28); if (g !== this.gen) return; }
    if (!st.over && st.side === 1 && !acts.some(a => a.a === 'end')) await this.perform({ a: 'end' });
  }

  // ---------------------------------------------------------------- doing an action and showing it
  async act(a) {
    if (this.busy || !this.isHuman() || !E.legal(this.st, a) || (this.rules && !this.rules(a))) { S.play('no'); return false; }
    this.undoSt = a.a === 'move' ? { st: E.clone(this.st), id: a.id } : null; await this.perform(a); return true;
  }
  async perform(a) {
    const g = this.gen, st = this.st, side = st.side, u = a.id && E.byId(st, a.id), type = u?.type; this.busy = true; this.tilesOff(); this.fx.point(null);
    const ev = E.apply(st, a); this.hud.refresh(); if (ev.some(e => ['pickup', 'promote', 'over'].includes(e.k))) this.undoSt = null;
    if (type && side === 0 && a.a !== 'end' && Math.random() < (a.a === 'ability' ? 1 : 0.55)) S.say(`${type}_${a.a === 'ability' ? 'abil' : a.a}`, 0);
    if (!this.isHuman(side) && (a.x ?? -1) >= 0) { const p = this.world.pos(a.x, a.y); this.cam.tx = p.x * 0.55; this.cam.tz = p.z * 0.55; }
    try { await this.playEvents(ev, a); } catch (e) { console.error(e); if (g === this.gen) this.rebuild(); } // a drawing problem must never stop the battle
    if (g !== this.gen) return;
    this.busy = false; for (const w of st.units) this.tagFor(w); this.hud.refresh(); this.onAct?.(a, ev, side);
    const over = ev.find(e => e.k === 'over'); if (over) { this.busy = true; this.speed = 1; await this.wait(1.4); if (g === this.gen) this.onOver?.(over.win); return; }
    if (a.a === 'end') this.turnStart(); else if (this.isHuman(side)) { const w = u && E.byId(st, u.id); if (w) this.select(w.id, true); else this.showTiles(); if (st.orders < 1 && !this.level.tutorial) S.say('a_orders', 0); }
  }

  async playEvents(ev, a) {
    const g = this.gen, w = this.world, fx = this.fx, live = () => g === this.gen;
    for (let i = 0; i < ev.length; i++) {
      const e = ev[i], f = e.id && this.figs.get(e.id), p = e.x !== undefined ? w.pos(e.x, e.y) : null; if (!live()) return;
      if (e.k === 'move') await this.walk(f, e);
      else if (e.k === 'shoot') await this.fire(f, e, ev.slice(i + 1));
      else if (e.k === 'ability') await this.ability(f, e);
      else if (e.k === 'hit') {
        S.play('hit', 0.02); if (f) { this.number(p, '-' + e.dmg, e.high ? 'High ground +1' : e.cover ? 'Cover -1' : ''); f.mat.userData.u.uFlash.value = 0.85; this.fx.sparks(p.clone().setY(p.y + CHEST), 12); const q = f.body; this.tween(0.3, k => { f.mat.userData.u.uFlash.value = 0.85 * (1 - k); q.position.x = Math.sin(k * 30) * 0.07 * (1 - k); q.rotation.z = Math.sin(k * 22) * 0.05 * (1 - k); }); const v = E.byId(this.st, e.id); if (v) this.tagFor({ ...v, hp: e.hp }); else this.hpZero(f); }
        if (!ev[i + 1] || !['hit', 'die', 'block', 'break'].includes(ev[i + 1].k)) await this.wait(0.25);
      } else if (e.k === 'block') { S.play('block'); this.number(p, 'Blocked', '', 'good'); if (f) { this.fx.sparks(p.clone().setY(p.y + CHEST), 16, [1, 2.4, 4]); const v = E.byId(this.st, e.id); if (v) this.tagFor(v); } await this.wait(0.2); }
      else if (e.k === 'die') await this.die(f, e, ev.slice(i + 1));
      else if (e.k === 'boom') { if (e.why === 'barrel' && i) await this.wait(0.14); if (!live()) return; S.play('boom'); fx.explosion(p, e.big ? 1.1 : 0.9); await this.wait(0.12); }
      else if (e.k === 'break') { w.breakProp(e.x, e.y); const L = { W: [0xa35a42, 26], c: [0x9a7448, 18], s: [0xb8a17a, 14], b: [0xb2331e, 10] }[e.was]; fx.debris(p, L[1], L[0], 5.5, 0.24); fx.puff(p, 6, [0.68, 0.6, 0.5], 0.9); if (e.was !== 'b') S.play('smash'); if (!ev[i + 1] || ev[i + 1].k !== 'break') await this.wait(0.12); }
      else if (e.k === 'shield') { S.play('shield'); if (f) { fx.aura(w.pos(...this.at(e.id)), f.side ? [3, 1, 0.4] : [0.5, 1.8, 3.2]); this.tagFor(E.byId(this.st, e.id)); } await this.wait(0.35); }
      else if (e.k === 'cheer') { const q = f.root.position; fx.aura(q, [0.6, 3, 1], 14); this.number(q, e.heal ? 'Healed' : '+1 +1', '', 'good'); if (e.heal) S.play('heal'); this.tagFor(E.byId(this.st, e.id)); await this.wait(0.1); }
      else if (e.k === 'pickup') { S.play('pickup'); w.takeBox(e.x, e.y); fx.aura(p, [3, 2.2, 0.6]); this.number(p, PICKUPS[e.kind], '', 'good'); await this.wait(0.35); }
      else if (e.k === 'promote') { S.play('promote'); fx.aura(p, [4, 2.8, 0.7], 40, 3.4); fx.flash(p.clone().setY(2), 60, 0xffc850, 0.8); await this.wait(0.3); if (!live()) return; const yaw = f.yaw; this.drop(f); this.figs.delete(e.id); const n = this.spawn(E.byId(this.st, e.id)); n.yaw = n.root.rotation.y = yaw; this.number(p, 'Promotion!', '', 'good'); S.say('a_promo', 1, false); await this.wait(0.7); }
      else if (e.k === 'power') await this.power(e, f, p);
      else if (e.k === 'stun') { this.tagFor(E.byId(this.st, e.id)); this.number(f.root.position, 'Stunned', '', ''); }
      else if (e.k === 'held') { S.play('pickup'); this.hud.toast(`Zone held: ${e.n} of ${this.st.need}`); if (e.n === 1) S.say('a_zone', 1, false); await this.wait(0.8); }
      else if (e.k === 'spawn') { if (!ev.slice(0, i).some(q => q.k === 'spawn')) { S.play('radio'); S.say('a_more', 1, false); this.hud.toast('More enemies are arriving!'); } const n = this.spawn(E.byId(this.st, e.id)); this.tween(0.5, k => { n.root.position.y = p.y + 7 * (1 - k * k); }).then(() => { if (live()) { S.play('step'); fx.puff(p, 8); } }); await this.wait(0.22); }
    }
  }
  at(id) { const u = E.byId(this.st, id); return [u.x, u.y]; }
  hpZero(f) { f.tag.querySelectorAll('.on').forEach(b => b.classList.remove('on')); }

  async face(f, p, fast) { const d = Math.atan2(p.x - f.root.position.x, p.z - f.root.position.z); let q = ((d - f.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; const a = f.yaw; f.yaw = a + q; if (Math.abs(q) > 0.05) await this.tween(fast ? 0.1 : 0.17, k => { f.root.rotation.y = a + q * ease(k); }); }
  async walk(f, e) {
    const a = this.world.pos(...e.from), b = this.world.pos(...e.to), n = Math.max(Math.abs(e.to[0] - e.from[0]), Math.abs(e.to[1] - e.from[1])); await this.face(f, b);
    if (e.leap) { S.play('jump'); const h = e.fly ? 3.2 : 2.3; await this.tween(e.fly ? 0.62 : 0.52, k => { f.root.position.lerpVectors(a, b, ease(k)); f.root.position.y += Math.sin(k * Math.PI) * h; f.body.rotation.x = Math.sin(k * Math.PI * 2) * 0.22; }); f.body.rotation.x = 0; this.fx.puff(b, 9, undefined, 0.8); this.fx.shake(0.1); S.play('step'); return; }
    S.play('lift'); // each square is one short hop, like a hand moving a chess piece
    for (let i = 0; i < n; i++) { const p = this.world.pos(e.from[0] + Math.sign(e.to[0] - e.from[0]) * i, e.from[1] + Math.sign(e.to[1] - e.from[1]) * i), q = this.world.pos(e.from[0] + Math.sign(e.to[0] - e.from[0]) * (i + 1), e.from[1] + Math.sign(e.to[1] - e.from[1]) * (i + 1)), up = Math.max(0, q.y - p.y) * 0.5 + 0.34; await this.tween(n > 2 ? 0.17 : 0.23, k => { f.root.position.lerpVectors(p, q, k); f.root.position.y = p.y + (q.y - p.y) * ease(k) + Math.sin(k * Math.PI) * up; f.body.rotation.x = Math.sin(k * Math.PI) * 0.09; }); f.body.rotation.x = 0; S.play('step'); this.fx.puff(q, 4, undefined, 0.5, 0.3, 0.35); }
    f.root.position.copy(b);
  }
  gunPoint(f, second) { f.root.updateMatrixWorld(true); return f.up.localToWorld((second && f.muzzle2 || f.muzzle).clone()); }
  async fire(f, e, next, beam) {
    const to = this.world.pos(...e.to), hit = next[0], tgt = to.clone().setY(to.y + (hit?.k === 'break' ? 0.6 : CHEST)), gun = UNITS[e.type || f.type].gun; await this.face(f, to); f.pose(true); await this.wait(0.16); if (next.some(n => n.k === 'die' && n.type === 'k')) this.slow(tgt);
    S.play(beam ? 'sniper' : gun); const kick = f.up, back = gun === 'shotgun' || gun === 'sniper' ? 0.14 : 0.05, shots = { rifle: 3, smg: 7, sniper: 1, shotgun: 1 }[gun], gap = gun === 'smg' ? 0.058 : 0.085;
    for (let i = 0; i < shots; i++) {
      const m = this.gunPoint(f, i % 2), d = tgt.clone().sub(m).normalize(), spread = () => new V3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.4); this.fx.muzzle(m, d, gun === 'smg' ? 0.7 : gun === 'rifle' ? 0.9 : 1.5); this.fx.shake(gun === 'sniper' || gun === 'shotgun' ? 0.2 : 0.04);
      if (beam) this.fx.beam(m, tgt, [1.2, 3, 5], 0.12, 0.8); else if (gun === 'sniper') { this.fx.beam(m, tgt, [3, 2.4, 1.6], 0.05, 0.45); } else for (let k = 0; k < (gun === 'shotgun' ? 7 : 1); k++) this.fx.tracer(m, tgt.clone().add(spread()), gun === 'shotgun' ? 0.025 : 0.035);
      this.tween(0.12, k => { kick.position.z = -back * (1 - k); kick.rotation.x = -back * 0.8 * (1 - k); }); if (i < shots - 1) await this.wait(gap);
    }
    await this.wait(0.07); this.wait(0.55).then(() => { if (this.figs.get(f.id) === f) f.pose(false); });
  }
  async ability(f, e) {
    const a = this.world.pos(...e.from), b = this.world.pos(...e.to); this.hud.toast(ABILITIES[e.key].name);
    if (e.key === 'grapple') { await this.face(f, b); S.play('hook'); this.fx.beam(a.clone().setY(a.y + 1.6), b.clone().setY(b.y + 0.2), [1.4, 1.5, 1.6], 0.05, 0.7); await this.wait(0.22); }
    if (e.key === 'rally') { S.play('rally'); this.fx.aura(a, [4, 2.6, 0.6], 34, 3); this.fx.flash(a.clone().setY(2), 40, 0xffc850, 0.6); await this.wait(0.4); }
    if (e.key === 'pierce') await this.fire(f, { to: e.to, type: 'b' }, [{ k: 'x' }], true);
    if (e.key === 'breach') { await this.face(f, b); S.play('lift'); await this.fx.lob(a.clone().setY(a.y + 1.4), b.clone().setY(b.y + 0.4), 1.8, 0.55); }
    if (e.key === 'airstrike') await this.jetRun(b);
  }
  async jetRun(b) { const d = new V3(-Math.sin(this.cam.yaw + 0.5), 0, -Math.cos(this.cam.yaw + 0.5)); S.play('jet'); S.play('radio'); this.fx.flyby(b, d, this.camera.position); await this.wait(0.5); S.play('whistle'); const s = b.clone().addScaledVector(d, -7).setY(9.5); this.fx.bomb(s.clone().add(new V3(0.5, 0, 0.3)), b.clone().add(new V3(0.8, 0.2, 0.6)), 0.62).then(() => {}); await this.fx.bomb(s, b.clone().setY(b.y + 0.2), 0.55); }
  async power(e, f, p) {
    this.hud.toast(POWERS[e.kind].name); if (e.kind === 'mortar') { S.play('whistle'); await this.fx.bomb(p.clone().add(new V3(2, 16, 2)), p.clone().setY(p.y + 0.2), 0.85); }
    if (e.kind === 'flash') { S.play('flashbang'); this.fx.flash(p.clone().setY(p.y + 1.6), 400, 0xffffff, 0.5); this.fx.puff(p, 10, [0.9, 0.9, 0.95], 1.2); await this.wait(0.4); }
    if (e.kind === 'adren') { S.play('heal'); this.fx.aura(p, [3.4, 3, 0.6], 26, 3); await this.wait(0.35); } if (e.kind === 'radio') { S.play('radio'); this.fx.aura(p, [0.6, 2, 3.6], 26, 3); await this.wait(0.35); }
  }
  async die(f, e) {
    if (!f) return; this.lost[e.side]++; const p = f.root.position, side = Math.random() < 0.5 ? 1 : -1; f.tag.classList.add('gone'); S.play('fall'); this.figs.delete(e.id); this.bubble(f, false);
    if (e.type === 't') { S.play('boom'); this.fx.explosion(p, 1.2); this.fx.debris(p.clone().setY(1), 30, 0x6b7075, 6, 0.2); this.group.remove(f.root); this.drop(f); await this.wait(0.7); return; }
    if (e.type !== 'k') { if (e.side === 0 && this.opt.versus !== 'human') S.say('a_lost', 1, false); else if (Math.random() < 0.5) S.say('a_kill', 0); }
    this.tween(0.42, k => { f.body.rotation.z = side * 1.5 * k * k; f.body.position.y += 0; }).then(() => { this.fx.puff(p, 10, undefined, 1); this.fx.debris(p.clone(), 7, 0x3a3f45, 3.5, 0.1); return this.wait(0.5); }).then(() => this.tween(0.6, k => { f.root.position.y = p.y - 0; f.body.scale.setScalar(Math.max(0.01, 1 - k)); })).then(() => this.drop(f)); await this.wait(e.type === 'k' ? 1.1 : 0.45);
  }
  slow(p) { this.speed = 0.32; this.cam.tx = p.x; this.cam.tz = p.z; this.cam.tdist = this.fit0 * 0.55; this.wait(1.0).then(() => { this.speed = 1; this.cam.tdist = this.fit0 * 0.85; }); }
  number(p, text, note = '', cls = 'bad') { const el = document.createElement('div'); el.className = 'num ' + cls; el.innerHTML = `${text}${note ? `<small>${note}</small>` : ''}`; this.tags.append(el); const q = p.clone().setY(p.y + 2.3); this.tween(1.25, k => { const s = this.project(q.clone().setY(q.y + k * 1.1)); el.style.transform = `translate(-50%,-50%) translate(${s.x}px,${s.y}px) scale(${k < 0.12 ? 0.5 + k * 5 : 1})`; el.style.opacity = k > 0.7 ? (1 - k) / 0.3 : 1; }).then(() => el.remove()); setTimeout(() => el.remove(), 6000); }
  undo() { if (this.busy || !this.undoSt || this.rules) return; const { st, id } = this.undoSt; this.undoSt = null; this.st = st; S.play('lift'); this.sync(); this.hud.refresh(); this.select(id, true); }

  // ---------------------------------------------------------------- choosing
  select(id, quiet) { const u = E.byId(this.st, id); if (!u) return; const same = this.sel === id; this.sel = id; this.mode = null; if (!quiet) { S.play('select'); if (!same && u.side === 0 && u.type !== 't' && Math.random() < 0.6) S.say(u.type + '_sel', 0); this.onSelect?.(u); } this.showTiles(); this.hud.refresh(); }
  deselect() { this.sel = null; this.mode = null; this.shown = null; this.tilesOff(); this.showTiles(); this.hud.refresh(); }
  tilesOff() { this.fx.setTiles([]); for (const f of this.figs.values()) f.aimTag?.remove(), (f.aimTag = null); }
  preview(list) { // damage numbers over targets: [unit, damage]
    for (const f of this.figs.values()) { f.aimTag?.remove(); f.aimTag = null; }
    for (const [u, d] of list) { const f = this.figs.get(u.id); if (!f) continue; const el = (f.aimTag = document.createElement('div')); el.className = 'aim' + (u.shield ? ' blocked' : d >= u.hp ? ' kill' : ''); el.innerHTML = u.shield ? this.hud.icon('shield') : (d >= u.hp ? this.hud.icon('skull') : '') + '-' + d; f.tag.append(el); }
  }
  own(u) { return u && u.side === this.st.side && this.isHuman() && u.type !== 't'; }
  showTiles(still) {
    const st = this.st, u = this.sel && E.byId(st, this.sel), out = [], aim = []; if (!st || this.busy) { this.tilesOff(); return; }
    if (this.mode) {
      const cells = this.mode.cells, c = this.mode.power ? { mortar: 'ability', flash: 'shoot' }[this.mode.power] || 'heal' : 'ability', big = cells.length > 60; for (const [x, y] of cells) out.push([x, y, c, big ? 0.35 : 1, still]);
      const h = this.hover, kind = this.mode.power || this.mode.ability; if (h && cells.some(([x, y]) => x === h[0] && y === h[1])) {
        if (['mortar', 'airstrike', 'breach'].includes(kind)) { const add = kind === 'breach' ? st.stats[u.side].r.blast : 0; for (let y = h[1] - 1; y <= h[1] + 1; y++) for (let x = h[0] - 1; x <= h[0] + 1; x++) if (E.inside(st, x, y)) { out.push([x, y, 'blast', 1, true]); const t = E.unitAt(st, x, y); if (t) aim.push([t, (x === h[0] && y === h[1] ? 3 : 2) + add]); } }
        else if (kind === 'pierce') for (const [x, y] of E.pierceLine(st, u, ...h)) { out.push([x, y, 'blast', 1, true]); const t = E.unitAt(st, x, y); if (t && t.side !== u.side) aim.push([t, st.stats[u.side].b.dmg[0] + (u.buff ? 1 : 0) + (E.cell(st, u.x, u.y) === '^' && E.cell(st, x, y) !== '^' ? 1 : 0)]); }
        else out.push([...h, 'sel', 1.6, true]);
      }
    } else if (u) {
      out.push([u.x, u.y, 'sel', 1.6, true]);
      if (this.own(u) && st.orders > 0) { for (const [x, y] of E.movesFor(st, u)) out.push([x, y, 'move', 1, still]); if (!u.shot && !u.stun) for (const t of E.targetsFrom(st, u)) { out.push([t.x, t.y, 'shoot', 1, still]); if (t.unit) aim.push([t.unit, t.dmg]); }
        const h = this.hover; if (h && !still === false && E.movesFor(st, u).some(([x, y]) => x === h[0] && y === h[1]) && !u.shot) for (const t of E.targetsFrom(st, u, ...h)) if (t.unit) { out.push([t.x, t.y, 'shoot', 0.6, true]); if (!aim.some(q => q[0] === t.unit)) aim.push([t.unit, t.dmg]); } }
      else if (u.side !== st.side || !this.isHuman()) for (const [x, y] of E.coverage(st, u)) out.push([x, y, 'danger', 0.7, still]);
    }
    if (this.danger) { const seen = new Set(); for (const o of st.units) if (o.side !== (this.isHuman() ? st.side : 0)) for (const [x, y] of E.coverage(st, o)) if (!seen.has(key(x, y))) { seen.add(key(x, y)); out.unshift([x, y, 'danger', 0.7, true]); } }
    this.fx.setTiles(out); this.preview(aim);
  }
  useAbility() {
    const u = this.sel && E.byId(this.st, this.sel); if (!this.own(u) || this.busy) return; if (this.mode?.ability) { this.mode = null; this.showTiles(); this.hud.refresh(); return; }
    const k = UNITS[u.type].ability, cells = this.st.orders > 0 ? E.abilityCells(this.st, u) : []; if (!cells.length) { S.play('no'); return; } if (k === 'shield' || k === 'rally') { this.act({ a: 'ability', id: u.id, x: u.x, y: u.y }); return; }
    S.play('click'); this.mode = { ability: k, cells }; this.hover = null; this.showTiles(); this.hud.refresh(); this.onSelect?.(u, 'ability');
  }
  usePower(kind) {
    if (this.busy || !this.isHuman()) return; if (this.mode?.power === kind) { this.mode = null; this.showTiles(); this.hud.refresh(); return; } const cells = E.powerCells(this.st, kind); if (!cells.length) { S.play('no'); this.hud.toast(this.st.powerUsed ? 'You can use only one power-up in a turn.' : 'There is nobody to use this on.'); return; }
    if (kind === 'radio') { this.act({ a: 'power', kind, x: cells[0][0], y: cells[0][1] }); return; } S.play('click'); this.mode = { power: kind, cells }; this.hover = null; this.showTiles(); this.hud.refresh();
  }
  next(dir = 1) { const l = this.st.units.filter(u => this.own(u) && !(u.moved && u.shot)); if (!l.length || this.busy) return; const i = l.findIndex(u => u.id === this.sel); this.select(l[(i + dir + l.length) % l.length].id); const p = this.world.pos(...this.at(this.sel)); this.cam.tx = p.x * 0.5; this.cam.tz = p.z * 0.5; }
  tap(c) {
    if (!c || !this.st || this.busy) return; const [x, y] = c, st = this.st, t = E.unitAt(st, x, y), u = this.sel && E.byId(st, this.sel);
    if (this.mode) { if (this.mode.cells.some(([a, b]) => a === x && b === y)) { const m = this.mode; if (this.touch && ['mortar', 'airstrike', 'breach', 'pierce'].includes(m.power || m.ability) && (!this.hover || this.hover[0] !== x || this.hover[1] !== y || !m.armed)) { this.hover = [x, y]; m.armed = true; this.showTiles(true); this.hud.toast('Tap again to confirm'); return; } this.mode = null; this.act(m.power ? { a: 'power', kind: m.power, x, y } : { a: 'ability', id: u.id, x, y }).then(ok => { if (!ok) this.showTiles(); }); } else { this.mode = null; this.showTiles(); this.hud.refresh(); } return; }
    if (this.own(u) && st.orders > 0) { if (!u.shot && E.targetsFrom(st, u).some(q => q.x === x && q.y === y)) { this.act({ a: 'shoot', id: u.id, x, y }); return; } if (E.movesFor(st, u).some(([a, b]) => a === x && b === y)) { this.act({ a: 'move', id: u.id, x, y }); return; } }
    if (t) { if (t.id === this.sel) this.deselect(); else this.select(t.id); return; } this.deselect(); if (E.inside(st, x, y)) this.hud.ground(st, x, y);
  }

  // ---------------------------------------------------------------- mouse, touch and keys
  input() {
    const el = this.renderer.domElement, pts = new Map(); let moved = 0, pinch = 0, pan = false, last = 0;
    const ray = new THREE.Raycaster(), cellAt = (cx, cy) => { if (!this.world.map) return null; ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), this.camera); let best = null, bd = 1e9; for (const [id, f] of this.figs) { const u = E.byId(this.st, id); if (!u) continue; const p = f.root.position, a = new V3(p.x, p.y + 0.2, p.z), b = new V3(p.x, p.y + (f.type === 't' ? 3 : 2), p.z), q = new V3(); const d2 = ray.ray.distanceSqToSegment(a, b, q); if (d2 < 0.42) { const d = q.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = [u.x, u.y]; } } }
      const o = ray.ray.origin, d = ray.ray.direction; for (const h of [0.8, 0]) { const k = (h - o.y) / d.y, p = o.clone().addScaledVector(d, k), c = this.world.toCell(p); if (E.inside(this.st, ...c) && (h === 0 || this.world.type(...c) === '^') && k < bd + 0.4) { return best && bd < k + 2.2 ? best : c; } } return best; };
    this.cellAt = cellAt;
    el.addEventListener('pointerdown', e => { if (!this.active) return; el.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); this.touch = e.pointerType === 'touch'; if (pts.size === 1) { moved = 0; pan = e.button === 2 || e.button === 1 || e.shiftKey; } else moved = 99; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    el.addEventListener('pointermove', e => {
      const p = pts.get(e.pointerId), c = this.cam;
      if (!p) { if (this.active && !this.busy && e.pointerType === 'mouse' && performance.now() - last > 40) { last = performance.now(); const h = cellAt(e.clientX, e.clientY), k = h && key(...h); if (k !== (this.hover && key(...this.hover))) { this.hover = h; this.showTiles(true); this.hud.hover(this.st, h); } } return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); const go = (x, y) => { const s = c.dist / innerHeight * 0.62; c.tx -= (Math.cos(c.yaw) * x + Math.sin(c.yaw) * y * 1.2) * s; c.tz -= (-Math.sin(c.yaw) * x + Math.cos(c.yaw) * y * 1.2) * s; };
      if (pts.size === 2) { p[0] = e.clientX; p[1] = e.clientY; const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) c.tdist *= pinch / d; pinch = d; go(dx / 2, dy / 2); }
      else if (moved > 7) { if (pan) go(dx, dy); else { c.tyaw -= dx * 0.0055; c.tpitch += dy * 0.004; } this.turned = (this.turned || 0) + Math.abs(dx) + Math.abs(dy); }
      p[0] = e.clientX; p[1] = e.clientY;
    });
    const up = e => { if (!pts.delete(e.pointerId)) return; pinch = 0; if (e.type === 'pointerup' && moved <= 7 && e.button !== 2) this.tap(cellAt(e.clientX, e.clientY)); }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { if (!this.active) return; e.preventDefault(); this.cam.tdist *= Math.exp(Math.sign(e.deltaY) * Math.min(120, Math.abs(e.deltaY)) * 0.0011); }, { passive: false });
    addEventListener('keydown', e => { if (!this.active || e.target.matches?.('input,select') || e.ctrlKey || e.metaKey) return; const c = this.cam, k = e.key.toLowerCase(), pn = (x, y) => { c.tx += Math.cos(c.yaw) * x + Math.sin(c.yaw) * y; c.tz += -Math.sin(c.yaw) * x + Math.cos(c.yaw) * y; }; const m = { q: () => (c.tyaw -= Math.PI / 4), e: () => (c.tyaw += Math.PI / 4), w: () => pn(0, -1.5), s: () => pn(0, 1.5), a: () => pn(-1.5, 0), d: () => pn(1.5, 0), arrowup: () => pn(0, -1.5), arrowdown: () => pn(0, 1.5), arrowleft: () => pn(-1.5, 0), arrowright: () => pn(1.5, 0), tab: () => this.next(e.shiftKey ? -1 : 1), f: () => this.useAbility(), x: () => { this.danger = !this.danger; this.showTiles(true); this.hud.refresh(); }, z: () => this.undo(), escape: () => { if (this.mode || this.sel) this.deselect(); else this.hud.pause(); }, enter: () => { if (document.activeElement?.tagName !== 'BUTTON') this.hud.end(); } }[k]; if (m) { e.preventDefault(); m(); } });
  }
  over() { // the lowest camera angle that sees over the houses around the map, or stays in front of them
    const c = this.cam, dx = Math.sin(c.yaw), dz = Math.cos(c.yaw); let need = 0;
    for (const b of this.world.tall || []) {
      let near = 0, far = c.dist; for (const [p, d, lo, hi] of [[c.x, dx, b.min.x - 1.2, b.max.x + 1.2], [c.z, dz, b.min.z - 1.2, b.max.z + 1.2]]) { if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) far = -1; continue; } const m = (lo - p) / d, n = (hi - p) / d; near = Math.max(near, Math.min(m, n)); far = Math.min(far, Math.max(m, n)); }
      if (near < far) need = Math.max(need, Math.min(Math.atan2(b.max.y + 0.3, near), Math.acos(near / c.dist)));
    }
    return Math.min(1.35, need);
  }
  haze(d) { const f = this.scene.fog; if (!f) return; if (f !== this.fogOf) { this.fogOf = f; this.fogAt = [f.near, f.far]; } const k = Math.max(0, d - 42); f.near = this.fogAt[0] + k; f.far = this.fogAt[1] + k; } // narrow screens look from further away
  view(dt) { // in the menus, the battlefield moves to the part of the screen that has no panel
    const e = this.pad || [0, 0], g = this.active && innerWidth > 1000 ? [e[0] + 85, e[1] - 14] : e, v = (this.off ||= [0, 0]), k = 1 - Math.exp(-dt * 6); v[0] += (g[0] - v[0]) * k; v[1] += (g[1] - v[1]) * k; if (Math.abs(v[0]) + Math.abs(v[1]) < 0.5) { if (this.camera.view?.enabled) this.camera.clearViewOffset(); } else this.camera.setViewOffset(innerWidth, innerHeight, -v[0], -v[1], innerWidth, innerHeight);
  }
  project(p) { const v = p.clone().project(this.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (0.5 - v.y * 0.5) * innerHeight, z: v.z }; }

  // ---------------------------------------------------------------- every frame
  moving() { const m = this.timers.some(t => t.f) || this.fx.bits.length > 0 || this.fx.jobs.length > 0 || this.fresh !== this.gen; this.fresh = this.gen; return m; }
  update(real) {
    const dt = Math.min(0.06, real) * this.speed * (this.fastAI && this.st && !this.isHuman() ? 1.9 : 1), T = this.timers; this.timers = [];
    for (const t of T) { t.t -= dt; if (t.f) t.f(Math.min(1, 1 - Math.max(0, t.t) / t.dur)); if (t.t > 0) this.timers.push(t); else t.ok(); }
    this.world.update(dt); this.fx.update(dt);
    const c = this.cam, k = 1 - Math.exp(-Math.min(0.06, real) * 5.5); if (this.orbit) c.tyaw += real * 0.05; const lim = this.world.map ? [this.world.w, this.world.h] : [10, 10]; c.tx = Math.max(-lim[0], Math.min(lim[0], c.tx)); c.tz = Math.max(-lim[1], Math.min(lim[1], c.tz)); c.tpitch = Math.max(0.42, Math.min(1.35, c.tpitch)); c.tdist = Math.max(11, Math.min((this.fit0 || 40) * 1.4, c.tdist));
    for (const v of ['x', 'z', 'yaw', 'pitch', 'dist']) c[v] += (c['t' + v] - c[v]) * k;
    const need = this.over(); this.lift = (this.lift || 0) + (need - (this.lift || 0)) * (1 - Math.exp(-Math.min(0.06, real) * (need > this.lift ? 12 : 3))); const pitch = Math.max(c.pitch, this.lift);
    const s = this.fx.shakeAmt ** 2 * 0.55, j = () => (Math.random() - 0.5) * s; this.camera.position.set(c.x + Math.sin(c.yaw) * Math.cos(pitch) * c.dist + j(), Math.sin(pitch) * c.dist + j(), c.z + Math.cos(c.yaw) * Math.cos(pitch) * c.dist + j()); this.camera.lookAt(c.x + j(), 0.5, c.z + j()); this.view(real); this.haze(c.dist); this.camera.updateMatrixWorld();
    if (!this.st) return; const now = this.world.time, show = this.active; const f0 = this.sel && this.figs.get(this.sel); this.focusY = f0 ? 1 - this.project(f0.root.position).y / innerHeight : 0.5;
    for (const f of this.figs.values()) { if (f.type !== 't') f.up.scale.y = 1 + Math.sin(now * 1.8 + f.phase) * 0.006; if (f.bubble) f.bubble.material.uniforms.t.value = now; if (!show) continue; const p = this.project(f.root.position.clone().setY(f.root.position.y + (f.type === 't' ? 4.1 : f.height + 0.35))); f.tag.style.transform = `translate(-50%,-100%) translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; }
  }
}
export { E, FIG };
