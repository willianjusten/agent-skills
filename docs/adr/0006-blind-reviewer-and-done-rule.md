# A blind reviewer reports defects, and its findings decide when a run is done

Status: accepted. Replaces point 3 of [0002](0002-thin-loop.md). [0008](0008-small-steps-in-the-session.md) makes a 1 a direction too: done means every criterion at 2.

## Context

0002 banned model judges after two judge panels disagreed with the user's taste, and left the end of a run to the builder's own review: two dry reviews in a row. Two results since then:

- On the site build, blind reviewers repeated the same two real defects (dark areas reading as near black, missing contact shade). Their 1 to 5 scores were less useful: they varied by a point between reviewers and stopped moving after the first pass.
- The baseline floating-island run stopped at 27 of 60 minutes on two dry self-reviews, while the island filled half the frame against a prompt that said "fill the window".

A builder judging its own work, with nothing written to judge against, ends too early.

## Decision

1. **Taste stays the user's.** No model ranks, picks between alternatives or scores taste. This part of 0002 stands.
2. **The reviewer is blind and finds defects only.** It sees renders, never code or the builder's reasoning. It never patches code.
3. **Criteria are written before the build.** They come from the piece's art direction and its profile. The brief names the review views up front: up to six fixed poses or screens, plus a short recording for defects that only show in motion.
4. **Findings are anchored, not scored.** Each criterion gets 0 (defect visible), 1 (partly met) or 2 (met), with the view and region as evidence. There is no total and no ranking. Only a 0 becomes a new direction. With two reviewers, the lower value wins.
5. **A script applies the done rule.** After the directions are built, review and fix cycles repeat until every feature in the brief passes its check, no criterion is at 0 and the performance target holds. A 0 that survives two fix attempts, or the same findings twice in a row, is logged for the user with its shot, and the run ends as done with open items. The time ceiling still ends any run. The builder's own review no longer ends one.
6. **Reviews stay cheap.** One reviewer per cycle and a second only at hand-off; the poses arrive as one contact sheet and the recording as one strip of frames; the recording uses a stepped clock so it does not wait in real time.

## Consequences

- The performance target is written in metrics that mean the same on any machine (draw calls, triangles, texture memory) next to the frame budget, because the user's machine is not representative and no slower device is at hand. A real phone test is listed at hand-off and never blocks a run.
- Review time and cost per review appear in the cost report, so growth is seen.
- If a reviewer and the user disagree, the user wins, and the criterion is rewritten or removed.
