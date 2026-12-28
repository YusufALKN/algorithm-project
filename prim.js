// Prim core: no user interface code in this file.
// Command line: node prim.js tests/T1.txt
// Browser:      <script src="prim.js"></script>, then call parseGraph and prim.
'use strict';

// Min-heap of [key, vertex] pairs. Equal keys: the smaller vertex comes out first.
class MinHeap {
  constructor() {
    this.items = [];
  }

  get size() {
    return this.items.length;
  }

  static less(a, b) {
    return a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  }

  push(pair) {
    const items = this.items;
    let i = items.length;
    items.push(pair);
    // Move up while the new pair is smaller than its parent.
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!MinHeap.less(pair, items[parent])) break;
      items[i] = items[parent];
      i = parent;
    }
    items[i] = pair;
  }

  pop() {
    const items = this.items;
    const top = items[0];
    const last = items.pop();
    if (items.length > 0) {
      // Put the last pair at the root and move it down to its place.
      let i = 0;
      while (true) {
        let child = 2 * i + 1;
        if (child >= items.length) break;
        if (child + 1 < items.length && MinHeap.less(items[child + 1], items[child])) child++;
        if (!MinHeap.less(items[child], last)) break;
        items[i] = items[child];
        i = child;
      }
      items[i] = last;
    }
    return top;
  }
}

// Builds adjacency lists: adj[u] holds a [v, w] pair for every edge u-v of weight w.
function makeGraph(n, edges) {
  const adj = Array.from({ length: n }, () => []);
  for (const [u, v, w] of edges) {
    adj[u].push([v, w]);
    adj[v].push([u, w]);
  }
  return { n, edges, adj };
}

// Reads the course format: "n m", then m lines "u v w".
function parseGraph(text) {
  const numbers = text.trim().split(/\s+/).map(Number);
  const [n, m] = numbers;
  if (!Number.isInteger(n) || n < 1 || !Number.isInteger(m) || m < 0) {
    throw new Error('The first line must be "n m" with n >= 1 and m >= 0');
  }
  if (numbers.length !== 2 + 3 * m) {
    throw new Error(`Expected ${m} edges of the form "u v w"`);
  }
  const edges = [];
  for (let i = 2; i < numbers.length; i += 3) {
    const [u, v, w] = [numbers[i], numbers[i + 1], numbers[i + 2]];
    const isVertex = (x) => Number.isInteger(x) && x >= 0 && x < n;
    if (!isVertex(u) || !isVertex(v) || !Number.isFinite(w)) {
      throw new Error(`Bad edge "${u} ${v} ${w}"`);
    }
    edges.push([u, v, w]);
  }
  return makeGraph(n, edges);
}

// Prim's algorithm with a priority queue and stale entries.
// If the graph is not connected, it grows one tree per component.
//
// onStep(event, state) is optional and is how the user interface sees each step.
// event.type is 'start', 'pop', 'stale', 'add' or 'update'. state holds the live
// arrays, so a caller that wants to keep a step must copy them.
function prim({ n, adj }, start = 0, onStep = null) {
  const inTree = new Array(n).fill(false);
  const key = new Array(n).fill(Infinity); // cheapest known edge from the tree to v
  const parent = new Array(n).fill(-1);    // the tree end of that edge
  const treeEdges = [];
  const pq = new MinHeap();
  let weight = 0;
  let components = 0;
  const step = (event) => {
    if (onStep) onStep(event, { inTree, key, parent, treeEdges, queue: pq.items, weight });
  };

  const grow = (root) => {
    components++;
    key[root] = 0;
    pq.push([0, root]);
    step({ type: 'start', u: root });

    while (pq.size > 0) {
      const [k, u] = pq.pop();
      step({ type: 'pop', u, k });
      if (inTree[u]) { // stale entry: u already joined with a smaller key
        step({ type: 'stale', u, k });
        continue;
      }

      inTree[u] = true;
      if (parent[u] !== -1) { // the root joins without an edge
        weight += k;
        treeEdges.push([parent[u], u, k]);
      }
      step({ type: 'add', u, k });

      for (const [v, w] of adj[u]) {
        if (!inTree[v] && w < key[v]) {
          key[v] = w;
          parent[v] = u;
          pq.push([w, v]); // the old pair of v stays in the queue as a stale entry
          step({ type: 'update', u, v, k: w });
        }
      }
    }
  };

  grow(start);
  for (let v = 0; v < n; v++) {
    if (!inTree[v]) grow(v);
  }
  return { weight, treeEdges, connected: components === 1 };
}

function formatResult({ weight, treeEdges, connected }) {
  return `weight ${weight}  edges ${treeEdges.length}  connected ${connected ? 'yes' : 'no'}`;
}

// Node only: export for tests, and run the test mode when called from the command line.
if (typeof module !== 'undefined') {
  module.exports = { MinHeap, makeGraph, parseGraph, prim, formatResult };

  if (require.main === module) {
    const file = process.argv[2];
    if (!file) {
      console.error('Usage: node prim.js <graph file>');
      process.exit(1);
    }
    try {
      const text = require('fs').readFileSync(file, 'utf8');
      console.log(formatResult(prim(parseGraph(text), 0)));
    } catch (error) {
      console.error(`Error: ${error.message}`);
      process.exit(1);
    }
  }
}
