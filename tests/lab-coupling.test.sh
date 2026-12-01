#!/bin/bash
# Fails when skill text names a lab package, a lab script or a lab path, or holds a
# key-shaped string, outside LAB_COUPLED_ALLOWLIST. Tickets 09, 13 and 15 empty
# the list; once it is empty, any hit fails. Fixture skills prove both checks bite.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

# Allowlist: files that are coupled to the lab today. Paths are relative to the
# repo root. Remove a line when the file is decoupled; never add one.
LAB_COUPLED_ALLOWLIST="
skills/game/game-feel/README.md
skills/game/game-feel/SKILL.md
skills/game/game-feel/references/audio.md
skills/orchestration/creative-loop/SKILL.md
skills/orchestration/creative-loop/references/adapter-lab.json
skills/orchestration/creative-loop/references/attempts.md
skills/orchestration/creative-loop/references/hand-off.md
skills/orchestration/creative-loop/references/profile-experiment.md
skills/orchestration/creative-loop/references/profile-game.md
skills/orchestration/creative-loop/references/ui-pass.md
skills/product/brief/SKILL.md
skills/product/brief/references/brief-template.md
skills/realtime/asset-pipeline/README.md
skills/realtime/asset-pipeline/SKILL.md
skills/realtime/asset-pipeline/references/scripts.md
skills/realtime/asset-pipeline/references/sources.md
skills/realtime/three-build/README.md
skills/realtime/three-build/SKILL.md
skills/realtime/three-tsl/SKILL.md
"

LAB_PACKAGES='audio|boundaries|debug|deploy|effects|engine|experiment|game|input|look|scaffold|tools|ui|verify'
LAB_SCRIPTS='asset|shot|check|verify|record|og|create-app|build:site'
LAB_PATTERN="@lab/|packages/($LAB_PACKAGES)\\b|pnpm ($LAB_SCRIPTS)\\b|apps/(games|experiments|gallery)\\b|apps/<category|taste\\.md"
KEY_PATTERN="sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|(KEY|TOKEN|SECRET)[A-Za-z0-9_]*[ ]*[=:][ ]*[\"']?[A-Za-z0-9_-]{24,}"
ANY_PATTERN="$LAB_PATTERN|$KEY_PATTERN"

# unlisted_hits <root>: "file:line:text" for each hit under <root>/skills whose file is not allowlisted
unlisted_hits() {
  local root="$1" hit file
  grep -rnE "$ANY_PATTERN" "$root/skills" 2>/dev/null | sed "s|^$root/||" | while IFS= read -r hit; do
    file=${hit%%:*}
    echo "$LAB_COUPLED_ALLOWLIST" | grep -qxF "$file" || echo "$hit"
  done
}

# The repo itself
hits=$(unlisted_hits "$REPO_ROOT")
if [ -z "$hits" ]; then
  pass "no skill text outside the allowlist names the lab or holds a key"
else
  fail "skill text outside the allowlist is lab-coupled (file:line:text)" "$hits"
fi

# The allowlist names only files that are coupled today
for listed in $LAB_COUPLED_ALLOWLIST; do
  if [ ! -f "$REPO_ROOT/$listed" ]; then
    fail "allowlisted file does not exist: $listed"
  elif ! grep -qE "$ANY_PATTERN" "$REPO_ROOT/$listed"; then
    fail "allowlisted file is not coupled any more, remove it from the allowlist: $listed"
  fi
done

# Fixtures: the check must bite
fixture=$(mktemp -d)
trap 'rm -rf "$fixture"' EXIT
for name in clean package script path key; do
  mkdir -p "$fixture/skills/test/$name"
done
echo 'Use the project adapter for every command.' >"$fixture/skills/test/clean/SKILL.md"
echo 'Import the loop from @lab/engine.' >"$fixture/skills/test/package/SKILL.md"
echo 'Run pnpm shot after each change.' >"$fixture/skills/test/script/SKILL.md"
echo 'Write to apps/games/<name>.' >"$fixture/skills/test/path/SKILL.md"
echo 'API_KEY=abcdefghijklmnopqrstuvwxyz0123' >"$fixture/skills/test/key/SKILL.md"

fixture_hits=$(unlisted_hits "$fixture")
for flagged in package script path key; do
  if echo "$fixture_hits" | grep -q "skills/test/$flagged/SKILL.md:1:"; then
    pass "fixture with a $flagged hit is flagged"
  else
    fail "fixture with a $flagged hit was not flagged"
  fi
done
if echo "$fixture_hits" | grep -q "skills/test/clean/"; then
  fail "clean fixture was flagged"
else
  pass "clean fixture passes"
fi

[ "$failures" -eq 0 ] || exit 1
