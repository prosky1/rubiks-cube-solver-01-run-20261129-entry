// Cubie model of the 3x3x3 cube for rubiks-cube-solver-01.
//
// State: cp[8]/co[8] corners, ep[12]/eo[12] edges. Corner order:
// URF UFL ULB UBR DFR DLF DBL DRB. Edge order: UR UF UL UB DR DF DL DB FR FL BL BR.
// co[i] = how many clockwise twists position i's cubie needs to bring its U/D
// sticker onto the U/D face; eo[i] = 0 when position i's cubie shows its
// reference sticker (U/D sticker for UD edges, F/B sticker for slice edges)
// on the reference face, else 1.
//
// Facelet strings are 54 letters, faces U R F D L B, nine stickers each read
// row by row looking at the face from outside (U up for the side faces, F at
// the bottom of U's picture and at the top of D's). A move number is
// face*3 + power with face in U R F D L B order and power 0 = quarter turn
// clockwise, 1 = half turn, 2 = quarter turn counter-clockwise (half-turn
// metric: each counts one).

export const FACE_ORDER = 'URFDLB';

const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

// Sticker index of sticker n (1..9) of a face letter.
const at = (face, n) => FACE_ORDER.indexOf(face) * 9 + (n - 1);

// The three sticker slots of each corner position, U/D slot first.
const CORNER_SLOTS = [
  [at('U', 9), at('R', 1), at('F', 3)],
  [at('U', 7), at('F', 1), at('L', 3)],
  [at('U', 1), at('L', 1), at('B', 3)],
  [at('U', 3), at('B', 1), at('R', 3)],
  [at('D', 3), at('F', 9), at('R', 7)],
  [at('D', 1), at('L', 9), at('F', 7)],
  [at('D', 7), at('B', 9), at('L', 7)],
  [at('D', 9), at('R', 9), at('B', 7)],
];

// The two sticker slots of each edge position, reference slot first.
const EDGE_SLOTS = [
  [at('U', 6), at('R', 2)],
  [at('U', 8), at('F', 2)],
  [at('U', 4), at('L', 2)],
  [at('U', 2), at('B', 2)],
  [at('D', 6), at('R', 8)],
  [at('D', 2), at('F', 8)],
  [at('D', 4), at('L', 8)],
  [at('D', 8), at('B', 8)],
  [at('F', 6), at('R', 4)],
  [at('F', 4), at('L', 6)],
  [at('B', 6), at('L', 4)],
  [at('B', 4), at('R', 6)],
];

// Quarter turns clockwise (U, R, F, D, L, B) as cubie permutations:
// turning sends the cubie at position perm[to] into position to, adding the
// listed orientation delta.
export const QUARTER = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] },
];

export class Cube {
  constructor(cp, co, ep, eo) {
    this.cp = cp ? cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co ? co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep ? ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo ? eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  clone() {
    return new Cube(this.cp, this.co, this.ep, this.eo);
  }

  // Compose this cube with a permutation given in QUARTER's shape (in place).
  compose(perm) {
    const cp = new Array(8);
    const co = new Array(8);
    for (let to = 0; to < 8; to++) {
      const from = perm.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + perm.co[to]) % 3;
    }
    const ep = new Array(12);
    const eo = new Array(12);
    for (let to = 0; to < 12; to++) {
      const from = perm.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + perm.eo[to]) % 2;
    }
    this.cp = cp;
    this.co = co;
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  applyMove(move) {
    const quarter = QUARTER[(move / 3) | 0];
    const times = (move % 3) + 1;
    for (let k = 0; k < times; k++) this.compose(quarter);
    return this;
  }

  applyMoves(moves) {
    for (const move of moves) this.applyMove(move);
    return this;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  // The group inverse: cube.compose(inverse) and inverse.compose(cube) are solved.
  inverse() {
    const inv = new Cube();
    for (let i = 0; i < 8; i++) inv.cp[this.cp[i]] = i;
    for (let to = 0; to < 8; to++) inv.co[to] = (3 - this.co[inv.cp[to]]) % 3;
    for (let i = 0; i < 12; i++) inv.ep[this.ep[i]] = i;
    for (let to = 0; to < 12; to++) inv.eo[to] = this.eo[inv.ep[to]];
    return inv;
  }

  toFacelets() {
    const out = new Array(54);
    for (let face = 0; face < 6; face++) out[face * 9 + 4] = FACE_ORDER[face];
    for (let pos = 0; pos < 8; pos++) {
      const colors = CORNER_NAMES[this.cp[pos]];
      for (let n = 0; n < 3; n++) out[CORNER_SLOTS[pos][(n + this.co[pos]) % 3]] = colors[n];
    }
    for (let pos = 0; pos < 12; pos++) {
      const colors = EDGE_NAMES[this.ep[pos]];
      for (let n = 0; n < 2; n++) out[EDGE_SLOTS[pos][(n + this.eo[pos]) % 2]] = colors[n];
    }
    return out.join('');
  }

  static fromFacelets(text) {
    if (typeof text !== 'string' || !/^[URFDLB]{54}$/.test(text)) return null;
    for (let face = 0; face < 6; face++) if (text[face * 9 + 4] !== FACE_ORDER[face]) return null;
    const cube = new Cube();
    const usedCorners = new Set();
    for (let pos = 0; pos < 8; pos++) {
      const slots = CORNER_SLOTS[pos];
      let twist = 0;
      while (twist < 3 && text[slots[twist]] !== 'U' && text[slots[twist]] !== 'D') twist++;
      if (twist === 3) return null;
      const wanted = text[slots[twist]] + text[slots[(twist + 1) % 3]] + text[slots[(twist + 2) % 3]];
      const cubie = CORNER_NAMES.indexOf(wanted);
      if (cubie < 0 || usedCorners.has(cubie)) return null;
      usedCorners.add(cubie);
      cube.cp[pos] = cubie;
      cube.co[pos] = twist;
    }
    const usedEdges = new Set();
    for (let pos = 0; pos < 12; pos++) {
      const pair = text[EDGE_SLOTS[pos][0]] + text[EDGE_SLOTS[pos][1]];
      let cubie = EDGE_NAMES.indexOf(pair);
      let flip = 0;
      if (cubie < 0) {
        cubie = EDGE_NAMES.indexOf(pair[1] + pair[0]);
        flip = 1;
      }
      if (cubie < 0 || usedEdges.has(cubie)) return null;
      usedEdges.add(cubie);
      cube.ep[pos] = cubie;
      cube.eo[pos] = flip;
    }
    if (cube.toFacelets() !== text) return null;
    return cube;
  }
}

export function moveName(move) {
  return FACE_ORDER[(move / 3) | 0] + ['', '2', "'"][move % 3];
}

export function invertMove(move) {
  const power = move % 3;
  return ((move / 3) | 0) * 3 + (power === 1 ? 1 : 2 - power);
}

export function invertMoves(moves) {
  const out = new Array(moves.length);
  for (let i = 0; i < moves.length; i++) out[i] = invertMove(moves[moves.length - 1 - i]);
  return out;
}

// Whole-cube axis relabellings: pitch cycles U->F->D->B (R, L fixed) and
// roll cycles U->R->D->L (F, B fixed). Relabelling a cube by one of these
// (stickers move to the rotated slots and colours are renamed to match,
// so centres stay put) turns the FB- and RL-axis subgroups into the UD
// subgroup the solver knows. A move maps to the move of the renamed face
// with the same power.
function stickerCoords() {
  const table = [];
  for (let face = 0; face < 6; face++) {
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 3; col++) {
        let pos;
        let normal;
        if (face === 0) { pos = [col - 1, 1, row - 1]; normal = [0, 1, 0]; }
        else if (face === 1) { pos = [1, 1 - row, 1 - col]; normal = [1, 0, 0]; }
        else if (face === 2) { pos = [col - 1, 1 - row, 1]; normal = [0, 0, 1]; }
        else if (face === 3) { pos = [col - 1, -1, 1 - row]; normal = [0, -1, 0]; }
        else if (face === 4) { pos = [-1, 1 - row, col - 1]; normal = [-1, 0, 0]; }
        else { pos = [1 - col, 1 - row, -1]; normal = [0, 0, -1]; }
        table.push({ pos, normal });
      }
    }
  }
  return table;
}

const FACE_NORMALS = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

function makeAxisTransform(rotate) {
  const stickers = stickerCoords();
  const indexOf = new Map();
  stickers.forEach((s, i) => indexOf.set([...s.pos, ...s.normal].join(','), i));
  const perm = new Array(54);
  stickers.forEach((s, i) => {
    const key = [...rotate(s.pos), ...rotate(s.normal)].join(',');
    perm[i] = indexOf.get(key);
  });
  const faceMap = FACE_NORMALS.map((n) => {
    const r = rotate(n);
    return FACE_NORMALS.findIndex((f) => f[0] === r[0] && f[1] === r[1] && f[2] === r[2]);
  });
  const faceMapInv = new Array(6);
  faceMap.forEach((to, from) => { faceMapInv[to] = from; });
  return { perm, faceMap, faceMapInv };
}

export const AXIS_TRANSFORMS = [
  null,
  makeAxisTransform(([x, y, z]) => [x, -z, y]),
  makeAxisTransform(([x, y, z]) => [y, -x, z]),
];

export function transformCube(cube, transform) {
  if (transform === null) return cube.clone();
  const before = cube.toFacelets();
  const after = new Array(54);
  for (let i = 0; i < 54; i++) {
    after[transform.perm[i]] = FACE_ORDER[transform.faceMap[FACE_ORDER.indexOf(before[i])]];
  }
  return Cube.fromFacelets(after.join(''));
}

export function mapMoves(moves, faceMap) {
  return moves.map((m) => faceMap[(m / 3) | 0] * 3 + (m % 3));
}

// Merge neighbouring turns of one face (U U -> U2, U U' -> nothing, ...).
export function simplifyMoves(moves) {
  const stack = [];
  for (const move of moves) {
    const face = (move / 3) | 0;
    const turns = (move % 3) + 1;
    if (stack.length > 0 && stack[stack.length - 1][0] === face) {
      const merged = (stack[stack.length - 1][1] + turns) % 4;
      if (merged === 0) stack.pop();
      else stack[stack.length - 1][1] = merged;
    } else {
      stack.push([face, turns]);
    }
  }
  return stack.map(([face, turns]) => face * 3 + (turns - 1));
}
