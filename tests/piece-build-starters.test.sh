#!/bin/bash
# Tests for piece-build's starters and copy-starter.sh: starters carry no version numbers, and the copy script
# resolves the latest stable versions when it copies. Hermetic: a stub npm answers, no network.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
PIECE_BUILD="$REPO_ROOT/skills/realtime/piece-build"
COPY="$PIECE_BUILD/scripts/copy-starter.sh"
. "$(dirname "$0")/lib.sh"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
export HOME="$WORK/home"
mkdir -p "$HOME" "$WORK/bin"

# Starters name no version: no x.y.z (loopback addresses aside), no ^ or ~ range, no @<digit> pin
version_hits=$(grep -rnE '[0-9]+\.[0-9]+\.[0-9]+|[\^~][0-9]|@[0-9]' "$PIECE_BUILD/starters" | grep -v '127\.0\.0\.1' || true)
[ -z "$version_hits" ] && pass "starters name no version" || fail "starters name no version" "$version_hits"

[ -x "$COPY" ] && pass "copy-starter.sh exists and is executable" || { fail "copy-starter.sh exists and is executable"; exit 1; }

# Stub npm: `view` prints 9.8.7 (or fails when STUB_REGISTRY_DOWN is set), `install` logs its args.
cat > "$WORK/bin/npm" <<'SH'
#!/bin/bash
case "$1" in
  view)
    [ -z "${STUB_REGISTRY_DOWN:-}" ] || { echo "npm error network" >&2; exit 1; }
    echo "9.8.7" ;;
  install)
    [ -z "${STUB_REGISTRY_DOWN:-}" ] || { echo "npm error network" >&2; exit 1; }
    echo "$*" >> "$NPM_LOG"; mkdir -p node_modules ;;
esac
exit 0
SH
chmod +x "$WORK/bin/npm"
export PATH="$WORK/bin:$PATH" NPM_LOG="$WORK/npm.log"

# single-html: placeholder replaced with the registry's version
SINGLE="$WORK/single"
output=$(bash "$COPY" single-html "$SINGLE" 2>&1); status=$?
[ "$status" -eq 0 ] && pass "single-html copy succeeds" || fail "single-html copy succeeds" "$output"
[ -f "$SINGLE/shot.mjs" ] && pass "single-html files copied" || fail "single-html files copied"
grep -q 'three@9.8.7/build/three.webgpu.js' "$SINGLE/index.html" && pass "import map pinned to the registry version" || fail "import map pinned to the registry version"
grep -q '__THREE_VERSION__' "$SINGLE/index.html" && fail "no placeholder left in the copy" || pass "no placeholder left in the copy"
grep -q '__THREE_VERSION__' "$PIECE_BUILD/starters/single-html/index.html" && pass "starter keeps its placeholder" || fail "starter keeps its placeholder"

# vite-piece: dependencies installed at latest with exact saves
VITE="$WORK/vite"
: > "$NPM_LOG"
output=$(bash "$COPY" vite-piece "$VITE" 2>&1); status=$?
[ "$status" -eq 0 ] && pass "vite-piece copy succeeds" || fail "vite-piece copy succeeds" "$output"
[ -f "$VITE/src/main.ts" ] && pass "vite-piece files copied" || fail "vite-piece files copied"
grep -q -- '--save-exact' "$NPM_LOG" && grep -q 'three@latest' "$NPM_LOG" && grep -q 'vite@latest' "$NPM_LOG" && grep -q 'typescript@latest' "$NPM_LOG" \
  && pass "installs three, vite and typescript at latest, exact" || fail "installs three, vite and typescript at latest, exact" "$(cat "$NPM_LOG")"
grep -q -- '--save-dev' "$NPM_LOG" && grep -q '@types/three@latest' "$NPM_LOG" && pass "dev dependencies saved as dev" || fail "dev dependencies saved as dev" "$(cat "$NPM_LOG")"

# Registry unreachable: clear failure naming the registry
for starter in single-html vite-piece; do
  output=$(STUB_REGISTRY_DOWN=1 bash "$COPY" "$starter" "$WORK/down-$starter" 2>&1); status=$?
  [ "$status" -ne 0 ] && pass "$starter fails when the registry is unreachable" || fail "$starter fails when the registry is unreachable"
  echo "$output" | grep -qi 'registry' && pass "$starter failure names the registry" || fail "$starter failure names the registry" "$output"
done

# Bad arguments
bash "$COPY" nope "$WORK/odd" >/dev/null 2>&1; status=$?
[ "$status" -ne 0 ] && pass "refuses an unknown starter" || fail "refuses an unknown starter"
bash "$COPY" single-html >/dev/null 2>&1; status=$?
[ "$status" -ne 0 ] && pass "refuses a missing destination" || fail "refuses a missing destination"

# The skill and the scaffold use the script, not cp
grep -q 'copy-starter.sh' "$PIECE_BUILD/SKILL.md" && pass "piece-build SKILL names copy-starter.sh" || fail "piece-build SKILL names copy-starter.sh"
grep -q 'copy-starter.sh' "$PIECE_BUILD/README.md" && pass "piece-build README names copy-starter.sh" || fail "piece-build README names copy-starter.sh"
grep -q 'copy-starter.sh' "$REPO_ROOT/skills/orchestration/creative-loop/scripts/scaffold-piece.sh" && pass "scaffold-piece.sh calls copy-starter.sh" || fail "scaffold-piece.sh calls copy-starter.sh"
grep -q 'cp -R' "$REPO_ROOT/skills/orchestration/creative-loop/scripts/scaffold-piece.sh" && fail "scaffold-piece.sh no longer copies itself" || pass "scaffold-piece.sh no longer copies itself"

[ "$failures" -eq 0 ] || exit 1
