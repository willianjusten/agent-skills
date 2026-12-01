#!/bin/bash
# Prints the worktree and branch plan for attempts mode, one line per attempt, and creates nothing.
# Usage: plan-attempts.sh --repo <path> --app <name> --attempts <1..3> [--run-id <id>]
# Line:  attempt <letter> branch=loop/<app>-<run-id>-<letter> worktree=<repo-parent>/<repo-dir>-<app>-<run-id>-<letter>
# --lab is the old name of --repo. Names carry the run id and the attempt letter, so attempts and runs never collide.
# Refuses a branch or a path that already exists. PLAN_NOW fixes the clock for the default run id.
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

repo="" app="" attempts="" run_id=""
while [ $# -gt 0 ]; do
  case "$1" in
    --repo|--lab) option_value "$1" $#; repo="$2"; shift 2 ;;
    --app) option_value --app $#; app="$2"; shift 2 ;;
    --attempts) option_value --attempts $#; attempts="$2"; shift 2 ;;
    --run-id) option_value --run-id $#; run_id="$2"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
[[ "$attempts" =~ ^[1-$MAX_ATTEMPTS]$ ]] || { echo "--attempts must be between 1 and $MAX_ATTEMPTS" >&2; exit 2; }
[ -n "$app" ] || { echo "--app is required" >&2; exit 2; }
git -C "$repo" rev-parse --show-toplevel >/dev/null 2>&1 || { echo "--repo must be a git checkout" >&2; exit 2; }
repo_root="$(cd "$repo" && git rev-parse --show-toplevel)"
if [ -z "$run_id" ]; then
  now_epoch="${PLAN_NOW:-$(date -u +%s)}"
  run_id="$(format_utc "$now_epoch" %m%d%H%M%S)"
fi
case "$run_id" in *[!a-zA-Z0-9]* | "") echo "--run-id must be letters and digits" >&2; exit 2 ;; esac

repo_parent="$(dirname "$repo_root")"
repo_name="$(basename "$repo_root")"
status=0
for index in $(seq 1 "$attempts"); do
  letter="$(attempt_letter "$index")"
  branch="loop/$app-$run_id-$letter"
  worktree="$repo_parent/$repo_name-$app-$run_id-$letter"
  if git -C "$repo_root" show-ref --verify --quiet "refs/heads/$branch"; then
    echo "branch already exists: $branch" >&2; status=1
  fi
  if [ -e "$worktree" ]; then
    echo "path already exists: $worktree" >&2; status=1
  fi
  echo "attempt $letter branch=$branch worktree=$worktree"
done
exit "$status"
