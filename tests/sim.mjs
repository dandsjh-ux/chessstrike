// Balance check: the AI plays both sides. node tests/sim.mjs <mission 1-10 | versus id> <blue level> <red level> <games>
import { createState, apply } from '../js/engine.js';
import { MISSIONS, VERSUS, ARMIES, parse, versusLevel, rng } from '../js/maps.js';
import { think } from '../js/ai.js';
const [which, a = 1, b = 1, games = 12, army = 'medium'] = process.argv.slice(2);
const m = +which ? parse(MISSIONS[which - 1]) : versusLevel(VERSUS.find(v => v.id === which), [ARMIES[army].list, ARMIES[army].list]);
// upgrades that a normal player could own by this mission
const BUY = ['p1', 'b1', 'r1', 'k1', 'n1', 'p2', 'q1', 'b3', 'n3', 'r2', 'q3', 'k3'];
const owned = +which ? BUY.slice(0, Math.floor((which - 1) * 1.2)) : [];
let win = 0, draw = 0, rounds = 0, left = 0, slow = 0;
for (let g = 0; g < games; g++) {
  const r = rng(g * 99 + 7), st = createState(m, { owned: [owned, []] });
  while (!st.over && st.round < 40) {
    const t = performance.now(), acts = think(st, +(st.side ? b : a), r);
    slow = Math.max(slow, performance.now() - t);
    for (const x of acts) { if (st.over) break; apply(st, x); }
  }
  if (st.over?.win === 0) win++; else if (st.over?.win !== 1) draw++;
  rounds += st.round; left += st.units.filter(u => u.side === 0).length;
}
console.log(`${m.name.padEnd(16)} blue L${a} red L${b}: blue wins ${win}/${games} draws ${draw} rounds ${(rounds / games).toFixed(1)} blue left ${(left / games).toFixed(1)} slowest turn ${slow.toFixed(0)}ms`);
