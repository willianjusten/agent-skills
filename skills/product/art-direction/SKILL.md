---
name: art-direction
description: Writes a one-page ART.md for a game, animated experiment or site piece after the pitch and before the brief, with palette, light and dark separation, contact shade, silhouette rule, camera rules including the solved distance for how much of the frame the subject fills, looks to avoid, and a numbered criteria list a reviewer judges one by one. Use when a piece needs a look defined before building, when agents keep drifting to default looks, when a reviewer needs criteria written up front, or when asked for an art direction, art bible or look rules.
metadata:
  scope: personal
---

# Art direction

One page that fixes the look, so every builder follows it and a blind reviewer can check it. It reads the pitch or idea and the user's answers only: there is no taste file, so preferences that hold across pieces live in the standing looks, not here.

## Steps

1. **Read the input.** Take an approved `PITCH.md` or the idea as given; read an existing `ART.md` and extend it. Note the subject, the mood in words, the viewer's device and whether the piece is 3D, 2D or DOM. Done when you can name the hero subject and the mood.
2. **Propose, then ask once.** Draft every section from the pitch with a recommended answer, and ask the user only for what the pitch cannot settle: the mood reference, a color they insist on, the share of the frame the hero fills. Start from [references/standing-looks.md](references/standing-looks.md), the looks the user holds across pieces. Unattended, take every recommended answer and say so in the hand-over. Done when each section has an answer.
3. **Write `ART.md`.** Use [references/art-template.md](references/art-template.md); save it next to `BRIEF.md` (or where the brief will go). Done when no placeholder text remains and it fits one page (at most 90 lines).
4. **Solve the camera.** Take the subject's real height in scene units, the field of view and the share of the frame it should fill, and compute the distance with the template's formula. Write the number, not "close enough". Done when the Camera section holds a solved distance or view height.
5. **Write the criteria.** Each criterion is `C<n> | <view> | <rule>`, at most 12, each tied to one section and checkable in a single render with no taste verdict. Light and dark separation, contact shade, no clipping, clean joins (a close pose on each place where parts meet, such as a limb into a body, a wall into a floor or water into a shore) and life (moving or story details beyond the required items, spread over the whole subject as the camera sees it, its sides, edges and surroundings) each get a criterion in every piece with a visible subject. Done when every section above has at least one criterion and none says "looks good".
6. **Hand over.** Show the palette, the camera line and the criteria and ask for approval or changes; then rewrite what they touch. Do not start building.

## Rules

- The criteria are the reviewer's only rubric: its findings reuse the ids (`<id> | <0, 1 or 2> | <view> | <region> | <sentence>`). Do not change an id after approval; add a new one.
- State rules as what a frame shows, in numbers where a number exists (hex, share, width), never as adjectives alone.
- ART.md says nothing about features, scope or code: that is the brief. The brief's look direction points here instead of repeating it.
- Names no engine, package or machine path.
