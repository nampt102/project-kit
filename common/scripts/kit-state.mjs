// What the code looks like right now, and small notes about it. Used by verify.mjs and the Stop hook.
// Notes live inside the git folder: never committed, separate for each worktree.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";

function git(root, args, env) {
  try {
    return execFileSync("git", ["-C", root, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], env: { ...process.env, ...env } }).trim();
  } catch {
    return null;
  }
}

// One hash for all code: committed, changed and new files, without ignored files, *.md and openspec/.
// Committing does not change it. Works on a copy of the index, so the real one is never touched.
export function codeTree(root) {
  const index = git(root, ["rev-parse", "--git-path", "index"]);
  const objects = git(root, ["rev-parse", "--git-path", "objects"]);
  if (!index || !objects) return null;
  const tmp = mkdtempSync(join(tmpdir(), "kit-state-"));
  try {
    const copy = join(tmp, "index");
    if (existsSync(resolve(root, index))) {
      copyFileSync(resolve(root, index), copy);
      // Git re-reads files changed after the index was written; a newer copy would hide same-size edits.
      const second = Math.floor(statSync(resolve(root, index)).mtimeMs / 1000);
      utimesSync(copy, second, second);
    }
    mkdirSync(join(tmp, "objects"));
    const env = {
      GIT_INDEX_FILE: copy,
      GIT_OBJECT_DIRECTORY: join(tmp, "objects"),
      GIT_ALTERNATE_OBJECT_DIRECTORIES: [resolve(root, objects), process.env.GIT_ALTERNATE_OBJECT_DIRECTORIES].filter(Boolean).join(delimiter),
    };
    git(root, ["add", "-A", "--ignore-errors", "--", "."], env);
    git(root, ["rm", "-r", "-q", "-f", "--cached", "--ignore-unmatch", "--", "openspec", "*.md", ".project-kit.json"], env);
    return git(root, ["write-tree"], env);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

export const contentHash = (file) => (existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex") : null);

function folder(root) {
  const dir = git(root, ["rev-parse", "--git-path", "project-kit"]);
  return dir && resolve(root, dir);
}
export function loadState(root, name) {
  try {
    return JSON.parse(readFileSync(join(folder(root), `${name}.json`), "utf8"));
  } catch {
    return null;
  }
}
export function saveState(root, name, value) {
  const dir = folder(root);
  if (!dir) return false;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${name}.json`), JSON.stringify(value));
  const month = Date.now() - 30 * 24 * 3600 * 1000;
  for (const f of readdirSync(dir)) if (f.startsWith("session-") && statSync(join(dir, f)).mtimeMs < month) rmSync(join(dir, f), { force: true });
  return true;
}
