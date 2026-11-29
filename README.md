# Ashfall Duel — a two-player fighting game

Two fighters share one screen in a volcanic ash arena. **Ember**, the Fox of
Cinders, is fast with a long reach; **Boulder**, the Ox of the Mountain, is
slow with heavy hits. Best of three rounds, 60-second timer, first to two
rounds takes the match.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts`, then
http://localhost:8080). No build step, no network, no assets to download.

| | Player 1 (Ember) | Player 2 (Boulder) |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab | F | , |
| Heavy | G — Tail Sweep | . — Hammer Slam |
| Special (50 meter) | H — Flame Lash | / — Quake Slam |

Meter builds as you fight; a full meter unlocks your special. Blocking turns
a blow into chip damage. Hits freeze the action for a beat (hit-stop), heavy
hits shake the screen, and the round ends in a K.O. or on time — most health
left wins.

## Files

- `game/index.html` — the page
- `game/src/config.js` — stage, fighters and the move table
- `game/src/input.js` — two-player keyboard input
- `game/src/fighter.js` — fighter state machine and hits
- `game/src/render.js` — the arena, the fighters, the HUD
- `game/src/shots.js` — staged screenshot poses (`?shot=title|fight|special|ko`)
- `game/src/main.js` — the loop, rounds and rules
- `main.ts` — the make.fun hand-in program
