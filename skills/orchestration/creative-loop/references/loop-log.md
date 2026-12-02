# Loop log and the Stop hook

A long run keeps a loop log, a Markdown file the run owns. The Stop hook `harness/claude/hooks/loop-stop.sh` reads it so the run continues until the done rule is met or its budget is spent.

## Format

```markdown
# Loop: <title>
Brief: <one line, or a path to the brief>
Started: <start>Z
Budget: 45 minutes, ends <end>Z
Mode: autonomous
Ask: gates
Attempts: 1
Builders: 1
Status: running

## Directions
- [x] first direction
- [ ] next direction

## Cycles
- 1 <time>Z what this cycle did and its result

## Notes
User notes and steering, free text.

## Open items
- things left undecided or unresolved
```

- Header lines are `Key: value`, one per line, before the first `##` section. A tool can parse them with `^Key:`.
- `Started:` is a UTC ISO 8601 time ending in `Z`, such as one written by `date -u +%Y-%m-%dT%H:%M:%SZ`.
- `Budget:` is either `<N> minutes, ends <ISO time>Z` (also `hours`; only the `ends` time is read) or `<N> cycles`. The hook reads `ends <time>Z` or `<N> cycles`; any other value means no loop.
- `Builders:` is how many builder worktrees may be open at once (`--builders`, default 1). The Stop hook counts worktrees on branches named `<run branch>-<name>` and blocks while there are more.
- `Ask:` is the check-in policy, `gates`, `never` or `each` ([Check-in policy](#check-in-policy)). A log without it counts as `gates`.
- `Status:` is `running`, `stopped` or `done`. `stopped` is the user's early exit: the user writes it (or the skill does when the user asks to stop in the conversation) and the hook allows the stop. `done` is written at hand-off; the hook ignores it. The run ends early only when the done rule says so ([review.md](review.md)).
- `## Directions` holds ordered checkbox lines (`- [ ]` open, `- [x]` done). Only this section is read for directions.
- A direction line may end in `[big]` (a separable module over about 15 minutes: goes to a builder), `[hard]` (written only by the done rule's `fable` verdict, never planned: goes to a Fable builder) or `[independent]` (may run in a parallel worktree with `--builders` above 1); see [builders.md](builders.md).
- `## Cycles` holds one `- ` line per cycle. The cycle count is the number of those lines, which is what a `<N> cycles` budget spends. A build cycle line ends with the builder's fields, `; builder <name> model <model>[ (hard|failed twice)]; shot <path>; hand-back <one line>` (`builder session model <model>; shot <path>; hand-back -` for a step the session built itself), for example `- 3 <time>Z coins pop on pickup; check 12 PASS; 31 min; builder builder model opus; shot .loop/shots/coins.png; hand-back coin burst added, commit a1b2c3, no open problems`. A merge of parallel builders adds `; merger <branches merged, skipped, undone>`. A review cycle line is `- <n> <time>Z review: reviewers <1|2>; findings <path>[,<path>]; check <PASS|FAIL>; target <PASS|FAIL>; <minutes> min`, which `harness/claude/hooks/done-rule.py` reads with the findings files ([review.md](review.md)). A "review: dry" line is an ordinary cycle line and decides nothing.

## Check-in policy

`--ask` sets `Ask:` (default `gates` in review mode, `never` overnight). A direction line may carry `[AFK]` or `[HITL]` (see the brief's run contract).

| Policy | Behavior |
| ------ | -------- |
| `gates` | Ask only at `[HITL]` directions, with a notification. |
| `never` | `[AFK]` directions run first (`start-run.sh` orders the list). A `[HITL]` direction is built on the recommended option and the question is logged under `## Open items` as `- Question: <text> Assumed: <answer>. ...`. The hook `harness/claude/hooks/ask-never.sh` answers any `AskUserQuestion` call with the recommended option (the label ending `(Recommended)`, else the first) and writes the same line. |
| `each` | Show the shot and ask after every direction. |

The hook is a `PreToolUse` hook on `AskUserQuestion`. It finds the run like the Stop hook (marker, session) but never binds an unbound marker, and it answers only while `Ask: never` and `Status: running`. Otherwise, and on any error, it prints nothing, so the question reaches the user. It answers with `{"hookSpecificOutput": {"hookEventName": "PreToolUse", "permissionDecision": "allow", "updatedInput": {<the original tool input>, "answers": {"<question text>": "<option label>"}}}}`.

A reply is an `Answer: <text>` line the user writes under a logged question. Before each direction the loop turns every `Answer:` not yet applied into a new unchecked direction (the question in its words) and marks the line `(applied)`.

## Active run

The run is active while a marker file `.loop-active` exists in the working folder or any parent of the Stop hook's cwd:

```json
{"log": "loop.md", "session_id": "optional"}
```

`log` is relative to the marker's folder or absolute. Only the session named by `session_id` is looped. `start-run.sh` takes it from `--session-id`, else from `$CLAUDE_SESSION_ID` when set. With neither, the hook binds the marker to the first session that stops under it by writing that session's `session_id` into the marker, so other sessions started in the same folder are never blocked. The marker is only searched for from the hook's cwd upward, never at or above `$HOME`. The loop skill writes the marker at the start and removes it at the end. No marker, no effect.

## What the hook does

Stop input (Claude Code hooks docs, Stop): common fields `session_id`, `transcript_path`, `cwd`, `permission_mode`, `hook_event_name`, plus `stop_hook_active`, `last_assistant_message`, `background_tasks`, `session_crons`. Block response: JSON on stdout with `{"decision": "block", "reason": "..."}` and exit 0 (exit 2 with the reason on stderr also blocks). Claude Code itself ends the turn after 8 consecutive blocked stops without a tool call (`CLAUDE_CODE_STOP_HOOK_BLOCK_CAP` raises it).

| Situation | Result |
| --------- | ------ |
| No marker, other session, missing log, unparsable budget | allow |
| Stale marker: older than the budget plus an hour (7 days for a cycle budget) | allow |
| `Status: stopped` | allow |
| `done-rule.py` says `done` or `done-open` (no 0 and nothing left to fix, check and target met, or a 0 stuck) | allow |
| `done-rule.py` says `repeat`, `fix`, `confirm` or `review` | block with that instruction |
| Budget spent (end time passed or cycle lines >= N), whatever the status | allow |
| Log and working tree identical to the previous blocked stop | allow (loop breaker) |
| An unchecked direction exists | block with the first one |
| Every direction checked, no review logged | block with the review-cycle instruction |

The loop breaker compares a checksum of the log plus `git status` and `git diff` of the repo that holds the log (the run worktree, which is not the session folder), ignoring `.loop-active*`. It is kept in `.loop-active.state` next to the marker.

User interrupts: the Claude Code hooks reference says Stop "does not run if the stoppage occurred due to a user interrupt", and the Stop input has no interrupt field. So an interrupted turn never reaches the hook, and nothing needs implementing for "the user has not interrupted". The user can also end a run by deleting the marker.

## Driving the hook in a test

Pipe Stop input JSON to the hook with the working folder as `cwd`, and set `LOOP_NOW` (epoch seconds) to fix the clock. See `tests/loop-stop-hook.test.sh` in the agent-skills repo.

```bash
echo '{"session_id":"s1","cwd":"/path/to/run"}' | LOOP_NOW=1780315200 bash harness/claude/hooks/loop-stop.sh
```
