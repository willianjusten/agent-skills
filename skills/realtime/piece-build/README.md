# Piece Build

Builds a game or creative experiment in any repo or an empty folder, with the commands the repo's adapter names.

## What It Does

```mermaid
flowchart LR
  A[Read the adapter] --> B[Pick the stack reference]
  B --> C[Scaffold or copy-starter.sh]
  C --> D[Demo mode, ready signal, target]
  D --> E[Build in slices]
  E --> F[shot and look]
  F --> G[check and commit]
  G --> H[record and verify]
```

## Usage

```text
Start a new piece in this empty folder, a single HTML file with three.js
Add a water ripple effect to this experiment and look at it at 0, 2 and 5 seconds
Add demo mode with a frozen clock so the shots match between runs
```

## Output

- A piece with `?demo=1&t=<seconds>` and a `data-ready` signal, built from `starters/vite-piece` or `starters/single-html` through `scripts/copy-starter.sh`, which starts every piece on the latest stable versions and pins them exactly.

## Requirements

- Node and network access to the npm registry (`copy-starter.sh` resolves versions from it). The Vite starter also installs its dependencies. The single-file starter needs only Node: its shot script installs Playwright once into `~/.cache/piece-tools`.
- `.claude/creative.json` from `/setup-creative`, unless the repo scaffolds pieces itself.
