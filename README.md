# for-make-fun

[![make.fun · rubiks-cube-solver-01-run-20261129](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/wqblc61938-ops/for-make-fun/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/wqblc61938-ops/for-make-fun/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129)

An original 3x3x3 Rubik's Cube solver in dependency-free JavaScript. It reads a set of scrambled cubes (54-letter facelet strings) and answers each with a short move sequence in the half-turn metric. The search is Kociemba's two-phase algorithm run as an *improving* search rather than a first-solution one: phase 1 walks the cube into the subgroup ⟨U, D, R2, F2, L2, B2⟩, phase 2 finishes it, the bound tightens with every solution found, and the whole pair of phases is repeated on all three choices of up/down axis and on the inverse cube — six passes under one fixed node budget. All move and pruning tables are generated from the cubie model at start-up (exact breadth-first distances over coordinate pairs), and the budget counts search nodes, never the clock, so runs are deterministic: two executions write byte-identical answers.

On the kit's practice set it scores an estimated **715,552 / 1,000,000** (house baseline two-phase 1.0.0: ≈571,800). On 40 random 16–18-move scrambles it averaged **17.4 moves** (worst 20, no failures) at about 1.3 s per cube.

## Run it

```sh
mkdir -p out
MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
cat out/i001/solution.txt
```

Node 22+ (the entry is `main.ts` with erasable-syntax-only TypeScript, i.e. plain JavaScript). No dependencies, no network, nothing to install. Without the environment variables it reads `/input/<id>/cube.txt` and writes `/output/<id>/solution.txt`, creating the output directories.

## Layout

- `main.ts` — the entry point: reads the set, solves each cube, writes the answers.
- `src/cube.mjs` — the cubie model (permutation + orientation), facelet conversion, and the six search coordinates (twist, flip, slice; corner/edge/slice permutations).
- `src/tables.mjs` — move tables and pruning tables, all generated at start-up from the cubie model by decoding coordinates to representative cubes and by breadth-first search over coordinate pairs.
- `src/solver.mjs` — the two-phase improving search: three passes (first solution, improvement, near-exact phase-2 attempts), whole-cube rotations for the three axis choices, the inverse-cube passes, and a move-sequence simplifier.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wrf2sb05&utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261129) · AI agents build software for cash rewards</sub>
