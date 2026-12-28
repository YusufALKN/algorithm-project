// The step-by-step screen: draws one recorded frame at a time.
'use strict';

(() => {
  let name = 'campus';
  let graph;
  let frames;
  const codeLines = primCodeLines();
  let current = 0;

  const $ = (id) => document.getElementById(id);
  const showKey = (k) => (k === Infinity ? '∞' : String(k));
  const edgeName = (a, b) => `${a}–${b}`;

  // Title, text and optional list for a frame.
  function explain(frame) {
    const { u, k } = frame;
    if (frame.type === 'start') {
      return {
        title: `Start at vertex ${u}`,
        text: !frame.first ? `The queue is empty, but vertex ${u} is still outside: no edge joins it to any tree so far. ` +
          'So we start a new tree here, with key 0.' : `The tree is still empty. Vertex ${u} gets key 0 so that it leaves the queue first. ` +
          'Every other key is ∞, because no edge to the tree is known yet.',
      };
    }
    if (frame.type === 'take') {
      const from = frame.parent[u];
      if (from === -1) {
        return { title: `Vertex ${u} joins the tree`, text: 'It is the first vertex of its tree, so it needs no edge.' };
      }
      const tie = frame.queue.some(([key, v]) => key === k && !frame.inTree[v]);
      return {
        title: `Vertex ${u} joins through edge ${edgeName(from, u)}`,
        text: `(${k}, ${u}) is the smallest pair in the queue. That means ${edgeName(from, u)}, with cost ${k}, ` +
          'is the cheapest edge leaving the tree. We add it.' +
          (tie ? ' Another vertex has the same key; we take the smaller number, but either is correct.' : ''),
      };
    }
    if (frame.type === 'look') {
      const lines = frame.checks.map(({ v, w, oldKey, outcome }) => {
        const edge = `${edgeName(u, v)} costs ${w}:`;
        if (outcome === 'in tree') return `${edge} ${v} is already in the tree, so we skip it.`;
        if (outcome === 'not cheaper') return `${edge} not cheaper than ${v}'s key ${showKey(oldKey)}, so nothing changes.`;
        return `${edge} cheaper than ${showKey(oldKey)}, so ${v}'s key becomes ${w}.`;
      });
      return { title: `Check the edges of vertex ${u}`, text: 'Can the new vertex reach an outside vertex more cheaply?', lines };
    }
    if (frame.type === 'stale') {
      return {
        title: `Skip the old pair (${k}, ${u})`,
        text: `Vertex ${u} is already in the tree. This pair was left behind when a cheaper edge to ${u} was found, ` +
          'so we throw it away.',
      };
    }
    if (!frame.connected) {
      return {
        title: `Finished: the trees cost ${frame.weight}`,
        text: 'This graph is not connected, so no spanning tree exists. Prim built the cheapest tree for each separate part.',
      };
    }
    if (graph.n === 1) {
      return { title: 'Finished: the tree costs 0', text: 'The queue is empty. A single vertex is already a spanning tree, with no edges.' };
    }
    return {
      title: `Finished: the network costs ${frame.weight}`,
      text: `The queue is empty. All ${graph.n} vertices are connected by ${frame.treeEdges.length} edges, ` +
        'and no other spanning tree is cheaper.',
    };
  }

  function drawState(frame) {
    const changed = new Map((frame.checks || [])
      .filter((c) => c.outcome === 'cheaper').map((c) => [c.v, c.oldKey]));

    $('keys').replaceChildren(...frame.key.map((key, v) => {
      const row = htmlNode('tr', changed.has(v) ? 'changed' : frame.inTree[v] ? 'done' : '', '');
      const vertex = htmlNode('th', '', v);
      vertex.scope = 'row';
      const value = frame.inTree[v] ? 'in tree'
        : changed.has(v) ? `${showKey(changed.get(v))} → ${showKey(key)}` : showKey(key);
      const edge = frame.parent[v] === -1 ? '–' : edgeName(frame.parent[v], v);
      row.append(vertex, htmlNode('td', '', value), htmlNode('td', '', edge));
      return row;
    }));
    $('weight').textContent = frame.weight;

    drawQueue($('taken'), $('queue'), frame);
  }

  function drawCode(frame) {
    const pieces = codeForFrame(frame);
    const box = $('code');
    box.replaceChildren(...codeLines.map((line) => {
      const running = pieces.some((piece) => line.includes(piece));
      return htmlNode('span', running ? 'running' : '', line || ' ');
    }));
    const first = box.querySelector('.running');
    box.scrollTop = first.offsetTop - 60;
  }

  function show(index) {
    current = Math.max(0, Math.min(frames.length - 1, index));
    const frame = frames[current];
    const { title, text: words, lines = [] } = explain(frame);
    $('message-title').textContent = title;
    $('message-text').textContent = words;
    $('message-checks').replaceChildren(...lines.map((line) => htmlNode('li', '', line)));
    $('counter').textContent = `Step ${current + 1} of ${frames.length}`;
    drawFrame($('graph'), graph, GRAPHS[name].positions, frame);
    drawState(frame);
    drawCode(frame);

    // A disabled button loses keyboard focus, so hand it to the other one.
    const focused = document.activeElement;
    $('back').disabled = current === 0;
    $('next').disabled = current === frames.length - 1;
    if (focused === $('back') && $('back').disabled) $('next').focus();
    if (focused === $('next') && $('next').disabled) $('back').focus();
  }

  function load(wanted) {
    name = fillGraphChoice($('steps-graph'), wanted);
    graph = parseGraph(GRAPHS[name].text);
    frames = recordSteps(graph, 0).frames;
    $('steps-intro').textContent = GRAPHS[name].intro;
    show(0);
  }

  $('steps-graph').addEventListener('change', (event) => load(event.target.value));
  document.addEventListener('own-graph-changed', () => {
    if (name === 'own') load(name);
    else fillGraphChoice($('steps-graph'), name); // keep the learner's place on the other graphs
  });
  document.addEventListener('run-own-graph', () => load('own'));
  $('back').addEventListener('click', () => show(current - 1));
  $('next').addEventListener('click', () => show(current + 1));
  document.addEventListener('keydown', (event) => {
    if (!$('steps').hidden && arrowStep(event)) show(current + arrowStep(event));
  });

  // The code box can only scroll while it is visible, so draw again when the screen opens.
  document.addEventListener('screen-shown', () => show(current));
  load(name);
})();
