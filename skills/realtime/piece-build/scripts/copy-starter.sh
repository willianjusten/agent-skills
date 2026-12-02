#!/bin/bash
# Copies a piece-build starter into <dest> and resolves versions to the latest stable release, so a new piece
# starts current and is pinned exactly from that day. Starters carry no version numbers.
#   vite-piece:  npm install --save-exact <deps>@latest (npm's `latest` dist-tag is the stable release)
#   single-html: fills __THREE_VERSION__ in the import map from `npm view three version`
#
# Usage: copy-starter.sh <vite-piece|single-html> <dest> [--starters <dir>]
# Exits 1 on an unknown starter, a missing destination argument, or an unreachable npm registry.
set -euo pipefail

script_dir=$(cd "$(dirname "$0")" && pwd -P)
starters_dir="$script_dir/../starters"
positional=()
while [ $# -gt 0 ]; do
  case "$1" in
    --starters) starters_dir="$2"; shift 2 ;;
    *) positional+=("$1"); shift ;;
  esac
done
[ "${#positional[@]}" -eq 2 ] || { echo "usage: copy-starter.sh <starter> <dest> [--starters <dir>]" >&2; exit 1; }
starter="${positional[0]}" dest="${positional[1]}"
[ -d "$starters_dir/$starter" ] || { echo "unknown starter '$starter' (looked in $starters_dir)" >&2; exit 1; }

# Resolve before copying so a dead registry leaves no half-made piece behind.
three_version=$(npm view three version 2>/dev/null) || {
  echo "cannot reach the npm registry (npm view three version failed). Check the network and retry; versions are never guessed." >&2
  exit 1
}
[ -n "$three_version" ] || { echo "the npm registry returned no version for three" >&2; exit 1; }

mkdir -p "$dest"
cp -R "$starters_dir/$starter/." "$dest/"

case "$starter" in
  single-html)
    sed "s/__THREE_VERSION__/$three_version/g" "$dest/index.html" > "$dest/index.html.tmp"
    mv "$dest/index.html.tmp" "$dest/index.html"
    echo "single-html: three@$three_version" ;;
  vite-piece)
    (cd "$dest" \
      && npm install --save-exact --no-audit --no-fund three@latest \
      && npm install --save-exact --save-dev --no-audit --no-fund @types/three@latest typescript@latest vite@latest) || {
      echo "npm install failed (registry unreachable or a package missing); the copy in $dest is incomplete" >&2
      exit 1
    }
    echo "vite-piece: dependencies installed at latest, saved exact" ;;
esac
