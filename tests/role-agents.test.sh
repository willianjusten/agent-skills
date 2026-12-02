#!/bin/bash
# The four role agents exist with their model and contract, and install.sh check validates them.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

agent_dir="$REPO_ROOT/agents/orchestration"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

model_of() { awk '/^model:/ { print $2; exit }' "$agent_dir/$1.md"; }

for role in builder reviewer; do
  [ "$(model_of "$role")" = "opus" ] && pass "$role runs on opus" || fail "$role runs on opus" "$(model_of "$role")"
done
for role in scout merger; do
  [ "$(model_of "$role")" = "haiku" ] && pass "$role runs on haiku" || fail "$role runs on haiku" "$(model_of "$role")"
done

assert_text() { # <name> <pattern> <role>
  if grep -qiE -- "$2" "$agent_dir/$3.md"; then pass "$1"; else fail "$1" "missing in $3: $2"; fi
}
assert_text "builder states what it receives" '^## What you receive' builder
assert_text "builder hands back in at most 15 lines" 'At most 15 lines' builder
assert_text "builder hand-back carries the commit hash and the shot paths" 'commit hash.*|shot paths' builder
assert_text "builder hand-back has no transcript, diff or reasoning" 'no transcript, diff or reasoning' builder
assert_text "builder asks no questions" 'Ask no questions' builder
assert_text "reviewer sees renders only" 'you see renders only' reviewer
assert_text "reviewer receives no code and no builder reasoning" 'no code and no builder reasoning' reviewer
assert_text "reviewer edits nothing" 'do not edit anything' reviewer
assert_text "reviewer description says it never changes code" 'never changes code' reviewer
assert_text "reviewer scores visible clipping as 0" 'clipping.*0|0.*clipping' reviewer
assert_text "reviewer never flags a colour only for being off-palette" 'never a finding on its own' reviewer
assert_text "builder works only from the files it is given" 'files named' builder
assert_text "reviewer returns the fixed findings format" '^## Findings format' reviewer
assert_text "reviewer findings line is criterion id, score, view, region, sentence" 'criterion id> \| <0, 1 or 2> \| <view> \| <region>' reviewer

check_output=$(HOME="$work" "$REPO_ROOT/install.sh" check 2>&1)
missing=""
for role in builder reviewer scout merger; do
  echo "$check_output" | grep -qF "== agents/orchestration/$role.md" || missing="$missing $role"
done
if [ -z "$missing" ] && ! echo "$check_output" | grep -q "^ERROR"; then
  pass "install.sh check validates the four role agents"
else
  fail "install.sh check validates the four role agents" "missing:$missing"
fi

[ "$failures" -eq 0 ] || exit 1
