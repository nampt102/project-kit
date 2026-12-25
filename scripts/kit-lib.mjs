// Shared by init-project.mjs and update-project.mjs: what the kit installs, and how it meets files that already exist.
// Rule: a file the project changed is never overwritten or deleted. The kit's version goes next to it as <file>.kit-new.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const kit = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const kitVersion = JSON.parse(readFileSync(join(kit, "package.json"), "utf8")).version;
export const OPENSPEC_TESTED = "2.4.2";
const MANIFEST = ".project-kit.json";
const SETTINGS = ".claude/settings.json";
// Written once, then they belong to the project.
const SEEDS = new Set(["openspec/status.md", ".gitignore"]);
// Installed by v1 and v2, which left no manifest: { path: [hashes] }.
const legacy = JSON.parse(readFileSync(join(kit, "scripts", "legacy-hashes.json"), "utf8"));

export const die = (msg, code = 1) => {
  console.error(msg);
  process.exit(code);
};
const lf = (text) => text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n"); // Windows checkouts are not "changed"
export const hash = (text) => createHash("sha256").update(lf(text)).digest("hex");
const read = (dest, path) => (existsSync(join(dest, path)) ? readFileSync(join(dest, path), "utf8") : null);
export function write(dest, path, text) {
  const crlf = read(dest, path)?.includes("\r\n");
  mkdirSync(dirname(join(dest, path)), { recursive: true });
  writeFileSync(join(dest, path), crlf ? lf(text).replace(/\n/g, "\r\n") : text);
}

// shell: true is needed for openspec.cmd on Windows and does not quote arguments,
// so the project path is passed as cwd, never as an argument (it may contain spaces).
export const openspec = (args, options) => spawnSync(["openspec", ...args].join(" "), { shell: true, ...options });
export function openspecVersion() {
  const r = openspec(["--version"], { encoding: "utf8" });
  const version = r.status === 0 ? (r.stdout.match(/\d+\.\d+\.\d+/)?.[0] ?? null) : null;
  if (version && version !== OPENSPEC_TESTED) console.warn(`Note: this kit was tested with openspec ${OPENSPEC_TESTED}, this machine has ${version}.`);
  return version;
}

export function readManifest(dest) {
  const text = read(dest, MANIFEST);
  return text && JSON.parse(text);
}
export const hasKit = (dest) => existsSync(join(dest, MANIFEST)) || existsSync(join(dest, ".claude/skills/project-sync/SKILL.md"));

function kitFiles(lang) {
  const files = new Map();
  const add = (dir, prefix = "") => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      // "gitignore" is stored without the dot so it does not act on the kit's own repo.
      const path = prefix + (e.name === "gitignore" ? ".gitignore" : e.name);
      if (e.isDirectory()) add(join(dir, e.name), `${path}/`);
      else files.set(path, lf(readFileSync(join(dir, e.name), "utf8")));
    }
  };
  add(join(kit, "template", lang));
  add(join(kit, "common"));
  add(join(kit, "skills"), ".claude/skills/");
  add(join(kit, "skills"), ".agents/skills/");
  return files;
}

// One entry per file that is not already right: { path, action, text?, note? }.
export function plan(dest, lang) {
  const known = readManifest(dest)?.files ?? null;
  const actions = [];
  const files = kitFiles(lang);
  const unchanged = (path, current) => (known?.[path] ? known[path] === hash(current) : (legacy[path] ?? []).includes(hash(current)));

  for (const [path, text] of files) {
    const current = read(dest, path);
    const act = (action, more) => actions.push({ path, action, text, current, ...more });
    if (path === SETTINGS && current !== null) {
      const merged = mergeSettings(current, text);
      if (merged === null) act("conflict", { note: "not valid JSON, so the hooks could not be added" });
      else if (lf(merged) !== lf(current)) act("merge", { text: merged });
    } else if (current === null) {
      if (known?.[path]) act("skip", { note: "deleted by the project" });
      else if (!SEEDS.has(path) || !known) act("add");
    } else if (SEEDS.has(path) || hash(current) === hash(text)) continue;
    else if (unchanged(path, current)) act("update");
    else if (known?.[path] === hash(text)) act("skip", { note: "changed by the project; the kit has nothing new" });
    else act("conflict");
  }
  for (const path of new Set([...Object.keys(known ?? {}), ...Object.keys(legacy)])) {
    const current = files.has(path) ? null : read(dest, path);
    if (current === null) continue;
    if (unchanged(path, current)) actions.push({ path, action: "delete", current });
    else if (!known || known[path]) actions.push({ path, action: "skip", note: "no longer part of the kit, but changed by the project: delete it by hand if unused" });
  }
  return actions;
}

export function apply(dest, lang, actions, openspecVersion) {
  for (const { path, action, text } of actions) {
    if (["add", "update", "merge"].includes(action)) write(dest, path, text);
    if (action === "conflict") write(dest, `${path}.kit-new`, text);
    if (action === "delete") rmSync(join(dest, path));
  }
  // Records the kit's text, not the project's, so the next update can tell who changed what.
  const files = Object.fromEntries([...kitFiles(lang)].filter(([p]) => !SEEDS.has(p) && p !== SETTINGS).map(([p, t]) => [p, hash(t)]).sort());
  writeFileSync(join(dest, MANIFEST), `${JSON.stringify({ version: kitVersion, lang, openspec: openspecVersion, files }, null, 2)}\n`);
}

const LABELS = {
  add: "new", update: "update", merge: "merge (your own settings stay)", delete: "remove (not used any more)",
  conflict: "KEPT YOURS; the kit's version goes to <file>.kit-new", skip: "left alone",
};
export function report(actions, { diff = false } = {}) {
  for (const [action, label] of Object.entries(LABELS)) {
    const group = actions.filter((a) => a.action === action);
    if (!group.length) continue;
    console.log(`\n${label}:`);
    for (const a of group) {
      console.log(`  ${a.path}${a.note ? ` (${a.note})` : ""}`);
      if (diff && ["update", "merge", "conflict"].includes(action)) console.log(showDiff(a.current, a.text));
    }
  }
}
function showDiff(before, after) {
  const tmp = mkdtempSync(join(tmpdir(), "kit-diff-"));
  try {
    writeFileSync(join(tmp, "a"), lf(before));
    writeFileSync(join(tmp, "b"), lf(after));
    const r = spawnSync("git", ["diff", "--no-index", "--no-color", "-U1", "a", "b"], { cwd: tmp, encoding: "utf8" });
    return (r.stdout ?? "").split("\n").slice(4).map((l) => `    ${l}`).join("\n");
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
export const leftovers = (dest, lang) => [...kitFiles(lang).keys()].map((p) => `${p}.kit-new`).filter((p) => existsSync(join(dest, p)));

// Keeps everything the project added; replaces only the hooks that the kit itself installed.
function mergeSettings(current, text) {
  let mine;
  try {
    mine = JSON.parse(lf(current));
  } catch {
    return null;
  }
  const ours = JSON.parse(text);
  const isKit = (h) => /\.claude\/hooks\/(?:guard|guard-git|guard-approvals|guard-secrets|status-reminder|check-done)\.mjs/.test(JSON.stringify(h));
  const hooks = {};
  for (const event of new Set([...Object.keys(mine.hooks ?? {}), ...Object.keys(ours.hooks)])) {
    const own = (mine.hooks?.[event] ?? []).map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !isKit(h)) })).filter((g) => g.hooks.length);
    const all = [...own, ...(ours.hooks[event] ?? [])];
    if (all.length) hooks[event] = all;
  }
  const permissions = { ...mine.permissions };
  for (const [kind, rules] of Object.entries(ours.permissions)) permissions[kind] = [...new Set([...(mine.permissions?.[kind] ?? []), ...rules])];
  const merged = { ...mine, permissions, hooks };
  return JSON.stringify(merged) === JSON.stringify(mine) ? current : `${JSON.stringify(merged, null, 2)}\n`;
}

export function ensureVerifyConfig(dest) {
  const path = "scripts/verify.config.json";
  if (existsSync(join(dest, path))) return;
  const steps = detectSteps(dest);
  write(dest, path, `${JSON.stringify({ steps, knownRed: [] }, null, 2)}\n`);
  console.log(
    steps.length
      ? `\nverify steps found (review them): ${steps.map((s) => s.name).join(", ")}`
      : "\nNo build or test found yet: add steps to scripts/verify.config.json.",
  );
}

// Looks at the project root and its direct subfolders.
function detectSteps(dest) {
  const steps = [];
  const folders = (dir) => readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !/^(\.|(?:node_modules|bin|obj)$)/.test(e.name)).map((e) => e.name);
  const hasTests = (dir, depth = 0) =>
    readdirSync(dir).some((f) => /\.csproj$/i.test(f) && /Microsoft\.NET\.Test\.Sdk/.test(readFileSync(join(dir, f), "utf8"))) ||
    (depth < 3 && folders(dir).some((f) => hasTests(join(dir, f), depth + 1)));
  for (const cwd of [".", ...folders(dest)]) {
    const files = readdirSync(join(dest, cwd));
    const label = (s) => (cwd === "." ? s : `${cwd}:${s}`);
    const solutions = files.filter((f) => /\.slnx?$/i.test(f));
    for (const sln of solutions) {
      const tag = solutions.length > 1 ? `(${sln})` : "";
      steps.push({ name: label(`dotnet-build${tag}`), run: `dotnet build "${sln}"`, cwd });
      // Without a test project this step passes in silence; verify then says that no tests ran.
      steps.push({ name: label(`dotnet-test${tag}`), run: `dotnet test "${sln}" --no-build`, cwd, ...(hasTests(join(dest, cwd)) && { minTests: 1 }) });
    }
    if (files.includes("package.json")) {
      let scripts = {};
      try {
        scripts = JSON.parse(readFileSync(join(dest, cwd, "package.json"), "utf8")).scripts ?? {};
      } catch {
        console.warn(`Could not read ${join(cwd, "package.json")}`);
      }
      for (const s of ["lint", "build", "test"]) if (scripts[s] && !/no test specified/.test(scripts[s])) steps.push({ name: label(s), run: `npm run ${s}`, cwd });
    }
  }
  return steps;
}
