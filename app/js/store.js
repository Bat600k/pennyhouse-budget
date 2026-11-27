// The household's data: one state object kept in localStorage, with the actions that change it.
// Every change goes through commit(), which saves and tells subscribers (the open page) to redraw.

import { cents, setCurrency } from './format.js';

const STORAGE_KEY = 'pennyhouse.v1';
const listeners = new Set();
let state = null;
let storageOk = true;

export const getState = () => state;
export const isPersistent = () => storageOk;

/** Loads saved data, or builds the sample household (loaded on demand) on a first visit. */
export async function initStore() {
  state = readSaved();
  if (!state) {
    const { buildSampleHousehold } = await import('./sample-data.js');
    state = buildSampleHousehold();
    save();
  }
  setCurrency(state.household.currency);
  return state;
}

function readSaved() {
  try {
    const text = localStorage.getItem(STORAGE_KEY);
    if (!text) return null;
    const parsed = JSON.parse(text);
    return isValidState(parsed) ? parsed : null;
  } catch {
    storageOk = false;
    return null;
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    storageOk = false;
  }
}

export function isValidState(value) {
  return Boolean(value && value.version === 1 && value.household && Array.isArray(value.categories)
    && Array.isArray(value.transactions) && Array.isArray(value.goals) && Array.isArray(value.bills));
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function commit() {
  save();
  listeners.forEach((fn) => fn(state));
}

const newId = (prefix) => `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const categoryById = (id) => state.categories.find((c) => c.id === id);
export const expenseCategories = () => state.categories.filter((c) => c.kind === 'expense');
export const incomeCategories = () => state.categories.filter((c) => c.kind === 'income');

// ---- Transactions ----

/** Sorts by date, newest first; on the same day the most recently added comes first. */
export function newestFirst(list) {
  const order = new Map(state.transactions.map((t, i) => [t.id, i]));
  return [...list].sort((a, b) => b.date.localeCompare(a.date) || order.get(b.id) - order.get(a.id));
}

export function saveTransaction(input) {
  const tx = { ...input, amount: cents(Number(input.amount)) };
  if (tx.id) {
    const i = state.transactions.findIndex((t) => t.id === tx.id);
    if (i >= 0) state.transactions[i] = { ...state.transactions[i], ...tx };
  } else {
    tx.id = newId('tx');
    state.transactions.push(tx);
  }
  commit();
  return tx;
}

export function deleteTransaction(id) {
  state.transactions = state.transactions.filter((t) => t.id !== id);
  for (const bill of state.bills) {
    for (const [month, txId] of Object.entries(bill.paid)) if (txId === id) delete bill.paid[month];
  }
  commit();
}

// ---- Budget plan ----

/** Planned amount for a category in a month: the month's own figure, else the category default. */
export function plannedFor(categoryId, month) {
  const own = state.budgets[month]?.[categoryId];
  return own ?? categoryById(categoryId)?.planned ?? 0;
}

export function setPlanned(categoryId, month, amount) {
  state.budgets[month] ??= {};
  state.budgets[month][categoryId] = cents(Math.max(0, Number(amount) || 0));
  commit();
}

export function setMonthPlan(month, plan) {
  state.budgets[month] = Object.fromEntries(Object.entries(plan).map(([id, v]) => [id, cents(v)]));
  commit();
}

export function saveCategory(input) {
  if (input.id) {
    Object.assign(categoryById(input.id), input);
  } else {
    state.categories.push({ ...input, id: newId('cat') });
  }
  commit();
}

// ---- Bills ----

export function saveBill(input) {
  const bill = { ...input, amount: cents(Number(input.amount)), dueDay: Number(input.dueDay) };
  if (bill.id) Object.assign(state.bills.find((b) => b.id === bill.id), bill);
  else state.bills.push({ ...bill, id: newId('bill'), paid: {} });
  commit();
}

export function deleteBill(id) {
  state.bills = state.bills.filter((b) => b.id !== id);
  commit();
}

/** Marks a bill paid for a month by recording its payment as a transaction (or undoes that). */
export function toggleBillPaid(billId, month, date) {
  const bill = state.bills.find((b) => b.id === billId);
  const existing = bill.paid[month];
  if (existing) {
    state.transactions = state.transactions.filter((t) => t.id !== existing);
    delete bill.paid[month];
  } else {
    const tx = { id: newId('tx'), date, amount: bill.amount, type: 'expense', categoryId: bill.categoryId, payee: bill.name, note: 'Bill payment', billId };
    state.transactions.push(tx);
    bill.paid[month] = tx.id;
  }
  commit();
  return !existing;
}

// ---- Goals ----

export function saveGoal(input) {
  const goal = { ...input, target: cents(Number(input.target)), monthly: cents(Number(input.monthly) || 0) };
  if (goal.id) Object.assign(state.goals.find((g) => g.id === goal.id), goal);
  else state.goals.push({ ...goal, id: newId('goal'), startBalance: cents(Number(input.startBalance) || 0) });
  commit();
}

export function deleteGoal(id) {
  state.goals = state.goals.filter((g) => g.id !== id);
  state.transactions = state.transactions.filter((t) => t.goalId !== id);
  commit();
}

/** Moves money into a goal: recorded as a savings transfer so the budget sees it too. */
export function contributeToGoal(goalId, amount, date) {
  const goal = state.goals.find((g) => g.id === goalId);
  state.transactions.push({ id: newId('tx'), date, amount: cents(amount), type: 'expense', categoryId: 'savings', payee: `Transfer to ${goal.name}`, note: 'Goal contribution', goalId });
  commit();
}

// ---- Debts ----

export function saveDebt(input) {
  const debt = { ...input, balance: cents(Number(input.balance)), apr: Number(input.apr), minPayment: cents(Number(input.minPayment)) };
  if (debt.id) Object.assign(state.debts.find((d) => d.id === debt.id), debt);
  else state.debts.push({ ...debt, id: newId('debt') });
  commit();
}

export function deleteDebt(id) {
  state.debts = state.debts.filter((d) => d.id !== id);
  commit();
}

// ---- Income sources ----

export function saveIncomeSource(input) {
  const source = { ...input, amount: cents(Number(input.amount)) };
  if (source.id) Object.assign(state.incomeSources.find((s) => s.id === source.id), source);
  else state.incomeSources.push({ ...source, id: newId('inc') });
  commit();
}

export function deleteIncomeSource(id) {
  state.incomeSources = state.incomeSources.filter((s) => s.id !== id);
  commit();
}

// ---- Settings and whole-data operations ----

export function updateSettings(patch) {
  Object.assign(state.settings, patch.settings ?? {});
  Object.assign(state.household, patch.household ?? {});
  setCurrency(state.household.currency);
  commit();
}

export function replaceState(next) {
  if (!isValidState(next)) throw new Error('That file is not a Pennyhouse backup.');
  state = next;
  setCurrency(state.household.currency);
  commit();
}

export function importTransactions(rows) {
  for (const row of rows) state.transactions.push({ ...row, id: newId('tx') });
  commit();
  return rows.length;
}

export async function resetToSample() {
  const { buildSampleHousehold } = await import('./sample-data.js');
  replaceState(buildSampleHousehold());
}

export function clearAll() {
  replaceState({
    ...state,
    transactions: [],
    budgets: {},
    bills: [],
    goals: [],
    debts: [],
    incomeSources: [],
  });
}
