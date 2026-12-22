# Blind review and the done rule

Once the directions are built, review and fix cycles repeat until a script says the run is done (decision: `docs/adr/0006-blind-reviewer-and-done-rule.md`). The builder's own review never ends a run. The user's taste stays the user's: no model ranks or scores taste.

## Before the first review: the life pass

When the brief's last direction is ticked, add three or more small life and story details the brief does not list (animals, props, smoke, plants, side pieces, each fitting the piece) as unchecked directions, and build them as small steps. Spread them over the whole subject as the camera sees it, its sides and edges and the space around it, not only the side the camera favours. With each later fix cycle, while more than a quarter of the budget is left, add one more.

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

`done-rule.py` prints `verdict: <word>` first, then `reason:`, `direction:`, `open:` and `polish:` lines. A 0 gets two fix rounds from the session or Opus, then one Fable builder. A 1 is fixed once: a 1 still there at the next review, or any 1 after three reviews, is a `polish:` line for the user, not a direction. It reads the log's `## Directions` and `## Cycles` and the findings files, in this order:

| Verdict | Meaning | Do |
| ------- | ------- | -- |
| `done-open` | stuck: a 0 still there after its Fable builder, a 0 that needs Fable past the cap (one Fable builder per hour of budget), or a review malformed twice | the run ends; copy each `open:` line into `## Open items` with its shot path |
| `build` | a direction is unchecked | build it |
| `review` | no review yet, or work since the last one | run a review cycle |
| `repeat` | the last review was malformed | run the review once more; the malformed file stays as logged |
| `fix` | a 0, a fixable 1, a failed check or a missed target | add each `direction:` line as an unchecked direction (a 0 or 1 becomes `<id> (<view>, <region>): <sentence>`), build them with the session or Opus, then review again |
| `fable` | a 0 survived two fix rounds | as `fix`; a direction the script ends in `[hard]` goes to one Fable builder |
| `confirm` | no 0 and nothing left to fix, with one reviewer | run the hand-off review with a second reviewer |
| `done` | two reviewers, no 0 and nothing left to fix, check and target met | the run ends clean |

A review also shoots the close join poses ART.md names; the reviewer judges each join in the hero view too. A fix changes the piece: moving a review view, pose, camera or time so a finding leaves the frame is not a fix. The Stop hook allows the stop on `done` and `done-open`, and blocks with the matching instruction otherwise. The time ceiling still ends any run. A `Status: done` the agent writes changes nothing; only `stopped` (the user's) does.

At hand-off, run the script once more and write its `open:` lines under `## Open items` and in the summary. A reviewer and the user may disagree: the user wins, and the criterion is rewritten or removed.

## Cost

The cost report (`~/.claude/scripts/cost-report`) has a Reviews line: the number of reviewer runs, their time and their cost, each in all and per review. Read it after the run.
