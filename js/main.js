// Chess Strike: menus, saved progress and the main loop.
import * as THREE from 'three';
import { UNITS, ABILITIES, UPGRADES, RECRUITS, POWERS, TERRAIN, GOALS, GUIDE, WORDS } from './data.js';
import { MISSIONS, TRAINING, VERSUS, ARMIES, parse, randomMap, versusLevel } from './maps.js';
import { LINES, plain } from './lines.js';
import { Post, QUALITY } from './post.js';
import { Battle } from './battle.js';
import { Stage } from './stage.js';
import { Hud, icon, words } from './hud.js';
import { iconSvg } from './figures.js';
import { runTutorial } from './tutorial.js';
import * as S from './sound.js';

const $ = (s, el = document) => el.querySelector(s), KEY = 'chessstrike1', touch = matchMedia('(pointer: coarse)').matches, DEBUG = new URLSearchParams(location.search).has('debug');
const LEVEL_NAMES = ['Recruit', 'Soldier', 'Veteran'], LEVEL_TEXT = ['Easy. The enemy makes mistakes.', 'Medium. The enemy plays well.', 'Hard. The enemy thinks ahead.'], BONUS = [1, 1.15, 1.3], MAX_POWER = 3;
const fresh = () => ({ credits: 0, stars: {}, owned: [], recruits: [], powers: { med: 1, mortar: 1 }, level: 0, trained: false, heard: {}, set: { sfx: 0.8, music: 0.45, voice: 1, quality: touch ? 'low' : 'medium', tilt: 1, fast: false, subs: true }, vs: { map: 'dust', army: 'medium', foe: 'human', power: true, theme: 'jungle' } });
let save = fresh(); try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) save = { ...save, ...s, set: { ...save.set, ...s.set }, vs: { ...save.vs, ...s.vs } }; } catch { /* no saved game */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private window */ } };

const screen = $('#screen'), modal = $('#modal');
// ---------------------------------------------------------------- 3D
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas: $('#view'), powerPreference: 'high-performance', antialias: save.set.quality !== 'low' }); } catch { $('#boot').innerHTML = '<p>Chess Strike needs WebGL. Please try a different browser or turn on hardware acceleration.</p>'; throw new Error('no WebGL'); }
renderer.shadowMap.enabled = true; renderer.shadowMap.autoUpdate = false; let beat = 0; // shadows are drawn again only when something moves renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 220); let Q = QUALITY[save.set.quality] || QUALITY.high, post = new Post(renderer, scene, camera, Q), scale = 1;
const app = { text: id => plain(LINES[id].t), pause: () => pause() }, hud = new Hud(app), battle = new Battle(renderer, scene, camera, Q, hud), stage = new Stage(renderer); let studio = false;
function resize() { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio || 1, Q.pr) * scale; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); post.size(w, h, pr); if (battle.st) { const f = battle.fit(); if (Math.abs(f - battle.fit0) > 1) battle.cam.tdist = battle.fit0 = f; } pad(); }
addEventListener('resize', resize);
function setQuality(q) { save.set.quality = q; Q = QUALITY[q]; post.dispose(); post = new Post(renderer, scene, camera, Q); battle.world.q = Q; scale = 1; resize(); }
function applySettings() { Object.assign(S.vol, { sfx: save.set.sfx, music: save.set.music, voice: save.set.voice }); S.setVolumes(); post.power = save.set.tilt; battle.fastAI = save.set.fast; $('#sub').classList.toggle('off', !save.set.subs); }
// menus use a panel, so the 3D picture moves to the free part of the screen
function pad() { if (battle.active || !modal.hidden && document.body.classList.contains('fighting')) return; const p = $('#screen .panel'); let v = [0, 0]; if (p) { const r = p.getBoundingClientRect(); v = r.width > innerWidth * 0.8 ? [0, -r.height / 2 * (r.top > 60 ? 1 : 0)] : [(r.left < innerWidth - r.right ? 1 : -1) * (r.width + Math.min(r.left, innerWidth - r.right)) / 2, 0]; } battle.pad = v; }

// ---------------------------------------------------------------- spoken text: the word that you hear is marked
let line = null, lineEl = null;
S.setLineHandler(l => { lineEl?.querySelectorAll('.now').forEach(e => e.classList.remove('now')); const sub = $('#sub'); line = l; if (!l) { lineEl = null; sub.className = sub.classList.contains('off') ? 'off' : ''; return; } lineEl = $(`[data-line="${l.id}"]`); if (!lineEl) { sub.innerHTML = `<p>${words(l.text)}</p>`; lineEl = sub.firstChild; sub.classList.add('show'); } else sub.classList.remove('show'); });
function speak() { if (!line || !lineEl) return; const t = line.time(); if (!t) return; let k = -1; line.words.forEach((w, i) => { if (t >= w[1] - 0.03) k = i; }); if (lineEl._k === k && lineEl._l === line) return; lineEl._k = k; lineEl._l = line; [...lineEl.children].forEach((s, i) => { s.classList.toggle('now', i === k); s.classList.toggle('said', i < k); }); }

// ---------------------------------------------------------------- the loop
let last = performance.now(), slow = 0, frames = 0;
function tick(dt) {
  S.talking() && speak(); if (studio) { battle.off = battle.pad ? [...battle.pad] : [0, 0]; renderer.shadowMap.needsUpdate = true; stage.render(dt, battle.pad || [0, 0]); return; }
  battle.update(!modal.hidden && document.body.classList.contains('fighting') ? 0 : dt); if (battle.moving() || ++beat % 8 === 0) renderer.shadowMap.needsUpdate = true; post.focus = battle.active ? 0.35 * (battle.focusY ?? 0.5) + 0.65 * 0.52 : 0.5; post.v.uniforms.hurt.value += ((battle.active && S.tension ? 0.35 : 0) - post.v.uniforms.hurt.value) * Math.min(1, dt * 3); post.render(Math.min(0.06, dt));
}
function loop(now) {
  requestAnimationFrame(loop); const dt = (now - last) / 1000; last = now; if (document.hidden) return;
  // a new size empties the canvas, so change it before drawing. After drawing, the player would see an empty grey frame
  if (dt < 0.2) { slow += dt; if (++frames >= 90) { const a = slow / frames; frames = slow = 0; if (a > 0.034) { if (post.ao?.enabled) post.ao.enabled = false; else if (scale > 0.6) { scale = Math.max(0.6, scale - 0.15); resize(); } } } }
  tick(Math.min(0.25, dt));
}

// ---------------------------------------------------------------- screens
let here = 'home', acts = {}, shown = '', timer;
function show(name, html, on = {}, opt = {}) { here = name; acts = on; studio = !!opt.studio; screen.innerHTML = html; screen.className = name; screen.hidden = false; document.body.classList.remove('fighting'); battle.active = false; hud.hide(); battle.orbit = true; pad(); screen.scrollTop = 0; if (!opt.quiet) $('h1', screen)?.focus?.(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b || b.disabled) return; const [f, ...a] = b.dataset.go.split(':'), fn = (modal.hidden ? acts : modalActs)[f] || GO[f]; if (fn) { S.play(b.classList.contains('main') ? 'select' : 'click'); fn(...a); } });
addEventListener('pointerdown', () => { S.startAudio(); if (!musicOn) { musicOn = true; S.startMusic(); } }, true); addEventListener('keydown', e => { S.startAudio(); if (e.key === 'Escape' && !modal.hidden) { closeModal(); e.stopImmediatePropagation(); } }, true); let musicOn = false;
let modalActs = {}; function openModal(html, on) { modalActs = on; modal.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; modal.hidden = false; battle.active = false; $('button, input', modal)?.focus(); } function closeModal() { modal.hidden = true; if (document.body.classList.contains('fighting')) battle.active = true; else if (REDRAW[here]) REDRAW[here](); }
const back = (to = 'home') => `<button class="back" data-go="${to}">${icon('back')} Back</button>`, coins = n => `<span class="coins">${icon('coin')} ${n}<span class="sr"> credits</span></span>`, starsHtml = n => `<span class="stars" aria-label="${n} of 3 stars">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}">${icon('star')}</i>`).join('')}</span>`;
const seg = (go, list, on) => `<div class="seg" role="group">${list.map(([v, t]) => `<button data-go="${go}:${v}" aria-pressed="${String(v) === String(on)}">${t}</button>`).join('')}</div>`;
const listen = id => `<button class="listen" data-go="say:${id}">${icon('say')} Listen</button>`;
// loads a battlefield behind the menu
function scenery(id, make, cam) { clearTimeout(timer); if (shown === id) return; timer = setTimeout(() => { if (battle.active) return; shown = id; battle.load(make()); battle.orbit = true; const c = battle.cam; c.tpitch = cam?.pitch ?? 0.62; c.tdist = battle.fit0 * (cam?.dist ?? 1.05); c.pitch = c.tpitch; c.dist = c.tdist * 1.15; if (cam?.yaw !== undefined) c.yaw = c.tyaw = cam.yaw; pad(); }, shown ? 140 : 0); }
const next = () => MISSIONS.findIndex(m => !save.stars[m.id]), open = i => i === 0 || !!save.stars[MISSIONS[i - 1].id], total = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

function home() {
  const n = next(), started = total() > 0;
  show('home', `<div class="title"><h1 tabindex="-1">Chess<br>Strike</h1><p>The pieces have guns. The board is a battlefield.</p></div>
  <nav class="panel">${save.trained || started ? '' : '<button class="main big" data-go="train">Start training<small>Learn to play in 5 minutes</small></button>'}
  <button class="${save.trained || started ? 'main ' : ''}big" data-go="campaign">Campaign<small>${n < 0 ? 'All 10 missions complete' : started ? `Mission ${n + 1}: ${MISSIONS[n].name}` : '10 missions against the computer'}</small></button>
  <button class="big" data-go="versus">1v1 battle<small>Play a friend on this device, or the computer</small></button>
  <div class="pair">${save.trained || started ? '<button data-go="train">Training</button>' : ''}<button data-go="guide">Guide</button><button data-go="settings">Settings</button></div></nav>`, {});
  scenery('home', () => versusLevel(VERSUS[0], [ARMIES.large.list, ARMIES.large.list]), { pitch: 0.4, dist: 0.62, yaw: 0.9 });
}

let pick = -1;
function campaign(i) {
  const n = next(); pick = i !== undefined ? +i : pick >= 0 && open(pick) ? pick : n < 0 ? 9 : n; const m = MISSIONS[pick], id = m.id, text = app.text(id), keys = WORDS.filter(([w]) => w !== 'order' && new RegExp(`\\b${w}s?\\b`, 'i').test(text)).slice(0, 3);
  show('campaign', `<div class="panel wide"><header class="top">${back()}<h1 tabindex="-1">Campaign</h1><button class="shoplink" data-go="shop">Armoury ${coins(save.credits)}</button></header>
  <div class="split"><ol class="missions">${MISSIONS.map((q, k) => `<li><button data-go="pick:${k}" ${open(k) ? '' : 'disabled'} aria-current="${k === pick}"><b>${k + 1}</b><span>${q.name}<small>${q.place}</small></span>${open(k) ? starsHtml(save.stars[q.id] || 0) : icon('lock')}</button></li>`).join('')}</ol>
  <article class="brief"><h2>${m.name}</h2><p class="goal">${icon('aim')} ${GOALS[m.goal]}</p><p class="speech" data-line="${id}">${words(text)}</p>${listen(id)}
  ${keys.length ? `<dl class="keys">${keys.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>` : ''}
  <div class="pickrow"><span>Enemy level</span>${seg('level', LEVEL_NAMES.map((t, k) => [k, t]), save.level)}<small>${LEVEL_TEXT[save.level]}</small></div>
  <button class="main big" data-go="fight">Start mission ${pick + 1}</button></article></div></div>`, { pick: k => { campaign(k); S.say(MISSIONS[k].id, 2); }, level: v => { save.level = +v; store(); campaign(pick); }, fight: () => fight(pick) }, { quiet: i !== undefined });
  { const l = $('.missions'), c = $('[aria-current=true]', l); if (l.scrollWidth > l.clientWidth) l.scrollLeft = c.offsetLeft - l.offsetLeft - 60; }
  scenery(id, () => parse(m)); if (i === undefined && !save.stars[id] && !save.heard[id]) { save.heard[id] = 1; store(); S.say(id, 2); }
}

let tab = 'p';
function shop(t = tab) {
  tab = t; const tabs = [...'pnbrqk'].map(k => [k, iconSvg(k), UNITS[k].name + 's']), row = (name, text, price, go, state, lvl = '') => `<li class="${state === 'own' ? 'own' : ''}"><div><h3>${lvl}${name}</h3><p>${text}</p></div>${state === 'own' ? '<span class="have">You have this</span>' : state === 'lock' ? `<span class="have">${icon('lock')} Buy the one above first</span>` : state === 'full' ? '<span class="have">You have the maximum</span>' : `<button class="buy" data-go="${go}" ${save.credits < price ? 'disabled' : ''} aria-label="Buy ${name} for ${price} credits">${coins(price)}</button>`}</li>`;
  let list, head; if (UPGRADES[t]) { head = `<h2>${UNITS[t].name}, ${UNITS[t].role}</h2><p>Upgrades last for the whole campaign.</p>`; list = UPGRADES[t].map((u, i) => row(u.name, u.text, u.cost, `buy:${u.id}`, save.owned.includes(u.id) ? 'own' : i && !save.owned.includes(UPGRADES[t][i - 1].id) ? 'lock' : '')).join(''); }
  else if (t === 'x') { head = '<h2>New soldiers</h2><p>They join you in every mission.</p>'; list = RECRUITS.map((u, i) => row(u.name, u.text, u.cost, `buy:${u.id}`, save.recruits.includes(u.id) ? 'own' : u.id === 'x2' && !save.recruits.includes('x1') ? 'lock' : '')).join(''); }
  else { head = `<h2>Power-ups</h2><p>Use each one once, in any mission. You can carry ${MAX_POWER} of each.</p>`; list = Object.entries(POWERS).map(([k, u]) => row(u.name, u.text, u.cost, `item:${k}`, (save.powers[k] || 0) >= MAX_POWER ? 'full' : '', `<span class="qty">${icon(u.icon)}${save.powers[k] || 0}</span>`)).join(''); }
  show('shop', `<div class="panel wide"><header class="top">${back('campaign')}<h1 tabindex="-1">Armoury</h1><span class="purse">${coins(save.credits)}</span></header><div class="tabs">${tabs.map(([k, i, n]) => `<button data-go="tab:${k}" aria-pressed="${k === t}" title="${n}">${i}<span>${n}</span></button>`).join('')}<button data-go="tab:x" aria-pressed="${t === 'x'}">${icon('flag')}<span>Recruits</span></button><button data-go="tab:w" aria-pressed="${t === 'w'}">${icon('med')}<span>Power-ups</span></button></div><section class="wares">${head}<ul>${list}</ul></section></div>`, {
    tab: k => shop(k), buy: id => { const u = [...Object.values(UPGRADES).flat(), ...RECRUITS].find(q => q.id === id); if (save.credits < u.cost) return; save.credits -= u.cost; (id[0] === 'x' ? save.recruits : save.owned).push(id); store(); S.play('buy'); shop(); }, item: k => { if (save.credits < POWERS[k].cost) return; save.credits -= POWERS[k].cost; save.powers[k] = (save.powers[k] || 0) + 1; store(); S.play('buy'); shop(); } }, { studio: true, quiet: true });
  stage.show(UPGRADES[t] ? t : t === 'x' ? 'p' : 'k'); if (!save.heard.shop) { save.heard.shop = 1; store(); S.say('shop', 1); }
}

let rnd = null;
function versus() {
  const v = save.vs, isR = v.map === 'random'; const mk = () => isR ? (rnd ||= randomMap(v.theme, (Math.random() * 1e9) | 0)) : VERSUS.find(m => m.id === v.map) || VERSUS[0]; const TH = [['desert', 'Desert'], ['jungle', 'Jungle'], ['urban', 'City'], ['arctic', 'Ice']];
  show('versus', `<div class="panel"><header class="top">${back()}<h1 tabindex="-1">1v1 battle</h1></header>
  <div class="opt"><h2>Battlefield</h2><div class="maps">${VERSUS.map(m => `<button data-go="set:map:${m.id}" aria-pressed="${m.id === v.map}">${m.name}</button>`).join('')}<button data-go="random" aria-pressed="${isR}">New random map</button></div>${isR ? seg('theme', TH, v.theme) : ''}</div>
  <div class="opt"><h2>Opponent</h2>${seg('set:foe', [['human', 'A friend'], ['0', 'Recruit'], ['1', 'Soldier'], ['2', 'Veteran']], v.foe)}<small>${v.foe === 'human' ? 'Two players share this device and take turns.' : 'The computer. ' + LEVEL_TEXT[v.foe]}</small></div>
  <div class="opt"><h2>Army</h2>${seg('set:army', Object.entries(ARMIES).map(([k, a]) => [k, a.name]), v.army)}<p class="armyrow">${[...ARMIES[v.army].list].map(t => iconSvg(t)).join('')}</p></div>
  <div class="opt"><h2>Power-ups</h2>${seg('set:power', [['true', 'On'], ['false', 'Off']], v.power)}<small>${v.power ? 'Each side has one medkit, one flashbang and one armour plate.' : 'Only soldiers and abilities.'}</small></div>
  <button class="main big" data-go="go">Start battle</button></div>`, { set: (k, x) => { v[k] = k === 'power' ? x === 'true' : x; store(); versus(); }, random: () => { v.map = 'random'; rnd = null; store(); versus(); }, theme: x => { v.theme = x; rnd = null; store(); versus(); }, go: () => duel(mk()) }, { quiet: true });
  const m = mk(); scenery('vs' + (isR ? m.seed : m.id) + v.army, () => versusLevel(m, [ARMIES[v.army].list, ARMIES[v.army].list]));
}

let page = 'p';
function guide(p = page) {
  page = p; const T = { p: 1, n: 1, b: 1, r: 1, q: 1, k: 1 }, nav = (k, a, b) => `<button data-go="page:${k}" aria-pressed="${k === p}">${a}<span>${b}</span></button>`; let body;
  if (T[p]) { const u = UNITS[p], a = ABILITIES[u.ability], id = 'u_' + p; body = `<h2>${u.name}, ${u.role}</h2><p class="speech" data-line="${id}">${words(app.text(id))}</p>${listen(id)}<div class="how2">${pattern(p)}</div><dl class="facts"><dt>Moves</dt><dd>${u.moves}</dd><dt>Shoots</dt><dd>${u.shoots}</dd><dt>Health</dt><dd>${u.hp}</dd><dt>Damage</dt><dd>${u.dmg.length > 1 ? u.dmg.join(', ') + ' (close to far)' : u.dmg[0]}</dd><dt>${a.name}</dt><dd>${a.text} ${a.shot ? 'It takes the place of a normal shot. ' : ''}After you use it, it is ready again ${a.cd + 1} turns later.</dd></dl>`; }
  else if (p === 'land') body = `<h2>The battlefield</h2><dl class="facts land">${Object.values(TERRAIN).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  else if (p === 'words') body = `<h2>Key words</h2><dl class="facts land">${WORDS.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
  else if (p === 'keys') body = `<h2>Controls</h2><dl class="facts"><dt>Select</dt><dd>Click or tap a soldier, then a coloured square</dd><dt>Turn the camera</dt><dd>Drag, or press Q and E</dd><dt>Move the camera</dt><dd>Drag with the right mouse button or two fingers, or use the arrow keys</dd><dt>Zoom</dt><dd>Mouse wheel, or two fingers</dd><dt>Tab</dt><dd>Next soldier</dd><dt>F</dt><dd>Use the ability</dd><dt>X</dt><dd>Show where the enemy can shoot</dd><dt>Z</dt><dd>Take back your last move</dd><dt>Enter</dt><dd>End your turn</dd></dl>`;
  else { const g = GUIDE.find(q => q.id === p); body = `<h2>${g.title}</h2><p class="speech" data-line="${g.say}">${words(app.text(g.say))}</p>${listen(g.say)}`; }
  show('guide', `<div class="panel wide"><header class="top">${back()}<h1 tabindex="-1">Guide</h1></header><div class="split"><nav class="toc"><h3>Soldiers</h3>${[...'pnbrqk'].map(k => nav(k, iconSvg(k), UNITS[k].name)).join('')}<h3>How to play</h3>${GUIDE.map(g => nav(g.id, '', g.title)).join('')}${nav('land', '', 'The battlefield')}${nav('keys', '', 'Controls')}${nav('words', '', 'Key words')}</nav><article>${body}</article></div></div>`, { page: k => { S.stopVoice(); guide(k); const g = GUIDE.find(q => q.id === k); if (T[k]) S.say('u_' + k, 2); else if (g) S.say(g.say, 2); } }, { studio: true, quiet: true });
  stage.show(T[p] ? p : 'k');
}
// a small board that shows where a piece can move (blue) and shoot (red)
function pattern(t) {
  const u = UNITS[t], N = 9, c = 4, mv = new Set(), sh = new Set(), add = (s, m) => { if (m.leap) for (const [x, y] of [[1, -2], [2, -1], [2, 1], [1, 2], [-1, 2], [-2, 1], [-2, -1], [-1, -2]]) s.add((c + x) + ',' + (c + y)); else for (const [x, y] of m.dirs) for (let i = 1; i <= Math.min(4, m.first || m.n); i++) s.add((c + x * i) + ',' + (c + y * i)); }; add(mv, u.move); add(sh, u.shot);
  const grid = (s, k, name) => { let h = ''; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) h += `<rect x="${x * 10 + 0.6}" y="${y * 10 + 0.6}" width="8.8" height="8.8" rx="1" class="${x === c && y === c ? 'me' : s.has(x + ',' + y) ? k : ''}"/>`; return `<figure><svg viewBox="0 0 90 90" role="img" aria-label="${name}">${h}</svg><figcaption>${name}</figcaption></figure>`; }; return grid(mv, 'mv', 'Moves') + grid(sh, 'sh', 'Shoots');
}

function settings(inGame) {
  const s = save.set, slide = (k, n) => `<label><span>${n}</span><input type="range" min="0" max="1" step="0.05" value="${s[k]}" data-set="${k}"></label>`;
  openModal(`<h2>Settings</h2>${slide('voice', 'Voices')}${slide('sfx', 'Sound effects')}${slide('music', 'Music')}
  <div class="row"><span>Tilt-shift blur</span>${seg('tilt', [[0, 'Off'], [0.55, 'Soft'], [1, 'Strong']], s.tilt)}</div><div class="row"><span>Picture quality</span>${seg('quality', Object.entries(QUALITY).map(([k, q]) => [k, q.name]).reverse(), s.quality)}</div>
  <div class="row"><span>Enemy turns</span>${seg('fast', [[false, 'Normal'], [true, 'Fast']], s.fast)}</div><div class="row"><span>Subtitles</span>${seg('subs', [[true, 'On'], [false, 'Off']], s.subs)}</div>
  <footer>${inGame ? '' : '<button class="danger" data-go="wipe">Delete saved game</button>'}<button class="main" data-go="ok">Done</button></footer>`, {
    tilt: v => { s.tilt = +v; again(); }, quality: v => { setQuality(v); again(); }, fast: v => { s.fast = v === 'true'; again(); }, subs: v => { s.subs = v === 'true'; again(); }, ok: () => { if (inGame) pause(); else closeModal(); },
    wipe: () => openModal('<h2>Delete saved game?</h2><p>You will lose your stars, credits and upgrades. You cannot get them back.</p><footer><button class="danger" data-go="yes">Delete</button><button class="main" data-go="no">Keep my game</button></footer>', { yes: () => { const q = save.set; save = { ...fresh(), set: q }; store(); pick = -1; closeModal(); home(); }, no: () => settings() }) });
  const again = () => { applySettings(); store(); settings(inGame); }; modal.querySelectorAll('[data-set]').forEach(i => { i.oninput = () => { s[i.dataset.set] = +i.value; applySettings(); }; i.onchange = () => { store(); if (i.dataset.set === 'sfx') S.play('rifle'); }; });
}

// ---------------------------------------------------------------- fighting
let now = null; // how to start this battle again
function enter(level, opt, over) {
  here = 'battle'; clearTimeout(timer); shown = ''; screen.hidden = true; screen.innerHTML = ''; modal.hidden = true; studio = false; S.stopVoice(); $('#lesson').hidden = true; document.body.classList.add('fighting'); battle.pad = [0, 0]; battle.onSelect = battle.onAct = battle.onTurn = battle.onIdle = null; battle.finished = false; battle.load(level, opt); battle.orbit = false; battle.active = true; battle.onOver = w => { battle.finished = true; over(w); }; S.ambience(level.theme); S.setTension(0);
  S.preload(['a_you', 'a_enemy', 'a_check', 'a_lost', 'a_kill', 'a_orders', ...['sel', 'move', 'shoot', 'abil'].flatMap(k => [...new Set(battle.st.units.filter(u => u.side === 0 && u.type !== 't').map(u => u.type))].map(t => t + '_' + k))]);
}
function leave() { S.stopAmbience(); S.stopVoice(); S.setTension(0); battle.gen++; modal.hidden = true; document.body.classList.remove('fighting'); shown = ''; }
function train() { now = train; enter({ ...parse(TRAINING), tutorial: true }, { level: 0 }, win => { S.stopAmbience(); S.setTension(0); if (win !== 0) { result({ win: false, title: 'Training failed', line: null, text: 'Your King has fallen. Try the training again.', again: train, home: 1 }); return; } const first = !save.trained; save.trained = true; if (first) save.credits += 60; store(); result({ win: true, title: 'Training complete', line: 't_done', rows: first ? [['Training prize', 60]] : [], next: ['Go to the campaign', () => { leave(); campaign(); }], again: train }); }); hud.battle(battle); battle.pad = [0, Math.min(80, innerHeight * 0.1)]; battle.cam.tdist *= 1.1; runTutorial(battle, hud); battle.start(); }
function fight(i) {
  const m = MISSIONS[i]; now = () => fight(i); enter(parse(m), { level: save.level, owned: [save.owned, []], powers: [{ ...save.powers }, {}], recruits: save.recruits.map(r => RECRUITS.find(q => q.id === r).type) }, win => {
    S.stopAmbience(); S.setTension(0); const st = battle.st, lost = battle.lost[0], mine = st.units.filter(u => u.side === 0), king = mine.find(u => u.type === 'k');
    if (win !== 0) { const n = battle.lost[1] * 5; save.credits += n; store(); result({ win: false, title: 'Mission failed', line: 'a_lose', rows: n ? [[`${battle.lost[1]} enemies defeated`, n]] : [], text: 'Your power-ups are back in your bag. Try a new plan, or buy an upgrade first.', again: now, shop: 1 }); return; }
    const old = save.stars[m.id] || 0, tests = [['You completed the mission', true], [`You finished in ${m.par} rounds or fewer`, st.round <= m.par], ['You lost one soldier or none', lost <= 1]], stars = tests.filter(t => t[1]).length, k = old ? 0.5 : 1, rows = [[old ? 'Mission prize (played before)' : 'Mission prize', Math.round(m.pay * k)], [`${mine.length} soldiers alive`, Math.round(mine.length * 12 * k)]];
    if (st.round <= m.par) rows.push(['Fast finish', Math.round(40 * k)]); if (king && king.hp >= king.max) rows.push(['King not hurt', Math.round(30 * k)]); if (save.level) rows.push([`${LEVEL_NAMES[save.level]} bonus`, Math.round(rows.reduce((a, r) => a + r[1], 0) * (BONUS[save.level] - 1))]);
    for (let q = rows.length; q--;) if (!rows[q][1]) rows.splice(q, 1);
    save.credits += rows.reduce((a, r) => a + r[1], 0); save.stars[m.id] = Math.max(old, stars); save.powers = { ...st.powers[0] }; pick = Math.min(9, i + 1); store();
    result({ win: true, title: i === 9 ? 'You won the war' : 'Mission complete', line: 'w' + (i + 1), stars, tests, rows, next: i === 9 ? ['Back to the campaign', () => { leave(); campaign(); }] : ['Next mission', () => { leave(); campaign(i + 1); S.say(MISSIONS[i + 1].id, 2); }], again: now, shop: 1 });
  }); battle.start();
}
function duel(map) {
  const v = save.vs, a = ARMIES[v.army].list, P = v.power ? { med: 1, flash: 1, armor: 1 } : {}, human = v.foe === 'human'; now = () => duel(map); enter(versusLevel(map, [a, a]), { versus: human ? 'human' : 'ai', level: human ? 1 : +v.foe, powers: [{ ...P }, { ...P }] }, win => {
    S.stopAmbience(); S.setTension(0); const t = win === -1 ? 'Nobody wins' : human ? (win ? 'Red Team wins' : 'Blue Team wins') : win ? 'The computer wins' : 'You win'; result({ win: win === 0 || (human && win === 1), title: t, line: win === -1 ? 'a_draw' : win ? 'a_redwin' : 'a_bluewin', text: `The battle took ${battle.st.round} rounds. Blue lost ${battle.lost[0]} soldiers and Red lost ${battle.lost[1]}.`, again: now, next: ['Change the battle', () => { leave(); versus(); }] }); }); battle.start();
}
function result(r) {
  S.play(r.win ? 'win' : 'lose'); hud.hide(); battle.active = false; battle.orbit = true; const sum = (r.rows || []).reduce((a, q) => a + q[1], 0);
  show('result', `<div class="panel ${r.win ? 'won' : 'lost'}"><h1 tabindex="-1">${r.title}</h1>${r.stars ? starsHtml(r.stars) : ''}${r.line ? `<p class="speech" data-line="${r.line}">${words(app.text(r.line))}</p>` : ''}${r.text ? `<p>${r.text}</p>` : ''}
  ${r.tests ? `<ul class="tests">${r.tests.map(([t, ok]) => `<li class="${ok ? 'ok' : ''}">${icon('star')} ${t}</li>`).join('')}</ul>` : ''}${r.rows?.length ? `<table>${r.rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}<tr class="sum"><td>Credits earned</td><td>${coins(sum)}</td></tr></table>` : ''}
  <div class="btns">${r.shop && r.win ? `<button class="main big" data-go="toshop">Armoury<small>You have ${save.credits} credits</small></button><button class="big" data-go="next">${r.next[0]}</button>` : r.next ? `<button class="main big" data-go="next">${r.next[0]}</button>` : ''}${r.next ? '' : '<button class="main big" data-go="again">Try again</button>'}<div class="pair">${r.next ? '<button data-go="again">Play again</button>' : ''}${r.shop && !r.win ? '<button data-go="toshop">Armoury</button>' : ''}<button data-go="quit">Main menu</button></div></div></div>`, { next: () => r.next[1](), again: () => { leave(); r.again(); }, toshop: () => { leave(); tab = 'p'; shop(); }, quit: () => { leave(); home(); } });
  document.body.classList.remove('fighting'); if (r.line) setTimeout(() => { if (here === 'result') S.say(r.line, 2); }, 900);
}
function pause() { openModal('<h2>Paused</h2><div class="btns"><button class="main big" data-go="go">Continue</button><button data-go="restart">Start this battle again</button><button data-go="set">Settings</button><button data-go="quit">Leave the battle</button></div>', { go: closeModal, restart: () => { leave(); now(); }, set: () => settings(true), quit: () => { leave(); home(); } }); }

const REDRAW = {}, GO = { home: () => { S.stopVoice(); home(); }, campaign: () => { S.stopVoice(); campaign(); }, shop: () => { S.stopVoice(); shop(); }, versus: () => { S.stopVoice(); versus(); }, guide: () => { S.stopVoice(); guide(); }, settings: () => settings(), train: () => train(), say: id => S.say(id, 2) };
applySettings(); resize(); home(); setTimeout(() => { pad(); $('#boot').classList.add('done'); setTimeout(() => $('#boot').remove(), 900); requestAnimationFrame(loop); }, 60);
if (DEBUG) window.__cs = { battle, hud, tick, save, store, S, app, go: GO, fight, duel, renderer, get post() { return post; }, run: (sec, step = 0.033) => { for (let t = 0; t < sec; t += step) { battle.update(step); } } };
