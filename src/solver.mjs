// The search: Kociemba's two-phase algorithm driven as an improving
// search, run on all three choices of the up/down axis.
//
// Phase 1 walks the cube into the subgroup H = <U, D, R2, F2, L2, B2>
// (twist 0, flip 0, slice edges home) by iterative deepening on the exact
// (slice, twist) / (slice, flip) distances. Every phase-1 path that lands
// in H hands its cube to phase 2, an IDA* over the ten subgroup moves on
// (slicePerm, cornerPerm) / (slicePerm, edgePerm) distances, which returns
// the shortest completion it can find under the current best total. The
// best complete solution is kept and the bound tightens, so the search
// returns the shortest solution its node budget reached, not the first.
//
// Determinism: the budget is a node count, never a clock. Move order,
// axis order and budgets are fixed, so two runs write identical bytes.

import {
  applyMoves, isSolved, inverse, invMove,
  getTwist, getFlip, getSlice, getCornerPerm, getEdgePerm, getSlicePerm,
  GOAL_SLICE, N_TWIST, N_FLIP, N_PERM8,
} from './cube.mjs';
import {
  initTables, P2_MOVES,
  twistMove, flipMove, sliceMove, cornerPermMove, edgePermMove, slicePermMove,
  pruneTwistSlice, pruneFlipSlice, pruneCornerSlice, pruneEdgeSlice,
} from './tables.mjs';

const AXIS = [0, 1, 2, 0, 1, 2]; // axis of each face U R F D L B: UD=0, RL=1, FB=2 (face % 3)

/** Merges adjacent turns of one face (and turns of one face split by its
 *  opposite face, which commutes) until the sequence is locally minimal. */
export function simplify(moves) {
  const arr = moves.slice();
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i + 2 < arr.length && !changed; i++) {
      const f0 = (arr[i] / 3) | 0, f1 = (arr[i + 1] / 3) | 0, f2 = (arr[i + 2] / 3) | 0;
      if (f0 === f2 && Math.abs(f0 - f1) === 3) {
        const q = ((arr[i] % 3 + 1) + (arr[i + 2] % 3 + 1)) % 4;
        const mid = arr[i + 1];
        arr.splice(i, 3, ...(q === 0 ? [mid] : [f0 * 3 + q - 1, mid]));
        changed = true;
      }
    }
    if (changed) continue;
    for (let i = 0; i + 1 < arr.length && !changed; i++) {
      if (((arr[i] / 3) | 0) === ((arr[i + 1] / 3) | 0)) {
        const q = ((arr[i] % 3 + 1) + (arr[i + 1] % 3 + 1)) % 4;
        const face = (arr[i] / 3) | 0;
        arr.splice(i, 2, ...(q === 0 ? [] : [face * 3 + q - 1]));
        changed = true;
      }
    }
  }
  return arr;
}

class Search {
  constructor(cube, budget) {
    this.cube = cube;
    this.budget = budget; // {used, limit} shared across both passes
    this.best = null;
    this.bestLen = 23; // pass A accepts totals of at most 22
    this.path1 = [];
    this.path2 = [];
    this.attempt = { used: 0, limit: 200_000 }; // per phase-2 attempt cap
    this.tightOnly = false;
  }

  get blown() { return this.budget.used > this.budget.limit; }

  /** Phase 2: shortest completion of the phase-1 prefix, at most maxDepth.
   *  One attempt is node-capped: exhausting the cap abandons this prefix,
   *  not the search, so a single hard completion cannot eat the budget. */
  phase2(cPerm, ePerm, sPerm, maxDepth) {
    const h = Math.max(pruneCornerSlice[sPerm * N_PERM8 + cPerm], pruneEdgeSlice[sPerm * N_PERM8 + ePerm]);
    this.attempt.used = 0;
    for (let d = h; d <= maxDepth; d++) {
      this.path2.length = 0;
      if (this.dfs2(cPerm, ePerm, sPerm, d, -1)) return this.path2.slice();
      if (this.blown || this.attempt.used > this.attempt.limit) return null;
    }
    return null;
  }

  dfs2(cPerm, ePerm, sPerm, depth, lastFace) {
    if (this.blown || this.attempt.used > this.attempt.limit) return false;
    this.budget.used++;
    this.attempt.used++;
    if (cPerm === 0 && ePerm === 0 && sPerm === 0) return true;
    if (depth === 0) return false;
    const h = Math.max(pruneCornerSlice[sPerm * N_PERM8 + cPerm], pruneEdgeSlice[sPerm * N_PERM8 + ePerm]);
    if (h > depth) return false;
    for (let s = 0; s < 10; s++) {
      const m = P2_MOVES[s];
      const face = (m / 3) | 0;
      if (face === lastFace) continue;
      if (lastFace >= 0 && AXIS[face] === AXIS[lastFace] && face < lastFace) continue;
      this.path2.push(m);
      if (this.dfs2(cornerPermMove[cPerm * 10 + s], edgePermMove[ePerm * 10 + s], slicePermMove[sPerm * 10 + s], depth - 1, face)) return true;
      this.path2.pop();
      if (this.blown) return false;
    }
    return false;
  }

  /** Called at every phase-1 leaf that lands in the subgroup. */
  leaf() {
    const after = applyMoves(this.cube, this.path1);
    const cPerm = getCornerPerm(after), ePerm = getEdgePerm(after), sPerm = getSlicePerm(after);
    if (cPerm === 0 && ePerm === 0 && sPerm === 0) {
      this.consider(this.path1);
      return;
    }
    const limit = this.bestLen - this.path1.length - 1;
    if (limit < 0) return;
    if (this.tightOnly) {
      // Pass C only spends nodes where the phase-2 lower bound nearly
      // meets the limit: those attempts are decided in one or two IDA*
      // depths instead of proving several depths infeasible.
      const h2 = Math.max(pruneCornerSlice[sPerm * N_PERM8 + cPerm], pruneEdgeSlice[sPerm * N_PERM8 + ePerm]);
      if (h2 < limit - 1) return;
    }
    const tail = this.phase2(cPerm, ePerm, sPerm, limit);
    if (tail !== null) this.consider(this.path1.concat(tail));
  }

  consider(full) {
    const clean = simplify(full);
    if (clean.length < this.bestLen && isSolved(applyMoves(this.cube, clean))) {
      this.best = clean;
      this.bestLen = clean.length;
    }
  }

  dfs1(twist, flip, slice, depth, lastFace) {
    if (this.blown) return;
    this.budget.used++;
    if (depth === 0) {
      if (twist === 0 && flip === 0 && slice === GOAL_SLICE) this.leaf();
      return;
    }
    const h = Math.max(pruneTwistSlice[slice * N_TWIST + twist], pruneFlipSlice[slice * N_FLIP + flip]);
    if (h > depth) return;
    for (let m = 0; m < 18; m++) {
      const face = (m / 3) | 0;
      if (face === lastFace) continue;
      if (lastFace >= 0 && AXIS[face] === AXIS[lastFace] && face < lastFace) continue;
      this.path1.push(m);
      this.dfs1(twistMove[twist * 18 + m], flipMove[flip * 18 + m], sliceMove[slice * 18 + m], depth - 1, face);
      this.path1.pop();
      if (this.blown) return;
    }
  }

  sweep(maxD1) {
    const twist = getTwist(this.cube), flip = getFlip(this.cube), slice = getSlice(this.cube);
    const h0 = Math.max(pruneTwistSlice[slice * N_TWIST + twist], pruneFlipSlice[slice * N_FLIP + flip]);
    for (let d1 = h0; d1 <= maxD1; d1++) {
      if (d1 >= this.bestLen) break;
      this.path1.length = 0;
      this.dfs1(twist, flip, slice, d1, -1);
      if (this.blown) break;
    }
  }

  run() {
    // Pass A: find a first solution of at most 22 moves, cubejs-style,
    // with tight per-attempt caps so it stays cheap.
    this.attempt.limit = 200_000;
    this.sweep(12);
    if (this.blown) return this.best;
    // Pass B: spend what is left of the budget improving the total:
    // larger attempt caps, and if pass A found nothing, a wider cap so
    // the cube is still answered.
    this.attempt.limit = 2_500_000;
    if (this.best === null) this.bestLen = 27;
    this.sweep(13);
    if (this.blown || this.best === null) return this.best;
    // Pass C: one more sweep spending nodes only on near-exact phase-2
    // attempts (see leaf()), the cheapest improvements per node.
    this.tightOnly = true;
    this.attempt.limit = 5_000_000;
    this.sweep(13);
    return this.best;
  }
}

// ------------------------------------------------------- whole-cube turns
// A whole-cube rotation lets phase 1 use a different axis as its up/down
// axis. Rotations are built on facelets from 3D coordinates: every facelet
// has a face normal and a position; the rotation matrix moves both, and
// the rotated facelet string is the one whose facelets sit where the
// originals landed. A move of face X on the rotated cube is the move of
// face rho^-1(X) on the original, with the same power.
const NORMAL = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const FACE_OF_NORMAL = {};
for (const [name, n] of Object.entries(NORMAL)) FACE_OF_NORMAL[n.join(',')] = name;

function faceletPos(face, r, c) {
  switch (face) {
    case 'U': return [c - 1, 1, r - 1];
    case 'D': return [c - 1, -1, 1 - r];
    case 'F': return [c - 1, 1 - r, 1];
    case 'B': return [1 - c, 1 - r, -1];
    case 'R': return [1, 1 - r, 1 - c];
    case 'L': return [-1, 1 - r, c - 1];
  }
}
function faceletRowCol(face, [x, y, z]) {
  // Inverse of faceletPos for one face: the (row, col) a cubie position
  // sits at on that face. A facelet is a (normal, position) pair; the
  // position alone is shared by up to three faces, the normal picks one.
  switch (face) {
    case 'U': return [z + 1, x + 1];
    case 'D': return [1 - z, x + 1];
    case 'F': return [1 - y, x + 1];
    case 'B': return [1 - y, 1 - x];
    case 'R': return [1 - y, 1 - z];
    case 'L': return [1 - y, z + 1];
  }
}

function makeRotation(rot) {
  const perm = new Array(54); // rotated[i] = original[perm[i]]
  const faceMap = {}; // where each original face lands
  for (const name of Object.keys(NORMAL)) {
    faceMap[name] = FACE_OF_NORMAL[rot(NORMAL[name]).join(',')];
  }
  const faces = 'URFDLB';
  for (let fi = 0; fi < 6; fi++) {
    const face = faces[fi];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const nf = faceMap[face];
      const [nr, nc] = faceletRowCol(nf, rot(faceletPos(face, r, c)));
      perm[faces.indexOf(nf) * 9 + nr * 3 + nc] = fi * 9 + r * 3 + c;
    }
  }
  const invFace = {};
  for (const [a, b] of Object.entries(faceMap)) invFace[b] = a;
  return { perm, invFace, faceMap };
}

const ROT_X = makeRotation(([x, y, z]) => [x, z, -y]); // U->B->D->F: F/B become the up/down faces
const ROT_Z = makeRotation(([x, y, z]) => [-y, x, z]); // R->U->L->D: R/L become the up/down faces
const ROTATIONS = [null, ROT_X, ROT_Z];
export const _rotations = ROTATIONS; // exposed for the dev test harness

/**
 * Solves a cubie cube within a total node budget shared by six passes:
 * the cube and its inverse, each on the three axis choices (a solution
 * of the inverse cube inverted move by move solves the cube, and the
 * two-phase landscape of the inverse is a different one). Returns the
 * move list, or null only if every pass ran out of budget unsolved.
 */
export function solveCube(cube, fromFaceletsFn, toFaceletsFn, totalBudget = 18_000_000) {
  initTables();
  if (isSolved(cube)) return [];
  const faces = 'URFDLB';
  const jobs = [{ base: cube, inv: false }, { base: inverse(cube), inv: true }];
  const passes = jobs.length * ROTATIONS.length;
  let best = null;
  for (const job of jobs) {
    const facelets = toFaceletsFn(job.base);
    for (const rot of ROTATIONS) {
      const budget = { used: 0, limit: Math.floor(totalBudget / passes) };
      let target = job.base, backMap = null;
      if (rot !== null) {
        // Rotate the stickers, then rename colours by the same rotation
        // so the centres sit on their own faces again (a rotated cube's
        // centres travel with it; the parser wants the canonical scheme).
        const renamed = new Array(54);
        for (let i = 0; i < 54; i++) renamed[i] = rot.faceMap[facelets[rot.perm[i]]];
        target = fromFaceletsFn(renamed.join(''));
        backMap = rot.invFace;
      }
      const found = new Search(target, budget).run();
      if (found !== null) {
        let moves = found;
        if (backMap !== null) {
          moves = moves.map((m) => faces.indexOf(backMap[faces[(m / 3) | 0]]) * 3 + (m % 3));
        }
        if (job.inv) moves = moves.slice().reverse().map(invMove);
        const clean = simplify(moves);
        if (isSolved(applyMoves(cube, clean)) && (best === null || clean.length < best.length)) best = clean;
        if (best !== null && best.length <= 14) return best; // at par; stop spending
      }
    }
  }
  return best;
}
