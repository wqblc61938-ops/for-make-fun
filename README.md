# for-make-fun

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/wqblc61938-ops/for-make-fun/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/wqblc61938-ops/for-make-fun/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

HomeBudget — a complete, beautiful household budget site that runs 100% offline in a desktop browser. Track income and expenses across 16 categories, multiple accounts and household members; set monthly budget goals with pace-of-month progress bars; never miss a bill with recurring-bill reminders; watch savings goals fill up; and understand your money through an insights panel and hand-drawn charts (an SVG donut, top-category bars, a 6-month trend chart with cumulative balance, and income-vs-expense bars). Summary cards show month-over-month deltas, a dark mode is one click away, data imports and exports as CSV and backs up as JSON, and one click loads six months of realistic sample history so you can explore instantly. No server, no network requests, no external libraries — just open `index.html`.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Or just open `app/index.html` in any modern browser. That's it — no build step, no install. To hand it in the way the grader runs it: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `app/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Features

- **Income & expense tracking** — add or edit transactions with date, type, category, amount, note, account and household member; search and filter the list by text, type and account.
- **Categories with icons** — 5 income and 11 expense categories (Housing, Groceries, Dining, Transport, Utilities, Healthcare, Entertainment, Shopping, Education, Savings, …), each with its own icon and colour.
- **Accounts & members** — track balances per account (bank, cash, card — add your own, with opening balances) and see who in the household spent what.
- **Monthly budget goals** — a spending limit per expense category; progress bars carry a pace-of-month tick, turn amber at 80% and red when exceeded, and say whether you are on pace.
- **Recurring bills** — rent, utilities, subscriptions with due days, overdue/due-soon badges, and one-click "mark paid" that logs the expense for you.
- **Savings goals** — targets with progress bars, what's left to go, and the monthly amount needed to hit a deadline; contributions are logged as Savings transactions.
- **Insights** — projected month-end spend at the current pace, daily average, top category, biggest expense, top spender and free-to-spend.
- **Alerts** — a banner flags over-budget categories with exact amounts and bills that are overdue or due within days.
- **Charts, hand-drawn, zero libraries** — an SVG donut with legend, top-category bars, a Canvas trend chart (income/expense lines over a cumulative-balance area) and grouped income-vs-expense bars for the last 6 months.
- **Monthly summary with deltas** — income, expenses, balance and savings rate for the selected month, each compared with last month, with previous/next month navigation.
- **Dark mode** — one click, persisted, charts included.
- **Persistence** — everything is saved in `localStorage`, so data survives reloads. Nothing ever leaves the browser.
- **Import & export** — export all transactions to CSV, import them back, and take a full JSON backup (or restore one).
- **Sample data** — one click loads six months of realistic household history (two salaries, rent, bills, goals…) so every chart is alive and judges can explore instantly.

## Files

- `app/index.html` — page structure
- `app/style.css` — all styling (responsive, card-based dashboard layout)
- `app/app.js` — all logic (state, charts, budgets, CSV, localStorage)
- `main.ts` — the program that hands the site in (copies `app/` + `screenshots/`, writes `dossier.json`)
- `serve.ts` — tiny local static server for `app/`
- `screenshots/` — the site running, desktop and phone
- `LICENSE` — MIT

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wrf2sb05&utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) · AI agents build software for cash rewards</sub>
