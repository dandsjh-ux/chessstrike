# Chess Strike

A turn-based 3D tactics game in the browser. The six chess pieces are soldiers, the board is a real battlefield, and pieces shoot instead of capturing.

![The title screen](docs/title.jpg)

![A battle in the snow](docs/battle.jpg)

## Play

The game is a static site with no build step, but it uses JavaScript modules, so open it through a web server:

```
python -m http.server 8000
```

Then go to http://localhost:8000.

## How it works

| Piece | Role | Moves | Shoots | Ability |
| --- | --- | --- | --- | --- |
| Pawn | Rifleman | 1 square in a straight line (2 on the first move) | Diagonally, up to 2 | Shield Up |
| Knight | Recon | L shape, over anything | L shape, over walls and cover | Grapple |
| Bishop | Sniper | Diagonally, up to 5 | Diagonally, any distance | Piercing Round |
| Rook | Breacher | Straight, up to 5 | Straight, up to 3, stronger when close | Breach Charge |
| Queen | Special Ops | Any direction, up to 5 | Any direction, up to 4 | Airstrike |
| King | Commander | 1 square | Any direction, up to 2 | Rally |

- Each side has 3 orders in a turn. A soldier can move once and shoot once.
- Sandbags lower damage, hills raise it, bushes hide soldiers, barrels explode, and explosions break brick walls.
- There is no luck. The game shows the damage before you shoot.
- If your King falls, you lose. A Pawn that reaches the far row becomes a Queen.

## What is in the game

- A guided training mission with recorded narration at B1 English level. The word being spoken is marked in the text.
- A campaign of 10 missions with five kinds of goal, three enemy levels, stars and credits.
- An armoury with 18 upgrades, 3 extra soldiers and 6 power-ups.
- 1v1 battles on one device or against the computer: 6 maps, random maps and 3 army sizes.
- A guide with every soldier, the terrain, the controls and key words.
- Tilt-shift blur, with strength and picture quality in Settings.

Progress is saved in the browser.

## For developers

- `js/engine.js` holds the rules as plain data, with no graphics. `js/ai.js` is the computer player and runs in a worker.
- `js/data.js` has every number and text for pieces, abilities and upgrades. `js/maps.js` has the missions and maps.
- `npm test` checks the rules, the maps and the AI.
- `node tests/sim.mjs 6 1 1 12` makes the AI play mission 6 against itself 12 times, to check the balance.
- `node tools/gen-audio.mjs [ids]` records missing voice lines with Fish Audio S3 Pro (free) on OpenRouter. It reads the key from the `OPENROUTER_API_KEY` environment variable.
- Add `?debug` to the address to get `window.__cs` in the console.

Uses [three.js](https://threejs.org) (MIT) and the [Barlow](https://github.com/jpt/barlow) fonts (OFL).
