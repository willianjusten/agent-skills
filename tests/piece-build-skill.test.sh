#!/bin/bash
# piece-build: the stack-agnostic build skill. It takes its commands from the adapter, keeps stack detail in
# one reference per stack, and ships two self-contained starters a piece is copied from.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

SKILL_DIR="$REPO_ROOT/skills/realtime/piece-build"
SKILL="$SKILL_DIR/SKILL.md"
STACK="$SKILL_DIR/references/three-webgpu.md"
VITE="$SKILL_DIR/starters/vite-piece"
HTML="$SKILL_DIR/starters/single-html"

assert_text() { # <name> <pattern> <file>
  if grep -qiE -- "$2" "$3"; then pass "$1"; else fail "$1" "missing: $2"; fi
}
assert_file() { [ -f "$2" ] && pass "$1" || fail "$1" "missing: $2"; }

[ "$(field "$SKILL" name)" = piece-build ] && pass "name is piece-build" || fail "name is piece-build"
[ ! -e "$REPO_ROOT/skills/realtime/three-build" ] && pass "three-build is gone" || fail "three-build is gone"
assert_file "has a README" "$SKILL_DIR/README.md"
assert_file "three-webgpu reference exists" "$STACK"

uses=" $(meta "$SKILL" uses) "
for sibling in three-tsl game-design; do
  case "$uses" in *" $sibling "*) pass "uses lists $sibling" ;; *) fail "uses lists $sibling" "$uses" ;; esac
done
assert_text "three-webgpu reference names three-tsl" 'three-tsl' "$STACK"

# The loop's contract: commands from the adapter, demo mode with a time freeze, the ready signal
assert_text "reads commands from the adapter" 'creative\.json' "$SKILL"
assert_text "names demo mode with a time freeze" 'demo=1.*t=' "$SKILL"
assert_text "names the ready signal" 'data-ready' "$SKILL"
assert_text "picks the stack reference through the adapter stack field" '`stack`' "$SKILL"
assert_text "points to the starters" 'starters/' "$SKILL"

# Starters are self-contained folders
for file in package.json index.html tsconfig.json src/main.ts scripts/shot.mjs; do assert_file "vite-piece has $file" "$VITE/$file"; done
assert_file "single-html has index.html" "$HTML/index.html"
assert_file "single-html has shot.mjs" "$HTML/shot.mjs"
[ ! -e "$HTML/package.json" ] && pass "single-html has no package.json" || fail "single-html has no package.json"
assert_text "single-html shot runs from the shared tool cache" '\.cache' "$HTML/shot.mjs"
assert_text "vite-piece sets the ready signal and demo mode" 'dataset\.ready' "$VITE/src/main.ts"
assert_text "vite-piece has demo mode with a time freeze" 'demo' "$VITE/src/main.ts"
assert_text "single-html sets the ready signal" 'dataset\.ready' "$HTML/index.html"
assert_text "single-html has demo mode with a time freeze" 'demo' "$HTML/index.html"
if grep -rEq '\.\./|/Users/' "$VITE" "$HTML"; then fail "starters reference nothing outside their folder"; else pass "starters reference nothing outside their folder"; fi
for script in "$VITE/scripts/shot.mjs" "$HTML/shot.mjs"; do
  node --check "$script" 2>/dev/null && pass "$script parses" || fail "$script parses"
done

# Each starter stays self-contained, so the two shot scripts are copies; they must not drift.
if cmp -s "$VITE/scripts/shot.mjs" "$HTML/shot.mjs"; then pass "both starters carry the same shot.mjs"; else fail "both starters carry the same shot.mjs" "edit one, copy it over the other"; fi

# A starter copies into an empty folder and is complete there
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cp -R "$VITE/." "$work/" && [ -f "$work/package.json" ] && [ -f "$work/src/main.ts" ] && pass "vite-piece copies into an empty folder" || fail "vite-piece copies into an empty folder"

[ "$failures" -eq 0 ] || exit 1
