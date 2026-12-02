#!/bin/bash
# Starts a piece in an empty folder: copies a piece-build starter, writes .claude/creative.json, ignores the
# out folder, makes the folder a git repo (no commit), then dry-runs the adapter's commands.
#
# Usage: scaffold-piece.sh --starter vite-piece|single-html --profile game|experiment|site --brief <path>
#          [--stack <name>] [--port 5173] [--starters <dir>] [--skip-dry-run]
# Run it from the folder to fill. The folder may hold only a brief or pitch file and a .git folder.
# Exits 1 on a refused folder, an unknown starter, or a dry-run command that fails.
set -euo pipefail

starter="" profile="" brief="" stack="" port=5173 skip_dry_run=0
script_dir=$(cd "$(dirname "$0")" && pwd -P)
starters_dir="$script_dir/../../../realtime/piece-build/starters"

while [ $# -gt 0 ]; do
  case "$1" in
    --starter) starter="$2"; shift 2 ;;
    --profile) profile="$2"; shift 2 ;;
    --brief) brief="$2"; shift 2 ;;
    --stack) stack="$2"; shift 2 ;;
    --port) port="$2"; shift 2 ;;
    --starters) starters_dir="$2"; shift 2 ;;
    --skip-dry-run) skip_dry_run=1; shift ;;
    *) echo "unknown option $1" >&2; exit 1 ;;
  esac
done

[ -n "$starter" ] && [ -n "$profile" ] && [ -n "$brief" ] || { echo "--starter, --profile and --brief are required" >&2; exit 1; }
[ -d "$starters_dir/$starter" ] || { echo "unknown starter '$starter' (looked in $starters_dir)" >&2; exit 1; }
case "$profile" in game | experiment | site) ;; *) echo "profile must be game, experiment or site" >&2; exit 1 ;; esac

# Empty means: no entry other than .git, .claude, the brief and pitch files
unexpected=$(find . -mindepth 1 -maxdepth 1 ! -name .git ! -name .claude ! -name BRIEF.md ! -name PITCH.md ! -name "$(basename "$brief")" | head -3)
if [ -n "$unexpected" ]; then
  echo "refusing: this folder already has files ($(echo "$unexpected" | tr '\n' ' ')). Use /setup-creative for an existing repo." >&2
  exit 1
fi
[ ! -e .claude/creative.json ] || { echo "refusing: .claude/creative.json exists; the folder is already set up" >&2; exit 1; }

copy_starter="$starters_dir/../scripts/copy-starter.sh"
# Resolves the latest stable versions as it copies (needs the npm registry).
bash "$copy_starter" "$starter" . --starters "$starters_dir"

url="http://localhost:$port"
if [ "$starter" = single-html ]; then
  install=null
  dev=$(jq -n --arg command "python3 -m http.server $port" --arg url "$url" '{command: $command, url: $url}')
  shot='node shot.mjs --url {url} --times 0,2,5 --out .loop/shots'
  check='node shot.mjs --url {url} --times 0 --out .loop/check'
  check_slow=""
  verify="$check"
  record='node shot.mjs --url {url} --times 0,2,5,10 --out .loop/record'
else
  install=$(jq -n '"npm install"')
  dev=$(jq -n --arg command "npm run dev -- --port $port" --arg url "$url" '{command: $command, url: $url}')
  shot='node scripts/shot.mjs --url {url} --times 0,2,5 --out .loop/shots'
  check='npm run typecheck'
  check_slow='npm run build'
  verify='npm run build'
  record='node scripts/shot.mjs --url {url} --times 0,2,5,10 --out .loop/record'
fi

mkdir -p .claude
jq -n \
  --arg profile "$profile" --arg brief "$brief" --arg stack "$stack" \
  --argjson install "$install" --argjson dev "$dev" \
  --arg shot "$shot" --arg check "$check" --arg verify "$verify" --arg record "$record" \
  --arg checkSlow "$check_slow" \
  '{profile: $profile, brief: $brief, directions: {source: "brief"}, install: $install, scaffold: null,
    dev: $dev, shot: $shot, check: $check, verify: $verify, record: $record, out: ".loop"}
   + (if $checkSlow != "" then {checkSlow: $checkSlow} else {} end)
   + (if $stack != "" then {stack: $stack} else {} end)' > .claude/creative.json

touch .gitignore
for ignored in .loop node_modules dist; do grep -qx "$ignored" .gitignore || echo "$ignored" >> .gitignore; done
[ -d .git ] || git init -q -b main
echo "scaffolded $starter, adapter at .claude/creative.json"

[ "$skip_dry_run" -eq 0 ] || exit 0

# Dry run: install, start the dev server, run check, shot and record once, stop the server.
run_adapter_command() { # <field>
  local command
  command=$(jq -r --arg f "$1" '.[$f] // empty' .claude/creative.json)
  [ -n "$command" ] || return 0
  echo "dry run $1: ${command//\{url\}/$url}"
  bash -c "${command//\{url\}/$url}"
}

[ "$install" = null ] || run_adapter_command install
dev_pid=""
trap '[ -z "$dev_pid" ] || kill "$dev_pid" 2>/dev/null || true' EXIT
dev_command=$(jq -r '.dev.command' .claude/creative.json)
bash -c "exec $dev_command" >/dev/null 2>&1 &
dev_pid=$!
for _ in $(seq 1 60); do
  curl -s -m 1 -o /dev/null "$url" && break
  sleep 0.5
done
curl -s -m 1 -o /dev/null "$url" || { echo "dev server never answered at $url" >&2; exit 1; }

for command_name in check shot checkSlow record; do run_adapter_command "$command_name"; done
echo "dry run green"
