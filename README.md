# for-make-fun

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/wqblc61938-ops/for-make-fun/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/wqblc61938-ops/for-make-fun/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

A complete, original, offline physics sandbox game for the desktop browser. Pour sand and water, float oil, light fires, build wooden structures, and throw rigid boxes and balls around — no network, no dependencies, just `index.html` + `style.css` + `game.js`. It combines a 240×150 cellular-automata particle simulation (9 materials: sand, water, oil, fire, wood, stone, wall, smoke, eraser) with rigid-body boxes and balls that bounce, collide and interact with the particle surface. Includes brush and gravity controls (gravity can be reversed), four preset scenes (Aquarium, Volcano, Playground, Rain & Fire), pause/step/clear, and keyboard shortcuts.

## Run it

```sh
open index.html
```

Open `index.html` in any modern desktop browser. That's it — everything is local. Optionally serve the folder, e.g. `npx serve .`, but a server is not required.

## How to play

- **Materials (paint with the mouse):** Sand, Water, Oil, Fire, Wood, Stone, Wall, Smoke, Eraser. Each behaves differently:
  - Sand falls, piles, and sinks through water and oil.
  - Water falls and flows sideways; oil floats on water and burns fast.
  - Fire rises, dies into smoke, and ignites wood (slowly) and oil (quickly).
  - Wood and Wall are solid building materials; Stone falls straight down.
- **Rigid bodies:** Spawn Box / Spawn Ball drop physical objects with gravity, bounce, friction and body–body collisions. Use **Grab / Throw** to drag and fling them.
- **Brush size** and **Gravity** sliders (gravity can even be reversed).
- **Preset scenes:** Aquarium, Volcano, Playground (ramps + balls, loaded by default), and Rain & Fire.
- **Controls:** Pause, Step frame, Clear everything.
- **Keys:** Space = pause · C = clear · 1–9 = materials · B = box · G = grab

## Implementation notes

- Cellular-automata particle grid (240×150) simulated bottom-up with randomised scan direction to avoid directional bias; fire/smoke carry a per-cell lifetime.
- Rigid bodies use a small custom integrator: gravity, restitution, friction, wall/floor collision, particle-surface interaction, and pairwise circle-approximation body collisions.
- Rendering draws the grid through an offscreen canvas scaled up with smoothing disabled, so it stays fast with tens of thousands of particles.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wrf2sb05&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
