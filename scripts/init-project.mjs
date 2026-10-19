#!/usr/bin/env node
// Usage: node init-project.mjs <target-dir> [--lang vi|en] [--tools claude,codex,cursor,agents]
// Copies the kit template into <target-dir> (never overwrites), installs the project-sync skill,
// runs `openspec init`, and points openspec/config.yaml at the project memory files.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const kit = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const target = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const lang = opt("lang", "vi");
const tools = opt("tools", "claude,codex,cursor,agents");

if (!target || !["vi", "en"].includes(lang)) {
  console.error("Usage: node init-project.mjs <target-dir> [--lang vi|en] [--tools claude,codex,cursor,agents]");
  process.exit(1);
}
const dest = resolve(target);
mkdirSync(dest, { recursive: true });

const skipped = [];
function copyTree(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = join(src, name);
    const d = join(dst, name);
    if (statSync(s).isDirectory()) copyTree(s, d);
    else if (existsSync(d)) skipped.push(d);
    else cpSync(s, d);
  }
}

copyTree(join(kit, "template", lang), dest);
for (const dir of [".claude", ".agents"]) copyTree(join(kit, "skills"), join(dest, dir, "skills"));

const init = spawnSync(
  "openspec",
  ["init", dest, "--tools", tools, "--language", lang, "--no-animation"],
  { stdio: "inherit", shell: true },
);
if (init.status !== 0) {
  console.error("openspec init failed (is it installed? npm i -g @fission-ai/openspec)");
  process.exit(init.status ?? 1);
}

const cfg = join(dest, "openspec", "config.yaml");
const pointer =
  lang === "vi"
    ? "  Bộ nhớ dự án nằm trong repo: đọc openspec/status.md đầu tiên, rồi openspec/kb/ và openspec/decisions/. Quy trình bắt đầu/kết thúc phiên ở AGENTS.md."
    : "  Project memory lives in the repo: read openspec/status.md first, then openspec/kb/ and openspec/decisions/. Session start/end protocol is in AGENTS.md.";
if (existsSync(cfg)) {
  const text = readFileSync(cfg, "utf8");
  if (!text.includes("openspec/status.md")) {
    writeFileSync(cfg, text.replace(/^context: \|\r?\n/m, (m) => `${m}${pointer}\n`));
  }
}

console.log(`\nDone: ${dest} (lang=${lang}).`);
if (skipped.length) {
  console.log("Existing files were kept (merge by hand if needed):\n  " + skipped.join("\n  "));
}
console.log("Next: fill openspec/status.md and project context in openspec/config.yaml.");
