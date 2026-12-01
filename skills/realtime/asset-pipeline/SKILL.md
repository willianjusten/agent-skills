---
name: asset-pipeline
description: Finds, fetches and records game and experiment assets (models, textures, clips) from Kenney, Quaternius, polyfork and manual imports into any repo, with a shared cache, a contact sheet, a manifest of license and origin, and a generated CREDITS.md. Use when a piece needs models, textures or animation clips, when a license or credits question comes up, or when the asset manifest is missing or out of date.
metadata:
  scope: personal
---

# Asset Pipeline

Every asset enters a repo through the bundled script, which writes its manifest entry. A file dropped in by hand has no recorded source and is not used.

## Steps

1. **Read the paths.** They come from the repo's adapter (`.claude/creative.json`: `assets`, `assetManifest`, `credits`; defaults `public/assets`, `<assets>/manifest.json`, `CREDITS.md`). If there is no adapter, use the defaults and say so. Done when you know the three paths.
2. **List what is needed.** Name each asset and its role (character, enemy, weapon, prop, tile, environment, texture). If the brief says code-only, run no script. Done when every asset has a role.
3. **Choose the source: pack, then library, then code-made.** Rules and the source table are in [references/sources.md](references/sources.md). Done when each asset names its source.
4. **Look before you fetch.** `node scripts/assets.mjs sheet <pack> <theme words> --out <png>` makes a contact sheet; read the PNG and choose from the thumbnails, not the names. Commands and flags: [references/scripts.md](references/scripts.md). Done when you have picked by sight.
5. **Fetch or import.** `fetch` and `polyfork fetch` copy from the shared cache (downloaded once, never twice) into the assets folder and record the entry. A source that forbids scripts is a manual `import`, which needs `--license` and `--origin`. Done when the script exits 0 and the entry exists.
6. **Play the clips.** `fetch` prints a model's clips. Write each clip that fits a state (idle, walk, attack, hit) into the animation code, or note why it is unused. A model that moves without its clips is a defect.
7. **Look at it in the piece.** Take a shot and read it: scale, style and lighting match the neighbours. Done when you have seen it in the scene.
8. **Close the record.** `node scripts/assets.mjs credits` rewrites the credits file; `report` lists every asset that is not CC0 or CC BY. Put that list in the hand-off as "replace or confirm before a release". Done when both ran.

## Rules

- Output stays engine-neutral: glTF, PNG and OGG, with the manifest as plain JSON. The scripts write it; do not hand-edit it.
- Any free source may be used, whatever its license; record it, never pick a worse asset for license reasons. Nothing paid.
- No scripted download from a source whose terms forbid it; unchecked sources are manual import. Never mirror a catalog: one asset per call.
- The polyfork key is `POLYFORK_API_KEY` from the environment, else one line in `~/.config/creative/env`. Never read a repo's `.env`, never print or write the key. `polyfork key` reports where it was found.
- Tell the user plainly which tool ran. A missing tool (ffmpeg for `sheet`) is reported, not replaced by a different source.
- A request to generate an image or model from a prompt is declined: offer a pack, a library or a code-made asset.
- Keep assets small: the lowest texture resolution that looks right.
