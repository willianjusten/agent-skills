# Buildings and set pieces

## Compose

- One unit (the width of a wall module) fixes every scale. Fit pack parts to it; never rescale a part freely to hide a mismatch.
- Build in layers: base or footing, walls, openings, roof, then small things (chimney, sign, stairs). Each layer is its own child group so it can be hidden, tinted or animated alone.
- Break repeats: vary height, offset, rotation in 90 degree steps or one swapped part per row, from a seeded random, never `Math.random`.
- The silhouette is the roof line and the footprint. Check it with materials flat and lights off; two buildings differ in outline, not only color.

## Visible construction

- Show how it stands: beams, courses, seams, a visible base course, overhangs with shadow under them. A wall is more than one slab.
- Parts overlap by a small amount where they join so no light leaks through a gap.

## Story detail

One detail per building, placed where the camera looks: a lit window, a stacked cargo pile, a patched roof, a flag. It uses the accent color or a tint of it.

## Grounding and clearance

- Footing sits slightly below the ground plane; add the contact shade band `ART.md` asks for.
- Doors and gates keep the swing volume empty; stairs reach the ground.
- Check with `Box3.setFromObject` per part: no accidental intersections between sibling parts, group base at ground height, group clear of its neighbours by the gap the scene needs.
