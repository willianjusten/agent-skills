#!/bin/bash
# PreToolUse hook for AskUserQuestion (check-in policy: docs/adr/0007). While a run whose log
# says `Ask: never` is active and running, it answers the question itself with the
# recommended option (the one labelled "(Recommended)", else the first) and logs the
# question and the assumed answer under "## Open items" of the loop log, so the user can
# reply later. In every other case it prints nothing and the question reaches the user.
# Fails open: no jq, unparsable input, no marker, other session, missing log, anything
# unexpected prints nothing.
#
# Finds the active run like loop-stop.sh: a .loop-active marker walking up from the cwd,
# never at or above $HOME, bound to one session. Unlike the Stop hook it never binds an
# unbound marker, so a session the run does not own is never answered for.

command -v jq >/dev/null 2>&1 || exit 0
input=$(cat)
jq -e . >/dev/null 2>&1 <<<"$input" || exit 0
[ "$(jq -r '.tool_name // empty' <<<"$input")" = "AskUserQuestion" ] || exit 0
cwd=$(jq -r '.cwd // empty' <<<"$input")
session_id=$(jq -r '.session_id // empty' <<<"$input")
[ -n "$cwd" ] && [ -d "$cwd" ] || exit 0
jq -e '(.tool_input.questions // []) | length > 0' >/dev/null 2>&1 <<<"$input" || exit 0

. "$(dirname "$0")/loop-lib.sh" 2>/dev/null || exit 0
loop_find_run "$cwd" || exit 0

marker_session=$(jq -r '.session_id // empty' "$marker" 2>/dev/null) || exit 0
[ -n "$marker_session" ] && [ "$marker_session" = "$session_id" ] || exit 0
loop_log_path || exit 0
[ -r "$log_path" ] && [ -w "$log_path" ] || exit 0

header() { loop_header "$1"; }
[ "$(header Ask | tr '[:upper:]' '[:lower:]')" = "never" ] || exit 0
[ "$(header Status | tr '[:upper:]' '[:lower:]')" = "running" ] || exit 0

# The recommended label of each question, else its first option.
answers=$(jq -c '[.tool_input.questions[] | {key: .question, value: (([.options[]?.label | select(test("\\(Recommended\\)"))] + [.options[]?.label])[0] // empty)}] | from_entries' <<<"$input") || exit 0
[ "$(jq 'length' <<<"$answers")" -eq "$(jq '.tool_input.questions | length' <<<"$input")" ] || exit 0

log_line() {
  jq -r '.[] | "- Question: \(.key) Assumed: \(.value). Reply under it with `Answer: <text>` to change it."' <<<"$(jq -c 'to_entries' <<<"$answers")"
}
if grep -q '^## Open items' "$log_path"; then
  { cat "$log_path"; log_line; } >"$log_path.tmp" && mv "$log_path.tmp" "$log_path"
else
  { echo; echo "## Open items"; log_line; } >>"$log_path"
fi

jq -n --argjson input "$input" --argjson answers "$answers" \
  '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "allow",
    updatedInput: ($input.tool_input + {answers: $answers})}}'
