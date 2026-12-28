// The learner's own graph: every change returns a new graph or throws an Error with a
// message for the learner. A graph here is { positions: [[x, y]], edges: [[u, v, w]] }.
'use strict';

const OWN_LIMITS = { vertices: 12, cost: 999, gap: 56, minX: 40, maxX: 600, minY: 60, maxY: 350 };

const clamp = (value, low, high) => Math.round(Math.max(low, Math.min(high, value)));
const keepInside = ([x, y]) => [
  clamp(x, OWN_LIMITS.minX, OWN_LIMITS.maxX), clamp(y, OWN_LIMITS.minY, OWN_LIMITS.maxY)];

function readCost(value) {
  const cost = Number(value);
  if (String(value).trim() === '' || !Number.isInteger(cost) || Math.abs(cost) > OWN_LIMITS.cost) {
    throw new Error(`A cost must be a whole number from −${OWN_LIMITS.cost} to ${OWN_LIMITS.cost}.`);
  }
  return cost;
}

function addVertex(own, point) {
  if (own.positions.length >= OWN_LIMITS.vertices) {
    throw new Error(`This screen has room for ${OWN_LIMITS.vertices} vertices.`);
  }
  const place = keepInside(point);
  if (own.positions.some(([x, y]) => Math.hypot(x - place[0], y - place[1]) < OWN_LIMITS.gap)) {
    throw new Error('That is too close to another vertex. Click a free place.');
  }
  return { ...own, positions: [...own.positions, place] };
}

// A free place for a vertex added with the button, without a mouse.
function freePlace(own) {
  for (const y of [100, 200, 300]) {
    for (let x = 80; x <= 580; x += 100) {
      if (own.positions.every(([a, b]) => Math.hypot(a - x, b - y) >= OWN_LIMITS.gap)) return [x, y];
    }
  }
  return [320, 350];
}

function moveVertex(own, v, point) {
  return { ...own, positions: own.positions.map((p, i) => (i === v ? keepInside(point) : p)) };
}

// Vertices must stay 0 to n - 1, so the numbers above v move down by one.
function removeVertex(own, v) {
  const shift = (x) => (x > v ? x - 1 : x);
  return {
    positions: own.positions.filter((_, i) => i !== v),
    edges: own.edges.filter(([a, b]) => a !== v && b !== v).map(([a, b, w]) => [shift(a), shift(b), w]),
  };
}

function addEdge(own, u, v, cost) {
  if (u === v) throw new Error('An edge needs two different vertices.');
  if (own.edges.some(([a, b]) => (a === u && b === v) || (a === v && b === u))) {
    throw new Error(`Vertices ${u} and ${v} are already joined. Change the cost in the list.`);
  }
  return { ...own, edges: [...own.edges, [Math.min(u, v), Math.max(u, v), readCost(cost)]] };
}

function setCost(own, index, cost) {
  const value = readCost(cost);
  return { ...own, edges: own.edges.map(([a, b, w], i) => [a, b, i === index ? value : w]) };
}

function removeEdge(own, index) {
  return { ...own, edges: own.edges.filter((_, i) => i !== index) };
}

// The same course format as the test files, so parseGraph() reads it like any other graph.
function toCourseFormat(own) {
  return [`${own.positions.length} ${own.edges.length}`, ...own.edges.map((e) => e.join(' '))].join('\n');
}

if (typeof module !== 'undefined') {
  module.exports = {
    OWN_LIMITS, addVertex, freePlace, moveVertex, removeVertex, addEdge, setCost, removeEdge, toCourseFormat,
  };
}
