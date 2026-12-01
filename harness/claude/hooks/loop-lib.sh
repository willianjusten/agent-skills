#!/bin/bash
# Shared helpers for the loop hooks (loop-stop.sh, ask-never.sh). Source it from the hook:
#   . "$(dirname "$0")/loop-lib.sh" 2>/dev/null || exit 0
# The hook fails open when this file is missing. Every function here returns non-zero
# instead of exiting, so the caller decides.

# loop_find_run <cwd>: walks up from <cwd> to the folder holding a .loop-active marker,
# never at or above $HOME. Sets run_dir and marker; returns 1 when there is no run.
loop_find_run() {
  local home_dir
  run_dir=$(cd "$1" && pwd -P) || return 1
  home_dir=$(cd "${HOME:-/}" 2>/dev/null && pwd -P)
  while [ ! -f "$run_dir/.loop-active" ]; do
    run_dir=$(dirname "$run_dir")
    if [ "$run_dir" = "/" ] || [ "$run_dir" = "$home_dir" ]; then return 1; fi
  done
  [ "$run_dir" = "$home_dir" ] && return 1
  marker="$run_dir/.loop-active"
}

# loop_log_path: sets log_path from the marker's "log" field (relative to the run folder
# or absolute); returns 1 when the marker names none.
loop_log_path() {
  log_path=$(jq -r '.log // empty' "$marker" 2>/dev/null)
  [ -n "$log_path" ] || return 1
  case "$log_path" in /*) ;; *) log_path="$run_dir/$log_path" ;; esac
}

# loop_header <name>: the value of a `Name: value` header line of $log_path.
loop_header() { sed -n "s/^$1:[[:space:]]*//p" "$log_path" | head -1; }

# loop_apply_answers: turns each `Answer: <text>` line under `## Open items` that is not
# yet marked `(applied)` into an unchecked direction at the end of `## Directions` (the
# answer, then `(answer to: <question>)`), and marks the line `(applied)`. Rewrites
# $log_path only when something changed. Always returns 0: a failure leaves the log as it was.
loop_apply_answers() {
  grep -q '^[[:space:]]*\(- \)\{0,1\}Answer:' "$log_path" 2>/dev/null || return 0
  local rewritten="$log_path.tmp"
  if awk '
    { lines[NR] = $0 }
    END {
      section = ""; question = ""; count = 0
      for (i = 1; i <= NR; i++) {
        if (lines[i] ~ /^## /) { section = lines[i]; continue }
        if (section != "## Open items") continue
        if (lines[i] ~ /^[[:space:]]*- Question:/) {
          question = lines[i]
          sub(/^[[:space:]]*- Question:[[:space:]]*/, "", question)
          sub(/[[:space:]]*Assumed:.*$/, "", question)
        } else if (lines[i] ~ /^[[:space:]]*(- )?Answer:[[:space:]]*[^[:space:]]/ && lines[i] !~ /\(applied\)[[:space:]]*$/) {
          answer = lines[i]
          sub(/^[[:space:]]*(- )?Answer:[[:space:]]*/, "", answer)
          count++
          added[count] = "- [ ] " answer (question != "" ? " (answer to: " question ")" : "")
          lines[i] = lines[i] " (applied)"
        }
      }
      if (count == 0) exit 1

      # Output, adding the new directions after the last non-blank line of ## Directions.
      outputs = 0; section = ""; placed = 0
      for (i = 1; i <= NR; i++) {
        if (lines[i] ~ /^## /) {
          if (section == "## Directions" && !placed) place()
          section = lines[i]
        }
        out[++outputs] = lines[i]
      }
      if (section == "## Directions" && !placed) place()
      if (!placed) exit 2
      for (i = 1; i <= outputs; i++) print out[i]
    }
    function place(  last, j, k) {
      last = outputs
      while (last > 0 && out[last] ~ /^[[:space:]]*$/) last--
      for (j = outputs; j > last; j--) held[j] = out[j]
      outputs = last
      for (k = 1; k <= count; k++) out[++outputs] = added[k]
      placed = 1
      restore_blanks(last)
    }
    function restore_blanks(last,  j) {
      for (j = last + 1; j in held; j++) { out[++outputs] = held[j]; delete held[j] }
    }
  ' "$log_path" >"$rewritten" 2>/dev/null; then
    mv "$rewritten" "$log_path"
  else
    rm -f "$rewritten"
  fi
  return 0
}
