# Asset Pipeline

Finds, fetches and records assets in any repo, with their license and origin, and writes the credits.

## What It Does

```mermaid
flowchart LR
  A[List assets and roles] --> B[Contact sheet from a pack]
  B --> C[Fetch or manual import]
  C --> D[Manifest entry]
  D --> E[Play clips, check in scene]
  E --> F[CREDITS.md and license report]
```

## Usage

```text
Get me a crate model that fits the pirate theme
Make a contact sheet of low-poly trees to choose from
Import this poly.pizza model and record its license
Which assets do I need to replace before a release?
```

## Output

- The files in the adapter's `assets` folder, the manifest at `assetManifest`, and the `credits` file (`CREDITS.md`).
- A shared cache at `~/.cache/creative-assets/`.

## Requirements

- Node. ffmpeg for contact sheets. Network for Kenney, Quaternius and polyfork.
- Optional `POLYFORK_API_KEY` in the environment or in `~/.config/creative/env`.

## FAQ

- Can it use paid providers? No.
- Can I drop a file in by hand? Use `import`; without a manifest entry the file has no recorded source.
