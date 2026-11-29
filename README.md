# for-make-fun

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/wqblc61938-ops/for-make-fun/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/wqblc61938-ops/for-make-fun/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember vs Frost** — a complete, original two-player fighting game for the desktop browser, played by two people on one keyboard on a rooftop at dusk. Ember is a lean orange striker with a flowing headband; Frost is a broad blue bruiser crowned with ice spikes. No network, no dependencies: plain static files under `game/`.

## How to play

- **P1 EMBER:** A/D move · W jump · S block · F light punch · G heavy kick
- **P2 FROST:** ←/→ move · ↑ jump · ↓ block · K light punch · L heavy kick
- **M** hands P2 to a sparring AI (solo practice) · **R** rematch after a match

Best of 3 rounds, 99 seconds a round. Light punches are fast and short; heavy kicks reach further and hit harder but recover slowly, so whiffing one is an invitation. Blocking leaks only chip damage and shows a bright guard arc. Hits freeze the action for a few frames (hitstop), heavy hits shake the screen, and sparks fly where a strike lands.

## Run it

Serve the `game/` folder with any static server (or run `node serve.ts` at the repo root and open http://localhost:8080). Everything is local.

## Implementation notes

- `game/src/moves.js` — the move list: reach, damage, startup/active/recovery frames, knockback and hitstop per attack.
- `game/src/fighter.js` — one fighter: physics, the idle/walk/jump/attack/block/hitstun/KO state machine, hitboxes, and canvas drawing (each fighter's pose follows its state).
- `game/src/input.js` — shared-keyboard input for both players with pressed-edge detection.
- `game/src/ai.js` — the sparring-partner brain: approach, block on reaction, mix light and heavy, retreat after a hit.
- `game/src/main.js` — match flow (rounds, timer, K.O., winner), hit resolution, sparks, screen shake and the HUD.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wrf2sb05&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
