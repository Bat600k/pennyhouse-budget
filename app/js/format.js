// Formatting and date helpers shared by every page: money, percentages, month keys (YYYY-MM) and ISO dates.

let currency = 'USD';
let moneyFmt = makeMoneyFormat(currency, 2);
let moneyFmtRound = makeMoneyFormat(currency, 0);

function makeMoneyFormat(code, digits) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: code, minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Switches the currency every money() call uses. */
export function setCurrency(code) {
  currency = code;
  moneyFmt = makeMoneyFormat(code, 2);
  moneyFmtRound = makeMoneyFormat(code, 0);
}

export function currencySymbol() {
  return moneyFmtRound.formatToParts(0).find((p) => p.type === 'currency')?.value ?? '$';
}

/** Formats an amount; `round` drops the cents for headline figures. */
export function money(value, { round = false, sign = false } = {}) {
  const text = (round ? moneyFmtRound : moneyFmt).format(Math.abs(value));
  if (value < 0) return `−${text}`;
  return sign && value > 0 ? `+${text}` : text;
}

/** Compact money for chart axes: $1.2k, $12k. */
export function moneyShort(value) {
  const abs = Math.abs(value);
  const sym = currencySymbol();
  if (abs >= 1000) return `${value < 0 ? '−' : ''}${sym}${(abs / 1000).toFixed(abs >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return `${value < 0 ? '−' : ''}${sym}${Math.round(abs)}`;
}

export function percent(value, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

export const pad2 = (n) => String(n).padStart(2, '0');

/** Local-time ISO date (YYYY-MM-DD) for a Date. */
export function isoDate(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function today() {
  return isoDate(new Date());
}

export function parseDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
}

export const monthKey = (iso) => iso.slice(0, 7);

export function currentMonth() {
  return monthKey(today());
}

/** Moves a YYYY-MM key by `delta` months. */
export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

/** The `count` month keys ending at `end`, oldest first. */
export function monthRange(end, count) {
  return Array.from({ length: count }, (_, i) => shiftMonth(end, i - count + 1));
}

export function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function monthLabel(key, style = 'long') {
  return parseDate(`${key}-01`).toLocaleDateString('en-US', { month: style, year: 'numeric' });
}

export function monthShort(key) {
  return parseDate(`${key}-01`).toLocaleDateString('en-US', { month: 'short' });
}

export function dateLabel(iso, withYear = false) {
  return parseDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) });
}

export function weekdayLabel(iso) {
  return parseDate(iso).toLocaleDateString('en-US', { weekday: 'short' });
}

export function daysBetween(fromIso, toIso) {
  return Math.round((parseDate(toIso) - parseDate(fromIso)) / 86400000);
}

/** "in 3 days", "today", "2 days ago". */
export function relativeDays(iso) {
  const n = daysBetween(today(), iso);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n === -1) return 'yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** Rounds to cents, avoiding float drift in sums. */
export const cents = (value) => Math.round(value * 100) / 100;
