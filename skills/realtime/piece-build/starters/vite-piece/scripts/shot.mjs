// Screenshots a piece at chosen seconds of its demo and prints one image path per line.
// Usage: node shot.mjs (--url <page> | --file <index.html>) [--times "0,2,5"] [--sizes 1280x720]
//        [--ready "[data-ready=true]"] [--out .loop/shots]
// Each shot opens <page>?demo=1&t=<seconds>: demo mode freezes the clock there, so two runs match.
// --file serves the file's folder on a local port, which a page with modules or an import map needs.
// Exits 1 on a page error, a console error, or a page that never shows the --ready selector.
// Playwright comes from the folder you run in; if it is not there, from a tool cache in the home
// folder (installed once, shared by every piece), so a folder with no package.json still works.
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";

const READY_TIMEOUT_MS = 30000;
const SETTLE_MS = 300; // after the ready signal, for a last frame to reach the screen
const TOOL_CACHE = join(homedir(), ".cache", "piece-tools");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };

function readOptions(argv) {
  const options = { times: "0", sizes: "1280x720", ready: "[data-ready=true]", out: ".loop/shots" };
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index].replace(/^--/, "");
    if (!(name in options) && name !== "url" && name !== "file") throw new Error(`unknown option ${argv[index]}`);
    options[name] = argv[index + 1] ?? "";
  }
  if (!options.url && !options.file) throw new Error("--url or --file is required");
  return options;
}

function loadPlaywright() {
  const fromHere = createRequire(join(process.cwd(), "noop.js"));
  try {
    return fromHere("playwright");
  } catch {
    mkdirSync(TOOL_CACHE, { recursive: true });
    const manifest = join(TOOL_CACHE, "package.json");
    if (!existsSync(manifest)) writeFileSync(manifest, JSON.stringify({ name: "piece-tools", private: true }));
    const fromCache = createRequire(manifest);
    try {
      return fromCache("playwright");
    } catch {
      console.error(`installing playwright into ${TOOL_CACHE} (once)`);
      execFileSync("npm", ["install", "--no-audit", "--no-fund", "playwright"], { cwd: TOOL_CACHE, stdio: "inherit" });
      execFileSync("npx", ["playwright", "install", "chromium"], { cwd: TOOL_CACHE, stdio: "inherit" });
      return fromCache("playwright");
    }
  }
}

function serveFolder(folder) {
  const server = createServer((request, response) => {
    const path = new URL(request.url, "http://local").pathname;
    const file = join(folder, path === "/" ? "index.html" : decodeURIComponent(path));
    if (!file.startsWith(folder) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": MIME[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

async function main() {
  const options = readOptions(process.argv.slice(2));
  const { chromium } = loadPlaywright();
  let server = null;
  let base = options.url;
  if (options.file) {
    const file = resolve(options.file);
    server = await serveFolder(dirname(file));
    base = `http://127.0.0.1:${server.address().port}/${file.slice(dirname(file).length + 1)}`;
  }
  const times = options.times.split(",").map((seconds) => seconds.trim());
  const sizes = options.sizes.split(",").map((size) => size.split("x").map(Number));
  mkdirSync(options.out, { recursive: true });

  // SwiftShader gives headless Chromium a software GL, so WebGPURenderer falls back to WebGL 2 without a GPU.
  const browser = await chromium.launch({ headless: true, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const failures = [];
  for (const seconds of times) {
    for (const [width, height] of sizes) {
      const tab = await (await browser.newContext({ viewport: { width, height } })).newPage();
      const problems = [];
      tab.on("pageerror", (error) => problems.push(String(error)));
      tab.on("console", (message) => message.type() === "error" && problems.push(message.text()));
      const url = new URL(base);
      url.searchParams.set("demo", "1");
      url.searchParams.set("t", seconds);
      await tab.goto(url.toString());
      await tab.waitForSelector(options.ready, { timeout: READY_TIMEOUT_MS }).catch(() => problems.push(`never ready: ${options.ready}`));
      await tab.waitForTimeout(SETTLE_MS);
      const file = join(options.out, `t${seconds}-${width}x${height}.png`);
      await tab.screenshot({ path: file });
      console.log(file);
      problems.forEach((problem) => failures.push(`${file}: ${problem}`));
    }
  }
  await browser.close();
  server?.close();
  failures.forEach((failure) => console.error(`FAIL ${failure}`));
  process.exit(failures.length ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
