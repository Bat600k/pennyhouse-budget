// Overview page: this month's headline figures, cash flow, where the money went, budget health,
// bills coming up, savings goals and the latest transactions.

import { html, mount, onAction, progressBar } from '../ui.js';
import { currentMonth, money, monthLabel, monthShort, percent, relativeDays, dateLabel } from '../format.js';
import { getState, newestFirst } from '../store.js';
import { monthTotals, monthlySeries, spendingByCategory, budgetLines, planTotal, safeToSpend, upcomingBills, goalStatus, isFlexible } from '../calc.js';
import { barChart, donutChart, progressRing } from '../charts.js';
import { statCard, transactionItem, categoryIcon, emptyState } from './parts.js';
import { openTransactionForm } from '../forms.js';

export function render(root) {
  const month = currentMonth();
  const totals = monthTotals(month);
  const plan = planTotal(month);
  const safe = safeToSpend(month);
  const firstName = getState().household.members[0] ?? 'there';

  mount(root, html`
    <section class="grid grid-4" aria-label="This month">
      ${statCard({ label: `Left this month`, value: money(totals.net, { round: true }), note: `${money(totals.income, { round: true })} came in during ${monthLabel(month, 'long').split(' ')[0]}`, hero: true })}
      ${statCard({ label: 'Spent so far', value: money(totals.spent, { round: true }), note: `${percent(totals.spent / Math.max(1, plan - plannedSavings()))} of the ${money(plan - plannedSavings(), { round: true })} spending plan`, dot: 'var(--apricot-deep)' })}
      ${statCard({ label: 'Moved to savings', value: money(totals.saved, { round: true }), note: `${percent(totals.saved / Math.max(1, totals.income))} of take-home, into ${getState().goals.length} goals`, dot: 'var(--pine-2)' })}
      ${statCard({ label: 'Safe to spend per day', value: money(safe.perDay), note: `${money(safe.flexibleLeft, { round: true })} flexible budget left · ${safe.daysLeft} days to go`, dot: 'var(--good)' })}
    </section>

    <section class="grid grid-main mt">
      ${cashFlowCard()}
      ${spendingCard(month, totals.spent)}
    </section>

    <section class="grid grid-3 mt">
      ${budgetHealthCard(month)}
      ${billsCard()}
      ${goalsCard()}
    </section>

    <section class="grid grid-main mt">
      ${recentCard(firstName)}
      ${tipsCard(month, totals)}
    </section>`);

  onAction(root, { 'add-tx': () => openTransactionForm() });
}


function plannedSavings() {
  return budgetLines(currentMonth()).find((l) => l.category.id === 'savings')?.planned ?? 0;
}

function cashFlowCard() {
  const series = monthlySeries(6);
  const groups = series.map((m) => ({ label: monthShort(m.month), values: [m.income, m.spent] }));
  const avgNet = series.reduce((a, m) => a + m.income - m.spent, 0) / series.length;
  return html`
    <article class="card">
      <div class="card-head">
        <div><h2>Cash flow</h2><p class="sub">Income and spending, last 6 months</p></div>
        <a class="card-link" href="#/reports">Full report →</a>
      </div>
      ${barChart(groups, [{ name: 'Income', color: 'var(--pine-2)' }, { name: 'Spending', color: 'var(--apricot)' }], { line: series.map((m) => m.income - m.spent), height: 220 })}
      <div class="row spread row-wrap mt small">
        <div class="legend"><span><i class="dot" style="background:var(--pine-2)"></i>Income</span><span><i class="dot" style="background:var(--apricot)"></i>Spending</span><span><i class="dot" style="background:var(--apricot-deep)"></i>Kept (before savings)</span></div>
        <span class="muted">Avg. kept each month <strong>${money(avgNet, { round: true })}</strong></span>
      </div>
    </article>`;
}

function spendingCard(month, spent) {
  const rows = spendingByCategory(month);
  const top = rows.slice(0, 6);
  const rest = rows.slice(6).reduce((a, r) => a + r.amount, 0);
  const slices = top.map((r) => ({ value: r.amount, color: r.category.color, label: r.category.name }));
  if (rest > 0) slices.push({ value: rest, color: '#c9c2b4', label: 'Everything else' });
  return html`
    <article class="card">
      <div class="card-head">
        <div><h2>Where it went</h2><p class="sub">${monthLabel(month)} spending by category</p></div>
        <a class="card-link" href="#/transactions?month=${month}">Details →</a>
      </div>
      ${rows.length ? html`
      <div class="donut-wrap">
        ${donutChart(slices, { center: money(spent, { round: true }), sub: 'spent' })}
        <ul class="breakdown">
          ${slices.map((s) => html`<li><i class="dot" style="background:${s.color}"></i><span>${s.label}</span><span class="amount">${money(s.value, { round: true })}</span><span class="pct">${percent(s.value / spent)}</span></li>`)}
        </ul>
      </div>` : emptyState('No spending recorded this month yet.')}
    </article>`;
}

function budgetHealthCard(month) {
  const lines = budgetLines(month).filter((l) => l.planned > 0 && isFlexible(l.category)).sort((a, b) => b.ratio - a.ratio).slice(0, 5);
  return html`
    <article class="card">
      <div class="card-head"><div><h2>Budget health</h2><p class="sub">Day-to-day categories closest to their limit</p></div><a class="card-link" href="#/budget">Budget →</a></div>
      <ul class="list">
        ${lines.map((l) => html`
          <li class="list-item" style="flex-wrap:wrap;gap:8px 12px">
            ${categoryIcon(l.category, 30)}
            <div class="grow"><p class="title">${l.category.name}</p><p class="meta">${money(l.spent, { round: true })} of ${money(l.planned, { round: true })}</p></div>
            <span class="chip ${l.ratio > 1 ? 'chip-bad' : l.ratio > 0.9 ? 'chip-warn' : 'chip-good'}">${l.left >= 0 ? `${money(l.left, { round: true })} left` : `${money(-l.left, { round: true })} over`}</span>
            <div style="flex-basis:100%">${progressBar(l.ratio)}</div>
          </li>`)}
      </ul>
    </article>`;
}

function billsCard() {
  const bills = upcomingBills(14).slice(0, 5);
  const total = bills.reduce((a, b) => a + b.bill.amount, 0);
  return html`
    <article class="card">
      <div class="card-head"><div><h2>Bills due soon</h2><p class="sub">Next 14 days · ${money(total, { round: true })}</p></div><a class="card-link" href="#/bills">All bills →</a></div>
      ${bills.length ? html`<ul class="list">${bills.map((b) => html`
        <li class="list-item">
          <div class="cat-icon" style="background:var(--apricot-tint);color:var(--apricot-deep);flex-direction:column;gap:0;line-height:1"><small style="font-size:9px;text-transform:uppercase">${dateLabel(b.due).split(' ')[0]}</small><b>${Number(b.due.slice(8))}</b></div>
          <div class="grow"><p class="title">${b.bill.name}</p><p class="meta">${b.overdue ? 'Overdue' : `Due ${relativeDays(b.due)}`}${b.bill.autopay ? ' · autopay' : ''}</p></div>
          <span class="amount">${money(b.bill.amount)}</span>
        </li>`)}</ul>` : emptyState('Nothing due in the next two weeks.')}
    </article>`;
}

function goalsCard() {
  const goals = getState().goals.slice(0, 3);
  return html`
    <article class="card">
      <div class="card-head"><div><h2>Savings goals</h2><p class="sub">${getState().goals.length} goals in progress</p></div><a class="card-link" href="#/goals">Goals →</a></div>
      ${goals.length ? html`<ul class="list">${goals.map((g) => {
        const s = goalStatus(g);
        return html`<li class="list-item">${progressRing(s.ratio, { size: 48, stroke: 5, color: g.color })}<div class="grow"><p class="title">${g.name}</p><p class="meta">${money(s.saved, { round: true })} of ${money(g.target, { round: true })}</p></div><span class="chip ${s.onTrack ? 'chip-good' : 'chip-warn'}">${s.onTrack ? 'On track' : 'Behind'}</span></li>`;
      })}</ul>` : emptyState('No goals yet.')}
    </article>`;
}

function recentCard(firstName) {
  const recent = newestFirst(getState().transactions).slice(0, 6);
  return html`
    <article class="card">
      <div class="card-head"><div><h2>Recent activity</h2><p class="sub">Welcome back, ${firstName}</p></div><div class="row"><button class="btn btn-sm" data-action="add-tx">+ Add</button><a class="card-link" href="#/transactions">See all →</a></div></div>
      <ul class="list">${recent.map(transactionItem)}</ul>
    </article>`;
}

/** Plain-language observations drawn from this month's numbers. */
function tipsCard(month, totals) {
  const lines = budgetLines(month).filter((l) => l.planned > 0 && l.category.id !== 'savings');
  const over = lines.filter((l) => l.ratio > 1).sort((a, b) => a.left - b.left);
  const roomy = lines.filter((l) => l.ratio < 0.6 && l.category.group === 'Wants').sort((a, b) => b.left - a.left);
  const notes = [];
  if (over[0]) notes.push(html`<strong>${over[0].category.name}</strong> is ${money(-over[0].left, { round: true })} over plan. Move money from ${roomy[0] ? html`<strong>${roomy[0].category.name}</strong> (${money(roomy[0].left, { round: true })} unused)` : 'a category with room'} to stay balanced.`);
  if (totals.savingsRate >= 0.15) notes.push(html`You are keeping <strong>${percent(totals.savingsRate)}</strong> of take-home pay this month, above the 15% many planners aim for.`);
  const bills = upcomingBills(7).filter((b) => !b.bill.autopay);
  if (bills.length) notes.push(html`${bills.length} manual bill${bills.length > 1 ? 's' : ''} due this week: ${bills.map((b) => b.bill.name).join(', ')}.`);
  if (!notes.length) notes.push('Every category is within plan. Nice and steady.');
  return html`
    <article class="card">
      <div class="card-head"><div><h2>Worth a look</h2><p class="sub">Spotted in your numbers</p></div></div>
      <ul class="list">${notes.map((n) => html`<li class="list-item"><span class="cat-icon" style="background:var(--pine-tint);color:var(--pine-2)">✦</span><p class="grow small">${n}</p></li>`)}</ul>
    </article>`;
}
