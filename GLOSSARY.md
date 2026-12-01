# Glossary

Terms used across the skills and harness in this repo.

- **Uses**: the `metadata.uses` list of siblings a skill or agent names. Any skill may name a sibling it lists; `install.sh check` verifies each one is installed where the namer can see it. See `docs/adr/0003-skills-name-siblings-through-uses.md`.
- **Orchestrator**: a skill in `skills/orchestration/` (or an agent in `agents/`) whose main job is running other skills, such as `creative-loop`.
- **Pitch**: the one-page concept that ends ideation and that Will approves.
- **Brief**: the one-page `BRIEF.md` written from the pitch: promise, Not this, features with checks, demo mode and the run contract (directions, rules, priorities, review views, target, run rules).
- **Loop**: one `/creative-loop` run on one app, from a pitch or brief to a checked, recorded build, on its own branch and in the user's session. See `docs/adr/0002-thin-loop.md`.
- **Inner loop**: edit, shot, look, check, commit. Takes minutes and ends with one `## Cycles` line.
- **Outer loop**: the Stop hook. Each time the agent tries to stop before the run is finished, it hands back the next direction or a review cycle. The run is finished after two dry reviews in a row with every direction checked, or when the budget is spent.
- **Direction**: one line of the brief's Next directions list, copied into the log as `- [ ]` and ticked when met.
- **Attempt**: one of two or three parallel builds of the same brief (`--attempts`), each on its own branch and worktree. The user picks one.
- **Check**: a script that passes or fails (`pnpm check <app>`); the only guardrail inside the loop. No model judges taste.
- **Demo mode**: what an app does with no input (`?demo=1`), so a recorder sees a full loop.
- **Hand-off**: the end of a run: log closed, `pnpm check`, `pnpm record`, `pnpm verify`, `summary.md`, files and a notification sent. Nothing is merged or pushed.
- **Loop log**: the app's `LOOP.md`: header, `## Directions`, `## Cycles`, `## Notes` and `## Open items`. Read by the Stop hook. Format in `skills/orchestration/creative-loop/references/loop-log.md`.
- **Budget**: the ceiling of a run, in minutes, hours or cycles. The hook lets the agent stop when it is spent, but a run normally ends earlier, on two dry reviews.
- **Dry review**: a review cycle that found nothing short of the brief and no idea worth doing, logged `- <n> <time> review: dry, ...`.
- **Piece**: one game, experiment or site page that a loop works on.
- **Adapter**: the one file in a repo that tells every skill what differs there: its commands, its stack and where assets live. See `docs/adr/0004-repo-agnostic-skills-one-adapter.md`.
- **Stack**: the rendering approach a piece is built on (a 3D scene, 2D, 2.5D layers, a shader piece, a single HTML file). Decided per piece in the brief; there is no default.
- **Art direction**: the one-page `ART.md` of a piece: palette, light and dark separation, contact shade, silhouette and camera rules. The only place a piece's look is defined.
- **Run contract**: the last section of the brief, approved once before the first direction: directions, rules of the piece, priorities, review views, target and run rules. See `docs/adr/0007-run-contract-and-check-in-policy.md`.
- **Priorities**: up to three goals in the run contract, ordered for when they conflict.
- **AFK direction**: a direction the run completes with no input from the user.
- **HITL direction**: a direction whose outcome the user's eye decides. Whether the run asks or builds on an assumption depends on the check-in policy.
- **Check-in policy**: when a run may ask the user: at HITL directions, never, or after each direction.
- **Builder**: the agent that builds one direction from a fresh context and hands back a short note and shots. See `docs/adr/0005-orchestrator-and-role-agents.md`.
- **Scout**: the agent that searches and reads on behalf of another and returns only the conclusion.
- **Merger**: the agent that merges the branches of builders that ran in parallel.
- **Reviewer**: the agent that sees only renders of a piece and reports defects against criteria written before the build. It never ranks, picks or changes code. See `docs/adr/0006-blind-reviewer-and-done-rule.md`.
- **Finding**: one criterion as a reviewer judged it: 0 (defect visible), 1 (partly met) or 2 (met), with the view as evidence. A 0 becomes a direction.
- **Review view**: one of the fixed poses or screens named in the run contract, shot the same way for every review.
- **Target**: the performance a piece must hold, written as a frame budget plus counts that mean the same on any machine.
- **Open item**: a finding or problem a run could not close, listed for the user at hand-off with its shot.
- **Kitbash**: composing pack models and code-made parts into buildings, props and characters, restyled to the piece's palette.
- **Case note**: a short record of what worked and failed in one past piece, kept with the lessons that were moved into skills.
- **Proof piece**: a small piece built under a one-hour ceiling to test the harness, not to ship.
- **Cost report**: cost per role, context size per call, time to first shot and the longest waits of a run. Reported at hand-off; it gates nothing.
