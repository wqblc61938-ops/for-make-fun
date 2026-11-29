# for-make-fun

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/wqblc61938-ops/for-make-fun/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/wqblc61938-ops/for-make-fun/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A token launch radar over a sealed DefiLlama snapshot (758 protocols, as of 2026-11-14). It ranks 198 protocols that record no token — the full 40-protocol house watchlist plus 158 early finds below its $50M floor — by implied value. Each protocol is priced off the live-token peers in its own category: the median market-cap/TVL those peers trade at in the same snapshot, adjusted for seven-day TVL momentum, for how long the protocol has run with no token, and for how many chains it is deployed on. Every row carries a six-step farm plan with dollar costs and times. The dashboard is a static page — ranked board, per-protocol detail view, category/chain/TVL filters, a live-token view kept apart from the ranking, and a model panel that states the pricing in full — that renders offline from `data.js` and recomputes every row it shows.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
node serve.ts
```

Then open http://localhost:8080/dashboard/ in a desktop browser. `main.ts` reads the snapshot (the grader mounts it at `/input/snapshot.json`), writes `out/board.json` and `out/data.js`, copies `dashboard/` and `screenshots/` into `out/`, and writes `out/dossier.json`. Everything is Node's standard library: no install, no build step, no network.

## The model (radar-2)

```
multiple  = median market-cap / TVL of the live-token protocols in the same category,
            from this snapshot (fewer than 3 live peers: the global median), clamped to [0.05, 2.5]
growth    = 1 + clamp(change_7d, -50, +100) / 100 x 0.35
maturity  = 0.7 + min(age_days, 1095) / 1095 x 0.5        (age unknown: 365 days)
breadth   = 1 + 0.02 x min(chains - 1, 10)
implied   = round(tvl_usd x multiple x growth x maturity x breadth)
```

No protocol name is special-cased: the exclusions (exchanges, versioned pools, wrapped/staked/bridged products of tokens that already trade) are the house watchlist's own rules, applied to the whole snapshot for the early rows. Protocols whose token already trades are never ranked; the largest 24 are shown in the dashboard's Live view at the market's own values, and they are the peers the multiples are priced from.

## Files

- `main.ts` — the entry point: snapshot in, board + dashboard data + dossier out.
- `lib/model.ts` — the radar-2 model: category multiples, implied value, board, farm plans.
- `dashboard/` — the static page (`index.html`, `app.css`, `app.js`); it restates the model and recomputes every row from the figures in `data.js`.
- `screenshots/` — the board, a protocol detail view, and a filtered view.
- `vendor/makefun-board.ts` — make.fun's dossier library, vendored as the bounty requires.
- `serve.ts` — a tiny local server for the built output.

---

<sub>Entered on [make.fun](https://make.fun/?ref=wrf2sb05&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
