// The training mission: each step reads a line aloud, points at something, and waits for the player to do it.
import { byId } from './engine.js';
export function runTutorial(battle, hud) {
  const b = battle, find = (t, x, y) => b.st.units.find(u => u.type === t && u.side === 0 && (x === undefined || (u.x === x && u.y === y)));
  const pawn = find('p').id, knight = find('n').id, bishop = find('b').id, rook = find('r').id;
  const go = (id, a, x, y) => ({ id, a, x, y });
  const STEPS = [
    { say: 't_hello', next: true }, { say: 't_look', next: true },
    { say: 't_select', pick: pawn }, { say: 't_move', want: go(pawn, 'move', 2, 5) }, { say: 't_shoot', want: go(pawn, 'shoot', 3, 4) }, { say: 't_orders', next: true },
    { say: 't_knight', want: go(knight, 'shoot', 6, 5) }, { say: 't_end', end: true },
    { say: 't_hill', want: go(bishop, 'move', 4, 5) }, { say: 't_barrel', want: go(bishop, 'shoot', 6, 3) },
    { say: 't_rook', want: go(rook, 'ability', 1, 3) }, { say: 't_king', next: true }, { say: 't_finish', free: true },
  ];
  let i = -1;
  const at = (x, y) => b.world.pos(x, y);
  const point = () => { // the arrow shows the soldier first, and then the square
    const s = STEPS[i]; hud.glow(null); if (s.pick) { const u = byId(b.st, s.pick); b.fx.point(at(u.x, u.y), 3.5); return; }
    if (s.want) { const u = byId(b.st, s.want.id); if (b.sel !== s.want.id) b.fx.point(at(u.x, u.y), 3.5); else if (s.want.a === 'ability' && b.mode?.ability === undefined) { b.fx.point(null); hud.glow('#ability'); } else b.fx.point(at(s.want.x, s.want.y), s.want.a === 'move' ? 0.5 : b.st.units.some(q => q.x === s.want.x && q.y === s.want.y) ? 5.2 : 2.4); return; }
    b.fx.point(null); if (s.end) hud.glow('#end');
  };
  const step = () => { i++; const s = STEPS[i]; hud.lesson(s.say, i + 1, STEPS.length, s.next ? step : null); if (s.free) { b.rules = null; b.st.passive = false; b.st.powers = [{}, {}]; } point(); };
  b.rules = a => { const s = STEPS[i], w = s.want; if (s.end) return a.a === 'end'; const ok = !!w && a.a === w.a && a.id === w.id && a.x === w.x && a.y === w.y; if (!ok) hud.toast('Follow the yellow arrow'); return ok; };
  b.onSelect = u => { if (STEPS[i]?.pick === u.id) step(); else if (STEPS[i]) point(); };
  b.onAct = (a, ev, side) => { const s = STEPS[i]; if (side !== 0 || !s) return; if (s.want && a.a === s.want.a && a.id === s.want.id) step(); else if (s.free) point(); };
  b.onTurn = side => { if (side === 0 && STEPS[i]?.end) step(); };
  b.onIdle = () => { if (STEPS[i]) point(); };
  step();
}
