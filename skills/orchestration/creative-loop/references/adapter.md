# Adapter

The adapter names a repo's commands, so the loop runs the same way in the lab, a site or any app with a page to look at. It is JSON at `.claude/creative.json` in the repo root; every skill that needs a repo fact reads this one file. `setup-creative` writes it; the lab needs none, it uses [adapter-lab.json](adapter-lab.json).

## Finding it

In order, first match wins:

1. `.claude/creative.json` in the current repo's root.
2. `.claude/creative-loop.json` in the current repo's root: the old name, read as a fallback so a repo set up before the rename needs no edit. `/setup-creative` rewrites it under the new name.
3. The current repo's root `package.json` is named `lab`, or `--lab <path>` was given: [adapter-lab.json](adapter-lab.json) for that lab.
4. The input is a bare idea or a pitch (a new piece) and a `lab` checkout sits next to the current repo: [adapter-lab.json](adapter-lab.json) for that lab.
5. None, and the folder is empty (only a brief or pitch file, `.git` or `.claude`) and the input is a bare idea, a pitch or a brief: start in the empty folder. Once the brief has fixed the stack, `scripts/scaffold-piece.sh` copies the starter, writes the adapter and dry-runs it (the loop's step 3).
6. None, in a folder that already has files: stop and tell the user to run `/setup-creative` in this repo first. This is the one start-up question that is not defaulted, because a run without commands cannot check anything.

Log which one was used as `Default: adapter <path>`.

## Fields

| Field | Meaning | Required |
| ----- | ------- | -------- |
| `profile` | `game`, `experiment` or `site`: which `references/profile-<name>.md` the run follows | yes |
| `brief` | path of `BRIEF.md` from the repo root; `LOOP.md` goes next to it | yes |
| `directions` | default source: `{"source": "brief"}`, `{"source": "github", "parent": <issue>}` or `{"source": "scratch", "feature": "<folder>"}` ([directions.md](directions.md)) | yes |
| `install` | run once in a new worktree, before anything else | no |
| `scaffold` | creates a new piece; `null` when the piece already exists | no |
| `dev` | `command` starts the dev server; `url` is the page to open, `null` when the server prints it. Reuse a server already answering on that URL before starting one (some servers refuse a second copy in one folder) | yes |
| `shot` | writes the cycle's images and prints their paths, exits non-zero on failure | yes |
| `check` | the per-cycle gate, run before every commit; exit 0 is green, and every `FAIL` line it prints is a failure | yes |
| `checkSlow` | the gate that needs a build or minutes; run in review cycles and at hand-off, only with `--slow-checks` | no |
| `verify` | the hand-off gate, only with `--slow-checks`; exit 0 passes | yes |
| `record` | writes a video and a contact sheet of the piece and prints their paths; at hand-off only with `--slow-checks` | yes |
| `stack` | the stack the brief chose, named like its stack reference (for example `three-webgpu`); absent or `null` until a piece has one | no |
| `assets` | folder (from the repo root) where a piece's asset files live | no |
| `assetManifest` | path of the JSON file that records each asset's license and origin | no |
| `credits` | path of the generated credits file (`CREDITS.md`) | no |
| `out` | folder (from the repo root, gitignored) for shots, `history/` frames and `summary.md` | yes |

Placeholders the loop fills: `{app}` (the piece's kebab-case name), `{kind}` (`game` or `experiment`), `{category}` (`games` or `experiments`), `{seconds}` (demo seconds to shoot, space-separated), `{url}` (the running page). A command may chain with `&&`. Unknown fields are ignored.

## Example

A site working on an existing page, directions from a GitHub parent issue, a stack and asset paths, shots and record from the scripts `setup-creative` adds:

```json
{
  "profile": "site",
  "brief": "docs/world/BRIEF.md",
  "directions": { "source": "github", "parent": 317 },
  "install": "pnpm install --frozen-lockfile",
  "scaffold": null,
  "dev": { "command": "pnpm dev -p 3601", "url": "http://localhost:3601/next" },
  "shot": "node scripts/creative-loop/shot.mjs --url {url} --pages \"?stop=wide&time=sunrise,?stop=wide&time=day,?stop=wide&time=sunset,?stop=wide&time=night,?stop=lab&time=day\" --sizes 1440x900,390x844 --ready \"[data-world-ready=true]\" --wait 2500 --out .loop/shots",
  "check": "pnpm typecheck && pnpm lint && pnpm format:check && pnpm test",
  "checkSlow": "pnpm world:check --url http://localhost:3601",
  "verify": "pnpm world:check --url http://localhost:3601",
  "record": "node scripts/creative-loop/record.mjs --url {url} --pages \"?stop=wide&time=sunrise,?stop=wide&time=day,?stop=places&time=day,?stop=lab&time=day,?stop=nba&time=day,?stop=games&time=day,?stop=music&time=day,?stop=contact&time=day,?stop=wide&time=sunset,?stop=wide&time=night\" --size 1440x900 --ready \"[data-world-ready=true]\" --dwell 4000 --out .loop/record",
  "stack": "three-webgpu",
  "assets": "public/assets",
  "assetManifest": "public/assets/manifest.json",
  "credits": "CREDITS.md",
  "out": ".loop"
}
```
