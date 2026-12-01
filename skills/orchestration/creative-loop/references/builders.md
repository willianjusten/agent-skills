# Builders: the session orchestrates

The session is the orchestrator. It holds the log, hands each direction to a fresh `builder` agent, looks at every shot itself and commits or accepts the commit. It never reads a builder's transcript, only its hand-back.

## Context contract

A builder's message holds exactly: the direction (one change), the path of the brief and the path of the art direction (one page each), the adapter path, the branch to commit on, and the last hand-back note, if any. Nothing else is pasted in, so the builder starts clean and the session's context stays small. The builder returns at most 15 lines: what changed, the commit hash, the shot paths, open problems (one per line, or `none`). A longer reply is cut to those lines; the rest is not read.

## One direction

1. Pick the model. The builder agent's own model is the default. A direction marked `[hard]` in `## Directions` (the planner marks it when the work is open-ended or risky), or one a builder already failed twice, goes to a Fable builder (open-ended or repeatedly failing work needs the stronger model): spawn the same agent with the model override `fable`.
2. Spawn the builder with the contract above. Wait for its hand-back.
3. Open every shot path in the hand-back and look at it. A direction with no shot in the hand-back is not done: send it back once with "add the shot".
4. Run the adapter's `check` yourself in the run folder. Green and the shot matches the direction: tick it and write the cycle line. Otherwise count a failed try (two failed tries are the trigger for the Fable builder; see step 6 of the skill).
5. The cycle line carries `builder`, `model` and the hand-back ([loop-log.md](loop-log.md), Cycles). When a Fable builder was used, the line says `model fable` and why (`hard` or `failed twice`).

## First frame

The first direction of a run is a running scene with the hero subject on screen, shot within about 15 minutes of the start. What counts is set per profile, in its "First direction" section: [game](profile-game.md), [experiment](profile-experiment.md), [site](profile-site.md). Before it exists, no other direction starts. If the brief's first direction is something else, a first-frame direction goes in front of it.

## A shot per direction

Every direction ends in a new shot in the log: the cycle line names the shot path. A direction that changes nothing visible (a refactor, a fix behind the scenes) is still shot, to show nothing broke.

## Parallel builders

Default is one builder at a time. Parallel runs only for directions the orchestrator marks `[independent]` (they touch different files and neither needs the other's result), and never for a piece whose code is a single file: that is always serial.

- One worktree and branch per parallel builder, from `scripts/plan-attempts.sh --repo <repo> --app <app> --attempts <n>` names (`loop/<app>-<run-id>-<letter>`); create the worktrees from its output only.
- Spawn the builders in one message, each told its own worktree and branch.
- When all hand back, look at every shot, then give the `merger` agent the run branch, the branches in order and the adapter's `check`. It merges one at a time, undoes a merge that turns the check red and removes the worktrees it merged. Directions it skips or undoes go back to serial.
- Shoot the merged result once more before ticking the directions.
