// CSV export and import for transactions (RFC 4180 quoting), so data moves to and from any spreadsheet.

import { getState, categoryById } from './store.js';

const HEADER = ['date', 'type', 'amount', 'category', 'payee', 'note'];

const quote = (value) => {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function transactionsToCsv(transactions) {
  const lines = transactions.map((t) => [t.date, t.type, t.amount.toFixed(2), categoryById(t.categoryId)?.name ?? '', t.payee, t.note ?? ''].map(quote).join(','));
  return [HEADER.join(','), ...lines].join('\r\n');
}

/** Splits CSV text into rows of fields, honouring quoted fields with commas, quotes and line breaks. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (ch === '"') quoted = false; else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(field); field = ''; } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f.trim()));
}

/**
 * Turns CSV text (columns date, type, amount, category, payee, note; header required) into transactions.
 * Unknown categories fall back to the first expense or income category. Returns { rows, skipped }.
 */
export function csvToTransactions(text) {
  const [header = [], ...body] = parseCsv(text);
  const col = Object.fromEntries(header.map((h, i) => [h.trim().toLowerCase(), i]));
  if (col.date == null || col.amount == null) throw new Error('The CSV needs at least "date" and "amount" columns.');
  const byName = new Map(getState().categories.map((c) => [c.name.toLowerCase(), c]));
  const fallback = { income: getState().categories.find((c) => c.kind === 'income'), expense: getState().categories.find((c) => c.kind === 'expense') };
  const rows = [];
  let skipped = 0;
  for (const r of body) {
    const date = (r[col.date] ?? '').trim();
    let amount = Number(String(r[col.amount] ?? '').replace(/[^0-9.-]/g, ''));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || amount === 0) { skipped++; continue; }
    let type = (r[col.type] ?? '').trim().toLowerCase();
    if (type !== 'income' && type !== 'expense') type = amount < 0 ? 'expense' : 'income';
    amount = Math.abs(amount);
    const named = byName.get((r[col.category] ?? '').trim().toLowerCase());
    const category = named && named.kind === type ? named : fallback[type];
    rows.push({ date, type, amount, categoryId: category.id, payee: (r[col.payee] ?? '').trim() || 'Imported', note: (r[col.note] ?? '').trim() });
  }
  return { rows, skipped };
}
