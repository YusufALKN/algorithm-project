// Make your own graph: the editor. The rules are in own-graph.js.
'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  const STORAGE = 'prim-own-graph';
  const svg = $('build-svg');
  let own = { positions: [], edges: [] };
  let selected = null; // the vertex chosen as the first end of a new edge
  let drag = null;

  // Runs one change. A refused change leaves the graph as it was and shows why.
  function change(edit, message = '') {
    try {
      own = edit();
      say(message);
      publish();
      return true;
    } catch (error) {
      say(error.message, true);
      return false;
    }
  }

  function say(text, isError = false) {
    $('build-message').className = `feedback ${isError ? 'wrong' : ''}`;
    $('build-message').textContent = text;
  }

  // Makes the graph available to the other screens and to the next visit.
  function publish() {
    if (own.positions.length) {
      GRAPHS.own = {
        label: 'My graph', intro: 'This is the graph you made.',
        text: toCourseFormat(own), positions: own.positions,
      };
    } else {
      delete GRAPHS.own;
    }
    try { localStorage.setItem(STORAGE, JSON.stringify(own)); } catch { /* the graph still works, it is just not kept */ }
    document.dispatchEvent(new Event('own-graph-changed'));
  }

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE));
      if (!saved) return;
      parseGraph(toCourseFormat(saved)); // throws if the saved graph is damaged
      if (saved.positions.every((p) => p.length === 2 && p.every(Number.isFinite))) own = saved;
    } catch { /* start with an empty graph */ }
  }

  function drawPicture() {
    svg.replaceChildren();
    own.edges.forEach(([u, v, w], i) => {
      const [[x1, y1], [x2, y2]] = [own.positions[u], own.positions[v]];
      const group = svgNode('g', { class: 'edge-group clickable', 'data-edge': i });
      group.append(
        svgNode('line', { class: 'hit', x1, y1, x2, y2 }),
        svgNode('line', { class: 'edge', x1, y1, x2, y2 }),
        svgNode('text', { class: 'cost', x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, w));
      svg.append(group);
    });
    own.positions.forEach(([x, y], v) => {
      const group = svgNode('g', {
        class: `vertex clickable ${selected === v ? 'in-tree' : ''}`, 'data-vertex': v,
        role: 'button', tabindex: 0, 'aria-label': `Vertex ${v}`, 'aria-pressed': selected === v,
      });
      group.append(svgNode('circle', { cx: x, cy: y, r: 22 }), svgNode('text', { x, y }, v));
      svg.append(group);
    });
    if (own.positions.length === 0) {
      svg.append(svgNode('text', { class: 'empty', x: 320, y: 200 }, 'Click here to add the first vertex'));
    }
  }

  function drawResult() {
    const n = own.positions.length;
    $('build-run').disabled = n === 0;
    if (n === 0) { $('build-result').textContent = ''; return; }
    const { weight, treeEdges, connected } = prim(parseGraph(toCourseFormat(own)));
    $('build-result').textContent = connected
      ? `Prim finds a minimum spanning tree with cost ${weight} and ${treeEdges.length} ${treeEdges.length === 1 ? 'edge' : 'edges'}.`
      : 'Not connected yet: some vertices cannot reach each other.';
  }

  function drawList() {
    $('build-edges').replaceChildren(...own.edges.map(([u, v, w], i) => {
      const row = document.createElement('tr');
      const name = htmlNode('th', '', `${u}–${v}`);
      name.scope = 'row';
      const cost = Object.assign(document.createElement('input'), { type: 'number', step: 1, value: w });
      cost.setAttribute('aria-label', `Cost of edge ${u} to ${v}`);
      // Only the picture is drawn again here: rebuilding the list would drop the learner's next click.
      const update = () => {
        const done = change(() => setCost(own, i, cost.value));
        drawPicture();
        drawResult();
        return done;
      };
      // While typing, a half-written number such as "-" is not an error yet.
      cost.addEventListener('input', () => { if (cost.value !== '') update(); });
      cost.addEventListener('change', () => {
        // Already stored while typing. Drawing again would take the focus from the picture.
        if (cost.value !== '' && Number(cost.value) === own.edges[i][2]) return;
        if (!update()) cost.value = own.edges[i][2];
      });
      const remove = htmlNode('button', 'small', 'Remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', `Remove edge ${u} to ${v}`);
      remove.addEventListener('click', () => {
        change(() => removeEdge(own, i), `Edge ${u}–${v} removed.`);
        draw();
        $('build-add').focus();
      });
      const cells = [cost, remove].map((node) => {
        const cell = document.createElement('td');
        cell.append(node);
        return cell;
      });
      row.append(name, ...cells);
      return row;
    }));
    $('build-no-edges').hidden = own.edges.length > 0;
  }

  function draw() {
    drawPicture();
    drawList();
    drawResult();
    $('build-remove').disabled = selected === null;
    $('build-remove').textContent = selected === null ? 'Remove vertex' : `Remove vertex ${selected}`;
    $('build-clear').disabled = own.positions.length === 0;
  }

  function editCost(index) {
    const input = $('build-edges').querySelectorAll('input')[index];
    input.focus();
    input.select();
  }

  function pickVertex(v) {
    if (selected === null) {
      selected = v;
      say(`Vertex ${v} is selected. Click another vertex to join them.`);
    } else if (selected === v) {
      selected = null;
      say('');
    } else {
      const from = selected;
      selected = null;
      if (change(() => addEdge(own, from, v, 1), `Edge ${from}–${v} added with cost 1. Type its cost.`)) {
        draw();
        editCost(own.edges.length - 1);
        return;
      }
    }
    draw();
    svg.querySelector(`[data-vertex="${v}"]`).focus();
  }

  function add(point) {
    selected = null;
    change(() => addVertex(own, point), `Vertex ${own.positions.length} added.`);
    draw();
  }

  const toGraph = (event) => {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    return [x, y];
  };

  function cancelDrag() {
    if (drag && drag.moved) { own = drag.before; drawPicture(); }
    drag = null;
  }

  svg.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const item = event.target.closest('[data-vertex], [data-edge]');
    drag = { data: item ? { ...item.dataset } : {}, from: toGraph(event), before: own, moved: false };
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', (event) => {
    if (!drag) return;
    if (event.buttons === 0) { cancelDrag(); return; } // the button was released outside the page
    const point = toGraph(event);
    if (Math.hypot(point[0] - drag.from[0], point[1] - drag.from[1]) > 6) drag.moved = true;
    if (drag.moved && drag.data.vertex !== undefined) {
      own = moveVertex(own, Number(drag.data.vertex), point);
      drawPicture();
    }
  });
  svg.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const { data, before, moved } = drag;
    drag = null;
    if (moved) {
      if (data.vertex === undefined) return;
      const v = Number(data.vertex);
      if (isFree(own, own.positions[v], v)) {
        say('');
        publish();
      } else {
        own = before;
        say(`Vertex ${v} went back: that place is too close to another vertex.`, true);
        drawPicture();
      }
      return;
    }
    if (data.vertex !== undefined) pickVertex(Number(data.vertex));
    else if (data.edge !== undefined) editCost(Number(data.edge));
    else add(toGraph(event));
  });
  svg.addEventListener('pointercancel', cancelDrag);
  // The browser moves focus after a press on the picture; this keeps the focus set above.
  svg.addEventListener('mousedown', (event) => event.preventDefault());
  svg.addEventListener('keydown', (event) => {
    const vertex = event.target.closest('[data-vertex]');
    if (!vertex || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    pickVertex(Number(vertex.dataset.vertex));
  });

  $('build-add').addEventListener('click', () => add(freePlace(own)));
  $('build-remove').addEventListener('click', () => {
    const v = selected;
    selected = null;
    change(() => removeVertex(own, v), `Vertex ${v} removed.` +
      (v < own.positions.length - 1 ? ' The vertices after it moved down by one number.' : ''));
    draw();
    $('build-add').focus();
  });
  $('build-clear').addEventListener('click', () => {
    selected = null;
    change(() => ({ positions: [], edges: [] }), 'The graph is empty.');
    draw();
  });
  $('build-example').addEventListener('click', () => {
    if (own.positions.length && !window.confirm('Replace your graph with the example?')) return;
    selected = null;
    change(() => ({
      positions: GRAPHS.towns.positions.map(([x, y]) => [x, y]),
      edges: parseGraph(GRAPHS.towns.text).edges,
    }), 'This is the five towns graph. Change anything you like.');
    draw();
  });
  $('build-run').addEventListener('click', () => {
    document.dispatchEvent(new Event('run-own-graph'));
    location.hash = 'steps';
  });

  restore();
  publish();
  draw();
})();
