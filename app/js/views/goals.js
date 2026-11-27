// Savings goals page: each goal's progress, the monthly amount that reaches it on time, a projected finish
// at the current pace, and contributions that are recorded as savings transfers.

import { html, mount, onAction, raw, openModal, moneyInput, toast, progressBar } from '../ui.js';
import { icon } from '../icons.js';
import { currentMonth, money, monthLabel, monthShort, monthRange, currencySymbol, today, dateLabel, cents } from '../format.js';
import { getState, contributeToGoal } from '../store.js';
import { goalStatus } from '../calc.js';
import { areaChart, progressRing } from '../charts.js';
import { statCard, emptyState } from './parts.js';
import { openGoalForm } from '../forms.js';

export function render(root) {
  const { goals, transactions } = getState();
  const statuses = goals.map((g) => ({ goal: g, ...goalStatus(g) }));
  const saved = cents(statuses.reduce((a, s) => a + s.saved, 0));
  const target = cents(goals.reduce((a, g) => a + g.target, 0));
  const monthly = cents(statuses.reduce((a, s) => a + s.pace, 0));
  const months = monthRange(currentMonth(), 12);
  const growth = months.map((m) => ({
    label: monthShort(m),
    value: goals.reduce((a, g) => a + g.startBalance, 0) + transactions.filter((t) => t.goalId && t.date.slice(0, 7) <= m && goals.some((g) => g.id === t.goalId)).reduce((a, t) => a + t.amount, 0),
  }));

  mount(root, html`
    <div class="page-intro">
      <p>Name what you are saving for, set a date, and Pennyhouse works out the monthly amount. Contributions show up in your budget as savings transfers.</p>
      <button class="btn btn-primary" data-action="new">${raw(icon('plus'))}New goal</button>
    </div>

    <section class="grid grid-4">
      ${statCard({ label: 'Saved across goals', value: money(saved, { round: true }), note: `${((saved / Math.max(1, target)) * 100).toFixed(0)}% of ${money(target, { round: true })}`, hero: true })}
      ${statCard({ label: 'Still to save', value: money(target - saved, { round: true }), note: `Across ${goals.length} goals` })}
      ${statCard({ label: 'Saving each month', value: money(monthly, { round: true }), note: 'Average of the last 3 months' })}
      ${statCard({ label: 'On track', value: `${statuses.filter((s) => s.onTrack).length} of ${goals.length}`, note: 'Goals whose pace meets their date' })}
    </section>

    ${goals.length ? html`<section class="grid grid-2 mt">${statuses.map(goalCard)}</section>` : html`<div class="card mt">${emptyState('No savings goals yet. A rainy-day fund is a good first one.', 'Create a goal', 'new')}</div>`}

    <section class="card mt">
      <div class="card-head"><div><h2>Savings balance</h2><p class="sub">Total in all goals over the last 12 months</p></div><strong class="amount">${money(saved, { round: true })}</strong></div>
      ${areaChart(growth, { height: 200 })}
    </section>`);

  onAction(root, {
    new: () => openGoalForm(),
    edit: (el) => openGoalForm(goals.find((g) => g.id === el.dataset.id)),
    contribute: (el) => openContribution(goals.find((g) => g.id === el.dataset.id)),
  });
}

function goalCard(s) {
  const g = s.goal;
  return html`
    <article class="card goal-card">
      <div class="goal-top">
        ${progressRing(s.ratio, { size: 72, stroke: 8, color: g.color })}
        <div class="grow" style="flex:1;min-width:0">
          <h2 style="font-size:17px">${g.name}</h2>
          <p class="small faint">${g.note || `Target ${dateLabel(g.targetDate, true)}`}</p>
        </div>
        <span class="chip ${s.remaining === 0 ? 'chip-good' : s.onTrack ? 'chip-pine' : 'chip-warn'}">${s.remaining === 0 ? 'Reached' : s.onTrack ? 'On track' : 'Needs a boost'}</span>
      </div>
      ${progressBar(s.ratio, { thick: true, color: g.color })}
      <dl class="kv">
        <div><dt>Saved</dt><dd>${money(s.saved, { round: true })}</dd></div>
        <div><dt>Target</dt><dd>${money(g.target, { round: true })}</dd></div>
        <div><dt>To go</dt><dd>${money(s.remaining, { round: true })}</dd></div>
      </dl>
      <p class="small muted">${s.remaining === 0 ? 'Goal reached. Time to pick the next one.' : html`Save <strong>${money(s.needed, { round: true })}/month</strong> to reach it by ${monthLabel(g.targetDate.slice(0, 7))}. ${s.projected ? html`At your current ${money(s.pace, { round: true })}/month you finish around <strong>${monthLabel(s.projected)}</strong>.` : 'No regular contributions yet.'}`}</p>
      <div class="btn-row">
        <button class="btn btn-sm btn-primary" data-action="contribute" data-id="${g.id}">${raw(icon('plus'))}Add money</button>
        <button class="btn btn-sm" data-action="edit" data-id="${g.id}">${raw(icon('edit'))}Edit</button>
      </div>
    </article>`;
}

function openContribution(goal) {
  const s = goalStatus(goal);
  openModal({
    title: `Add money to ${goal.name}`,
    submitLabel: 'Add to goal',
    body: html`
      <div class="form-grid">
        <label class="field"><span>Amount</span>${moneyInput('amount', s.needed || 100, currencySymbol(), 'required min="1"')}</label>
        <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${today()}" required></label>
      </div>
      <p class="small faint mt">${money(s.remaining)} to go. This is recorded as a savings transfer in this month’s budget.</p>`,
    onSubmit: (d) => {
      contributeToGoal(goal.id, Number(d.get('amount')), d.get('date'));
      toast(`Added ${money(Number(d.get('amount')))} to ${goal.name}`);
    },
  });
}
