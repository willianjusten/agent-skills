#!/bin/bash
# The shot script of the piece-build starters joins the contract's review views into one contact
# sheet and a stepped-clock recording into one strip. Runs against a fixture page, so it needs
# only Playwright and Chromium from the tool cache; it skips when they are not installed.

REPO_ROOT=$(cd "$(dirname "$0")/.." && pwd)
STARTERS="$REPO_ROOT/skills/realtime/piece-build/starters"
. "$(dirname "$0")/lib.sh"

cmp -s "$STARTERS/single-html/shot.mjs" "$STARTERS/vite-piece/scripts/shot.mjs" && pass "both starters ship the same shot script" || fail "both starters ship the same shot script"

if [ ! -d "$HOME/.cache/piece-tools/node_modules/playwright" ] || ! command -v node >/dev/null 2>&1; then
  echo "skip shot sheet run: Playwright is not in the tool cache"
  [ "$failures" -eq 0 ] || exit 1
  exit 0
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cat >"$work/page.html" <<'HTML'
<!doctype html>
<html><body>
<script>
  const query = new URLSearchParams(location.search);
  document.body.style.cssText = `margin:0;height:100vh;background:hsl(${query.get("hue") || 0} 70% 50%)`;
  document.body.textContent = `t=${query.get("t")} pose=${query.get("pose")}`;
  document.documentElement.dataset.ready = "true";
</script>
</body></html>
HTML

# png_width <file>: the width field of the PNG header
png_width() { python3 -c "import struct,sys; print(struct.unpack('>I', open(sys.argv[1],'rb').read()[16:20])[0])" "$1"; }

out="$work/shots"
printed=$(cd "$work" && node "$STARTERS/single-html/shot.mjs" --file page.html --sizes 640x360 --times 0 \
  --views "front=pose=1&hue=10,side=pose=2&hue=200" --sheet --strip "0,0.5,1" --out "$out" 2>&1)
status=$?
[ "$status" -eq 0 ] && pass "shot exits 0 on a clean page" || fail "shot exits 0 on a clean page" "$printed"
[ -f "$out/front-t0-640x360.png" ] && [ -f "$out/side-t0-640x360.png" ] && pass "one shot per view" || fail "one shot per view" "$printed"
[ -f "$out/sheet.png" ] && [ "$(png_width "$out/sheet.png")" = 1280 ] && pass "the sheet puts both views side by side" || fail "the sheet puts both views side by side" "$printed"
[ -f "$out/strip.png" ] && [ "$(png_width "$out/strip.png")" = 960 ] && pass "the strip is one row of three frames" || fail "the strip is one row of three frames" "$printed"
grep -q 'sheet.png' <<<"$printed" && grep -q 'strip.png' <<<"$printed" && pass "the sheet and strip paths are printed" || fail "the sheet and strip paths are printed" "$printed"

[ "$failures" -eq 0 ] || exit 1
