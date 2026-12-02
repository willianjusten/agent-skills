# ART: <piece title>

One page. Every line is a rule a builder follows and a reviewer can check by looking at a frame.

## Palette
<five to eight colors, each `#hex role`; roles such as ground, subject, accents (warm and cool), light, shadow tint>
- `#______` ground: <where it is used, at most what share of the frame>
- `#______` subject: <...>
- `#______` accent: <the one thing allowed to be brightest or most saturated>
The palette sets the mood, not a whitelist: varied hues around it are welcome, and a colour outside it is never a finding on its own.

## Light and dark
- Key light: <direction and warmth>; fill and rim: <one line each or `none`>.
- Value separation: the subject is <lighter|darker> than its ground by at least <n> steps of 10 on a 0-100 lightness scale; the darkest and the lightest area of a frame are named here: <...>.
- Dark is a color, not black: shadows lean toward `#______`.

## Contact shade
- Where an object meets another or the ground it gets a darker, softer band of <width> that fades out; no object floats on a flat plane.
- <Any exception, such as a glowing subject that casts light instead of shade>.

## Silhouette
- The subject reads as <one shape word> against the ground with every texture and light effect turned off.
- A second subject differs from the first in outline, not only in color.

## Camera
- Subject height in the frame: <share>, for example 0.45 of the frame height at the hero pose.
- Solve the distance rather than guess it. Perspective: `distance = subject_height / (2 * share * tan(fov_vertical / 2))`, measured to the subject's center. Orthographic: `view_height = subject_height / share`. Write the solved number here: <distance or view height>.
- Pose list: <hero pose, one or two others, each with direction and height above the ground>, and a close pose on each place where parts meet (a limb into a body, a wall into a floor, water into a shore).
- Motion: <what the camera does, or `still`>; it never clips through the subject or the ground.

## Avoid
- <five looks or defaults to keep out, each visible in one frame: flat unlit gray, a muted or desaturated scene, pure black shadows, one repeated copy of a prop, centered subject on empty ground>

## Criteria
One per line, `<id> | <view> | <rule a reviewer sees or does not see>`. Ids run C1, C2, in order; the reviewer answers with the same id. At most 12, each tied to a section above, none about taste.
- C1 | hero pose | the subject fills about <share> of the frame height
- C2 | every pose | the frame holds several saturated hues with warm and cool accents; no large flat gray area
- C3 | hero pose | the subject separates from the ground in value without relying on color
- C4 | every pose | each object has contact shade where it meets the ground
- C5 | hero pose | the subject silhouette reads as <shape> with effects off
- C6 | every pose | none of the Avoid looks is present
- C7 | every pose, strip | nothing clips: no object passes through another, the ground or water, and no geometry is cut or broken
- C8 | close pose, strip | life beyond the required items: at least three moving or story details (creatures, smoke, props, plants), spread over the subject's sides, edges and surroundings, not only the side the camera favours
- C9 | join poses | each place where parts meet continues cleanly, with no seam, gap or hard edge
