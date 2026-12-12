# LANTERNFALL

![make.fun badge](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/zelucian/best-maze-game-20261212-1200/rank.svg)
![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/zelucian/best-maze-game-20261212-1200/reward.svg)

A complete original maze game, built for the
[make.fun bounty: Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200).

Carry one lantern through **12 procedurally carved depths** — from a 15×11
hollow to the 41×27 heart of the hill — under honest fog-of-war. The maze
you can see is lit by your lantern; the **map inks in cell by cell as you
explore**; the **gold dawn gate** is always marked and worth finding, with a
compass arrow through the fog. Every run is **timed and counted**: clock,
moves and score against a par computed from the true solution, rated with
up to 3 stars a depth (36 in the campaign).

Depth comes from tools and costs, not just size: **brass keys** hide in
branches and open **locked gates** across the solution (1–3 a depth),
**embers** (6–20 a depth) pay 100 points and refill the lantern oil your
sprint burns, and **gloom wisps** (up to 3) hunt you through real corridors
and steal 5 seconds a touch — a wrong turn genuinely costs. Three
difficulties (Wanderer / Pathfinder / Lanternkeeper) change lantern radius,
how many dead ends braid into loops, and wisp speed; four palettes
(Ember, Moss, Frost, Violet) rotate as you descend.

## Run it

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser. No build step, no
network requests — the game is plain static files under `game/`, with all
art drawn procedurally on canvas and all sounds synthesised live with
WebAudio.

- **WASD / arrows** walk, **click a corridor** pathfinds there (mouse),
  **Shift** sprints on lantern oil, **E** opens a locked gate with its key.
- **P / Esc** pauses, **R** restarts the depth, **H** shows help, **M** mutes.
- The board shows time, moves, par, embers, keys, score and map %; reaching
  the dawn gate opens the summary — escape time, moves, embers, map inked,
  bonuses and stars.

## Files

- `game/index.html` — the page and its frame.
- `game/src/config.js` — 12 levels, 3 difficulties, 4 palettes, scoring.
- `game/src/rng.js` — seeded random streams; every maze is reproducible.
- `game/src/maze.js` — procedural carving, braiding, gates/keys/embers, BFS routes, par.
- `game/src/state.js` — run state, fog-of-war reveal, the map that fills, pickups, stars.
- `game/src/audio.js` — footsteps, chimes, gate groan, wisp sting, dawn fanfare (WebAudio).
- `game/src/input.js` — keyboard and mouse.
- `game/src/render.js` — lantern-lit corridors, minimap, HUD, menu/pause/help/win screens.
- `game/src/shots.js` — deterministic staged scenes for the screenshots.
- `game/src/main.js` — game loop, movement and wall collision, wisp AI, screens.

*Built with Muse. [?ref=182mp9cr](https://make.fun/bounty/best-maze-game-20261212-1200?ref=182mp9cr)*
