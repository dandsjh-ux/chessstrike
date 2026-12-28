// Every number and word that describes the game: pieces, abilities, upgrades, power-ups and guide text.
export const ORTHO = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const DIAG = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
export const ALL8 = [...ORTHO, ...DIAG];
export const LEAPS = [[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]];

export const ORDERS = 3;

// dmg is a list by distance: the last number is used for everything further away
export const UNITS = {
  p: { name: 'Pawn', role: 'Rifleman', val: 2, hp: 4, dmg: [2], move: { dirs: ORTHO, n: 1, first: 2 }, shot: { dirs: DIAG, n: 2 }, ability: 'shield', gun: 'rifle', scale: 0.92,
    moves: '1 square in a straight line (2 squares on the first move)', shoots: 'Diagonally, up to 2 squares' },
  n: { name: 'Knight', role: 'Recon', val: 4, hp: 5, dmg: [3], move: { leap: true }, shot: { leap: true }, ability: 'grapple', gun: 'smg', scale: 0.98,
    moves: 'Jumps in an L shape, over anything', shoots: 'In an L shape, over walls and cover' },
  b: { name: 'Bishop', role: 'Sniper', val: 4, hp: 4, dmg: [3], move: { dirs: DIAG, n: 5 }, shot: { dirs: DIAG, n: 12 }, ability: 'pierce', gun: 'sniper', scale: 1.0,
    moves: 'Diagonally, up to 5 squares', shoots: 'Diagonally, any distance' },
  r: { name: 'Rook', role: 'Breacher', val: 5, hp: 8, dmg: [4, 3, 2], move: { dirs: ORTHO, n: 5 }, shot: { dirs: ORTHO, n: 3 }, ability: 'breach', gun: 'shotgun', scale: 1.06,
    moves: 'In a straight line, up to 5 squares', shoots: 'In a straight line, up to 3 squares. Stronger when close' },
  q: { name: 'Queen', role: 'Special Ops', val: 8, hp: 7, dmg: [3], move: { dirs: ALL8, n: 5 }, shot: { dirs: ALL8, n: 4 }, ability: 'airstrike', gun: 'rifle', scale: 1.04,
    moves: 'In any direction, up to 5 squares', shoots: 'In any direction, up to 4 squares' },
  k: { name: 'King', role: 'Commander', val: 12, hp: 8, dmg: [2], move: { dirs: ALL8, n: 1 }, shot: { dirs: ALL8, n: 2 }, ability: 'rally', gun: 'rifle', scale: 1.08,
    moves: '1 square in any direction', shoots: 'In any direction, up to 2 squares' },
  t: { name: 'Radio Tower', role: 'Target', val: 6, hp: 6, dmg: [0], fixed: true, scale: 1,
    moves: 'Cannot move', shoots: 'Cannot shoot' },
};

// shot: true means that the ability replaces the normal shot in that turn
export const ABILITIES = {
  shield: { name: 'Shield Up', icon: 'shield', cd: 3, text: 'Blocks the next hit completely. It lasts until your next turn.' },
  grapple: { name: 'Grapple', icon: 'hook', cd: 3, reach: 3, text: 'Fly to any free square up to 3 squares away. You can still move this turn.' },
  pierce: { name: 'Piercing Round', icon: 'pierce', cd: 3, start: 1, shot: true, text: 'A diagonal shot that goes through walls, cover and soldiers. It hits every enemy on the line.' },
  breach: { name: 'Breach Charge', icon: 'bomb', cd: 3, shot: true, reach: 3, text: 'An explosion up to 3 squares away in a straight line. It destroys brick walls and cover.' },
  airstrike: { name: 'Airstrike', icon: 'jet', cd: 4, start: 2, shot: true, reach: 5, text: 'Bombs a 3 by 3 area up to 5 squares away. Be careful: it also hurts your own soldiers.' },
  rally: { name: 'Rally', icon: 'flag', cd: 4, reach: 2, text: 'Friends within 2 squares get 1 health and 1 extra damage on their next shot.' },
};

// Bought with credits between missions. They are bought in order and last for the whole campaign.
export const UPGRADES = {
  p: [{ id: 'p1', name: 'Steel Plates', cost: 80, text: 'Pawns have 1 more health.', hp: 1 },
    { id: 'p2', name: 'Long Barrel', cost: 120, text: 'Pawns shoot 1 square further.', reach: 1 },
    { id: 'p3', name: 'Riot Shield', cost: 140, text: 'Shield Up blocks 2 hits, not 1.', shield: 2 }],
  n: [{ id: 'n1', name: 'Light Armour', cost: 80, text: 'Knights have 1 more health.', hp: 1 },
    { id: 'n2', name: 'Strong Rope', cost: 100, text: 'Grapple is ready 1 turn sooner.', cd: 1 },
    { id: 'n3', name: 'Hollow Points', cost: 170, text: 'Knights do 1 more damage.', dmg: 1 }],
  b: [{ id: 'b1', name: 'Camo Cloak', cost: 80, text: 'Bishops have 1 more health.', hp: 1 },
    { id: 'b2', name: 'Thermal Scope', cost: 130, text: 'Bishops ignore cover and can see into bushes.', thermal: true },
    { id: 'b3', name: 'Heavy Round', cost: 170, text: 'Bishops do 1 more damage.', dmg: 1 }],
  r: [{ id: 'r1', name: 'Thick Armour', cost: 90, text: 'Rooks have 2 more health.', hp: 2 },
    { id: 'r2', name: 'Slug Rounds', cost: 120, text: 'Rooks shoot 1 square further.', reach: 1 },
    { id: 'r3', name: 'Big Charge', cost: 150, text: 'Breach Charge does 1 more damage.', blast: 1 }],
  q: [{ id: 'q1', name: 'Exosuit Mark Six', cost: 110, text: 'Queens have 2 more health.', hp: 2 },
    { id: 'q2', name: 'Fast Radio', cost: 130, text: 'Airstrike is ready 1 turn sooner.', cd: 1 },
    { id: 'q3', name: 'Gold Rounds', cost: 200, text: 'Queens do 1 more damage.', dmg: 1 }],
  k: [{ id: 'k1', name: 'Armoured Coat', cost: 90, text: 'Your King has 2 more health.', hp: 2 },
    { id: 'k2', name: 'Loud Voice', cost: 120, text: 'Rally gives 2 health, not 1.', heal: 1 },
    { id: 'k3', name: 'Master Plan', cost: 280, text: 'You have 4 orders in each turn, not 3.', orders: 1 }],
};

// Extra soldiers for the rest of the campaign
export const RECRUITS = [
  { id: 'x1', name: 'Extra Pawn', type: 'p', cost: 130, text: 'One more Pawn joins every mission.' },
  { id: 'x2', name: 'Second Extra Pawn', type: 'p', cost: 170, text: 'Another Pawn joins every mission.' },
  { id: 'x3', name: 'Extra Knight', type: 'n', cost: 240, text: 'One more Knight joins every mission.' },
];

// Single-use. One per turn, and they do not cost an order.
export const POWERS = {
  med: { name: 'Medkit', icon: 'med', cost: 40, on: 'ally', text: 'Gives a soldier 4 health.' },
  armor: { name: 'Armour Plate', icon: 'shield', cost: 40, on: 'ally', text: 'Blocks the next hit on a soldier.' },
  adren: { name: 'Adrenaline', icon: 'bolt', cost: 60, on: 'ally', text: 'A soldier can move and shoot again this turn.' },
  flash: { name: 'Flashbang', icon: 'flash', cost: 50, on: 'enemy', text: 'An enemy soldier misses its next turn.' },
  mortar: { name: 'Mortar', icon: 'bomb', cost: 70, on: 'cell', text: 'An explosion on any square: 3 damage in the centre and 2 around it.' },
  radio: { name: 'Radio Call', icon: 'radio', cost: 60, on: 'self', text: 'Gives you 2 more orders this turn.' },
};

export const TERRAIN = {
  '.': ['Open ground', 'Nothing here. Soldiers can move and shoot freely.'],
  '^': ['High ground', '1 extra damage against enemies below. Hills block shots from low ground.'],
  g: ['Bushes', 'A soldier in the bushes cannot be hit from more than 2 squares away.'],
  '#': ['Solid block', 'Blocks movement and shots. Nothing can destroy it.'],
  W: ['Brick wall', 'Blocks movement and shots. Explosions can destroy it.'],
  s: ['Low cover', 'Blocks movement, but not shots. A soldier directly behind it takes 1 less damage.'],
  c: ['Crates', 'Block movement and shots. Any hit destroys them.'],
  b: ['Fuel barrel', 'Shoot it and it explodes: 3 damage to everyone next to it.'],
  '~': ['Deep water', 'Nobody can walk here, but you can shoot across it.'],
};

export const PICKUPS = { med: 'Health +3', ammo: 'Next shot +1', order: 'Order +1' };

export const TEAMS = [{ name: 'Blue', full: 'Blue Team' }, { name: 'Red', full: 'Red Team' }];

export const GOALS = {
  king: 'Defeat the enemy King', all: 'Defeat every enemy', towers: 'Destroy the radio towers',
  reach: 'Take your King to the green zone', hold: 'Hold the green zone',
};

// Guide pages. "say" is the recorded clip that reads the page.
export const GUIDE = [
  { id: 'orders', title: 'Orders', say: 'g_orders' },
  { id: 'cover', title: 'Cover and walls', say: 'g_cover' },
  { id: 'hills', title: 'Hills and bushes', say: 'g_hills' },
  { id: 'boom', title: 'Explosions', say: 'g_boom' },
  { id: 'check', title: 'Check and promotion', say: 'g_check' },
  { id: 'power', title: 'Power-ups and supplies', say: 'g_power' },
];

export const WORDS = [
  ['ability', 'a special thing that a soldier can do'], ['airstrike', 'an attack from planes in the sky'], ['ally', 'a friend who fights on your side'],
  ['ambush', 'a surprise attack from a hidden place'], ['breach', 'to break a hole in a wall'], ['cover', 'something that protects you from shots'],
  ['damage', 'how much a shot hurts someone'], ['flank', 'to attack from the side'], ['objective', 'the thing you must do to win'],
  ['order', 'one action, such as moving or shooting'], ['promotion', 'a move to a better job'], ['range', 'how far you can shoot'],
  ['reinforcements', 'more soldiers who come to help'], ['ridge', 'the long, high top of a hill'], ['sniper', 'a soldier who shoots from far away'],
];
