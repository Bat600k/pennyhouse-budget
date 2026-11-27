// Debt payoff page: every debt with its rate and minimum, and a planner that compares the avalanche
// (highest rate first) and snowball (smallest balance first) methods for any extra monthly payment.

import { html, mount, onAction, raw } from '../ui.js';
import { icon } from '../icons.js';
import { money, monthLabel, shiftMonth, currentMonth, monthShort } from '../format.js';
import { getState } from '../store.js';
import { payoffPlan } from '../calc.js';
import { areaChart } from '../charts.js';
import { statCard, emptyState } from './parts.js';
import { openDebtForm } from '../forms.js';
import { replaceParams, refresh } from '../router.js';

export function render(root, params) {
  const { debts } = getState();
  const extra = Math.max(0, Number(params.extra ?? 200));
  const strategy = params.strategy === 'snowball' ? 'snowball' : 'avalanche';
  const total = debts.reduce((a, d) => a + d.balance, 0);
  const minimums = debts.reduce((a, d) => a + d.minPayment, 0);

  if (!debts.length) {
    mount(root, html`<div class="card">${emptyState('No debts recorded. If you have a card, loan or mortgage balance, add it to plan the payoff.', 'Add a debt', 'add')}</div>`);
    onAction(root, { add: () => openDebtForm() });
    return;
  }

  const plan = payoffPlan(debts, extra, strategy);
  const other = payoffPlan(debts, extra, strategy === 'avalanche' ? 'snowball' : 'avalanche');
  const minOnly = payoffPlan(debts, 0, strategy);
  const saved = minOnly.totalInterest - plan.totalInterest;
  const weighted = debts.reduce((a, d) => a + d.apr * d.balance, 0) / Math.max(1, total);
  const step = Math.max(1, Math.ceil(plan.timeline.length / 24));
  const curve = [{ label: 'Now', value: total }, ...plan.timeline.filter((_, i) => (i + 1) % step === 0 || i === plan.timeline.length - 1).map((v, i, arr) => ({ label: monthShort(shiftMonth(currentMonth(), Math.min((i + 1) * step, plan.months))), value: v, last: i === arr.length - 1 }))];

  mount(root, html`
    <div class="page-intro">
      <p>Pay the minimum on everything, then point every extra dollar at one debt. When it is gone, its payment rolls onto the next.</p>
      <button class="btn btn-primary" data-action="add">${raw(icon('plus'))}Add debt</button>
    </div>

    <section class="grid grid-4">
      ${statCard({ label: 'Total owed', value: money(total, { round: true }), note: `${debts.length} debts · avg. ${weighted.toFixed(1)}% APR`, hero: true })}
      ${statCard({ label: 'Debt-free by', value: monthLabel(plan.debtFree), note: `${plan.months} months with ${money(extra, { round: true })} extra` })}
      ${statCard({ label: 'Interest you will pay', value: money(plan.totalInterest, { round: true }), note: `${money(saved, { round: true })} less than minimums only` })}
      ${statCard({ label: 'Monthly payment', value: money(plan.monthlyBudget, { round: true }), note: `${money(minimums, { round: true })} minimums + ${money(extra, { round: true })} extra` })}
    </section>

    <section class="grid grid-main mt">
      <article class="card">
        <div class="card-head"><div><h2>Payoff planner</h2><p class="sub">Change the extra amount or the method</p></div>
          <div class="segmented" role="group" aria-label="Payoff method">
            <button type="button" data-action="strategy" data-value="avalanche" aria-pressed="${strategy === 'avalanche'}">Avalanche</button>
            <button type="button" data-action="strategy" data-value="snowball" aria-pressed="${strategy === 'snowball'}">Snowball</button>
          </div>
        </div>
        <label class="field"><span>Extra each month: <strong data-extra-label>${money(extra, { round: true })}</strong></span>
          <input type="range" min="0" max="1500" step="25" value="${extra}" data-extra aria-label="Extra payment per month"></label>
        <div class="mt">${areaChart(curve, { height: 190, color: 'var(--apricot-deep)' })}</div>
        <p class="small muted mt">${strategy === 'avalanche' ? 'Avalanche' : 'Snowball'} finishes in <strong>${plan.months} months</strong> with <strong>${money(plan.totalInterest, { round: true })}</strong> interest. ${strategy === 'avalanche' ? 'Snowball' : 'Avalanche'} would take ${other.months} months and cost ${money(other.totalInterest, { round: true })}${other.totalInterest > plan.totalInterest ? `, ${money(other.totalInterest - plan.totalInterest, { round: true })} more` : other.totalInterest < plan.totalInterest ? `, ${money(plan.totalInterest - other.totalInterest, { round: true })} less, but quick wins can keep you motivated` : ''}.</p>
      </article>

      <article class="card">
        <div class="card-head"><div><h2>Payoff order</h2><p class="sub">When each debt is cleared</p></div></div>
        <ol class="list">
          ${plan.order.map((o, i) => html`<li class="list-item"><span class="cat-icon" style="background:var(--apricot-tint);color:var(--apricot-deep)">${i + 1}</span><div class="grow"><p class="title">${o.name}</p><p class="meta">${money(o.interest, { round: true })} interest</p></div><span class="chip chip-good">${monthLabel(o.paidOff, 'short')}</span></li>`)}
        </ol>
      </article>
    </section>

    <section class="card card-flush mt">
      <div class="card-head"><div><h2>Your debts</h2><p class="sub">Click a row to update a balance</p></div></div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Debt</th><th class="num">Balance</th><th class="num">APR</th><th class="num">Minimum</th><th class="num hide-sm">Interest / month</th></tr></thead>
          <tbody>${debts.map((d) => html`<tr data-action="edit" data-id="${d.id}" style="cursor:pointer"><td><strong>${d.name}</strong><br><span class="small faint">${d.note}</span></td><td class="num">${money(d.balance)}</td><td class="num">${d.apr.toFixed(1)}%</td><td class="num">${money(d.minPayment)}</td><td class="num hide-sm bad">${money(d.balance * d.apr / 1200)}</td></tr>`)}</tbody>
          <tfoot><tr><td>Total</td><td class="num">${money(total)}</td><td class="num">${weighted.toFixed(1)}%</td><td class="num">${money(minimums)}</td><td class="num hide-sm">${money(debts.reduce((a, d) => a + d.balance * d.apr / 1200, 0))}</td></tr></tfoot>
        </table>
      </div>
    </section>`);

  const slider = root.querySelector('[data-extra]');
  slider.addEventListener('input', () => { root.querySelector('[data-extra-label]').textContent = money(Number(slider.value), { round: true }); });
  slider.addEventListener('change', () => { replaceParams({ strategy, extra: slider.value }); refresh(); });
  onAction(root, {
    add: () => openDebtForm(),
    edit: (el) => openDebtForm(debts.find((d) => d.id === el.dataset.id)),
    strategy: (el) => { replaceParams({ strategy: el.dataset.value, extra }); refresh(); },
  });
}
