#!/usr/bin/env node
// Installs and updates the kit in throwaway folders, with a stand-in for the openspec command.
// It does not prove that the real openspec works; it proves that the kit never loses a project's text.
import { execFileSync, spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const self = fileURLToPath(import.meta.url);
if (process.argv[2] === "fake-openspec") fakeOpenspec(process.argv.slice(3));

const kit = resolve(dirname(self), "..");
const tmp = mkdtempSync(join(tmpdir(), "kit test-")); // the space is on purpose
const plain = mkdtempSync(join(tmpdir(), "kit-old-")); // v1 cannot handle spaces
const bin = join(tmp, "bin");
mkdirSync(bin);
writeFileSync(join(bin, "openspec"), `#!/bin/sh\nexec "${process.execPath}" "${self}" fake-openspec "$@"\n`);
writeFileSync(join(bin, "openspec.cmd"), `@"${process.execPath}" "${self}" fake-openspec %*\r\n`);
chmodSync(join(bin, "openspec"), 0o755);
const PATH = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
const env = { ...process.env, [PATH]: `${bin}${delimiter}${process.env[PATH]}` };

let count = 0;
let failed = 0;
const check = (label, ok, detail = "") => {
  count++;
  if (!ok) failed++;
  console.log(`[${ok ? "PASS" : "FAIL"}] ${label}${ok ? "" : `\n${detail}`}`);
};
const run = (file, ...args) => {
  const r = spawnSync(process.execPath, [file, ...args], { encoding: "utf8", env });
  return { code: r.status, out: r.stdout + r.stderr };
};
const init = (dir, ...a) => run(join(kit, "scripts", "init-project.mjs"), dir, ...a);
const update = (dir, ...a) => run(join(kit, "scripts", "update-project.mjs"), dir, ...a);
const read = (dir, f) => readFileSync(join(dir, f), "utf8");
const has = (dir, f) => existsSync(join(dir, f));

// ---- A new project, in both languages
for (const lang of ["vi", "en"]) {
  const dir = join(tmp, `new ${lang}`);
  const r = init(dir, "--lang", lang);
  check(`init ${lang}: works in an empty folder`, r.code === 0 && has(dir, ".project-kit.json") && has(dir, ".github/pull_request_template.md"), r.out);
  check(`init ${lang}: skills are in the project as real files`, ["fix-bug", "project-sync", "openspec-explore"].every((s) => read(dir, `.claude/skills/${s}/SKILL.md`)));
  check(`init ${lang}: config.yaml points to status.md`, read(dir, "openspec/config.yaml").includes("openspec/status.md"));
  const hooks = run(join(dir, "scripts", "check-hooks.mjs"));
  check(`init ${lang}: the installed hooks pass their tests`, hooks.code === 0, hooks.out);
  check(`init ${lang}: no build step yet is reported, not green`, run(join(dir, "scripts", "verify.mjs")).code === 2);
  check(`init ${lang}: refuses a second run`, init(dir).code === 1);
  const again = update(dir);
  check(`update ${lang}: nothing to do right after install`, !/\n(new|update|merge|remove|KEPT)/.test(again.out), again.out);
}

// ---- An existing .NET project with its own files
{
  const dir = join(tmp, "existing");
  mkdirSync(join(dir, ".claude"), { recursive: true });
  writeFileSync(join(dir, "CLAUDE.md"), "our own rules\n");
  writeFileSync(join(dir, ".gitignore"), "bin/\n");
  writeFileSync(join(dir, "Portal.sln"), "");
  writeFileSync(join(dir, ".claude/settings.json"), JSON.stringify({ model: "x", hooks: { Stop: [{ hooks: [{ type: "command", command: "ours.sh" }] }] }, permissions: { allow: ["Bash(ls)"] } }));
  const r = init(dir);
  const s = JSON.parse(read(dir, ".claude/settings.json"));
  check("existing project: its own files are kept", r.code === 0 && read(dir, "CLAUDE.md") === "our own rules\n" && read(dir, ".gitignore") === "bin/\n", r.out);
  check("existing project: the kit's CLAUDE.md is offered next to it", read(dir, "CLAUDE.md.kit-new").includes("@AGENTS.md"));
  check("existing project: settings.json is merged", s.model === "x" && s.hooks.Stop.length === 2 && s.hooks.PreToolUse && s.permissions.allow.includes("Bash(ls)"), JSON.stringify(s));
  check("existing project: build and test steps are found", read(dir, "scripts/verify.config.json").includes("dotnet build"));
}

// ---- Updating a v3 project
{
  const dir = join(tmp, "v3");
  init(dir);
  const manifest = JSON.parse(read(dir, ".project-kit.json"));
  const change = (file, base) => { manifest.files[file] = base; };
  const old = "text of an older kit\n";
  const { createHash } = await import("node:crypto");
  const oldHash = createHash("sha256").update(old).digest("hex");
  // CLAUDE.md: untouched since the older kit. AGENTS.md: edited by the project. gone.md: dropped by the kit.
  writeFileSync(join(dir, "CLAUDE.md"), old.replace(/\n/g, "\r\n"));
  change("CLAUDE.md", oldHash);
  writeFileSync(join(dir, "AGENTS.md"), `${old}our own line\n`);
  change("AGENTS.md", oldHash);
  writeFileSync(join(dir, "gone.md"), old);
  change("gone.md", oldHash);
  writeFileSync(join(dir, "gone-edited.md"), `${old}ours\n`);
  change("gone-edited.md", oldHash);
  rmSync(join(dir, ".claude/agents/tester.md"));
  appendFileSync(join(dir, ".claude/agents/reviewer.md"), "our own check\n");
  writeFileSync(join(dir, "openspec/status.md"), "our status\n");
  writeFileSync(join(dir, ".project-kit.json"), JSON.stringify(manifest));

  const dry = update(dir);
  check("update: a dry run changes nothing", read(dir, "CLAUDE.md").startsWith(old.trim()) && has(dir, "gone.md") && !has(dir, "AGENTS.md.kit-new"), dry.out);
  check("update: a dry run shows the difference", dry.out.includes("-text of an older kit") && dry.out.includes("--apply"), dry.out);
  const r = update(dir, "--apply");
  check("update: an untouched file is updated and keeps its line endings", /@AGENTS\.md\r\n/.test(read(dir, "CLAUDE.md")), r.out);
  check("update: an edited AGENTS.md keeps every word", read(dir, "AGENTS.md") === `${old}our own line\n` && read(dir, "AGENTS.md.kit-new").includes("# AGENTS.md"), r.out);
  check("update: edited where the kit has nothing new, left alone", read(dir, ".claude/agents/reviewer.md").endsWith("our own check\n") && !has(dir, ".claude/agents/reviewer.md.kit-new"));
  check("update: a file the project deleted stays deleted", !has(dir, ".claude/agents/tester.md"));
  check("update: a dropped file goes only if untouched", !has(dir, "gone.md") && has(dir, "gone-edited.md"));
  check("update: status.md belongs to the project", read(dir, "openspec/status.md") === "our status\n");
  rmSync(join(dir, "AGENTS.md.kit-new"));
  update(dir, "--apply");
  check("update: does not ask twice about the same change", !has(dir, "AGENTS.md.kit-new"));
  writeFileSync(join(dir, ".project-kit.json"), JSON.stringify({ ...manifest, version: "99.0.0" }));
  check("update: refuses to go back to an older kit", update(dir, "--apply").code === 1);
}

// ---- Updating real v1 and v2 projects (needs the kit's own git history)
for (const [name, commit, args] of [["v1", "b1b8a98", []], ["v2", "ed1d387", []], ["v2 with guardrails", "ed1d387", ["--with-guardrails"]]]) {
  if (spawnSync("git", ["-C", kit, "cat-file", "-e", `${commit}^{commit}`]).status !== 0) {
    console.log(`[SKIP] update from ${name}: commit ${commit} is not in this copy`);
    continue;
  }
  const source = join(tmp, `kit-${commit}`);
  if (!existsSync(source)) {
    execFileSync("git", ["clone", "-q", "--no-checkout", kit, source]);
    execFileSync("git", ["-C", source, "checkout", "-q", commit], { stdio: "ignore" });
  }
  for (const lang of ["vi", "en"]) {
    const dir = join(plain, `${name}-${lang}`.replace(/ /g, "-"));
    const old = run(join(source, "scripts", "init-project.mjs"), dir, "--lang", lang, ...args);
    if (old.code !== 0) { check(`update from ${name}: the old installer runs`, false, old.out); continue; }
    appendFileSync(join(dir, "AGENTS.md"), "\nour own rule\n");
    const edited = read(dir, "AGENTS.md");
    const r = update(dir, "--apply");
    check(`update from ${name}, ${lang}: AGENTS.md keeps every word`, r.code === 0 && read(dir, "AGENTS.md") === edited && has(dir, "AGENTS.md.kit-new"), r.out);
    check(`update from ${name}, ${lang}: only AGENTS.md needs a person`, !/KEPT YOURS[^]*?\n  (?!AGENTS)/.test(r.out.split("\n\n").find((p) => p.startsWith("KEPT")) ?? ""), r.out);
    check(`update from ${name}, ${lang}: old parts are gone, language is right`, !has(dir, ".claude/agents/coder.md") && !has(dir, ".claude/hooks/guard-git.mjs") && read(dir, "CLAUDE.md").includes(lang === "vi" ? "Riêng cho" : "specifics"), r.out);
    check(`update from ${name}, ${lang}: settings.json runs only the new hooks`, !/guard-git|status-reminder/.test(read(dir, ".claude/settings.json")));
    const hooks = run(join(dir, "scripts", "check-hooks.mjs"));
    check(`update from ${name}, ${lang}: hooks pass their tests`, hooks.code === 0, hooks.out);
  }
}

for (const dir of [tmp, plain]) rmSync(dir, { recursive: true, force: true });
console.log(failed ? `\n${failed} of ${count} FAILED` : `\nAll ${count} kit checks PASS`);
process.exit(failed ? 1 : 0);

// Does what the kit relies on: --version, and init with a config.yaml and skills (linked where the system allows it).
function fakeOpenspec(args) {
  if (args[0] === "--version") console.log("2.4.2");
  if (args[0] === "init") {
    if (args[1] && !args[1].startsWith("-")) process.chdir(args[1]); // v1 passed the folder as an argument
    mkdirSync("openspec", { recursive: true });
    if (!existsSync("openspec/config.yaml")) writeFileSync("openspec/config.yaml", "schema: spec-driven\ncontext: |\n  Language: x\n");
    mkdirSync(".agents/skills/openspec-explore", { recursive: true });
    writeFileSync(".agents/skills/openspec-explore/SKILL.md", "stand-in\n");
    mkdirSync(".claude/skills", { recursive: true });
    if (!existsSync(".claude/skills/openspec-explore")) symlinkSync(resolve(".agents/skills/openspec-explore"), resolve(".claude/skills/openspec-explore"), "junction");
  }
  process.exit(0);
}
