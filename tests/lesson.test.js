// Checks the facts and answers used by the tutorial cards. Run: node tests/lesson.test.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { parseGraph, prim } = require('../prim.js');
const { GRAPHS } = require('../app/graphs.js');
const lesson = require('../app/lesson.js');
const { recordSteps } = require('../app/recorder.js');

const towns = parseGraph(GRAPHS.towns.text);
const campus = parseGraph(GRAPHS.campus.text);
const cards = lesson.buildCards();
const card = (title) => cards.find((c) => c.title.includes(title));
const ids = (graph, pairs) => pairs.map(([a, b]) => lesson.findEdge(graph, a, b));

function check(name, test) {
  test();
  console.log(`PASS  ${name}`);
}

check('the towns graph in the app is T2', () => {
  const file = fs.readFileSync(path.join(__dirname, 'T2.txt'), 'utf8');
  assert.deepStrictEqual(towns, parseGraph(file));
});

check('number of spanning trees agrees with known formulas', () => {
  // Cayley: a complete graph has n^(n-2) spanning trees; the card uses n = 10.
  for (const n of [3, 4, 5]) {
    const edges = [];
    for (let u = 0; u < n; u++) for (let v = u + 1; v < n; v++) edges.push(`${u} ${v} 1`);
    const complete = parseGraph(`${n} ${edges.length}\n${edges.join('\n')}`);
    assert.strictEqual(lesson.countSpanningTrees(complete), n ** (n - 2));
  }
  assert.strictEqual(10 ** 8, 100000000);
  // The towns graph is three triangles in a row (a fan): 21 trees.
  assert.strictEqual(lesson.countSpanningTrees(towns), 21);
});

check('the example edges on the cards are what the text says', () => {
  assert.ok(lesson.examineEdges(towns, card('cycle wastes').cycle).hasCycle);
  assert.ok(lesson.examineEdges(towns, card('A spanning tree').chosen).spanning);
  const no = lesson.examineEdges(towns, card('is it a spanning').chosen);
  assert.ok(no.hasCycle);
  assert.deepStrictEqual(no.unreached, [4]);
});

check('the wrong rule goes 0, 1, 2, 3, 4 and costs more than Prim', () => {
  const wrong = lesson.nearestFromLast(towns, 0);
  assert.deepStrictEqual(wrong, ids(towns, [[0, 1], [1, 2], [2, 3], [3, 4]]));
  assert.strictEqual(lesson.examineEdges(towns, wrong).cost, 19);
  assert.strictEqual(prim(towns, 0).weight, 17);
});

check('network check: empty, cycle, unfinished, finished', () => {
  const judge = (pairs) => lesson.judgeNetwork(towns, ids(towns, pairs));
  assert.strictEqual(judge([]).ok, false);
  assert.match(judge([[0, 1], [1, 2], [0, 2]]).text, /cycle/);
  assert.match(judge([[0, 1], [1, 2]]).text, /cannot reach 3 and 4/);
  assert.strictEqual(judge([[0, 1], [1, 2], [2, 3], [2, 4]]).cost, 17);
});

check('next-edge check accepts only 0–1 and explains each wrong pick', () => {
  const { judge } = card('choose the next edge').check;
  const answer = (a, b) => judge(ids(campus, [[a, b]]));
  const right = campus.edges.filter(([u, v]) => answer(u, v).ok);
  assert.deepStrictEqual(right, [[0, 1, 4]]);
  assert.match(answer(1, 2).text, /wrong rule/);
  assert.match(answer(0, 2).text, /both ends/);
  assert.match(answer(5, 6).text, /does not touch/);
  assert.match(answer(2, 4).text, /cheaper edge/);
});

check('reading check: neighbours of vertex 1', () => {
  const { judge } = card('read the graph').check;
  assert.ok(judge([3, 0, 2]).ok);
  for (const wrong of [[], [0, 2], [0, 2, 3, 4], [1, 0, 2, 3]]) assert.ok(!judge(wrong).ok);
});

check('stages 5 and 6 show the moments their text describes', () => {
  const old = card('Old pairs').frame;
  assert.deepStrictEqual(old.queue, [[2, 4], [7, 4], [9, 5]]);
  assert.match(card('Old pairs').text.join(' '), /falls from 7 to 2/);
  assert.match(card('Remember the cheapest').text.join(' '), /0–1 with cost 4 and 2–1 with cost 5\. Its key is the smaller one, 4/);
  const late = card('too late').frame;
  assert.deepStrictEqual([late.k, late.u, late.inTree[4]], [7, 4, true]);
  const last = card('last pairs').frame;
  assert.ok(last.inTree.every(Boolean));
  assert.deepStrictEqual(last.queue, [[9, 5], [10, 6]]);
  // "Vertex 4 joins next" and its edge to 5 lowers the key from 9 to 8.
  const { frames } = recordSteps(campus, 0);
  assert.strictEqual(frames[frames.findIndex((f) => f.type === 'look' && f.u === 3) + 1].u, 4);
  assert.match(card('key gets smaller').text[0], /costs 8, and 5’s key is 9/);
});

check('the code card shows the real loop, with its four parts in order', () => {
  const loop = lesson.mainLoop();
  assert.match(loop[0].text, /^while/);
  assert.strictEqual(loop.at(-1).text, '}');
  assert.deepStrictEqual(loop.filter((l) => l.first).map((l) => l.part), [1, 2, 3, 4]);
  const source = prim.toString();
  for (const { text } of loop) assert.ok(source.includes(text.trim()));
});

check('without the stale check, each old pair adds one extra edge', () => {
  const broken = prim.toString().replace(/if \(inTree\[u\]\) \{[\s\S]*?continue;\s*\}/, '');
  assert.notStrictEqual(broken, prim.toString());
  const { MinHeap } = require('../prim.js');
  const run = new Function('MinHeap', `return ${broken}`)(MinHeap);
  const stale = recordSteps(campus, 0).frames.filter((f) => f.type === 'stale').length;
  assert.strictEqual(run(campus).treeEdges.length, campus.n - 1 + stale);
  assert.match(card('too late').text[2], new RegExp(`${stale} old pairs .* ${stale} extra edges`));
});

check('every stage ends with a check, and each choice has one right answer', () => {
  lesson.STAGES.forEach((_, stage) => {
    assert.ok(cards.filter((c) => c.stage === stage).at(-1).check, `stage ${stage + 1}`);
  });
  for (const { check: c } of cards) {
    if (c && c.type === 'choice') assert.strictEqual(c.options.filter((o) => o.ok).length, 1);
  }
});
