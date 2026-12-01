# Asset script

One script, `scripts/assets.mjs` in this skill's folder, run with `node` from the repo root. It needs Node and no packages; `sheet` needs ffmpeg. With no arguments it lists its commands. Paths come from the adapter; `--repo`, `--assets`, `--manifest` and `--credits` override them.

| Command | Does |
| ------- | ---- |
| `search <pack> [words] [--kit k] [--animated] [--max-triangles n]` | Lists models of a pack (`kenney`, `quaternius` or `owner/dataset`) with triangles, license and clips |
| `sheet <pack> [words] --out <png>` | Contact sheet of up to 24 thumbnails and a legend in reading order. Read the PNG to pick |
| `fetch <pack>:<model id> --id <asset id> --role <role> [--replace]` | Copies the model into `<assets>/models/<id>.glb` and records it with the row's own license. Refuses an id already in the manifest without `--replace` |
| `polyfork search [words] [--kit k] [--max-triangles n]` | Searches the polyfork catalog |
| `polyfork fetch <asset id> --id <asset id> --role <role>` | One GLB from polyfork, recorded with its license and credit line |
| `polyfork key` | Says whether `POLYFORK_API_KEY` came from the environment or the home file, or is missing, and warns when the file is readable by other users. Never prints the value |
| `import <file> --id <id> --license <text> --origin <url> [--author a] [--title t] [--role r]` | Manual import for sources that forbid scripts; refuses an import without license and origin |
| `credits` | Regenerates the credits file from the manifest |
| `report` | Lists assets that are neither CC0 nor CC BY |

## Cache

`~/.cache/creative-assets/` (override with `CREATIVE_ASSET_CACHE`), shared by every repo:

- `packs/<owner>__<dataset>/<revision>/` holds a pack's `metadata.jsonl`, thumbnails and the GLB files fetched so far, pinned to the dataset revision.
- `polyfork/<id>.glb` and `imports/<id>.<ext>` hold polyfork downloads and manual imports.

A fetch copies from the cache into the repo, so a second repo or a second run downloads nothing.

## Manifest

The adapter's `assetManifest`, plain JSON `{ "assets": [ ... ] }`. One entry per asset:

`id`, `path` (repo-relative), `kind` (model or image), `role`, `source` (kenney, quaternius, polyfork, manual), `sourceId`, `title`, `author`, `origin` (page URL), `license`, `commercialUse` (yes, attribution-required, no, check-terms), `credit`, `pack` (dataset at revision, packs only), `cachedFrom` (cache file), `fetchedAt`.

Credits are generated from it: one line per asset with title, author, origin and license.

## The key

`POLYFORK_API_KEY` is read from the environment, then from `~/.config/creative/env` (one `NAME=value` per line, mode 600, outside every repo). With no key the script says so and continues anonymously: search and GLB download need none; the `.mjs` format and kit zips do.
