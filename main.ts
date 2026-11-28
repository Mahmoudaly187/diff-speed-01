// The driver the harness runs (node /bot/main.ts): every case in /input/cases.json is answered
// on its own by run() from solve.js, and the answers are written to /output/answers.json in the
// cases' order. Outside a container MAKEFUN_INPUT_DIR and MAKEFUN_OUTPUT_DIR say where to read
// and write instead.
//
// V8's incremental marking is turned off before solve.js is loaded, so the whole run happens
// without it: the house baseline is timed under the same flag, and an entry may tune flags too.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setFlagsFromString } from 'node:v8';

setFlagsFromString('--no-incremental-marking');

type Case = { id: string; input: unknown };
type Solver = { run: (input: unknown) => unknown };

const solver: Solver = await import(new URL('./solve.js', import.meta.url).href);

const inDir = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const cases: Case[] = JSON.parse(readFileSync(join(inDir, 'cases.json'), 'utf8'));
const answers: unknown[] = new Array(cases.length);
for (let i = 0; i < cases.length; i++) {
  answers[i] = solver.run(cases[i].input);
}
writeFileSync(join(outDir, 'answers.json'), JSON.stringify(answers));
