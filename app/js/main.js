// Pennyhouse entry point: loads the household data, applies the theme, wires the shell (menu, quick add,
// keyboard shortcut) and starts the router. Pages and forms are loaded on demand.

import { initStore, getState, subscribe } from './store.js';
import { startRouter } from './router.js';

function applyTheme() {
  const { theme } = getState().settings;
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function drawHouseholdCard() {
  const { household } = getState();
  const card = document.getElementById('household-card');
  card.replaceChildren();
  const name = document.createElement('strong');
  name.textContent = household.name;
  const members = document.createElement('span');
  members.textContent = household.members.length ? household.members.join(' · ') : 'Your household';
  card.append(name, members);
}

function setupMenu() {
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('scrim');
  const button = document.getElementById('menu-btn');
  const setOpen = (open) => {
    sidebar.classList.toggle('open', open);
    scrim.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  };
  button.addEventListener('click', () => setOpen(true));
  scrim.addEventListener('click', () => setOpen(false));
  document.getElementById('tabbar').addEventListener('click', (e) => { if (e.target.closest('[data-open-menu]')) setOpen(true); });
  sidebar.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
}

async function openQuickAdd() {
  const { openTransactionForm } = await import('./forms.js');
  openTransactionForm();
}

function setupQuickAdd() {
  document.getElementById('quick-add').addEventListener('click', openQuickAdd);
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName) || document.querySelector('.modal');
    if (e.key === 'n' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openQuickAdd(); }
  });
}

async function boot() {
  await initStore();
  applyTheme();
  drawHouseholdCard();
  subscribe(() => { applyTheme(); drawHouseholdCard(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
  setupMenu();
  setupQuickAdd();
  await startRouter();
}

boot();
