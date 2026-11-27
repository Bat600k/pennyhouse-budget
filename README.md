# pennyhouse-budget

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Bat600k/pennyhouse-budget/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Bat600k/pennyhouse-budget/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

**Pennyhouse** is a private household budget site that runs entirely offline from static files: plan the month,
track every transaction, pay bills on time, grow savings goals, plan debt payoff and review the year in reports.
No build step, no framework, no network requests; data stays in the browser (with JSON backup and CSV import/export).

![Pennyhouse overview](screenshots/1-overview.jpg)

## What is inside

| Page | What it does |
| --- | --- |
| Overview `#/` | Month at a glance: money left, spending vs plan, safe-to-spend per day, cash flow, spending by category, budget health, bills due, goals and tips |
| Transactions `#/transactions` | Search and filter by month, category and type; add, edit and delete; CSV export of the filtered list |
| Monthly budget `#/budget` | Zero-based plan per category (Needs, Wants, Savings), edited in place; copy last month or plan from 3-month averages |
| Income `#/income` | Income sources with monthly equivalents, 12-month income by type, this month's deposits |
| Bills `#/bills` | Checklist and calendar of due dates; marking a bill paid records the payment as a transaction |
| Savings goals `#/goals` | Progress, the monthly amount needed by the target date, projected finish, contributions |
| Debt payoff `#/debts` | Avalanche vs snowball planner with an extra-payment slider, payoff order and interest |
| Reports `#/reports` | 6 or 12 months of income vs spending, category trends, biggest payees, month-by-month table, print and CSV |
| Planning tools `#/planner` | 50/30/20 check, emergency fund calculator, savings growth calculator |
| Data & settings `#/data` | Household name, currency, theme; JSON backup and restore; CSV import; reset to the sample household |

The sample household (the Marlow family) has twelve months of paychecks, bills and everyday spending ending today.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Hand-in for the grader (copies `app/` and `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Retake the screenshots listed in `shots.json` with headless Chrome: `node shoot.ts`.

## Layout

- `app/index.html`, `app/css/` (design tokens and shell, components), `app/js/main.js` (boot), `router.js` (hash routes, pages loaded with `import()`), `store.js` (state and actions in localStorage), `calc.js` (budget arithmetic), `charts.js` (SVG charts), `forms.js`, `csv.js`, `ui.js`, `format.js`, `icons.js`, `sample-data.js`
- `app/js/views/` one module per page
- `main.ts` hand-in program, `serve.ts` local server, `shoot.ts` screenshot script, `vendor/makefun-frontend.ts` the kit's dossier library (unchanged)

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=55r2gpqc&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
