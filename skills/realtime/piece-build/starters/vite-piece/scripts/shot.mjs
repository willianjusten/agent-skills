// Screenshots a piece at chosen seconds of its demo and prints one image path per line.
// Usage: node shot.mjs (--url <page> | --file <index.html>) [--times "0,2,5"] [--sizes 1280x720]
//        [--ready "[data-ready=true]"] [--out .loop/shots]
//        [--views "front=pose=1,top=pose=2"] [--sheet] [--strip "0,0.5,1,1.5"]
// --views names the review views as name=<query string>, comma separated; each is shot at every time and size.
// --sheet joins every shot of the run into one contact sheet, <out>/sheet.png, each cell labelled.
// --strip shoots the first view at those demo seconds (a stepped clock: the page never waits in real
// time) and joins the frames in one row, <out>/strip.png.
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
const SHEET_CELL_WIDTH = 640;
const SHEET_COLUMNS = 3;
const STRIP_CELL_WIDTH = 320;
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };

function readOptions(argv) {
  const options = { times: "0", sizes: "1280x720", ready: "[data-ready=true]", out: ".loop/shots", views: "", sheet: false, strip: "" };
  for (let index = 0; index < argv.length; index += 1) {
    const name = argv[index].replace(/^--/, "");
    if (!(name in options) && name !== "url" && name !== "file") throw new Error(`unknown option ${argv[index]}`);
    if (name === "sheet") options.sheet = true;
    else options[name] = argv[(index += 1)] ?? "";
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

// Views are "name=query" pairs; no views means one unnamed view with no extra query.
function readViews(text) {
  if (!text) return [{ name: "", query: "" }];
  return text.split(",").map((pair) => {
    const cut = pair.indexOf("=");
    return { name: pair.slice(0, cut).trim(), query: pair.slice(cut + 1).trim() };
  });
}

// Joins labelled images into one grid image with a throwaway page, so no image library is needed.
async function joinImages(browser, entries, outFile, columns, cellWidth) {
  const cells = entries
    .map(({ file, label }) => `<figure><img src="data:image/png;base64,${readFileSync(file).toString("base64")}"><figcaption>${label}</figcaption></figure>`)
    .join("");
  const page = await browser.newPage({ viewport: { width: columns * cellWidth, height: 100 } });
  await page.setContent(
    `<style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat(${columns},${cellWidth}px)}figure{margin:0}img{width:${cellWidth}px;display:block}figcaption{font:12px monospace;color:#eee;padding:2px 6px}</style>${cells}`,
  );
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  await page.screenshot({ path: outFile, fullPage: true });
  await page.close();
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
  const views = readViews(options.views);
  const shots = [];

  async function shoot(seconds, width, height, view, label) {
    const context = await browser.newContext({ viewport: { width, height } });
    const tab = await context.newPage();
    const problems = [];
    tab.on("pageerror", (error) => problems.push(String(error)));
    tab.on("console", (message) => message.type() === "error" && problems.push(message.text()));
    const url = new URL(base);
    new URLSearchParams(view.query).forEach((value, key) => url.searchParams.set(key, value));
    url.searchParams.set("demo", "1");
    url.searchParams.set("t", seconds);
    await tab.goto(url.toString());
    await tab.waitForSelector(options.ready, { timeout: READY_TIMEOUT_MS }).catch(() => problems.push(`never ready: ${options.ready}`));
    await tab.waitForTimeout(SETTLE_MS);
    const file = join(options.out, `${label}.png`);
    await tab.screenshot({ path: file });
    await context.close();
    problems.forEach((problem) => failures.push(`${file}: ${problem}`));
    return file;
  }

  for (const view of views) {
    for (const seconds of times) {
      for (const [width, height] of sizes) {
        const label = `${view.name ? `${view.name}-` : ""}t${seconds}-${width}x${height}`;
        const file = await shoot(seconds, width, height, view, label);
        shots.push({ file, label });
        console.log(file);
      }
    }
  }
  if (options.sheet) {
    const sheet = join(options.out, "sheet.png");
    await joinImages(browser, shots, sheet, Math.min(SHEET_COLUMNS, shots.length), SHEET_CELL_WIDTH);
    console.log(sheet);
  }
  if (options.strip) {
    const [width, height] = sizes[0];
    const frames = [];
    for (const seconds of options.strip.split(",").map((value) => value.trim())) {
      const label = `strip-t${seconds}`;
      frames.push({ file: await shoot(seconds, width, height, views[0], label), label: `t=${seconds}s` });
    }
    const strip = join(options.out, "strip.png");
    await joinImages(browser, frames, strip, frames.length, STRIP_CELL_WIDTH);
    console.log(strip);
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
