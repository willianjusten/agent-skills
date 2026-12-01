---
name: kitbash
description: Composes pack models and code-made parts into buildings, props and characters, restyles them to the ART.md palette so a scene reads as one world, and checks silhouette, visible construction and clearance. Use when a three.js piece needs a building, set piece, prop cluster or character built from fetched models, when pack models look mismatched next to each other, or when a scene reads as stock assets on a plane.
metadata:
  scope: personal
  uses: asset-pipeline art-direction piece-build three-tsl
---

# Kitbash

Models come from packs; the look comes from one palette. Compose parts into one object, then restyle every part to `ART.md` so nothing looks like it arrived from another pack. Optional for a piece that is pure shader work, with no models or composed objects: skip it and say so.

## Steps

1. **Read the look.** Open `ART.md` (palette, light, silhouette, contact shade, criteria); with none, use the brief's look direction and say so. Done when you can name the palette hexes and the subject's silhouette word.
2. **Name the object.** One line: what it is, its role in the frame, and its one story detail (a patch of moss, a lit window, a chipped step; something that says who made or used it). Done when the line exists.
3. **Pick parts.** Fetch models with `asset-pipeline` (contact sheet first, choose by sight); make the rest in code (boxes, cylinders, extrusions, lathes). A part is chosen for its shape, never to reach a count: no part count is required, and a simple object stays simple. Done when each part names its source.
4. **Compose.** Open the reference for the object: [buildings](references/buildings.md), [characters](references/characters.md). Build one `Group` per object, parts parented in a fixed order, scaled to one unit system, origin at the base. Done when the group renders unstyled.
5. **Restyle.** Clone every material, drop pack textures, map each part to a palette role (ground, subject, accent, light, shadow tint), keep tints and shades only. Shader-level restyle is `three-tsl`'s job. Done when no color outside `ART.md` is left.
6. **Meet the detail bar.** Check at the hero pose: the silhouette reads with effects off, construction is visible (seams, beams, joints, layered parts, not one smooth blob), and the one story detail is in frame. Done when you can point to each in the shot.
7. **Check clearance.** Bounding-box passes: parts do not intersect unless joined on purpose, nothing floats off its base, doors and limbs have room to move through their range, the camera never enters the group. Details in the references. Done when every check passes or the exception is written down.
8. **Animate the build when the brief asks.** [references/construction-animation.md](references/construction-animation.md): pieces assemble in order, driven by demo-mode time. Done when `?demo=1&t=` shows the same frame each run.
9. **Look and record.** Take a `shot` (`piece-build`), read it against the `ART.md` criteria, and confirm every model is in the manifest. Done when the shot matches the palette and neighbours.

## Resources

- [references/buildings.md](references/buildings.md) - modular walls, roofs, repeats that do not look repeated, grounding. Open in step 4 for buildings and set pieces.
- [references/characters.md](references/characters.md) - rigged pack models, code-made figures, scale, clips, silhouette against the ground. Open in step 4 for characters and creatures.
- [references/construction-animation.md](references/construction-animation.md) - assemble-on-time animation. Open in step 8.
