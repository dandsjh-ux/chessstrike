// Compares two AI settings on both sides of the same map. node tests/duel.mjs <map> <games> '<json A>' [level or json B]
import { createState, apply } from '../js/engine.js';
import { VERSUS, ARMIES, versusLevel, rng } from '../js/maps.js';
import { think, LEVELS } from '../js/ai.js';
const [id, games, a, b = '1'] = process.argv.slice(2), A = { ...LEVELS[2], ...JSON.parse(a) }, B = +b >= 0 ? LEVELS[+b] : { ...LEVELS[2], ...JSON.parse(b) };
let win = 0, lose = 0, rounds = 0;
for (let g = 0; g < games; g++) {
  const me = g % 2, r = rng(g * 77 + 3), st = createState(versusLevel(VERSUS.find(v => v.id === id), [ARMIES.medium.list, ARMIES.medium.list]));
  while (!st.over && st.round < 31) for (const x of think(st, st.side === me ? A : B, r)) { if (st.over) break; apply(st, x); }
  if (st.over?.win === me) win++; else if (st.over?.win === 1 - me) lose++;
  rounds += st.round;
}
console.log(a.padEnd(48), id.padEnd(6), `won ${win} lost ${lose} of ${games}, rounds ${(rounds / games).toFixed(1)}`);
