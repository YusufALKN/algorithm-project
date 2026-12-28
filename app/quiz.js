// Test yourself: the state after the learner's picks, and feedback for the next pick.
'use strict';

const quizDeps = typeof module !== 'undefined'
  ? { ...require('../prim.js'), ...require('./recorder.js') }
  : { makeGraph, recordSteps };

// The state of prim() after the vertices in `order` joined the tree, in that order.
// With equal keys more than one pick is correct, but prim() always takes the smaller number.
// So we renumber the vertices in the learner's order, run prim(), and translate back.
function stateAfter(graph, order) {
  const rest = Array.from({ length: graph.n }, (_, v) => v).filter((v) => !order.includes(v));
  const original = [...order, ...rest];
  const renumbered = new Array(graph.n);
  original.forEach((v, i) => { renumbered[v] = i; });

  const twin = quizDeps.makeGraph(graph.n,
    graph.edges.map(([u, v, w]) => [renumbered[u], renumbered[v], w]));
  const frame = quizDeps.recordSteps(twin, 0).frames
    .filter((f) => f.type === 'look')[order.length - 1];
  return {
    u: order[order.length - 1],
    inTree: renumbered.map((i) => frame.inTree[i]),
    key: renumbered.map((i) => frame.key[i]),
    parent: renumbered.map((i) => (frame.parent[i] === -1 ? -1 : original[frame.parent[i]])),
    treeEdges: frame.treeEdges.map(([a, b, w]) => [original[a], original[b], w]),
    weight: frame.weight,
  };
}

function judgePick(graph, state, v) {
  const { inTree, key, parent, u: last } = state;
  if (inTree[v]) {
    return { ok: false, text: `Vertex ${v} is already in the tree. Choose a vertex outside it.` };
  }
  if (key[v] === Infinity) {
    return { ok: false, text: `No edge joins vertex ${v} to the tree yet, so its key is still ∞.` };
  }
  const outside = key.flatMap((k, x) => (inTree[x] ? [] : [x]));
  const smallest = Math.min(...outside.map((x) => key[x]));
  if (key[v] === smallest) {
    const equal = outside.filter((x) => x !== v && key[x] === smallest);
    return {
      ok: true,
      text: `Yes. ${parent[v]}–${v} costs ${key[v]}, and no edge that leaves the tree is cheaper.` +
        (equal.length ? ` ${equal.join(' and ')} would be correct too, with the same key.` : ''),
    };
  }
  const fromLast = graph.adj[last].filter(([x]) => !inTree[x]);
  const nearest = Math.min(...fromLast.map(([, w]) => w));
  if (fromLast.some(([x, w]) => x === v && w === nearest)) {
    return {
      ok: false,
      text: `Vertex ${v} is the nearest neighbour of ${last}, the vertex added last. That is the wrong rule: ` +
        'look at the edges of every vertex in the tree. One of them is cheaper.',
    };
  }
  return {
    ok: false,
    text: `The cheapest edge from the tree to ${v} is ${parent[v]}–${v}, with cost ${key[v]}. ` +
      'Another edge that leaves the tree costs less.',
  };
}

if (typeof module !== 'undefined') module.exports = { stateAfter, judgePick };
