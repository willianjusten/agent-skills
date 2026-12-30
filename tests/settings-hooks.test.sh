#!/bin/bash
# Tests for harness/claude/settings.json: hooks stay stack-agnostic, so no hook
# command runs the project's toolchain (verify, a package manager, node or a
# version manager), and Stop still plays the Glass sound.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
SETTINGS="$REPO_ROOT/harness/claude/settings.json"
failures=0

hook_commands=$(jq -r '.hooks // {} | .[][] | .hooks[]? | .command // empty' "$SETTINGS")
stop_commands=$(jq -r '.hooks.Stop // [] | .[] | .hooks[]? | .command // empty' "$SETTINGS")

toolchain_pattern='(^|[^[:alnum:]_-])(verify|npm|npx|pnpm|yarn|bun|node|mise|nvm)([^[:alnum:]_]|$)'
toolchain_hooks=$(echo "$hook_commands" | grep -E "$toolchain_pattern")
if [ -n "$toolchain_hooks" ]; then
  echo "FAIL no hook runs the project toolchain: $toolchain_hooks"
  failures=$((failures + 1))
else
  echo "ok   no hook runs the project toolchain"
fi

if echo "$stop_commands" | grep -q 'Glass.aiff'; then
  echo "ok   Stop plays the Glass sound"
else
  echo "FAIL Stop plays the Glass sound: $stop_commands"
  failures=$((failures + 1))
fi

check_jq() {
  local label="$1" expr="$2"
  if jq -e "$expr" "$SETTINGS" >/dev/null; then
    echo "ok   $label"
  else
    echo "FAIL $label"
    failures=$((failures + 1))
  fi
}

check_jq "AskUserQuestion runs the ask-never hook" '[.hooks.PreToolUse[] | select(.matcher == "AskUserQuestion") | .hooks[].command] | any(contains("ask-never.sh"))'
check_jq "Opus is the default session model" '.model == "opus"'
check_jq "Opus compacts at about 250K" '.modelSettings["claude-opus-5-6"].autoCompactWindow == 250000'
check_jq "Fable uses its default effort" '[.effortLevel, (.modelSettings | to_entries[] | select(.key | startswith("claude-fable")) | .value.effortLevel)] | all(. == null)'
check_jq "Bash output is capped at about 8000 characters" '.env.BASH_MAX_OUTPUT_LENGTH == "8000"'
check_jq "artifact publishing permissions are allowed" '[.permissions.allow[] | select(startswith("mcp__claude-artifacts__"))] | length == 3'

[ "$failures" -eq 0 ] || exit 1
