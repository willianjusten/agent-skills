---
name: creative-loop
description: Runs one game, experiment or site piece from a pitch or brief to a checked, recorded build in the user's own session, in any repo set up with /setup-creative, with a time or cycle budget, in review or overnight mode. Run by name as /creative-loop.
disable-model-invocation: true
metadata:
  scope: personal
  uses: ideation art-direction brief piece-build game-feel game-design ui-polish setup-creative builder merger reviewer
---

# Creative Loop

One run, one attempt, one branch. The inner loop is edit, shot, look, check, commit. The repo's commands come from its adapter ([references/adapter.md](references/adapter.md)); the commands below are the adapter's fields. The Stop hook is the outer loop: it hands you the next direction when you try to stop early. Format of the log and hook: [references/loop-log.md](references/loop-log.md).

## Arguments

`/creative-loop <pitch, brief path or idea> [--budget 45m | 8h | 20cycles] [--mode review|overnight] [--ask gates|never|each] [--attempts 1..3] [--builders 1..3] [--repo <path>] [--app <name>] [--slow-checks] [--article]`

Defaults when an argument or an answer is missing (take them, never wait, log each under `## Notes` as `Default: ...`): mode `review`; ask `gates` (`never` when overnight); budget 45 minutes (review) or 8 hours (overnight); repo and commands as [references/adapter.md](references/adapter.md) "Finding it" says (the repo the session started in unless `--repo` names another); app name is a kebab-case name taken from the pitch; builders 1; slow checks and the run article off.

The check-in policy `--ask` ([references/loop-log.md](references/loop-log.md), Check-in policy). With `never`, build a `[HITL]` direction on the recommended option and log the question and the assumed answer under `## Open items`; never ask yourself, the `ask-never.sh` hook answers any question that slips through. With `each`, show the shot and ask after every direction.

The two opt-in flags, each off unless the user passes it or asks for it in the conversation (log which are on as `Default: slow checks off, run article off` or the like):

- `--slow-checks`: the gates that take minutes, the adapter's `checkSlow` in review cycles and `verify` and `record` at hand-off. Without it the per-cycle `check` is the only gate; the user runs the slow ones themselves, usually at the end of a bigger loop.
- `--article`: the run article ([references/run-article.md](references/run-article.md)), its frame per cycle and its cost sum. Without it no frames are saved and no artifact page is published.

## Profiles

The adapter's `profile` picks the rules a run adds to steps 5, 7 and 8. Read the one file at the start: [game](references/profile-game.md) (sound for every gameplay event, design reviews, HUD and screens), [experiment](references/profile-experiment.md) (animated or interactive pieces) or [site](references/profile-site.md) (pages in an existing web app). Game rules apply only under the game profile.

## Steps

1. **Settle the input.** A `PITCH.md` or `BRIEF.md` path is used as given. A structured prompt is the contract (what counts, and how it maps, is in [references/contract.md](references/contract.md)): skip `ideation`, run `art-direction` when no `ART.md` exists, then `brief` to fill only the missing sections. A bare idea goes through `ideation`, then `art-direction`, then `brief`; unattended (overnight, or nobody answering), run them with every recommended answer, no approval stop, and log each as a default. Done when an `ART.md` and a `BRIEF.md` that ends with a run contract (the Next directions list is one of its sections) exist, and the adapter is found. In an empty folder with no adapter ([references/adapter.md](references/adapter.md) lookup 3) there is nothing to find yet: step 3 makes it.
2. **Make the run branch.** Never work on the default branch. In an empty folder with no adapter there is no repo yet: step 3 makes the branch. When the piece exists (no `scaffold`) and the current branch is not the default one, work in place on that branch and log `Default: running on <branch>`. Otherwise `git worktree add -b loop/<app> <repo-parent>/<repo-dirname>-<app> HEAD` from the repo, then the adapter's `install` there. Done when `git branch --show-current` in the run folder prints the run branch.
3. **Scaffold.** With a `scaffold` command (`piece-build` has the rules), run it in the worktree, copy the brief to the adapter's `brief` path, commit the scaffold. In an empty folder with no adapter, pick the starter from the brief's `Stack` line (`single-html` for one file with no install, else `vite-piece`; the choice and its reason go in Notes as a default) and run `scripts/scaffold-piece.sh --starter <name> --profile <profile> --brief <brief path> --stack <stack>` there; it copies the starter from `piece-build` through its `copy-starter.sh` (latest stable versions, saved exact; it stops with a message when the npm registry is unreachable), writes `.claude/creative.json`, makes the folder a git repo and dry-runs install, check, shot and record, so a failing command shows now, not mid-run. Commit the scaffold, adapter and brief as the root commit, then `git switch -c loop/<app>` in place (step 2 needs no worktree: the folder is new). A single-HTML piece gets no `package.json`; its shot script runs from the shared tool cache in the home folder. With none, the piece exists: skip to the check. When a command takes `{url}`, reuse the dev server already answering there, else start the adapter's `dev` in the background. Done when `check` passes on the untouched template or the current branch; a red start is fixed first or logged under `## Open items`.
4. **Start the log.** First check the Stop hook is installed: `~/.claude/settings.json` names `loop-stop.sh` and `ask-never.sh` and both files exist in `~/.claude/hooks/`; if not, stop and tell the user to run `./install.sh` in the agent-skills repo, because without it nothing drives the run. Then ask where the directions come from and build the list ([references/directions.md](references/directions.md)): the brief's list needs nothing, GitHub issues or `.scratch/` tickets go in as `--directions-from <file>`. Mark a direction `[big]` when it is a separable module of more than about 15 minutes, `[hard]` when it is open-ended or risky. Run `scripts/start-run.sh --app-dir <the brief's folder in the run folder> --budget <budget> --mode <mode> --ask <policy> --title <title> [--directions-from <file>]` from the folder your session started in. It fills `LOOP.md` (header, directions), writes `.loop-active` there (it takes the session id from `--session-id` or `$CLAUDE_SESSION_ID`; with neither, the hook binds the marker to your session at the first stop) and ignores `.loop-active*`. Commit `LOOP.md`, and `.gitignore` when the script changed it. Done when the script prints the log path and `Status: running`.
5. **Run a direction.** Before each one: read the unchecked `## Notes` lines (the user steers there), read its ticket when it points at one, re-read the brief's pillars and Not this list, and turn each unapplied `Answer:` line under `## Open items` into an unchecked direction, add a Notes line `On track`, `Drifted: ...` or `Brief is wrong: ...`. Then build it ([references/builders.md](references/builders.md): who builds, the context contract, the Fable escalation, parallel worktrees). The session builds in small steps of a few minutes, each ending in a shot, a look, `check` and a commit; a `[big]` direction, or any direction once the session's context passes about 150K tokens, goes to a fresh builder. Then:
   - look at every shot (yours, or every path in a builder's hand-back); a change you have not looked at is not done; no shot, no tick;
   - run `check` yourself; every `FAIL` goes back to whoever built it;
   - when it is green, add one `## Cycles` line: `- <n> <UTC time> <what changed>; check <PASS|FAIL counts>; <minutes used>; builder <name> model <model>; hand-back <one line>` (fields in [references/loop-log.md](references/loop-log.md)).
   - with `--article`, save the cycle's frame for the run article ([references/run-article.md](references/run-article.md), Frames).
   The first direction is a running scene with the hero subject on screen, shot within about 15 minutes, as the profile's "First direction" says; every later direction ends in a new shot in the log. Follow the profile's direction rules. Done when the direction is met and the commit is green; tick it `- [x]`, and update its `.scratch/` ticket as [references/directions.md](references/directions.md) "Writing back" says.
6. **Cut and keep.** A direction marked `[hard]`, or one a builder failed twice, goes to a Fable builder (the log line says so; reason in [references/builders.md](references/builders.md)). Two failed tries at one problem by that builder too: stop, log it under `## Open items` with the symptom, cut the feature or direction and move on. If a later try scores worse than an earlier one (check lines, shot, frame time), `git revert` or restore the earlier version: keep the best, not the latest. Done when no direction is retried after the Fable builder.
7. **Let the hook drive.** When the brief's last direction is ticked, before you stop for the first review, run a life pass: add three or more small life and story details the brief does not list (animals, props, smoke, plants, side pieces, each fitting the piece) as unchecked directions and build them as small steps; with each later fix cycle, while more than a quarter of the budget is left, add one more. Each time you stop, the hook may block with the next direction or, when the list is done, a review cycle ([references/review.md](references/review.md)): shoot the brief's review views into one contact sheet and a stepped recording into one strip, start the `reviewer` agent on them blind, log its findings, run the UI pass ([references/ui-pass.md](references/ui-pass.md)) with the profile's rules (removing or moving content counts as a fix, as much as adding). Every blocked stop must be followed by tool calls (Claude Code ends the session after 8 consecutive blocked stops with none); never answer a block with prose only. The hook drives only the session this skill runs in. A script, `done-rule.py`, reads the findings and decides: each 0 and each 1 becomes an unchecked direction, and the run is done when every feature passes its check, every criterion is at 2 and the target holds, confirmed by a second reviewer at hand-off. A 0 or 1 that survives two fixes, or the same findings twice, ends the run as done with open items. Your own review never ends a run and adds no direction (directions come from the reviewer's findings below 2, the life pass and the contract), and neither does a `Status: done` you write. The budget is a ceiling, and `Status: stopped` is the user's early exit. Done when the hook lets you stop: the script says done or done with open items, the budget is spent, or the user wrote `Status: stopped`.
8. **Hand off.** Follow [references/hand-off.md](references/hand-off.md): set `Status: done` if it is not already (leave `stopped` as is), write the script's open items under `## Open items`, delete `.loop-active` and `.loop-active.state`, with `--slow-checks` run the adapter's `verify` and `record`, write the summary (open items, assets to review, the phone test as a to-do, the cost report, and a line telling Will to run `/retro`), with `--article` publish the run article, send the files with SendUserFile, close met GitHub tickets, and send a PushNotification. Done when the notification is sent and the worktree is clean.

## Attempts mode

Works in any repo through its adapter. `--attempts 2` or `--attempts 3` runs that many parallel attempts of the same brief and lets the user pick one; the default and `--attempts 1` is the single run above. Any other value is refused. Steps 1 and 3 run once (one `BRIEF.md`); everything else is per attempt. Follow [references/attempts.md](references/attempts.md) for the procedure. In short:

- `scripts/plan-attempts.sh --repo <repo> --app <app> --attempts <n>` prints one line per attempt with its branch `loop/<app>-<run-id>-<letter>` and worktree `<repo-dir>-<app>-<run-id>-<letter>`. The run id and the letter keep names unique across attempts and across runs; the script refuses a name that exists. Create worktrees only from its output.
- One background subagent per attempt, same brief, own worktree. This session is the outer loop for each attempt: the Stop hook does not drive subagents, so no `.loop-active` marker is written (`start-run.sh --attempts <n> --no-marker`), and when an attempt reports early you send it the next direction from its own `LOOP.md` until its budget is spent.
- One status line per report: `attempt <letter>: <direction or cycle>, check <PASS|FAIL counts>, <minutes used> of <budget>`.
- When every attempt is done, the adapter's `record`, given the attempt folders in letter order, writes the stacked video, or one video per attempt when the adapter has no stacked form; send it and wait for the pick.
- Review mode: the user picks in the conversation. Overnight mode: every attempt runs to its full budget and the pick waits for morning; send the stacked video and the summaries, then stop. Never pick for the user, never merge, never delete the other attempts' worktrees or branches.
- After the pick, continue from the picked attempt alone: steps 5 to 8 in its worktree with the Stop hook driving as in a single run (step 4 again, with the marker). The other attempts stay as they are.

## Overnight rules

Overnight mode runs the same loop with a large budget and never decides alone about anything irreversible:

- Never merge, never push, never deploy, never delete a branch or a tag, never force anything.
- Write to a ticket only as [references/directions.md](references/directions.md) "Writing back" says.
- Never spend money: no paid API, paid asset or paid service; free, permissively licensed packages only.
- Never read or print `.env*` files or secrets.
- A blocker you cannot fix in two tries is an open item, not a night of retries.
- The result waits on the run branch for the user's review; say so in the summary.

Review mode follows the same no-merge, no-push, no-deploy and no-delete rules unless the user asks for them in this conversation.

## Unattended

No answer arrives. Choose the default, write it as a Notes line, continue. Never ask a question as the last message of a turn; that stop gets the next direction back, not an answer.
