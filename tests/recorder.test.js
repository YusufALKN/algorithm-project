// Checks the frames behind the step-by-step screen. Run: node tests/recorder.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { parseGraph, prim } = require('../prim.js');
const { GRAPHS } = require('../app/graphs.js');
const { recordSteps, primCodeLines, codeForFrame } = require('../app/recorder.js');

const read = (name) => fs.readFileSync(path.join(__dirname, `${name}.txt`), 'utf8');
const code = primCodeLines();

function check(name, test) {
  test();
  console.log(`PASS  ${name}`);
}

check('the campus graph in the app is T1', () => {
  assert.deepStrictEqual(parseGraph(GRAPHS.campus.text), parseGraph(read('T1')));
});

for (const name of ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8']) {
  check(`${name}: frames agree with prim() from every start vertex`, () => {
    const graph = parseGraph(read(name));
    for (let start = 0; start < graph.n; start++) {
      const { frames, result } = recordSteps(graph, start);
      assert.deepStrictEqual(result, prim(graph, start));
      const end = frames.at(-1);
      assert.strictEqual(end.type, 'done');
      assert.strictEqual(end.weight, result.weight);
      assert.deepStrictEqual(end.treeEdges, result.treeEdges);
      assert.deepStrictEqual(end.queue, []);

      for (const type of ['take', 'look']) {
        assert.strictEqual(frames.filter((f) => f.type === type).length, graph.n);
      }
      for (const frame of frames) {
        for (const piece of codeForFrame(frame)) {
          assert.strictEqual(code.filter((line) => line.includes(piece)).length, 1, piece);
        }
        if (frame.type !== 'look') continue;
        // The key of an outside vertex is its cheapest edge to the tree.
        for (let v = 0; v < graph.n; v++) {
          if (frame.inTree[v]) continue;
          const toTree = graph.adj[v].filter(([u]) => frame.inTree[u]).map(([, w]) => w);
          assert.strictEqual(frame.key[v], Math.min(...toTree));
        }
      }
    }
  });
}

check('T1: matches the hand trace', () => {
  const { frames } = recordSteps(parseGraph(read('T1')), 0);
  assert.deepStrictEqual(frames.filter((f) => f.type === 'take').map((f) => f.u), [0, 2, 1, 3, 4, 5, 6]);
  assert.deepStrictEqual(frames.filter((f) => f.type === 'stale').map((f) => [f.k, f.u]),
    [[7, 4], [9, 5], [10, 6]]);
  const after3 = frames.find((f) => f.type === 'look' && f.u === 3);
  assert.deepStrictEqual(after3.queue, [[2, 4], [7, 4], [9, 5]]);
  assert.deepStrictEqual(after3.checks.find((c) => c.v === 4),
    { v: 4, w: 2, oldKey: 7, outcome: 'cheaper' });
});
