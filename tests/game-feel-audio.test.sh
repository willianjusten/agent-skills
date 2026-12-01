#!/bin/bash
# game-feel ships its audio module as a folder to copy: self-contained (no workspace import,
# every relative import resolves, no lab word) and the skill tells how to copy and use it.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
. "$(dirname "$0")/lib.sh"

skill="$REPO_ROOT/skills/game/game-feel"
module="$skill/audio"

for required in README.md NOTICE.md package.json tsconfig.json src/index.ts src/math.ts src/mixer/mixer.ts src/synth/sound-recipes.ts src/music/sequencer.ts src/analysis/evidence.ts; do
  [ -f "$module/$required" ] && pass "audio module has $required" || fail "audio module has $required"
done

if grep -rn "@lab/" "$module" >/dev/null 2>&1; then
  fail "audio module imports nothing from the lab workspace" "$(grep -rn '@lab/' "$module" | cut -c1-160)"
else
  pass "audio module imports nothing from the lab workspace"
fi

# Every relative import or export path resolves to a file in the module
unresolved=""
while IFS= read -r source_file; do
  source_dir=$(dirname "$source_file")
  for import_path in $(grep -ohE "from '\.[^']+'" "$source_file" | sed "s/from '//; s/'$//"); do
    [ -f "$source_dir/$import_path" ] || [ -f "$source_dir/$import_path.ts" ] || unresolved="$unresolved ${source_file#"$module"/}:$import_path"
  done
done < <(find "$module/src" -name '*.ts')
[ -z "$unresolved" ] && pass "every relative import in the audio module resolves" || fail "every relative import in the audio module resolves" "$unresolved"

# The only package it needs besides dev tools is zzfx
[ "$(jq -r '.dependencies | keys | join(",")' "$module/package.json")" = "zzfx" ] && pass "audio module depends on zzfx alone" || fail "audio module depends on zzfx alone"

# The skill tells how to copy it and points at the module's API notes
grep -qF 'audio/README.md' "$skill/SKILL.md" && pass "SKILL.md points at the module README" || fail "SKILL.md points at the module README"
grep -qiE 'copy .*audio/' "$skill/SKILL.md" && pass "SKILL.md says to copy the module into the game" || fail "SKILL.md says to copy the module into the game"
grep -qF 'audio/README.md' "$skill/references/audio.md" && pass "audio reference points at the module README" || fail "audio reference points at the module README"

[ "$failures" -eq 0 ] || exit 1
