// Bills page: the month's recurring bills on a calendar and in a checklist. Marking a bill paid records its
// payment as a transaction (and undoing removes it), so the budget always matches.

import { html, mount, onAction, raw, toast } from '../ui.js';
import { icon } from '../icons.js';
import { currentMonth, money, monthLabel, shiftMonth, daysInMonth, parseDate, today, dateLabel, relativeDays, pad2 } from '../format.js';
import { getState, categoryById, toggleBillPaid } from '../store.js';
import { billsForMonth } from '../calc.js';
import { replaceParams, refresh } from '../router.js';
import { statCard, monthSwitcher, emptyState, categoryIcon } from './parts.js';
import { openBillForm } from '../forms.js';

export function render(root, params) {
  const month = params.month ?? currentMonth();
  const bills = billsForMonth(month);
  const total = bills.reduce((a, b) => a + b.bill.amount, 0);
  const paid = bills.filter((b) => b.paid);
  const paidTotal = paid.reduce((a, b) => a + b.bill.amount, 0);
  const overdue = bills.filter((b) => b.overdue);

  mount(root, html`
    <div class="page-intro">
      ${monthSwitcher(monthLabel(month))}
      <button class="btn btn-primary" data-action="add">${raw(icon('plus'))}Add bill</button>
    </div>

    <section class="grid grid-4">
      ${statCard({ label: 'Bills this month', value: money(total, { round: true }), note: `${bills.length} recurring bills`, hero: true })}
      ${statCard({ label: 'Paid', value: money(paidTotal, { round: true }), note: `${paid.length} of ${bills.length} done`, dot: 'var(--good)' })}
      ${statCard({ label: 'Still to pay', value: money(total - paidTotal, { round: true }), note: overdue.length ? `${overdue.length} overdue` : 'Nothing overdue', dot: overdue.length ? 'var(--bad)' : 'var(--apricot)' })}
      ${statCard({ label: 'On autopay', value: `${getState().bills.filter((b) => b.autopay).length} of ${getState().bills.length}`, note: 'Check those before payday' })}
    </section>

    <section class="grid grid-main mt">
      <article class="card">
        <div class="card-head"><div><h2>Checklist</h2><p class="sub">Tick a bill when it is paid</p></div></div>
        ${bills.length ? html`<ul class="list">${bills.map((b) => html`
          <li class="list-item">
            <button class="icon-btn" data-action="toggle" data-id="${b.bill.id}" data-due="${b.due}" aria-pressed="${b.paid}" aria-label="${b.paid ? 'Mark unpaid' : 'Mark paid'}: ${b.bill.name}" style="border-color:var(--line-strong);${b.paid ? 'background:var(--good);color:#fff;border-color:var(--good)' : ''}">${raw(b.paid ? icon('check') : '')}</button>
            <span class="hide-sm">${categoryIcon(categoryById(b.bill.categoryId), 32)}</span>
            <div class="grow">
              <p class="title" style="${b.paid ? 'text-decoration:line-through;color:var(--ink-faint)' : ''}">${b.bill.name}</p>
              <p class="meta">Due ${dateLabel(b.due)}${!b.paid && month === currentMonth() ? ` · ${relativeDays(b.due)}` : ''}${b.bill.autopay ? ' · autopay' : ''}</p>
            </div>
            <span class="chip hide-sm ${b.paid ? 'chip-good' : b.overdue ? 'chip-bad' : 'chip-warn'}">${b.paid ? 'Paid' : b.overdue ? 'Overdue' : 'Due'}</span>
            <span class="amount" style="text-align:right">${money(b.bill.amount)}</span>
            <button class="icon-btn" data-action="edit" data-id="${b.bill.id}" aria-label="Edit ${b.bill.name}">${raw(icon('edit'))}</button>
          </li>`)}</ul>` : emptyState('No bills yet. Add rent, utilities and subscriptions to see them here.', 'Add bill', 'add')}
      </article>

      <article class="card">
        <div class="card-head"><div><h2>${monthLabel(month)}</h2><p class="sub">Due dates at a glance</p></div></div>
        ${calendar(month, bills)}
        <div class="legend mt"><span><i class="dot" style="background:var(--good)"></i>Paid</span><span><i class="dot" style="background:var(--apricot-deep)"></i>Due</span></div>
      </article>
    </section>`);

  const goMonth = (delta) => { replaceParams({ month: shiftMonth(month, delta) }); refresh(); };
  onAction(root, {
    'prev-month': () => goMonth(-1),
    'next-month': () => goMonth(1),
    add: () => openBillForm(),
    edit: (el) => openBillForm(getState().bills.find((b) => b.id === el.dataset.id)),
    toggle: (el) => {
      const date = el.dataset.due < today() ? el.dataset.due : today() < `${month}-01` ? el.dataset.due : today();
      const nowPaid = toggleBillPaid(el.dataset.id, month, date);
      toast(nowPaid ? 'Marked paid and recorded as a transaction' : 'Payment removed');
    },
  });
}

/** Month grid (weeks start on Monday) with each bill on its due day. */
function calendar(month, bills) {
  const days = daysInMonth(month);
  const lead = (parseDate(`${month}-01`).getDay() + 6) % 7;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(html`<div class="day blank"></div>`);
  for (let d = 1; d <= days; d++) {
    const iso = `${month}-${pad2(d)}`;
    const due = bills.filter((b) => b.due === iso);
    cells.push(html`<div class="day ${iso === today() ? 'today' : ''}"><b>${d}</b>${due.map((b) => html`<span class="pill ${b.paid ? 'paid' : ''}" title="${b.bill.name}: ${money(b.bill.amount)}">${b.bill.name.split(' ')[0]}</span>`)}</div>`);
  }
  return html`<div class="calendar">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => html`<span class="dow">${d}</span>`)}${cells}</div>`;
}
