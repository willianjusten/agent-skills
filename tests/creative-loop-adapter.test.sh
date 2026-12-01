#!/bin/bash
# Tests for the creative-loop adapter: the loop carries no lab adapter, the documented example parses with every required field, and the skill text points at the adapter.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
SKILL_DIR="$REPO_ROOT/skills/orchestration/creative-loop"
SKILL="$SKILL_DIR/SKILL.md"
ADAPTER_DOC="$SKILL_DIR/references/adapter.md"
. "$(dirname "$0")/lib.sh"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

REQUIRED_FIELDS="profile brief directions dev shot check verify record out"

has_required_fields() { # <name> <json file>
  local missing="" field_name
  for field_name in $REQUIRED_FIELDS; do
    jq -e --arg key "$field_name" 'has($key) and .[$key] != null' "$2" >/dev/null || missing="$missing $field_name"
  done
  [ -z "$missing" ] && pass "$1 has every required field" || fail "$1 has every required field" "missing:$missing"
}

# The lab adapter lives in the lab repo; the loop carries none and its text has no lab default
[ ! -e "$SKILL_DIR/references/adapter-lab.json" ] && pass "the loop carries no lab adapter file" || fail "the loop carries no lab adapter file"
if grep -rqE 'adapter-lab|--lab|\(lab:|lab: |built-in lab|`lab` checkout' "$SKILL_DIR/SKILL.md" "$SKILL_DIR/README.md" "$SKILL_DIR"/references/*.md; then
  fail "no lab default in the loop text" "$(grep -rnE 'adapter-lab|--lab|\(lab:|lab: |built-in lab|`lab` checkout' "$SKILL_DIR/SKILL.md" "$SKILL_DIR/README.md" "$SKILL_DIR"/references/*.md | cut -c1-160)"
else
  pass "no lab default in the loop text"
fi

# The documented example is a complete adapter
awk '/^```json$/ { inside = 1; next } /^```$/ { inside = 0 } inside' "$ADAPTER_DOC" >"$work/example.json"
jq -e . "$work/example.json" >/dev/null && pass "adapter.md example is valid JSON" || fail "adapter.md example is valid JSON" "$(cat "$work/example.json")"
has_required_fields "adapter.md example" "$work/example.json"
for field_name in $REQUIRED_FIELDS checkSlow install scaffold stack assets assetManifest credits; do
  grep -qF "| \`$field_name\` |" "$ADAPTER_DOC" && pass "adapter.md documents $field_name" || fail "adapter.md documents $field_name"
done
for profile in $(jq -r '.profile' "$work/example.json") game experiment; do
  [ -f "$SKILL_DIR/references/profile-$profile.md" ] && pass "profile $profile has a file" || fail "profile $profile has a file"
done

# The skill finds the adapter and stops without one
grep -qF 'references/adapter.md' "$SKILL" && pass "SKILL.md links the adapter reference" || fail "SKILL.md links the adapter reference"
grep -qF '.claude/creative.json' "$ADAPTER_DOC" && pass "adapter lives at .claude/creative.json" || fail "adapter lives at .claude/creative.json"
grep -qF '.claude/creative-loop.json' "$ADAPTER_DOC" && pass "adapter.md names the old file as a fallback" || fail "adapter.md names the old file as a fallback"
grep -qF '/setup-creative`' "$ADAPTER_DOC" && pass "no adapter sends the user to /setup-creative" || fail "no adapter sends the user to /setup-creative"
for field_name in stack assets assetManifest credits; do
  jq -e --arg key "$field_name" 'has($key)' "$work/example.json" >/dev/null && pass "example sets $field_name" || fail "example sets $field_name"
done

# Lookup order, as documented: new name, then old name, then empty-folder start, then stop
order=$(grep -nE '^[0-9]\. ' "$ADAPTER_DOC" | sed -n 1,4p)
echo "$order" | sed -n 1p | grep -qF '.claude/creative.json' && pass "lookup tries the new name first" || fail "lookup tries the new name first"
echo "$order" | sed -n 2p | grep -qF '.claude/creative-loop.json' && pass "lookup falls back to the old name second" || fail "lookup falls back to the old name second"
echo "$order" | sed -n 4p | grep -qF 'stop' && pass "a missing adapter stops the run" || fail "a missing adapter stops the run"
grep -rqF '/Users/' "$SKILL_DIR" && fail "no machine paths in the skill" "$(grep -rlF '/Users/' "$SKILL_DIR")" || pass "no machine paths in the skill"

[ "$failures" -eq 0 ] || exit 1
