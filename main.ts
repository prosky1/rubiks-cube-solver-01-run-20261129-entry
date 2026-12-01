// Entrypoint for the Rubik's Cube solver bounty.
//
// Design: a two-pass work-budgeted runner.
//
//   Pass 1 ("coverage"): every instance is solved once with a modest,
//   fixed node budget and its answer is written out immediately, so the
//   whole set is answered before any extra effort is spent.
//
//   Pass 2 ("polish"): whatever work remains under a fixed total node
//   cap is spent re-solving the instances whose current answers are
//   longest (they have the most headroom above par). A re-solve only
//   replaces the stored answer when it is strictly shorter and is
//   verified locally against the cube.
//
// All cutoffs count search nodes reported by the solver, never the
// clock, and nothing here samples randomness or the environment, so
// repeated executions on the same set produce identical files.
//
// Roots default to /input and /output as the grader mounts them. The
// local process driver instead points MAKEFUN_INPUT_DIR and
// MAKEFUN_OUTPUT_DIR at its scratch directories, and two optional
// positional arguments override both for manual test runs. The roots
// only locate files; they never influence the answers.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solveCube } from './solver.mjs';

const SET_SIZE = 10;
const FIRST_PASS_NODES = 4_000_000;
// Total work cap sized to finish well inside the 60 s wall on a slower
// 1-CPU grader: ~145M nodes measures 17-19 s locally (the previous
// 360M cap measured 38 s locally and timed out on the grader).
const TOTAL_NODE_CAP = 145_000_000;
const POLISH_GRANT_NODES = 50_000_000;
const MIN_POLISH_NODES = 8_000_000;
const MAX_ANSWER_BYTES = 1024;

type Job = {
  id: string;
  cube: Cube | null;
  answer: number[] | null;
};

class WorkLedger {
  #cap: number;
  #spent = 0;

  constructor(cap: number) {
    this.#cap = cap;
  }

  charge(nodes: number): void {
    this.#spent += nodes;
  }

  remaining(): number {
    return this.#cap - this.#spent;
  }
}

function instanceIds(): string[] {
  const ids: string[] = [];
  for (let n = 1; n <= SET_SIZE; n++) ids.push('i' + String(n).padStart(3, '0'));
  return ids;
}

function gatherJobs(inputRoot: string): Job[] {
  const jobs: Job[] = [];
  for (const id of instanceIds()) {
    let cube: Cube | null = null;
    try {
      const raw = readFileSync(join(inputRoot, id, 'cube.txt'), 'utf8');
      cube = Cube.fromFacelets(raw.trim());
    } catch {
      cube = null;
    }
    jobs.push({ id, cube, answer: null });
  }
  return jobs;
}

function renderAnswer(moves: number[]): string {
  return moves.map((move) => moveName(move)).join(' ');
}

function persistAnswer(outputRoot: string, job: Job): void {
  const dir = join(outputRoot, job.id);
  mkdirSync(dir, { recursive: true });
  const text = job.answer === null ? '' : renderAnswer(job.answer);
  writeFileSync(join(dir, 'solution.txt'), text.slice(0, MAX_ANSWER_BYTES), 'utf8');
}

function attemptSolve(job: Job, budget: number, ledger: WorkLedger): number[] | null {
  if (job.cube === null) return null;
  let outcome: { moves: number[] | null; nodes: number };
  try {
    outcome = solveCube(job.cube, budget);
  } catch {
    return null;
  }
  ledger.charge(outcome.nodes);
  if (outcome.moves === null) return null;
  const check = job.cube.clone().applyMoves(outcome.moves);
  return check.isSolved() ? outcome.moves : null;
}

function coveragePass(jobs: Job[], outputRoot: string, ledger: WorkLedger): void {
  for (const job of jobs) {
    job.answer = attemptSolve(job, FIRST_PASS_NODES, ledger);
    persistAnswer(outputRoot, job);
  }
}

function polishOrder(jobs: Job[]): Job[] {
  const rank = (job: Job): number => (job.answer === null ? Number.POSITIVE_INFINITY : job.answer.length);
  return [...jobs].sort((a, b) => rank(b) - rank(a) || (a.id < b.id ? -1 : 1));
}

function polishPass(jobs: Job[], outputRoot: string, ledger: WorkLedger): void {
  for (const job of polishOrder(jobs)) {
    if (job.cube === null) continue;
    if (ledger.remaining() < MIN_POLISH_NODES) break;
    const grant = Math.min(POLISH_GRANT_NODES, ledger.remaining());
    const improved = attemptSolve(job, grant, ledger);
    if (improved === null) continue;
    if (job.answer === null || improved.length < job.answer.length) {
      job.answer = improved;
      persistAnswer(outputRoot, job);
    }
  }
}

function run(inputRoot: string, outputRoot: string): void {
  initTables();
  const ledger = new WorkLedger(TOTAL_NODE_CAP);
  const jobs = gatherJobs(inputRoot);
  coveragePass(jobs, outputRoot, ledger);
  polishPass(jobs, outputRoot, ledger);
}

const inputRoot = process.argv[2] ?? process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outputRoot = process.argv[3] ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
run(inputRoot, outputRoot);
