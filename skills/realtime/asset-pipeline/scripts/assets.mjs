// Finds, fetches and records assets for any repo.
// Usage: node assets.mjs <command> [options]   (no arguments lists the commands)
// Paths come from the repo's adapter (.claude/creative.json): assets, assetManifest, credits.
// Scripted sources: kenney and quaternius (public Hugging Face GLB datasets, license per row) and
// polyfork (its API). Everything else, poly.pizza included, is manual import.
// Offline: --pack-dir <folder holding metadata.jsonl> stands in for a pack (used by tests).
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { assetsNeedingReview, cacheRoot, describeSecret, readAdapterPaths, readManifest, recordAsset, resolveSecret, writeCredits } from "./lib.mjs";

const HUGGING_FACE = "https://huggingface.co";
const POLYFORK = "https://polyfork.dev";
const PACK_OWNER = "codepawl";
const SHEET_COLUMNS = 6;
const SHEET_MAX_ITEMS = 24;
const THUMBNAIL_PIXELS = 200;
const SEARCH_PAGE_SIZE = 24;
const ROLES = ["character", "enemy", "weapon", "prop", "tile", "environment", "texture"];

const USAGE = `assets.mjs commands
  search <kenney|quaternius|owner/dataset> [words] [--kit k] [--animated] [--max-triangles n]
  sheet  <pack> [words] --out <png>               contact sheet of up to 24 thumbnails (needs ffmpeg)
  fetch  <pack>:<model id> --id <asset id> --role <role> [--replace]
  polyfork search [words] [--kit k] [--max-triangles n]
  polyfork fetch <asset id> --id <asset id> --role <role> [--replace]
  polyfork key                                    says where POLYFORK_API_KEY was found, never prints it
  import <file> --id <asset id> --license <text> --origin <url> [--role r] [--author a] [--title t] [--replace]
  credits                                         regenerates the credits file from the manifest
  report                                          lists assets that are neither CC0 nor CC BY
Options: --repo <dir> (default cwd), --assets, --manifest, --credits (override the adapter), --pack-dir <dir>`;

export function parseArgs(argv) {
  const positional = [];
  const options = {};
  const flags = ["replace", "animated"];
  for (let index = 0; index < argv.length; index++) {
    const name = argv[index].slice(2);
    if (!argv[index].startsWith("--")) positional.push(argv[index]);
    else if (flags.includes(name)) options[name] = true;
    else options[name] = argv[++index];
  }
  return { positional, options };
}

export function packDataset(pack) {
  return pack.includes("/") ? pack : `${PACK_OWNER}/${pack}-glb`;
}

export function commercialUseOf(license) {
  if (/^CC0|public domain/i.test(license)) return "yes";
  if (/NC/.test(license)) return "no";
  if (/^CC[- ]BY/i.test(license)) return "attribution-required";
  return "check-terms";
}

async function download(url, destination, headers = {}) {
  if (existsSync(destination)) return destination;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, Buffer.from(await response.arrayBuffer()));
  return destination;
}

function modelRows(metadataFile) {
  return readFileSync(metadataFile, "utf8")
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
    .filter((row) => row.kind === "model" && row.files?.web);
}

/** A pack is a folder with metadata.jsonl; remote packs are cached per dataset revision. */
async function openPack(pack, options) {
  if (options["pack-dir"]) {
    const root = resolve(options["pack-dir"]);
    return { name: pack, dataset: pack, revision: "local", models: modelRows(join(root, "metadata.jsonl")), file: async (relative) => join(root, relative) };
  }
  const dataset = packDataset(pack);
  const info = await (await fetch(`${HUGGING_FACE}/api/datasets/${dataset}`)).json();
  if (!info.sha) throw new Error(`dataset ${dataset} has no revision; check the pack name`);
  const base = `${HUGGING_FACE}/datasets/${dataset}/resolve/${info.sha}`;
  const folder = join(cacheRoot(), "packs", dataset.replace("/", "__"), info.sha);
  const metadata = await download(`${base}/metadata.jsonl`, join(folder, "metadata.jsonl"));
  return { name: pack, dataset, revision: info.sha, models: modelRows(metadata), file: (relative) => download(`${base}/${relative}`, join(folder, relative)) };
}

export function searchModels(models, { words = [], kit, animated, maxTriangles }) {
  return models.filter((model) => {
    const haystack = `${model.id} ${model.title} ${model.kit}`.toLowerCase();
    if (!words.every((word) => haystack.includes(word.toLowerCase()))) return false;
    if (kit && !model.id.startsWith(`${kit}/`)) return false;
    if (animated && !model.animated) return false;
    return maxTriangles === undefined || model.triangles <= maxTriangles;
  });
}

function describeModel(pack, model) {
  const clips = model.clips?.length ? `, clips: ${model.clips.join(" ")}` : "";
  return `${pack}:${model.id}  "${model.title}"  ${model.kit}, ${model.triangles} triangles, ${model.license}${clips}`;
}

function searchQuery(words, options) {
  const maxTriangles = options["max-triangles"] === undefined ? undefined : Number(options["max-triangles"]);
  return { words, kit: options.kit, animated: options.animated, maxTriangles };
}

/** Copies a cached file into the repo's assets folder and records the manifest entry. */
export function installAsset({ cachedFile, repoRoot, paths, id, role, kind = "model", extension = "glb", entry, replace }) {
  if (!id) throw new Error("--id is required");
  if (role && !ROLES.includes(role)) throw new Error(`--role must be one of ${ROLES.join(", ")}`);
  const relative = join(paths.assets, kind === "model" ? "models" : "images", `${id}.${extension}`);
  const manifestFile = join(repoRoot, paths.assetManifest);
  if (!replace && readManifest(manifestFile).assets.some((asset) => asset.id === id)) {
    throw new Error(`asset "${id}" is already in the manifest; pick another --id or pass --replace`);
  }
  mkdirSync(dirname(join(repoRoot, relative)), { recursive: true });
  copyFileSync(cachedFile, join(repoRoot, relative));
  return recordAsset(manifestFile, { id, path: relative, kind, role: role || "", ...entry, fetchedAt: new Date().toISOString() }, { replace });
}

async function writeSheet(pack, models, outputPath) {
  const shown = models.slice(0, SHEET_MAX_ITEMS);
  if (!shown.length) throw new Error("no models to show; widen the search");
  const work = join(cacheRoot(), "sheets", `${Date.now()}`);
  mkdirSync(work, { recursive: true });
  for (const [position, model] of shown.entries()) {
    const extension = model.thumbnail.slice(model.thumbnail.lastIndexOf("."));
    copyFileSync(await pack.file(model.thumbnail), join(work, `${String(position).padStart(2, "0")}${extension}`));
  }
  const rows = Math.ceil(shown.length / SHEET_COLUMNS);
  const size = THUMBNAIL_PIXELS;
  const filter = `scale=${size}:${size}:force_original_aspect_ratio=decrease,pad=${size}:${size}:(ow-iw)/2:(oh-ih)/2:color=white,tile=${SHEET_COLUMNS}x${rows}`;
  execFileSync("ffmpeg", ["-loglevel", "error", "-y", "-pattern_type", "glob", "-i", join(work, "*.*"), "-vf", filter, "-frames:v", "1", outputPath]);
  return shown.map((model, position) => `${position + 1}. ${describeModel(pack.name, model)}`);
}

async function polyforkRequest(path, key, query = {}) {
  const url = new URL(`${POLYFORK}${path}`);
  for (const [name, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(name, value);
  const response = await fetch(url, { headers: key ? { Authorization: `Bearer ${key}` } : {} });
  if (!response.ok) throw new Error(`polyfork answered ${response.status} for ${url.pathname}`);
  return response;
}

async function runPolyfork(rest, options, context) {
  const [action, ...args] = rest;
  const secret = resolveSecret("POLYFORK_API_KEY");
  if (action === "key") return context.log(describeSecret("POLYFORK_API_KEY", secret));
  secret.warnings.forEach((warning) => context.log(`warning: ${warning}`));
  if (!secret.value) {
    context.log(`${describeSecret("POLYFORK_API_KEY", secret).split("\n")[0]}. Continuing without a key: search and GLB download work anonymously.`);
  }
  if (action === "search") {
    const query = { q: args.join(" ") || undefined, kit: options.kit, max_triangles: options["max-triangles"], per_page: SEARCH_PAGE_SIZE };
    const body = await (await polyforkRequest("/api/assets", secret.value, query)).json();
    return (body.assets || body.items || []).forEach((asset) => context.log(`polyfork:${asset.id}  "${asset.name || asset.title || ""}"  ${asset.triangles ?? "?"} triangles, ${asset.license || "see page"}`));
  }
  if (action === "fetch") {
    const [assetId] = args;
    const meta = await (await polyforkRequest(`/api/assets/${assetId}`, secret.value)).json();
    const cachedFile = join(cacheRoot(), "polyfork", `${assetId}.glb`);
    if (!existsSync(cachedFile)) {
      mkdirSync(dirname(cachedFile), { recursive: true });
      writeFileSync(cachedFile, Buffer.from(await (await polyforkRequest(`/dl/${assetId}.glb`, secret.value)).arrayBuffer()));
    }
    const asset = meta.asset || meta;
    const entry = installAsset({
      cachedFile, ...context, id: options.id, role: options.role, replace: options.replace,
      entry: { source: "polyfork", sourceId: assetId, title: asset.name || asset.title || assetId, author: "Polyfork", origin: `${POLYFORK}/asset/${assetId}`, license: asset.license || "CC-BY-4.0", commercialUse: "yes", credit: asset.credit || "", cachedFrom: cachedFile },
    });
    return context.log(`recorded ${entry.id} (${entry.license}) at ${entry.path}`);
  }
  throw new Error("polyfork takes search, fetch or key");
}

export async function main(argv, log = console.log) {
  const { positional, options } = parseArgs(argv);
  const [command, ...rest] = positional;
  if (!command) return log(USAGE);
  const repoRoot = resolve(options.repo || process.cwd());
  const adapter = readAdapterPaths(repoRoot);
  const paths = { assets: options.assets || adapter.assets, assetManifest: options.manifest || adapter.assetManifest, credits: options.credits || adapter.credits };
  const context = { repoRoot, paths, log };

  if (command === "search" || command === "sheet") {
    const [packName, ...words] = rest;
    const pack = await openPack(packName, options);
    const found = searchModels(pack.models, searchQuery(words, options));
    if (command === "search") return found.slice(0, SEARCH_PAGE_SIZE * 2).forEach((model) => log(describeModel(packName, model)));
    return (await writeSheet(pack, found, resolve(options.out || "contact-sheet.png"))).forEach((line) => log(line));
  }
  if (command === "fetch") {
    const [reference] = rest;
    const split = reference.indexOf(":");
    const packName = reference.slice(0, split);
    const modelId = reference.slice(split + 1);
    const pack = await openPack(packName, options);
    const model = pack.models.find((candidate) => candidate.id === modelId);
    if (!model) throw new Error(`"${modelId}" is not a model in ${pack.dataset}; find one with search`);
    const cachedFile = await pack.file(model.files.web);
    const entry = installAsset({
      cachedFile, ...context, id: options.id, role: options.role, replace: options.replace,
      entry: { source: packName, sourceId: model.id, title: model.title, author: model.authors, origin: model.source_url, license: model.license, commercialUse: commercialUseOf(model.license), credit: `${model.title} by ${model.authors}`, pack: `${pack.dataset}@${pack.revision}`, cachedFrom: cachedFile },
    });
    log(`recorded ${entry.id} (${entry.license}) at ${entry.path}`);
    if (model.clips?.length) log(`clips: ${model.clips.join(", ")}`);
    return;
  }
  if (command === "polyfork") return runPolyfork(rest, options, context);
  if (command === "import") {
    const [file] = rest;
    if (!file || !existsSync(file)) throw new Error(`no such file: ${file}`);
    for (const required of ["id", "license", "origin"]) {
      if (!options[required]) throw new Error(`--${required} is required: an import records its license and origin`);
    }
    const extension = basename(file).split(".").pop();
    const cachedFile = join(cacheRoot(), "imports", `${options.id}.${extension}`);
    mkdirSync(dirname(cachedFile), { recursive: true });
    copyFileSync(file, cachedFile);
    const kind = /^(png|jpe?g|webp)$/i.test(extension) ? "image" : "model";
    const entry = installAsset({
      cachedFile, ...context, id: options.id, role: options.role, extension, kind, replace: options.replace,
      entry: { source: "manual", title: options.title || options.id, author: options.author || "", origin: options.origin, license: options.license, commercialUse: commercialUseOf(options.license), cachedFrom: cachedFile },
    });
    return log(`recorded ${entry.id} (${entry.license}) at ${entry.path}`);
  }
  if (command === "credits") {
    return log(`wrote ${paths.credits} with ${writeCredits(join(repoRoot, paths.assetManifest), join(repoRoot, paths.credits))} assets`);
  }
  if (command === "report") {
    const review = assetsNeedingReview(readManifest(join(repoRoot, paths.assetManifest)));
    if (!review.length) return log("every asset is CC0 or CC BY");
    return review.forEach((asset) => log(`${asset.id}: ${asset.license} (${asset.origin || "no origin"}) replace it or confirm its terms before a release`));
  }
  throw new Error(`unknown command ${command}\n${USAGE}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`error: ${error.message}`);
    process.exit(1);
  });
}
