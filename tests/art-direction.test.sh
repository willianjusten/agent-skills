#!/bin/bash
# The art-direction skill writes a one-page ART.md with a criteria list the reviewer judges one by one;
# the loop runs it before the brief and the builder and reviewer read ART.md.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

PAGE_CAP_LINES=90
skill_dir="$REPO_ROOT/skills/product/art-direction"
skill="$skill_dir/SKILL.md"
template="$skill_dir/references/art-template.md"
loop="$REPO_ROOT/skills/orchestration/creative-loop/SKILL.md"

[ -f "$skill" ] && [ -f "$skill_dir/README.md" ] && pass "art-direction has SKILL.md and README.md" || fail "art-direction has SKILL.md and README.md"
[ -f "$template" ] || { fail "art template exists"; exit 1; }

lines=$(wc -l <"$template" | tr -d ' ')
[ "$lines" -le "$PAGE_CAP_LINES" ] && pass "ART.md template is $lines lines, at most $PAGE_CAP_LINES" || fail "ART.md template exceeds $PAGE_CAP_LINES lines" "$lines"

for section in "## Palette" "## Light and dark" "## Contact shade" "## Silhouette" "## Camera" "## Avoid" "## Criteria"; do
  grep -qxF "$section" "$template" && pass "template has $section" || fail "template has $section"
done

grep -q 'C1 |' "$template" && pass "criteria use an id the reviewer can echo" || fail "criteria use an id the reviewer can echo"
grep -qi 'tan' "$template" && grep -qi 'share of the frame' "$template" && pass "camera solves the distance for a stated share of the frame" || fail "camera solves the distance for a stated share of the frame"

grep -qi 'bold' "$skill_dir/references/standing-looks.md" && pass "standing looks default to a bold, colourful palette" || fail "standing looks default to a bold, colourful palette"
grep -q 'Nothing outside this palette' "$template" && fail "template no longer forbids colours outside the palette" || pass "template no longer forbids colours outside the palette"
grep -qi 'clips' "$template" && pass "template criteria include no clipping" || fail "template criteria include no clipping"
grep -qi 'life' "$template" && pass "template criteria include life and story detail" || fail "template criteria include life and story detail"
grep -qi 'no taste file' "$skill" && pass "skill states it reads no taste file" || fail "skill states it reads no taste file"
grep -q 'taste\.md' "$skill" "$template" && fail "skill and template do not name taste.md"

grep -q 'art-direction' "$loop" && pass "loop runs art-direction" || fail "loop runs art-direction"
awk '/art-direction/ { a = NR } /`brief`/ && !b { b = NR } END { exit !(a && a <= b) }' "$loop" && pass "loop names art-direction before brief" || fail "loop names art-direction before brief"

for agent in builder reviewer; do
  grep -q 'ART.md' "$REPO_ROOT/agents/orchestration/$agent.md" && pass "$agent reads ART.md" || fail "$agent reads ART.md"
done
grep -q 'ART.md' "$REPO_ROOT/README.md" && pass "README flow names ART.md" || fail "README flow names ART.md"
grep -q 'art-direction' "$REPO_ROOT/docs/images/creative-loop.svg" && pass "creative-loop.svg shows art-direction" || fail "creative-loop.svg shows art-direction"

# ADR 0009: life on the whole subject, and clean joins checked on close poses
grep -q 'not only the side the camera favours' "$REPO_ROOT/skills/product/art-direction/references/art-template.md" && pass "the life criterion covers the whole subject" || fail "the life criterion covers the whole subject"
grep -q 'join poses' "$REPO_ROOT/skills/product/art-direction/references/art-template.md" && pass "the template has a clean-joins criterion" || fail "the template has a clean-joins criterion"
grep -q 'seam, gap or hard edge where parts meet' "$REPO_ROOT/agents/orchestration/reviewer.md" && pass "the reviewer scores a seam at a join 0" || fail "the reviewer scores a seam at a join 0"

[ "$failures" -eq 0 ] || exit 1
