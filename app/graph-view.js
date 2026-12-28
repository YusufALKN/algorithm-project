// Draws the state of Prim's algorithm: the graph with tree, candidates and keys, and the queue.
'use strict';

// options.hideHints leaves out keys and candidates; options.onPick makes the vertices clickable.
function drawFrame(svg, graph, positions, frame, { hideHints = false, onPick = null } = {}) {
  const isPair = (a, b, u, v) => (a === u && b === v) || (a === v && b === u);
  const costs = [];
  svg.replaceChildren();

  for (const [u, v, w] of graph.edges) {
    const [x1, y1] = positions[u];
    const [x2, y2] = positions[v];
    let kind = '';
    if (frame.treeEdges.some(([a, b]) => isPair(a, b, u, v))) kind = 'tree';
    else if (!hideHints && frame.inTree[u] !== frame.inTree[v]) {
      const [inside, outside] = frame.inTree[u] ? [u, v] : [v, u];
      kind = frame.parent[outside] === inside ? 'best' : 'leaving';
    }
    svg.append(svgNode('line', { class: `edge ${kind}`, x1, y1, x2, y2 }));
    costs.push(svgNode('text', { class: 'cost', x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, w));
  }
  svg.append(...costs);

  positions.forEach(([x, y, side = 'above'], v) => {
    const inTree = frame.inTree[v];
    const group = svgNode('g', { class: `vertex ${inTree ? 'in-tree' : ''} ${frame.u === v ? 'current' : ''}` });
    group.append(
      svgNode('circle', { class: 'ring', cx: x, cy: y, r: 28 }),
      svgNode('circle', { cx: x, cy: y, r: 22 }),
      svgNode('text', { x, y }, v));
    if (!inTree && !hideHints) {
      const key = frame.key[v] === Infinity ? '∞' : frame.key[v];
      group.append(svgNode('text', { class: 'key-label', x, y: y + (side === 'above' ? -42 : 42) }, `key ${key}`));
    }
    if (onPick) {
      makeClickable(group, `Vertex ${v}${inTree ? ', in the tree' : ''}`, inTree, () => onPick(v));
      group.dataset.pick = v;
    }
    svg.append(group);
  });

  const edges = graph.edges.map(([u, v, w]) => `${u} to ${v} costs ${w}`).join(', ') || 'none';
  const tree = frame.treeEdges.map(([a, b]) => `${a} to ${b}`).join(', ') || 'none';
  svg.setAttribute('aria-label', `Graph. Edges: ${edges}. Tree edges: ${tree}.`);
}

// Lists the pairs in the order they will leave, and marks the old ones.
function drawQueue(takenLine, list, frame) {
  const taken = frame.type === 'take' || frame.type === 'stale';
  takenLine.textContent = taken ? `Just taken out: (${frame.k}, ${frame.u})` : '';
  list.replaceChildren(...frame.queue.map(([k, v], i) => {
    const old = frame.inTree[v] || k > frame.key[v];
    const item = htmlNode('li', old ? 'old' : '', '');
    item.append(htmlNode('span', 'pair', `(${k}, ${v})`));
    const tag = [i === 0 ? 'next out' : '', old ? 'old' : ''].filter(Boolean).join(', ');
    if (tag) item.append(htmlNode('span', 'tag', tag));
    return item;
  }));
  if (frame.queue.length === 0) list.append(htmlNode('li', '', 'empty'));
}
