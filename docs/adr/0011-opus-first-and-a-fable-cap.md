# Opus first, Fable for a stuck 0 within a cap, one builder unless asked

Status: accepted. Replaces point 1 of [0010](0010-stop-at-close-and-nice.md) and the "same 0s twice" ending of its point 3.

## Context

Point 1 of 0010 sent every shader, material, water or rich animation direction to a Fable builder. That fit a floating island with one waterfall. A second benchmark, a realistic underwater scene on a hand-written WebGPU renderer with a 4-hour budget, looked very good but cost $113.92: 10 of 15 builder directions fit the description, and Fable builders alone cost $68.77. The run hit the user's usage limit and paused for three and a half hours. It also logged one builder and then ran fixes in four parallel worktrees by its own default, since nothing enforced the cap.

## Decision

1. **Opus first.** The session or an Opus builder builds every direction, shader, material, water and animation work included. Nothing is planned `[hard]`.
2. **The ladder for a 0.** A 0 gets two fix rounds from the session or Opus. A 0 the reviewer finds a third time gets the `fable` verdict: its direction ends in `[hard]` and goes to one Fable builder. A 0 still there after that is an open item. The same 0s twice in a row are now the second round, not the end. A 1 still gets one fix and then becomes polish, so it never reaches Fable.
3. **A Fable cap.** One Fable builder per hour of budget, at least one. A 0 that needs Fable past the cap ends the run as done with open items. `done-rule.py` counts `model fable` cycle lines.
4. **One builder unless asked.** The log carries `Builders: <n>` (`--builders`, default 1). The Stop hook blocks while more worktrees are open on `<run branch>-<name>` branches than that.
5. **Honest fixes and joins.** A fix changes the piece, never a review view, pose, camera or time to hide a finding. The reviewer judges each join in the hero view as well as in its close pose.

## Consequences

- Hard visual work may score lower at the first review and need more rounds, or end as an open item or polish. The user spends Fable on purpose on what is left.
- Fable spend has a ceiling per run that grows with the budget, not with how much of the piece is shader work.
