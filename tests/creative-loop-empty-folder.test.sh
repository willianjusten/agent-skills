#!/bin/bash
# Tests for starting /creative-loop in an empty folder: scaffold-piece.sh copies a starter, writes the
# adapter and dry-runs its commands. Hermetic: temp HOME with a stub playwright in the tool cache, a stub npm.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
LOOP_DIR="$REPO_ROOT/skills/orchestration/creative-loop"
SCAFFOLD="$LOOP_DIR/scripts/scaffold-piece.sh"
. "$(dirname "$0")/lib.sh"

WORK=$(mktemp -d)
trap 'rm -rf "$WORK"' EXIT
# Resolve node before HOME changes: version managers key their shims off HOME.
NODE_DIR=$(dirname "$(node -p process.execPath)")
export HOME="$WORK/home"
mkdir -p "$HOME/.cache/piece-tools/node_modules/playwright" "$WORK/bin"

# Stub playwright: every screenshot writes a small file, no browser, no network.
echo '{"name":"piece-tools","private":true}' > "$HOME/.cache/piece-tools/package.json"
cat > "$HOME/.cache/piece-tools/node_modules/playwright/package.json" <<'JSON'
{"name":"playwright","version":"0.0.0","main":"index.js"}
JSON
cat > "$HOME/.cache/piece-tools/node_modules/playwright/index.js" <<'JS'
const fs = require("node:fs");
const tab = { on() {}, goto: async () => {}, waitForSelector: async () => {}, waitForTimeout: async () => {}, screenshot: async ({ path }) => fs.writeFileSync(path, "png") };
exports.chromium = { launch: async () => ({ newContext: async () => ({ newPage: async () => tab, close: async () => {} }), close: async () => {} }) };
JS

# Stub npm: view answers a version, install makes node_modules, `run dev` serves on the given port, other scripts pass.
cat > "$WORK/bin/npm" <<'SH'
#!/bin/bash
case "$1" in
  view) echo 9.8.7; exit 0 ;;
  install) mkdir -p node_modules; exit 0 ;;
  run)
    if [ "$2" = dev ]; then
      port="${@: -1}"
      exec node -e 'require("http").createServer((q,r)=>r.end("ok")).listen(Number(process.argv[1]),"127.0.0.1")' "$port"
    fi
    exit 0 ;;
esac
exit 0
SH
chmod +x "$WORK/bin/npm"
export PATH="$WORK/bin:$NODE_DIR:$PATH"

[ -x "$SCAFFOLD" ] && pass "scaffold-piece.sh exists and is executable" || { fail "scaffold-piece.sh exists and is executable"; exit 1; }

run_scaffold() { # <starter> <folder> [extra args]
  local starter="$1" folder="$2"; shift 2
  mkdir -p "$folder"
  printf '# Brief\n' > "$folder/BRIEF.md"
  (cd "$folder" && bash "$SCAFFOLD" --starter "$starter" --profile experiment --stack three-webgpu --brief BRIEF.md "$@" 2>&1)
}

# single-html: no package.json, adapter written, shot ran from the shared tool cache
SINGLE="$WORK/single"
output=$(run_scaffold single-html "$SINGLE" --port 5291); status=$?
[ "$status" -eq 0 ] && pass "single-html scaffold and dry run succeed" || fail "single-html scaffold and dry run succeed" "$output"
[ -f "$SINGLE/index.html" ] && [ -f "$SINGLE/shot.mjs" ] && pass "single-html starter copied" || fail "single-html starter copied"
[ ! -e "$SINGLE/package.json" ] && pass "single-html has no package.json" || fail "single-html has no package.json"
jq -e '.profile == "experiment" and .stack == "three-webgpu" and .brief == "BRIEF.md" and .scaffold == null and .out == ".loop"' "$SINGLE/.claude/creative.json" >/dev/null \
  && pass "single-html adapter fields" || fail "single-html adapter fields"
for adapter_field in dev shot check verify record directions; do
  jq -e --arg f "$adapter_field" '.[$f] != null' "$SINGLE/.claude/creative.json" >/dev/null && pass "single-html adapter has $adapter_field" || fail "single-html adapter has $adapter_field"
done
[ -n "$(ls "$SINGLE"/.loop/shots/*.png 2>/dev/null)" ] && pass "dry run wrote a shot" || fail "dry run wrote a shot" "$output"
grep -qx '.loop' "$SINGLE/.gitignore" && pass "out folder ignored" || fail "out folder ignored"
[ -d "$SINGLE/.git" ] && pass "folder is a repo" || fail "folder is a repo"

# vite-piece: install, check and a shot against the dev server
VITE="$WORK/vite"
output=$(run_scaffold vite-piece "$VITE" --port 5292); status=$?
[ "$status" -eq 0 ] && pass "vite scaffold and dry run succeed" || fail "vite scaffold and dry run succeed" "$output"
[ -f "$VITE/package.json" ] && [ -f "$VITE/src/main.ts" ] && pass "vite starter copied" || fail "vite starter copied"
[ -d "$VITE/node_modules" ] && pass "vite deps installed" || fail "vite deps installed"
jq -e '.dev.url == "http://localhost:5292" and (.dev.command | test("5292")) and .install != null' "$VITE/.claude/creative.json" >/dev/null \
  && pass "vite adapter uses the port" || fail "vite adapter uses the port"
[ -n "$(ls "$VITE"/.loop/shots/*.png 2>/dev/null)" ] && pass "vite dry run wrote a shot" || fail "vite dry run wrote a shot" "$output"
sleep 0.5
curl -s -m 1 http://127.0.0.1:5292 >/dev/null && fail "dev server stopped after the dry run" || pass "dev server stopped after the dry run"

# A folder that already has a project is refused, nothing overwritten
BUSY="$WORK/busy"
mkdir -p "$BUSY"; echo '{"name":"mine"}' > "$BUSY/package.json"
(cd "$BUSY" && bash "$SCAFFOLD" --starter vite-piece --profile experiment --brief BRIEF.md --skip-dry-run >/dev/null 2>&1); status=$?
[ "$status" -ne 0 ] && pass "refuses a folder with a project" || fail "refuses a folder with a project"
[ "$(cat "$BUSY/package.json")" = '{"name":"mine"}' ] && pass "existing files untouched" || fail "existing files untouched"

# Unknown starter
mkdir -p "$WORK/odd"
(cd "$WORK/odd" && bash "$SCAFFOLD" --starter nope --profile game --brief BRIEF.md >/dev/null 2>&1); status=$?
[ "$status" -ne 0 ] && pass "refuses an unknown starter" || fail "refuses an unknown starter"

# The loop and setup-creative wire it in
LOOP="$LOOP_DIR/SKILL.md"
grep -q 'scaffold-piece.sh' "$LOOP" && pass "creative-loop runs scaffold-piece.sh" || fail "creative-loop runs scaffold-piece.sh"
grep -qi 'empty folder' "$LOOP_DIR/references/adapter.md" && pass "adapter lookup covers an empty folder" || fail "adapter lookup covers an empty folder"
grep -qi 'existing repo' "$REPO_ROOT/skills/orchestration/setup-creative/SKILL.md" && pass "setup-creative keeps existing repos" || fail "setup-creative keeps existing repos"

[ "$failures" -eq 0 ] || exit 1
