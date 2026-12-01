#!/bin/bash
# Tests for the kitbash skill: shape, the three references loaded on demand, the detail bar,
# clearance checks, no part quota, and the optional pure-shader case.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
SKILL_DIR="$REPO_ROOT/skills/realtime/kitbash"
SKILL="$SKILL_DIR/SKILL.md"
. "$(dirname "$0")/lib.sh"

[ "$(field "$SKILL" name)" = kitbash ] && pass "name is kitbash" || fail "name is kitbash"
[ "$(scope_of "$SKILL")" = personal ] && pass "scoped personal" || fail "scoped personal" "$(scope_of "$SKILL")"
[ -f "$SKILL_DIR/README.md" ] && pass "has a README" || fail "has a README"
[ "$(meta "$SKILL" uses)" = "asset-pipeline art-direction piece-build three-tsl" ] && pass "uses its siblings" || fail "uses its siblings" "$(meta "$SKILL" uses)"

for ref in buildings characters construction-animation; do
  [ -f "$SKILL_DIR/references/$ref.md" ] && grep -q "references/$ref.md" "$SKILL" && pass "$ref reference exists and SKILL.md links it" || fail "$ref reference exists and SKILL.md links it"
done

grep -qi 'silhouette' "$SKILL" && grep -qi 'visible construction' "$SKILL" && grep -qi 'one story detail' "$SKILL" && pass "detail bar named" || fail "detail bar named"
grep -qi 'clearance' "$SKILL" && pass "clearance checks named" || fail "clearance checks named"
grep -q 'ART.md' "$SKILL" && pass "restyles to ART.md" || fail "restyles to ART.md"
grep -qi 'pure shader' "$SKILL" && pass "optional for pure shader work" || fail "optional for pure shader work"
grep -qi 'no part count\|no part-count\|never a part count' "$SKILL" && pass "no part-count quota stated" || fail "no part-count quota stated"
grep -Eqi 'at least [0-9]+ parts|minimum of [0-9]+ parts' "$SKILL" "$SKILL_DIR"/references/*.md && fail "no quota phrasing" || pass "no quota phrasing"
grep -rEn '/Users/[a-z]|/home/[a-z]' "$SKILL_DIR" && fail "no machine paths" || pass "no machine paths"

[ "$failures" -eq 0 ] || exit 1
