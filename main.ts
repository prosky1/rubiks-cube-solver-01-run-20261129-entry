// Entry point: solve every cube in the input directory with the two-phase
// solver in solver.mjs. Reads MAKEFUN_INPUT_DIR (default /input), writes
// MAKEFUN_OUTPUT_DIR (default /output), one solution.txt per instance.
// Search budgets count nodes, never the clock, so two runs agree byte for
// byte.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solveCube } from './solver.mjs';

// Search nodes per cube, shared by the six orientations (the cube and
// its inverse under three axis relabellings) plus a window-shortening
// pass. Sized from local measurement to keep the whole set (table
// building plus ten cubes) well inside the 60 second wall on one CPU.
const NODES_PER_CUBE = 12000000;

const inputDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();
for (const id of readdirSync(inputDir).sort()) {
  const text = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(text);
  let answer = '\n';
  if (cube !== null) {
    const { moves } = solveCube(cube, NODES_PER_CUBE);
    if (moves !== null) answer = moves.map(moveName).join(' ') + '\n';
  }
  mkdirSync(join(outputDir, id), { recursive: true });
  writeFileSync(join(outputDir, id, 'solution.txt'), answer);
}
