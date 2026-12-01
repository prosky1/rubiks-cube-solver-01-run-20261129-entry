// Entrypoint for the Rubik's Cube solver bounty.
//
// Design: a two-pass work-budgeted runner.
//
//   Pass 1 ("coverage"): every instance is solved once with a modest,
//   fixed node budget and its answer is written out immediately, so the
//   whole set is answered before any extra effort is spent.
//
//   Pass 2 ("polish"): whatever work remains under a fixed total node
//   cap is spent re-solving instances, longest answers first. Each
//   re-solve is seeded with the instance's current answer, so its whole
//   budget goes to beating that answer instead of re-finding it. The
//   first polish grant is deep (depth within one solve is what shortens
//   stubborn answers); later grants are smaller and spread wider.
//   Instances whose coverage search plateaued early (its last
//   improvement came in the first fraction of its budget) are demoted
//   behind the rest: on the practice set those were the ones extra
//   budget did not move. A re-solve only replaces the stored answer
//   when it is strictly shorter and verified locally against the cube.
//   Answers of at most 14 moves already score the maximum (par is
//   14-16), so they are never polished. If searches exhaust early and
//   cap remains after the first polish pass, later passes escalate:
//   deep grants to instances that have not had one, then mid-size
//   grants. A repeated grant of the same size to the same instance
//   would replay the identical deterministic search, so only strictly
//   larger grants are ever given.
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
const FIRST_PASS_NODES = 3_000_000;
// Total work cap sized to finish well inside the 60 s wall on a slower
// 1-CPU grader. The solver's phase-1 search orders children by a
// pruning-table key, which finds short answers in far fewer nodes but
// costs more per node, so the cap is lower than a plain search's.
const TOTAL_NODE_CAP = 90_000_000;
// The longest instance gets one deep grant; later instances get a
// smaller seeded grant so the cap reaches more of the set.
const POLISH_GRANT_NODES = 28_000_000;
const POLISH_GRANT_REST_NODES = 8_000_000;
const MIN_POLISH_NODES = 8_000_000;
// Coverage searches whose last improvement landed before this fraction
// of their budget are treated as plateaued and polished last.
const PLATEAU_FRACTION = 0.15;
const MAX_ANSWER_BYTES = 1024;

type Job = {
  id: string;
  cube: Cube | null;
  answer: number[] | null;
  lastImproveNodes: number;
  coverageNodes: number;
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
    jobs.push({ id, cube, answer: null, lastImproveNodes: 0, coverageNodes: 0 });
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

function attemptSolve(
  job: Job,
  budget: number,
  ledger: WorkLedger,
  incumbent: number[] | null,
): { moves: number[]; lastImproveNodes: number; nodes: number } | null {
  if (job.cube === null) return null;
  let outcome: { moves: number[] | null; nodes: number; lastImproveNodes?: number };
  try {
    outcome = solveCube(job.cube, budget, incumbent);
  } catch {
    return null;
  }
  ledger.charge(outcome.nodes);
  if (outcome.moves === null) return null;
  const check = job.cube.clone().applyMoves(outcome.moves);
  if (!check.isSolved()) return null;
  return { moves: outcome.moves, lastImproveNodes: outcome.lastImproveNodes ?? 0, nodes: outcome.nodes };
}

function coveragePass(jobs: Job[], outputRoot: string, ledger: WorkLedger): void {
  for (const job of jobs) {
    const got = attemptSolve(job, FIRST_PASS_NODES, ledger, null);
    if (got !== null) {
      job.answer = got.moves;
      job.lastImproveNodes = got.lastImproveNodes;
      job.coverageNodes = got.nodes;
    }
    persistAnswer(outputRoot, job);
  }
}

function polishOrder(jobs: Job[]): Job[] {
  const rank = (job: Job): number => (job.answer === null ? Number.POSITIVE_INFINITY : job.answer.length);
  const plateaued = (job: Job): boolean =>
    job.coverageNodes > 0 && job.lastImproveNodes < PLATEAU_FRACTION * job.coverageNodes;
  return [...jobs].sort((a, b) => {
    const pa = plateaued(a) ? 1 : 0;
    const pb = plateaued(b) ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return rank(b) - rank(a) || b.lastImproveNodes - a.lastImproveNodes || (a.id < b.id ? -1 : 1);
  });
}

const MAX_SCORE_LENGTH = 14;
const POLISH_GRANT_MID_NODES = 14_000_000;

function polishPass(jobs: Job[], outputRoot: string, ledger: WorkLedger): void {
  const ordered = polishOrder(jobs);
  const maxGrant = new Map<string, number>();

  // One seeded re-solve of `job` with at most `want` nodes. Returns
  // false when no grant was attempted (nothing to solve, answer
  // already at the maximum-score length, or the cap is nearly spent).
  const grantTo = (job: Job, want: number): boolean => {
    if (job.cube === null) return false;
    if (job.answer !== null && job.answer.length <= MAX_SCORE_LENGTH) return false;
    if (ledger.remaining() < MIN_POLISH_NODES) return false;
    const grant = Math.min(want, ledger.remaining());
    maxGrant.set(job.id, Math.max(maxGrant.get(job.id) ?? 0, grant));
    const got = attemptSolve(job, grant, ledger, job.answer);
    if (got !== null && (job.answer === null || got.moves.length < job.answer.length)) {
      job.answer = got.moves;
      persistAnswer(outputRoot, job);
    }
    return true;
  };

  // First pass: one deep grant, then smaller grants spread wider.
  let first = true;
  for (const job of ordered) {
    if (grantTo(job, first ? POLISH_GRANT_NODES : POLISH_GRANT_REST_NODES)) first = false;
  }

  // Escalation passes: spend any cap left by searches that exhausted
  // early on strictly larger grants than each instance has had.
  for (const tier of [POLISH_GRANT_NODES, POLISH_GRANT_MID_NODES]) {
    for (const job of ordered) {
      if ((maxGrant.get(job.id) ?? 0) >= tier) continue;
      grantTo(job, tier);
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
