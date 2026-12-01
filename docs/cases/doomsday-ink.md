# Doomsday Ink

An experiment driven by one song: an album cover brought to life. Six user notes after the first run changed the look and the motion. Sources: the run log, its notes and open items.

## What was learned

- The first reaction (painted strokes, a brush circle) was wrong. The user wanted the cover's own material to move, everywhere, with the song; marks added round a reference that has none read as foreign.
- The still had too many defined lines. The reference was grain, paper and watercolour; tone from grain and soft washes only fixed it.
- Likeness to the cover was measured by zone luminance means against the reference, and the largest gap was fixed first. This worked better than judging by eye.
- A 20-frame sheet of the whole song showed two choruses holding one picture for 40 s. A rule of something new in every 20 s window, enforced by a unit test, fixed it.
- At the song's stops the frame was held still, then stepped. The user read it as a performance bug. The frame should always animate and every change should glide.
- The voice had almost no reaction. It needed its own subtle figure in the middle, thin and pale; between a line, a clearing and a ring, the user chose the ring after seeing each.
- A reaction confined to one mark reads as too little; "reacts a lot and everywhere" was the brief's spirit.
- The review cycle caught accessibility misses (type size, Escape not pausing) that the builder had not flagged.

## Where it went

- `art-direction` standing looks: no defined lines when the reference has none, foreign marks, a target is a direction not a spec, zone likeness, a voice gets its own thin mark.
- `creative-loop` experiment profile: never freeze the frame, react everywhere, a distinct source gets its own reaction, a whole-run contact sheet read for 20 s windows with nothing new, and a test that fails on one.

Not promoted: a tab that keeps playing when hidden (right for a song, opposite of the game rule), the paper texture choice, the song analysis details.
