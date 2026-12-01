#!/bin/bash
# The four role agents exist with their model and contract, and install.sh check validates them.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

agent_dir="$REPO_ROOT/agents/orchestration"

model_of() { awk '/^model:/ { print $2; exit }' "$agent_dir/$1.md"; }

for role in builder reviewer; do
  [ "$(model_of "$role")" = "opus" ] && pass "$role runs on opus" || fail "$role runs on opus" "$(model_of "$role")"
done
for role in scout merger; do
  [ "$(model_of "$role")" = "haiku" ] && pass "$role runs on haiku" || fail "$role runs on haiku" "$(model_of "$role")"
done

if grep -q "At most 15 lines" "$agent_dir/builder.md" && grep -q "## What you receive" "$agent_dir/builder.md"; then
  pass "builder states what it receives and the 15-line hand-back"
else
  fail "builder states what it receives and the 15-line hand-back"
fi

if grep -q "renders only" "$agent_dir/reviewer.md" && grep -q "edit anything" "$agent_dir/reviewer.md" &&
  grep -q "## Findings format" "$agent_dir/reviewer.md" && grep -q "criterion id" "$agent_dir/reviewer.md"; then
  pass "reviewer sees renders only, changes no code and returns the findings format"
else
  fail "reviewer sees renders only, changes no code and returns the findings format"
fi

check_output=$("$REPO_ROOT/install.sh" check 2>&1)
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
