# Construction animation

Pieces of an object assemble in sequence, for an intro, a build-up or a reveal.

- Order parts bottom to top, structure before decoration, the story detail last.
- Each part gets a start time and a duration in seconds of piece time. Its state is a pure function of the piece clock: no accumulated deltas, no `Math.random`. Demo mode (`?demo=1&t=`) then shows the same frame every run.
- Motion per part: slide or drop from a short distance with an ease-out, plus a scale or opacity rise from the part's base; a small overshoot only on the last part.
- Parts finish on their exact composed transforms; at the end the group is identical to the composed one. Check with a shot at the final time.
- Stagger so the screen never holds more than a few moving parts, and the camera sees the sequence start to finish.
- Clearance holds mid-animation: sample a few times and test boxes as in the object's reference.
- Honour `prefers-reduced-motion`: show the finished object.
