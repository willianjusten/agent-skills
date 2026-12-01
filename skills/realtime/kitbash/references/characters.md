# Characters and creatures

## Pack models

- Prefer a rigged model whose clips fit the states you need; play them (`asset-pipeline` step 6). A model that moves without its clips is a defect.
- Unify scale: height in world units from the unit the scene uses, measured with `Box3`, origin at the feet.
- Mix parts across models only when they share a skeleton or attach rigidly (hat, tool, backpack on a named bone or socket).

## Code-made figures

- Build from simple solids with a clear hierarchy (body, head, limbs) pivoting at joints, not at part centers.
- One exaggerated shape feature (head, tail, tool) carries the silhouette.

## Restyle

- Skin, cloth and metal map to palette roles; the accent goes to the one thing the eye should find first (a scarf, a lantern).
- Keep the character lighter or darker than its ground by the value gap `ART.md` states.

## Detail bar and clearance

- Silhouette reads against the ground with effects off; two characters differ in outline.
- Visible construction: layered clothing or armor pieces, a belt, straps; not one fused shape.
- One story detail (a patch, a scar, a carried object).
- Clearance: feet on the ground without sinking, limbs do not pass through the body over a clip's range (sample the clip at several times and test boxes), held objects stay within reach of the hand.
