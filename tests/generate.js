// Generates T9.txt and T10.txt by the rule in Appendix A of the handout.
// Run: node tests/generate.js
'use strict';
const fs = require('fs');
const path = require('path');

const SPECS = [
  { name: 'T9', n: 1000, steps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], M: 101, m: 9945 },
  { name: 'T10', n: 100000, steps: [1, 7], M: 1009, m: 199992 },
];

for (const { name, n, steps, M, m } of SPECS) {
  const edges = [];
  for (let i = 0; i < n; i++) {
    for (const d of steps) {
      const j = i + d;
      if (j < n) edges.push(`${i} ${j} ${(((i + 1) * (j + 3)) % M) + 1}`);
    }
  }
  if (edges.length !== m) {
    throw new Error(`${name}: generated ${edges.length} edges, expected ${m}`);
  }
  fs.writeFileSync(path.join(__dirname, `${name}.txt`), `${n} ${m}\n${edges.join('\n')}\n`);
  console.log(`${name}.txt: n=${n} m=${m}`);
}
