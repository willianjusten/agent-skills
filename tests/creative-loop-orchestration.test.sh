#!/bin/bash
# Tests for the orchestration rules of the creative-loop skill (ADRs 0005 and 0008): context contract, first frame
# per profile, shot per direction, Opus first and the Fable cap, parallel worktrees, log fields, no game rules in
# the experiment profile, and --attempts in any repo. Hermetic.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
SKILL_DIR="$REPO_ROOT/skills/orchestration/creative-loop"
SKILL="$SKILL_DIR/SKILL.md"
REFS="$SKILL_DIR/references"
PLAN="$SKILL_DIR/scripts/plan-attempts.sh"
. "$(dirname "$0")/lib.sh"

work=$(cd "$(mktemp -d)" && pwd -P)
trap 'rm -rf "$work"' EXIT

assert_text() { # <name> <pattern> [file]
  if grep -qiE -- "$2" "${3:-$SKILL}"; then pass "$1"; else fail "$1" "missing: $2 in ${3:-$SKILL}"; fi
}

assert_text "skill links the builders reference" 'references/builders.md'
assert_text "the session builds small steps itself" 'session builds.*small steps|small steps.*session builds'
assert_text "a big direction goes to a fresh builder" '\[big\].*fresh builder|fresh builder.*\[big\]' "$REFS/builders.md"
assert_text "a large context hands over to builders" '150K' "$REFS/builders.md"
assert_text "a builder's message names the files it needs" 'files to read and edit' "$REFS/builders.md"
assert_text "parallel builders are capped and opt-in" '--builders' 
assert_text "a life pass comes before the first review" 'life pass'
assert_text "a 1 is fixed once, then left as polish" 'and so does a 1 once'
assert_text "context contract lists what a builder gets" 'direction.*brief.*art direction.*adapter.*last hand-back' "$REFS/builders.md"
assert_text "hand-back is at most 15 lines" 'at most 15 lines' "$REFS/builders.md"
assert_text "orchestrator never reads a transcript" 'never reads a builder.s transcript' "$REFS/builders.md"
assert_text "orchestrator looks at every shot" 'look at every shot|Open every shot path' "$REFS/builders.md"
assert_text "first direction is a running scene with the hero" 'running scene with the hero subject on screen'
assert_text "first frame within about 15 minutes" 'about 15 minutes' "$REFS/builders.md"
assert_text "every direction ends in a shot" 'every later direction ends in a new shot'
assert_text "a direction without a shot is not done" 'no shot, no tick'
for profile in game experiment site; do
  assert_text "$profile profile has a first-direction rule" '^## First direction' "$REFS/profile-$profile.md"
  assert_text "$profile first direction is shot within 15 minutes" 'about 15 minutes' "$REFS/profile-$profile.md"
done
assert_text "experiment first frame is the hero visual moving" 'hero visual.*moving' "$REFS/profile-experiment.md"
assert_text "hard directions go to a Fable builder" '\[hard\].*Fable builder' "$REFS/builders.md"
assert_text "a 0 after two fix rounds goes to a Fable builder" 'survived two fix rounds' "$SKILL"
assert_text "the log says a Fable builder was used" 'model fable \(hard\)' "$REFS/builders.md"
assert_text "parallel builders each get a worktree" 'One worktree and branch per parallel builder' "$REFS/builders.md"
assert_text "a single-file piece is always serial" 'single file.*always serial' "$REFS/builders.md"
assert_text "parallel directions are merged by the merger" 'merger. agent' "$REFS/builders.md"
assert_text "serial is the default" 'one builder at a time' "$REFS/builders.md"
assert_text "log format records builder and model" 'builder <name> model <model>' "$REFS/loop-log.md"
assert_text "log format records the hand-back" 'hand-back <one line>' "$REFS/loop-log.md"
assert_text "the skill sends the cycle line format to the log reference" 'Cycles. line .*references/loop-log\.md'

# No game-only rule in the experiment profile
if grep -qE 'game-feel|game-design|HUD|Reviewing a build|gameplay event' "$REFS/profile-experiment.md"; then
  fail "experiment profile has no game rule" "$(grep -nE 'game-feel|game-design|HUD|Reviewing a build|gameplay event' "$REFS/profile-experiment.md")"
else pass "experiment profile has no game rule"; fi
if grep -qE 'game-feel|game-design|HUD|Reviewing a build' "$REFS/builders.md"; then fail "builders reference has no game rule"; else pass "builders reference has no game rule"; fi

# --attempts works in any repo through the adapter
assert_text "attempts mode is not lab only" 'any repo through its adapter' "$SKILL"
if grep -qi 'lab only' "$SKILL"; then fail "attempts mode drops lab only"; else pass "attempts mode drops lab only"; fi
assert_text "attempts mode uses the adapter's record" "adapter's .record." "$REFS/attempts.md"
repo="$work/site"
mkdir -p "$repo"
git -C "$repo" init -q -b main
git -C "$repo" -c user.email=t@t -c user.name=t commit -q --allow-empty -m init
plan=$("$PLAN" --repo "$repo" --app world --attempts 2 --run-id r1 2>&1) && pass "plan-attempts takes --repo" || fail "plan-attempts takes --repo" "$plan"
echo "$plan" | grep -qx "attempt a branch=loop/world-r1-a worktree=$work/site-world-r1-a" && pass "plan names a worktree beside the repo" || fail "plan names a worktree beside the repo" "$plan"
"$PLAN" --lab "$repo" --app world --attempts 1 --run-id r1 >/dev/null 2>&1 && pass "--lab still accepted" || fail "--lab still accepted"

# ADR 0010: Fable by kind of work, polish left to the user
grep -q 'escalat' "$REPO_ROOT/skills/orchestration/creative-loop/references/review.md" "$REPO_ROOT/skills/orchestration/creative-loop/SKILL.md" && fail "stuck work no longer escalates" || pass "stuck work no longer escalates"
assert_text "every direction is built by the session or Opus first" 'Opus first' "$REFS/builders.md"
assert_text "Fable has a cap per hour of budget" 'one Fable builder per hour of budget' "$REFS/builders.md"
assert_text "the skill never plans a direction [hard]" 'never plan a direction `\[hard\]`' "$REPO_ROOT/skills/orchestration/creative-loop/SKILL.md"
assert_text "a fix never moves a review camera" 'never a review view, pose, camera or time' "$REPO_ROOT/skills/orchestration/creative-loop/SKILL.md"
assert_text "the reviewer judges joins in the hero view" 'hero view' "$REPO_ROOT/agents/orchestration/reviewer.md"
assert_text "the log carries Builders" '^Builders: 1' "$REFS/loop-log.md"
grep -q 'Polish for you' "$REPO_ROOT/skills/orchestration/creative-loop/references/hand-off.md" && pass "the hand-off lists polish for the user" || fail "the hand-off lists polish for the user"
grep -q 'not only the side the camera favours' "$REPO_ROOT/skills/orchestration/creative-loop/references/review.md" && pass "the life pass covers the whole subject" || fail "the life pass covers the whole subject"

# Loading screen: themed from ART.md, never in a capture, the repo's package or an inline loader, shaders warmed first
for profile in game experiment; do
  assert_text "$profile profile opens on a loading screen themed from ART.md" 'loading screen.*ART.md' "$REFS/profile-$profile.md"
  assert_text "$profile loading screen never shows in a capture" 'never shows in (a )?review views?, demo mode or recordings' "$REFS/profile-$profile.md"
  assert_text "$profile uses the adapter's loading package or an inline loader" "adapter's .loading.*inline loader" "$REFS/profile-$profile.md"
done
assert_text "adapter has an optional loading field" '^\| `loading` \|.*\| no \|$' "$REFS/adapter.md"
assert_text "piece-build warms shaders up before the first frame" 'compile.*before the first frame' "$REPO_ROOT/skills/realtime/piece-build/SKILL.md"

[ "$failures" -eq 0 ] || exit 1
