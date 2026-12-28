// Checks the graph editor's rules. Run: node tests/own-graph.test.js
'use strict';
const assert = require('assert');
const { parseGraph, prim } = require('../prim.js');
const own = require('../app/own-graph.js');

function check(name, test) {
  test();
  console.log(`PASS  ${name}`);
}

let square = { positions: [], edges: [] };
for (const p of [[100, 100], [300, 100], [300, 300], [100, 300]]) square = own.addVertex(square, p);
for (const [u, v, w] of [[0, 1, 4], [2, 1, 1], [2, 3, '2'], [3, 0, 3], [0, 2, 9]]) square = own.addEdge(square, u, v, w);

check('a built graph runs through parseGraph() and prim()', () => {
  assert.strictEqual(prim(parseGraph(own.toCourseFormat(square))).weight, 6);
});

check('changing a cost changes the MST', () => {
  assert.strictEqual(prim(parseGraph(own.toCourseFormat(own.setCost(square, 4, -5)))).weight, -2);
});

check('removing a vertex removes its edges and renumbers the rest', () => {
  const smaller = own.removeVertex(square, 1);
  assert.deepStrictEqual(smaller.edges, [[1, 2, 2], [0, 2, 3], [0, 1, 9]]);
  assert.deepStrictEqual(smaller.positions, [[100, 100], [300, 300], [100, 300]]);
  parseGraph(own.toCourseFormat(smaller));
});

check('removing an edge can disconnect the graph', () => {
  let g = own.removeEdge(square, 4);
  g = own.removeEdge(own.removeEdge(g, 0), 2); // only 1-2 and 2-3 are left
  const result = prim(parseGraph(own.toCourseFormat(g)));
  assert.deepStrictEqual([result.weight, result.connected], [3, false]);
});

check('bad input is refused with a message', () => {
  assert.throws(() => own.addEdge(square, 1, 1, 3), /two different/);
  assert.throws(() => own.addEdge(square, 1, 0, 3), /already joined/);
  for (const bad of ['', 'x', 1.5, 1000]) assert.throws(() => own.setCost(square, 0, bad), /whole number/);
  assert.throws(() => own.addVertex(square, [110, 100]), /too close/);
});

check('a vertex may not be moved onto another one', () => {
  assert.ok(!own.isFree(square, [300, 110], 0));
  assert.ok(own.isFree(square, [110, 110], 0));
});

check('the add button finds a free place up to the limit', () => {
  let g = { positions: [], edges: [] };
  for (let i = 0; i < own.OWN_LIMITS.vertices; i++) g = own.addVertex(g, own.freePlace(g));
  assert.throws(() => own.addVertex(g, own.freePlace(g)), /room for 12/);
  // A layout that blocks the whole tidy grid.
  let blocked = { positions: [], edges: [] };
  for (const y of [100, 200, 300]) for (const x of [130, 330, 530]) blocked = own.addVertex(blocked, [x, y]);
  own.addVertex(blocked, own.freePlace(blocked));
});
