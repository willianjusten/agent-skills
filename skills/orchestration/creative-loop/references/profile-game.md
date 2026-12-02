# Profile: game

Used when the adapter's `profile` is `game` (a game). It adds the game rules to steps 5, 7 and 8 of the skill.

## First direction

A running scene with the player and the core object or enemy on screen, in motion, from the game's own start (no menu in the shot), shot within about 15 minutes. `?demo=1` is fine when it reaches play faster. Not a title screen or a blank arena.

## Each direction

- When a direction adds a gameplay event, give it a sound and feedback the `game-feel` way.
- When it adds something the player sees, name in its cycle line the screen it lives on and what it moved behind a button to make room; a screen only grows when something else leaves it.
- A piece that compiles shaders or loads assets opens on a loading screen themed from ART.md (palette, type, motion) that hides those waits and fades out after the first frame. It never shows in review views, demo mode or recordings: remove it at once there, so no shot catches it. Use the adapter's `loading` package when it names one; otherwise build a minimal inline loader in the page.

## Review cycle

Check the fresh shots in the order of `game-design` "Reviewing a build" (each finding names its rule), and these notes brief the next step only: directions come from the blind reviewer's 0s and fixable 1s, the life pass and the contract, and your own look never ends or extends a run. Run the UI pass ([ui-pass.md](ui-pass.md)) with its game rules: read the check's screens sheet (every screen on one sheet) and the shots behind it, fix every `ui layout` FAIL, and hold each screen to `game-design` `references/ui-ux.md`.

## Hand-off

The summary's **Play it** links include the start, `?demo=1` and `?tune`, and it has a **Controls** section. The run-article frame is one demo second that shows play, not a menu.
