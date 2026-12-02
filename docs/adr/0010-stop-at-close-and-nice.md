# Stop at close and nice: Fable by kind of work, a 1 fixed once, polish left to the user

Status: accepted; point 1 and the "same 0s twice" ending of point 3 replaced by [0011](0011-opus-first-and-a-fable-cap.md). Replaces point 1 of [0009](0009-escalate-before-giving-up.md) and amends point 4 of [0008](0008-small-steps-in-the-session.md).

## Context

The floating-island rerun after 0009 (E) finally beat the baseline clearly on look, but took $18.72 and 43 minutes against $8.52 and 27. Building and the life pass were done 16 minutes in. The rest went to eight review cycles, mostly pushing 1s on small things (frame fill, cloud tint, rock spacing) to 2, and to Fable escalations. Two of those escalations were the waterfall bend, the work that made the difference; the others were small (contact shade, rim detail). The user would rather the run stop at close and nice and leave the last polish to them.

## Decision

1. **Fable by kind of work.** A direction or fix that needs shader, material, water or rich animation work is marked `[hard]` and goes to a Fable builder. Being stuck no longer escalates: the `escalate` verdict is gone, and small fixes never go to Fable.
2. **A 1 is fixed once.** A 0 is always a fix direction. A 1 becomes a direction the first time a review finds it; a 1 still there at the next review, or any 1 after three reviews, becomes a `polish:` line instead.
3. **Done at close and nice.** The run is done when no 0 and no fixable 1 is left, check and target are met, and the hand-off reviewer agrees. A 0 that survives two fixes, or the same 0s twice, still ends the run with open items.
4. **Polish for the user.** The hand-off lists each `polish:` line with its shot and a one-line likely fix.

## Consequences

- Fewer review cycles: at most about three plus the hand-off unless 0s keep appearing.
- Some 1s ship to the user as polish instead of being fixed by the run. That is the intent.
