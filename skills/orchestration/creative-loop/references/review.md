# Blind review and the done rule

Once the directions are built, review and fix cycles repeat until a script says the run is done (decision: `docs/adr/0006-blind-reviewer-and-done-rule.md`). The builder's own review never ends a run. The user's taste stays the user's: no model ranks or scores taste.

## One review cycle

1. **Shoot.** Run the adapter's `shot` with the brief's Review views as `--views "<name>=<query>,..." --sheet`, and the recording as `--strip "<seconds>,..."` (the starters' `shot.mjs`: the sheet is `<out>/sheet.png`, the strip `<out>/strip.png`; the clock is stepped, so a strip of 8 frames takes seconds). Pick strip times that cover the motion the criteria name, including moments when moving parts (water, creatures, the orbiting camera) pass close to other objects, where clipping shows. Done when both images exist.
2. **Review.** Start the `reviewer` agent with the two image paths, the criteria (the `C<n>` list at the end of `ART.md` plus any the brief adds) and nothing else: no code, no builder reasoning, no history. Save its reply as it came, to `.loop/reviews/<n>.txt` beside the log (`<n>` is the cycle number; `<n>b` for a second reviewer).
3. **Measure.** Run the adapter's `check` (every feature passes its check) and read the target's metrics from the shot or the check output (frame budget, draw calls, triangles, texture memory) against the brief's Target. With `--slow-checks`, add `checkSlow`.
4. **Log.** One `## Cycles` line, with the minutes the cycle took:

   `- <n> <UTC time>Z review: reviewers <1|2>; findings <path>[,<path>]; check <PASS|FAIL>; target <PASS|FAIL>; <minutes> min`

   Paths are relative to the log's folder. `check` is `PASS` only when every feature in the brief passes its check; `target` is `PASS` only when the metrics hold.
5. **Ask the script.** The Stop hook calls it each time you stop; you can run it too: `python3 ~/.claude/hooks/done-rule.py <log>`.

One reviewer per cycle. A second one runs only at hand-off, when the script says `confirm`: same inputs, a fresh `reviewer`, its file added to the line, and the lower value wins per criterion.

## Findings format

One line per criterion, as the `reviewer` agent returns it:

`<criterion id> | <0|1|2> | <view> | <region> | <one sentence>`

`0` a defect is visible, `1` partly met, `2` met. Blank lines and code fences are ignored; any other line, a repeated id, a score outside 0 to 2, an empty file or a missing file makes the review malformed.

## What the script says

`done-rule.py` prints `verdict: <word>` first, then `reason:`, `direction:` and `open:` lines. It reads the log's `## Directions` and `## Cycles` and the findings files, in this order:

| Verdict | Meaning | Do |
| ------- | ------- | -- |
| `done-open` | stuck: a 0 or 1 that survived two fix attempts or the same findings twice in a row, after an escalation or with a quarter of the budget or less left; or a review malformed twice | the run ends; copy each `open:` line into `## Open items` with its shot path |
| `escalate` | stuck as above, with no Fable builder since the previous review and over a quarter of the budget left | add each `direction:` line as an unchecked direction ending in `[hard]`, hand it to a Fable builder with the findings, the shot and the files to read and edit, then review again |
| `build` | a direction is unchecked | build it |
| `review` | no review yet, or work since the last one | run a review cycle |
| `repeat` | the last review was malformed | run the review once more; the malformed file stays as logged |
| `fix` | a 0 or 1, a failed check or a missed target | add each `direction:` line as an unchecked direction (a 0 or 1 becomes `<id> (<view>, <region>): <sentence>`), build them, then review again |
| `confirm` | every criterion at 2 with one reviewer | run the hand-off review with a second reviewer |
| `done` | two reviewers, every criterion at 2, check and target met | the run ends clean |

A review also shoots the close join poses ART.md names. The Stop hook allows the stop on `done` and `done-open`, and blocks with the matching instruction otherwise. The time ceiling still ends any run. A `Status: done` the agent writes changes nothing; only `stopped` (the user's) does.

At hand-off, run the script once more and write its `open:` lines under `## Open items` and in the summary. A reviewer and the user may disagree: the user wins, and the criterion is rewritten or removed.

## Cost

The cost report (`~/.claude/scripts/cost-report`) has a Reviews line: the number of reviewer runs, their time and their cost, each in all and per review. Read it after the run.
