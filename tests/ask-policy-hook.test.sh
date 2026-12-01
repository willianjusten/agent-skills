#!/bin/bash
# Tests for harness/claude/hooks/ask-never.sh, the PreToolUse hook for AskUserQuestion: while a
# run with `Ask: never` is active it answers the question with the recommended option and
# logs it; under `gates` or `each`, outside a run, for another session or on bad input it
# stays silent so the question reaches the user. Also start-run.sh --ask and its defaults.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
HOOK="$REPO_ROOT/harness/claude/hooks/ask-never.sh"
START="$REPO_ROOT/skills/orchestration/creative-loop/scripts/start-run.sh"
. "$(dirname "$0")/lib.sh"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export HOME="$work/home"
mkdir -p "$HOME" "$work/run/sub"
run="$work/run"
git -C "$run" init -q

write_log() { # <header line or empty> [status]
  {
    echo "# Loop: sample"
    echo "Started: 2026-06-01T11:00:00Z"
    echo "Budget: 3 cycles"
    echo "Mode: autonomous"
    [ -n "$1" ] && echo "$1"
    echo "Status: ${2:-running}"
    echo
    echo "## Directions"
    echo "- [ ] open"
    echo
    echo "## Cycles"
    echo
    echo "## Open items"
  } >"$run/loop.md"
}
start_marker() { echo '{"log": "loop.md", "session_id": "s1"}' >"$run/.loop-active"; }

question_input() { # <cwd> <session>
  jq -n --arg cwd "$1" --arg sid "$2" '{session_id: $sid, cwd: $cwd, hook_event_name: "PreToolUse", tool_name: "AskUserQuestion",
    tool_input: {questions: [
      {question: "Which palette?", header: "Palette", multiSelect: false, options: [
        {label: "Cold teal", description: "calm"}, {label: "Warm amber (Recommended)", description: "bold"}]},
      {question: "Which font?", header: "Font", multiSelect: false, options: [{label: "Mono", description: "x"}, {label: "Serif", description: "y"}]}]}}'
}
run_hook() { hook_output=$(question_input "${1:-$run}" "${2:-s1}" | bash "$HOOK" 2>&1); hook_status=$?; }
expect_silent() {
  run_hook "${2:-}" "${3:-}"
  if [ "$hook_status" -eq 0 ] && [ -z "$hook_output" ]; then pass "$1"; else fail "$1" "$hook_status $hook_output"; fi
}

write_log "Ask: gates"
start_marker
expect_silent "gates: the question reaches the user"
write_log "Ask: each"
expect_silent "each: the question reaches the user"
write_log ""
expect_silent "no Ask header: the question reaches the user"

write_log "Ask: never"
rm -f "$run/.loop-active"
expect_silent "never without an active run: the question reaches the user"

start_marker
run_hook
if [ "$hook_status" -eq 0 ] && [ "$(jq -r '.hookSpecificOutput.permissionDecision' <<<"$hook_output")" = "allow" ]; then
  pass "never: the hook allows the call"
else
  fail "never: the hook allows the call" "$hook_output"
fi
answers=$(jq -c '.hookSpecificOutput.updatedInput.answers' <<<"$hook_output")
if [ "$answers" = '{"Which palette?":"Warm amber (Recommended)","Which font?":"Mono"}' ]; then
  pass "never: the recommended option, else the first, answers each question"
else
  fail "never: answers" "$answers"
fi
if [ "$(jq '.hookSpecificOutput.updatedInput.questions | length' <<<"$hook_output")" = 2 ]; then
  pass "never: the original questions are kept in updatedInput"
else
  fail "never: questions kept" "$hook_output"
fi
if grep -qF 'Which palette?' "$run/loop.md" && grep -qF 'Warm amber (Recommended)' "$run/loop.md" &&
  awk '/^## /{s=$0} /Which palette/{print s}' "$run/loop.md" | grep -q 'Open items'; then
  pass "never: the question and the assumed answer are logged under Open items"
else
  fail "never: logged" "$(cat "$run/loop.md")"
fi

run_hook "$run/sub"
if [ "$(jq -r '.hookSpecificOutput.permissionDecision' <<<"$hook_output")" = allow ]; then pass "never: a subfolder finds the run"; else fail "never: subfolder" "$hook_output"; fi
expect_silent "never: another session is not answered" "" other
write_log "Ask: never" stopped
expect_silent "never: a stopped run is not answered"
write_log "Ask: never" done
expect_silent "never: a finished run is not answered"
write_log "Ask: never"
echo '{"log": "gone.md", "session_id": "s1"}' >"$run/.loop-active"
expect_silent "a missing log fails open"
echo 'not json' >"$run/.loop-active"
expect_silent "an unreadable marker fails open"
start_marker
hook_output=$(echo 'not json' | bash "$HOOK" 2>&1)
if [ -z "$hook_output" ]; then pass "unparsable input fails open"; else fail "unparsable input fails open" "$hook_output"; fi
hook_output=$(jq -n --arg cwd "$run" '{session_id:"s1",cwd:$cwd,tool_name:"AskUserQuestion",tool_input:{}}' | bash "$HOOK" 2>&1)
if [ -z "$hook_output" ]; then pass "a call with no questions fails open"; else fail "no questions fails open" "$hook_output"; fi

# start-run.sh --ask and its defaults
app="$work/app"
mkdir -p "$app"
printf '%s\n' '## Run contract' '### Next directions' '1. [HITL] pick the look' '2. [AFK] build the loop' '3. [AFK] add sound' >"$app/BRIEF.md"
start() { (cd "$work/run" && bash "$START" --app-dir "$app" --force --budget 3cycles "$@" >/dev/null 2>&1); }
directions_of() { awk '/^## Directions/{f=1;next}/^## /{f=0}f' "$app/LOOP.md" | grep .; }

start --mode review
if grep -qx 'Ask: gates' "$app/LOOP.md"; then pass "review defaults to gates"; else fail "review defaults to gates"; fi
start --mode overnight
if grep -qx 'Ask: never' "$app/LOOP.md"; then pass "overnight defaults to never"; else fail "overnight defaults to never"; fi
start --mode review --ask each
if grep -qx 'Ask: each' "$app/LOOP.md"; then pass "--ask each is kept"; else fail "--ask each"; fi
if start --mode review --ask sometimes; then fail "a bad --ask is refused"; else pass "a bad --ask is refused"; fi
start --mode review --ask gates
if [ "$(directions_of | head -1)" = "- [ ] [HITL] pick the look" ]; then pass "gates keeps the brief's order"; else fail "gates keeps order"; fi
start --mode review --ask never
if [ "$(directions_of | tail -1)" = "- [ ] [HITL] pick the look" ] && [ "$(directions_of | head -1)" = "- [ ] [AFK] build the loop" ]; then
  pass "never puts AFK directions before HITL ones"
else
  fail "never orders AFK first" "$(directions_of)"
fi

[ "$failures" -eq 0 ] || exit 1
