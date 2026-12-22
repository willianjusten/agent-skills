---
name: creative-loop
description: Runs one game, experiment or site piece from a pitch or brief to a checked, recorded build in the user's own session, in any repo set up with /setup-creative, with a time or cycle budget, in review or overnight mode. Run by name as /creative-loop.
disable-model-invocation: true
metadata:
  scope: personal
  uses: ideation art-direction brief piece-build game-feel game-design ui-polish setup-creative builder merger reviewer
---

# Creative Loop

One run, one attempt, one branch. The inner loop is edit, shot, look, check, commit. The Stop hook is the outer loop: it hands you the next direction when you try to stop early. The repo's commands come from its adapter ([references/adapter.md](references/adapter.md)); the commands below are the adapter's fields.

## Arguments

`/creative-loop <pitch, brief path or idea> [--budget 45m | 8h | 20cycles] [--mode review|overnight] [--ask gates|never|each] [--attempts 1..3] [--builders 1..3] [--repo <path>] [--app <name>] [--slow-checks] [--article]`

A missing argument or answer takes its default; never wait for one. Log each under `## Notes` as `Default: ...`.

| Argument | Default | Meaning |
| -------- | ------- | ------- |
| `--mode` | `review` | `overnight` runs unattended |
| `--budget` | 45 minutes, 8 hours overnight | the ceiling, in time or cycles |
| `--ask` | `gates`, `never` overnight | when to check in ([references/loop-log.md](references/loop-log.md), Check-in policy) |
| `--attempts` | 1 | parallel attempts of one brief ([Attempts mode](#attempts-mode)) |
| `--builders` | 1 | builder worktrees open at once ([references/builders.md](references/builders.md)) |
| `--repo`, `--app` | the session's repo, a kebab-case name from the pitch | lookup order in [references/adapter.md](references/adapter.md), Finding it |
| `--slow-checks` | off | also run the gates that take minutes: `checkSlow` in review cycles, `verify` and `record` at hand-off. Off, `check` is the only gate and the user runs the slow ones |
| `--article` | off | save a frame per cycle and publish the run article ([references/run-article.md](references/run-article.md)) |

The last two are on only when the user passes them or asks for them in the conversation. Log which are on, for example `Default: slow checks and the run article off`.

## Profiles

The adapter's `profile` adds rules to steps 5, 7 and 8. Read the one file at the start: [game](references/profile-game.md), [experiment](references/profile-experiment.md) (animated or interactive pieces) or [site](references/profile-site.md) (pages in an existing web app). Game rules apply only under the game profile.

## Steps

### 1. Settle the input

The order is `ideation`, `art-direction` (when no `ART.md` exists), then `brief`.

- A `PITCH.md` or `BRIEF.md` path is used as given; run only what comes after it.
- A structured prompt is the contract ([references/contract.md](references/contract.md)): it skips ideation, and the brief step fills only the missing sections.
- A bare idea goes through all three. Unattended, take every recommended answer with no approval stop, and log each as a default.

Done when `ART.md` and a `BRIEF.md` that ends with a run contract (its Next directions included) exist, and the adapter is found. In an empty folder there is no adapter yet; step 3 makes it.

### 2. Make the run branch

Never work on the default branch. A new piece gets `git worktree add -b loop/<app>` and the adapter's `install`; an existing piece on a branch of its own: work in place on that branch. Paths and the empty-folder case: [references/start.md](references/start.md), Run branch.

Done when `git branch --show-current` in the run folder prints the run branch.

### 3. Scaffold

Follow [references/start.md](references/start.md), Scaffold: the adapter's `scaffold` for a new piece, `scripts/scaffold-piece.sh` in an empty folder with no adapter, nothing when the piece exists.

Done when `check` passes on the untouched template or the current branch. A red start is fixed first or logged under `## Open items`.

### 4. Start the log

1. Check the Stop hook is installed: `~/.claude/settings.json` names `loop-stop.sh` and `ask-never.sh`, and both files exist in `~/.claude/hooks/`. If not, stop and tell the user to run `./install.sh` in the agent-skills repo, because without it nothing drives the run.
2. Ask where the directions come from and build the list ([references/directions.md](references/directions.md)). Mark separable modules `[big]`; never plan a direction `[hard]`, because only the done rule sends work to Fable.
3. Run `scripts/start-run.sh` (arguments in [references/start.md](references/start.md), Log and marker) and commit `LOOP.md`.

Done when the script prints the log path and `Status: running`.

### 5. Run a direction

1. **Steer.** Read the unchecked `## Notes` lines (the user steers there) and the direction's ticket when it points at one. Turn each unapplied `Answer:` line under `## Open items` into an unchecked direction. Re-read the brief's pillars and Not this list, then add a Notes line `On track`, `Drifted: ...` or `Brief is wrong: ...`.
2. **Build** ([references/builders.md](references/builders.md)). The session builds in small steps of a few minutes, each ending in a shot, a look, `check` and a commit. A `[big]` direction, or any direction once the session's context passes about 150K tokens, goes to a fresh builder.
3. **Look** at every shot, yours or a builder's. A change you have not looked at is not done: no shot, no tick.
4. **Check.** Run `check` yourself; every `FAIL` goes back to whoever built it.
5. **Log** one `## Cycles` line ([references/loop-log.md](references/loop-log.md), Format). With `--article`, save the cycle's frame.

The first direction is a running scene with the hero subject on screen, shot within about 15 minutes, as the profile's "First direction" says; every later direction ends in a new shot. With `--ask each`, show the shot and ask after every direction.

Done when the direction is met and the commit is green. Tick it `- [x]` and update its ticket ([references/directions.md](references/directions.md), Writing back).

### 6. Cut and keep

- **Opus first.** The session or an Opus builder builds everything first. A Fable builder runs only for a direction the done rule ends in `[hard]`: a 0 that survived two fix rounds, at most one Fable builder per hour of budget.
- **Two failed tries** at one build: stop, log it under `## Open items` with the symptom, cut the feature or direction and move on.
- **A later try scores worse** (check lines, shot, frame time): `git revert` or restore the earlier version. Keep the best, not the latest.

Done when no direction is retried after its Fable builder.

### 7. Let the hook drive

1. When the brief's last direction is ticked, run a life pass before you stop for the first review ([references/review.md](references/review.md)).
2. Each time you stop, the hook may block with the next direction or a review cycle. Follow a block with tool calls, never with prose only: Claude Code ends the session after 8 consecutive blocked stops with none.
3. A review cycle follows [references/review.md](references/review.md): shoot the review views and a strip, start the `reviewer` agent on them blind, log its findings, then run the UI pass ([references/ui-pass.md](references/ui-pass.md)) with the profile's rules. There, removing or moving content counts as a fix, as much as adding.
4. A script, `done-rule.py`, reads the findings and decides. Each 0 becomes an unchecked direction, and so does a 1 once; after that a 1 is polish for the user. A 0 gets two fix rounds, then one Fable builder, then it is an open item.

Limits:

- A fix changes the piece, never a review view, pose, camera or time to hide a finding.
- Never mark a fix `[hard]` yourself; the script does.
- Your own review never ends a run and adds no direction, and neither does a `Status: done` you write. Directions come from the reviewer's findings, the life pass and the contract.
- The budget is a ceiling, and `Status: stopped` is the user's early exit.
- The hook drives only the session this skill runs in.

Done when the hook lets you stop: the script says done or done with open items, the budget is spent, or the user wrote `Status: stopped`.

### 8. Hand off

Follow [references/hand-off.md](references/hand-off.md): close the log and marker, run the gates, write the summary, send the files, close met tickets, notify.

Done when the PushNotification is sent and the worktree is clean.

## Attempts mode

`--attempts 2` or `3` builds the same brief that many times in parallel and lets the user pick one. It works in any repo through its adapter. Follow [references/attempts.md](references/attempts.md). The parts that differ from a single run:

- Steps 1 and 3 run once. Each attempt is a background subagent in a worktree created only from the output of `scripts/plan-attempts.sh`.
- The Stop hook does not drive subagents, so no marker is written and this session is the outer loop for each attempt, with one status line per report.
- When all are done, send the stacked video. In review mode wait for the pick; overnight, the pick waits for morning. Never pick for the user, never merge, never delete the other attempts.
- Continue from the picked attempt alone, with the marker, from step 5.

## Safety

These hold in overnight mode without exception. Review mode follows the first one too, unless the user asks for one of those actions in this conversation.

- Never merge, never push, never deploy, never delete a branch or a tag, never force anything. The result waits on the run branch for the user's review; say so in the summary.
- Write to a ticket only as [references/directions.md](references/directions.md), Writing back, says.
- Never spend money: no paid API, paid asset or paid service; free, permissively licensed packages only.
- Never read or print `.env*` files or secrets.
- A blocker you cannot fix in two tries is an open item, not a night of retries.

## Unattended

No answer arrives. Choose the default, write it as a Notes line, continue. With `--ask never`, build a `[HITL]` direction on the recommended option and log the question and the assumed answer under `## Open items`. Never end a turn with a question: that stop gets the next direction back, not an answer.
