// The rules of Chess Strike. No graphics here: the same code runs in the game, in the AI worker and in the tests.
// A state is plain data. apply() changes the state and returns a list of events for the screen to play.
import { UNITS, ABILITIES, UPGRADES, ORDERS, ORTHO, DIAG, LEAPS } from './data.js';

const NO_WALK = new Set(['#', 'W', 's', 'c', 'b', '~']), NO_SHOT = new Set(['#', 'W', 'c', 'b']);

// Stats of every piece type for one side, with campaign upgrades included
export function buildStats(owned = [], extra = {}) {
  const out = {};
  for (const [type, u] of Object.entries(UNITS)) {
    const s = { hp: u.hp + (extra.hp?.[type] || 0), dmg: u.dmg.slice(), moveN: u.move?.n || 0, shotN: u.shot?.n || 0, cd: 0, shield: 1, blast: 0, heal: 1, thermal: false };
    for (const g of UPGRADES[type] || []) {
      if (!owned.includes(g.id)) continue;
      if (g.hp) s.hp += g.hp;
      if (g.dmg) s.dmg = s.dmg.map(d => d + g.dmg);
      if (g.reach) s.shotN += g.reach;
      if (g.cd) s.cd += g.cd;
      if (g.shield) s.shield = g.shield;
      if (g.blast) s.blast += g.blast;
      if (g.heal) s.heal += g.heal;
      if (g.thermal) s.thermal = true;
    }
    out[type] = s;
  }
  return out;
}

// level: { map: [rows], units: [[type, x, y, side, {extra}]], goal, zone: [[x,y]], need, waves, pickups, limit }
export function createState(level, opt = {}) {
  const h = level.map.length, w = level.map[0].length, owned = opt.owned || [[], []];
  const st = {
    w, h, map: level.map.join('').split(''), units: [], side: 0, round: 1, nextId: 1,
    stats: [buildStats(owned[0], opt.extra?.[0]), buildStats(owned[1], opt.extra?.[1])],
    perTurn: [0, 1].map(s => ORDERS + (owned[s].includes('k3') ? 1 : 0)), orders: 0,
    goal: level.goal || 'king', zone: level.zone || [], need: level.need || 0, held: 0,
    waves: (level.waves || []).map(v => ({ ...v })), pickups: (level.pickups || []).map(p => ({ ...p })),
    powers: [{ ...(opt.powers?.[0] || {}) }, { ...(opt.powers?.[1] || {}) }], powerUsed: false,
    limit: level.limit || 0, versus: !!level.versus, promote: level.promote !== false, over: null, passive: !!level.passive,
  };
  for (const [type, x, y, side, ex] of level.units) addUnit(st, type, x, y, side, ex);
  st.orders = st.perTurn[0];
  return st;
}

function addUnit(st, type, x, y, side, ex = {}) {
  const hp = ex.hp || st.stats[side][type].hp;
  const wait = ABILITIES[UNITS[type].ability]?.start || 0; // the strongest abilities are not ready at the start
  const u = { id: st.nextId++, type, side, x, y, hp, max: hp, moved: false, shot: false, fresh: true, cd: wait ? wait + side : 0, shield: 0, buff: 0, stun: 0, tag: ex.tag || '' };
  st.units.push(u);
  return u;
}

export function clone(st) {
  const c = { ...st };
  c.units = st.units.map(u => ({ ...u }));
  c.powers = [{ ...st.powers[0] }, { ...st.powers[1] }];
  c.pickups = st.pickups.slice();
  c.waves = st.waves.slice();
  c.shared = true; // the map array is copied only when something is destroyed
  return c;
}

function setCell(st, x, y, v) {
  if (st.shared) { st.map = st.map.slice(); st.shared = false; }
  st.map[y * st.w + x] = v;
}

export const inside = (st, x, y) => x >= 0 && y >= 0 && x < st.w && y < st.h;
export const cell = (st, x, y) => st.map[y * st.w + x];
export const unitAt = (st, x, y) => { for (const u of st.units) if (u.x === x && u.y === y) return u; return null; };
export const byId = (st, id) => { for (const u of st.units) if (u.id === id) return u; return null; };
export const free = (st, x, y) => inside(st, x, y) && !NO_WALK.has(cell(st, x, y)) && !unitAt(st, x, y);
export const far = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

// ---------------------------------------------------------------- moving
export function movesFor(st, u, ignoreMoved) {
  const d = UNITS[u.type], out = [];
  if (d.fixed || u.stun || (u.moved && !ignoreMoved)) return out;
  if (d.move.leap) {
    for (const [dx, dy] of LEAPS) if (free(st, u.x + dx, u.y + dy)) out.push([u.x + dx, u.y + dy]);
    return out;
  }
  const n = u.fresh && d.move.first ? d.move.first : st.stats[u.side][u.type].moveN;
  for (const [dx, dy] of d.move.dirs) for (let i = 1; i <= n; i++) {
    const x = u.x + dx * i, y = u.y + dy * i;
    if (!free(st, x, y)) break;
    out.push([x, y]);
  }
  return out;
}

// ---------------------------------------------------------------- shooting
function damage(st, u, fx, fy, tx, ty, dist, cover) {
  const s = st.stats[u.side][u.type], base = s.dmg[Math.min(dist, s.dmg.length) - 1];
  const high = cell(st, fx, fy) === '^' && cell(st, tx, ty) !== '^';
  return { dmg: Math.max(1, base + (high ? 1 : 0) + (u.buff ? 1 : 0) - (cover ? 1 : 0)), high, cover, buff: !!u.buff };
}

// Everything that u could hit from (fx, fy). Each target: { x, y, unit?, prop?, dmg, high, cover }
export function targetsFrom(st, u, fx = u.x, fy = u.y) {
  const d = UNITS[u.type], s = st.stats[u.side][u.type], out = [];
  if (d.fixed) return out;
  const low = cell(st, fx, fy) !== '^';
  const look = (x, y, dist, cover) => {
    const c = cell(st, x, y);
    if (c === 'b' || c === 'c') { out.push({ x, y, prop: c, dmg: 1 }); return; }
    const t = unitAt(st, x, y);
    if (!t || t === u || t.id === u.id || t.side === u.side) return;
    if (c === 'g' && dist > 2 && !s.thermal) return;
    out.push({ x, y, unit: t, ...damage(st, u, fx, fy, x, y, dist, cover && !s.thermal) });
  };
  if (d.shot.leap) {
    for (const [dx, dy] of LEAPS) if (inside(st, fx + dx, fy + dy)) look(fx + dx, fy + dy, 2, false);
    return out;
  }
  for (const [dx, dy] of d.shot.dirs) for (let i = 1; i <= s.shotN; i++) {
    const x = fx + dx * i, y = fy + dy * i;
    if (!inside(st, x, y)) break;
    const c = cell(st, x, y), t = unitAt(st, x, y), here = t && t.id !== u.id;
    look(x, y, i, i > 1 && cell(st, x - dx, y - dy) === 's');
    if (here || NO_SHOT.has(c) || (c === '^' && low)) break;
  }
  return out;
}

// The squares that a piece covers with its gun, for the "danger" view
export function coverage(st, u, fx = u.x, fy = u.y) {
  const d = UNITS[u.type], out = [];
  if (d.fixed) return out;
  if (d.shot.leap) return LEAPS.map(([a, b]) => [fx + a, fy + b]).filter(([x, y]) => inside(st, x, y) && cell(st, x, y) !== '#' && cell(st, x, y) !== 'W');
  const low = cell(st, fx, fy) !== '^';
  for (const [dx, dy] of d.shot.dirs) for (let i = 1; i <= st.stats[u.side][u.type].shotN; i++) {
    const x = fx + dx * i, y = fy + dy * i;
    if (!inside(st, x, y)) break;
    const c = cell(st, x, y), t = unitAt(st, x, y);
    if (c === '#' || c === 'W') break;
    out.push([x, y]);
    if ((t && t.id !== u.id) || NO_SHOT.has(c) || (c === '^' && low)) break;
  }
  return out;
}

// ---------------------------------------------------------------- abilities
export function abilityCells(st, u) {
  const key = UNITS[u.type].ability, a = ABILITIES[key], out = [];
  if (!a || u.cd > 0 || u.stun || (a.shot && u.shot)) return out;
  if (key === 'shield' || key === 'rally') return [[u.x, u.y]];
  if (key === 'pierce') {
    for (const [dx, dy] of DIAG) for (let i = 1; inside(st, u.x + dx * i, u.y + dy * i); i++) out.push([u.x + dx * i, u.y + dy * i]);
    return out;
  }
  if (key === 'breach') {
    for (const [dx, dy] of ORTHO) for (let i = 1; i <= a.reach; i++) {
      const x = u.x + dx * i, y = u.y + dy * i;
      if (!inside(st, x, y) || cell(st, x, y) === '#') break;
      out.push([x, y]);
      if (NO_SHOT.has(cell(st, x, y)) || unitAt(st, x, y)) break;
    }
    return out;
  }
  for (let y = Math.max(0, u.y - a.reach); y <= Math.min(st.h - 1, u.y + a.reach); y++)
    for (let x = Math.max(0, u.x - a.reach); x <= Math.min(st.w - 1, u.x + a.reach); x++) {
      if (x === u.x && y === u.y) continue;
      if (key === 'grapple' && !free(st, x, y)) continue;
      out.push([x, y]);
    }
  return out;
}

export function pierceLine(st, u, x, y) {
  const dx = Math.sign(x - u.x), dy = Math.sign(y - u.y), line = [];
  for (let i = 1; inside(st, u.x + dx * i, u.y + dy * i); i++) line.push([u.x + dx * i, u.y + dy * i]);
  return line;
}

// ---------------------------------------------------------------- damage
function hurt(st, t, dmg, ev, info = {}) {
  if (t.shield > 0) { t.shield--; ev.push({ k: 'block', id: t.id, x: t.x, y: t.y }); return; }
  t.hp -= dmg;
  ev.push({ k: 'hit', id: t.id, x: t.x, y: t.y, dmg, hp: Math.max(0, t.hp), ...info });
  if (t.hp <= 0) {
    st.units = st.units.filter(o => o.id !== t.id);
    ev.push({ k: 'die', id: t.id, x: t.x, y: t.y, type: t.type, side: t.side });
  }
}

export function explode(st, x, y, mid, around, ev, why) {
  ev.push({ k: 'boom', x, y, why, big: mid > 2 });
  const chain = [];
  for (let yy = y - 1; yy <= y + 1; yy++) for (let xx = x - 1; xx <= x + 1; xx++) {
    if (!inside(st, xx, yy)) continue;
    const c = cell(st, xx, yy);
    if (c === 'b') { setCell(st, xx, yy, '.'); ev.push({ k: 'break', x: xx, y: yy, was: 'b' }); chain.push([xx, yy]); }
    else if (c === 'W' || c === 's' || c === 'c') { setCell(st, xx, yy, '.'); ev.push({ k: 'break', x: xx, y: yy, was: c }); }
    const t = unitAt(st, xx, yy);
    if (t) hurt(st, t, xx === x && yy === y ? mid : around, ev, { blast: true });
  }
  for (const [cx, cy] of chain) explode(st, cx, cy, 3, 3, ev, 'barrel');
}

function hitProp(st, x, y, ev) {
  const c = cell(st, x, y);
  setCell(st, x, y, '.');
  ev.push({ k: 'break', x, y, was: c });
  if (c === 'b') explode(st, x, y, 3, 3, ev, 'barrel');
}

function arrive(st, u, ev) {
  const i = st.pickups.findIndex(p => p.x === u.x && p.y === u.y);
  if (i >= 0) {
    const p = st.pickups[i];
    st.pickups = st.pickups.filter((_, j) => j !== i);
    if (p.kind === 'med') u.hp = Math.min(u.max, u.hp + 3);
    if (p.kind === 'ammo') u.buff = 1;
    if (p.kind === 'order') st.orders++;
    ev.push({ k: 'pickup', id: u.id, x: u.x, y: u.y, kind: p.kind, hp: u.hp });
  }
  if (u.type === 'p' && st.promote && u.y === (u.side === 0 ? 0 : st.h - 1)) {
    u.type = 'q'; u.max = u.hp = st.stats[u.side].q.hp; u.cd = 0;
    ev.push({ k: 'promote', id: u.id, x: u.x, y: u.y });
  }
}

// ---------------------------------------------------------------- actions
// { a: 'move'|'shoot'|'ability', id, x, y }   { a: 'power', kind, x, y }   { a: 'end' }
export function legal(st, act) {
  if (st.over) return false;
  if (act.a === 'end') return true;
  const at = (list) => list.some(c => (Array.isArray(c) ? c[0] === act.x && c[1] === act.y : c.x === act.x && c.y === act.y));
  if (act.a === 'power') return powerCells(st, act.kind).some(([x, y]) => x === act.x && y === act.y);
  const u = byId(st, act.id);
  if (!u || u.side !== st.side || st.orders < 1) return false;
  if (act.a === 'move') return at(movesFor(st, u));
  if (act.a === 'shoot') return !u.shot && !u.stun && at(targetsFrom(st, u));
  if (act.a === 'ability') return at(abilityCells(st, u));
  return false;
}

export function apply(st, act) {
  const ev = [];
  if (act.a === 'end') { endTurn(st, ev); return ev; }
  if (act.a === 'power') { usePower(st, act, ev); checkOver(st, ev); return ev; }
  const u = byId(st, act.id);
  st.orders--;
  if (act.a === 'move') {
    const from = [u.x, u.y];
    u.x = act.x; u.y = act.y; u.moved = true; u.fresh = false;
    ev.push({ k: 'move', id: u.id, from, to: [u.x, u.y], leap: !!UNITS[u.type].move.leap });
    arrive(st, u, ev);
  } else if (act.a === 'shoot') {
    const t = targetsFrom(st, u).find(o => o.x === act.x && o.y === act.y);
    u.shot = true;
    ev.push({ k: 'shoot', id: u.id, type: u.type, from: [u.x, u.y], to: [t.x, t.y] });
    if (t.prop) hitProp(st, t.x, t.y, ev);
    else hurt(st, t.unit, t.dmg, ev, { high: t.high, cover: t.cover });
    u.buff = 0;
  } else if (act.a === 'ability') useAbility(st, u, act, ev);
  checkOver(st, ev);
  return ev;
}

function useAbility(st, u, act, ev) {
  const key = UNITS[u.type].ability, a = ABILITIES[key], s = st.stats[u.side][u.type];
  u.cd = a.cd - s.cd + 1; // cooldowns fall by one at the start of your turn
  if (a.shot) u.shot = true;
  ev.push({ k: 'ability', key, id: u.id, from: [u.x, u.y], to: [act.x, act.y] });
  if (key === 'shield') { u.shield = s.shield; ev.push({ k: 'shield', id: u.id }); }
  if (key === 'grapple') { u.x = act.x; u.y = act.y; u.fresh = false; ev.push({ k: 'move', id: u.id, from: ev[0].from, to: [u.x, u.y], leap: true, fly: true }); arrive(st, u, ev); }
  if (key === 'rally') for (const o of st.units) if (o.side === u.side && o.id !== u.id && o.type !== 't' && far(o.x, o.y, u.x, u.y) <= a.reach) {
    o.hp = Math.min(o.max, o.hp + s.heal); o.buff = 1; ev.push({ k: 'cheer', id: o.id, hp: o.hp });
  }
  if (key === 'pierce') {
    const line = pierceLine(st, u, act.x, act.y);
    ev[0].to = line[line.length - 1];
    for (const [x, y] of line) {
      const t = unitAt(st, x, y);
      if (t && t.side !== u.side) hurt(st, t, damage(st, u, u.x, u.y, x, y, 9, false).dmg, ev);
      else if (cell(st, x, y) === 'b' || cell(st, x, y) === 'c') hitProp(st, x, y, ev);
    }
    u.buff = 0;
  }
  if (key === 'breach') explode(st, act.x, act.y, 3 + s.blast, 2 + s.blast, ev, 'breach');
  if (key === 'airstrike') explode(st, act.x, act.y, 3, 2, ev, 'air');
}

// ---------------------------------------------------------------- power-ups
export function powerCells(st, kind) {
  if (!(st.powers[st.side][kind] > 0) || st.powerUsed || st.over) return [];
  const mine = st.units.filter(u => u.side === st.side && u.type !== 't');
  if (kind === 'radio') return mine.filter(u => u.type === 'k').concat(mine).slice(0, 1).map(u => [u.x, u.y]);
  if (kind === 'med') return mine.filter(u => u.hp < u.max).map(u => [u.x, u.y]);
  if (kind === 'armor') return mine.filter(u => !u.shield).map(u => [u.x, u.y]);
  if (kind === 'adren') return mine.filter(u => u.moved || u.shot).map(u => [u.x, u.y]);
  if (kind === 'flash') return st.units.filter(u => u.side !== st.side && u.type !== 't' && !u.stun).map(u => [u.x, u.y]);
  const out = [];
  for (let y = 0; y < st.h; y++) for (let x = 0; x < st.w; x++) out.push([x, y]);
  return out;
}

function usePower(st, act, ev) {
  st.powers[st.side][act.kind]--; st.powerUsed = true;
  const u = unitAt(st, act.x, act.y);
  ev.push({ k: 'power', kind: act.kind, x: act.x, y: act.y, id: u?.id });
  if (act.kind === 'med') { u.hp = Math.min(u.max, u.hp + 4); ev.push({ k: 'cheer', id: u.id, hp: u.hp, heal: true }); }
  if (act.kind === 'armor') { u.shield = 1; ev.push({ k: 'shield', id: u.id }); }
  if (act.kind === 'adren') { u.moved = u.shot = false; }
  if (act.kind === 'flash') { u.stun = 1; ev.push({ k: 'stun', id: u.id }); }
  if (act.kind === 'mortar') explode(st, act.x, act.y, 3, 2, ev, 'mortar');
  if (act.kind === 'radio') st.orders += 2;
}

// ---------------------------------------------------------------- turns and winning
function endTurn(st, ev) {
  for (const u of st.units) if (u.side === st.side) { u.stun = 0; u.moved = u.shot = false; }
  if (st.side === 1) {
    if (st.goal === 'hold') {
      const inZone = s => st.units.some(u => u.side === s && u.type !== 't' && st.zone.some(([x, y]) => x === u.x && y === u.y));
      if (inZone(0) && !inZone(1)) { st.held++; ev.push({ k: 'held', n: st.held }); }
    }
    st.round++;
  }
  checkOver(st, ev);
  if (st.over) return;
  st.side = 1 - st.side; st.orders = st.perTurn[st.side]; st.powerUsed = false;
  for (const u of st.units) if (u.side === st.side) { if (u.cd > 0) u.cd--; u.shield = 0; }
  ev.push({ k: 'turn', side: st.side, round: st.round });
  if (st.side === 1) for (const v of st.waves) if (!v.done && st.round >= v.round) {
    st.waves = st.waves.map(o => (o === v ? { ...o, done: true } : o));
    for (const [type, x, y] of v.units) {
      const spot = nearestFree(st, x, y);
      if (spot) { const u = addUnit(st, type, spot[0], spot[1], 1); ev.push({ k: 'spawn', id: u.id, x: u.x, y: u.y, type }); }
    }
  }
}

export function nearestFree(st, x, y) {
  let best = null, bd = 99;
  for (let yy = 0; yy < st.h; yy++) for (let xx = 0; xx < st.w; xx++) {
    const d = Math.abs(xx - x) + Math.abs(yy - y);
    if (d < bd && d < 6 && free(st, xx, yy)) { bd = d; best = [xx, yy]; }
  }
  return best;
}

function checkOver(st, ev) {
  if (st.over) return;
  const kings = [0, 1].map(s => st.units.find(u => u.side === s && u.type === 'k'));
  const foes = st.units.filter(u => u.side === 1 && u.type !== 't').length, more = st.waves.some(v => !v.done);
  let win = null;
  if (!kings[0]) win = 1;
  else if (st.versus) { if (!kings[1]) win = 0; }
  else if (st.goal === 'king') { if (!kings[1]) win = 0; }
  else if (st.goal === 'towers') { if (!st.units.some(u => u.type === 't')) win = 0; }
  else if (st.goal === 'reach' && st.zone.some(([x, y]) => x === kings[0].x && y === kings[0].y)) win = 0;
  else if (st.goal === 'hold' && st.held >= st.need) win = 0;
  if (win === null && !st.versus && !foes && !more && st.goal !== 'towers') win = 0;
  if (win === null && st.limit && st.round > st.limit) {
    const m = [0, 1].map(s => st.units.reduce((a, u) => a + (u.side === s ? UNITS[u.type].val : 0), 0));
    win = m[0] === m[1] ? -1 : m[0] > m[1] ? 0 : 1;
  }
  if (win !== null) { st.over = { win }; ev.push({ k: 'over', win }); }
}

// Can "side" shoot the other King from where its pieces stand now?
export function givesCheck(st, side) {
  return st.units.some(u => u.side === side && !u.stun && targetsFrom(st, u).some(t => t.unit?.type === 'k'));
}

export function anyAction(st) {
  if (st.orders < 1) return false;
  return st.units.some(u => u.side === st.side && u.type !== 't' && !u.stun && (movesFor(st, u).length || (!u.shot && targetsFrom(st, u).length) || abilityCells(st, u).length));
}
