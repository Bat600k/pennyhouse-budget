// Income page: the household's income sources and what they add up to each month, a year of income by
// type, and this month's paychecks, with forms to add sources and record income.

import { html, mount, onAction, raw } from '../ui.js';
import { icon } from '../icons.js';
import { currentMonth, money, monthShort, monthRange, monthLabel, cents } from '../format.js';
import { getState, incomeCategories, newestFirst } from '../store.js';
import { expectedMonthlyIncome, monthlyAmount, txInMonth } from '../calc.js';
import { barChart } from '../charts.js';
import { statCard, transactionItem, emptyState } from './parts.js';
import { openIncomeSourceForm, openTransactionForm } from '../forms.js';

const FREQ = { weekly: 'Weekly', biweekly: 'Every two weeks', semimonthly: 'Twice a month', monthly: 'Monthly', yearly: 'Yearly' };

export function render(root) {
  const month = currentMonth();
  const { incomeSources } = getState();
  const expected = expectedMonthlyIncome();
  const thisMonth = newestFirst(txInMonth(month).filter((t) => t.type === 'income'));
  const received = cents(thisMonth.reduce((a, t) => a + t.amount, 0));
  const months = monthRange(month, 12);
  const cats = incomeCategories();
  const byMonth = months.map((m) => cats.map((c) => cents(txInMonth(m).filter((t) => t.type === 'income' && t.categoryId === c.id).reduce((a, t) => a + t.amount, 0))));
  const yearTotal = cents(byMonth.flat().reduce((a, v) => a + v, 0));
  const sideTotal = cents(byMonth.reduce((a, row) => a + row.slice(1).reduce((x, y) => x + y, 0), 0));

  mount(root, html`
    <div class="page-intro">
      <p>Count on what is steady, and treat side money as a bonus. Pennyhouse plans your budget from the take-home pay listed here.</p>
      <div class="btn-row">
        <button class="btn" data-action="add-source">${raw(icon('plus'))}Add income source</button>
        <button class="btn btn-primary" data-action="add-income">${raw(icon('income'))}Record income</button>
      </div>
    </div>

    <section class="grid grid-4">
      ${statCard({ label: 'Expected each month', value: money(expected, { round: true }), note: `From ${incomeSources.length} sources, take-home`, hero: true })}
      ${statCard({ label: `Received in ${monthLabel(month).split(' ')[0]}`, value: money(received, { round: true }), note: `${thisMonth.length} payments so far` })}
      ${statCard({ label: 'Last 12 months', value: money(yearTotal, { round: true }), note: `${money(yearTotal / 12, { round: true })} a month on average` })}
      ${statCard({ label: 'Side & other income', value: money(sideTotal, { round: true }), note: `${((sideTotal / Math.max(1, yearTotal)) * 100).toFixed(1)}% of the year’s income` })}
    </section>

    <section class="grid grid-main mt">
      <article class="card">
        <div class="card-head"><div><h2>Income by month</h2><p class="sub">Salary, freelance and other income over 12 months</p></div></div>
        ${barChart(months.map((m, i) => ({ label: monthShort(m), values: byMonth[i] })), cats.map((c) => ({ name: c.name, color: c.color })), { height: 230, stacked: true })}
        <div class="legend mt">${cats.map((c) => html`<span><i class="dot" style="background:${c.color}"></i>${c.name}</span>`)}</div>
      </article>

      <article class="card">
        <div class="card-head"><div><h2>Income sources</h2><p class="sub">Click one to edit</p></div></div>
        ${incomeSources.length ? html`<ul class="list">${incomeSources.map((s) => html`
          <li class="list-item" data-action="edit-source" data-id="${s.id}" style="cursor:pointer">
            <span class="cat-icon" style="background:var(--good-tint);color:var(--good)">${raw(icon(s.categoryId === 'side' ? 'spark' : 'briefcase'))}</span>
            <div class="grow"><p class="title">${s.name}</p><p class="meta">${s.member ? `${s.member} · ` : ''}${money(s.amount)} ${FREQ[s.frequency].toLowerCase()}</p></div>
            <div class="right"><p class="amount">${money(monthlyAmount(s), { round: true })}</p><p class="meta">a month</p></div>
          </li>`)}</ul>
          <div class="row spread mt small"><span class="muted">Monthly total</span><strong class="amount">${money(expected)}</strong></div>` : emptyState('Add the paychecks your household relies on.', 'Add income source', 'add-source')}
      </article>
    </section>

    <section class="card mt">
      <div class="card-head"><div><h2>Paid in ${monthLabel(month)}</h2><p class="sub">Every deposit recorded this month</p></div><a class="card-link" href="#/transactions?type=income&month=all">All income →</a></div>
      ${thisMonth.length ? html`<ul class="list">${thisMonth.map(transactionItem)}</ul>` : emptyState('No income recorded yet this month.', 'Record income', 'add-income')}
    </section>`);

  onAction(root, {
    'add-source': () => openIncomeSourceForm(),
    'edit-source': (el) => openIncomeSourceForm(getState().incomeSources.find((s) => s.id === el.dataset.id)),
    'add-income': () => openTransactionForm(null, { type: 'income', categoryId: 'salary' }),
  });
}
