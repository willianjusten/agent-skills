#!/bin/bash
# Tests for harness/claude/hooks/done-rule.py, the script that applies the done rule of ADR 0006 to a
# loop log and the reviewer findings it points at. One test per ending and per step on the way.
# Format: skills/orchestration/creative-loop/references/review.md.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
RULE="$REPO_ROOT/harness/claude/hooks/done-rule.py"
. "$(dirname "$0")/lib.sh"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
log="$work/LOOP.md"
mkdir -p "$work/reviews"

# write_log <direction lines...>, with the cycle lines on stdin
write_log() {
  {
    echo "# Loop: sample"
    [ -n "${LOG_BUDGET:-}" ] && echo "Budget: $LOG_BUDGET"
    echo "Status: running"
    echo
    echo "## Directions"
    printf '%s\n' "$@"
    echo
    echo "## Cycles"
    cat
    echo
    echo "## Open items"
  } >"$log"
}
# findings <name> <lines...>
findings() {
  local name="$1"
  shift
  printf '%s\n' "$@" >"$work/reviews/$name.txt"
}
verdict_of() {
  output=$(python3 "$RULE" "$log" 2>&1)
  verdict=$(sed -n 's/^verdict: //p' <<<"$output" | head -1)
}
expect() { # <name> <verdict> [fragment]
  verdict_of
  if [ "$verdict" = "$2" ] && { [ -z "${3:-}" ] || grep -qF -- "$3" <<<"$output"; }; then pass "$1"; else fail "$1" "wanted $2 ${3:-}; got: $output"; fi
}
review_line() { # <n> <findings> <reviewers> <check> <target>
  echo "- $1 2026-06-01T11:00:00Z review: reviewers $3; findings $2; check $4; target $5; 4 min"
}
build_line() { echo "- $1 2026-06-01T11:10:00Z $2; check 12 PASS"; }
CLEAN_A=("C1 | 2 | pose 1 | center | hero fills the frame" "C2 | 2 | pose 2 | left | contact shade present")
ZERO_C2=("C1 | 2 | pose 1 | center | hero fills the frame" "C2 | 0 | pose 2 | lower left | rock base reads flat black")
ZERO_C1_C2=("C1 | 0 | pose 1 | top | sky is clipped" "C2 | 0 | pose 2 | lower left | rock base reads flat black")

# No review yet
write_log "- [x] one" </dev/null
expect "no review yet asks for a review" review
write_log "- [x] one" "- [ ] two" </dev/null
expect "an unchecked direction comes first" build

# A clean single review needs a second reviewer, a clean second one is done
findings r1 "${CLEAN_A[@]}"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt 1 PASS PASS)
expect "a clean single review asks for the hand-off reviewer" confirm
findings r1b "${CLEAN_A[@]}"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt,reviews/r1b.txt 2 PASS PASS)
expect "two clean reviewers, check and target met: done" done

# The lower value wins between two reviewers
findings r1b "C1 | 2 | pose 1 | center | fine" "C2 | 0 | pose 3 | right | second reviewer sees a hole"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt,reviews/r1b.txt 2 PASS PASS)
expect "the lower value wins between reviewers" fix "C2"

# A 0 becomes a direction line
findings r1 "${ZERO_C2[@]}"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt 1 PASS PASS)
expect "a 0 becomes a direction with its view and region" fix "direction: C2 (pose 2, lower left): rock base reads flat black"
write_log "- [x] one" "- [ ] C2 fix" < <(review_line 2 reviews/r1.txt 1 PASS PASS)
expect "a fix direction not yet built is built first" build
write_log "- [x] one" "- [x] C2 fix" < <({ review_line 2 reviews/r1.txt 1 PASS PASS; build_line 3 "fixed contact shade"; })
expect "work after a review asks for a fresh review" review

# A 1 is a fix too: the run is done only when every criterion is at 2
findings one "C1 | 2 | pose 1 | center | hero fills the frame" "C2 | 1 | pose 2 | right | waterfall is a hairline"
write_log "- [x] one" < <(review_line 2 reviews/one.txt 1 PASS PASS)
expect "a 1 becomes a direction with its view and region" fix "direction: C2 (pose 2, right): waterfall is a hairline"
findings r1 "${CLEAN_A[@]}"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt,reviews/one.txt 2 PASS PASS)
expect "a 1 from the hand-off reviewer blocks done" fix "direction: C2"
findings one2 "C1 | 2 | pose 1 | center | fine" "C2 | 1 | pose 2 | right | waterfall still thin"
write_log "- [x] one" "- [x] fix" < <({
  review_line 2 reviews/one.txt 1 PASS PASS
  build_line 3 "fix 1"
  review_line 4 reviews/one2.txt 1 PASS PASS
})
expect "a 1 still there after its fix round goes on the polish list" confirm "polish: C2 (pose 2, right): waterfall still thin"
grep -q '^direction:' <<<"$output" && fail "a polished 1 is not a direction" "$output" || pass "a polished 1 is not a direction"
findings late "C1 | 1 | pose 1 | center | hero a little small" "C2 | 2 | pose 2 | right | fine"
write_log "- [x] one" "- [x] fix" < <({
  review_line 2 reviews/r1.txt 1 PASS PASS
  build_line 3 "fix 1"
  review_line 4 reviews/r1.txt 1 PASS PASS
  build_line 5 "fix 2"
  review_line 6 reviews/late.txt 1 PASS PASS
})
expect "a new 1 after three reviews goes on the polish list" confirm "polish: C1 (pose 1, center)"
findings z3 "C1 | 0 | pose 1 | top | sky clipped"
write_log "- [x] one" "- [x] fix" < <({
  review_line 2 reviews/r1.txt 1 PASS PASS
  build_line 3 "fix 1"
  review_line 4 reviews/r1.txt 1 PASS PASS
  build_line 5 "fix 2"
  review_line 6 reviews/z3.txt 1 PASS PASS
})
expect "a 0 is fixed after three reviews" fix "direction: C1 (pose 1, top)"

# check or target not met stops done
findings r1 "${CLEAN_A[@]}"
findings r1b "${CLEAN_A[@]}"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt,reviews/r1b.txt 2 FAIL PASS)
expect "a failing check blocks done" fix "check"
write_log "- [x] one" < <(review_line 2 reviews/r1.txt,reviews/r1b.txt 2 PASS FAIL)
expect "a missed target blocks done" fix "target"
write_log "- [x] one" < <(echo "- 2 2026-06-01T11:00:00Z review: reviewers 2; findings reviews/r1.txt,reviews/r1b.txt; 4 min")
expect "a review line with no check or target is not done" fix

# Malformed findings: repeat once, then end with an open item
printf 'looks fine to me\n' >"$work/reviews/bad.txt"
write_log "- [x] one" < <(review_line 2 reviews/bad.txt 1 PASS PASS)
expect "a malformed review is repeated once" repeat
write_log "- [x] one" < <({ review_line 2 reviews/bad.txt 1 PASS PASS; review_line 3 reviews/bad.txt 1 PASS PASS; })
expect "a second malformed review ends the run with an open item" done-open "open: review unreadable twice"
findings dupe "C1 | 2 | pose 1 | a | x" "C1 | 0 | pose 1 | a | y"
write_log "- [x] one" < <(review_line 2 reviews/dupe.txt 1 PASS PASS)
expect "a repeated criterion id is malformed" repeat
findings range "C1 | 3 | pose 1 | a | x"
write_log "- [x] one" < <(review_line 2 reviews/range.txt 1 PASS PASS)
expect "a score outside 0 to 2 is malformed" repeat
write_log "- [x] one" < <(review_line 2 reviews/missing.txt 1 PASS PASS)
expect "a missing findings file is malformed" repeat
findings fenced '```text' "${CLEAN_A[@]}" '```'
write_log "- [x] one" < <(review_line 2 reviews/fenced.txt 1 PASS PASS)
expect "code fence lines around findings are tolerated" confirm
write_log "- [x] one" < <({ review_line 2 reviews/bad.txt 1 PASS PASS; review_line 3 reviews/fenced.txt 1 PASS PASS; })
expect "a valid repeat after a malformed review carries on" confirm

# The ladder: a 0 gets two Opus fix rounds, then one Fable builder, then it is an open item
findings a "C1 | 0 | pose 1 | top | sky clipped"
findings b "C1 | 0 | pose 1 | top | sky still clipped" "C2 | 0 | pose 2 | left | new hole"
findings c "C1 | 0 | pose 1 | top | sky clipped again" "C3 | 0 | pose 3 | right | other hole"
two_rounds() {
  review_line 2 reviews/a.txt 1 PASS PASS
  build_line 3 "fix 1; builder session model opus"
  review_line 4 reviews/b.txt 1 PASS PASS
  build_line 5 "fix 2; builder session model opus"
  review_line 6 reviews/c.txt 1 PASS PASS
}
write_log "- [x] one" "- [x] fix" < <({
  review_line 2 reviews/a.txt 1 PASS PASS
  build_line 3 "fix 1"
  review_line 4 reviews/b.txt 1 PASS PASS
})
expect "a 0 after one fix gets a second Opus round" fix "direction: C1"
write_log "- [x] one" "- [x] fix" < <(two_rounds)
expect "a 0 after two Opus rounds goes to a Fable builder" fable "direction: C1 (pose 1, top): sky clipped again [hard]"
grep -q 'direction: C3.*\[hard\]' <<<"$output" && fail "only stuck 0s go to Fable" "$output" || pass "only stuck 0s go to Fable"
write_log "- [x] one" "- [x] fix" "- [x] C1 [hard]" < <({
  two_rounds
  build_line 7 "C1 rebuilt; builder builder model fable (hard)"
  review_line 8 reviews/c.txt 1 PASS PASS
})
expect "a 0 still there after Fable ends the run with open items" done-open "open: C1 (pose 1, top)"
findings early "C9 | 0 | pose 9 | top | other hole"
write_log "- [x] one" "- [x] fix" < <({
  review_line 1 reviews/early.txt 1 PASS PASS
  build_line 1 "C9 rebuilt; builder builder model fable (hard)"
  two_rounds
})
expect "past the Fable cap a stuck 0 is an open item" done-open "open: C1 (pose 1, top)"
LOG_BUDGET="2 hours, ends 2026-06-01T13:00:00Z" write_log "- [x] one" "- [x] fix" < <({
  review_line 1 reviews/early.txt 1 PASS PASS
  build_line 1 "C9 rebuilt; builder builder model fable (hard)"
  two_rounds
})
expect "a two-hour budget allows a second Fable builder" fable "direction: C1"

# The same 0s twice in a row are a second Opus round, not the end
findings s1 "${ZERO_C1_C2[@]}"
write_log "- [x] one" "- [x] fix" < <({
  review_line 2 reviews/s1.txt 1 PASS PASS
  build_line 3 fix
  review_line 4 reviews/s1.txt 1 PASS PASS
})
expect "the same 0s twice in a row get a second fix round" fix "direction: C2 (pose 2, lower left)"
head -1 <<<"$output" | grep -q '^verdict: ' && pass "the verdict is the first line" || fail "the verdict is the first line" "$output"

# A missing log is not something the hook can act on
python3 "$RULE" "$work/none.md" >/dev/null 2>&1 && fail "a missing log exits non-zero" || pass "a missing log exits non-zero"

[ "$failures" -eq 0 ] || exit 1
