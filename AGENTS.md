# AGENTS.md

Conventions for working in this repository. This file is for agents editing the repo itself; it is never installed and never reaches a project that uses the skills.

## What lives where

| Path | Owner | Edit it? |
| ---- | ----- | -------- |
| `skills/<category>/<name>/` | this repo | yes: own skills |
| `agents/<category>/<name>.md` | this repo | yes, when a role-scoped subagent is worth having. `orchestration/` holds the loop's `builder`, `reviewer` and `merger`, and `scout`; `install.sh` links each file into `~/.claude/agents/`. Frontmatter needs `name` (equal to the file name), `description`, `model` and `metadata.scope` (`personal`, `both` or `off`) |
| `vendor/<owner>/<repo>/skills-lock.json` | `./install.sh --update` | no: rewritten on update; review the printed upstream diff, then commit it. Pins the source to an upstream commit |
| `vendor/<owner>/<repo>/.agents/` | `install.sh` (fetched from the lock) | no: gitignored and refetched. The only local patch is the `code-review` rename in `apply_renames`; policy goes in `harness/` files the skills already read |
| `scopes.json` | this repo | yes: one line per vendored skill |
| `harness/` | this repo | yes: linked into `~/.claude`, so edits apply immediately |
| `dist/` | `install.sh` | no: generated, gitignored |
| `scripts/` | this repo | yes: `cost-report` reads session transcripts and prints the cost report; test in `tests/cost-report.test.sh` |
| `docs/images/` | this repo | yes: SVG diagrams for the root README, light and dark via `prefers-color-scheme` |
| `.scratch/` | anyone | free-form notes, gitignored |

## Creating or changing a skill

1. Use the `skill-creator-plus` skill: NEW mode for a new skill, AUDIT then REFINE for an existing one. It writes test prompts first and follows Anthropic's authoring rules.
2. Put the folder at `skills/<category>/<name>/`. Categories: `engineering`, `product`, `realtime` (shared web-3D procedure), `game` (game-only) and `orchestration` (skills whose main job is running others, such as `creative-loop`); add `creative` only for a skill that serves creative experiments alone. The folder name equals the frontmatter `name`.
3. Add the scope under `metadata` (the only place extra fields are portable across harnesses):

   ```yaml
   metadata:
     scope: personal # personal | both | spoke | off
   ```

4. Add a `README.md` next to `SKILL.md` (shape below).
5. Run `./install.sh check`, fix every error, then `./install.sh`.
6. If the skill joins the flow, add it to "Skills at a Glance" in the root `README.md`, and to `docs/images/flow.svg` (the plan-build-review path) or `routes.svg`; the creative path (ideation, brief, creative-loop) is `docs/images/creative-loop.svg` if it changes the path.

## Skill conventions

- `SKILL.md` is a table of contents: what to do, in order. Detail goes in `references/` and is loaded only by the step that needs it, one level deep.
- Model-invoked skills get a trigger-rich `description` ("Use when ..."). Skills only run by name set `disable-model-invocation: true` and get a short, human-facing description.
- Use only open-standard frontmatter: `name`, `description`, `disable-model-invocation`, `paths`, `license`, `metadata`. Anything else is ignored by some harness.
- A skill or agent may name a sibling from this repo when it lists it in `metadata.uses` (space-separated). `./install.sh check` fails when a skill names a sibling in backticks without listing it, or when a listed one is missing, scoped `off`, or scoped narrower than the namer (a `both` skill needs `both` dependencies). Naming an upstream (vendored or third-party) skill is allowed when phrased "if installed" with a one-line fallback. Decisions: `docs/adr/0003-skills-name-siblings-through-uses.md`, and `docs/adr/0002-thin-loop.md` for the creative loop.
- No secrets, no machine paths (`/Users/<name>`), no dates or version pins in skill text.

## Skill README shape

Sections in this order, nothing else:

1. `# <Title>` and a one-line tagline.
2. `## What It Does`: a short mermaid flowchart or a table of phases and outputs.
3. `## Usage`: example requests in a `text` block, phrased the way a user would say them.
4. Optional: `## Output` (files it writes), `## Requirements` (tools, MCP servers), `## FAQ` (one line per entry).

## Scopes

| Scope | Linked to | Visible in |
| ----- | --------- | ---------- |
| `personal` | `~/.claude/skills` | every repo except Spoke (off via `skillOverrides`) |
| `both` | `~/.claude/skills` | every repo, Spoke included |
| `spoke` | `dist/spoke/` | Spoke only, through agentplan |
| `off` | nowhere | nowhere |

## Harness files

- `harness/shared/instructions.md` is `~/.claude/CLAUDE.md`.
- `harness/claude/hooks/loop-stop.sh` is the Stop hook that drives the creative loop, with `done-rule.py` (decides when a run is done), `ask-never.sh` (answers questions under `Ask: never`) and the shared `loop-lib.sh` beside it; format in `skills/orchestration/creative-loop/references/loop-log.md`.
- `tests/old-harness-removed.test.sh` fails when a doc names a removed skill, agent, hook or file; add a name there when you remove a piece.
- Claude Code writes `/config` changes through the `settings.json` symlink. Review those diffs and strip machine-specific values before committing.

## Tests

- `./install.sh check` validates every skill, agent and scope (about 2 s). Run it before `./install.sh`.
- `tests/run.sh` runs every `tests/*.test.sh` in parallel and exits non-zero if any fails (about 3 s).
- Run one file with `bash tests/<name>.test.sh`, for example `bash tests/creative-loop-skill.test.sh`.
- A test uses its own `mktemp` directory and a temp `HOME` for installer runs, which is what keeps the parallel run safe; keep new tests that way.

## Commits

Atomic, one logical step each: vendor update, scope change, new skill, harness change, installer change. Never commit or push without the user's approval.
