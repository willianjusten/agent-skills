# Builders: small steps in the session, builders for big work

The session holds the log, looks at every shot itself and commits. It builds small steps itself and hands only big work to a fresh `builder` agent (decision: `docs/adr/0008-small-steps-in-the-session.md`). A step's cost is mostly its overhead, and a builder re-reads the repo every time, so small steps in one context are faster and cheaper; a builder pays off only when the work is large or the session's context is.

## Who builds

- **The session**, by default: one change of a few minutes, then a shot, a look, the check and a commit. Split a direction into such steps rather than building it in one go.
- **A fresh builder** when the direction is marked `[big]` (the planner marks a separable module across several files, more than about 15 minutes of work), or once the session's context passes about 150K tokens (from then on every direction goes to a builder, so the session stays small).
- **A direction marked `[hard]`** (shader, material, water or rich animation work, where Fable's extra cost pays off), or one already failed twice, goes to a Fable builder. Small fixes (sizes, tints, spacing, contact shade) never go to Fable, however stuck (that work needs the stronger model): the same agent with the model override `fable`.

## Context contract

A builder's message holds exactly: the direction (one change), the files to read and edit (named by the session, so the builder does not explore the repo), the path of the brief and the path of the art direction (one page each), the adapter path, the branch to commit on, and the last hand-back note, if any. Nothing else is pasted in. The builder returns at most 15 lines: what changed, the commit hash, the shot paths, open problems (one per line, or `none`). A longer reply is cut to those lines; the rest is not read, and the session never reads a builder's transcript.

## After a builder hands back

1. Open every shot path in the hand-back and look at it. A direction with no shot is not done: send it back once with "add the shot".
2. Run the adapter's `check` yourself. Green and the shot matches the direction: tick it and write the cycle line. Otherwise count a failed try (two failed tries are the trigger for the Fable builder; see step 6 of the skill).
3. The cycle line carries `builder` and `model` (`builder session` for a step the session built) and the hand-back ([loop-log.md](loop-log.md), Cycles). When a Fable builder was used, the log line says `model fable` and why (`hard` or `failed twice`).

## First frame

The first direction of a run is a running scene with the hero subject on screen, shot within about 15 minutes of the start. What counts is set per profile, in its "First direction" section: [game](profile-game.md), [experiment](profile-experiment.md), [site](profile-site.md). Before it exists, no other direction starts. If the brief's first direction is something else, a first-frame direction goes in front of it.

## A shot per direction

Every direction ends in a new shot in the log: the cycle line names the shot path. A direction that changes nothing visible (a refactor, a fix behind the scenes) is still shot, to show nothing broke.

## Parallel builders

Default is one builder at a time; `--builders <n>` (at most 3) allows more. Parallel runs only for `[big]` directions the session marks `[independent]` (they touch different files and neither needs the other's result), and never for a piece whose code is a single file: that is always serial.

- One worktree and branch per parallel builder, from `scripts/plan-attempts.sh --repo <repo> --app <app> --attempts <n>` names (`loop/<app>-<run-id>-<letter>`); create the worktrees from its output only.
- Spawn the builders in one message, each told its own worktree, branch and files.
- When all hand back, look at every shot, then give the `merger` agent the run branch, the branches in order and the adapter's `check`. It merges one at a time, undoes a merge that turns the check red and removes the worktrees it merged. Directions it skips or undoes go back to serial.
- Shoot the merged result once more before ticking the directions.
