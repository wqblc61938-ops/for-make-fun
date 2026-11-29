# for-make-fun

[![make.fun · best-household-budget-site-20261126-1457](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/wqblc61938-ops/for-make-fun/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/wqblc61938-ops/for-make-fun/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

HomeBudget — a complete, beautiful household budget site that runs 100% offline in a desktop browser. Track income and expenses across 15 categories, set monthly budget goals per category with progress bars that turn amber at 80% and red when exceeded, get overspend alerts with exact amounts, and see your money in hand-drawn charts (an SVG donut of spending by category and a Canvas bar chart of income vs expenses over the last 6 months). Everything persists in localStorage, exports to CSV in one click, and loads realistic sample data in one click so you can explore instantly. No server, no network requests, no external libraries — just open `index.html`.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Or just open `app/index.html` in any modern browser. That's it — no build step, no install. To hand it in the way the grader runs it: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `app/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Features

- **Income & expense tracking** — add transactions with date, type, category, amount and note; delete any row; search and filter the list.
- **Categories** — 5 income and 10 expense categories (Housing, Groceries, Dining, Transport, Utilities, Healthcare, Entertainment, Shopping, Education, …).
- **Monthly budget goals** — set a spending limit per expense category, with progress bars that turn amber at 80% and red when exceeded.
- **Overspend alerts** — a banner at the top warns about categories near their limit and flags any category that is over budget, with the exact overspend amount.
- **Charts, hand-drawn, zero libraries** — an SVG donut of spending by category with a legend, plus a Canvas bar chart comparing income vs expenses over the last 6 months.
- **Monthly summary** — total income, total expenses, balance and savings rate for the selected month, with previous/next month navigation.
- **Persistence** — everything is saved in `localStorage`, so data survives reloads. Nothing ever leaves the browser.
- **CSV export** — one click downloads all transactions as `homebudget-export.csv`.
- **Sample data** — one click loads a realistic month (salary, rent, groceries…) with matching budget goals so judges can explore instantly.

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
