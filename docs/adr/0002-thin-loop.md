# The thin loop

Status: accepted, amended. Point 1 is replaced by [0005](0005-orchestrator-and-role-agents.md) (the session stays the visible orchestrator, builders are fresh subagents) and point 3 by [0006](0006-blind-reviewer-and-done-rule.md) (a blind reviewer reports defects, taste stays the user's). Points 2, 4 and 5 stand. Builds on [0001](0001-leaf-and-orchestrator-skills.md).

## Context

The first creative harness ran a whole build in the background through nested agents, with blind model judges scoring polish rounds. Tests showed it was invisible (the terminal showed nothing for hours), fragile (sittings ended mid-round, agents wrote to the same worktree, gates failed for reasons outside the app) and beaten by a plain single agent: one prompt, a screenshot tool and no harness built a game the user preferred in 29 minutes, three parallel plain attempts each finished a complete game in 45 minutes or less, and one agent inside the lab matched the best of them in 23.

## Decision

1. **One agent, your own session.** `creative-loop` runs in the session you started, so every step is visible and steerable through the `## Notes` of the loop log. It is an orchestrator that runs `ideation`, `brief`, `piece-build` and `game-feel`.
2. **Inner and outer loop.** The inner loop is edit, shot, look, check, commit. The outer loop is the Stop hook: when the agent tries to stop before the run is finished, the hook blocks and hands back the next direction from the log, or a review cycle once every direction is checked. The run ends when every direction is checked and the last two cycles are dry reviews (`Status: done`); the budget is a ceiling, and `Status: stopped` is the user's early exit. The hook only reads a file and fails open, so it is a no-op for every session without a `.loop-active` marker.
3. **No model taste judges.** Guardrails are scripts that pass or fail (`pnpm check` in the loop, `pnpm verify` at delivery). Taste is judged by the user from the recorded video. Two blind judge panels disagreed with the user twice; a judge may not decide taste. This is the rule that guards the decision.
4. **Parallel attempts are optional.** Two or three independent builds of one brief, picked by the user from a stacked video. The user's pick is never delegated.
5. **Overnight is the same loop.** A larger budget plus rules: no merge, push, deploy, deletion or spending.

## Consequences

- Removed: the background multi-agent run flow, its run log and pause points, polish rounds, the judge agents and the per-worker write hook. The `agents/` folder is empty and stays supported by `install.sh`.
- The git tag `pre-thin-harness` marks the tree before the removal; recover any removed piece from it (`git show pre-thin-harness:<path>`).
- The loop log (`LOOP.md`) is the only run state; format in `skills/orchestration/creative-loop/references/loop-log.md`.
- The end of the run and the budget ceiling are enforced by one small hook instead of by prompt discipline, which is what made the old flow stop early.
- Claude Code ends a session after 8 consecutive blocked stops without a tool call, so the skill requires tool calls after every block.
