#!/bin/bash
# Tests for the asset-pipeline skill: shape, the private-file key lookup, and the manifest and
# CREDITS.md built from a fixture pack with no network.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
SKILL_DIR="$REPO_ROOT/skills/realtime/asset-pipeline"
SKILL="$SKILL_DIR/SKILL.md"
SCRIPT="$SKILL_DIR/scripts/assets.mjs"
. "$(dirname "$0")/lib.sh"

NODE=$(node -p process.execPath)
WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT

[ "$(field "$SKILL" name)" = asset-pipeline ] && pass "name is asset-pipeline" || fail "name is asset-pipeline"
for script in assets lib; do
  "$NODE" --check "$SKILL_DIR/scripts/$script.mjs" 2>/dev/null && pass "$script.mjs parses" || fail "$script.mjs parses"
done

# Fixture pack: two models, one CC0 and one CC BY-NC, plus a third with a thumbnail-less row
PACK="$WORK/pack"
mkdir -p "$PACK/models"
printf 'glb-a' >"$PACK/models/crate.glb"
printf 'glb-b' >"$PACK/models/ship.glb"
cat >"$PACK/metadata.jsonl" <<'EOF'
{"kind":"model","id":"kit/crate","title":"Crate","kit":"Kit","license":"CC0-1.0","authors":"Kenney","triangles":120,"animated":false,"clips":[],"source_url":"https://example.test/crate","thumbnail":"models/crate.png","files":{"web":"models/crate.glb"}}
{"kind":"model","id":"kit/ship","title":"Ship","kit":"Kit","license":"CC-BY-NC-4.0","authors":"Someone","triangles":900,"animated":true,"clips":["sail"],"source_url":"https://example.test/ship","thumbnail":"models/ship.png","files":{"web":"models/ship.glb"}}
EOF

REPO="$WORK/repo"
mkdir -p "$REPO/.claude"
cat >"$REPO/.claude/creative.json" <<'EOF'
{ "assets": "static/a", "assetManifest": "static/a/manifest.json", "credits": "docs/CREDITS.md" }
EOF
export HOME="$WORK/home" CREATIVE_ASSET_CACHE="$WORK/cache"
mkdir -p "$HOME"
run() { (cd "$WORK" && "$NODE" "$SCRIPT" --repo "$REPO" --pack-dir "$PACK" "$@" 2>&1); }

out=$(run search fixture crate)
echo "$out" | grep -q 'fixture:kit/crate' && pass "search finds a pack model" || fail "search finds a pack model" "$out"

out=$(run fetch fixture:kit/crate --id crate --role prop)
[ -f "$REPO/static/a/models/crate.glb" ] && pass "fetch copies the model to the adapter's assets folder" || fail "fetch copies the model" "$out"
run fetch fixture:kit/ship --id ship --role prop >/dev/null
manifest="$REPO/static/a/manifest.json"
"$NODE" -e '
  const m = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
  const crate = m.assets.find((a) => a.id === "crate");
  const ok = m.assets.length === 2 && crate.license === "CC0-1.0" && crate.origin === "https://example.test/crate" && crate.author === "Kenney" && crate.path === "static/a/models/crate.glb";
  process.exit(ok ? 0 : 1);
' "$manifest" && pass "manifest records license, origin, author and path" || fail "manifest records license, origin, author and path" "$(cat "$manifest")"

out=$(run fetch fixture:kit/crate --id crate --role prop)
echo "$out" | grep -q 'already in the manifest' && pass "an id already recorded is refused" || fail "an id already recorded is refused" "$out"

run credits >/dev/null
credits="$REPO/docs/CREDITS.md"
grep -q 'Crate by Kenney.*CC0-1.0' "$credits" && grep -q 'Ship by Someone.*CC-BY-NC-4.0' "$credits" && pass "CREDITS.md lists every asset with license and origin" || fail "CREDITS.md lists every asset" "$(cat "$credits" 2>&1)"

out=$(run report)
echo "$out" | grep -q '^ship:' && ! echo "$out" | grep -q '^crate:' && pass "report lists only assets that are not CC0 or CC BY" || fail "report lists only non-CC0, non-CC-BY assets" "$out"

printf 'x' >"$WORK/rock.glb"
run import "$WORK/rock.glb" --id rock --role prop >/dev/null
out=$(run import "$WORK/rock.glb" --id rock --role prop --license "Free to use" --origin https://example.test/rock --author Pat)
grep -q '"source": "manual"' "$manifest" && pass "manual import records its origin" || fail "manual import records its origin" "$out"
out=$(run import "$WORK/rock.glb" --id rock2 --role prop)
echo "$out" | grep -q -- '--license' && pass "an import without license and origin is refused" || fail "an import without license and origin is refused" "$out"

# The key: environment first, then the private home file; never a repo .env; never printed
FAKE_KEY="pf_fakekey0123456789abcdef"
out=$(env -u POLYFORK_API_KEY "$NODE" "$SCRIPT" polyfork key 2>&1)
echo "$out" | grep -q 'POLYFORK_API_KEY is missing' && echo "$out" | grep -q '\.config/creative/env' && pass "a missing key is said clearly, with where to put it" || fail "a missing key is said clearly" "$out"

printf '# note\nOTHER=1\nPOLYFORK_API_KEY=%s\n' "$FAKE_KEY" >"$REPO/.env"
out=$(env -u POLYFORK_API_KEY "$NODE" "$SCRIPT" polyfork key 2>&1)
echo "$out" | grep -q 'missing' && pass "a repo .env is never read" || fail "a repo .env is never read" "$out"

mkdir -p "$HOME/.config/creative"
printf 'OTHER=1\nPOLYFORK_API_KEY=%s\n' "$FAKE_KEY" >"$HOME/.config/creative/env"
chmod 600 "$HOME/.config/creative/env"
out=$(env -u POLYFORK_API_KEY "$NODE" "$SCRIPT" polyfork key 2>&1)
echo "$out" | grep -q 'found in the file' && ! echo "$out" | grep -q warning && pass "the private home file supplies the key" || fail "the private home file supplies the key" "$out"
echo "$out" | grep -q "$FAKE_KEY" && fail "the key value is never printed" "$out" || pass "the key value is never printed"

chmod 644 "$HOME/.config/creative/env"
out=$(env -u POLYFORK_API_KEY "$NODE" "$SCRIPT" polyfork key 2>&1)
echo "$out" | grep -q 'warning:.*readable by other users' && pass "a file readable by others draws a warning" || fail "a file readable by others draws a warning" "$out"

out=$(POLYFORK_API_KEY=pf_fromenv_999 "$NODE" "$SCRIPT" polyfork key 2>&1)
echo "$out" | grep -q 'found in the environment' && ! echo "$out" | grep -q pf_fromenv_999 && pass "the environment wins over the file" || fail "the environment wins over the file" "$out"

[ "$failures" -eq 0 ] || exit 1
