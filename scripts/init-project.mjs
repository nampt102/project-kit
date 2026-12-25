#!/usr/bin/env node
// Usage: node init-project.mjs <project-dir> [--lang vi|en] [--tools claude,codex,cursor,agents]
// Installs the kit into a new or existing project, runs `openspec init`, and points openspec/config.yaml at the
// project memory files. Files that already exist are kept. For a project that has the kit: update-project.mjs.
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { OPENSPEC_TESTED, apply, die, ensureVerifyConfig, hasKit, kitVersion, openspec, openspecVersion, plan, report } from "./kit-lib.mjs";

const USAGE = "Usage: node init-project.mjs <project-dir> [--lang vi|en] [--tools claude,codex,cursor,agents]";
let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: { lang: { type: "string", default: "vi" }, tools: { type: "string", default: "claude,codex,cursor,agents" } },
  });
} catch (e) {
  die(`${e.message}\n${USAGE}`);
}
const { lang, tools } = parsed.values;
// `tools` reaches a shell below, so only plain tool IDs are accepted.
if (parsed.positionals.length !== 1 || !["vi", "en"].includes(lang) || !/^[a-z0-9,-]+$/.test(tools)) die(USAGE);
const dest = resolve(parsed.positionals[0]);
if (hasKit(dest)) die(`This project already has the kit. Run: node scripts/update-project.mjs "${dest}"`);

// Check the tool before writing anything.
const version = openspecVersion();
if (!version) die(`openspec not found. Install it: npm i -g @fission-ai/openspec@${OPENSPEC_TESTED}`);

mkdirSync(dest, { recursive: true });
const actions = plan(dest, lang);
apply(dest, lang, actions, version);

const initArgs = ["init", ".", "--tools", tools, "--language", lang, "--no-animation"];
// OpenSpec 2.1+ installs skills in the user's home by default; teammates would not get them from git.
// 2.0 and older always install into the project and do not know --scope.
const [major, minor] = version.split(".").map(Number);
if (major > 2 || (major === 2 && minor >= 1)) initArgs.push("--scope", "project");
const init = openspec(initArgs, { cwd: dest, stdio: "inherit" });
if (init.status !== 0) die("openspec init failed (see the message above). Fix it, then run `openspec init` in the project by hand.", init.status ?? 1);

// OpenSpec 2.x links .claude/skills to .agents/skills. Committed symlinks break on Windows clones: use real copies.
const claudeSkills = join(dest, ".claude", "skills");
for (const name of readdirSync(claudeSkills)) {
  const link = join(claudeSkills, name);
  if (!lstatSync(link).isSymbolicLink()) continue;
  const source = realpathSync(link);
  try {
    unlinkSync(link);
  } catch {
    rmSync(link); // some Windows junctions refuse unlink
  }
  cpSync(source, link, { recursive: true });
}

const cfg = join(dest, "openspec", "config.yaml");
const pointer =
  lang === "vi"
    ? "  Bộ nhớ dự án nằm trong repo: đọc openspec/status.md đầu tiên, rồi openspec/kb/ và openspec/decisions/. Quy trình bắt đầu/kết thúc phiên ở AGENTS.md."
    : "  Project memory lives in the repo: read openspec/status.md first, then openspec/kb/ and openspec/decisions/. Session start/end protocol is in AGENTS.md.";
if (existsSync(cfg)) {
  const text = readFileSync(cfg, "utf8");
  if (!text.includes("openspec/status.md")) {
    const next = text.replace(/^context: \|\r?\n/m, (m) => `${m}${pointer}\n`);
    if (next === text) console.warn(`Could not add the memory pointer to ${cfg}; add it under "context: |" by hand:\n${pointer}`);
    else writeFileSync(cfg, next);
  }
}
ensureVerifyConfig(dest);

report(actions.filter((a) => a.action !== "add"));
console.log(`\nDone: ${dest} (project-kit ${kitVersion}, lang=${lang}, openspec ${version}).`);
console.log("Next: fill openspec/status.md and the project context in openspec/config.yaml.");
console.log("Then run in the project: node scripts/check-hooks.mjs && node scripts/verify.mjs");
