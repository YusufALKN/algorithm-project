// Runs the Prim test mode on every graph in expected.json and compares the output.
//   node tests/run-tests.js            run all tests
//   node tests/run-tests.js --save     also write the outputs to tests/results.txt
//   node tests/run-tests.js other.js   test another program instead of prim.js
// To add a test: put NAME.txt in this folder and its expected line in expected.json.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const LIMIT_MS = 5000; // the handout's limit for T10, applied to every test
const args = process.argv.slice(2);
const save = args.includes('--save');
const program = path.resolve(
  args.find((a) => a !== '--save') || path.join(__dirname, '..', 'prim.js'));
const expected = JSON.parse(fs.readFileSync(path.join(__dirname, 'expected.json'), 'utf8'));

const lines = [];
let passed = 0;
for (const [name, want] of Object.entries(expected)) {
  const file = path.join(__dirname, `${name}.txt`);
  const start = process.hrtime.bigint();
  const run = spawnSync(process.execPath, [program, file], { encoding: 'utf8', timeout: LIMIT_MS });
  const ms = Math.round(Number(process.hrtime.bigint() - start) / 1e6);
  const got = (run.stdout || '').trim();

  let problem = '';
  if (run.error) problem = run.error.code === 'ETIMEDOUT' ? `over ${LIMIT_MS} ms` : run.error.message;
  else if (run.status !== 0) problem = `exit code ${run.status}: ${run.stderr.trim()}`;
  else if (got !== want) problem = `expected "${want}"`;

  if (!problem) passed++;
  lines.push(`${problem ? 'FAIL' : 'PASS'}  ${name.padEnd(4)} ${got || '(no output)'}  [${ms} ms]` +
    (problem ? `\n      ${problem}` : ''));
}
const total = Object.keys(expected).length;
lines.push(`${passed}/${total} passed`);

const report = lines.join('\n') + '\n';
process.stdout.write(report);
if (save) fs.writeFileSync(path.join(__dirname, 'results.txt'), report);
process.exitCode = passed === total ? 0 : 1;
