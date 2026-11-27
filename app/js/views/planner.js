// Planning tools page: a 50/30/20 split checked against real spending, an emergency fund calculator fed by
// the household's essential costs, and a savings growth calculator. Results update as you type.

import { html, mount, raw, markup, moneyInput, progressBar } from '../ui.js';
import { currencySymbol, money, percent, currentMonth, shiftMonth, monthLabel, cents } from '../format.js';
import { getState } from '../store.js';
import { expectedMonthlyIncome, spendingByCategory, essentialMonthlyCost, goalBalance } from '../calc.js';

export function render(root) {
  const sym = currencySymbol();
  const income = Math.round(expectedMonthlyIncome());
  const rainy = getState().goals.find((g) => /rainy|emergency/i.test(g.name));
  const essentials = Math.round(essentialMonthlyCost());

  mount(root, html`
    <div class="page-intro"><p>Three quick calculators for the questions households ask most. They start from your own numbers; change any box to try another plan.</p></div>
    <section class="grid grid-3">
      <article class="card" data-tool="split">
        <div class="card-head"><div><h2>50/30/20 check</h2><p class="sub">Needs, wants and savings against a classic guide</p></div></div>
        <label class="field"><span>Monthly take-home pay</span>${moneyInput('income', income, sym)}</label>
        <div class="mt" data-out></div>
      </article>

      <article class="card" data-tool="emergency">
        <div class="card-head"><div><h2>Emergency fund</h2><p class="sub">How big a cushion, and how long to build it</p></div></div>
        <div class="stack" style="gap:12px">
          <label class="field"><span>Essential costs per month</span>${moneyInput('essentials', essentials, sym)}</label>
          <label class="field"><span>Months of cover: <strong data-months-label>6</strong></span><input type="range" name="months" min="3" max="12" value="6"></label>
          <label class="field"><span>Already saved</span>${moneyInput('saved', rainy ? Math.round(goalBalance(rainy)) : 0, sym)}</label>
          <label class="field"><span>You can add per month</span>${moneyInput('monthly', rainy?.monthly || 300, sym)}</label>
        </div>
        <div class="mt" data-out></div>
      </article>

      <article class="card" data-tool="growth">
        <div class="card-head"><div><h2>Savings growth</h2><p class="sub">What steady saving turns into</p></div></div>
        <div class="stack" style="gap:12px">
          <label class="field"><span>Starting amount</span>${moneyInput('start', 5000, sym)}</label>
          <label class="field"><span>Added each month</span>${moneyInput('monthly', 250, sym)}</label>
          <div class="form-grid">
            <label class="field"><span>Yearly interest %</span><input class="input" type="number" name="rate" value="4" step="0.1" min="0" max="20"></label>
            <label class="field"><span>Years</span><input class="input" type="number" name="years" value="10" min="1" max="50"></label>
          </div>
        </div>
        <div class="mt" data-out></div>
      </article>
    </section>
    <p class="small faint mt">These are planning estimates, not financial advice. Interest is compounded monthly; real returns vary.</p>`);

  const tools = { split: drawSplit, emergency: drawEmergency, growth: drawGrowth };
  root.querySelectorAll('[data-tool]').forEach((card) => {
    const draw = () => {
      const values = Object.fromEntries([...card.querySelectorAll('input')].map((i) => [i.name, Math.max(0, Number(i.value) || 0)]));
      card.querySelector('[data-out]').innerHTML = markup(tools[card.dataset.tool](values, card));
    };
    card.addEventListener('input', draw);
    draw();
  });
}

/** Last full month's spending by group, compared with 50% needs, 30% wants, 20% savings. */
function drawSplit({ income }) {
  const last = shiftMonth(currentMonth(), -1);
  const actual = { Needs: 0, Wants: 0, Savings: 0 };
  for (const r of spendingByCategory(last, { includeSavings: true })) actual[r.category.group] += r.amount;
  const rows = [['Needs', 0.5, 'var(--pine-2)'], ['Wants', 0.3, 'var(--apricot-deep)'], ['Savings', 0.2, 'var(--good)']];
  return html`
    <ul class="list">${rows.map(([group, share, color]) => {
      const target = income * share;
      const ratio = target ? actual[group] / target : 0;
      return html`<li class="list-item" style="flex-wrap:wrap;gap:6px 10px">
        <div class="grow"><p class="title"><i class="dot" style="background:${color}"></i> ${group} · ${percent(share)}</p><p class="meta">Guide ${money(target, { round: true })} · ${monthLabel(last, 'short')} actual ${money(actual[group], { round: true })}</p></div>
        <span class="chip ${group === 'Savings' ? (ratio >= 1 ? 'chip-good' : 'chip-warn') : ratio <= 1 ? 'chip-good' : 'chip-warn'}">${percent(income ? actual[group] / income : 0)}</span>
        <div style="flex-basis:100%">${progressBar(ratio)}</div></li>`;
    })}</ul>`;
}

function drawEmergency({ essentials, months, saved, monthly }, card) {
  card.querySelector('[data-months-label]').textContent = months;
  const target = essentials * months;
  const gap = Math.max(0, target - saved);
  const wait = monthly > 0 ? Math.ceil(gap / monthly) : null;
  return html`
    <div class="callout"><p>Aim for <strong>${money(target, { round: true })}</strong> (${months} months of essentials). ${gap === 0 ? 'You are fully covered.' : html`You need <strong>${money(gap, { round: true })}</strong> more${wait ? html`, about <strong>${wait} months</strong> at ${money(monthly, { round: true })}/month (${monthLabel(shiftMonth(currentMonth(), wait))})` : ''}.`}</p></div>
    <div class="mt">${progressBar(target ? saved / target : 0, { thick: true })}</div>
    <p class="small faint mt">${percent(target ? Math.min(1, saved / target) : 0)} covered today.</p>`;
}

function drawGrowth({ start, monthly, rate, years }) {
  const r = rate / 1200;
  const n = Math.round(years * 12);
  const future = r ? start * (1 + r) ** n + monthly * (((1 + r) ** n - 1) / r) : start + monthly * n;
  const contributed = start + monthly * n;
  return html`
    <dl class="kv">
      <div><dt>In ${years} yrs</dt><dd>${money(future, { round: true })}</dd></div>
      <div><dt>You add</dt><dd>${money(contributed, { round: true })}</dd></div>
      <div><dt>Interest</dt><dd class="good">${money(cents(future - contributed), { round: true })}</dd></div>
    </dl>
    <div class="mt">${progressBar(future ? contributed / future : 0, { thick: true })}</div>
    <p class="small faint mt">${raw(`${percent(future ? (future - contributed) / future : 0)} of the final balance comes from interest.`)}</p>`;
}
