# Rubik's Cube Solver

[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261129.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/prosky1/rubiks-cube-solver-01-run-20261129-entry/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261129/prosky1/rubiks-cube-solver-01-run-20261129-entry/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129)

A deterministic two-phase (Kociemba) solver for the 3x3x3 Rubik's Cube, written for the
[make.fun bounty](https://make.fun/bounty/rubiks-cube-solver-01-run-20261129).

- `main.ts` — entry point (Node 22): reads each `cube.txt` under the input directory and
  writes `solution.txt` per instance.
- `cube.mjs` — cubie model and facelet conversion.
- `solver.mjs` — two-phase search with runtime-built move/pruning tables; the search budget
  is counted in nodes, never the clock, so runs are byte-identical.

Run locally:

```
MAKEFUN_INPUT_DIR=<input> MAKEFUN_OUTPUT_DIR=<output> node main.ts
```

MIT licensed; see `LICENSE`.
