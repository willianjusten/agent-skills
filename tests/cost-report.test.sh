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

[ "$failures" -eq 0 ] || exit 1
