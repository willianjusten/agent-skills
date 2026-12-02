#!/bin/bash
# Tests for scripts/cost-report against the fixture transcript in tests/fixtures/cost-report:
# one main session (a streamed duplicate message, a key-shaped string, a shot call) and one
# reviewer subagent on another model.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
REPORT="$REPO_ROOT/scripts/cost-report"
FIXTURE_ROOT="$REPO_ROOT/tests/fixtures/cost-report"
. "$(dirname "$0")/lib.sh"

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

json=$("$REPORT" --root "$FIXTURE_ROOT" --session sess1 --json 2>&1)
table=$("$REPORT" --root "$FIXTURE_ROOT" --session sess1 2>&1)

# check_json <label> <python expression over r>
check_json() {
  if echo "$json" | python3 -c "import json,sys; r=json.load(sys.stdin); sys.exit(0 if ($2) else 1)" 2>/dev/null; then
    pass "$1"
  else
    fail "$1" "$json"
  fi
}

check_json "total cost counts a streamed message once" "abs(r['cost']['total_usd'] - 0.27926) < 1e-6 and r['cost']['calls'] == 3"
check_json "cost is split per role and model" "{(x['role'], x['model']) for x in r['cost']['rows']} == {('main','claude-opus-5-5'), ('reviewer','claude-sonnet-5')}"
check_json "context per role has the peak" "[x['peak'] for x in r['context']['roles'] if x['role']=='main'] == [150005]"
check_json "time to first shot is measured from the first call" "r['timing']['time_to_first_shot_seconds'] == 185"
check_json "longest wait is first" "r['timing']['longest_waits'][0]['seconds'] == 180"

case "$table" in
  *'Cost by role and model: $0.28'*'Time to first shot: 3m05s'*) pass "table prints cost and time to first shot" ;;
  *) fail "table prints cost and time to first shot" "$table" ;;
esac

if echo "$json$table" | grep -qE 'abc123secretvalue|sk-ant-api03-AAAA'; then
  fail "key-shaped strings are redacted" "$json$table"
else
  pass "key-shaped strings are redacted"
fi
echo "$json" | grep -q '\[redacted\]' && pass "redaction leaves a marker" || fail "redaction leaves a marker" "$json"

# A time range outside the transcripts selects nothing.
empty=$("$REPORT" --root "$FIXTURE_ROOT" --since 2030-01-01T00:00:00Z --json 2>&1)
echo "$empty" | grep -q '"calls": 0' && pass "range with no transcripts reports zero calls" || fail "range with no transcripts reports zero calls" "$empty"

# Review time and cost: one review per reviewer transcript (sess2 has two, one with two calls 90 s apart).
reviews=$("$REPORT" --root "$FIXTURE_ROOT" --session sess2 --json 2>&1)
review_check() { # <label> <python expression over r>
  if echo "$reviews" | python3 -c "import json,sys; r=json.load(sys.stdin); sys.exit(0 if ($2) else 1)" 2>/dev/null; then pass "$1"; else fail "$1" "$reviews"; fi
}
review_check "reviews are counted per reviewer transcript" "r['reviews']['count'] == 2"
review_check "each review has its time" "sorted(x['seconds'] for x in r['reviews']['rows']) == [0, 90]"
review_check "review cost sums the reviewer calls" "abs(r['reviews']['total_usd'] - 0.028) < 1e-6 and abs(r['reviews']['mean_usd'] - 0.014) < 1e-6"
review_check "review time totals and averages" "r['reviews']['total_seconds'] == 90 and r['reviews']['mean_seconds'] == 45"
review_out=$("$REPORT" --root "$FIXTURE_ROOT" --session sess2 2>&1)
case "$review_out" in *'Reviews: 2'*) pass "table prints the reviews line" ;; *) fail "table prints the reviews line" "$review_out" ;; esac
echo "$json" | python3 -c "import json,sys; r=json.load(sys.stdin); sys.exit(0 if r['reviews']['count']==1 else 1)" && pass "one reviewer transcript counts as one review" || fail "one reviewer transcript counts as one review" "$json"

# A stack-neutral shot command (the adapter's shot, shot.mjs) counts as a shot; a lab-only name is not needed.
shot_root="$work/shot-root/proj"
mkdir -p "$shot_root"
printf '%s\n' \
  '{"type":"assistant","timestamp":"2026-06-01T10:00:00Z","message":{"id":"a1","model":"claude-opus-5-5","usage":{"input_tokens":1,"output_tokens":1},"content":[{"type":"text","text":"go"}]}}' \
  '{"type":"assistant","timestamp":"2026-06-01T10:01:00Z","message":{"id":"a2","model":"claude-opus-5-5","usage":{"input_tokens":1,"output_tokens":1},"content":[{"type":"tool_use","id":"t1","name":"Bash","input":{"command":"node shot.mjs --views"}}]}}' \
  >"$shot_root/sess3.jsonl"
shot_json=$("$REPORT" --root "$work/shot-root" --session sess3 --json 2>&1)
echo "$shot_json" | python3 -c "import json,sys; r=json.load(sys.stdin); sys.exit(0 if r['timing']['time_to_first_shot_seconds'] == 60 else 1)" && pass "node shot.mjs counts as the first shot" || fail "node shot.mjs counts as the first shot" "$shot_json"

# Reading a file or folder whose name says shot is not a shot; the first command that runs one is.
read_root="$work/read-root/proj"
mkdir -p "$read_root"
bash_call() { printf '{"type":"assistant","timestamp":"%s","message":{"id":"%s","model":"claude-opus-5-5","usage":{"input_tokens":1,"output_tokens":1},"content":[{"type":"tool_use","id":"t%s","name":"Bash","input":{"command":"%s"}}]}}\n' "$1" "$2" "$2" "$3"; }
{
  printf '%s\n' '{"type":"assistant","timestamp":"2026-06-01T10:00:00Z","message":{"id":"r0","model":"claude-opus-5-5","usage":{"input_tokens":1,"output_tokens":1},"content":[{"type":"text","text":"go"}]}}'
  bash_call 2026-06-01T10:00:10Z r1 'cd starters/vite-piece && cat package.json; head -50 scripts/shot.mjs'
  bash_call 2026-06-01T10:00:20Z r2 'cd repo && grep -n export packages/verify/src/cli/shot.ts | head'
  bash_call 2026-06-01T10:00:30Z r3 'ls .verify/piece/shots && sed -n 1,20p ENGINE.md'
  bash_call 2026-06-01T10:02:00Z r4 'cd repo && pnpm shot piece 10'
} >"$read_root/sess4.jsonl"
read_json=$("$REPORT" --root "$work/read-root" --session sess4 --json 2>&1)
echo "$read_json" | python3 -c "import json,sys; r=json.load(sys.stdin); sys.exit(0 if r['timing']['time_to_first_shot_seconds'] == 120 else 1)" && pass "cat, grep and ls of shot files are not shots" || fail "cat, grep and ls of shot files are not shots" "$read_json"

# The baseline session from ticket 02 costs $8.52. Runs only when COST_REPORT_BASELINE points at its transcript.
if [ -n "${COST_REPORT_BASELINE:-}" ] && [ -f "$COST_REPORT_BASELINE" ]; then
  baseline_total=$("$REPORT" --session "$COST_REPORT_BASELINE" --json | python3 -c "import json,sys; print('%.2f' % json.load(sys.stdin)['cost']['total_usd'])")
  [ "$baseline_total" = "8.52" ] && pass "the baseline session totals \$8.52" || fail "the baseline session totals \$8.52" "$baseline_total"
else
  echo "skip the baseline session total (set COST_REPORT_BASELINE to its transcript)"
fi

[ "$failures" -eq 0 ] || exit 1
