// The tutorial screen: one card at a time, with Ada as the narrator.
'use strict';

(() => {
  const cards = buildCards();
  const graphs = Object.fromEntries(
    Object.entries(GRAPHS).map(([name, { text }]) => [name, parseGraph(text)]));
  // What the learner did on each card. It stays when they go back or skip.
  const progress = cards.map(({ check }) => ({
    chosen: check && check.type === 'order' ? [check.start] : [], solved: false, feedback: null,
  }));
  let current = 0;
  let learnerBest; // { cost, chosen } of the cheapest network the learner built

  const $ = (id) => document.getElementById(id);

  function drawHouse(x, y, name) {
    const house = svgNode('g', { class: 'house', transform: `translate(${x} ${y})` });
    house.append(
      svgNode('path', { class: 'wall', d: 'M-20 -4H20V22H-20Z' }),
      svgNode('path', { class: 'roof', d: 'M-28 -2L0 -26L28 -2Z' }),
      svgNode('path', { class: 'door', d: 'M-5 8H5V22H-5Z' }),
      svgNode('text', { x: 0, y: 40 }, name));
    return house;
  }

  function drawGraph(card, state) {
    const name = card.graph || 'towns';
    const graph = graphs[name];
    const { positions, names } = GRAPHS[name];
    const svg = $('lesson-graph');
    const type = card.check && card.check.type;
    svg.toggleAttribute('hidden', Boolean(card.code));
    if (card.code) return;
    if (card.frame || type === 'order') {
      svg.setAttribute('role', type === 'order' ? 'group' : 'img');
      drawFrame(svg, graph, positions, card.frame || stateAfter(graph, state.chosen), {
        hideHints: type === 'order', onPick: type === 'order' && !state.solved ? pickNext : null,
      });
      return;
    }
    const picksEdges = type === 'edges' || type === 'edge';
    svg.replaceChildren();
    svg.setAttribute('role', type === 'vertices' || picksEdges ? 'group' : 'img');

    const chosen = card.showLearnerTree && learnerBest ? learnerBest.chosen
      : [...(card.chosen || []), ...(type === 'edges' || (type === 'edge' && state.solved) ? state.chosen : [])];
    const wrongPick = type === 'edge' && !state.solved ? state.chosen[0] : undefined;

    graph.edges.forEach(([u, v, w], i) => {
      const [x1, y1] = positions[u];
      const [x2, y2] = positions[v];
      const line = { x1, y1, x2, y2 };
      const group = svgNode('g', { class: 'edge-group' });
      if (card.picture) {
        group.append(svgNode('line', { class: 'road', ...line }), svgNode('line', { class: 'road-mark', ...line }));
      } else {
        const kind = (card.cycle || []).includes(i) ? 'cycle'
          : picksEdges || type !== 'vertices' ? (chosen.includes(i) ? 'tree'
            : (card.candidates || []).includes(i) || wrongPick === i ? 'best' : '') : '';
        if (picksEdges) group.append(svgNode('line', { class: 'hit', ...line }));
        group.append(svgNode('line', { class: `edge ${kind}`, ...line }));
        if (card.costs) group.append(svgNode('text', { class: 'cost', x: (x1 + x2) / 2, y: (y1 + y2) / 2 }, w));
      }
      if (picksEdges) {
        makeClickable(group, `Edge ${u} to ${v}, cost ${w}`, state.chosen.includes(i), () => pick(i, `[data-pick="${i}"]`));
        group.dataset.pick = i;
      }
      svg.append(group);
    });

    positions.forEach(([x, y], v) => {
      if (card.picture) {
        svg.append(drawHouse(x, y, names[v]));
        return;
      }
      const marked = type === 'vertices' ? state.chosen.includes(v)
        : (card.inside || []).includes(v) || (type === 'edge' && state.solved && graph.edges[state.chosen[0]].slice(0, 2).includes(v));
      const group = svgNode('g', { class: `vertex ${marked ? 'in-tree' : ''}` });
      group.append(svgNode('circle', { cx: x, cy: y, r: 22 }), svgNode('text', { x, y }, v));
      if (type === 'vertices') {
        makeClickable(group, `Vertex ${v}`, marked, () => pick(v, `[data-pick="${v}"]`));
        group.dataset.pick = v;
      }
      svg.append(group);
    });

    const roads = graph.edges.map(([u, v, w]) => {
      const ends = card.picture ? `${names[u]} to ${names[v]}` : `${u} to ${v}`;
      return card.costs ? `${ends} costs ${w}` : ends;
    });
    const thick = chosen.map((i) => graph.edges[i].slice(0, 2).join(' to '));
    svg.setAttribute('aria-label', `${card.picture ? 'Map. Roads' : 'Graph. Edges'}: ${roads.join(', ')}.` +
      (thick.length ? ` Chosen: ${thick.join(', ')}.` : ''));
  }

  // The queue or the code that belongs to a card, next to its text.
  function drawExtras(card) {
    $('lesson-queue-box').hidden = !card.showQueue;
    if (card.showQueue) drawQueue($('lesson-taken'), $('lesson-queue'), card.frame);
    $('lesson-code').hidden = !card.code;
    if (card.code) {
      $('lesson-code').replaceChildren(...card.code.map(({ text, part, first }) => {
        const line = htmlNode('span', part % 2 ? 'odd' : '', '');
        line.append(htmlNode('b', '', first ? part : ' '), text || ' ');
        return line;
      }));
    }
    $('lesson-links').replaceChildren(...(card.links || []).map(([text, target]) => {
      const link = htmlNode('a', 'button', text);
      link.href = target;
      return link;
    }));
  }

  // One step of "run Prim yourself".
  function pickNext(v) {
    const state = progress[current];
    const graph = graphs[cards[current].graph];
    state.feedback = judgePick(graph, stateAfter(graph, state.chosen), v);
    if (state.feedback.ok) state.chosen = [...state.chosen, v];
    if (state.chosen.length === graph.n) {
      state.solved = true;
      const { weight } = stateAfter(graph, state.chosen);
      state.feedback = { ok: true, text: `Finished. You ran Prim’s algorithm by hand, and your tree costs ${weight}, the lowest possible.` };
    }
    draw();
    const vertex = $('lesson-graph').querySelector(`[data-pick="${v}"]`);
    (vertex || $('lesson-next')).focus();
  }

  function pick(item, selector) {
    const { check } = cards[current];
    const state = progress[current];
    if (check.type === 'edge') {
      if (state.solved) return;
      state.chosen = [item];
      judge();
    } else {
      state.chosen = state.chosen.includes(item)
        ? state.chosen.filter((x) => x !== item) : [...state.chosen, item];
      state.feedback = null;
      draw();
    }
    // Drawing replaced the element, so give keyboard focus to its new copy.
    $('lesson-graph').querySelector(selector).focus();
  }

  function judge() {
    const state = progress[current];
    const answer = cards[current].check.judge(state.chosen);
    state.feedback = answer;
    if (answer.ok) state.solved = true;
    if (answer.cost !== undefined && (!learnerBest || answer.cost < learnerBest.cost)) {
      learnerBest = { cost: answer.cost, chosen: state.chosen };
    }
    draw();
  }

  function drawCheck(card, state) {
    const box = $('lesson-check');
    const type = card.check && card.check.type;
    if (type === 'choice') {
      box.replaceChildren(...card.check.options.map((option, i) => {
        const button = htmlNode('button', 'option', option.text);
        button.type = 'button';
        button.setAttribute('aria-pressed', state.chosen[0] === i);
        button.addEventListener('click', () => {
          state.chosen = [i];
          state.feedback = { ok: option.ok, text: option.why };
          if (option.ok) state.solved = true;
          draw();
          box.children[i].focus();
        });
        return button;
      }));
    } else if (type === 'vertices' || type === 'edges') {
      const button = htmlNode('button', '', 'Check');
      button.type = 'button';
      button.addEventListener('click', () => { judge(); box.querySelector('button').focus(); });
      const { cost } = type === 'edges' ? examineEdges(graphs[card.graph || 'towns'], state.chosen) : {};
      const status = type === 'edges' ? `${state.chosen.length} ${state.chosen.length === 1 ? 'edge' : 'edges'}, cost ${cost}` : `${state.chosen.length} chosen`;
      box.replaceChildren(button, htmlNode('span', 'status', status));
    } else {
      box.replaceChildren();
    }
    const feedback = $('lesson-feedback');
    feedback.className = state.feedback ? `feedback ${state.feedback.ok ? 'right' : 'wrong'}` : 'feedback';
    feedback.textContent = state.feedback ? `${state.feedback.ok ? '✓' : '✗'} ${state.feedback.text}` : '';
  }

  const mayGoOn = () => !cards[current].check || progress[current].solved;

  function draw() {
    const card = cards[current];
    const state = progress[current];
    const text = typeof card.text === 'function' ? card.text(learnerBest && learnerBest.cost) : card.text;
    $('lesson-title').textContent = card.title;
    $('lesson-text').replaceChildren(...text.map((line) => htmlNode('p', '', line)));
    $('lesson-stages').replaceChildren(...STAGES.map((name, i) => {
      const item = htmlNode('li', '', '');
      const button = htmlNode('button', i < card.stage ? 'past' : '', `${i + 1}. ${name}`);
      button.type = 'button';
      if (i === card.stage) button.setAttribute('aria-current', 'step');
      button.addEventListener('click', () => open(cards.findIndex((c) => c.stage === i)));
      item.append(button);
      return item;
    }));
    $('lesson-counter').textContent = `Card ${current + 1} of ${cards.length}`;
    drawGraph(card, state);
    drawExtras(card);
    drawCheck(card, state);
    $('lesson-back').disabled = current === 0;
    $('lesson-next').disabled = !mayGoOn();
    $('lesson-next').textContent = current === cards.length - 1 ? 'Test yourself' : 'Next';
    $('lesson-hint').textContent = mayGoOn() ? '' : 'Answer to continue';
  }

  function open(index) {
    current = index;
    draw();
    $('lesson-title').focus();
  }

  function go(step) {
    if (step > 0 && !mayGoOn()) return;
    if (current + step >= cards.length) {
      location.hash = 'test';
      return;
    }
    open(Math.max(0, current + step));
  }

  $('lesson-back').addEventListener('click', () => go(-1));
  $('lesson-next').addEventListener('click', () => go(1));
  document.addEventListener('keydown', (event) => {
    if (!$('tutorial').hidden && arrowStep(event)) go(arrowStep(event));
  });

  draw();
})();
