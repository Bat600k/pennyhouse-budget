// Shared add/edit forms opened from several pages: transactions, bills, goals, debts and income sources.

import { html, markup, openModal, moneyInput, toast } from './ui.js';
import { currencySymbol, today } from './format.js';
import {
  getState, expenseCategories, incomeCategories, saveTransaction, deleteTransaction, saveBill, deleteBill,
  saveGoal, deleteGoal, saveDebt, deleteDebt, saveIncomeSource, deleteIncomeSource,
} from './store.js';

const categoryOptions = (list, selected) => list.map((c) => html`<option value="${c.id}" ${c.id === selected ? 'selected' : ''}>${c.name}</option>`);

/** Add or edit a transaction. `preset` fills fields for a new one (for example { type: 'income' }). */
export function openTransactionForm(tx = null, preset = {}) {
  const t = tx ?? { type: 'expense', date: today(), amount: '', categoryId: 'groceries', payee: '', note: '', ...preset };
  const isEdit = Boolean(tx);
  const optionsFor = (type) => categoryOptions(type === 'income' ? incomeCategories() : expenseCategories(), t.categoryId);
  const closed = openModal({
    title: isEdit ? 'Edit transaction' : 'Add a transaction',
    submitLabel: isEdit ? 'Save changes' : 'Add transaction',
    body: html`
      <div class="form-grid">
        <div class="field span-2">
          <span>Type</span>
          <div class="segmented" role="group" aria-label="Transaction type">
            <button type="button" data-type="expense" aria-pressed="${t.type === 'expense'}">Expense</button>
            <button type="button" data-type="income" aria-pressed="${t.type === 'income'}">Income</button>
          </div>
          <input type="hidden" name="type" value="${t.type}">
        </div>
        <label class="field"><span>Amount</span>${moneyInput('amount', t.amount, currencySymbol(), 'required min="0.01"')}</label>
        <label class="field"><span>Date</span><input class="input" type="date" name="date" value="${t.date}" required></label>
        <label class="field span-2"><span>Payee or source</span><input class="input" name="payee" value="${t.payee}" placeholder="e.g. Greenbasket Market" required maxlength="80"></label>
        <label class="field"><span>Category</span><select class="select" name="categoryId" data-category>${optionsFor(t.type)}</select></label>
        <label class="field"><span>Note</span><input class="input" name="note" value="${t.note ?? ''}" maxlength="120" placeholder="Optional"></label>
      </div>`,
    actions: isEdit ? [{ label: 'Delete', cls: 'btn-danger left', run: () => { deleteTransaction(tx.id); toast('Transaction deleted'); } }] : [],
    onSubmit: (data) => {
      saveTransaction({ ...(tx ?? {}), type: data.get('type'), amount: data.get('amount'), date: data.get('date'), payee: data.get('payee').trim(), categoryId: data.get('categoryId'), note: data.get('note').trim() });
      toast(isEdit ? 'Transaction updated' : 'Transaction added');
    },
  });
  wireTypeToggle(optionsFor);
  return closed;
}

/** The Expense/Income switch: swaps the category list to match the chosen type. */
function wireTypeToggle(optionsFor) {
  const form = document.querySelector('.modal');
  form.querySelectorAll('[data-type]').forEach((btn) => btn.addEventListener('click', () => {
    form.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    form.elements.type.value = btn.dataset.type;
    form.querySelector('[data-category]').innerHTML = markup(optionsFor(btn.dataset.type));
  }));
}

export function openBillForm(bill = null) {
  const b = bill ?? { name: '', amount: '', dueDay: 1, categoryId: 'utilities', autopay: false };
  return openModal({
    title: bill ? 'Edit bill' : 'Add a bill',
    submitLabel: bill ? 'Save bill' : 'Add bill',
    body: html`
      <div class="form-grid">
        <label class="field span-2"><span>Bill name</span><input class="input" name="name" value="${b.name}" required maxlength="60" placeholder="e.g. Northgrid Electric"></label>
        <label class="field"><span>Usual amount</span>${moneyInput('amount', b.amount, currencySymbol(), 'required')}</label>
        <label class="field"><span>Due day of month</span><input class="input" type="number" name="dueDay" min="1" max="31" value="${b.dueDay}" required></label>
        <label class="field"><span>Category</span><select class="select" name="categoryId">${categoryOptions(expenseCategories(), b.categoryId)}</select></label>
        <label class="field" style="justify-content:flex-end"><span class="check"><input type="checkbox" name="autopay" ${b.autopay ? 'checked' : ''}> Paid automatically</span></label>
      </div>`,
    actions: bill ? [{ label: 'Delete', cls: 'btn-danger left', run: () => { deleteBill(bill.id); toast('Bill removed'); } }] : [],
    onSubmit: (d) => {
      saveBill({ ...(bill ?? {}), name: d.get('name').trim(), amount: d.get('amount'), dueDay: d.get('dueDay'), categoryId: d.get('categoryId'), autopay: d.get('autopay') === 'on' });
      toast(bill ? 'Bill saved' : 'Bill added');
    },
  });
}

export function openGoalForm(goal = null) {
  const g = goal ?? { name: '', target: '', startBalance: 0, targetDate: `${Number(today().slice(0, 4)) + 1}-12-01`, monthly: '', color: '#175a5b', icon: 'target', note: '' };
  const colors = ['#175a5b', '#3a9fa0', '#c9773a', '#6d6aa8', '#c75f7a', '#5a9e6f'];
  return openModal({
    title: goal ? 'Edit goal' : 'New savings goal',
    submitLabel: goal ? 'Save goal' : 'Create goal',
    body: html`
      <div class="form-grid">
        <label class="field span-2"><span>What are you saving for?</span><input class="input" name="name" value="${g.name}" required maxlength="50" placeholder="e.g. New roof"></label>
        <label class="field"><span>Target amount</span>${moneyInput('target', g.target, currencySymbol(), 'required min="1"')}</label>
        <label class="field"><span>Target date</span><input class="input" type="date" name="targetDate" value="${g.targetDate}" required></label>
        ${goal ? '' : html`<label class="field"><span>Already saved</span>${moneyInput('startBalance', g.startBalance, currencySymbol())}</label>`}
        <label class="field"><span>Planned per month</span>${moneyInput('monthly', g.monthly, currencySymbol())}</label>
        <label class="field span-2"><span>Note</span><input class="input" name="note" value="${g.note}" maxlength="100" placeholder="Why it matters"></label>
        <div class="field span-2"><span>Colour</span><div class="row">${colors.map((c) => html`<label class="check"><input type="radio" name="color" value="${c}" ${c === g.color ? 'checked' : ''}><i class="dot" style="background:${c};width:18px;height:18px"></i></label>`)}</div></div>
      </div>`,
    actions: goal ? [{ label: 'Delete', cls: 'btn-danger left', run: () => { deleteGoal(goal.id); toast('Goal deleted'); } }] : [],
    onSubmit: (d) => {
      saveGoal({ ...(goal ?? {}), name: d.get('name').trim(), target: d.get('target'), targetDate: d.get('targetDate'), startBalance: d.get('startBalance') ?? g.startBalance, monthly: d.get('monthly'), note: d.get('note').trim(), color: d.get('color') ?? g.color, icon: g.icon });
      toast(goal ? 'Goal saved' : 'Goal created');
    },
  });
}

export function openDebtForm(debt = null) {
  const d0 = debt ?? { name: '', balance: '', apr: '', minPayment: '', note: '' };
  return openModal({
    title: debt ? 'Edit debt' : 'Add a debt',
    submitLabel: debt ? 'Save debt' : 'Add debt',
    body: html`
      <div class="form-grid">
        <label class="field span-2"><span>Name</span><input class="input" name="name" value="${d0.name}" required maxlength="60" placeholder="e.g. Store card"></label>
        <label class="field"><span>Balance owed</span>${moneyInput('balance', d0.balance, currencySymbol(), 'required')}</label>
        <label class="field"><span>Interest rate (APR %)</span><input class="input" type="number" name="apr" step="0.01" min="0" max="99" value="${d0.apr}" required></label>
        <label class="field"><span>Minimum payment</span>${moneyInput('minPayment', d0.minPayment, currencySymbol(), 'required min="1"')}</label>
        <label class="field"><span>Note</span><input class="input" name="note" value="${d0.note}" maxlength="80"></label>
      </div>`,
    actions: debt ? [{ label: 'Delete', cls: 'btn-danger left', run: () => { deleteDebt(debt.id); toast('Debt removed'); } }] : [],
    onSubmit: (d) => {
      saveDebt({ ...(debt ?? {}), name: d.get('name').trim(), balance: d.get('balance'), apr: d.get('apr'), minPayment: d.get('minPayment'), note: d.get('note').trim() });
      toast(debt ? 'Debt saved' : 'Debt added');
    },
  });
}

export function openIncomeSourceForm(source = null) {
  const s = source ?? { name: '', member: getState().household.members[0] ?? '', amount: '', frequency: 'monthly', categoryId: 'salary', note: '' };
  const freqs = [['weekly', 'Weekly'], ['biweekly', 'Every two weeks'], ['semimonthly', 'Twice a month'], ['monthly', 'Monthly'], ['yearly', 'Yearly']];
  return openModal({
    title: source ? 'Edit income source' : 'Add an income source',
    submitLabel: source ? 'Save' : 'Add source',
    body: html`
      <div class="form-grid">
        <label class="field span-2"><span>Source</span><input class="input" name="name" value="${s.name}" required maxlength="60" placeholder="e.g. Employer name"></label>
        <label class="field"><span>Who earns it</span><input class="input" name="member" value="${s.member}" maxlength="30"></label>
        <label class="field"><span>Take-home per payment</span>${moneyInput('amount', s.amount, currencySymbol(), 'required')}</label>
        <label class="field"><span>How often</span><select class="select" name="frequency">${freqs.map(([v, l]) => html`<option value="${v}" ${v === s.frequency ? 'selected' : ''}>${l}</option>`)}</select></label>
        <label class="field"><span>Category</span><select class="select" name="categoryId">${categoryOptions(incomeCategories(), s.categoryId)}</select></label>
        <label class="field span-2"><span>Note</span><input class="input" name="note" value="${s.note}" maxlength="80"></label>
      </div>`,
    actions: source ? [{ label: 'Delete', cls: 'btn-danger left', run: () => { deleteIncomeSource(source.id); toast('Income source removed'); } }] : [],
    onSubmit: (d) => {
      saveIncomeSource({ ...(source ?? {}), name: d.get('name').trim(), member: d.get('member').trim(), amount: d.get('amount'), frequency: d.get('frequency'), categoryId: d.get('categoryId'), note: d.get('note').trim() });
      toast(source ? 'Income source saved' : 'Income source added');
    },
  });
}
