// Every spoken line, written at B1 level. Words in [brackets] are acting notes for the voice: they are never spoken or shown.
export const VOICES = {
  major: '79d0bd3e4e5444b18f7b6d89b5927bf1',  // Jordan
  hq: 'e3cd384158934cc9a01029cd7d278634',     // Laura
  p: 'f983ef416c87413f986e1a5a000c385e',      // Miles
  n: '9a9cf47702da476aa4629e2506d4a857',      // Hannah
  b: '536d3a5e000945adb7038665781a4aca',      // Ethan
  r: 'bf322df2096a46f18c579d0baa36f41d',      // Adrian
  q: 'e3cd384158934cc9a01029cd7d278634',      // Laura
  k: '79d0bd3e4e5444b18f7b6d89b5927bf1',      // Jordan
};
const M = t => ({ v: 'major', t: '[confident, clear, steady pace] ' + t }), H = t => ({ v: 'hq', t: '[calm, professional, on the radio] ' + t, radio: 1 });
const U = (v, how, t) => ({ v, t: `[${how}] ${t}`, radio: 1 });

export const LINES = {
  // Training
  t_hello: M('Welcome to Chess Strike, Commander. I am Major Stone. This is not a normal chess board. It is a real battlefield, with hills, walls and water. Let me show you how to fight.'),
  t_look: M('First, look around. Drag the battlefield to turn the camera. Use the mouse wheel, or two fingers, to zoom in and out.'),
  t_select: M('These are your soldiers. Each one moves like a chess piece. Select the Pawn under the yellow arrow.'),
  t_move: M('The blue squares show where this Pawn can go. A Pawn moves one square in a straight line. On its first move, it can go two squares. Move to the square with the yellow arrow.'),
  t_shoot: M('Good. Now an enemy is in range. Pawns shoot diagonally, up to two squares. A red square means that you can hit the target. Select the enemy to shoot.'),
  t_orders: M('Nice shot! In every turn, you have three orders. Moving costs one order, and shooting costs one order. Each soldier can move once and shoot once in a turn.'),
  t_knight: M('Look at the enemy behind the sandbags. Sandbags are cover, so most shots do less damage there. But a Knight attacks in an L shape, over walls and cover. Use your Knight to shoot that enemy.'),
  t_end: M('You have no more orders. Press End Turn, and the enemy will take their turn.'),
  t_hill: M('High ground is powerful. A soldier on a hill does one extra damage to the enemies below. Your Bishop is a sniper, and it moves diagonally. Move it to the top of the hill.'),
  t_barrel: M('Do you see the red barrel? If you hit it, it will explode and hurt everyone near it. Shoot the barrel with your Bishop.'),
  t_rook: M('Every piece has a special ability. After you use it, you have to wait a few turns before you can use it again. Your Rook has a breach charge. Select the Rook, press the ability button, and then blow up the brick wall.'),
  t_king: M('Always protect your King. If he falls, you lose the battle. When an enemy can hit your King, you will hear the word: check.'),
  t_finish: M('The wall is open. Now it is your turn to think. Use everything you have learned, and defeat the enemy King.'),
  t_done: M('Excellent work, Commander. Your training is complete. The real missions start now.'),

  // Mission briefings
  m1: M('Welcome to the desert, Commander. A small enemy patrol is blocking our road. Defeat all of them. Stay behind the sandbags when you can, and do not send one soldier forward alone.'),
  m2: M('The enemy has taken the hills. Their King is giving orders from behind the ridge. We are sending you a Bishop. Put it on high ground, and it will control the whole valley. Then defeat the enemy King.'),
  m3: M('The enemy is using two radio towers to call for help. Destroy both of them. You have a Knight now. It can jump over walls, so attack from the side. And be careful near the fuel barrels. They explode!'),
  m4: M('We are in the jungle now. The bushes hide soldiers. You cannot shoot someone in the bushes if you are more than two squares away. Move carefully, and find every enemy.'),
  m5: M('Our King is on the wrong side of the river. Take him across a bridge, to the green zone, where a helicopter is waiting. You do not have to fight everyone. Just keep the King safe.'),
  m6: M('The fight has reached the city. The enemy King is hiding behind brick walls. This is a job for the Rook. A breach charge can destroy a wall, so you can make your own door.'),
  m7: M('Both sides want to control the city square. Keep a soldier in the green zone, and push the enemy out of it. You need to hold it for four rounds. More enemies will arrive, so prepare a strong defence.'),
  m8: M('It is cold in the mountains, and the enemy is strong. But now you have a Queen. She moves in every direction, and she can call an airstrike. Use her carefully, because the enemy has a Queen too.'),
  m9: M('The enemy has built three radio towers in the ice. We must destroy them all. Be quick. If the battle takes too long, more and more enemies will arrive.'),
  m10: M('This is the last battle, Commander. The enemy King is inside his fortress, with his best soldiers around him. Everything you have learned has led to this moment. Finish the game.'),
  w1: M('The road is clear. That was a good start, Commander.'),
  w2: M('The ridge is ours. Your sniper did a great job.'),
  w3: M('Both towers are down. Now the enemy cannot call for help.'),
  w4: M('The jungle is quiet again. Nobody can hide from you.'),
  w5: M('The King is safe, and the helicopter is in the air. Well done.'),
  w6: M('Block Nine is free. They thought that those walls would protect them.'),
  w7: M('You held the square. The people of this city will remember that.'),
  w8: M('Their Queen could not stop you. The mountain pass is open.'),
  w9: M('The towers are silent. There is only one battle left.'),
  w10: M('[proud] Checkmate! The war is over, and you have won it. It was an honour to serve with you, Commander.'),

  // Guide
  g_orders: M('In every turn, you have three orders. You can use them on one soldier or on different soldiers. Moving, shooting and using an ability all cost one order. When you have finished, press End Turn.'),
  g_cover: M('Solid blocks and brick walls stop every shot. Sandbags and other low cover do not stop a shot, but they make it weaker. If you stand directly behind them, you take one less damage. Knights shoot over cover, so it does not help against them.'),
  g_hills: M('From high ground, you do one extra damage to enemies below you. Hills also block shots from low ground. Bushes are good for hiding. An enemy can only hit you there from one or two squares away.'),
  g_boom: M('If you shoot a fuel barrel, it explodes and hurts everyone next to it, including your own soldiers. Explosions can also destroy brick walls, sandbags and crates. One barrel can start a chain of explosions.'),
  g_check: M('If your King falls, you lose. When someone can hit a King, we call it check, as in normal chess. Pawns are weak, but they can become great. If a Pawn reaches the last row on the enemy side, it becomes a Queen.'),
  g_power: M('Power-ups are special items that you can use only once. They do not cost an order, but you can use only one in each turn. You can also find supply boxes on the battlefield. Move a soldier onto a box to collect it.'),
  u_p: M('The Pawn is a rifleman. It is not very strong, but it is useful in a group. It moves in a straight line and shoots diagonally. It can lift its shield to block one hit.'),
  u_n: M('The Knight is a recon soldier. It jumps in an L shape and attacks in an L shape. Walls and cover cannot stop it. With its grapple, it can reach surprising places.'),
  u_b: M('The Bishop is a sniper. It moves and shoots diagonally, and it can hit enemies from any distance. It does not have much health, so keep it far from the fight.'),
  u_r: M('The Rook is a heavy breacher. It has a lot of health and a powerful shotgun. The closer it is, the more damage it does. Its breach charge can destroy brick walls.'),
  u_q: M('The Queen is your best soldier. She moves and shoots in every direction. She can also call an airstrike on a large area, so check that your own soldiers are not too close.'),
  u_k: M('The King is your commander. He moves only one square, but he makes the soldiers around him stronger. Never leave him alone. If he falls, the battle is over.'),
  shop: M('Welcome to the armoury. You can spend your credits here. Upgrades make your soldiers stronger for the whole campaign. Power-ups can be used only once.'),

  // Battle radio
  a_you: H('Your turn, Commander.'), a_enemy: H('Enemy turn.'),
  a_blue: H('Blue Team, it is your turn.'), a_red: H('Red Team, it is your turn.'),
  a_check: H('[urgent] Check! Your King is in danger.'), a_checkem: H('Check! You can hit the enemy King.'),
  a_lost: H('[worried] We have lost a soldier.'), a_kill: H('Enemy down.'),
  a_promo: H('[excited] Promotion! The Pawn is now a Queen.'), a_more: H('[urgent] Warning! More enemies are arriving.'),
  a_orders: H('No orders left. End your turn.'), a_zone: H('The zone is ours. Hold your position.'),
  a_win: H('[happy] Mission complete. Well done, Commander.'), a_lose: H('[sad] Your King has fallen. Mission failed.'),
  a_bluewin: H('[excited] Checkmate! Blue Team wins the battle.'), a_redwin: H('[excited] Checkmate! Red Team wins the battle.'),
  a_draw: H('Time is up. Nobody wins this battle.'),

  p_sel: U('p', 'alert young soldier', 'Rifleman, ready.'), p_move: U('p', 'alert young soldier', 'Moving up!'), p_shoot: U('p', 'shouting', 'Open fire!'), p_abil: U('p', 'shouting', 'Shield up!'),
  n_sel: U('n', 'quiet, confident', 'Recon here.'), n_move: U('n', 'quiet, confident', 'On my way.'), n_shoot: U('n', 'cool, confident', 'They did not see me coming.'), n_abil: U('n', 'energetic', 'Grapple away!'),
  b_sel: U('b', 'low, calm, focused', 'Sniper, in position.'), b_move: U('b', 'low, calm, focused', 'Finding a better angle.'), b_shoot: U('b', 'low, calm, focused', 'One shot. One hit.'), b_abil: U('b', 'low, calm, focused', 'Walls cannot save them.'),
  r_sel: U('r', 'deep, tough', 'Breacher, ready.'), r_move: U('r', 'deep, tough', 'Coming through.'), r_shoot: U('r', 'deep, shouting', 'Take this!'), r_abil: U('r', 'deep, shouting', 'Charge set. Stand back!'),
  q_sel: U('q', 'confident, strong', 'Queen here. Give the word.'), q_move: U('q', 'confident, strong', 'Changing position.'), q_shoot: U('q', 'confident, strong', 'Target in sight. Firing!'), q_abil: U('q', 'urgent, strong', 'Airstrike on the way!'),
  k_sel: U('k', 'commanding', 'I am listening.'), k_move: U('k', 'commanding', 'Stay close to me.'), k_shoot: U('k', 'commanding, shouting', 'Fight for your King!'), k_abil: U('k', 'inspiring, shouting', 'Stand together! We can win this!'),
};
export const plain = t => t.replace(/\[[^\]]*\]\s*/g, '').trim();
