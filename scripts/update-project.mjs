#!/usr/bin/env node
// Usage: node update-project.mjs <project-dir> [--apply] [--lang vi|en]
// Brings a project that has the kit (v1, v2 or v3) to this version. Without --apply it only shows what would change.
import { join, resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { apply, die, ensureVerifyConfig, hasKit, kitVersion, leftovers, openspecVersion, plan, readManifest, report } from "./kit-lib.mjs";

const USAGE = "Usage: node update-project.mjs <project-dir> [--apply] [--lang vi|en]";
let parsed;
try {
  parsed = parseArgs({ allowPositionals: true, options: { apply: { type: "boolean", default: false }, lang: { type: "string" } } });
} catch (e) {
  die(`${e.message}\n${USAGE}`);
}
if (parsed.positionals.length !== 1 || !["vi", "en", undefined].includes(parsed.values.lang)) die(USAGE);
const dest = resolve(parsed.positionals[0]);
if (!hasKit(dest)) die(`No project-kit found in ${dest}. Use init-project.mjs.`);

const manifest = readManifest(dest);
const lang = parsed.values.lang ?? manifest?.lang ?? guessLang();
const numbers = (v) => v.split(/[.-]/).slice(0, 3).map(Number);
const newer = numbers(manifest?.version ?? "0.0.0").map((n, i) => n - numbers(kitVersion)[i]).find(Boolean) ?? 0;
if (newer > 0) die(`The project has project-kit ${manifest.version}, newer than this copy (${kitVersion}). Pull the kit first.`);

console.log(`${dest}\nproject-kit ${manifest?.version ?? "v1/v2"} -> ${kitVersion}, lang=${lang}`);
const actions = plan(dest, lang);
report(actions, { diff: !parsed.values.apply });
if (!parsed.values.apply) {
  console.log("\nNothing was changed. Run again with --apply to do this.");
} else {
  apply(dest, lang, actions, openspecVersion() ?? manifest?.openspec ?? null);
  ensureVerifyConfig(dest);
  console.log("\nDone. Look at it with `git diff`, then run: node scripts/check-hooks.mjs && node scripts/verify.mjs");
}
const waiting = leftovers(dest, lang);
if (waiting.length) console.log(`\nStill to merge by hand (or ask Claude to), then delete:\n  ${waiting.join("\n  ")}`);

// v1 and v2 did not record the language.
function guessLang() {
  const file = join(dest, "openspec", "decisions", "README.md");
  return existsSync(file) && !/[ăđơưạ-ỹ]/i.test(readFileSync(file, "utf8")) ? "en" : "vi";
}
