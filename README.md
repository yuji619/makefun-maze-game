[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/yuji619/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/yuji619/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern Labyrinth

A maze game about a small person, a brass lantern, and three stone
labyrinths that would rather you stayed lost.

You carry the only light there is. It pools around you and swallows
everything beyond a few paces, so the maze is something you discover
rather than something you survey — though the map at your side fills in
as you go, corridor by corridor. The way out is a teal-lit gate whose
beacon shines through the dark. On the second and third mazes that gate
is barred and padlocked: somewhere off the direct route, in a dead end
the map has not shown you yet, a gold key is waiting.

And the lamp is always drinking its oil. The light shrinks as the oil
drains, sprinting burns it twice as fast, and at zero the dark wins the
maze. Oil flasks refill the lamp, star-shards give it a sip and score
points, and every wrong turn is paid for in light.

## The three mazes

1. **The Outer Court** (15×11) — the exit stands open. Learn the lantern.
2. **The Sunken Galleries** (21×15) — the exit is locked; find the gold key.
3. **The Heart of the Labyrinth** (27×19) — bigger, darker, one more key.

Mazes are generated fresh every run (recursive-backtracker carving with a
few extra loops knocked through), so no two runs share a layout. Clearing
a maze pays a bonus for time under par and oil left in the lamp; clearing
all three earns a final grade from C to S based on score, time, steps and
stars gathered.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk (smooth movement, slides along walls) |
| Shift | Sprint — faster, but burns lamp oil |
| Mouse click | Walk to a spot — in the maze, or on an explored cell of the minimap |
| P / Esc | Pause |
| R | Restart the current maze |
| M | Mute / unmute |
| Enter | Start, continue, retry |

The HUD tracks level, time, steps, score, stars, key and lamp oil; the
minimap shows explored corridors, your position, the key once seen, and
the exit once seen or once the key is in hand (with a teal arrow pointing
the way).

## Running it

The game is static files under `game/` with no build step and no network
requests — every sprite is drawn in code and every sound is synthesised
with WebAudio. Serve it locally with Node 22:

```sh
node serve.ts        # then open http://localhost:8080
```

Any static HTTP server pointed at `game/` works just as well.

Deterministic screenshot states are built in, e.g.
`http://localhost:8080/?shot=play&seed=1` (also `start`, `key`, `end`):
the same seed always generates the same maze and the same frame.

## Layout

- `game/index.html` — the page; loads `game/src/main.js`
- `game/src/maze.js` — generation, pathfinding, item placement
- `game/src/player.js` — movement and wall-sliding collision
- `game/src/render.js` — stonework, lantern light, darkness, exit beacon
- `game/src/minimap.js` — fog-of-war map that fills as you explore
- `game/src/hud.js` — HUD, objective panel, title/pause/settlement screens
- `game/src/input.js` — keyboard and mouse
- `game/src/sound.js` — WebAudio-synthesised effects (no audio files)
- `game/src/levels.js` — level definitions and scoring
- `game/src/shots.js` — deterministic screenshot states
- `game/src/rng.js` — seeded randomness
- `main.ts` — builds the make.fun entry (`game/` + `screenshots/` + dossier)
- `serve.ts` — tiny local static server
- `shots.json` — the screenshot list

## License

MIT — see [LICENSE](LICENSE).
