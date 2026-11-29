// Rubik's Cube solver for make.fun's "Build the best Rubik's Cube
// solver" bounty: one program answers every instance of a set.
//
// Each instance is a scrambled 3x3x3 cube whose 54-letter facelet string
// sits in <input>/<id>/cube.txt; the answer is a move string in the
// half-turn metric written to <output>/<id>/solution.txt, as short as
// the search can make it. The solver is an original implementation of
// Kociemba's two-phase algorithm run as an improving search (see
// src/solver.mjs): phase 1 walks the cube into the subgroup
// <U, D, R2, F2, L2, B2>, phase 2 finishes it, and the pair is repeated
// on all three up/down axis choices and on the inverse cube under a
// fixed node budget. The budget counts search nodes, never the clock,
// and every table is generated from the cubie model at start-up, so
// two executions of this program write byte-identical answers.
//
// Local run on the kit's practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=<kit>/practice/input \
//     MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFacelets, toFacelets, MOVE_NAMES } from './src/cube.mjs';
import { initTables } from './src/tables.mjs';
import { solveCube } from './src/solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();
for (const id of readdirSync(I).sort()) {
  const cube = fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube, fromFacelets, toFacelets) ?? [];
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), moves.map((m) => MOVE_NAMES[m]).join(' ') + '\n');
}
