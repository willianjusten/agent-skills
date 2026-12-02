#!/bin/bash
# Stop hook for long runs (format: skills/orchestration/creative-loop/references/loop-log.md). While a run is active, budget
# remains and the run is not stopped or finished, it blocks the stop with the next unchecked
# direction from the loop log, or with the review-cycle instruction once the list is
# done. A no-op outside a run. Fails open: no jq, unparsable input, a missing or
# unreadable log all allow the stop, so a broken run never traps a session.
#
# Active run: a marker file named .loop-active, found by walking up from the hook's
# cwd, never at or above $HOME. It holds {"log": "<path, relative to the marker's
# folder or absolute>", "session_id": "<optional>"}; only that session is looped.
# A marker without a session_id is bound to the first session that stops under it:
# the hook writes that session_id into the marker. Removing the marker ends the run.
#
# Allows the stop when: no marker, other session, log missing, Status: stopped (the user's early
# end), the done rule says the run is finished (done-rule.py next to this hook, ADRs 0006, 0008, 0010 and 0011:
# no 0 and no fixable 1 in the blind reviewers' findings, check and target met, or an open-items ending), budget
# spent (cycle count or end time), a stale marker (older than the budget plus an
# hour; 7 days for a cycle budget), or the agent stopped twice with the loop log
# and the repo that holds it unchanged (loop breaker, state kept in
# .loop-active.state). The builder's own review never ends a run. A user interrupt does not fire Stop, so it needs no case.
# LOOP_NOW (epoch seconds) overrides the clock, for tests.

command -v jq >/dev/null 2>&1 || exit 0
input=$(cat)
jq -e . >/dev/null 2>&1 <<<"$input" || exit 0
cwd=$(jq -r '.cwd // empty' <<<"$input")
session_id=$(jq -r '.session_id // empty' <<<"$input")
[ -n "$cwd" ] && [ -d "$cwd" ] || exit 0

. "$(dirname "$0")/loop-lib.sh" 2>/dev/null || exit 0
loop_find_run "$cwd" || exit 0

# Read before binding: rewriting the marker would reset its age.
marker_mtime=$(stat -c %Y "$marker" 2>/dev/null || stat -f %m "$marker" 2>/dev/null) || exit 0
marker_session=$(jq -r '.session_id // empty' "$marker" 2>/dev/null) || exit 0
if [ -z "$marker_session" ]; then
  [ -n "$session_id" ] || exit 0
  bound_marker=$(jq --arg sid "$session_id" '. + {session_id: $sid}' "$marker" 2>/dev/null) || exit 0
  printf '%s\n' "$bound_marker" >"$marker"
elif [ "$marker_session" != "$session_id" ]; then
  exit 0
fi
loop_log_path || exit 0
[ -r "$log_path" ] || exit 0

header() { loop_header "$1"; }
section_lines() { awk -v name="$1" '/^## / { in_section = ($0 == "## " name); next } in_section' "$log_path"; }

# A reply the user wrote under a logged question becomes a direction before the next one is read.
[ -w "$log_path" ] && loop_apply_answers

run_status=$(header Status | tr '[:upper:]' '[:lower:]')
[ "$run_status" = "stopped" ] && exit 0
next_direction=$(section_lines Directions | sed -n 's/^- \[ \][[:space:]]*//p' | head -1)
# The done rule reads the reviewers' findings the log points at. Without python3 or the
# script it falls back to the direction list alone, and the budget ends the run.
rule_script="$(dirname "$0")/done-rule.py"
rule_verdict=""
rule_directions=""
rule_open=""
if command -v python3 >/dev/null 2>&1 && [ -r "$rule_script" ]; then
  rule_output=$(python3 "$rule_script" "$log_path" 2>/dev/null) || rule_output=""
  rule_verdict=$(sed -n 's/^verdict: //p' <<<"$rule_output" | head -1)
  rule_directions=$(sed -n 's/^direction: /  - /p' <<<"$rule_output")
  rule_open=$(sed -n 's/^open: /  - /p' <<<"$rule_output")
fi
case "$rule_verdict" in done | done-open) exit 0 ;; esac

now=${LOOP_NOW:-$(date -u +%s)}
STALE_MARGIN_SECONDS=3600
max_marker_age=$((7 * 24 * 3600)) # cycle budgets have no end time
budget=$(header Budget)
cycles_done=$(section_lines Cycles | grep -c '^- ')
if [[ "$budget" =~ ^([0-9]+)[[:space:]]+cycles?$ ]]; then
  [ "$cycles_done" -ge "${BASH_REMATCH[1]}" ] && exit 0
elif [[ "$budget" =~ ends[[:space:]]+([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:]{8})Z ]]; then
  end_iso="${BASH_REMATCH[1]}Z"
  end_epoch=$(jq -nr --arg t "$end_iso" '$t | fromdateiso8601' 2>/dev/null) || exit 0
  [ "$now" -ge "$end_epoch" ] && exit 0
  start_epoch=$(jq -nr --arg t "$(header Started)" '$t | fromdateiso8601' 2>/dev/null) || start_epoch=$now
  max_marker_age=$((end_epoch - start_epoch + STALE_MARGIN_SECONDS))
else
  exit 0 # no parsable budget: do not loop
fi

[ $((now - marker_mtime)) -gt "$max_marker_age" ] && exit 0

# Loop breaker: the same log and tree as at the previous block means the agent did nothing.
# The tree is the repo that holds the log (the lab worktree), not the session folder.
state_file="$marker.state"
log_dir=$(dirname "$log_path")
fingerprint=$( { cat "$log_path"; git -C "$log_dir" status --porcelain -uall 2>/dev/null | grep -v '\.loop-active'; git -C "$log_dir" diff 2>/dev/null; } | cksum)
if [ -f "$state_file" ] && [ "$(cat "$state_file")" = "$fingerprint" ]; then
  exit 0
fi
echo "$fingerprint" >"$state_file"

# One builder unless asked (ADR 0011): builder worktrees branch off the run branch as <run branch>-<name>.
builders_allowed=$(header Builders)
[[ "$builders_allowed" =~ ^[0-9]+$ ]] || builders_allowed=1
run_branch=$(git -C "$log_dir" branch --show-current 2>/dev/null)
builder_branches=""
if [ -n "$run_branch" ]; then
  builder_branches=$(git -C "$log_dir" worktree list --porcelain 2>/dev/null |
    sed -n "s|^branch refs/heads/||p" | awk -v prefix="$run_branch-" 'index($0, prefix) == 1')
fi
builder_count=$(grep -c . <<<"$builder_branches")
if [ "$builder_count" -gt "$builders_allowed" ]; then
  reason="$builder_count builder worktrees are open and the log allows $builders_allowed (Builders: in $log_path). Wait for the running builders, merge or drop the extra branches and remove their worktrees, then build one direction at a time: $(tr '\n' ' ' <<<"$builder_branches")"
  jq -n --arg reason "$reason" '{decision: "block", reason: $reason}'
  exit 0
fi

shots_step="shoot the brief's review views into one contact sheet and a short stepped-clock recording into one strip (shot script, references/review.md), then start the blind reviewer agent on the sheet and the strip with the criteria and nothing else (no code, no reasoning)"
log_step="log one Cycles line: '- <n> <time>Z review: reviewers <1|2>; findings <path>[,<path>]; check <PASS|FAIL>; target <PASS|FAIL>; <minutes>'"
unchecked_note="Add each 0 and each fixable 1 as an unchecked direction in the loop log ($log_path) and build them."
case "$rule_verdict" in
  repeat) reason="The last review did not follow the findings format. Run the review cycle once more: $shots_step; then $log_step." ;;
  fix) reason="The blind review left work. Add each of these as an unchecked direction in the loop log ($log_path), tick them as you build them, then run a new review cycle:
$rule_directions" ;;
  fable) reason="A 0 survived two fix rounds. Add each of these as an unchecked direction in the loop log ($log_path); give each one ending in [hard] to one Fable builder (the builder agent with the model override fable, log line 'model fable (hard)') and build the rest as usual, then run a new review cycle:
$rule_directions" ;;
  confirm) reason="One reviewer found no 0 and nothing left to fix. Run the hand-off review cycle with a second reviewer: $shots_step; then $log_step with the second findings file added; the lower value wins." ;;
  review) reason="Every direction is checked. Run a review cycle: $shots_step; then $log_step. $unchecked_note" ;;
  *)
    if [ -n "$next_direction" ]; then
      reason="Loop budget remains. Next direction from the loop log ($log_path): $next_direction. Do it, tick its box and add a line under Cycles."
    else
      reason="Loop budget remains and every direction is checked. Run a review cycle: $shots_step; then $log_step. $unchecked_note"
    fi
    ;;
esac
jq -n --arg reason "$reason" '{decision: "block", reason: $reason}'
