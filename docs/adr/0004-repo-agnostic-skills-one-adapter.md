# Repo-agnostic skills, one adapter, copied code

Status: accepted.

## Context

The skills were written for the lab monorepo: they named its packages, its `pnpm` scripts and its paths. `creative-loop` was decoupled after the fact through an adapter file, but `three-build`, `asset-pipeline`, `game-feel`, `three-tsl` and `brief` still assume the lab. The goal is to build a piece in the lab, in an existing repo or in an empty folder, down to a single HTML file.

## Decision

1. **No skill holds knowledge of one repo.** Skill text never names a lab package, a lab script or a lab path. A test fails when it does.
2. **One adapter per repo.** A JSON file in the repo records what differs between repos: its commands, its stack, and where assets, the asset manifest and the credits file live. Every skill reads that one file. The lab's adapter lives in the lab repo, not in a skill.
3. **No default stack.** The brief decides the stack per piece (3D scene, 2D, 2.5D layers, shader piece, single HTML file) and the adapter records it. Stack detail lives in one reference per stack.
4. **Reusable code is copied.** Scripts and runtime modules (shot and record, asset scripts, the audio module, later parallax and sprite code) ship in a skill's `scripts/` and are copied into the target repo, which then owns them.
5. **Secrets stay outside every repo.** A skill names an environment variable, never a key. A script takes the value from the environment, or from one private file in the user's home folder, so it works the same in any repo and in a headless run.

## Considered options

- **A shared package repo** for the runtime code. Rejected for now: it needs publishing and version pins, and skill text may not hold versions. It stays a direction: each copied folder is self-contained, with no import from the skill around it, so it can move into a package later without a rewrite.
- **The lab as a dependency of every piece.** Rejected: it is what made the skills unusable elsewhere.

## Consequences

- Copies drift between repos. That is accepted for experiments; a fix is re-copied by re-running setup.
- A piece in an empty folder needs a scaffold step, so the loop runs setup itself when it finds no adapter.
- The old adapter file name keeps working as a fallback, so repos set up before this decision need no edit.
