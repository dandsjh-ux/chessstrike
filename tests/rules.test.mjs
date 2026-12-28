import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, apply, movesFor, targetsFrom, abilityCells, clone, unitAt, givesCheck, legal, cell } from '../js/engine.js';
import { TRAINING, MISSIONS, VERSUS, ARMIES, parse, versusLevel, randomMap, joined } from '../js/maps.js';
import { think } from '../js/ai.js';

const make = (map, units, o = {}) => createState({ map, units, goal: 'all', ...o });
const has = (list, x, y) => list.some(c => (c[0] ?? c.x) === x && (c[1] ?? c.y) === y);
const open = n => Array(n).fill('.'.repeat(n));

test('pieces move like chess pieces', () => {
  let st = make(open(9), [['k', 0, 8, 0], ['p', 4, 6, 0], ['n', 6, 6, 0], ['b', 2, 6, 0], ['r', 8, 8, 0], ['p', 0, 0, 1]]);
  const u = t => st.units.find(v => v.type === t);
  assert.ok(has(movesFor(st, u('p')), 4, 4)); assert.ok(!has(movesFor(st, u('p')), 5, 5));
  assert.equal(movesFor(st, u('n')).length, 8);
  assert.ok(has(movesFor(st, u('b')), 5, 3)); assert.ok(!has(movesFor(st, u('b')), 2, 5));
  assert.ok(has(movesFor(st, u('r')), 8, 3)); assert.ok(!has(movesFor(st, u('r')), 8, 2));
  assert.equal(movesFor(st, u('k')).length, 3);
  apply(st, { a: 'move', id: u('p').id, x: 4, y: 4 });
  assert.equal(st.orders, 2); assert.equal(movesFor(st, u('p')).length, 0);
});

test('terrain blocks movement and shots, knights jump', () => {
  const st = make(['.....', '..#..', '.....', '.....', '..n..'], [['r', 2, 3, 0], ['n', 2, 2, 0], ['k', 0, 4, 0], ['p', 2, 0, 1], ['p', 1, 0, 1]].map(a => a));
  const r = st.units[0], n = st.units[1];
  assert.equal(movesFor(st, r).some(([x, y]) => y < 3 && x === 2), false);
  assert.ok(has(targetsFrom(st, n), 1, 0));
});

test('cover, high ground, bushes and shotgun range change damage', () => {
  const t = (map, a, b) => targetsFrom(make(map, [a, b, ['k', 0, 6, 0]]), { ...make(map, [a]).units[0], id: 1 }).find(o => o.unit)?.dmg;
  const m = open(7);
  assert.equal(t(m, ['r', 3, 4, 0], ['p', 3, 3, 1]), 4);
  assert.equal(t(m, ['r', 3, 4, 0], ['p', 3, 1, 1]), 2);
  const c = m.slice(); c[2] = '...s...';
  assert.equal(t(c, ['q', 3, 4, 0], ['p', 3, 1, 1]), 2);
  const hi = m.slice(); hi[4] = '...^...';
  assert.equal(t(hi, ['q', 3, 4, 0], ['p', 3, 1, 1]), 4);
  const g = m.slice(); g[1] = '...g...';
  assert.equal(t(g, ['q', 3, 4, 0], ['p', 3, 1, 1]), undefined);
  assert.equal(t(g, ['q', 3, 3, 0], ['p', 3, 1, 1]), 3);
  const ridge = m.slice(); ridge[2] = '...^...';
  assert.equal(t(ridge, ['q', 3, 4, 0], ['p', 3, 1, 1]), undefined);
});

test('barrels explode, chain and break walls', () => {
  const st = make(['.....', '..bb.', '..W..', '.....', '.....'], [['r', 0, 1, 0], ['k', 0, 4, 0], ['p', 4, 0, 1], ['p', 4, 4, 1]]);
  const ev = apply(st, { a: 'shoot', id: 1, x: 2, y: 1 });
  assert.equal(ev.filter(e => e.k === 'boom').length, 2);
  assert.equal(cell(st, 2, 2), '.');
  assert.equal(unitAt(st, 4, 0).hp, 1);
});

test('abilities: shield, grapple, pierce, breach, airstrike, rally', () => {
  const st = make(['......', '......', '.WWW..', '......', '......', '......'], [['k', 0, 5, 0], ['p', 1, 5, 0], ['b', 3, 5, 0], ['r', 2, 5, 0], ['n', 5, 5, 0], ['q', 4, 5, 0], ['p', 0, 2, 1], ['p', 5, 0, 1]]);
  st.orders = 20; for (const v of st.units) v.cd = 0;
  const u = t => st.units.find(v => v.type === t && v.side === 0);
  apply(st, { a: 'ability', id: u('p').id, x: 1, y: 5 }); assert.equal(u('p').shield, 1);
  apply(st, { a: 'ability', id: u('b').id, x: 0, y: 2 }); assert.equal(unitAt(st, 0, 2).hp, 1);
  assert.equal(abilityCells(st, u('b')).length, 0);
  apply(st, { a: 'ability', id: u('r').id, x: 2, y: 2 }); assert.equal(cell(st, 1, 2), '.'); assert.equal(cell(st, 3, 2), '.');
  apply(st, { a: 'ability', id: u('n').id, x: 5, y: 2 }); assert.equal(u('n').y, 2);
  u('p').hp = 1; apply(st, { a: 'ability', id: u('k').id, x: 0, y: 5 }); assert.equal(u('p').hp, 2); assert.equal(u('p').buff, 1);
  apply(st, { a: 'ability', id: u('q').id, x: 5, y: 1 }); assert.equal(st.units.find(v => v.side === 1 && v.x === 5).hp, 2);
});

test('shield blocks one hit and ends at your next turn', () => {
  const st = make(open(5), [['k', 0, 4, 0], ['p', 2, 2, 0], ['q', 2, 0, 1]]);
  apply(st, { a: 'ability', id: 2, x: 2, y: 2 }); apply(st, { a: 'end' });
  apply(st, { a: 'shoot', id: 3, x: 2, y: 2 });
  assert.equal(unitAt(st, 2, 2).hp, 4); assert.equal(unitAt(st, 2, 2).shield, 0);
});

test('promotion, check, and winning by the King', () => {
  const st = make(open(5), [['k', 0, 4, 0], ['p', 4, 1, 0], ['q', 2, 4, 0], ['k', 2, 0, 1, { hp: 3 }]], { goal: 'king' });
  apply(st, { a: 'move', id: 2, x: 4, y: 0 });
  assert.equal(st.units.find(u => u.id === 2).type, 'q');
  assert.ok(givesCheck(st, 0));
  const ev = apply(st, { a: 'shoot', id: 3, x: 2, y: 0 });
  assert.deepEqual(st.over, { win: 0 }); assert.ok(ev.some(e => e.k === 'over'));
});

test('power-ups work once per turn', () => {
  const st = createState({ map: open(5), units: [['k', 0, 4, 0], ['p', 1, 1, 1], ['k', 4, 0, 1]], goal: 'king' }, { powers: [{ mortar: 1, radio: 1 }, {}] });
  apply(st, { a: 'power', kind: 'mortar', x: 1, y: 1 });
  assert.equal(unitAt(st, 1, 1).hp, 1); assert.ok(!legal(st, { a: 'power', kind: 'radio', x: 0, y: 4 })); assert.equal(st.orders, 3);
});

test('a copied state never changes the original', () => {
  const st = make(['...', 'bc.', '...'], [['r', 2, 1, 0], ['k', 2, 2, 0], ['p', 0, 0, 1]]);
  const before = JSON.stringify([st.units, st.map]), c = clone(st);
  apply(c, { a: 'shoot', id: 1, x: 1, y: 1 }); apply(c, { a: 'end' });
  assert.equal(JSON.stringify([st.units, st.map]), before);
});

test('every map is well made', () => {
  for (const m of [TRAINING, ...MISSIONS]) {
    const L = parse(m), w = L.map[0].length;
    for (const r of L.map) assert.equal(r.length, w, m.name);
    for (const r of m.units) assert.equal(r.length, w, m.name + ' ' + r);
    assert.equal(m.units.length, m.map.length, m.name);
    for (const [t, x, y] of L.units) assert.ok('.^g'.includes(L.map[y][x]), `${m.name} ${t} ${x},${y} on ${L.map[y][x]}`);
    for (const p of L.pickups) assert.ok('.^g'.includes(L.map[p.y][p.x]), m.name + ' pickup');
    for (const [x, y] of L.zone) assert.ok('.^g'.includes(L.map[y][x]), m.name + ' zone');
    assert.equal(L.units.filter(u => u[0] === 'k' && u[3] === 0).length, 1, m.name);
  }
  for (const m of VERSUS) { for (const r of m.map) assert.equal(r.length, m.map[0].length, m.name); assert.ok(joined(m.map), m.name); }
  for (let s = 1; s < 40; s++) for (const t of ['desert', 'jungle', 'urban', 'arctic', 'fortress', 'dusk']) assert.ok(joined(randomMap(t, s).map));
});

test('versus armies are complete and equal', () => {
  for (const m of VERSUS) for (const a of Object.values(ARMIES)) {
    const L = versusLevel(m, [a.list, a.list]), h = m.map.length, w = m.map[0].length;
    assert.equal(L.units.length, a.list.length * 2);
    for (const [t, x, y] of L.units.filter(u => u[3] === 0)) assert.ok(L.units.some(u => u[3] === 1 && u[0] === t && u[1] === w - 1 - x && u[2] === h - 1 - y), m.name + t);
  }
});

test('the AI plays only legal actions at every level', () => {
  for (const lv of [0, 1, 2]) {
    const st = createState(parse(MISSIONS[7]));
    for (let t = 0; t < 6 && !st.over; t++) for (const a of think(st, lv)) { if (st.over) break; assert.ok(legal(st, a), JSON.stringify(a)); apply(st, a); }
  }
});
