// The tutorial: graph facts and the cards for the six stages. No drawing code here.
// Costs and answers are computed from the graphs and from prim(), never typed in.
'use strict';

const lessonDeps = typeof module !== 'undefined'
  ? { ...require('../prim.js'), ...require('./graphs.js'), ...require('./recorder.js') }
  : { prim, parseGraph, GRAPHS, recordSteps, primCodeLines };

const edgeLabel = (u, v) => `${u}–${v}`;

function findEdge(graph, a, b) {
  return graph.edges.findIndex(([u, v]) => (u === a && v === b) || (u === b && v === a));
}

// Describes a set of chosen edges (indexes into graph.edges).
function examineEdges(graph, chosen) {
  const group = Array.from({ length: graph.n }, (_, v) => v);
  let cost = 0;
  let hasCycle = false;
  for (const index of chosen) {
    const [u, v, w] = graph.edges[index];
    cost += w;
    const [from, to] = [group[u], group[v]];
    if (from === to) hasCycle = true;
    else group.forEach((g, x) => { if (g === from) group[x] = to; });
  }
  const unreached = group.flatMap((g, v) => (g === group[0] ? [] : [v]));
  return { cost, hasCycle, unreached, spanning: !hasCycle && unreached.length === 0 };
}

// Tries every set of n - 1 edges, so use it on small graphs only.
function countSpanningTrees(graph) {
  let count = 0;
  const choose = (next, chosen) => {
    if (chosen.length === graph.n - 1) {
      if (examineEdges(graph, chosen).spanning) count++;
      return;
    }
    for (let i = next; i < graph.edges.length; i++) choose(i + 1, [...chosen, i]);
  };
  choose(0, []);
  return count;
}

// The WRONG rule: always continue from the vertex added last.
function nearestFromLast(graph, start) {
  const visited = new Set([start]);
  const chosen = [];
  let last = start;
  while (visited.size < graph.n) {
    const options = graph.adj[last].filter(([v]) => !visited.has(v)).sort((a, b) => a[1] - b[1]);
    if (options.length === 0) break; // dead end
    const [v] = options[0];
    chosen.push(findEdge(graph, last, v));
    visited.add(v);
    last = v;
  }
  return chosen;
}

// The tree prim() has after it added `count` edges.
function primSoFar(graph, count) {
  const edges = lessonDeps.prim(graph, 0).treeEdges.slice(0, count);
  const inside = [0, ...edges.map(([, v]) => v)];
  const leaving = graph.edges.flatMap(([u, v], i) => (inside.includes(u) !== inside.includes(v) ? [i] : []));
  leaving.sort((a, b) => graph.edges[a][2] - graph.edges[b][2]);
  return { chosen: edges.map(([u, v]) => findEdge(graph, u, v)), inside, leaving };
}

// Feedback for a network built by the learner.
function judgeNetwork(graph, chosen) {
  const { cost, hasCycle, unreached, spanning } = examineEdges(graph, chosen);
  if (chosen.length === 0) return { ok: false, text: 'Nothing is chosen yet. Click a line to lay a cable there.' };
  if (hasCycle) {
    return { ok: false, text: 'Your cables form a cycle. Remove one edge of the loop: every town in it stays connected, and you pay less.' };
  }
  if (!spanning) {
    return { ok: false, text: `No cycle, good. But vertex 0 cannot reach ${unreached.join(' and ')} yet. Add more edges.` };
  }
  return { ok: true, cost, text: `This is a spanning tree and it costs ${cost}. Is there a cheaper one? Change it and check again, or go on.` };
}

// Feedback for picking the next edge of Prim's algorithm.
function judgeNextEdge(graph, { inside, leaving }, index) {
  const [u, v, w] = graph.edges[index];
  const name = edgeLabel(u, v);
  const best = graph.edges[leaving[0]][2];
  const last = inside[inside.length - 1];
  if (inside.includes(u) && inside.includes(v)) {
    return { ok: false, text: `${name} has both ends in the tree. Adding it would only make a cycle.` };
  }
  if (!inside.includes(u) && !inside.includes(v)) {
    return { ok: false, text: `${name} does not touch the tree. Prim grows one tree, so one end must already be inside.` };
  }
  if (w === best) {
    return { ok: true, text: `Yes. ${name} costs ${w}, the least of all edges that leave the tree.` };
  }
  const cheapestFromLast = Math.min(...graph.adj[last].filter(([x]) => !inside.includes(x)).map(([, c]) => c));
  if ((u === last || v === last) && w === cheapestFromLast) {
    return { ok: false, text: `${name} is the cheapest edge from vertex ${last}, the one added last. That is the wrong rule. Look at the edges of every vertex in the tree.` };
  }
  return { ok: false, text: `${name} leaves the tree, but it costs ${w}. There is a cheaper edge that leaves the tree.` };
}

const STAGES = ['Graphs', 'Weights and trees', 'The cheapest network', 'Prim’s idea', 'Step by step', 'From idea to program'];

// The main loop of prim(), cut from its running source. Each line gets the number of the
// part it belongs to: 1 take the smallest, 2 skip old pairs, 3 join the tree, 4 check edges.
function mainLoop() {
  const starts = ['pq.pop()', 'if (inTree[u])', 'inTree[u] = true', 'for (const [v, w] of adj[u])'];
  const lines = lessonDeps.primCodeLines();
  const from = lines.findIndex((line) => line.includes('while (pq.size > 0)'));
  const indent = lines[from].search(/\S/);
  const length = lines.slice(from).findIndex((line) => line === `${' '.repeat(indent)}}`) + 1;
  let part = 0;
  return lines.slice(from, from + length).map((line, i) => {
    const begins = starts.findIndex((piece) => line.includes(piece));
    if (begins !== -1) part = begins + 1;
    const inPart = i > 0 && i < length - 1 && line.trim() !== '';
    return { text: line.slice(indent), part: inPart ? part : 0, first: begins !== -1 };
  });
}

function buildCards() {
  const towns = lessonDeps.parseGraph(lessonDeps.GRAPHS.towns.text);
  const campus = lessonDeps.parseGraph(lessonDeps.GRAPHS.campus.text);
  const id = (a, b) => findEdge(towns, a, b);
  const w = (a, b) => towns.edges[id(a, b)][2];
  const need = towns.n - 1;

  const cycle = [id(0, 1), id(1, 2), id(0, 2)];
  const someTree = [id(0, 2), id(1, 2), id(1, 3), id(3, 4)];
  const notATree = [...cycle, id(2, 3)];
  const best = lessonDeps.prim(towns, 0).weight;
  const first = primSoFar(towns, 0);
  const second = primSoFar(towns, 1);
  const wrong = nearestFromLast(towns, 0);
  const quiz = primSoFar(campus, 1);
  const neighbours = towns.adj[1].map(([v]) => v).sort();

  // Moments of the run on the campus graph that stages 5 and 6 talk about.
  const { frames } = lessonDeps.recordSteps(campus, 0);
  const after = (v) => frames.find((f) => f.type === 'look' && f.u === v);
  const stale = frames.filter((f) => f.type === 'stale');
  const change = (v, x) => after(v).checks.find((c) => c.v === x);
  const allIn = after(6);
  const pairs = (queue) => queue.map(([k, v]) => `(${k}, ${v})`).join(' and ');

  return [
    {
      stage: 0, title: 'Five towns, seven roads', picture: true,
      text: ['Hello, I am Ada. I bring internet cables to small towns.',
        'These five towns need one network. A cable can only follow a road.'],
    },
    {
      stage: 0, title: 'The map becomes a graph',
      text: ['I replace each town with a point and give it a number. A point is called a vertex (plural: vertices).',
        'Each road becomes a line between two points. A line is called an edge.',
        'Vertices and edges together are a graph. Only one thing matters: which points are joined.'],
    },
    {
      stage: 0, title: 'Your turn: read the graph',
      text: ['Click every vertex that is joined to vertex 1 by an edge. Then press Check.'],
      check: {
        type: 'vertices',
        judge: (chosen) => {
          if (chosen.length === 0) return { ok: false, text: 'Nothing is chosen yet. Click the vertices at the other end of 1’s edges.' };
          if (chosen.includes(1)) return { ok: false, text: 'Vertex 1 is where we start. Choose only the vertices at the other end of its edges.' };
          const extra = chosen.filter((v) => !neighbours.includes(v));
          if (extra.length) return { ok: false, text: `There is no edge between 1 and ${extra.join(' or ')}. Follow the lines that touch vertex 1.` };
          const missing = neighbours.length - chosen.length;
          if (missing) return { ok: false, text: `Right so far, but ${missing} more ${missing === 1 ? 'vertex is' : 'vertices are'} joined to 1.` };
          return { ok: true, text: `Correct. Vertex 1 has edges to ${neighbours.join(', ')}.` };
        },
      },
    },
    {
      stage: 1, title: 'Every edge has a cost', costs: true, chosen: [id(0, 1), id(1, 2)],
      text: ['The number on an edge is the cost of laying a cable there. It is also called the weight.',
        `Here I chose two edges, drawn as thick lines: ${edgeLabel(0, 1)} and ${edgeLabel(1, 2)}. ` +
        `Together they cost ${w(0, 1)} + ${w(1, 2)} = ${w(0, 1) + w(1, 2)}.`],
    },
    {
      stage: 1, title: 'A cycle wastes money', costs: true, cycle,
      text: ['These three edges make a loop: you can go from 0 to 1, then to 2, and back to 0 on a different road each time. A loop is called a cycle.',
        'Remove any one of them and the three towns are still connected. So in a cycle, one cable is always unnecessary.',
        'This is why you cannot choose some roads later. If cables already connect two towns, one more cable between them only makes a cycle.'],
    },
    {
      stage: 1, title: 'A spanning tree', costs: true, chosen: someTree,
      text: ['A spanning tree connects every vertex and has no cycle.',
        `It always has one edge fewer than vertices: n vertices, n − 1 edges. Here that is ${towns.n} vertices and ${need} edges.`,
        'Why? Begin with one vertex. Each new edge brings in exactly one new vertex, so the other n − 1 vertices need n − 1 edges.'],
    },
    {
      stage: 1, title: 'Your turn: is it a spanning tree?', costs: true, chosen: notATree,
      text: [`I chose ${notATree.length} edges for ${towns.n} vertices. Is this a spanning tree?`],
      check: {
        type: 'choice',
        options: [
          { text: `Yes, ${towns.n} vertices need ${need} edges`, ok: false, why: 'The number of edges is right, but that is not enough. Can you travel from 0 to 4 on the thick lines?' },
          { text: 'No, it has a cycle and misses a vertex', ok: true, why: 'Correct. 0, 1 and 2 form a cycle, and vertex 4 is not connected.' },
          { text: `No, it needs ${towns.n} edges`, ok: false, why: `${towns.n} vertices need ${towns.n} − 1 = ${need} edges. The problem is where these edges are.` },
        ],
      },
    },
    {
      stage: 2, title: 'Your turn: find a cheap network', costs: true,
      text: ['Connect all five towns for as little money as you can. Click an edge to add it, and click again to remove it.',
        'Press Check when you have a spanning tree.'],
      check: { type: 'edges', judge: (chosen) => judgeNetwork(towns, chosen) },
    },
    {
      stage: 2, title: 'Why guessing is hard', costs: true, showLearnerTree: true,
      text: (learnerCost) => [
        learnerCost === undefined ? `The cheapest network here costs ${best}.`
          : learnerCost === best ? `Your network costs ${learnerCost}, and no network is cheaper. But how could you be sure?`
            : `Your best network costs ${learnerCost}. The cheapest one costs ${best}.`,
        `Even this small map has ${countSpanningTrees(towns)} different spanning trees. With ten towns and a road between every two, there are 100 million.`,
        'The cheapest one is called a minimum spanning tree, or MST. We need a rule that finds it without trying them all.'],
    },
    {
      stage: 2, title: 'Your turn: what is an MST?', costs: true,
      text: ['Which sentence describes a minimum spanning tree?'],
      check: {
        type: 'choice',
        options: [
          { text: 'The spanning tree with the fewest edges', ok: false, why: 'All spanning trees of a graph have the same number of edges, n − 1. They differ in cost.' },
          { text: 'The shortest route from vertex 0 to each vertex', ok: false, why: 'That is a different problem, called shortest paths. An MST makes the whole network cheap, not each single trip.' },
          { text: 'A spanning tree with the lowest total cost', ok: true, why: 'Correct. It connects everything, has no cycle, and no other spanning tree costs less.' },
        ],
      },
    },
    {
      stage: 3, title: 'Grow one tree', costs: true, inside: first.inside, candidates: first.leaving,
      text: ['Prim’s algorithm starts with one vertex and grows a tree from it. We start at 0.',
        'The dashed edges leave the tree: one end is inside, the other is outside.',
        'The rule: always add the cheapest edge that leaves the tree. ' +
        `Here that is ${edgeLabel(...towns.edges[first.leaving[0]])}, with cost ${towns.edges[first.leaving[0]][2]}.`],
    },
    {
      stage: 3, title: 'Look again after every step', costs: true,
      chosen: second.chosen, inside: second.inside, candidates: second.leaving,
      text: [`Vertex ${second.inside[1]} is in the tree now, so its edges can leave the tree too.`,
        `The cheapest dashed edge is ${edgeLabel(...towns.edges[second.leaving[0]])}, with cost ${towns.edges[second.leaving[0]][2]}. We add it next.`,
        'An edge with both ends inside the tree is never added, because it would make a cycle.',
        'What if two edges share the lowest cost? Choose either one. The tree may look different, but the total cost at the end is the same.'],
    },
    {
      stage: 3, title: 'Why the rule is safe', costs: true,
      chosen: second.chosen, inside: second.inside, candidates: second.leaving,
      text: ['The towns inside must be joined to the towns outside, so every network needs at least one dashed edge.',
        'Suppose a network does not use the cheapest dashed edge. Add that edge: now there is a cycle, and the cycle contains another dashed edge.',
        'Remove that other one. Everything is still connected, and the cost did not go up. So choosing the cheapest is never a mistake.'],
    },
    {
      stage: 3, title: 'A rule that fails', costs: true, chosen: wrong, candidates: [id(2, 4)],
      text: ['A tempting rule: “always go to the nearest neighbour of the vertex I added last.” It goes 0, 1, 2, 3, 4.',
        `At vertex 3 it looks only at 3’s edges and pays ${w(3, 4)} for ${edgeLabel(3, 4)}. It forgets ${edgeLabel(2, 4)}, which costs ${w(2, 4)} and also leaves the tree.`,
        `The wrong rule pays ${examineEdges(towns, wrong).cost}. Prim pays ${best}, because it looks at the edges of the whole tree.`],
    },
    {
      stage: 3, title: 'Your turn: choose the next edge', graph: 'campus', costs: true,
      chosen: quiz.chosen, inside: quiz.inside,
      text: [`A new map. The tree contains ${quiz.inside.join(' and ')}, and ${quiz.inside.at(-1)} was added last.`,
        'Click the edge that Prim’s algorithm adds next.'],
      check: { type: 'edge', judge: ([index]) => judgeNextEdge(campus, quiz, index) },
    },
    {
      stage: 4, title: 'Remember the cheapest edge', graph: 'campus', frame: after(2),
      text: ['Looking at every edge again and again is slow. So for each vertex outside the tree, we remember one number: the cost of its cheapest edge to the tree. This number is its key.',
        `Vertex 1 has two edges to the tree, ${edgeLabel(0, 1)} with cost ${change(0, 1).w} and ${edgeLabel(2, 1)} with cost ${change(2, 1).w}. Its key is the smaller one, ${after(2).key[1]}.`,
        'A key of ∞ means: no edge to the tree yet. The next vertex to join is always the one with the smallest key.'],
    },
    {
      stage: 4, title: 'Watch the whole algorithm', graph: 'campus', frame: after(2),
      links: [['Open Step by step', '#steps']],
      text: ['When a vertex joins the tree, its edges can give its neighbours a smaller key. Then we choose again.',
        'Open the Step by step screen and press Next until it is finished. Watch how the keys change.',
        'Then choose Tutorial at the top. This card will be waiting for you.'],
    },
    {
      stage: 4, title: 'Your turn: run Prim', graph: 'campus',
      text: ['Now you do every step. Start at 0 and click the vertex that joins the tree next, until all are in.',
        'The keys are hidden, so work them out from the edges.'],
      check: { type: 'order', start: 0 },
    },
    {
      stage: 5, title: 'A queue finds the smallest key', graph: 'campus', frame: after(2), showQueue: true,
      text: ['A program needs the smallest key at every step. It uses a priority queue: a waiting list where the smallest always leaves first.',
        'We put pairs into it: (key, vertex). ' +
        `Here (${after(2).queue[0].join(', ')}) means: vertex ${after(2).queue[0][1]} can join for cost ${after(2).queue[0][0]}. It leaves next.`],
    },
    {
      stage: 5, title: 'Old pairs stay behind', graph: 'campus', frame: after(3), showQueue: true,
      text: [`Vertex 3 has joined. Its edge to 4 costs ${change(3, 4).w}, so 4’s key falls from ${change(3, 4).oldKey} to ${change(3, 4).w}.`,
        `The program adds the new pair (${change(3, 4).w}, 4). It does not search for the old pair (${change(3, 4).oldKey}, 4), so that one stays. We call it a stale entry.`,
        'Some programs change the old pair instead. That is called decrease-key, and it needs a queue that knows where every vertex is.'],
    },
    {
      stage: 5, title: 'Skip a pair that is too late', graph: 'campus', frame: stale[0], showQueue: true,
      text: [`Later (${stale[0].k}, ${stale[0].u}) leaves the queue. But vertex ${stale[0].u} is already in the tree, because its newer pair was smaller and left first.`,
        'So the program checks every pair it takes out: is this vertex already in the tree? If yes, it skips the pair.',
        `Without this check, the ${stale.length} old pairs of this graph would add ${stale.length} extra edges.`],
    },
    {
      stage: 5, title: 'The same steps as code', code: mainLoop(),
      text: ['This is the main loop of the program that runs in this app. You already know its four parts:',
        '1. Take the smallest pair out of the queue.',
        '2. If the vertex u is already in the tree, the pair is old: skip it.',
        '3. Otherwise u joins the tree, and its edge and cost are added.',
        '4. Check each edge of u. If it gives an outside vertex v a smaller key, store it and add a new pair.'],
    },
    {
      stage: 5, title: 'Your turn: a key gets smaller', graph: 'campus', frame: after(3), showQueue: true,
      text: [`Vertex 4 joins next. Its edge to 5 costs ${change(4, 5).w}, and 5’s key is ${change(4, 5).oldKey}. What does the program do with the queue?`],
      check: {
        type: 'choice',
        options: [
          { text: `It changes (${change(4, 5).oldKey}, 5) into (${change(4, 5).w}, 5)`, ok: false, why: 'That would be decrease-key. Our program never changes a pair that is already in the queue.' },
          { text: `It adds (${change(4, 5).w}, 5) and leaves (${change(4, 5).oldKey}, 5) there`, ok: true, why: `Correct. (${change(4, 5).w}, 5) leaves first. When (${change(4, 5).oldKey}, 5) comes out later, it is old and will be skipped.` },
          { text: 'Nothing, because 5 is already in the queue', ok: false, why: `Then 5 would join with cost ${change(4, 5).oldKey}, although an edge with cost ${change(4, 5).w} exists.` },
        ],
      },
    },
    {
      stage: 5, title: 'Your turn: the last pairs', graph: 'campus', frame: allIn, showQueue: true,
      text: [`All ${campus.n} vertices are in the tree, but ${pairs(allIn.queue)} are still in the queue. What happens now?`],
      check: {
        type: 'choice',
        options: [
          { text: `It adds ${allIn.queue.length} more edges`, ok: false, why: `The tree already has ${campus.n} − 1 = ${campus.n - 1} edges. Any other edge would make a cycle.` },
          { text: 'The program has made a mistake', ok: false, why: 'No, this is normal. Old pairs stay in the queue until they are taken out.' },
          { text: 'It takes them out, skips them, and stops', ok: true, why: `Correct. Both are old. When the queue is empty, the program ends with a tree of cost ${allIn.weight}. Now try Test yourself or make your own graph.` },
        ],
      },
    },
  ];
}

if (typeof module !== 'undefined') {
  module.exports = {
    STAGES, buildCards, mainLoop, findEdge, examineEdges, countSpanningTrees, nearestFromLast,
    primSoFar, judgeNetwork, judgeNextEdge,
  };
}
