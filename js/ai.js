// The computer player. It tries sequences of orders, imagines the result and scores it.
// Level 0 (Recruit) guesses, level 1 (Soldier) plans the turn, level 2 (Veteran) also imagines your answer.
import { UNITS } from './data.js';
import { clone, apply, movesFor, targetsFrom, abilityCells, powerCells, unitAt, far, cell } from './engine.js';

export const LEVELS = [
  { name: 'Recruit', beam: 2, noise: 3.2, threat: 0, reply: 0, skip: 0.3 },
  { name: 'Soldier', beam: 8, noise: 0.6, threat: 0.45, reply: 0, skip: 0 },
  { name: 'Veteran', beam: 22, noise: 0, threat: 0.6, reply: 14, skip: 0 },
];

function actions(st, lazy) {
  const out = [], side = st.side;
  if (st.orders > 0) for (const u of st.units) {
    if (u.side !== side || u.type === 't' || u.stun) continue;
    if (!u.shot) for (const t of targetsFrom(st, u)) if (t.unit || (t.prop === 'b' && near(st, t.x, t.y, 1 - side, 1))) out.push({ a: 'shoot', id: u.id, x: t.x, y: t.y });
    for (const [x, y] of movesFor(st, u)) out.push({ a: 'move', id: u.id, x, y });
    if (lazy || u.cd) continue;
    const key = UNITS[u.type].ability;
    for (const [x, y] of abilityCells(st, u)) {
      if (key === 'shield' && !near(st, x, y, 1 - side, 4)) continue;
      if (key === 'rally' && !st.units.some(o => o.side === side && o.id !== u.id && far(o.x, o.y, x, y) <= 2 && (o.hp < o.max || !o.shot))) continue;
      if (key === 'breach' && !near(st, x, y, 1 - side, 1)) continue;
      if (key === 'airstrike' && (!near(st, x, y, 1 - side, 1) || near(st, x, y, side, 1))) continue;
      if (key === 'pierce') { const t = unitAt(st, x, y); if (!t || t.side === side) continue; }
      if (key === 'grapple' && !near(st, x, y, 1 - side, 3)) continue;
      out.push({ a: 'ability', id: u.id, x, y });
    }
  }
  if (!lazy) for (const kind of Object.keys(st.powers[side])) {
    if (kind === 'radio') { if (st.orders === 0) for (const [x, y] of powerCells(st, kind)) out.push({ a: 'power', kind, x, y }); continue; }
    for (const [x, y] of powerCells(st, kind)) {
      const t = unitAt(st, x, y);
      if (kind === 'mortar' && (!t || t.side === side || near(st, x, y, side, 1))) continue;
      if (kind === 'med' && t.max - t.hp < 3) continue;
      if (kind === 'adren' && !(t.moved && t.shot)) continue;
      if (kind === 'armor' && !near(st, x, y, 1 - side, 3)) continue;
      out.push({ a: 'power', kind, x, y });
    }
  }
  return out;
}
const near = (st, x, y, side, d) => st.units.some(u => u.side === side && u.type !== 't' && far(u.x, u.y, x, y) <= d) || (side === 1 && st.units.some(u => u.type === 't' && far(u.x, u.y, x, y) <= d));

// How much the other side could hurt "side" in its next turn, counting one move and one shot for each piece
function danger(st, side) {
  const hits = new Map();
  for (const e of st.units) {
    if (e.side === side || e.type === 't' || e.stun > 0) continue;
    const best = new Map();
    const scan = (x, y) => { for (const t of targetsFrom(st, e, x, y)) if (t.unit && (best.get(t.unit.id) || 0) < t.dmg) best.set(t.unit.id, t.dmg); };
    scan(e.x, e.y);
    for (const [x, y] of movesFor(st, e, true)) scan(x, y);
    for (const [id, d] of best) { if (!hits.has(id)) hits.set(id, []); hits.get(id).push(d); }
  }
  const loss = [];
  for (const u of st.units) {
    const h = hits.get(u.id);
    if (u.side !== side || !h || u.type === 't') continue;
    h.sort((a, b) => b - a);
    let dmg = h[0] + (h[1] || 0) * 0.8 + (h[2] || 0) * 0.3;
    if (u.shield) dmg = Math.max(0, dmg - h[0]);
    const v = u.type === 'k' ? 30 : UNITS[u.type].val;
    loss.push(dmg >= u.hp ? v : v * 0.45 * dmg / u.max);
  }
  loss.sort((a, b) => b - a);
  return (loss[0] || 0) + (loss[1] || 0) * 0.45 + (loss[2] || 0) * 0.2;
}

export function score(st, side, L) {
  if (st.over) return st.over.win === side ? 1000 - st.round : st.over.win === -1 ? 0 : -1000;
  let s = 0;
  const foes = [], mine = [];
  for (const u of st.units) {
    (u.side === side ? mine : foes).push(u);
    let v = UNITS[u.type].val * (0.45 + 0.55 * u.hp / u.max);
    if (u.type === 'k') v = 14 * u.hp / u.max + 8;
    if (u.stun) v -= 1.2;
    if (u.shield) v += 0.25;
    if (u.buff) v += 0.4;
    s += u.side === side ? v : -v;
  }
  // the longer the battle, the braver both sides become: this stops endless waiting
  const press = Math.min(1, st.round / 10), pull = 1 + 2.2 * press;
  const foeKing = foes.find(u => u.type === 'k'), towers = foes.filter(u => u.type === 't');
  for (const u of mine) {
    if (u.type === 't') continue;
    if (cell(st, u.x, u.y) === '^') s += 0.35;
    let d = 99;
    for (const f of foes) d = Math.min(d, far(u.x, u.y, f.x, f.y) + (f.type === 't' ? (side === 0 ? -1 : 20) : 0));
    if (u.type === 'k') {
      if (st.goal === 'reach' && side === 0) for (const [x, y] of st.zone.slice(0, 1)) s -= 0.9 * far(u.x, u.y, x, y);
      else if (mine.length === 1 || foes.every(f => f.type === 'k')) s -= 0.3 * pull * d; // nobody left to hide behind
      else s += Math.min(d, 6) * 0.12;
      continue;
    }
    const want = u.type === 'b' ? 5 : 2;
    s -= 0.16 * pull * Math.max(0, d - want);
    if (foeKing) s -= 0.07 * pull * far(u.x, u.y, foeKing.x, foeKing.y);
    if (towers.length && side === 0) s -= 0.12 * pull * Math.min(...towers.map(t => far(u.x, u.y, t.x, t.y)));
    if (st.goal === 'hold') { const z = Math.min(...st.zone.map(([x, y]) => far(u.x, u.y, x, y))); s -= 0.22 * z; if (!z) s += 0.8; }
    if (u.type === 'p' && st.promote) s -= 0.05 * (side === 0 ? u.y : st.h - 1 - u.y);
  }
  s += st.held * (side === 0 ? 3 : -3);
  if (L.threat) s -= L.threat * (1 - 0.65 * press) * danger(st, side);
  // a small prize for pieces that can already shoot next turn
  if (L.threat) for (const u of mine) if (u.type !== 't') { let b = 0; for (const t of targetsFrom(st, u)) if (t.unit) b = Math.max(b, t.dmg * (t.unit.type === 'k' ? 0.3 : 0.12)); s += b; }
  return s;
}

const sig = st => st.units.map(u => u.id + ':' + u.x + ',' + u.y + ',' + u.hp + (u.shot ? 's' : '') + (u.moved ? 'm' : '') + u.cd + u.shield).join('|') + st.orders;

function search(root, L, rnd, width, lazy) {
  const side = root.side, done = [{ st: root, acts: [], v: score(root, side, L) + rnd() * L.noise }];
  let beam = [{ st: root, acts: [] }];
  for (let depth = 0; depth < 7 && beam.length; depth++) {
    const next = [], seen = new Set();
    for (const node of beam) for (const act of actions(node.st, lazy)) {
      const st = clone(node.st);
      apply(st, act);
      const k = sig(st);
      if (seen.has(k)) continue;
      seen.add(k);
      let v = score(st, side, L) + rnd() * L.noise;
      // keep room in the beam for moves that prepare a shot
      let hope = 0;
      if (act.a === 'move' && st.orders > 0 && !st.over) {
        const u = st.units.find(o => o.id === act.id);
        if (u && !u.shot) for (const t of targetsFrom(st, u)) if (t.unit) hope = Math.max(hope, (t.dmg >= t.unit.hp ? 0.9 : 0.5 * t.dmg / t.unit.max) * (t.unit.type === 'k' ? 20 : UNITS[t.unit.type].val));
      }
      next.push({ st, acts: [...node.acts, act], v, h: v + hope });
    }
    next.sort((a, b) => b.h - a.h);
    beam = next.slice(0, width);
    next.sort((a, b) => b.v - a.v);
    done.push(...next.slice(0, width));
    beam = beam.filter(n => !n.st.over);
  }
  return done.sort((a, b) => b.v - a.v);
}

// Returns the list of actions for the whole turn. It always finishes with { a: 'end' }.
export function think(st, level, rnd = Math.random) {
  const L = typeof level === 'object' ? level : LEVELS[level], side = st.side;
  const root = clone(st);
  if (L.skip && rnd() < L.skip && root.orders > 1) root.orders--; // recruits sometimes waste an order
  let list = search(root, L, rnd, L.beam, false);
  if (L.reply && !list[0].st.over) {
    const quick = { ...LEVELS[1], noise: 0, threat: 0 };
    const top = list.slice(0, L.reply);
    for (const n of top) {
      const s2 = clone(n.st);
      apply(s2, { a: 'end' });
      n.r = s2.over ? score(s2, side, quick) : -search(s2, quick, () => 0, 2, true)[0].v * 0.55 + n.v * 0.45;
    }
    top.sort((a, b) => b.r - a.r);
    list = top;
  }
  return [...list[0].acts, { a: 'end' }];
}
