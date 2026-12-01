// Shared helpers for the asset scripts: the home cache, the private secrets file, the manifest
// and the generated credits file. No network and no dependencies, so tests run offline.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const GROUP_OR_WORLD_BITS = 0o077;

export function cacheRoot(env = process.env) {
  return env.CREATIVE_ASSET_CACHE || join(env.HOME || homedir(), ".cache", "creative-assets");
}

export function secretsFile(env = process.env) {
  return join(env.HOME || homedir(), ".config", "creative", "env");
}

/** The value of `name` from the environment, else from the private home file; never from a repo's .env. */
export function resolveSecret(name, env = process.env) {
  const warnings = [];
  if (env[name]) return { value: env[name], from: "environment", warnings };
  const file = secretsFile(env);
  if (!existsSync(file)) return { value: "", from: "missing", warnings };
  if (statSync(file).mode & GROUP_OR_WORLD_BITS) {
    warnings.push(`${file} is readable by other users; run: chmod 600 ${file}`);
  }
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && match[1] === name && match[2].trim()) {
      return { value: match[2].trim().replace(/^["']|["']$/g, ""), from: "file", warnings };
    }
  }
  return { value: "", from: "missing", warnings };
}

export function describeSecret(name, secret, env = process.env) {
  const where =
    secret.from === "missing"
      ? `${name} is missing: set it in the environment or add a ${name}=<value> line to ${secretsFile(env)}`
      : `${name} found in the ${secret.from}`;
  return [where, ...secret.warnings.map((warning) => `warning: ${warning}`)].join("\n");
}

/** Adapter paths from `.claude/creative.json`, falling back to the old name; flags override them. */
export function readAdapterPaths(repoRoot) {
  for (const name of ["creative.json", "creative-loop.json"]) {
    const file = join(repoRoot, ".claude", name);
    if (existsSync(file)) {
      const adapter = JSON.parse(readFileSync(file, "utf8"));
      const assets = adapter.assets || "public/assets";
      return { assets, assetManifest: adapter.assetManifest || join(assets, "manifest.json"), credits: adapter.credits || "CREDITS.md" };
    }
  }
  return { assets: "public/assets", assetManifest: "public/assets/manifest.json", credits: "CREDITS.md" };
}

export function readManifest(file) {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { assets: [] };
}

export function recordAsset(file, entry, { replace = false } = {}) {
  const manifest = readManifest(file);
  const existing = manifest.assets.findIndex((asset) => asset.id === entry.id);
  if (existing >= 0 && !replace) throw new Error(`asset "${entry.id}" is already in the manifest; pick another --id or pass --replace`);
  if (existing >= 0) manifest.assets[existing] = entry;
  else manifest.assets.push(entry);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  return entry;
}

/** CC0 and CC BY need no follow-up; everything else is listed in the hand-off to replace before release. */
export function licenseTier(license) {
  if (/^CC0|public domain/i.test(license)) return "cc0";
  if (/^CC[- ]BY([- ]\d|$)/i.test(license)) return "cc-by";
  return "other";
}

export function assetsNeedingReview(manifest) {
  return manifest.assets.filter((asset) => licenseTier(asset.license) === "other");
}

export function renderCredits(manifest) {
  const lines = ["# Credits", "", "Generated from the asset manifest; do not edit by hand.", ""];
  const sorted = [...manifest.assets].sort((first, second) => first.id.localeCompare(second.id));
  for (const asset of sorted) {
    const byline = asset.author ? ` by ${asset.author}` : "";
    const link = asset.origin ? `, ${asset.origin}` : "";
    const note = licenseTier(asset.license) === "cc0" ? " (credit optional)" : "";
    lines.push(`- ${asset.title || asset.id}${byline}${link}. License: ${asset.license}${note}. Used as \`${asset.path}\`.`);
  }
  return `${lines.join("\n")}\n`;
}

export function writeCredits(manifestFile, creditsFile) {
  const manifest = readManifest(manifestFile);
  mkdirSync(dirname(creditsFile), { recursive: true });
  writeFileSync(creditsFile, renderCredits(manifest));
  return manifest.assets.length;
}
