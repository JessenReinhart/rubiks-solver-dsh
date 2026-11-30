import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
initTables();

// Deterministic work budget, counted in nodes: never the clock. 60M nodes per cube measured
// ~44 s wall for this ten-cube set (16-18 move scrambles), inside the set's 60 s wall.
const PER_CUBE_BUDGET = 60_000_000;
for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  // First solution at the house baseline's 22-move bound: always answers.
  const seed = solve(cube, { maxLength: 22, first: true });
  let best = seed.moves ?? [];
  let spent = seed.nodes ?? 0;
  // Then keep deepening with first:false, which goes on for shorter solutions until the budget
  // is spent, and gives up on a target when none exists at that length.
  let target = best.length - 1;
  while (target >= 14 && spent < PER_CUBE_BUDGET) {
    const r = solve(cube, { maxLength: target, nodes: PER_CUBE_BUDGET - spent, first: false });
    spent += r.nodes ?? (PER_CUBE_BUDGET - spent);
    if (r.moves === null) break;
    best = r.moves;
    target = best.length - 1;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
