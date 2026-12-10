# Token Launch Radar

A web dashboard that ranks DefiLlama-tracked protocols with no token yet by what their launch would be worth, with a farm plan for each.

Built for [make.fun token-radar-01](https://make.fun/c/token-radar-01).

![token-radar-01](https://img.shields.io/badge/make.fun-token--radar--01-FB923C?style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-22+-339933?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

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
