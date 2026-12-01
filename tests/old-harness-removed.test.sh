#!/bin/bash
# The conductor flow is gone: none of the removed skills, agents, hook or scripts exist.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

removed_skills="three-build conduct realtime-judge motion-review target-loop art-bible three-verify setup-creative-loop"
removed_agents="conductor polish-director polish-worker visual-judge feel-judge motion-judge asset-wrangler"

for skill in $removed_skills; do
  if find "$REPO_ROOT/skills" -type d -name "$skill" | grep -q .; then fail "skill $skill is removed"; else pass "skill $skill is removed"; fi
done
for agent in $removed_agents; do
  if [ -d "$REPO_ROOT/agents" ] && find "$REPO_ROOT/agents" -name "$agent.md" | grep -q .; then fail "agent $agent is removed"; else pass "agent $agent is removed"; fi
done
[ ! -e "$REPO_ROOT/harness/claude/hooks/write-scope.sh" ] && pass "the write-scope hook is removed" || fail "the write-scope hook is removed"
if find "$REPO_ROOT/skills" -name 'run_state*' | grep -q .; then fail "the run-state scripts are removed"; else pass "the run-state scripts are removed"; fi
[ "$(jq -r '.["MengTo/Skills"]["workflow-score-to-target"]' "$REPO_ROOT/scopes.json")" = "off" ] && pass "workflow-score-to-target is scoped off" || fail "workflow-score-to-target is scoped off"

# game-feel's audio/ folder is the lab's audio module copied as it is (zzfx included), so it is skipped and zzfx is allowed in game-feel's text.
# The updated leaf skills teach the slim lab: none names a removed sibling skill, lab module, gate or file.
removed_names='three-verify|art-bible|conduct|polish-director|assetLevel|assetMode": "placeholder|TREATMENT\.md|playtest\.ts|captures\.json|--accept|--trailer|autopilot|__game|zzfx|ZzFX|--level premium'
for skill_dir in skills/realtime/piece-build skills/realtime/asset-pipeline skills/game/game-feel; do
  if hits=$(grep -rEn --exclude-dir=audio "$(if [ "$skill_dir" = skills/game/game-feel ]; then echo "$removed_names" | sed 's/|zzfx|ZzFX//'; else echo "$removed_names"; fi)" "$REPO_ROOT/$skill_dir"); then fail "$skill_dir names no removed piece" "$hits"; else pass "$skill_dir names no removed piece"; fi
done

# The docs name no removed skill, agent, hook or file. ADR 0001 is history and is skipped.
removed_doc_names='conductor|/conduct\b|polish-director|polish-worker|visual-judge|feel-judge|motion-judge|asset-wrangler|realtime-judge|motion-review|target-loop|art-bible|three-verify|setup-creative-loop|write-scope|RUN\.md|run_state|COMPONENTS\.md|polish-scope|^#+ Stop point|`stop point`'
doc_files=$(find "$REPO_ROOT/README.md" "$REPO_ROOT/GLOSSARY.md" "$REPO_ROOT/AGENTS.md" "$REPO_ROOT/docs" -type f \( -name '*.md' -o -name '*.svg' \) ! -path '*/docs/adr/0001-*')
if hits=$(echo "$doc_files" | xargs grep -En "$removed_doc_names"); then fail "the docs name no removed piece" "$hits"; else pass "the docs name no removed piece"; fi

# three-build became piece-build; ADRs 0003 and 0004 describe the old state and keep the name as history.
if hits=$(echo "$doc_files" | grep -vE '/docs/adr/000[34]-' | xargs grep -En 'three-build'); then fail "the docs name three-build only in ADR history" "$hits"; else pass "the docs name three-build only in ADR history"; fi

[ "$failures" -eq 0 ] || exit 1
