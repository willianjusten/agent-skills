# Small steps in the session, builders for big work, every criterion at 2

Status: accepted; point 4 amended by [0009](0009-escalate-before-giving-up.md) and [0010](0010-stop-at-close-and-nice.md); its Fable routing replaced by [0011](0011-opus-first-and-a-fable-cap.md). Replaces points 2 and 4 of [0005](0005-orchestrator-and-role-agents.md) and the "only a 0 becomes a direction" part of point 4 of [0006](0006-blind-reviewer-and-done-rule.md).

## Context

The floating-island benchmark ran one prompt three ways under a one-hour ceiling. The user ranked the v1 baseline first, v2 in the lab second and v2 in an empty folder third. The baseline took 27 minutes and $8.52; v2 in the lab took 42 minutes and $16.45.

- **Step size.** The baseline built in one context and committed 20 small steps one to two minutes apart. v2 handed 7 large directions to fresh builders. Each builder re-read the repo, built one chunk, shot it and wrote a hand-back, and the session then checked, merged and logged it, so each cycle took 4 to 15 minutes. Fewer, larger steps also meant less of the small life the user valued: sheep, vines, crates, extra islets.
- **Cost.** Three builders ran in parallel, each loading the full lab repo. Builders cost $12.23 of the $16.45.
- **Stopping with 1s open.** The run stopped with five criteria at 1, because only a 0 became a direction.
- **The look.** The palette rule pushed toward restraint: the reviewer marked bold roofs as off-palette, while the user prefers colourful, lively scenes.

## Decision

1. **The session builds while the piece is small.** Each step is a change of a few minutes that ends in a shot and a commit. Small steps are the default, because a step's cost is mostly its overhead.
2. **A builder only for big work.** The session hands a direction to a fresh builder when:
   - the planner marks it `[big]` (a separable module across several files, more than about 15 minutes of work);
   - the session's context passes about 150K tokens;
   - it is marked `[hard]` or failed twice. These go to the Fable builder, as in 0005.

   A builder's message names the files to read and edit, so it does not explore the repo.
3. **Parallel builders are opt-in.** `--builders <n>`, at most 3, default 1.
4. **Every criterion at 2.** A 0 or a 1 becomes a fix direction while time is left. The run is done when every criterion is at 2. A 0 or 1 that survives two fixes, or the same findings twice in a row, still ends the run with open items, and the ceiling ends any run.
5. **A life pass.** Before the first review, the session adds small life and story details the brief does not list (animals, props, smoke, plants, side pieces) as their own steps. Art direction asks for at least one such criterion.
6. **A bold look by default.** Art direction defaults to a saturated, varied palette with warm and cool accents. The palette sets the mood: a colour outside it is never a finding on its own. Visible clipping or broken geometry is always a 0, judged on motion frames as well as stills.

## Consequences

- The context-size problem 0005 solved comes back only past the threshold in point 2, where builders take over.
- Runs may run longer to reach 2s. The time ceiling and the two-fix rule bound that.
- The benchmark is rerun after this change. The bar is the user picking it over the baseline, blind, at no more wall time and cost.
