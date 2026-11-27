// Hash router: maps #/path?query to a page module loaded on demand with import(), draws the navigation,
// and redraws the open page whenever the household data changes.

import { icon } from './icons.js';
import { subscribe } from './store.js';

export const ROUTES = [
  { path: '', title: 'Overview', eyebrow: 'This month at a glance', icon: 'home', group: 'Plan', tab: true, load: () => import('./views/overview.js') },
  { path: 'transactions', title: 'Transactions', eyebrow: 'Every dollar in and out', icon: 'list', group: 'Plan', tab: 'Activity', load: () => import('./views/transactions.js') },
  { path: 'budget', title: 'Monthly budget', eyebrow: 'Give every dollar a job', icon: 'pie', group: 'Plan', tab: 'Budget', load: () => import('./views/budget.js') },
  { path: 'income', title: 'Income', eyebrow: 'Paychecks and side money', icon: 'income', group: 'Plan', load: () => import('./views/income.js') },
  { path: 'bills', title: 'Bills & due dates', eyebrow: 'Never miss a due date', icon: 'calendar', group: 'Plan', load: () => import('./views/bills.js') },
  { path: 'goals', title: 'Savings goals', eyebrow: 'Grow what matters', icon: 'target', group: 'Grow', tab: 'Goals', load: () => import('./views/goals.js') },
  { path: 'debts', title: 'Debt payoff', eyebrow: 'Snowball or avalanche', icon: 'debt', group: 'Grow', load: () => import('./views/debts.js') },
  { path: 'reports', title: 'Reports', eyebrow: 'Trends over the year', icon: 'chart', group: 'Review', load: () => import('./views/reports.js') },
  { path: 'planner', title: 'Planning tools', eyebrow: 'Calculators for big decisions', icon: 'calc', group: 'Review', load: () => import('./views/planner.js') },
  { path: 'data', title: 'Data & settings', eyebrow: 'Backup, import and preferences', icon: 'data', group: 'Review', load: () => import('./views/data.js') },
];

const main = () => document.getElementById('main');
let current = null;
let renderToken = 0;

/** Parses location.hash into a route and its query parameters. */
export function parseHash(hash = location.hash) {
  const [pathPart, query = ''] = hash.replace(/^#\/?/, '').split('?');
  const route = ROUTES.find((r) => r.path === pathPart) ?? ROUTES[0];
  return { route, params: Object.fromEntries(new URLSearchParams(query)) };
}

export function navigate(path, params = {}) {
  const query = new URLSearchParams(params).toString();
  location.hash = `#/${path}${query ? `?${query}` : ''}`;
}

/** Rewrites the query of the current page without adding a history entry or redrawing. */
export function replaceParams(params) {
  const { route } = parseHash();
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  history.replaceState(null, '', `#/${route.path}${query ? `?${query}` : ''}`);
}

function drawNav(active) {
  let lastGroup = '';
  document.getElementById('nav').innerHTML = ROUTES.map((r) => {
    const head = r.group !== lastGroup ? `<p class="nav-group">${r.group}</p>` : '';
    lastGroup = r.group;
    return `${head}<a href="#/${r.path}" ${r === active ? 'aria-current="page"' : ''}>${icon(r.icon)}<span>${r.title}</span></a>`;
  }).join('');
  const tabs = ROUTES.filter((r) => r.tab);
  document.getElementById('tabbar').innerHTML = tabs.map((r) => `<a href="#/${r.path}" ${r === active ? 'aria-current="page"' : ''}>${icon(r.icon)}<span>${r.tab === true ? r.title : r.tab}</span></a>`).join('')
    + `<button type="button" data-open-menu ${!active.tab ? 'aria-current="page"' : ''}>${icon('more')}<span>More</span></button>`;
}

/** Loads (if needed) and draws the page for the current hash. `keepFocus` restores the focused field. */
async function show({ keepFocus = false } = {}) {
  const token = ++renderToken;
  const { route, params } = parseHash();
  const module = await route.load();
  if (token !== renderToken) return;
  const focusKey = keepFocus ? document.activeElement?.dataset?.focusKey : null;
  const container = document.createElement('div');
  container.className = 'view';
  module.render(container, params);
  main().replaceChildren(container);
  if (current?.route !== route) {
    document.getElementById('page-title').textContent = route.title;
    document.getElementById('page-eyebrow').textContent = route.eyebrow;
    document.title = `${route.title} · Pennyhouse`;
    drawNav(route);
    window.scrollTo(0, 0);
  }
  if (focusKey) restoreFocus(container.querySelector(`[data-focus-key="${focusKey}"]`));
  current = { route, params };
}

function restoreFocus(el) {
  if (!el) return;
  el.focus();
  if (el.type === 'search' || el.type === 'text') el.setSelectionRange(el.value.length, el.value.length);
}

/** Redraws the open page in place (after a filter change made with replaceParams). */
export const refresh = () => show({ keepFocus: true });

export function startRouter() {
  window.addEventListener('hashchange', () => show());
  subscribe(refresh);
  return show();
}
