// The navigation bar: switches screens and colour modes.
'use strict';

(() => {
  const SCREENS = ['steps', 'tutorial', 'test', 'build'];
  const COLORS = 'prim-colors';
  const $ = (id) => document.getElementById(id);

  function showScreen(moveFocus) {
    const wanted = location.hash.slice(1);
    const name = SCREENS.includes(wanted) ? wanted : 'steps';
    for (const screen of SCREENS) $(screen).hidden = screen !== name;
    for (const link of document.querySelectorAll('.nav-links a')) {
      if (link.hash === `#${name}`) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    document.dispatchEvent(new Event('screen-shown'));
    if (moveFocus) $(name).querySelector('h1').focus();
    window.scrollTo(0, 0);
  }

  const button = $('colors-button');
  const menu = $('colors-menu');
  const choices = [...menu.querySelectorAll('input')];

  function openMenu(open) {
    menu.hidden = !open;
    button.setAttribute('aria-expanded', open);
    if (open) choices.find((c) => c.checked).focus();
  }

  function setColors(mode) {
    const choice = choices.find((c) => c.value === mode) || choices[0];
    choice.checked = true;
    document.documentElement.dataset.colors = choice.value;
    $('colors-current').textContent = choice.dataset.name;
    try { localStorage.setItem(COLORS, choice.value); } catch { /* not kept for the next visit */ }
  }

  button.addEventListener('click', () => openMenu(menu.hidden));
  menu.addEventListener('change', (event) => setColors(event.target.value));
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || menu.hidden) return;
    openMenu(false);
    button.focus();
  });
  menu.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !event.relatedTarget.closest('.colors')) openMenu(false);
  });
  document.addEventListener('pointerdown', (event) => {
    if (!menu.hidden && !event.target.closest('.colors')) openMenu(false);
  });
  window.addEventListener('hashchange', () => showScreen(true));

  let saved = null;
  try { saved = localStorage.getItem(COLORS); } catch { /* use the standard colours */ }
  setColors(saved);
  showScreen(false);
})();
