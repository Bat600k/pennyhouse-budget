// Monthly budget page: a zero-based plan per category (Needs, Wants, Savings) with planned amounts you edit
// in place, spending against each, what is left to assign, and quick ways to fill the plan.

import { html, mount, onAction, raw, progressBar, toast, confirmAction } from '../ui.js';
import { icon } from '../icons.js';
import { currentMonth, money, monthLabel, shiftMonth, currencySymbol, percent, cents } from '../format.js';
import { setPlanned, setMonthPlan, plannedFor, expenseCategories } from '../store.js';
import { budgetLines, planTotal, expectedMonthlyIncome, monthTotals, categoryAverages } from '../calc.js';
import { replaceParams, refresh } from '../router.js';
import { categoryIcon, statCard, monthSwitcher, callout } from './parts.js';

const GROUPS = [
  ['Needs', 'Bills and essentials the household cannot skip'],
  ['Wants', 'Flexible spending: trim here first when money is tight'],
  ['Savings', 'Paying your future self, moved to goals each month'],
];

export function render(root, params) {
  const month = params.month ?? currentMonth();
  const lines = budgetLines(month);
  const planned = planTotal(month);
  const actualIncome = monthTotals(month).income;
  const income = Math.max(expectedMonthlyIncome(), actualIncome);
  const toAssign = cents(income - planned);
  const spent = cents(lines.reduce((a, l) => a + l.spent, 0));
  const sym = currencySymbol();

  mount(root, html`
    <div class="page-intro">
      ${monthSwitcher(monthLabel(month))}
      <div class="btn-row">
        <button class="btn" data-action="copy-last">${raw(icon('copy'))}Copy last month</button>
        <button class="btn" data-action="use-average">${raw(icon('chart'))}Use 3-month averages</button>
      </div>
    </div>

    <section class="grid grid-4">
      ${statCard({ label: 'Expected income', value: money(income, { round: true }), note: actualIncome ? `${money(actualIncome, { round: true })} received so far` : 'From your income sources' })}
      ${statCard({ label: 'Planned', value: money(planned, { round: true }), note: `${percent(planned / Math.max(1, income))} of income given a job` })}
      ${statCard({ label: toAssign >= 0 ? 'Left to assign' : 'Over-planned', value: money(Math.abs(toAssign), { round: true }), note: toAssign >= 0 ? 'Give it a job: savings or a buffer' : 'Plan is larger than income', hero: true })}
      ${statCard({ label: 'Spent against plan', value: money(spent, { round: true }), note: `${money(cents(planned - spent), { round: true })} of the plan still open` })}
    </section>

    ${toAssign < 0 ? html`<div class="mt">${callout(`This plan spends ${money(-toAssign)} more than the household expects to earn in ${monthLabel(month)}. Lower a Wants category or move money from savings.`, 'warn')}</div>` : ''}

    ${GROUPS.map(([group, blurb]) => {
      const rows = lines.filter((l) => l.category.group === group);
      const gPlanned = rows.reduce((a, l) => a + l.planned, 0);
      const gSpent = rows.reduce((a, l) => a + l.spent, 0);
      return html`
      <section class="card card-flush mt" aria-label="${group}">
        <div class="group-head">
          <div><h3>${group}</h3><p class="small faint">${blurb}</p></div>
          <div class="right small"><strong>${money(gSpent, { round: true })}</strong> <span class="faint">of ${money(gPlanned, { round: true })} · ${percent(gPlanned / Math.max(1, planned))} of plan</span></div>
        </div>
        <div class="budget-row head"><span>Category</span><span>Planned</span><span>Progress</span><span class="right">Spent</span><span class="right">Left</span></div>
        ${rows.map((l) => html`
        <div class="budget-row">
          <div class="row">${categoryIcon(l.category, 32)}<div><a href="#/transactions?month=${month}&category=${l.category.id}" style="color:inherit;text-decoration:none"><strong>${l.category.name}</strong></a><p class="small faint">${l.spent > 0 ? `${money(l.spent, { round: true })} spent` : 'Nothing spent yet'}</p></div></div>
          <label class="input-money" data-symbol="${sym}"><span class="visually-hidden">Planned for ${l.category.name}</span><input class="input" type="number" min="0" step="10" inputmode="decimal" value="${l.planned}" data-plan="${l.category.id}" data-focus-key="plan-${l.category.id}"></label>
          <div class="col-bar">${progressBar(l.ratio, { thick: true })}</div>
          <span class="col-spent right amount">${money(l.spent, { round: true })}</span>
          <span class="col-left right amount ${l.left < 0 ? 'bad' : 'good'}">${l.left < 0 ? `−${money(-l.left, { round: true })}` : money(l.left, { round: true })}</span>
        </div>`)}
      </section>`;
    })}

    <p class="small faint mt">Tip: planned amounts save as you leave each box. Click a category name to see its transactions.</p>`);

  root.addEventListener('change', (e) => {
    const id = e.target.dataset.plan;
    if (id) { setPlanned(id, month, e.target.value); toast('Plan updated'); }
  });

  const goMonth = (delta) => { replaceParams({ month: shiftMonth(month, delta) }); refresh(); };
  onAction(root, {
    'prev-month': () => goMonth(-1),
    'next-month': () => goMonth(1),
    'copy-last': async () => {
      const prev = shiftMonth(month, -1);
      if (!(await confirmAction('Copy last month’s plan?', `Every planned amount for ${monthLabel(month)} will be replaced with ${monthLabel(prev)}’s.`, 'Copy plan'))) return;
      setMonthPlan(month, Object.fromEntries(expenseCategories().map((c) => [c.id, plannedFor(c.id, prev)])));
      toast(`Copied ${monthLabel(prev)}’s plan`);
    },
    'use-average': async () => {
      const avg = categoryAverages(month, 3);
      if (!(await confirmAction('Plan from your averages?', 'Each category is set to what you actually spent on average over the last three months, rounded up to the nearest $10.', 'Use averages'))) return;
      setMonthPlan(month, Object.fromEntries(expenseCategories().map((c) => [c.id, Math.ceil((avg[c.id] ?? 0) / 10) * 10])));
      toast('Plan set from 3-month averages');
    },
  });
}
