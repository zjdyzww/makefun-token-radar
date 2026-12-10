# Token Launch Radar

A web dashboard that ranks DefiLlama-tracked protocols with no token yet by what their launch would be worth, with a farm plan for each.

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/zjdyzww/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/zjdyzww/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

## How it works

The program reads a sealed snapshot of 758 protocols from DefiLlama, scores every pre-token protocol (TVL ≥ $50M, no mcap, not a wrapped/staked variant) with a value model in `lib/model.ts`, and writes a ranked board to `board.json`.

The dashboard is a static page (`dashboard/`) with no network: it reads `data.js` and renders the board, a detail view for each protocol, and a filter.

## Run

```bash
node main.ts --input input/snapshot.json
```

Outputs to `out/` (or `MAKEFUN_OUTPUT_DIR`):
- `board.json` — 200 ranked rows
- `data.js` — compact dataset for the dashboard
- `dashboard/` — static page
- `screenshots/` — 3 screenshots
- `dossier.json` — summary for the judge

## Files

- `main.ts` — entry point (Node 22)
- `lib/model.ts` — scoring model and board gate
- `dashboard/` — static HTML/CSS/JS
- `vendor/makefun-board.ts` — make.fun board library
- `input/snapshot.json` — sealed DefiLlama snapshot (2026-11-14)

## License

MIT
