#!/bin/bash
# The brief template stays one page and carries the run contract sections; ideation agrees
# them and the loop reads a structured prompt as the contract.  The ART.md page cap is in art-direction.test.sh.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

PAGE_CAP_LINES=90
template="$REPO_ROOT/skills/product/brief/references/brief-template.md"
brief_skill="$REPO_ROOT/skills/product/brief/SKILL.md"

lines=$(wc -l <"$template" | tr -d ' ')
[ "$lines" -le "$PAGE_CAP_LINES" ] && pass "brief template is $lines lines, at most $PAGE_CAP_LINES" || fail "brief template exceeds $PAGE_CAP_LINES lines" "$lines"

for section in "## Run contract" "### Next directions" "### Rules of the piece" "### Priorities" "### Review views" "### Target" "### Run rules"; do
  grep -qxF "$section" "$template" && pass "template has $section" || fail "template has $section"
done

grep -q '\[AFK\]' "$template" && grep -q '\[HITL\]' "$template" && pass "directions are labelled AFK or HITL" || fail "directions are labelled AFK or HITL"
grep -qi 'Stack:.*recommended' "$template" && pass "stack is a decision with a recommended answer" || fail "stack is a decision with a recommended answer"
grep -iq 'nothing defaults to three' "$brief_skill" && pass "brief says nothing defaults to three.js" || fail "brief says nothing defaults to three.js"
for metric in "Frame budget" "Draw calls" "Triangles" "Texture memory"; do
  grep -q "$metric" "$template" && pass "target has $metric" || fail "target has $metric"
done

grep -qi 'AFK' "$REPO_ROOT/skills/game/ideation/references/contract-round.md" && grep -q 'contract-round.md' "$REPO_ROOT/skills/game/ideation/SKILL.md" && pass "ideation has the contract round" || fail "ideation has the contract round"
grep -qi 'structured prompt' "$REPO_ROOT/skills/orchestration/creative-loop/SKILL.md" && [ -f "$REPO_ROOT/skills/orchestration/creative-loop/references/contract.md" ] && pass "loop detects a structured prompt" || fail "loop detects a structured prompt"
[ -f "$REPO_ROOT/docs/research/abyssal-garden-prompt.md" ] && grep -q 'MIT' "$REPO_ROOT/docs/research/abyssal-garden-prompt.md" && pass "abyssal-garden source note exists" || fail "abyssal-garden source note exists"

[ "$failures" -eq 0 ] || exit 1
