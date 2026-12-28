// Test yourself: the learner picks the vertices in the order of Prim's algorithm.
'use strict';

(() => {
  const $ = (id) => document.getElementById(id);
  let name = 'campus';
  let graph;
  let order;    // vertices in the tree, in the order they joined
  let mistakes; // wrong picks since the last correct one
  let firstTry; // vertices found without a wrong pick

  function say(ok, text) {
    $('test-feedback').className = `feedback ${ok ? 'right' : 'wrong'}`;
    $('test-feedback').textContent = `${ok ? '✓' : '✗'} ${text}`;
  }

  function draw() {
    const state = stateAfter(graph, order);
    const finished = order.length === graph.n;
    drawFrame($('test-svg'), graph, GRAPHS[name].positions, state, {
      hideHints: !$('test-hints').checked,
      onPick: finished ? null : pick,
    });
    $('test-progress').textContent = `${order.length} of ${graph.n} vertices in the tree. Cost so far: ${state.weight}.`;
    $('test-result').textContent = !finished ? '' :
      `Finished. Your tree costs ${state.weight}, the lowest possible. ` +
      `You found ${firstTry} of ${graph.n - 1} vertices on the first try. ` +
      'Try another start vertex: the edges can differ when costs are equal, but the total stays the same.';
  }

  function pick(v) {
    const answer = judgePick(graph, stateAfter(graph, order), v);
    say(answer.ok, answer.text);
    if (answer.ok) {
      order.push(v);
      if (mistakes === 0) firstTry++;
      mistakes = 0;
    } else {
      mistakes++;
    }
    draw();
    const vertex = $('test-svg').querySelector(`[data-pick="${v}"]`);
    if (vertex) vertex.focus();
    else $('test-restart').focus();
  }

  function restart() {
    order = [Number($('test-start').value)];
    mistakes = 0;
    firstTry = 0;
    $('test-feedback').className = 'feedback';
    $('test-feedback').textContent = '';
    draw();
  }

  // Lists the graphs that can be played now and returns the chosen one.
  function fillChoice(wanted) {
    const chosen = fillGraphChoice($('test-graph'), wanted);
    // A spanning tree needs a connected graph, so an unfinished own graph is not offered here.
    const own = GRAPHS.own && parseGraph(GRAPHS.own.text);
    if (own && (own.n < 2 || !prim(own).connected)) {
      const option = [...$('test-graph').options].find((o) => o.value === 'own');
      option.disabled = true;
      option.textContent += own.n < 2 ? ' (needs two vertices)' : ' (not connected yet)';
      if (chosen === 'own') return fillChoice('campus');
    }
    return chosen;
  }

  function load(wanted) {
    name = fillChoice(wanted);
    graph = parseGraph(GRAPHS[name].text);
    $('test-start').replaceChildren(...graph.adj.map((_, v) => new Option(v, v)));
    restart();
  }

  $('test-graph').addEventListener('change', (event) => load(event.target.value));
  $('test-start').addEventListener('change', restart);
  $('test-restart').addEventListener('click', restart);
  $('test-hints').addEventListener('change', draw);
  document.addEventListener('own-graph-changed', () => {
    if (name === 'own') load(name);
    else fillChoice(name); // keep the learner's game on the other graphs
  });
  load(name);
})();
