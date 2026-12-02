# Escalate before giving up, life on the whole subject, clean joins

Status: accepted; point 1 replaced by [0010](0010-stop-at-close-and-nice.md). Amends point 4 of [0008](0008-small-steps-in-the-session.md).

## Context

The floating-island rerun after 0008 matched the baseline's time and cost ($9.10 and 26 minutes against $8.52 and 27), and the user called it almost a tie, but still picked the baseline:

- **It stopped early.** A short stream and faint contact shade survived two fixes, so the done rule ended the run with 34 minutes of the hour left. The Fable builder that 0005 keeps for work that failed twice never ran, because the run ended at that same point.
- **Life only on top.** The life pass added smoke, birds, sheep, flowers and fireflies, all on the island's top. The baseline's charm came from its underside and surroundings: hanging vines, rock spikes, side islets.
- **A seam no one saw.** The waterfall met the stream with a visible seam. The review views were wide shots and a strip, so the blind reviewer scored no broken geometry.

## Decision

1. **Escalate once.** A criterion below 2 that survives two fixes, or the same findings twice, becomes the `escalate` verdict while more than a quarter of the budget is left: each goes to a Fable builder as a `[hard]` direction. The run ends with open items only when it is stuck again after a Fable builder ran, or a quarter of the budget or less is left.
2. **Life on the whole subject.** The life pass and the life criterion cover the subject's top, edges, underside and surroundings.
3. **Clean joins.** Art direction names a close pose on each place where parts meet, and a criterion for it. The review shoots those poses, and a visible seam, gap or hard edge there is a 0.

## Consequences

- A stuck run spends more of its budget, and a Fable builder costs more than a session step. The quarter rule and the single escalation bound both.
- The done rule now reads `Started:` and `Budget:`; a log without them never escalates.
