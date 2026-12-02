# Profile: experiment

Used when the adapter's `profile` is `experiment` (an experiment): an animated or interactive piece that is watched or played with, not won. No game rules apply.

## First direction

The hero visual on screen and moving: two shots about a second apart that differ in the hero, shot within about 15 minutes. Not a static frame or an empty canvas.

## Each direction

- When something reacts to input or time, its response is visible within the same frame window the brief names; name in the cycle line what reacts and how.
- Never freeze the frame, even where the sound stops dead: a held frame followed by a sudden change reads as a performance bug. Keep animating through a break and let every change arrive as a quick, smooth transition. Demo mode may still draw one fixed time; the rule is about the running piece.
- A piece that reacts to music or input reacts a lot and everywhere: no part of the frame sits still while it plays, and a reaction confined to one mark reads as too little. A distinct source (a voice against the band) gets its own reaction.
- Sound only when the brief asks for it; then synthesise it in code (no samples) with the repo's audio setup or a small mixer of your own, and say in the cycle line that it has not been heard.
- A piece that compiles shaders or loads assets opens on a loading screen themed from ART.md (palette, type, motion) that hides those waits and fades out after the first frame. It never shows in review views, demo mode or recordings: remove it at once there, so no shot catches it. Use the adapter's `loading` package when it names one; otherwise build a minimal inline loader in the page.

## Review cycle

When the brief names a reference image, measure likeness by zone (`art-direction` `references/standing-looks.md`, "Reading a reference") and fix the largest gap first. For a piece with a timeline, shoot a contact sheet of the whole run and read it for any 20 s window with nothing new; fill it, and let a test fail on such a window.

Check the fresh shots against the brief's pillars, look direction and Not this list, in that order, and these notes brief the next step only: directions come from the blind reviewer's 0s and fixable 1s, the life pass and the contract, and your own look never ends or extends a run. Run the UI pass ([ui-pass.md](ui-pass.md)) on any controls, labels or overlays the piece has; with none, the pass is the screens sheet alone.

## Hand-off

The summary's **Play it** links include the start and one link per state worth seeing, from the app's own URL parameters, and **Controls** lists the inputs the piece responds to. The run-article frame is one demo second at the piece's strongest moment.
