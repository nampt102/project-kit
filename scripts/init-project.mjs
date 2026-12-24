#!/usr/bin/env node
// Usage: node init-project.mjs <target-dir> [--lang vi|en] [--tools claude,codex,cursor,agents] [--with-guardrails]
// Copies the kit template into <target-dir> (never overwrites), installs the project-sync skill,
// runs `openspec init`, and points openspec/config.yaml at the project memory files.
// --with-guardrails also adds Claude Code hooks, permissions, agents and scripts/verify.mjs.
import {
  cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, unlinkSync, writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

const USAGE =
  "Usage: node init-project.mjs <target-dir> [--lang vi|en] [--tools claude,codex,cursor,agents] [--with-guardrails]";
const die = (msg, code = 1) => {
  console.error(msg);
  process.exit(code);
};

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      lang: { type: "string", default: "vi" },
      tools: { type: "string", default: "claude,codex,cursor,agents" },
      "with-guardrails": { type: "boolean", default: false },
    },
  });
} catch (e) {
  die(`${e.message}\n${USAGE}`);
}
const { lang, tools, "with-guardrails": guardrails } = parsed.values;
// `tools` reaches a shell below, so only plain tool IDs are accepted.
if (parsed.positionals.length !== 1 || !["vi", "en"].includes(lang) || !/^[a-z0-9,-]+$/.test(tools)) die(USAGE);

const kit = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dest = resolve(parsed.positionals[0]);

// shell: true is needed for openspec.cmd on Windows and does not quote arguments,
// so the project path is passed as cwd, never as an argument (it may contain spaces).
const openspec = (args, options) => spawnSync(["openspec", ...args].join(" "), { shell: true, ...options });

// Check the tool before writing anything.
const version = openspec(["--version"], { encoding: "utf8" });
const [, major, minor] = (version.stdout?.match(/(\d+)\.(\d+)\.\d+/) ?? []).map(Number);
if (version.status !== 0 || !major) die("openspec not found. Install it: npm i -g @fission-ai/openspec");

mkdirSync(dest, { recursive: true });
const skipped = [];
function copyTree(src, dst) {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = join(src, name);
    // Stored without the dot so it does not act on the kit's own repo.
    const d = join(dst, name === "gitignore" ? ".gitignore" : name);
    if (statSync(s).isDirectory()) copyTree(s, d);
    else if (existsSync(d)) skipped.push(d);
    else cpSync(s, d);
  }
}

copyTree(join(kit, "template", lang), dest);
for (const dir of [".claude", ".agents"]) copyTree(join(kit, "skills"), join(dest, dir, "skills"));

const initArgs = ["init", ".", "--tools", tools, "--language", lang, "--no-animation"];
// OpenSpec 2.1+ installs skills in the user's home by default; teammates would not get them from git.
// 2.0 and older always install into the project and do not know --scope.
if (major > 2 || (major === 2 && minor >= 1)) initArgs.push("--scope", "project");
const init = openspec(initArgs, { cwd: dest, stdio: "inherit" });
if (init.status !== 0) die("openspec init failed (see the message above).", init.status ?? 1);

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

if (guardrails) {
  copyTree(join(kit, "guardrails", "common"), dest);
  copyTree(join(kit, "guardrails", lang), dest);
  const verifyCfg = join(dest, "scripts", "verify.config.json");
  if (existsSync(verifyCfg)) skipped.push(verifyCfg);
  else {
    const steps = detectSteps();
    writeFileSync(verifyCfg, `${JSON.stringify({ steps, knownRed: [] }, null, 2)}\n`);
    console.log(
      steps.length
        ? `\nverify steps detected (review them): ${steps.map((s) => s.name).join(", ")}`
        : "\nNo build/test found yet: add steps to scripts/verify.config.json.",
    );
  }
}

// Looks at the project root and its direct subfolders.
function detectSteps() {
  const steps = [];
  const dirs = [
    ".",
    ...readdirSync(dest, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith(".") && e.name !== "node_modules")
      .map((e) => e.name),
  ];
  for (const cwd of dirs) {
    const files = readdirSync(join(dest, cwd));
    const label = (s) => (cwd === "." ? s : `${cwd}:${s}`);
    const solutions = files.filter((f) => /\.slnx?$/i.test(f));
    for (const sln of solutions) {
      const tag = solutions.length > 1 ? `(${sln})` : "";
      steps.push({ name: label(`dotnet-build${tag}`), run: `dotnet build "${sln}"`, cwd });
      steps.push({ name: label(`dotnet-test${tag}`), run: `dotnet test "${sln}" --no-build`, cwd });
    }
    if (files.includes("package.json")) {
      let scripts = {};
      try {
        scripts = JSON.parse(readFileSync(join(dest, cwd, "package.json"), "utf8")).scripts ?? {};
      } catch {
        console.warn(`Could not read ${join(cwd, "package.json")}`);
      }
      for (const s of ["lint", "build", "test"]) if (scripts[s]) steps.push({ name: label(s), run: `npm run ${s}`, cwd });
    }
  }
  return steps;
}

console.log(`\nDone: ${dest} (lang=${lang}, openspec ${major}.${minor}, guardrails=${guardrails ? "on" : "off"}).`);
if (skipped.length) {
  console.log("Existing files were kept (merge by hand if needed):\n  " + skipped.join("\n  "));
}
console.log("Next: fill openspec/status.md and project context in openspec/config.yaml.");
if (guardrails) console.log("Then run: node scripts/test-hooks.mjs && node scripts/verify.mjs");
