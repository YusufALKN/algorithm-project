// Step recorder: runs the real prim() once and turns its events into frames for the screen.
// It never decides anything about the tree itself; every value comes from prim().
'use strict';

const runPrim = typeof module !== 'undefined' ? require('../prim.js').prim : prim;

// One frame per learner step. frame.type is one of:
//   start  the root gets key 0 and enters the queue
//   take   the smallest pair leaves the queue and its vertex joins the tree
//   look   the edges of the new vertex are checked and keys may drop
//   stale  an old pair leaves the queue and is skipped
//   done   the queue is empty and every vertex is in a tree
function recordSteps(graph, start = 0) {
  const frames = [];
  let look = null;    // the 'look' frame being filled while update events arrive
  let updates = [];   // update events since the last 'add'
  let last = null;    // the newest snapshot

  const snapshot = (state) => ({
    inTree: [...state.inTree],
    key: [...state.key],
    parent: [...state.parent],
    treeEdges: state.treeEdges.map((edge) => [...edge]),
    // Shown in the order the pairs will leave the queue, not in heap array order.
    queue: [...state.queue].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    weight: state.weight,
  });

  const finishLook = () => {
    if (!look) return;
    look.checks = describeChecks(graph.adj[look.u], look.keyBefore, look.inTree, updates);
    frames.push(look);
    look = null;
    updates = [];
  };

  const result = runPrim(graph, start, (event, state) => {
    if (event.type === 'pop' || event.type === 'start') finishLook();
    const now = snapshot(state);
    last = now;
    if (event.type === 'start') {
      frames.push({ type: 'start', u: event.u, first: frames.length === 0, ...now });
    } else if (event.type === 'stale') {
      frames.push({ type: 'stale', u: event.u, k: event.k, ...now });
    } else if (event.type === 'add') {
      frames.push({ type: 'take', u: event.u, k: event.k, ...now });
      look = { type: 'look', u: event.u, keyBefore: now.key, ...now };
    } else if (event.type === 'update') {
      updates.push(event);
      Object.assign(look, now);
    }
  });
  finishLook();
  frames.push({ type: 'done', connected: result.connected, ...last });
  return { frames, result };
}

// What happened to each edge of the new vertex, in the order prim() looked at them.
function describeChecks(neighbours, keyBefore, inTree, updates) {
  const key = [...keyBefore];
  let next = 0;
  return neighbours.map(([v, w]) => {
    const oldKey = key[v];
    const update = updates[next];
    if (update && update.v === v && update.k === w) {
      next++;
      key[v] = w;
      return { v, w, oldKey, outcome: 'cheaper' };
    }
    return { v, w, oldKey, outcome: inTree[v] ? 'in tree' : 'not cheaper' };
  });
}

// The source of prim() as it is running now, without the lines that only report to the screen.
function primCodeLines() {
  return runPrim.toString()
    .replace(/\r\n/g, '\n')
    .replace(/^ *const step = [\s\S]*?^ *};\n/m, '')
    .split('\n')
    .filter((line) => !/^\s*step\(/.test(line));
}

// The pieces of code that run in a frame. Each piece must match exactly one line of prim().
function codeForFrame(frame) {
  const pop = 'const [k, u] = pq.pop()';
  const isStale = 'if (inTree[u])';
  switch (frame.type) {
    case 'start':
      return [frame.first ? 'grow(start);' : 'grow(v);',
        'components++', 'key[root] = 0', 'pq.push([0, root])'];
    case 'take':
      return [pop, isStale, 'inTree[u] = true', 'if (parent[u] !== -1)',
        ...(frame.parent[frame.u] === -1 ? [] : ['weight += k', 'treeEdges.push('])];
    case 'look':
      return ['for (const [v, w] of adj[u])',
        ...(frame.checks.length ? ['if (!inTree[v] && w < key[v])'] : []),
        ...(frame.checks.some((c) => c.outcome === 'cheaper')
          ? ['key[v] = w;', 'parent[v] = u;', 'pq.push([w, v])'] : [])];
    case 'stale':
      return [pop, isStale, 'continue;'];
    default:
      return ['return { weight'];
  }
}

if (typeof module !== 'undefined') {
  module.exports = { recordSteps, primCodeLines, codeForFrame };
}
