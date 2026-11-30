// Entry point for the Rubik's Cube solver.
//
// Reads every instance id under the input dir (MAKEFUN_INPUT_DIR, default
// /input), solves each cube with the two-phase solver (twophase.mjs), and
// writes the move list to <output>/<id>/solution.txt (MAKEFUN_OUTPUT_DIR,
// default /output).
//
// Search budget: a fixed per-cube node budget, never the clock, so two runs
// on the same input produce identical output. The solver is called once for a
// fast 22-move guarantee answer, then iteratively deepened one move shorter at
// a time (21, 20, 19, ...) keeping the shortest solution found until the
// budget for that cube is spent. 50M nodes per cube lands this ten-cube
// practice set at ~18 s wall inside the 60 s budget, leaving headroom for the
// slower final-set draws and the server sandbox.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

initTables();

const PER_CUBE_BUDGET = 50_000_000;

for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  // Guaranteed answer first: a solution of at most 22 moves (the Kociemba bound).
  const seed = solve(cube, { maxLength: 22, first: true });
  let best = seed.moves ?? [];
  let spent = seed.nodes ?? 0;

  // Deepen: ask for one move shorter than the best we have, repeatedly, until
  // the budget runs out or we reach the par floor of 14 moves.
  let target = best.length - 1;
  while (target >= 14 && spent < PER_CUBE_BUDGET && best.length > 14) {
    const r = solve(cube, { maxLength: target, nodes: PER_CUBE_BUDGET - spent, first: false });
    spent += r.nodes ?? (PER_CUBE_BUDGET - spent);
    if (r.moves === null) break;
    best = r.moves;
    target = best.length - 1;
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}