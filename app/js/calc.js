// Budget arithmetic over the store's state: month totals, category spending, goal progress, bill schedules,
// income expectations and debt payoff plans. Pure functions: they read the state and return numbers.

import { getState, plannedFor, expenseCategories } from './store.js';
import { cents, currentMonth, daysBetween, daysInMonth, monthKey, monthRange, pad2, parseDate, shiftMonth, today } from './format.js';

export const txInMonth = (month) => getState().transactions.filter((t) => t.date.startsWith(month));

const sum = (list, pick = (x) => x.amount) => cents(list.reduce((acc, x) => acc + pick(x), 0));

/** Income, spending, savings transfers and what is left for one month. */
export function monthTotals(month) {
  const txs = txInMonth(month);
  const income = sum(txs.filter((t) => t.type === 'income'));
  const expenses = txs.filter((t) => t.type === 'expense');
  const saved = sum(expenses.filter((t) => t.categoryId === 'savings'));
  const spent = cents(sum(expenses) - saved);
  return { income, spent, saved, outflow: cents(spent + saved), net: cents(income - spent - saved), savingsRate: income ? (income - spent) / income : 0 };
}

/** Spending per expense category for a month (savings transfers included), largest first. */
export function spendingByCategory(month, { includeSavings = false } = {}) {
  const totals = new Map();
  for (const t of txInMonth(month)) {
    if (t.type !== 'expense' || (!includeSavings && t.categoryId === 'savings')) continue;
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amount);
  }
  return expenseCategories()
    .filter((c) => totals.has(c.id))
    .map((c) => ({ category: c, amount: cents(totals.get(c.id)) }))
    .sort((a, b) => b.amount - a.amount);
}

/** Planned vs spent for every expense category in a month. */
export function budgetLines(month) {
  const spent = new Map(spendingByCategory(month, { includeSavings: true }).map((r) => [r.category.id, r.amount]));
  return expenseCategories().map((category) => {
    const planned = plannedFor(category.id, month);
    const used = spent.get(category.id) ?? 0;
    return { category, planned, spent: used, left: cents(planned - used), ratio: planned ? used / planned : used > 0 ? 1.01 : 0 };
  });
}

export function planTotal(month) {
  return sum(expenseCategories(), (c) => plannedFor(c.id, month));
}

/** Monthly income the household can count on, from its income sources. */
export function expectedMonthlyIncome() {
  return sum(getState().incomeSources, (s) => monthlyAmount(s));
}

export function monthlyAmount(source) {
  const per = { weekly: 52 / 12, biweekly: 26 / 12, semimonthly: 2, monthly: 1, yearly: 1 / 12 };
  return cents(source.amount * (per[source.frequency] ?? 1));
}

/** Totals for a run of months, oldest first (for charts and reports). */
export function monthlySeries(count, end = currentMonth()) {
  return monthRange(end, count).map((month) => ({ month, ...monthTotals(month) }));
}

/** Average monthly spending per category over the full months before `month`. */
export function categoryAverages(month, count = 3) {
  const months = monthRange(shiftMonth(month, -1), count);
  const totals = new Map();
  for (const m of months) for (const r of spendingByCategory(m, { includeSavings: true })) totals.set(r.category.id, (totals.get(r.category.id) ?? 0) + r.amount);
  return Object.fromEntries([...totals].map(([id, v]) => [id, cents(v / count)]));
}

/** Day-to-day categories whose spending the household controls (all Wants, plus Needs marked flexible). */
export const isFlexible = (category) => category.group === 'Wants' || Boolean(category.flexible);

/** Flexible budget left per remaining day of the month: what can be spent daily without breaking the plan. */
export function safeToSpend(month = currentMonth()) {
  const lines = budgetLines(month).filter((l) => isFlexible(l.category));
  const flexibleLeft = sum(lines, (l) => Math.max(0, l.left));
  const daysLeft = month === currentMonth() ? daysInMonth(month) - Number(today().slice(8)) + 1 : daysInMonth(month);
  return { flexibleLeft, daysLeft, perDay: daysLeft ? cents(flexibleLeft / daysLeft) : 0 };
}

// ---- Goals ----

export function goalBalance(goal) {
  return cents(goal.startBalance + sum(getState().transactions.filter((t) => t.goalId === goal.id)));
}

/** Progress, the monthly amount still needed to hit the target date, and when the current pace finishes. */
export function goalStatus(goal) {
  const saved = goalBalance(goal);
  const remaining = Math.max(0, cents(goal.target - saved));
  const monthsLeft = Math.max(1, monthsUntil(goal.targetDate));
  const needed = remaining ? cents(remaining / monthsLeft) : 0;
  const recent = recentGoalPace(goal);
  const finishMonths = recent > 0 ? Math.ceil(remaining / recent) : null;
  const projected = finishMonths == null ? null : shiftMonth(currentMonth(), finishMonths);
  return { saved, remaining, ratio: goal.target ? saved / goal.target : 0, monthsLeft, needed, pace: recent, projected, onTrack: remaining === 0 || recent >= needed - 0.5 };
}

function recentGoalPace(goal) {
  const months = monthRange(shiftMonth(currentMonth(), -1), 3);
  const txs = getState().transactions.filter((t) => t.goalId === goal.id && months.includes(monthKey(t.date)));
  const avg = sum(txs) / months.length;
  return cents(Math.max(avg, goal.monthly || 0));
}

export function monthsUntil(iso) {
  const now = parseDate(today());
  const end = parseDate(iso);
  return (end.getFullYear() - now.getFullYear()) * 12 + end.getMonth() - now.getMonth();
}

// ---- Bills ----

/** The bills of a month with their due date and paid state, in due order. */
export function billsForMonth(month) {
  const last = daysInMonth(month);
  return getState().bills
    .map((bill) => {
      const due = `${month}-${pad2(Math.min(bill.dueDay, last))}`;
      const paid = Boolean(bill.paid[month]);
      const overdue = !paid && due < today();
      return { bill, due, paid, overdue, inDays: daysBetween(today(), due) };
    })
    .sort((a, b) => a.due.localeCompare(b.due));
}

/** Unpaid bills due within `days` days (this month and next). */
export function upcomingBills(days = 14) {
  const now = currentMonth();
  return [...billsForMonth(now), ...billsForMonth(shiftMonth(now, 1))]
    .filter((b) => !b.paid && b.inDays <= days)
    .slice(0, 8);
}

// ---- Debts ----

/**
 * Simulates paying every debt month by month: minimums on all, then `extra` (plus freed-up minimums) on the
 * target debt, chosen by `strategy` ('avalanche' = highest rate first, 'snowball' = smallest balance first).
 */
export function payoffPlan(debts, extra, strategy) {
  const open = debts.map((d) => ({ ...d, left: d.balance, interest: 0, paidOffMonth: null }));
  const budget = sum(debts, (d) => d.minPayment) + extra;
  const order = () => open.filter((d) => d.left > 0).sort(strategy === 'snowball' ? (a, b) => a.left - b.left : (a, b) => b.apr - a.apr);
  const timeline = [];
  let month = 0;
  while (open.some((d) => d.left > 0.005) && month < 600) {
    month++;
    for (const d of open) {
      if (d.left <= 0) continue;
      const interest = d.left * d.apr / 1200;
      d.left += interest;
      d.interest += interest;
    }
    let pool = budget;
    for (const d of open) {
      if (d.left <= 0) continue;
      const pay = Math.min(d.minPayment, d.left);
      d.left -= pay;
      pool -= pay;
    }
    for (const d of order()) {
      if (pool <= 0) break;
      const pay = Math.min(pool, d.left);
      d.left -= pay;
      pool -= pay;
    }
    for (const d of open) if (d.left <= 0.005 && d.paidOffMonth == null) { d.left = 0; d.paidOffMonth = month; }
    timeline.push(cents(open.reduce((a, d) => a + d.left, 0)));
  }
  const totalInterest = cents(open.reduce((a, d) => a + d.interest, 0));
  return {
    months: month,
    totalInterest,
    debtFree: shiftMonth(currentMonth(), month),
    order: [...open].sort((a, b) => a.paidOffMonth - b.paidOffMonth).map((d) => ({ id: d.id, name: d.name, paidOff: shiftMonth(currentMonth(), d.paidOffMonth), interest: cents(d.interest) })),
    timeline,
    monthlyBudget: budget,
  };
}

/** Essential (Needs) spending averaged over the last full months, for the emergency fund target. */
export function essentialMonthlyCost(count = 3) {
  const months = monthRange(shiftMonth(currentMonth(), -1), count);
  const needs = new Set(expenseCategories().filter((c) => c.group === 'Needs').map((c) => c.id));
  const total = getState().transactions
    .filter((t) => t.type === 'expense' && needs.has(t.categoryId) && months.includes(monthKey(t.date)))
    .reduce((a, t) => a + t.amount, 0);
  return cents(total / count);
}
