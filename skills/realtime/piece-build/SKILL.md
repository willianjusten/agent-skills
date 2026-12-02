---
name: piece-build
description: Builds a game or creative experiment in any repo or an empty folder, through the inner loop of edit, shot, look, check and commit. Use when adding or changing a piece (a game, a visual experiment, a technique demo), starting one from a Vite or single-HTML starter, adding demo mode with a frozen clock or a ready signal, looking at a build with the repo's shot command, or sizing a perf budget.
metadata:
  scope: personal
  uses: game-design three-tsl
---

# Piece Build

The inner loop for one piece, whatever the stack: edit, shot, look, check, commit. Commands come from the repo's adapter; stack rules come from one reference per stack.

## Steps

1. **Read the commands.** `.claude/creative.json` names this repo's `scaffold`, `dev`, `shot`, `check`, `checkSlow`, `verify`, `record` and `stack` ([creative-loop `references/adapter.md`](../../orchestration/creative-loop/references/adapter.md) has the format; if it is missing, run `/setup-creative`). Read the repo's `README.md`, `AGENTS.md` and `CLAUDE.md` too; they win over this skill. Done when you can name each command you will run.
2. **Pick the stack reference.** Open `references/<stack>.md` for the adapter's `stack`, or for the brief's stack when the adapter has none. A stack with no reference follows steps 3 to 7 and the repo's own rules. Done when you have read it.
3. **Start the piece.** With a `scaffold` command, run it; never hand-copy a folder it would create. In an empty folder, copy a starter with `scripts/copy-starter.sh <starter> <dest>` (never `cp -R`; it installs the latest stable versions, saved exact, and fails with a message when the npm registry is unreachable) and read its comments: `vite-piece/` for a piece with modules, types or assets, `single-html/` for one file with no install. Both ship `shot.mjs` and a demo-mode cube; replace the cube, keep the contract in step 4. Done when `dev` serves the page and `shot` writes an image of it.
4. **Keep the contract.** The loop and `shot` rely on three things, and a piece breaks them silently:
   - **Demo mode:** `?demo=1&t=<seconds>` freezes the clock at `t` and draws that frame, so a shot at `t` is the same every run. A frame is a pure function of that time: no clock reads, `Math.random` or frame deltas inside it (seed any randomness).
   - **Ready signal:** `data-ready="true"` on the `html` element (`document.documentElement.dataset.ready = "true"`) once the first frame is on screen. `shot` and the repo's check wait for it.
   - **Target:** the brief's done condition and perf budget (frame time, bytes shipped, a first-frame time). Write the numbers in the piece's own notes and measure against them, not against a feeling.
5. **Build in vertical slices.** One visible change per slice, stack rules from the reference. Games: the simulation is a pure, seeded, fixed-step module with no rendering or DOM imports, and it appends gameplay events that rendering and sound only read. Menus and HUD: rules in `game-design` `references/ui-ux.md`, with one spacing scale for padding, gaps and type. Honour `prefers-reduced-motion`. Compile the scene's shaders behind the loader before the first frame (`renderer.compileAsync` on three.js), so pipelines never build mid-animation. Any wait the viewer can see (assets, models, audio, that compile) shows a loading screen in the piece's own identity from ART.md, never a bare spinner or a silent blank frame; it is removed at once in demo mode, review views and automated captures. Use the adapter's `loading` package when it names one, else a small inline loader. Done when the repo's type check passes.
6. **Look at it.** Run `shot` for the demo seconds the change touches (`{seconds}` in the adapter), then open the images; a change you have not looked at is not done. A phone width only when the brief asks for mobile. Done when you can say what changed in the image.
7. **Check, then commit.** Run `check`; fix every `FAIL` line, never loosen a threshold to pass. Commit one logical step. Done when `check` exits 0.
8. **Hand off.** With `--slow-checks`, run `record`, `checkSlow` and `verify` and fix every failing gate; a gate with nothing to judge is skipped, not failed.

## Resources

- `scripts/copy-starter.sh` - `<starter> <dest>`: copies a starter and resolves versions to the latest stable release, so a piece is pinned exactly from its first day.
- `references/three-webgpu.md` - three.js on WebGPURenderer: imports, TSL, per-frame and perf rules, upstream skills. Open in step 2 when `stack` is `three-webgpu`.
- `starters/vite-piece/` - a Vite and TypeScript piece (`tsconfig.json`, `src/main.ts`) with `scripts/shot.mjs`; `scripts/copy-starter.sh` copies it and installs the latest dependencies, saved exact; then `dev`. The starter itself names no versions.
- `starters/single-html/` - one `index.html` with an import map plus `shot.mjs`; no `package.json`; `scripts/copy-starter.sh` fills the three.js version in the import map from the registry. Its shot script installs Playwright once into a shared tool cache in the home folder, so every single-file piece reuses it.
