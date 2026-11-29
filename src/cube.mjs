// Cubie-level model of the 3x3x3 cube, written for this solver.
//
// The cube is held as four arrays: cp/co give the permutation and twist of
// the eight corners, ep/eo the permutation and flip of the twelve edges.
// Corner order: URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB.
// Edge order:   UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR.
// A move is a number 0..17: face * 3 + power, faces in the order
// U, R, F, D, L, B and powers 0 = quarter turn, 1 = half turn,
// 2 = counter-quarter turn (the half-turn metric of the contest).
//
// On top of the cubie state sit the six coordinates the search runs on:
// twist, flip and slice for phase 1 of Kociemba's algorithm, corner
// permutation, edge permutation and slice permutation for phase 2.

export const FACES = 'URFDLB';
export const MOVE_NAMES = [];
for (let f = 0; f < 6; f++) for (let p = 0; p < 3; p++) MOVE_NAMES.push(FACES[f] + ['', '2', "'"][p]);

// The six clockwise quarter turns as cubie permutations (the standard
// cube group action on this corner/edge numbering).
const BASIC = [
  // U
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // R
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // F
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  // D
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // L
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  // B
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

// All 18 moves as full cubie turns, precomputed by repeating the quarter
// turns (moveTables[m] applies move m to a cube on its right).
export const MOVE_CUBES = [];
for (let f = 0; f < 6; f++) {
  let cur = { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
  for (let p = 0; p < 3; p++) {
    cur = multiplyCubie(cur, BASIC[f]);
    MOVE_CUBES.push(cur);
  }
}

/** The cubie product a * b: apply a, then b. */
export function multiplyCubie(a, b) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    const from = b.cp[i];
    cp[i] = a.cp[from];
    co[i] = (a.co[from] + b.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const from = b.ep[i];
    ep[i] = a.ep[from];
    eo[i] = (a.eo[from] + b.eo[i]) % 2;
  }
  return { cp, co, ep, eo };
}

export function solvedCubie() {
  return { cp: [0, 1, 2, 3, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
}

export function applyMove(c, m) {
  return multiplyCubie(c, MOVE_CUBES[m]);
}

export function applyMoves(c, moves) {
  let out = c;
  for (const m of moves) out = multiplyCubie(out, MOVE_CUBES[m]);
  return out;
}

/** The inverse cube: applying it after c (or c after it) gives the solved
 *  cube. Corner cubie j sits in c at position cp[j] with twist co, so in
 *  the inverse cubie cp[j] sits at position j with twist -co; edges are
 *  the same with flip unchanged (a flip is its own inverse). */
export function inverse(c) {
  const out = solvedCubie();
  for (let i = 0; i < 8; i++) {
    out.cp[c.cp[i]] = i;
    out.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    out.ep[c.ep[i]] = i;
    out.eo[c.ep[i]] = c.eo[i];
  }
  return out;
}

/** The move that undoes move m (same face, opposite power). */
export function invMove(m) {
  return m - (m % 3) + (2 - (m % 3));
}

export function isSolved(c) {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}

// ---------------------------------------------------------------- facelets
const f = (face, n) => 9 * FACES.indexOf(face) + n - 1;
const CORNER_FACELET = [
  [f('U', 9), f('R', 1), f('F', 3)], [f('U', 7), f('F', 1), f('L', 3)],
  [f('U', 1), f('L', 1), f('B', 3)], [f('U', 3), f('B', 1), f('R', 3)],
  [f('D', 3), f('F', 9), f('R', 7)], [f('D', 1), f('L', 9), f('F', 7)],
  [f('D', 7), f('B', 9), f('L', 7)], [f('D', 9), f('R', 9), f('B', 7)],
];
const EDGE_FACELET = [
  [f('U', 6), f('R', 2)], [f('U', 8), f('F', 2)], [f('U', 4), f('L', 2)], [f('U', 2), f('B', 2)],
  [f('D', 6), f('R', 8)], [f('D', 2), f('F', 8)], [f('D', 4), f('L', 8)], [f('D', 8), f('B', 8)],
  [f('F', 6), f('R', 4)], [f('F', 4), f('L', 6)], [f('B', 6), f('L', 4)], [f('B', 4), f('R', 6)],
];
const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

/** The cubie cube a 54-letter facelet string names, or null if it names none. */
export function fromFacelets(s) {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = solvedCubie();
  const seenC = new Set(), seenE = new Set();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const a = s[CORNER_FACELET[i][ori]], b = s[CORNER_FACELET[i][(ori + 1) % 3]], d = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.findIndex((cc) => cc[0] === a && cc[1] === b && cc[2] === d);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j; c.co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.findIndex((ec) => ec[0] === a && ec[1] === b), o = 0;
    if (j < 0) { j = EDGE_COLOR.findIndex((ec) => ec[0] === b && ec[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j; c.eo[i] = o;
  }
  return c;
}

export function toFacelets(c) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNER_COLOR[c.cp[i]][n];
  for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGE_COLOR[c.ep[i]][n];
  return out.join('');
}

/** Parses a move string ("R U' F2 ...") into move numbers, or null. */
export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}

// ------------------------------------------------------------- coordinates
export const N_TWIST = 2187, N_FLIP = 2048, N_SLICE = 495;
export const N_PERM4 = 24, N_PERM8 = 40320;

const BINOM = [];
for (let n = 0; n <= 12; n++) { BINOM.push([]); for (let k = 0; k <= 12; k++) BINOM[n].push(k === 0 ? 1 : k > n ? 0 : BINOM[n - 1][k - 1] + BINOM[n - 1][k]); }
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];

export function getTwist(c) {
  let t = 0;
  for (let i = 0; i < 7; i++) t = t * 3 + c.co[i];
  return t;
}
export function setTwist(c, t) {
  let sum = 0;
  for (let i = 6; i >= 0; i--) { c.co[i] = t % 3; sum += c.co[i]; t = (t / 3) | 0; }
  c.co[7] = (3 - (sum % 3)) % 3;
}
export function getFlip(c) {
  let x = 0;
  for (let i = 0; i < 11; i++) x = x * 2 + c.eo[i];
  return x;
}
export function setFlip(c, x) {
  let sum = 0;
  for (let i = 10; i >= 0; i--) { c.eo[i] = x % 2; sum += c.eo[i]; x = (x / 2) | 0; }
  c.eo[11] = sum % 2;
}

/** Positions (ascending) of the four slice edges FR, FL, BL, BR in ep. */
export function slicePositions(c) {
  const pos = [];
  for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) pos.push(i);
  return pos;
}
/** Combination coordinate of the slice edges: 0..494. Solved cube gives 494. */
export function getSlice(c) {
  const pos = slicePositions(c);
  let s = 0;
  for (let j = 0; j < 4; j++) s += BINOM[pos[j]][j + 1];
  return s;
}
export function slicePositionsFromCoord(s) {
  const pos = [0, 0, 0, 0];
  let rest = s;
  for (let j = 3; j >= 0; j--) {
    let p = j;
    while (BINOM[p + 1][j + 1] <= rest) p++;
    pos[j] = p;
    rest -= BINOM[p][j + 1];
  }
  return pos;
}

function permRank(perm) {
  const n = perm.length;
  let rank = 0;
  for (let i = 0; i < n; i++) {
    let smaller = 0;
    for (let j = i + 1; j < n; j++) if (perm[j] < perm[i]) smaller++;
    rank += smaller * FACT[n - 1 - i];
  }
  return rank;
}
function permUnrank(rank, n) {
  const avail = [];
  for (let i = 0; i < n; i++) avail.push(i);
  const perm = new Array(n);
  for (let i = 0; i < n; i++) {
    const f = FACT[n - 1 - i];
    const idx = (rank / f) | 0;
    rank -= idx * f;
    perm[i] = avail.splice(idx, 1)[0];
  }
  return perm;
}

export function getCornerPerm(c) { return permRank(c.cp); }
export function setCornerPerm(c, rank) { c.cp = permUnrank(rank, 8); }
export function getEdgePerm(c) { return permRank(c.ep.slice(0, 8)); }
export function setEdgePerm(c, rank) {
  const p = permUnrank(rank, 8);
  for (let i = 0; i < 8; i++) c.ep[i] = p[i];
}
/** Permutation of the slice edges inside slice positions 8..11: 0..23. */
export function getSlicePerm(c) {
  return permRank([c.ep[8] - 8, c.ep[9] - 8, c.ep[10] - 8, c.ep[11] - 8]);
}
export function setSlicePerm(c, rank) {
  const p = permUnrank(rank, 4);
  for (let i = 0; i < 4; i++) c.ep[8 + i] = p[i] + 8;
}

export const GOAL_SLICE = getSlice(solvedCubie());
