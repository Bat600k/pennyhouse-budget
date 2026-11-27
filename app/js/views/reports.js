// Reports page: income against spending over 6 or 12 months, the savings rate, each category's trend,
// a month-by-month table and the biggest payees, with print and CSV export.

import { html, mount, onAction, raw, downloadFile, toast } from '../ui.js';
import { icon } from '../icons.js';
import { currentMonth, money, monthShort, monthLabel, percent, cents } from '../format.js';
import { getState, expenseCategories, categoryById } from '../store.js';
import { monthlySeries, spendingByCategory } from '../calc.js';
import { barChart, sparkline } from '../charts.js';
import { statCard, categoryIcon } from './parts.js';
import { replaceParams, refresh } from '../router.js';

export function render(root, params) {
  const range = params.range === '6' ? 6 : 12;
  const series = monthlySeries(range);
  const months = series.map((m) => m.month);
  const income = cents(series.reduce((a, m) => a + m.income, 0));
  const spent = cents(series.reduce((a, m) => a + m.spent, 0));
  const saved = cents(series.reduce((a, m) => a + m.saved, 0));
  const rate = income ? (income - spent) / income : 0;
  const trends = categoryTrends(months);
  const payees = topPayees(months);

  mount(root, html`
    <div class="page-intro">
      <div class="segmented no-print" role="group" aria-label="Report period">
        <button type="button" data-action="range" data-value="6" aria-pressed="${range === 6}">6 months</button>
        <button type="button" data-action="range" data-value="12" aria-pressed="${range === 12}">12 months</button>
      </div>
      <div class="btn-row no-print">
        <button class="btn" data-action="print">${raw(icon('print'))}Print</button>
        <button class="btn" data-action="export">${raw(icon('download'))}Export summary</button>
      </div>
    </div>

    <section class="grid grid-4">
      ${statCard({ label: 'Income', value: money(income, { round: true }), note: `${monthLabel(months[0], 'short')} – ${monthLabel(months.at(-1), 'short')}`, hero: true })}
      ${statCard({ label: 'Spending', value: money(spent, { round: true }), note: `${money(spent / range, { round: true })} a month on average`, dot: 'var(--apricot)' })}
      ${statCard({ label: 'Moved to savings', value: money(saved, { round: true }), note: `${money(saved / range, { round: true })} a month`, dot: 'var(--pine-2)' })}
      ${statCard({ label: 'Kept before savings', value: percent(rate, 1), note: 'Share of income not spent', dot: 'var(--good)' })}
    </section>

    <section class="card mt">
      <div class="card-head"><div><h2>Income vs spending</h2><p class="sub">The line shows what was kept each month</p></div>
        <div class="legend"><span><i class="dot" style="background:var(--pine-2)"></i>Income</span><span><i class="dot" style="background:var(--apricot)"></i>Spending</span><span><i class="dot" style="background:var(--apricot-deep)"></i>Kept</span></div></div>
      ${barChart(series.map((m) => ({ label: monthShort(m.month), values: [m.income, m.spent] })), [{ name: 'Income', color: 'var(--pine-2)' }, { name: 'Spending', color: 'var(--apricot)' }], { line: series.map((m) => m.income - m.spent), width: 900, height: 250 })}
    </section>

    <section class="grid grid-main mt">
      <article class="card card-flush">
        <div class="card-head"><div><h2>Category trends</h2><p class="sub">Monthly spending per category</p></div></div>
        <div class="table-wrap"><table class="table">
          <thead><tr><th>Category</th><th class="hide-sm">Trend</th><th class="num">Avg / month</th><th class="num">Last month</th><th class="num hide-sm">Total</th></tr></thead>
          <tbody>${trends.map((t) => html`<tr>
            <td><div class="row">${categoryIcon(t.category, 28)}<a href="#/transactions?category=${t.category.id}&month=all" style="color:inherit">${t.category.name}</a></div></td>
            <td class="hide-sm">${sparkline(t.values, { color: t.category.color })}</td>
            <td class="num">${money(t.avg, { round: true })}</td>
            <td class="num"><span class="${t.change > 0.1 ? 'bad' : t.change < -0.1 ? 'good' : ''}">${money(t.last, { round: true })}</span><br><span class="small faint">${t.change >= 0 ? '+' : '−'}${percent(Math.abs(t.change))} vs avg</span></td>
            <td class="num hide-sm">${money(t.total, { round: true })}</td></tr>`)}</tbody>
        </table></div>
      </article>

      <article class="card">
        <div class="card-head"><div><h2>Biggest payees</h2><p class="sub">Where the most money went</p></div></div>
        <ol class="list">${payees.map((p, i) => html`<li class="list-item"><span class="faint" style="width:18px">${i + 1}</span><div class="grow"><p class="title">${p.payee}</p><p class="meta">${p.count} payments · ${categoryById(p.categoryId)?.name ?? ''}</p></div><span class="amount">${money(p.total, { round: true })}</span></li>`)}</ol>
      </article>
    </section>

    <section class="card card-flush mt">
      <div class="card-head"><div><h2>Month by month</h2><p class="sub">The full picture for each month</p></div></div>
      <div class="table-wrap"><table class="table">
        <thead><tr><th>Month</th><th class="num">Income</th><th class="num">Spending</th><th class="num">To savings</th><th class="num">Left over</th><th class="num">Kept</th></tr></thead>
        <tbody>${[...series].reverse().map((m) => html`<tr><td><a href="#/transactions?month=${m.month}" style="color:inherit"><strong>${monthLabel(m.month)}</strong></a>${m.month === currentMonth() ? html` <span class="chip chip-pine">so far</span>` : ''}</td><td class="num good">${money(m.income)}</td><td class="num">${money(m.spent)}</td><td class="num">${money(m.saved)}</td><td class="num ${m.net < 0 ? 'bad' : ''}">${money(m.net)}</td><td class="num">${percent(Math.max(-1, m.savingsRate))}</td></tr>`)}</tbody>
        <tfoot><tr><td>Total</td><td class="num">${money(income)}</td><td class="num">${money(spent)}</td><td class="num">${money(saved)}</td><td class="num">${money(income - spent - saved)}</td><td class="num">${percent(rate)}</td></tr></tfoot>
      </table></div>
    </section>`);

  onAction(root, {
    range: (el) => { replaceParams({ range: el.dataset.value }); refresh(); },
    print: () => window.print(),
    export: () => {
      const lines = ['month,income,spending,to_savings,left_over,kept_rate', ...series.map((m) => [m.month, m.income.toFixed(2), m.spent.toFixed(2), m.saved.toFixed(2), m.net.toFixed(2), m.savingsRate.toFixed(4)].join(','))];
      downloadFile(`pennyhouse-report-${months[0]}-to-${months.at(-1)}.csv`, lines.join('\r\n'), 'text/csv');
      toast('Report exported');
    },
  });
}

/** Per category: monthly values, average, last full month and its change against the average. */
function categoryTrends(months) {
  const perMonth = months.map((m) => new Map(spendingByCategory(m).map((r) => [r.category.id, r.amount])));
  const fullMonths = months.slice(0, -1);
  return expenseCategories().filter((c) => c.id !== 'savings').map((category) => {
    const values = perMonth.map((map) => map.get(category.id) ?? 0);
    const total = cents(values.reduce((a, v) => a + v, 0));
    const avg = cents(values.slice(0, -1).reduce((a, v) => a + v, 0) / Math.max(1, fullMonths.length));
    const last = values.at(-2) ?? 0;
    return { category, values, total, avg, last, change: avg ? (last - avg) / avg : 0 };
  }).filter((t) => t.total > 0).sort((a, b) => b.total - a.total);
}

function topPayees(months) {
  const totals = new Map();
  for (const t of getState().transactions) {
    if (t.type !== 'expense' || t.categoryId === 'savings' || !months.includes(t.date.slice(0, 7))) continue;
    const row = totals.get(t.payee) ?? { payee: t.payee, categoryId: t.categoryId, total: 0, count: 0 };
    row.total += t.amount;
    row.count++;
    totals.set(t.payee, row);
  }
  return [...totals.values()].sort((a, b) => b.total - a.total).slice(0, 8);
}
