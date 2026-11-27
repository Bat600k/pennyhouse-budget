// Data & settings page: household details, currency and theme; JSON backup and restore; CSV export and
// import of transactions; and resetting to the sample household or starting empty. Nothing leaves the device.

import { html, mount, onAction, raw, toast, downloadFile, confirmAction } from '../ui.js';
import { icon } from '../icons.js';
import { today, dateLabel } from '../format.js';
import { getState, isPersistent, updateSettings, replaceState, importTransactions, resetToSample, clearAll } from '../store.js';
import { transactionsToCsv, csvToTransactions } from '../csv.js';
import { callout } from './parts.js';

const CURRENCIES = [['USD', 'US dollar ($)'], ['EUR', 'Euro (€)'], ['GBP', 'British pound (£)'], ['CAD', 'Canadian dollar (CA$)'], ['AUD', 'Australian dollar (A$)'], ['JPY', 'Japanese yen (¥)'], ['INR', 'Indian rupee (₹)'], ['VND', 'Vietnamese dong (₫)']];

export function render(root) {
  const state = getState();
  const { household, settings } = state;

  mount(root, html`
    ${isPersistent() ? '' : html`<div style="margin-bottom:18px">${callout('This browser is blocking local storage, so changes last only until you close the tab. Export a backup to keep them.', 'warn')}</div>`}
    <section class="grid grid-2">
      <form class="card" data-settings>
        <div class="card-head"><div><h2>Household</h2><p class="sub">Shown in the sidebar and on reports</p></div></div>
        <div class="form-grid">
          <label class="field span-2"><span>Household name</span><input class="input" name="name" value="${household.name}" maxlength="50" required></label>
          <label class="field span-2"><span>Members (comma separated)</span><input class="input" name="members" value="${household.members.join(', ')}" maxlength="120"></label>
          <label class="field"><span>Currency</span><select class="select" name="currency">${CURRENCIES.map(([code, label]) => html`<option value="${code}" ${code === household.currency ? 'selected' : ''}>${label}</option>`)}</select></label>
          <label class="field"><span>Theme</span><select class="select" name="theme">${[['light', 'Light'], ['dark', 'Dark'], ['system', 'Match device']].map(([v, l]) => html`<option value="${v}" ${v === settings.theme ? 'selected' : ''}>${l}</option>`)}</select></label>
        </div>
        <div class="btn-row mt"><button class="btn btn-primary" type="submit">${raw(icon('check'))}Save settings</button></div>
      </form>

      <article class="card">
        <div class="card-head"><div><h2>What is stored</h2><p class="sub">Kept privately in this browser only</p></div></div>
        <dl class="kv" style="grid-template-columns:repeat(3,1fr)">
          <div><dt>Transactions</dt><dd>${state.transactions.length}</dd></div>
          <div><dt>Categories</dt><dd>${state.categories.length}</dd></div>
          <div><dt>Bills</dt><dd>${state.bills.length}</dd></div>
          <div><dt>Goals</dt><dd>${state.goals.length}</dd></div>
          <div><dt>Debts</dt><dd>${state.debts.length}</dd></div>
          <div><dt>Since</dt><dd>${dateLabel(state.createdAt, true)}</dd></div>
        </dl>
        <p class="small muted mt">Pennyhouse never sends your data anywhere: there is no account and no server. Back up regularly, and restore the file on another device to carry on there.</p>
      </article>
    </section>

    <section class="grid grid-2 mt">
      <article class="card">
        <div class="card-head"><div><h2>Backup & restore</h2><p class="sub">Everything in one file</p></div></div>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="export-json">${raw(icon('download'))}Download backup (.json)</button>
          <label class="btn">${raw(icon('upload'))}Restore backup<input type="file" accept=".json,application/json" data-import="json" hidden></label>
        </div>
        <p class="small faint mt">Restoring replaces everything currently in Pennyhouse with the backup's contents.</p>
      </article>

      <article class="card">
        <div class="card-head"><div><h2>Spreadsheet (CSV)</h2><p class="sub">Move transactions to and from a spreadsheet or bank export</p></div></div>
        <div class="btn-row">
          <button class="btn" data-action="export-csv">${raw(icon('download'))}Export all transactions</button>
          <label class="btn">${raw(icon('upload'))}Import CSV<input type="file" accept=".csv,text/csv" data-import="csv" hidden></label>
          <button class="btn btn-ghost" data-action="csv-template">Get a CSV template</button>
        </div>
        <p class="small faint mt">Columns: date (YYYY-MM-DD), type (income or expense), amount, category, payee, note. Negative amounts without a type count as expenses.</p>
      </article>
    </section>

    <section class="card mt">
      <div class="card-head"><div><h2>Start over</h2><p class="sub">Try the sample household, or begin with a clean slate</p></div></div>
      <div class="btn-row">
        <button class="btn" data-action="reset-sample">Reload the sample household</button>
        <button class="btn btn-danger" data-action="clear">${raw(icon('trash'))}Erase all transactions, bills, goals and debts</button>
      </div>
      <p class="small faint mt">Categories and settings are kept when you erase. Download a backup first if you might want this data again.</p>
    </section>`);

  root.querySelector('[data-settings]').addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(e.target);
    updateSettings({
      household: { name: d.get('name').trim(), members: d.get('members').split(',').map((m) => m.trim()).filter(Boolean), currency: d.get('currency') },
      settings: { theme: d.get('theme') },
    });
    toast('Settings saved');
  });

  root.addEventListener('change', async (e) => {
    const kind = e.target.dataset.import;
    const file = e.target.files?.[0];
    if (!kind || !file) return;
    try {
      const text = await file.text();
      if (kind === 'json') {
        if (!(await confirmAction('Restore this backup?', `Everything in Pennyhouse will be replaced with the contents of ${file.name}.`, 'Restore'))) return;
        replaceState(JSON.parse(text));
        toast('Backup restored');
      } else {
        const { rows, skipped } = csvToTransactions(text);
        importTransactions(rows);
        toast(`Imported ${rows.length} transactions${skipped ? `, skipped ${skipped} unreadable rows` : ''}`);
      }
    } catch (err) {
      toast(err instanceof SyntaxError ? 'That file could not be read.' : err.message);
    } finally {
      e.target.value = '';
    }
  });

  onAction(root, {
    'export-json': () => { downloadFile(`pennyhouse-backup-${today()}.json`, JSON.stringify(getState(), null, 2), 'application/json'); toast('Backup downloaded'); },
    'export-csv': () => { downloadFile(`pennyhouse-transactions-${today()}.csv`, transactionsToCsv(getState().transactions), 'text/csv'); toast('Transactions exported'); },
    'csv-template': () => downloadFile('pennyhouse-import-template.csv', `date,type,amount,category,payee,note\r\n${today()},expense,42.50,Groceries,Greenbasket Market,Weekly shop\r\n${today()},income,2180.00,Salary,Employer payroll,`, 'text/csv'),
    'reset-sample': async () => {
      if (await confirmAction('Reload the sample household?', 'Your current data will be replaced with the Marlow family’s sample year.', 'Reload sample')) { await resetToSample(); toast('Sample household loaded'); }
    },
    clear: async () => {
      if (await confirmAction('Erase your data?', 'All transactions, bills, goals, debts and income sources will be deleted from this browser. This cannot be undone.', 'Erase everything')) { clearAll(); toast('Data erased'); }
    },
  });
}
