// Everything on the screen during a battle: goal, soldier card, orders, power-ups, messages and lessons.
import { UNITS, ABILITIES, POWERS, TERRAIN, PICKUPS, GOALS, TEAMS } from './data.js';
import * as E from './engine.js';
import * as S from './sound.js';
import { iconSvg } from './figures.js';

const P = { // drawn on a 24 x 24 grid
  shield: 'M12 2L20 5V11C20 16.5 16.5 20.5 12 22C7.5 20.5 4 16.5 4 11V5Z',
  hook: 'M11 2H13V9.200A6.5 6.5 0 1 1 5.5 15.500H3L6.5 10.500L10 15.500H7.600A4.4 4.4 0 1 0 11 11.200Z',
  pierce: 'M2 11H13V6L22 12L13 18V13H2ZM4 4H6V9H4ZM4 15H6V20H4ZM8.5 4H10.500V9H8.500ZM8.5 15H10.500V20H8.500Z',
  bomb: 'M10 7A8 8 0 1 0 18 15A8 8 0 0 0 15.8 9.400L17.5 7.700C18.6 8.2 19.6 7.6 20 6.500L22 6.500V4.500H19.300C18 4 17.3 5.2 16.7 5.700L14.4 8.200A8 8 0 0 0 10 7Z',
  jet: 'M12 1.500L14 6V10L22 15V17.500L14 15V19L17 21V22.500L12 21.300L7 22.500V21L10 19V15L2 17.500V15L10 10V6Z',
  flag: 'M4 2H6V3.500C10 1.5 13 6.5 20 3.500V13.500C13 16.5 10 11.5 6 13.500V22H4Z',
  med: 'M9 3H15V9H21V15H15V21H9V15H3V9H9Z', bolt: 'M14 1.500L4 13.500H11L9.5 22.500L20 10H12.500Z',
  flash: 'M12 1.500L14 8L20 5L17 11L23 13L16.5 15L18.5 21.500L12.5 17.500L7.5 22.500L8 16L1 15L7 11.500L4 5L10 8Z',
  radio: 'M7 9H18V22H7ZM9 11V14.500H16V11ZM8.5 2H10V9H8.500ZM13 3.500A5 5 0 0 1 18 7.500H16.300A3.3 3.3 0 0 0 13 5.200Z',
  skull: 'M12 2C6.5 2 3 5.8 3 10.500C3 13.5 4.5 15.5 7 17V21H17V17C19.5 15.5 21 13.5 21 10.500C21 5.8 17.5 2 12 2ZM8.5 9A2 2 0 1 1 8.4 13A2 2 0 0 1 8.5 9ZM15.5 9A2 2 0 1 1 15.4 13A2 2 0 0 1 15.5 9ZM12 13.500L13.2 16H10.800Z',
  eye: 'M12 5C6.5 5 2.8 9.5 1.5 12C2.8 14.5 6.5 19 12 19S21.2 14.5 22.5 12C21.2 9.5 17.5 5 12 5ZM12 8A4 4 0 1 1 12 16A4 4 0 0 1 12 8ZM12 10A2 2 0 1 0 12 14A2 2 0 0 0 12 10Z',
  undo: 'M9 3V7.500H14A6.5 6.5 0 0 1 14 20.500H6V18H14A4 4 0 0 0 14 10H9V14.500L2.5 8.700Z',
  menu: 'M3 5H21V7.500H3ZM3 10.800H21V13.300H3ZM3 16.500H21V19H3Z', next: 'M5 4L15 12L5 20ZM16.5 4H19V20H16.500Z', star: 'M12 1.800L15 8.700L22.5 9.400L16.8 14.300L18.5 21.700L12 17.800L5.5 21.700L7.2 14.300L1.5 9.400L9 8.700Z',
  move: 'M12 1.500L16 6.500H13.200V10.800H17.500V8L22.5 12L17.5 16V13.200H13.200V17.500H16L12 22.500L8 17.500H10.800V13.200H6.500V16L1.5 12L6.5 8V10.800H10.800V6.500H8Z', aim: 'M11 1.500H13V4.100A8 8 0 0 1 19.9 11H22.500V13H19.900A8 8 0 0 1 13 19.900V22.500H11V19.900A8 8 0 0 1 4.1 13H1.500V11H4.100A8 8 0 0 1 11 4.100ZM12 6.500A5.5 5.5 0 1 0 12 17.500A5.5 5.5 0 0 0 12 6.500ZM12 10A2 2 0 1 1 12 14A2 2 0 0 1 12 10Z',
  coin: 'M12 2A10 10 0 1 1 11.9 2ZM12 5.500L18 9V15L12 18.500L6 15V9Z', lock: 'M7 10V7A5 5 0 0 1 17 7V10H19V21H5V10ZM9.3 10H14.700V7A2.7 2.7 0 0 0 9.3 7Z', say: 'M3 9H7L12.5 4V20L7 15H3ZM15 8.500Q18 12 15 15.500L16.5 17Q21 12 16.5 7Z', back: 'M14.5 4L6.5 12L14.5 20L16.5 18L10.5 12L16.5 6Z',
};
export const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="${P[n] || P.star}"/></svg>`;
const $ = s => document.querySelector(s), esc = s => String(s).replace(/</g, '&lt;');
const set = (el, html) => { if (el._h !== html) { el.innerHTML = html; el._h = html; } };
export const words = text => text.split(/\s+/).map(w => `<span>${esc(w)}</span>`).join(' ');

export class Hud {
  constructor(app) {
    this.app = app; this.el = $('#hud'); this.icon = icon; this.tips = 0;
    this.el.addEventListener('click', e => { const b = e.target.closest('[data-do]'), q = this.b; if (!b || !q) return; const k = b.dataset.do; if (b.getAttribute('aria-disabled') === 'true') { S.play('no'); if (b.dataset.why) this.toast(b.dataset.why); return; }
      if (k === 'ability') q.useAbility(); else if (k === 'end') this.end(); else if (k === 'power') q.usePower(b.dataset.kind); else if (k === 'undo') q.undo(); else if (k === 'next') q.next(); else if (k === 'menu') this.pause(); else if (k === 'danger') { S.play('click'); q.danger = !q.danger; q.showTiles(true); this.refresh(); } });
  }
  battle(b) { this.b = b; this.sure = 0; this.el.hidden = false; $('#banner').className = ''; $('#toast').className = ''; $('#tip').className = ''; this.refresh(); }
  hide() { this.b = null; this.el.hidden = true; $('#lesson').hidden = true; this.glow(null); }
  pause() { if (this.b && !this.b.finished) { S.play('click'); this.app.pause(); } }
  end() {
    const b = this.b; if (!b || b.busy || !b.isHuman()) return; if (b.st.orders > 0 && !this.sure && !b.rules && E.anyAction(b.st)) { this.sure = 1; S.play('click'); this.toast(`You still have ${b.st.orders} ${b.st.orders === 1 ? 'order' : 'orders'}. Press again to end your turn.`); this.refresh(); setTimeout(() => { this.sure = 0; this.refresh(); }, 3500); return; }
    this.sure = 0; b.act({ a: 'end' });
  }

  refresh() {
    const b = this.b; if (!b || this.el.hidden) return; const st = b.st, me = b.isHuman(), side = st.side, team = b.opt.versus === 'human' ? side : 0;
    this.el.dataset.side = side; this.el.classList.toggle('waiting', !me);
    // goal
    const L = b.level, foes = st.units.filter(u => u.side === 1), king = foes.find(u => u.type === 'k'); let more = '';
    if (st.goal === 'all') more = `${foes.length} ${foes.length === 1 ? 'enemy' : 'enemies'} left`; else if (st.goal === 'towers') { const n = foes.filter(u => u.type === 't').length; more = `${n} ${n === 1 ? 'tower' : 'towers'} left`; } else if (st.goal === 'hold') more = `Held for ${st.held} of ${st.need} rounds`; else if (st.goal === 'king' && king && !st.versus) more = `Enemy King: ${king.hp} health`;
    set($('#goal'), `<h2>${L.name}</h2><p>${st.versus ? 'Defeat the other King' : GOALS[st.goal]}${more ? `<b>${more}</b>` : ''}</p><p class="round">Round ${st.round}${st.limit ? ' of ' + st.limit : L.par ? `<span title="Win in this many rounds to get a star">${icon('star')} in ${L.par} rounds</span>` : ''}</p>`);
    set($('#tools'), `<button data-do="danger" aria-pressed="${!!b.danger}" title="Show where the enemy can shoot (X)" aria-label="Show where the enemy can shoot">${icon('eye')}</button><button data-do="undo" ${!b.undoSt || b.busy || b.rules ? 'disabled' : ''} title="Take back your last move (Z)" aria-label="Take back your last move">${icon('undo')}</button><button data-do="menu" title="Menu (Esc)" aria-label="Menu">${icon('menu')}</button>`);
    // orders and end turn
    let pips = ''; for (let i = 0; i < Math.max(st.perTurn[side], st.orders); i++) pips += `<i class="${i < st.orders ? 'on' : ''}"></i>`; const left = me && !b.busy && st.units.filter(u => b.own(u) && !(u.moved && u.shot)).length;
    set($('#turnbox'), me ? `<div class="orders" title="Orders left this turn"><span>${st.orders} ${st.orders === 1 ? 'order' : 'orders'}</span><div>${pips}</div></div><button data-do="next" class="nextbtn" ${left ? '' : 'disabled'} title="Next soldier (Tab)" aria-label="Next soldier">${icon('next')}</button><button id="end" data-do="end" class="${st.orders < 1 ? 'hot' : ''}" ${b.busy ? 'disabled' : ''}>${this.sure ? 'Are you sure?' : 'End Turn'}</button>` : `<div class="think">${st.passive ? 'The enemy waits' : 'The enemy is thinking'}</div>`);
    // power-ups
    const have = Object.entries(st.powers[team] || {}).filter(([, n]) => n > 0);
    set($('#powers'), me && have.length ? have.map(([k, n]) => `<button data-do="power" data-kind="${k}" class="${b.mode?.power === k ? 'on' : ''}" aria-disabled="${st.powerUsed}" data-why="You can use only one power-up in a turn." title="${POWERS[k].name}: ${POWERS[k].text}">${icon(POWERS[k].icon)}<span>${POWERS[k].name}</span><b>${n}</b></button>`).join('') : '');
    this.card(); if (!b.busy) b.onIdle?.();
  }
  card() {
    const b = this.b, st = b.st, u = b.sel && E.byId(st, b.sel), el = $('#unit');
    if (b.mode?.power) { const w = POWERS[b.mode.power]; set(el, `<div class="how">${icon(w.icon)}<div><h3>${w.name}</h3><p>${w.text}</p><p class="cue">${{ ally: 'Select one of your soldiers.', enemy: 'Select an enemy.', cell: 'Select a square.' }[w.on]}</p></div></div>`); el.className = 'show'; return; }
    if (!u) { el.className = ''; return; }
    const s = st.stats[u.side][u.type], d = UNITS[u.type], own = b.own(u), A = d.ability && ABILITIES[d.ability], dmg = s.dmg || d.dmg; let hp = ''; for (let i = 0; i < u.max; i++) hp += `<b class="${i < u.hp ? 'on' : ''}"></b>`;
    let btn = '';
    if (A) { const can = own && st.orders > 0 && !b.busy && E.abilityCells(st, u).length > 0, why = u.cd > 0 ? (u.cd === 1 ? 'Ready next turn' : `Ready in ${u.cd} turns`) : st.orders < 1 ? 'No orders left' : A.shot && u.shot ? 'This soldier has already shot' : can ? 'Ready' : 'No target here';
      btn = own ? `<button id="ability" data-do="ability" class="${b.mode?.ability ? 'on' : ''}" aria-disabled="${!can}" data-why="${why}">${icon(A.icon)}<span><strong>${A.name}</strong><small>${b.mode?.ability ? 'Select a square' : why}</small></span></button><p class="abil">${A.text}</p>` : `<p class="abil"><strong>${A.name}</strong> ${A.text}</p>`; }
    const done = own && u.type !== 't' ? `<div class="did"><span class="${u.moved ? 'off' : ''}">${icon('move')} ${u.moved ? 'Moved' : 'Can move'}</span><span class="${u.shot || u.stun ? 'off' : ''}">${icon('aim')} ${u.shot ? 'Has shot' : 'Can shoot'}</span></div>` : '';
    set(el, `<header class="s${u.side}">${iconSvg(u.type)}<div><h3>${d.name}</h3><p>${d.role}${u.side !== st.side || !b.isHuman() ? (u.side ? ', Red Team' : ', Blue Team') : ''}</p></div><div class="hp" title="Health">${hp}<em>${u.hp} of ${u.max} health</em></div></header>${u.stun ? '<p class="note">This soldier is stunned and cannot act.</p>' : ''}${u.buff ? '<p class="note good">The next shot does 1 more damage.</p>' : ''}${done}<dl><dt>Moves</dt><dd>${d.moves}</dd><dt>Shoots</dt><dd>${d.shoots}</dd>${u.type === 't' ? '' : `<dt>Damage</dt><dd>${dmg.length > 1 ? dmg.join(', ') + ' (close to far)' : dmg[0]}</dd>`}</dl>${btn}`); el.className = 'show';
  }

  banner(text, small, side) { const el = $('#banner'); el.innerHTML = `<strong>${text}</strong><span>${small}</span>`; el.className = ''; void el.offsetWidth; el.className = 'show s' + side; }
  toast(t) { const el = $('#toast'); el.textContent = t; el.className = ''; void el.offsetWidth; el.className = 'show'; }
  tip(h, p) { const el = $('#tip'); if (!h) { el.className = ''; return; } el.innerHTML = `<strong>${h}</strong><p>${p}</p>`; el.className = 'show'; }
  hover(st, c) { if (!c || !E.inside(st, ...c)) return this.tip(); const u = E.unitAt(st, ...c), k = st.pickups.find(p => p.x === c[0] && p.y === c[1]), t = E.cell(st, ...c); if (u) return this.tip(`${TEAMS[u.side].name} ${UNITS[u.type].name}`, `${u.hp} of ${u.max} health. ${t === 'g' ? 'Hidden in the bushes.' : t === '^' ? 'On high ground.' : ''}`); if (k) return this.tip('Supply box', PICKUPS[k.kind] + '. Move a soldier here to collect it.'); if (t === '.') return this.tip(); this.tip(...TERRAIN[t]); }
  ground(st, x, y) { this.hover(st, [x, y]); clearTimeout(this.tt); this.tt = setTimeout(() => this.tip(), 3500); }
  glow(sel) { if (sel === this.glowing && (!sel || $(sel)?.classList.contains('glow'))) return; document.querySelectorAll('.glow').forEach(e => e.classList.remove('glow')); this.glowing = sel; if (sel) $(sel)?.classList.add('glow'); }

  // the tutorial panel
  lesson(id, i, n, next) {
    const el = $('#lesson'), t = this.app.text(id); el.hidden = false; el.innerHTML = `<div class="who">${iconSvg('k')}<strong>Major Stone</strong><button class="again" aria-label="Listen again" title="Listen again">${icon('say')}</button></div><p data-line="${id}">${words(t)}</p><footer><progress max="${n}" value="${i}"></progress>${next ? '<button class="main small">Next</button>' : '<span>Your turn: do it now</span>'}</footer>`;
    el.querySelector('.again').onclick = () => S.say(id, 2); const b = el.querySelector('.main'); if (b) b.onclick = () => { S.play('click'); next(); }; S.say(id, 2);
  }
}
