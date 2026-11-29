// Move tables and pruning tables for the two-phase search.
//
// Every table is generated from the cubie model at start-up: a coordinate's
// move table comes from decoding the coordinate to a representative cubie
// cube, turning it, and encoding the result; a pruning table is a breadth
// first search over a pair of coordinates from the solved pair, so each
// entry is the exact distance of that pair in its move graph (an admissible
// heuristic for the search). Nothing is loaded from disk and nothing
// depends on the clock, so two runs build byte-identical tables.

import {
  solvedCubie, applyMove,
  getTwist, setTwist, getFlip, setFlip, getSlice, slicePositionsFromCoord,
  getCornerPerm, setCornerPerm, getEdgePerm, setEdgePerm,
  getSlicePerm, setSlicePerm, GOAL_SLICE,
  N_TWIST, N_FLIP, N_SLICE, N_PERM4, N_PERM8,
} from './cube.mjs';

// The ten moves that keep the cube inside the phase-2 subgroup
// <U, D, R2, F2, L2, B2>: every U and D turn, half turns of the rest.
export const P2_MOVES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];

export const twistMove = new Uint16Array(N_TWIST * 18);
export const flipMove = new Uint16Array(N_FLIP * 18);
export const sliceMove = new Uint16Array(N_SLICE * 18);
export const cornerPermMove = new Uint16Array(N_PERM8 * 10);
export const edgePermMove = new Uint16Array(N_PERM8 * 10);
export const slicePermMove = new Uint8Array(N_PERM4 * 10);

export const pruneTwistSlice = new Uint8Array(N_SLICE * N_TWIST);
export const pruneFlipSlice = new Uint8Array(N_SLICE * N_FLIP);
export const pruneCornerSlice = new Uint8Array(N_PERM4 * N_PERM8);
export const pruneEdgeSlice = new Uint8Array(N_PERM4 * N_PERM8);

let built = false;

function buildMoveTables() {
  const c = solvedCubie();
  for (let t = 0; t < N_TWIST; t++) {
    const base = solvedCubie(); setTwist(base, t);
    for (let m = 0; m < 18; m++) twistMove[t * 18 + m] = getTwist(applyMove(base, m));
  }
  for (let x = 0; x < N_FLIP; x++) {
    const base = solvedCubie(); setFlip(base, x);
    for (let m = 0; m < 18; m++) flipMove[x * 18 + m] = getFlip(applyMove(base, m));
  }
  for (let s = 0; s < N_SLICE; s++) {
    const base = solvedCubie();
    // Representative arrangement: slice edges 8..11 in order on the slice
    // positions of this combination, the other edges in order elsewhere.
    const pos = slicePositionsFromCoord(s);
    const ep = new Array(12).fill(-1);
    pos.forEach((p, j) => { ep[p] = 8 + j; });
    let next = 0;
    for (let i = 0; i < 12; i++) if (ep[i] < 0) ep[i] = next++;
    base.ep = ep;
    for (let m = 0; m < 18; m++) sliceMove[s * 18 + m] = getSlice(applyMove(base, m));
  }
  for (let p = 0; p < N_PERM8; p++) {
    const bc = solvedCubie(); setCornerPerm(bc, p);
    const be = solvedCubie(); setEdgePerm(be, p);
    for (let s = 0; s < 10; s++) {
      cornerPermMove[p * 10 + s] = getCornerPerm(applyMove(bc, P2_MOVES[s]));
      edgePermMove[p * 10 + s] = getEdgePerm(applyMove(be, P2_MOVES[s]));
    }
  }
  for (let p = 0; p < N_PERM4; p++) {
    const base = solvedCubie(); setSlicePerm(base, p);
    for (let s = 0; s < 10; s++) slicePermMove[p * 10 + s] = getSlicePerm(applyMove(base, P2_MOVES[s]));
  }
  void c;
}

/** Breadth-first distances over a coordinate pair. coordA has sizeA values
 *  and moves through moveA (strideA entries per value, move index picked by
 *  slotOfMove), likewise coordB; moves lists the move numbers to walk. */
function buildPruning(table, sizeA, sizeB, moveA, strideA, moveB, strideB, moves, goalA, goalB) {
  table.fill(0xff);
  const start = goalA * sizeB + goalB;
  table[start] = 0;
  const queue = new Int32Array(sizeA * sizeB);
  let head = 0, tail = 0;
  queue[tail++] = start;
  let depth = 0;
  while (head < tail) {
    const levelEnd = tail;
    depth++;
    while (head < levelEnd) {
      const cur = queue[head++];
      const a = (cur / sizeB) | 0, b = cur % sizeB;
      for (let s = 0; s < moves.length; s++) {
        const na = moveA[a * strideA + s], nb = moveB[b * strideB + s];
        const ni = na * sizeB + nb;
        if (table[ni] === 0xff) { table[ni] = depth; queue[tail++] = ni; }
      }
    }
  }
}

const ALL_MOVES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17];
const P2_SLOTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export function initTables() {
  if (built) return;
  built = true;
  buildMoveTables();
  // Phase 1: (slice, twist) and (slice, flip) over all 18 moves. The move
  // tables are indexed by move number, so slot s is move s itself.
  buildPruning(pruneTwistSlice, N_SLICE, N_TWIST, sliceMove, 18, twistMove, 18, ALL_MOVES, GOAL_SLICE, 0);
  buildPruning(pruneFlipSlice, N_SLICE, N_FLIP, sliceMove, 18, flipMove, 18, ALL_MOVES, GOAL_SLICE, 0);
  // Phase 2: (slicePerm, cornerPerm) and (slicePerm, edgePerm) over the ten
  // subgroup moves; those tables are indexed by slot into P2_MOVES.
  buildPruning(pruneCornerSlice, N_PERM4, N_PERM8, slicePermMove, 10, cornerPermMove, 10, P2_SLOTS, 0, 0);
  buildPruning(pruneEdgeSlice, N_PERM4, N_PERM8, slicePermMove, 10, edgePermMove, 10, P2_SLOTS, 0, 0);
}
