// Battlefields. Terrain letters are explained in data.js (TERRAIN).
// Unit rows: small letters are Blue, capital letters are Red, T is a radio tower.
// 1 health box, 2 ammo box, 3 order box, z green zone.
const PICK = { 1: 'med', 2: 'ammo', 3: 'order' };

export function parse(m) {
  const units = [], pickups = [], zone = [];
  (m.units || []).forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.' || ch === ' ') return;
    if (PICK[ch]) pickups.push({ x, y, kind: PICK[ch] });
    else if (ch === 'z') zone.push([x, y]);
    else if (ch === 'T') units.push(['t', x, y, 1, {}]);
    else { const t = ch.toLowerCase(); units.push([t, x, y, ch === t ? 0 : 1, (ch === t ? null : m.foe?.[t]) || {}]); }
  }));
  return { ...m, units, pickups, zone: zone.concat(m.zone || []) };
}

export const TRAINING = {
  id: 'training', name: 'Training Ground', theme: 'desert', goal: 'king', passive: true, promote: false, seed: 5,
  map: ['...#....', '...#....', '...#....', 'WWW##.b.', '........', '....^...', '......s.', '........', '........'],
  units: ['........', '.K......', '......P.', '.......P', '...P....', '......P.', '.r......', '..p..n..', '.b..k...'],
  foe: { p: { hp: 2 }, k: { hp: 5 } },
};

export const MISSIONS = [
  { name: 'First Contact', place: 'Desert road', theme: 'desert', goal: 'all', par: 7, pay: 160, seed: 11,
    map: ['....#....', '.#.....s.', '..s...^..', '....s....', '#..b....#', '..s...s..', '.....#...', '.^..s....', '...s...#.', '.........'],
    units: ['.........', '...P.P...', '.......P.', '.P.......', '.........', '....1....', '.........', '...p.....', '.p....p..', '...pk....'] },
  { name: 'Dune Ridge', place: 'Desert hills', theme: 'desert', goal: 'king', par: 8, pay: 180, seed: 23,
    map: ['..........', '.s..#...s.', '..^^..^^..', '#..^^^...#', '....s.....', '.g......s.', '...#..b...', '.s..^.....', '......s..#', '..........'],
    units: ['....K.....', '..P...P...', '..........', '....P.....', '.......2..', '..........', '..........', '..p..p....', '...p...p..', '...bk.....'] },
  { name: 'Oil Field', place: 'Desert, sunset', theme: 'dusk', goal: 'towers', par: 9, pay: 200, seed: 31,
    map: ['...b...b...', '..s.....s..', '.#..W.W..#.', '....^.^....', 's.b.....b.s', '...#.s.#...', '.g.......g.', '...s...s...', '.#...^...#.', '...........'],
    units: ['..T.....T..', '....P.P....', '...........', '..P..N..P..', '...........', '....1......', '...........', '....p.p....', '...p...p...', '....nkb....'] },
  { name: 'Green Hell', place: 'Deep jungle', theme: 'jungle', goal: 'all', par: 9, pay: 220, seed: 47,
    map: ['..g..#..g.', '.#.g...g..', '...s.#...#', 'g.#..g.g..', '..g.s...s.', '.#..g.#...', '...#..g..g', 'g.s..^..#.', '..g.....s.', '.#..s.g...', '..........'],
    units: ['....B.....', '...P...P..', '.P........', '.....P....', '..P.......', '.......3..', '..........', '...p......', '....p.p...', '..p....p..', '...bkn....'] },
  { name: 'River Crossing', place: 'Jungle river', theme: 'jungle', goal: 'reach', par: 9, pay: 230, seed: 59,
    map: ['...#...g...', '.g...s.....', '..s.g...#..', '.....^.....', 'g..s...s..g', '~~.~~~~~.~~', '~~.~~~~~.~~', '.g...s...g.', '...#...#...', '.s...g...s.', '...........'],
    units: ['.........zz', '...P...N.zz', '......P....', '...B.......', '..P.....P..', '...........', '...........', '....1......', '..p...p....', '..p.n..b...', '..k.p......'] },
  { name: 'Block Nine', place: 'City streets', theme: 'urban', goal: 'king', par: 9, pay: 250, seed: 61,
    map: ['...........', '.##.W.W.##.', '.##.WWW.##.', '...........', 's..s...s..s', '.##..b..##.', '.##.....##.', '...s...s...', '..^..#..^..', '.##.....##.', '...........'],
    units: ['.....K.....', '...P...P...', '...........', '.P..R...B..', '...........', '....P......', '.....2.....', '...........', '...p...p...', '....p.p....', '...bnkr....'] },
  { name: 'Hold the Square', place: 'City square', theme: 'urban', goal: 'hold', need: 4, par: 8, pay: 260, seed: 73,
    map: ['##.......##', '##..s.s..##', '....c.c....', '.s.......s.', '..^.....^..', '.b...#...b.', '..s.....s..', '.s..c.c..s.', '...........', '##..s.s..##', '##.......##'],
    units: ['...N...R...', '.....P.....', '..P.....P..', '...........', '....zzz....', '....z.z....', '....zzz....', '...........', '..1p.p.p...', '...n...r...', '....bk.....'],
    waves: [{ round: 3, units: [['p', 2, 0], ['p', 8, 0]] }, { round: 5, units: [['b', 5, 0], ['n', 4, 0]] }] },
  { name: 'White Out', place: 'Mountain pass', theme: 'arctic', goal: 'king', par: 10, pay: 280, seed: 83,
    map: ['...........', '.##s..s..#.', '..^.....^..', 'g...#.#...g', '.s.......s.', '~~~..^..~~~', '.s.......s.', 'g...#.#...g', '..^..b..^..', '.#..s.s..#.', '...........'],
    units: ['..KN.B.Q...', 'P...RR..P..', '..P...P....', '...........', '...........', '...3...1...', '...........', '...........', '....p.p....', '..p..r..p..', '...nqkb....'],
    foe: { k: { hp: 13 } } },
  { name: 'Frozen Signal', place: 'Ice base', theme: 'arctic', goal: 'towers', par: 10, pay: 300, seed: 97,
    map: ['............', '..W......W..', '.....##.....', '.s..s..s..s.', '..^......^..', 'b...~~~~...b', '....~~~~....', '..s......s..', '.#..^..^..#.', '...s....s...', '............'],
    units: ['.T...KQ...T.', '...N....B...', '....P..P....', '..P..T...P..', '......R.....', '............', '..2......1..', '............', '...p....p...', '..p.r..q.p..', '....nkb.....'],
    waves: [{ round: 5, units: [['p', 5, 0], ['p', 7, 0]] }, { round: 7, units: [['r', 3, 0], ['n', 8, 0]] }] },
  { name: 'Checkmate', place: 'The fortress', theme: 'fortress', goal: 'king', par: 12, pay: 0, seed: 101,
    map: ['............', '.s..W..W..s.', 'WW.WW..WW.WW', '..^......^..', '....s..s....', '#.b..##..b.#', '#....##....#', '..s......s..', '....^..^....', '.#..c..c..#.', '...s....s...', '............'],
    units: ['...RBKQR....', '..N......B..', '.....PP.....', '..P......P..', '............', '............', '..3......1..', '............', '............', '..pp..p.p...', '....r..q....', '.....kbn....'],
    foe: { k: { hp: 12 } } },
].map((m, i) => ({ id: 'm' + (i + 1), ...m }));

// Only the top half is written: the bottom half is the same map turned round, so that both sides are equal.
const VS = [
  { id: 'dust', name: 'Dust Bowl', theme: 'desert', top: ['..........', '.s......s.', '...#.^....', 's.b....s.#', '....s.g...'] },
  { id: 'vines', name: 'Temple of Vines', theme: 'jungle', top: ['..........', '.g..s..#..', '...#..g...', '#.g...s.^.', '..s.W....g', '~~..g.#.~~'] },
  { id: 'cross', name: 'Crossfire City', theme: 'urban', top: ['...........', '.##.....##.', '.##.s.s.##.', '...........', 's.^.W.W.b.s'], mid: '..c..#..c..' },
  { id: 'lake', name: 'Frozen Lake', theme: 'arctic', top: ['...........', '..s..#..s..', 'g....s....#', '..^.....s..', '.s.~~~~..b.'], mid: '#..~~~~~..#' },
  { id: 'iron', name: 'Iron Fortress', theme: 'fortress', top: ['............', '..s.W..W.s..', '#...W..W...#', '..^...s...b.', '.s..#...#...', '...c..^...s.'] },
  { id: 'oil', name: 'Sunset Wells', theme: 'dusk', top: ['..........', '..#.s..s..', '.b....#..s', '...^.....#', '.s..b.W...'] },
];
const flip = r => [...r].reverse().join('');
export const VERSUS = VS.map((m, i) => ({ id: m.id, name: m.name, theme: m.theme, seed: 200 + i * 7, map: [...m.top, ...(m.mid ? [m.mid] : []), ...m.top.slice().reverse().map(flip)] }));

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function randomMap(theme, seed) {
  const mix = { desert: '##ss^^bgcW', dusk: '##ss^^bbcW', jungle: '###sg gggg^', urban: '##ssccWWb^', arctic: '##ss^^g~~b', fortress: '##ssWWW^^bc' }[theme].replace(' ', '');
  for (let n = 0; ; n++) {
    const r = rng(seed * 31 + n), w = 10 + Math.floor(r() * 3), half = 5 + Math.floor(r() * 2), top = [];
    for (let y = 0; y < half; y++) top.push([...Array(w)].map(() => (y < 1 ? '.' : r() < (y === 1 ? 0.12 : 0.3) ? mix[Math.floor(r() * mix.length)] : '.')).join(''));
    const map = [...top, ...top.slice().reverse().map(flip)];
    if (joined(map)) return { id: 'random', name: 'Random map', theme, seed, map };
  }
}
// Can someone walk from the top row to the bottom row, and is most of the open ground connected?
export function joined(map) {
  const h = map.length, w = map[0].length, ok = (x, y) => x >= 0 && y >= 0 && x < w && y < h && '.^g'.includes(map[y][x]);
  const seen = new Set(), q = [[Math.floor(w / 2), 0]];
  if (!ok(...q[0])) return false;
  seen.add(q[0].join());
  while (q.length) { const [x, y] = q.pop(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (ok(x + a, y + b) && !seen.has((x + a) + ',' + (y + b))) { seen.add((x + a) + ',' + (y + b)); q.push([x + a, y + b]); } }
  const open = map.join('').replace(/[^.^g]/g, '').length;
  return seen.size > open * 0.85 && [...Array(w).keys()].some(x => seen.has(x + ',' + (h - 1)));
}

export const ARMIES = {
  small: { name: 'Small', list: 'kpppnb' }, medium: { name: 'Medium', list: 'kppppnbr' }, large: { name: 'Large', list: 'kpppppnbrq' },
};

// Puts both armies on a symmetric map: King in the middle of the back row, Pawns in front
export function versusLevel(map, armies) {
  const h = map.map.length, w = map.map[0].length, units = [];
  const open = (x, y) => '.^g'.includes(map.map[y][x]) && !units.some(u => u[1] === x && u[2] === y);
  for (const side of [0, 1]) {
    const list = [...armies[side]].sort((a, b) => 'kqrbnp'.indexOf(a) - 'kqrbnp'.indexOf(b));
    for (const t of list) {
      let best = null, bs = 1e9;
      for (let row = 0; row < 3; row++) for (let i = 0; i < w; i++) {
        const y = side === 0 ? h - 1 - row : row, x = side === 0 ? i : w - 1 - i;
        if (!open(x, y)) continue;
        const s = Math.abs(i - Math.floor(w / 2)) + (t === 'p' ? [6, 0, 5][row] : [0, 5, 9][row]) + (t === 'p' ? 0 : i * 0.01);
        if (s < bs) { bs = s; best = [x, y]; }
      }
      if (best) units.push([t, best[0], best[1], side, {}]);
    }
  }
  return { ...map, units, goal: 'king', versus: true, limit: 30, zone: [], pickups: [] };
}
