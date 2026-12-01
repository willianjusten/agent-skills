# ART: <piece title>

One page. Every line is a rule a builder follows and a reviewer can check by looking at a frame.

## Palette
<three to six colors, each `#hex role`; roles such as ground, subject, accent, light, shadow tint>
- `#______` ground: <where it is used, at most what share of the frame>
- `#______` subject: <...>
- `#______` accent: <the one thing allowed to be brightest or most saturated>
Nothing outside this palette except tints and shades of it.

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
- Pose list: <hero pose, one or two others, each with direction and height above the ground>.
- Motion: <what the camera does, or `still`>; it never clips through the subject or the ground.

## Avoid
- <five looks or defaults to keep out, each visible in one frame: flat unlit gray, pure black shadows, one repeated copy of a prop, centered subject on empty ground, stock bloom over everything>

## Criteria
One per line, `<id> | <view> | <rule a reviewer sees or does not see>`. Ids run C1, C2, in order; the reviewer answers with the same id. At most 12, each tied to a section above, none about taste.
- C1 | hero pose | the subject fills about <share> of the frame height
- C2 | every pose | no color outside the palette except tints and shades
- C3 | hero pose | the subject separates from the ground in value without relying on color
- C4 | every pose | each object has contact shade where it meets the ground
- C5 | hero pose | the subject silhouette reads as <shape> with effects off
- C6 | every pose | none of the Avoid looks is present
