// Checks Test yourself: states and feedback. Run: node tests/quiz.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { parseGraph, prim } = require('../prim.js');
const { stateAfter, judgePick } = require('../app/quiz.js');

const load = (name) => parseGraph(fs.readFileSync(path.join(__dirname, `${name}.txt`), 'utf8'));

function check(name, test) {
  test();
  console.log(`PASS  ${name}`);
}

// Follows every correct pick, so every way to break ties is tried.
function playAll(graph, order, finish) {
  const state = stateAfter(graph, order);
  assert.deepStrictEqual(state.inTree.flatMap((t, v) => (t ? [v] : [])), [...order].sort((a, b) => a - b));
  if (order.length === graph.n) { finish(state, order); return; }
  let correct = 0;
  for (let v = 0; v < graph.n; v++) {
    const cheapest = Math.min(...graph.edges
      .filter(([a, b]) => state.inTree[a] !== state.inTree[b]).map(([, , w]) => w));
    const joins = graph.adj[v].some(([x, w]) => state.inTree[x] && w === cheapest);
    const { ok } = judgePick(graph, state, v);
    assert.strictEqual(ok, !state.inTree[v] && joins);
    if (ok) { correct++; playAll(graph, [...order, v], finish); }
  }
  assert.ok(correct > 0);
}

for (const name of ['T1', 'T2', 'T4', 'T7', 'T8']) {
  check(`${name}: every sequence of accepted picks ends at the MST cost`, () => {
    const graph = load(name);
    let games = 0;
    for (let start = 0; start < graph.n; start++) {
      playAll(graph, [start], (state) => {
        games++;
        assert.strictEqual(state.weight, prim(graph, 0).weight);
        assert.strictEqual(state.treeEdges.length, graph.n - 1);
      });
    }
    if (name === 'T7') assert.ok(games > graph.n, 'equal keys allow more than one order');
  });
}

check('T1: each kind of wrong pick gets its own explanation', () => {
  const graph = load('T1');
  const say = (order, v) => judgePick(graph, stateAfter(graph, order), v).text;
  assert.match(say([0, 2], 0), /already in the tree/);
  assert.match(say([0, 2], 6), /still ∞/);
  assert.match(say([0, 2], 4), /2–4, with cost 7/);
  assert.match(say([0, 2, 1, 3, 4], 6), /4–6, with cost 10/);
  assert.match(say([0], 1), /0–1, with cost 4/);
});

check('the wrong rule is named when the learner follows it', () => {
  // 0-1 (1), then the last vertex 1 offers 1-2 (5), but 0-3 (2) leaves the tree for less.
  const graph = parseGraph('4 4 0 1 1 1 2 5 0 3 2 2 3 9');
  assert.match(judgePick(graph, stateAfter(graph, [0, 1]), 2).text, /wrong rule/);
  assert.ok(judgePick(graph, stateAfter(graph, [0, 1]), 3).ok);
});
