// Transactions page: every entry with search, month, category and type filters, running totals,
// add/edit/delete, and a CSV export of exactly what is shown.

import { html, mount, onAction, raw, confirmAction, toast, downloadFile } from '../ui.js';
import { icon } from '../icons.js';
import { getState, categoryById, deleteTransaction, newestFirst } from '../store.js';
import { currentMonth, money, monthLabel, dateLabel, weekdayLabel, cents } from '../format.js';
import { replaceParams, refresh } from '../router.js';
import { categoryIcon, emptyState } from './parts.js';
import { openTransactionForm } from '../forms.js';
import { transactionsToCsv } from '../csv.js';

const PAGE = 40;

/** The transactions matching the page filters, newest first. */
export function filterTransactions({ month = '', category = '', type = '', q = '' }) {
  const needle = q.trim().toLowerCase();
  return newestFirst(getState().transactions
    .filter((t) => (!month || t.date.startsWith(month))
      && (!category || t.categoryId === category)
      && (!type || t.type === type)
      && (!needle || `${t.payee} ${t.note ?? ''} ${categoryById(t.categoryId)?.name ?? ''}`.toLowerCase().includes(needle))));
}

export function render(root, params) {
  const month = params.month === 'all' ? '' : params.month ?? currentMonth();
  const filters = { month, category: params.category ?? '', type: params.type ?? '', q: params.q ?? '' };
  const limit = Number(params.limit) || PAGE;
  const rows = filterTransactions(filters);
  const income = cents(rows.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0));
  const spent = cents(rows.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0));
  const months = [...new Set(getState().transactions.map((t) => t.date.slice(0, 7)))].sort().reverse();

  mount(root, html`
    <div class="page-intro">
      <p>Search, filter and fix any entry. Click a row to edit it; everything here feeds your budget and reports.</p>
      <div class="btn-row">
        <button class="btn" data-action="add-income">${raw(icon('income'))}Record income</button>
        <button class="btn" data-action="export">${raw(icon('download'))}Export CSV</button>
      </div>
    </div>

    <div class="card">
      <form class="toolbar" data-filters role="search">
        <input class="input grow" type="search" name="q" value="${filters.q}" placeholder="Search payee, note or category" aria-label="Search transactions" data-focus-key="tx-search">
        <select class="select" name="month" aria-label="Month">
          <option value="">All months</option>
          ${months.map((m) => html`<option value="${m}" ${m === filters.month ? 'selected' : ''}>${monthLabel(m)}</option>`)}
        </select>
        <select class="select" name="category" aria-label="Category">
          <option value="">All categories</option>
          ${getState().categories.map((c) => html`<option value="${c.id}" ${c.id === filters.category ? 'selected' : ''}>${c.name}</option>`)}
        </select>
        <select class="select" name="type" aria-label="Type">
          <option value="">Income & expenses</option>
          <option value="expense" ${filters.type === 'expense' ? 'selected' : ''}>Expenses only</option>
          <option value="income" ${filters.type === 'income' ? 'selected' : ''}>Income only</option>
        </select>
        ${filters.q || filters.category || filters.type || filters.month !== currentMonth() ? html`<button class="btn btn-ghost btn-sm" type="button" data-action="clear">Clear filters</button>` : ''}
      </form>

      <div class="row row-wrap small" style="gap:8px 18px;margin-bottom:12px">
        <span class="muted"><strong>${rows.length}</strong> transactions</span>
        <span class="good">In <strong>${money(income)}</strong></span>
        <span class="bad">Out <strong>${money(spent)}</strong></span>
        <span class="muted">Net <strong>${money(cents(income - spent), { sign: true })}</strong></span>
      </div>

      ${rows.length ? html`
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Date</th><th>Payee</th><th class="hide-sm">Category</th><th class="hide-sm">Note</th><th class="num">Amount</th><th class="hide-sm"><span class="visually-hidden">Actions</span></th></tr></thead>
          <tbody>
            ${rows.slice(0, limit).map((t) => {
              const c = categoryById(t.categoryId);
              return html`<tr data-action="edit" data-id="${t.id}" style="cursor:pointer">
                <td class="num" style="text-align:left"><strong>${dateLabel(t.date)}</strong><br><span class="faint small">${weekdayLabel(t.date)}</span></td>
                <td><div class="row">${categoryIcon(c, 30)}<span>${t.payee}</span></div></td>
                <td class="hide-sm">${c?.name ?? '—'}</td>
                <td class="hide-sm faint">${t.note || '—'}</td>
                <td class="num amount ${t.type === 'income' ? 'income' : ''}">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</td>
                <td class="hide-sm right"><button class="icon-btn" data-action="delete" data-id="${t.id}" aria-label="Delete ${t.payee}">${raw(icon('trash'))}</button></td>
              </tr>`;
            })}
          </tbody>
        </table>
      </div>
      ${rows.length > limit ? html`<p class="mt" style="text-align:center"><button class="btn" data-action="more">Show ${Math.min(PAGE, rows.length - limit)} more</button></p>` : ''}
      ` : emptyState('No transactions match these filters.', 'Clear filters', 'clear')}
    </div>`);

  const form = root.querySelector('[data-filters]');
  const apply = (extra = {}) => {
    const data = Object.fromEntries(new FormData(form));
    replaceParams({ ...data, month: data.month || 'all', ...extra });
    refresh();
  };
  form.addEventListener('change', () => apply());
  form.addEventListener('input', (e) => { if (e.target.name === 'q') apply(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); apply(); });

  onAction(root, {
    'add-income': () => openTransactionForm(null, { type: 'income', categoryId: 'salary' }),
    edit: (el, event) => {
      if (event.target.closest('[data-action="delete"]')) return;
      openTransactionForm(getState().transactions.find((t) => t.id === el.dataset.id));
    },
    delete: async (el) => {
      const tx = getState().transactions.find((t) => t.id === el.dataset.id);
      if (await confirmAction('Delete transaction?', `${tx.payee}, ${money(tx.amount)} on ${dateLabel(tx.date, true)} will be removed.`, 'Delete')) {
        deleteTransaction(tx.id);
        toast('Transaction deleted');
      }
    },
    more: () => { replaceParams({ ...filters, limit: limit + PAGE }); refresh(); },
    clear: () => { replaceParams({}); refresh(); },
    export: () => {
      downloadFile(`pennyhouse-transactions-${filters.month || 'all'}.csv`, transactionsToCsv(rows), 'text/csv');
      toast(`Exported ${rows.length} transactions`);
    },
  });
}
