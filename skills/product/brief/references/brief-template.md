# Brief template

Save as `BRIEF.md`. One page: at most 90 lines, a test asserts it. Engine-neutral except the one `Stack` line in the run contract.

```markdown
# <Working title>

**Mode:** game | experiment
**Promise:** <one sentence: what the player or viewer gets and feels>

## Pillars
<three or fewer, each a sentence a decision can be checked against>

## Core loop (game) / Treatment (experiment)
<game: the 10-second loop (action, feedback, reward), then how a run starts and ends>
<experiment: what it is, camera, motion character, and what each input moves>

## Controls
<input to action for keyboard, pointer and touch; for an experiment also no input and reduced motion>

## Screens
| Screen | Decision it asks | Shown at once | Behind a button | Hidden until available | Controls help |
| ------ | ---------------- | ------------- | --------------- | ---------------------- | ------------- |
| <title, play, pause, game over, ...> | <exactly one decision; its primary action> | <at most 5 named items> | <settings, controls, records> | <locked or unmet items> | <taught in play at first use, or the Controls button> |

## Not this
<five or more concrete defaults to avoid, each checkable in a frame>

## Done condition
<win, lose and score for a game, or the end state or loop length for an experiment, stated so a script can confirm it>

## Cut list
1. <first cut>
2.
3.

## Features
| Feature | Check | Shown on |
| ------- | ----- | -------- |
| <feature> | `pnpm check <app> --<assertion>` or a scripted-run sentence | <screen or HUD it appears on, and what it pushes behind a button there; "none" when it is felt, not shown> |

## Demo mode
<what runs with no input, and how long one full loop takes>

## Look direction
<the look in words; palette as hex with a role each; camera and lighting feel>
Optional named looks, one line each, starting one marked:
- <look name>: <one line> (start here)

## Run contract
Approved once, before the first direction. After that nothing is asked unless the contract says so.

### Next directions
1. [AFK] <most valuable direction; the run completes it alone>
2. [HITL] <a direction the user's eye decides: a look, a feel, a taste call>
3. [AFK] <next>

### Rules of the piece
- Stack: <one choice with a recommended answer and a reason, from what the piece needs; no default>
- Assets: <procedural only, or the allowed sources and licenses>
- Out of scope: <what the run must not add>

### Priorities
1. <most important; wins a conflict>
2. <next>
3. <next, at most three>

### Review views
- <six fixed poses or screens, each named; shot the same way every review>

### Target
- Frame budget: <average and worst frame time, on a named device, at a named size>
- Draw calls: <ceiling> · Triangles: <ceiling> · Texture memory: <ceiling>

### Run rules
- Time ceiling: <budget>
- Check-in: gates | never | each (`--ask`; unattended runs take `never`)
- Never: <what the run may not do: merge, push, spend money, add paid assets>
```

An input that already has priorities, constraints, a target, content and a done condition is used as the contract; only the missing sections are filled.
