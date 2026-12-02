#!/bin/bash
# Lessons from past pieces: each piece has a case note in docs/cases/ that says what was learned and
# which skill took each rule; each promoted rule is present in the skill that owns it; no skill text
# names a past piece or the lab's taste file.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

cases="$REPO_ROOT/docs/cases"

# Case notes: the four pieces, each with what was learned and where it went
for piece in site-world doomsday-ink orbit-arena overcharge; do
  note="$cases/$piece.md"
  if [ ! -f "$note" ]; then fail "case note exists: $piece"; continue; fi
  pass "case note exists: $piece"
  for heading in "## What was learned" "## Where it went"; do
    grep -qxF "$heading" "$note" && pass "$piece has $heading" || fail "$piece has $heading"
  done
  where=$(awk '/^## Where it went/ { on = 1; next } /^## / { on = 0 } on' "$note")
  echo "$where" | grep -qE '^- `[a-z-]+`' && pass "$piece names the skill for each rule" || fail "$piece names the skill for each rule"
  bad=""
  for skill in $(echo "$where" | grep -oE '^- `[a-z-]+`' | sed 's/^- `//; s/`$//' | sort -u); do
    find "$REPO_ROOT/skills" -type d -name "$skill" | grep -q . || bad="$bad $skill"
  done
  [ -z "$bad" ] && pass "$piece names only skills that exist" || fail "$piece names a skill that does not exist" "$bad"
done

index="$cases/README.md"
[ -f "$index" ] && pass "cases index exists" || fail "cases index exists"
for skipped in leapfrog-halos ripple-fog; do
  grep -qiE "$skipped.*skipped|skipped.*$skipped" "$index" 2>/dev/null && pass "index names $skipped as skipped" || fail "index names $skipped as skipped"
done

# Promoted rules live in the skill that owns them
has() { grep -qiE -- "$2" "$REPO_ROOT/$1" 2>/dev/null && pass "$3" || fail "$3" "$1: $2"; }
has skills/product/art-direction/references/standing-looks.md 'no defined line|no outline' "art-direction: reference with no lines gets grain and washes only"
has skills/product/art-direction/references/standing-looks.md 'foreign' "art-direction: marks added round a reference read as foreign"
has skills/product/art-direction/references/standing-looks.md 'phone' "art-direction: subject contrast is checked on a phone shot"
has skills/product/art-direction/references/standing-looks.md 'placeholder' "art-direction: no placeholder shapes in a first build"
has skills/product/art-direction/references/standing-looks.md 'pure black|pure primary' "art-direction: no pure black, no pure primary"
has skills/product/art-direction/SKILL.md 'standing-looks\.md' "art-direction step 2 reads the standing looks"
has skills/product/art-direction/SKILL.md 'light and dark.*contact shade|contact shade.*light and dark' "art-direction: criteria must cover light and dark separation and contact shade"
has skills/orchestration/creative-loop/references/profile-experiment.md 'never freeze|nothing freezes' "experiment profile: the frame never freezes"
has skills/orchestration/creative-loop/references/profile-experiment.md '20 s' "experiment profile: something new in every 20 s window"
has skills/orchestration/creative-loop/references/profile-experiment.md 'zone' "experiment profile: likeness measured by zone against the reference"
has skills/orchestration/creative-loop/references/ui-pass.md 'play size|1080' "ui pass: screens seen at the size players use"
has skills/realtime/kitbash/references/characters.md 'contact sheet' "kitbash: a pack model is held against the brief's references first"
has skills/realtime/kitbash/references/characters.md 'theme' "kitbash: assets match the theme before palette"
has skills/realtime/piece-build/references/three-webgpu.md 'capable machine' "piece-build: a capable machine never gets worse"
has skills/realtime/piece-build/references/three-webgpu.md 'steady' "piece-build: steady before rich"
has skills/realtime/piece-build/SKILL.md 'loading screen in the piece.s own identity' "piece-build: a visible wait shows a loading state in the piece's identity"
has skills/game/game-design/SKILL.md 'own icon' "game-design: each owned item has its own icon"
has skills/game/game-design/SKILL.md 'earned' "game-design: power is earned"

# The template's own criteria cover both
has skills/product/art-direction/references/art-template.md 'C3 \|.*separates' "template criterion for value separation"
has skills/product/art-direction/references/art-template.md 'C4 \|.*contact shade' "template criterion for contact shade"

# No skill text names a past piece or the taste file
hits=$(grep -rniE 'doomsday|orbit-arena|orbit arena|overcharge|ripple-(toy|fog)|leapfrog|willianjusten|taste\.md' "$REPO_ROOT/skills" --exclude-dir=audio 2>/dev/null)
[ -z "$hits" ] && pass "no skill text names a past piece" || fail "skill text names a past piece" "$hits"

[ "$failures" -eq 0 ] || exit 1
