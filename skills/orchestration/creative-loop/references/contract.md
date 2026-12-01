# Reading the run contract

The brief ends with a run contract: Next directions (each `[AFK]` or `[HITL]`), Rules of the piece, Priorities, Review views, Target and Run rules (template: the `brief` skill's `references/brief-template.md`).

## A structured prompt

Treat the input as a contract when it has all five of: priorities, constraints, a target, content and a done condition, under any headings. Then:

1. Skip `ideation`. Write `BRIEF.md` with `brief`, mapping each part of the prompt onto its section and keeping its wording. Constraints become Rules of the piece, content and the done condition become the scene features and Done condition, a verification part becomes Review views.
2. Ask only for what is missing, and unattended take the recommended answer and log `Default: <section> filled with <answer>`. A missing stack is a decision with a recommendation, never three.js by default.
3. Log `Default: structured prompt used as the contract`.

## Reading it in the run

- Directions: the `[AFK]` or `[HITL]` label stays on the `LOOP.md` line; this skill does not act on it beyond keeping it.
- Priorities decide a conflict between a direction and a check; the first one wins.
- Review views are the poses or screens every review shoots.
- Target: a review cycle reports the frame budget, draw calls, triangles and texture memory it measured against it.
- Stack: when the adapter has no `stack`, the brief's stack line is the one named there.
