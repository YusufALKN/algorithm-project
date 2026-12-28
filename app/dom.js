// Small helpers shared by the two screens.
'use strict';

function svgNode(name, attributes = {}, content = '') {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.textContent = content;
  return node;
}

// Makes an SVG group work like a toggle button for mouse and keyboard.
function makeClickable(group, label, pressed, onPick) {
  group.classList.add('clickable');
  for (const [key, value] of Object.entries({
    role: 'button', tabindex: 0, 'aria-label': label, 'aria-pressed': pressed,
  })) group.setAttribute(key, value);
  group.addEventListener('click', onPick);
  group.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onPick();
  });
}

// The ← and → keys belong to the page only when no field, menu or scroll box is using them.
function arrowStep(event) {
  if (event.altKey || event.ctrlKey || event.metaKey) return 0;
  if (event.target.closest && event.target.closest('input, select, .code')) return 0;
  return { ArrowLeft: -1, ArrowRight: 1 }[event.key] || 0;
}

// Fills a list with the graphs that exist now and keeps the choice if it is still there.
function fillGraphChoice(select, wanted) {
  select.replaceChildren(...Object.entries(GRAPHS).map(([name, { label }]) => new Option(label, name)));
  select.value = GRAPHS[wanted] ? wanted : 'campus';
  return select.value;
}

function htmlNode(name, className, content) {
  const node = document.createElement(name);
  if (className) node.className = className;
  node.textContent = content;
  return node;
}
