# The site's 3D world

A faceted low-poly city block made in code, shown as a personal site. Sources: its art, performance and refactor notes.

## What was learned

- The look was set by numbers (a scale table with pixels per metre, smallest feature per view, triangle budgets per object class), and a reviewer could score a build against a rubric of eight lines. Numbers made review possible; adjectives did not.
- "Nothing larger than a door is empty" and "wear goes where water and feet go" made density a rule a shot can show, not a count to chase. Even noise for wear was the tell of a generated look.
- Shade that keeps its colour and no surface darker than a set value kept the miniature readable by day and at night.
- Performance rules were written as laws with a reason: steady beats rich, a capable machine never gets worse, a quality rule driven by measured frame time was tried, reverted, and banned because a false trigger steps a fast machine down.
- A long "tried and rejected" table, each row with its measurement, saved later runs from repeating costly ideas.
- The refactor findings were mostly copy-pasted helpers and unclear layout; repeated geometry kits are an early sign to extract, not a place for new features.
- Stock models and photo textures were out: a made-by-us look beat pack assets for one-world coherence.

## Where it went

- `art-direction` standing looks: shade keeps its colour, no pure black or primary, wear where water and feet go, surfaces over a hand's width carry pattern or wear, no clones in one shot. The criteria list carries light and dark separation and contact shade.
- `piece-build` three.js reference: steady before rich, a capable machine never gets worse, spend geometry not shaders, count pipelines before and after, keep a tried-and-rejected list.
- `kitbash`: a pack model with its own colours or scale is restyled to the palette or not used (already its step 5); the one-world rule stays there.

Not promoted: the scale table and budgets (they depend on the piece), the site's own forbidden brand and copy rules.
