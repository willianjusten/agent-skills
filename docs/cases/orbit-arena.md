# Orbit Arena

A wave-survival arena game built in a long unattended run (over 120 directions in about seven hours). Sources: the run log, its notes and the hand-off.

## What was learned

- A run that ended itself early had to be told to keep reviewing; the review cycles then surfaced real gaps one at a time, which the blind-review and done-rule tickets now handle by script.
- Assets must match the theme before palette or readability; farm animals recoloured for a space game were a miss. A contact sheet read against the theme first avoids it.
- Items showed a letter instead of their art, and different items shared one glyph; icon contact sheets caught the thin or duplicate icons late.
- Models that came with clips had to play them; a rigged enemy that only slides reads as fixed.
- Panels checked only at a small size hid problems at 1080p (damage numbers over the HUD, overlapping warnings, a drone hidden under a control). Features never seen in a browser stayed unconfirmed for many cycles.
- Damage numbers and callouts stacked in one column or leaked over menus; they belong to the play field and fan out.
- Every wait the player sees needs an animated loading state in the game's own identity, and every game needs a title with controls and a mute, pause on a hidden tab, and a quiet mix where the most frequent sound is quietest.
- A research note's genre rule broke balance when copied (a legendary crate from frequent elites): borrowed rules need a check against the game's own numbers.
- Licenses must never limit an asset choice in an experiment; record the terms and let the user decide before release.
- Docs lagged the code several times; a sync direction was needed.

## Where it went

- `game-design`: each owned item has its own icon from its art; overlays stay in the play field and fan out (reviewing checks). Pause on a hidden tab, title controls, mute, and a quietest-frequent-sound mix were already in its accessibility, UI and sound rules.
- `kitbash`: pick by theme before palette; clips are played.
- `creative-loop` UI pass: also shoot touched screens at play size, and a feature never seen in a browser is not done.
- `piece-build`: a visible wait shows a loading state in the piece's identity.
- `asset-pipeline`: licenses never limit a choice (already its rule).

Not promoted: the Brotato-style shop and balance details, which belong to that game.
